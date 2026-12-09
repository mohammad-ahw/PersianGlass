'use strict';

const http = require('http');
const crypto = require('crypto');
const tls = require('tls');
const ICAL = require('ical.js');
const calendar = require('./calendar');

function base64Url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function fetchJson(url, options = {}, timeoutMs = 10000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    if (!res.ok) {
      throw new Error(json?.error_description || json?.error?.message || `HTTP ${res.status}`);
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Starts a local loopback OAuth 2.0 PKCE flow for Gmail + Google Calendar.
 */
function startGoogleOAuth(clientId, clientSecret, openExternal) {
  if (typeof clientSecret === 'function') {
    openExternal = clientSecret;
    clientSecret = '';
  }
  const cleanId = String(clientId || '').trim();
  const cleanSecret = String(clientSecret || '').trim();
  if (!cleanId) return Promise.reject(new Error('ابتدا Google Client ID را وارد کنید (ساخت رایگان در Google Cloud).'));

  const verifier = base64Url(crypto.randomBytes(32));
  const challenge = base64Url(crypto.createHash('sha256').update(verifier).digest());
  const state = base64Url(crypto.randomBytes(16));

  return new Promise((resolve, reject) => {
    let settled = false;
    const server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url, 'http://127.0.0.1');
        if (reqUrl.pathname !== '/callback') {
          res.writeHead(404);
          res.end();
          return;
        }
        const errParam = reqUrl.searchParams.get('error');
        const code = reqUrl.searchParams.get('code');
        const retState = reqUrl.searchParams.get('state');

        if (errParam || !code || retState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<html dir="rtl"><body style="font-family:Tahoma;padding:30px"><h3>ورود لغو شد یا خطا رخ داد.</h3></body></html>');
          if (!settled) { settled = true; reject(new Error(errParam || 'OAuth failed')); }
          server.close();
          return;
        }

        const addr = server.address();
        const redirectUri = `http://127.0.0.1:${addr.port}/callback`;

        const tokenBody = new URLSearchParams({
          client_id: cleanId,
          code,
          code_verifier: verifier,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
        });
        if (cleanSecret) tokenBody.set('client_secret', cleanSecret);

        const tok = await fetchJson('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: tokenBody.toString(),
        });

        let email = '';
        try {
          const userInfo = await fetchJson('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${tok.access_token}` },
          });
          email = userInfo?.email || '';
        } catch {}

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<html dir="rtl"><body style="font-family:Tahoma;background:#101522;color:#f4f6fa;padding:40px;text-align:center"><h2>حساب گوگل با موفقیت متصل شد</h2><p>می‌توانید این تب را ببندید و به ویجت برگردید.</p></body></html>');

        if (!settled) {
          settled = true;
          resolve({
            clientId: cleanId,
            clientSecret: cleanSecret,
            email,
            accessToken: tok.access_token,
            refreshToken: tok.refresh_token || '',
            expiresAt: Date.now() + (tok.expires_in || 3500) * 1000,
          });
        }
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('OAuth Error');
        if (!settled) { settled = true; reject(e); }
      } finally {
        setTimeout(() => server.close(), 300);
      }
    });

    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      const redirectUri = `http://127.0.0.1:${port}/callback`;
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', cleanId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', [
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/tasks',
        'https://www.googleapis.com/auth/userinfo.email',
      ].join(' '));
      authUrl.searchParams.set('code_challenge', challenge);
      authUrl.searchParams.set('code_challenge_method', 'S256');
      authUrl.searchParams.set('access_type', 'offline');
      authUrl.searchParams.set('prompt', 'consent');
      authUrl.searchParams.set('state', state);
      openExternal(authUrl.toString());
    });

    setTimeout(() => {
      if (!settled) {
        settled = true;
        server.close();
        reject(new Error('زمان ورود به پایان رسید.'));
      }
    }, 180000);
  });
}

async function ensureFreshToken(auth) {
  if (!auth?.accessToken) return null;
  if (Date.now() < (auth.expiresAt || 0) - 60000) return auth;
  if (!auth.refreshToken || !auth.clientId) return auth;

  const body = new URLSearchParams({
    client_id: auth.clientId,
    refresh_token: auth.refreshToken,
    grant_type: 'refresh_token',
  });
  if (auth.clientSecret) body.set('client_secret', auth.clientSecret);
  const tok = await fetchJson('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  return {
    ...auth,
    accessToken: tok.access_token,
    expiresAt: Date.now() + (tok.expires_in || 3500) * 1000,
  };
}

/**
 * Computes UTC boundaries [dayStartMs, dayEndMs) for a civil YYYY-MM-DD day in `timeZone`.
 */
function getCityDayBoundsUtc(clock) {
  const { y, m, d, timeZone } = clock;
  const approxNoon = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const probed = calendar.cityClock(timeZone, approxNoon);
  const offsetMin = (probed.hh * 60 + probed.mm) - 12 * 60
    + ((probed.y !== y || probed.m !== m || probed.d !== d) ? (probed.d > d ? 1440 : -1440) : 0);
  const dayStartMs = Date.UTC(y, m - 1, d, 0, 0, 0) - offsetMin * 60000;
  return { dayStartMs, dayEndMs: dayStartMs + 86400000 };
}

async function fetchGoogleOAuthData(auth, now, timeZone = 'Asia/Tehran') {
  const fresh = await ensureFreshToken(auth);
  if (!fresh?.accessToken) return { auth: fresh, unreadCount: null, latestSubject: '', events: [] };

  const headers = { Authorization: `Bearer ${fresh.accessToken}` };

  // 1. Gmail inbox unread count + latest unread subject
  let unreadCount = null;
  let latestSubject = '';
  try {
    const inbox = await fetchJson('https://gmail.googleapis.com/gmail/v1/users/me/labels/INBOX', { headers });
    if (typeof inbox?.messagesUnread === 'number') unreadCount = inbox.messagesUnread;
    if (unreadCount > 0) {
      const list = await fetchJson('https://gmail.googleapis.com/gmail/v1/users/me/messages?q=is:unread&maxResults=1', { headers });
      const firstId = list?.messages?.[0]?.id;
      if (firstId) {
        const msg = await fetchJson(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${firstId}?format=metadata&metadataHeaders=Subject`, { headers });
        const subj = (msg?.payload?.headers || []).find(h => h.name?.toLowerCase() === 'subject')?.value;
        if (subj) latestSubject = subj;
      }
    }
  } catch {}

  // 2. Google Calendar events across a ~90-day window (-32d .. +62d) so the expanded Persian
  //    calendar grid can show indicators & tooltips for the whole month, while today+tomorrow feed
  //    the widget and upcoming events feed the reminder engine.
  const events = [];
  try {
    const clock = calendar.cityClock(timeZone, now);
    const { dayStartMs } = getCityDayBoundsUtc(clock);
    const windowStartMs = dayStartMs - 32 * 86400000;
    const windowEndMs = dayStartMs + 62 * 86400000;
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(new Date(windowStartMs).toISOString())}&timeMax=${encodeURIComponent(new Date(windowEndMs).toISOString())}&singleEvents=true&orderBy=startTime&maxResults=250`;
    const cal = await fetchJson(url, { headers });
    for (const ev of (cal?.items || [])) {
      const allDay = Boolean(ev.start?.date && !ev.start?.dateTime);
      let startMs = 0;
      let endMs = 0;
      let startDate = '';
      let timeStr = '';
      if (allDay) {
        const parts = String(ev.start.date).slice(0, 10).split('-').map(Number);
        const [y, m, d] = parts;
        if (!y || !m || !d) continue;
        startMs = getCityDayBoundsUtc({ y, m, d, timeZone }).dayStartMs;
        endMs = startMs + 86400000;
        startDate = String(ev.start.date).slice(0, 10);
      } else if (ev.start?.dateTime) {
        startMs = Date.parse(ev.start.dateTime);
        if (!Number.isFinite(startMs)) continue;
        const parsedEnd = ev.end?.dateTime ? Date.parse(ev.end.dateTime) : NaN;
        endMs = Number.isFinite(parsedEnd) && parsedEnd > startMs ? parsedEnd : startMs;
        const sc = calendar.cityClock(timeZone, new Date(startMs));
        startDate = sc.isoDate;
        timeStr = `${String(sc.hh).padStart(2, '0')}:${String(sc.mm).padStart(2, '0')}`;
      } else {
        continue;
      }
      events.push({
        id: String(ev.id || ''),
        title: String(ev.summary || '(بدون عنوان)'),
        time: timeStr,
        allDay,
        startMs,
        endMs,
        startDate,
      });
    }
  } catch {}

  return { auth: fresh, unreadCount, latestSubject, events };
}

/**
 * Resolves ICAL.Time to UTC epoch ms, supporting TZID parameters and floating city timezone.
 */
function icalTimeToMs(icalTime, fallbackTimeZone) {
  if (!icalTime) return 0;
  if (icalTime.isDate) {
    const clk = calendar.cityClock(fallbackTimeZone, new Date(Date.UTC(icalTime.year, icalTime.month - 1, icalTime.day, 12, 0, 0)));
    return getCityDayBoundsUtc({ y: icalTime.year, m: icalTime.month, d: icalTime.day, timeZone: clk.timeZone }).dayStartMs;
  }
  if (icalTime.zone && icalTime.zone.tzid && icalTime.zone.tzid !== 'floating') {
    return icalTime.toJSDate().getTime();
  }
  // Floating time (no Z, no registered VTIMEZONE): check TZID param or city timeZone
  const tzParam = icalTime._tzid || fallbackTimeZone;
  try {
    const guess = new Date(Date.UTC(icalTime.year, icalTime.month - 1, icalTime.day, icalTime.hour, icalTime.minute, icalTime.second || 0));
    const probed = calendar.cityClock(tzParam, guess);
    const wantedMin = icalTime.hour * 60 + icalTime.minute;
    const gotMin = probed.hh * 60 + probed.mm;
    let delta = wantedMin - gotMin;
    if (probed.d !== icalTime.day) {
      delta += probed.d > icalTime.day ? -1440 : 1440;
    }
    return guess.getTime() + delta * 60000;
  } catch {
    return icalTime.toJSDate().getTime();
  }
}

/**
 * Parses an iCalendar (.ics) string using ical.js, supporting RRULE, EXDATE, TZID,
 * STATUS:CANCELLED, RECURRENCE-ID overrides, and multi-day / all-day events.
 */
function parseIcsEventsForDate(icsText, clock) {
  if (!icsText || typeof icsText !== 'string') return [];
  const jcal = ICAL.parse(icsText);
  const comp = new ICAL.Component(jcal);

  // Register VTIMEZONE components for accurate TZID resolution
  for (const vtz of comp.getAllSubcomponents('vtimezone')) {
    try {
      const tz = new ICAL.Timezone({ component: vtz, tzid: vtz.getFirstPropertyValue('tzid') });
      ICAL.TimezoneService.register(tz);
    } catch {}
  }

  const { dayStartMs, dayEndMs } = getCityDayBoundsUtc(clock);
  const vevents = comp.getAllSubcomponents('vevent');

  // Collect explicit RECURRENCE-ID overrides per UID so master RRULE doesn't duplicate them
  const overridesByUid = new Map();
  for (const ve of vevents) {
    const ev = new ICAL.Event(ve);
    if (ev.recurrenceId) {
      const uid = ev.uid || '';
      if (!overridesByUid.has(uid)) overridesByUid.set(uid, new Set());
      overridesByUid.get(uid).add(icalTimeToMs(ev.recurrenceId, clock.timeZone));
    }
  }

  const matched = [];
  const rangeEndTime = ICAL.Time.fromJSDate(new Date(dayEndMs + 86400000), true);

  for (const ve of vevents) {
    const status = String(ve.getFirstPropertyValue('status') || '').toUpperCase();
    if (status === 'CANCELLED') continue;

    const ev = new ICAL.Event(ve);
    const title = String(ev.summary || '').trim();
    if (!title || !ev.startDate) continue;

    const exdateSet = new Set();
    for (const exProp of ve.getAllProperties('exdate')) {
      for (const val of exProp.getValues()) {
        if (val) exdateSet.add(icalTimeToMs(val, clock.timeZone));
      }
    }

    const pushIfToday = (startTime, durationMs) => {
      const stMs = icalTimeToMs(startTime, clock.timeZone);
      const dur = Math.max(durationMs, startTime.isDate ? 86400000 : 1);
      const enMs = stMs + dur;
      if (stMs < dayEndMs && enMs > dayStartMs) {
        let timeStr = '';
        let sortMin = -1;
        if (!startTime.isDate && stMs >= dayStartMs) {
          const sc = calendar.cityClock(clock.timeZone, new Date(stMs));
          timeStr = `${String(sc.hh).padStart(2, '0')}:${String(sc.mm).padStart(2, '0')}`;
          sortMin = sc.hh * 60 + sc.mm;
        }
        matched.push({ title, time: timeStr, sortMin });
      }
    };

    if (ev.isRecurring()) {
      const overrides = overridesByUid.get(ev.uid || '');
      const durMs = ev.duration ? ev.duration.toSeconds() * 1000 : (ev.startDate.isDate ? 86400000 : 3600000);
      const iter = ev.iterator();
      let next;
      let guard = 0;
      while ((next = iter.next()) && guard++ < 2500) {
        if (next.compare(rangeEndTime) > 0) break;
        const occMs = icalTimeToMs(next, clock.timeZone);
        if (exdateSet.has(occMs)) continue;
        if (overrides && overrides.has(occMs)) continue;
        if (occMs + durMs <= dayStartMs) continue;
        if (occMs >= dayEndMs) break;
        pushIfToday(next, durMs);
      }
    } else {
      const startMs = icalTimeToMs(ev.startDate, clock.timeZone);
      const endMs = ev.endDate ? icalTimeToMs(ev.endDate, clock.timeZone) : startMs + (ev.startDate.isDate ? 86400000 : 0);
      if (exdateSet.has(startMs)) continue;
      pushIfToday(ev.startDate, Math.max(0, endMs - startMs));
    }
  }

  matched.sort((a, b) => a.sortMin - b.sortMin);
  return matched.map(({ title, time }) => ({ title, time }));
}

async function fetchCalendarIcsEvents(icsUrl, now = new Date(), timeZone = 'Asia/Tehran') {
  const url = String(icsUrl || '').trim();
  if (!url) return [];

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  let text = '';
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    text = await res.text();
  } finally {
    clearTimeout(timer);
  }

  const clock = calendar.cityClock(timeZone, now);
  return parseIcsEventsForDate(text, clock);
}

/**
 * Lightweight IMAP over TLS check for Gmail unread count using an App Password.
 */
function fetchGmailImapUnread(email, appPassword) {
  const user = String(email || '').trim();
  const pass = String(appPassword || '').replace(/\s+/g, '');
  if (!user || !pass) return Promise.resolve(null);

  return new Promise((resolve, reject) => {
    const sock = tls.connect(993, 'imap.gmail.com', { servername: 'imap.gmail.com' });
    sock.setTimeout(9000);
    let buf = '';
    let stage = 0;
    let unseen = null;
    let done = false;

    const finish = (err, val) => {
      if (done) return;
      done = true;
      sock.destroy();
      if (err) reject(err);
      else resolve(val);
    };

    const quote = s => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

    sock.on('data', chunk => {
      buf += chunk.toString('utf8');
      const lines = buf.split('\r\n');
      buf = lines.pop() || '';
      for (const line of lines) {
        if (stage === 0 && line.startsWith('* OK')) {
          stage = 1;
          sock.write(`A1 LOGIN ${quote(user)} ${quote(pass)}\r\n`);
        } else if (stage === 1 && line.startsWith('A1 ')) {
          if (!line.startsWith('A1 OK')) return finish(new Error('ایمیل یا App Password نادرست است.'));
          stage = 2;
          sock.write('A2 STATUS INBOX (UNSEEN)\r\n');
        } else if (stage === 2) {
          const m = line.match(/UNSEEN\s+(\d+)/i);
          if (m) unseen = parseInt(m[1], 10);
          if (line.startsWith('A2 ')) {
            stage = 3;
            sock.write('A3 LOGOUT\r\n');
            return finish(null, unseen);
          }
        }
      }
    });

    sock.on('timeout', () => finish(new Error('پاسخی از جیمیل دریافت نشد.')));
    sock.on('error', err => finish(err));
  });
}

// ---- Google Tasks + Subtasks + Calendar Reminder ----

function isInsufficientScopeError(err) {
  const msg = String(err?.message || '').toLowerCase();
  return msg.includes('insufficient') || msg.includes('scope') || msg.includes('403');
}

function normalizeTaskItem(item, listId) {
  return {
    id: String(item.id || ''),
    listId: String(listId || '@default'),
    parent: item.parent ? String(item.parent) : '',
    title: String(item.title || '').trim() || '(بدون عنوان)',
    notes: String(item.notes || '').trim(),
    status: item.status === 'completed' ? 'completed' : 'needsAction',
    completed: item.status === 'completed',
    due: item.due ? String(item.due).slice(0, 10) : '',
    updated: item.updated || '',
    position: item.position || '',
  };
}

const DEDICATED_TASK_LIST_NAME = 'MSI PC';

async function fetchGoogleTasksData(auth, preferredListId = '') {
  const fresh = await ensureFreshToken(auth);
  if (!fresh?.accessToken) {
    return { auth: fresh, lists: [], tasks: [], activeListId: '@default', scopeMissing: false };
  }
  const headers = { Authorization: `Bearer ${fresh.accessToken}` };
  try {
    const listsRes = await fetchJson('https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=50', { headers });
    const lists = (listsRes?.items || []).map(l => ({ id: String(l.id), title: String(l.title || 'لیست') }));
    let target = lists.find(l => l.title.trim().toLowerCase() === DEDICATED_TASK_LIST_NAME.toLowerCase());
    if (!target && preferredListId && lists.some(l => l.id === preferredListId)) {
      target = lists.find(l => l.id === preferredListId);
    }
    if (!target) {
      try {
        const created = await fetchJson('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: DEDICATED_TASK_LIST_NAME }),
        });
        if (created?.id) {
          target = { id: String(created.id), title: String(created.title || DEDICATED_TASK_LIST_NAME) };
          lists.push(target);
        }
      } catch {}
    }
    const activeListId = target?.id || lists[0]?.id || '@default';
    const tasksUrl = `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(activeListId)}/tasks?showCompleted=true&showHidden=false&maxResults=100`;
    const tasksRes = await fetchJson(tasksUrl, { headers });
    const tasks = (tasksRes?.items || [])
      .filter(it => !it.deleted && (it.title || '').trim())
      .map(it => normalizeTaskItem(it, activeListId));
    // Active tasks first (by position), completed tasks at bottom
    tasks.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return String(a.position).localeCompare(String(b.position));
    });
    return { auth: fresh, lists, tasks, activeListId, scopeMissing: false };
  } catch (err) {
    if (isInsufficientScopeError(err)) {
      return { auth: fresh, lists: [], tasks: [], activeListId: '@default', scopeMissing: true };
    }
    throw err;
  }
}

async function createGoogleTask(auth, listId = '@default', { title, notes = '', due = '', parent = '' } = {}) {
  const fresh = await ensureFreshToken(auth);
  if (!fresh?.accessToken) throw new Error('حساب گوگل متصل نیست.');
  const body = {
    title: String(title || '').trim(),
  };
  if (notes && String(notes).trim()) body.notes = String(notes).trim();
  if (due && /^\d{4}-\d{2}-\d{2}$/.test(due)) {
    body.due = `${due}T00:00:00.000Z`;
  }
  const qs = parent ? `?parent=${encodeURIComponent(parent)}` : '';
  const created = await fetchJson(`https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks${qs}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${fresh.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { auth: fresh, task: normalizeTaskItem(created, listId) };
}

async function updateGoogleTask(auth, listId = '@default', taskId, patch = {}) {
  const fresh = await ensureFreshToken(auth);
  if (!fresh?.accessToken) throw new Error('حساب گوگل متصل نیست.');
  const url = `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`;
  const body = {};
  if (typeof patch.title === 'string') body.title = patch.title.trim();
  if (typeof patch.completed === 'boolean') {
    body.status = patch.completed ? 'completed' : 'needsAction';
    if (!patch.completed) body.completed = null;
  }
  if ('due' in patch) {
    body.due = patch.due && /^\d{4}-\d{2}-\d{2}$/.test(patch.due) ? `${patch.due}T00:00:00.000Z` : null;
  }
  if ('notes' in patch) {
    body.notes = String(patch.notes || '').trim();
  }
  const updated = await fetchJson(url, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${fresh.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { auth: fresh, task: normalizeTaskItem(updated, listId) };
}

async function deleteGoogleTask(auth, listId = '@default', taskId) {
  const fresh = await ensureFreshToken(auth);
  if (!fresh?.accessToken) throw new Error('حساب گوگل متصل نیست.');
  const url = `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${fresh.accessToken}` },
      signal: ctrl.signal,
    });
    if (!res.ok && res.status !== 204 && res.status !== 404) throw new Error(`HTTP ${res.status}`);
    return { auth: fresh, ok: true };
  } finally {
    clearTimeout(timer);
  }
}

async function clearCompletedGoogleTasks(auth, listId = '@default') {
  const fresh = await ensureFreshToken(auth);
  if (!fresh?.accessToken) throw new Error('حساب گوگل متصل نیست.');
  const url = `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/clear`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${fresh.accessToken}` },
      signal: ctrl.signal,
    });
    if (!res.ok && res.status !== 204) throw new Error(`HTTP ${res.status}`);
    return { auth: fresh, ok: true };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Creates a Google Calendar event with popup reminders (15m & 5m before) linked to a task.
 */
async function createCalendarReminderEvent(auth, { title, notes = '', startIso, timeZone = 'Asia/Tehran' } = {}) {
  const fresh = await ensureFreshToken(auth);
  if (!fresh?.accessToken) throw new Error('حساب گوگل متصل نیست.');
  const startMs = Date.parse(startIso);
  if (!Number.isFinite(startMs)) throw new Error('زمان یادآور معتبر نیست.');
  const endMs = startMs + 30 * 60 * 1000;
  const body = {
    summary: `یادآور تسک: ${String(title || '').trim()}`,
    description: notes ? `${notes}\n\nایجاد شده از تسک‌های Persian Glass Widget` : 'ایجاد شده از تسک‌های Persian Glass Widget',
    start: { dateTime: new Date(startMs).toISOString(), timeZone },
    end: { dateTime: new Date(endMs).toISOString(), timeZone },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 15 },
        { method: 'popup', minutes: 5 },
      ],
    },
  };
  const created = await fetchJson('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: { Authorization: `Bearer ${fresh.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { auth: fresh, event: created };
}

function addMinutesLocal(localIso, minutes) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(localIso || ''));
  if (!m) throw new Error('زمان رویداد معتبر نیست.');
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0)));
  dt.setUTCMinutes(dt.getUTCMinutes() + minutes);
  const pad = n => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}:00`;
}

function customCalendarBody({ text, startIso, timeZone, rule }) {
  const clean = String(text || '').trim();
  if (!clean) throw new Error('متن رویداد خالی است.');
  const start = String(startIso || '');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(start)) throw new Error('زمان رویداد معتبر نیست.');
  const startLocal = start.length === 16 ? `${start}:00` : start;
  const body = {
    summary: `یادآور: ${clean}`,
    description: 'یادآور سفارشی ساخته‌شده در Persian Glass Widget',
    start: { dateTime: startLocal, timeZone: timeZone || 'Asia/Tehran' },
    end: { dateTime: addMinutesLocal(startLocal, 15), timeZone: timeZone || 'Asia/Tehran' },
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] },
  };
  if (rule) body.recurrence = [rule];
  return body;
}

async function createCustomCalendarEvent(auth, opts = {}) {
  const fresh = await ensureFreshToken(auth);
  if (!fresh?.accessToken) throw new Error('حساب گوگل متصل نیست.');
  const created = await fetchJson('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: { Authorization: `Bearer ${fresh.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(customCalendarBody(opts)),
  });
  return { auth: fresh, event: created };
}

async function updateCustomCalendarEvent(auth, eventId, opts = {}) {
  const fresh = await ensureFreshToken(auth);
  if (!fresh?.accessToken) throw new Error('حساب گوگل متصل نیست.');
  const id = String(eventId || '').trim();
  if (!id) throw new Error('شناسه رویداد تقویم موجود نیست.');
  const body = customCalendarBody(opts);
  // An omitted recurrence on PATCH would leave an old weekly/monthly rule in place, so an edit to
  // one-time must send an explicit empty array.
  if (!opts.rule) body.recurrence = [];
  const updated = await fetchJson(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${fresh.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { auth: fresh, event: updated };
}

async function deleteCustomCalendarEvent(auth, eventId) {
  const fresh = await ensureFreshToken(auth);
  if (!fresh?.accessToken) throw new Error('حساب گوگل متصل نیست.');
  const id = String(eventId || '').trim();
  if (!id) return { auth: fresh, ok: true };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${fresh.accessToken}` },
      signal: ctrl.signal,
    });
    if (!res.ok && res.status !== 404 && res.status !== 410) throw new Error(`HTTP ${res.status}`);
    return { auth: fresh, ok: true };
  } finally {
    clearTimeout(timer);
  }
}

async function createGoogleTaskList(auth, title) {
  const fresh = await ensureFreshToken(auth);
  if (!fresh?.accessToken) throw new Error('حساب گوگل متصل نیست.');
  const clean = String(title || '').trim();
  if (!clean) throw new Error('نام لیست نمی‌تواند خالی باشد.');
  const created = await fetchJson('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
    method: 'POST',
    headers: { Authorization: `Bearer ${fresh.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: clean }),
  });
  return { auth: fresh, list: { id: String(created.id), title: String(created.title || clean) } };
}

async function deleteGoogleTaskList(auth, listId) {
  const fresh = await ensureFreshToken(auth);
  if (!fresh?.accessToken) throw new Error('حساب گوگل متصل نیست.');
  const cleanId = String(listId || '').trim();
  if (!cleanId || cleanId === '@default') throw new Error('لیست پیش‌فرض قابل حذف نیست.');
  const url = `https://tasks.googleapis.com/tasks/v1/users/@me/lists/${encodeURIComponent(cleanId)}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${fresh.accessToken}` },
      signal: ctrl.signal,
    });
    if (!res.ok && res.status !== 204 && res.status !== 404) throw new Error(`HTTP ${res.status}`);
    return { auth: fresh, ok: true };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Deletes a task together with all of its subtasks (Google Tasks allows one level of nesting).
 * Subtasks are removed first so nothing is left orphaned in the list.
 */
async function deleteGoogleTaskTree(auth, listId = '@default', taskId) {
  let fresh = auth;
  let items = [];
  try {
    const token = await ensureFreshToken(auth);
    if (token?.accessToken) {
      fresh = token;
      const url = `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks?showCompleted=true&showHidden=true&maxResults=100`;
      const res = await fetchJson(url, { headers: { Authorization: `Bearer ${fresh.accessToken}` } });
      items = (res?.items || []).map(it => ({
        id: String(it.id || ''),
        parent: it.parent ? String(it.parent) : '',
      }));
    }
  } catch {}
  const ids = [String(taskId)];
  let changed = true;
  while (changed) {
    changed = false;
    for (const it of items) {
      if (it.parent && ids.includes(it.parent) && !ids.includes(it.id)) {
        ids.push(it.id);
        changed = true;
      }
    }
  }
  for (const id of ids.slice(1)) {
    try {
      const r = await deleteGoogleTask(fresh, listId, id);
      if (r?.auth) fresh = r.auth;
    } catch {}
  }
  const result = await deleteGoogleTask(fresh, listId, taskId);
  return { ...result, deletedIds: ids };
}

module.exports = {
  startGoogleOAuth,
  fetchGoogleOAuthData,
  parseIcsEventsForDate,
  fetchCalendarIcsEvents,
  fetchGmailImapUnread,
  fetchGoogleTasksData,
  createGoogleTask,
  updateGoogleTask,
  deleteGoogleTask,
  deleteGoogleTaskTree,
  clearCompletedGoogleTasks,
  createGoogleTaskList,
  deleteGoogleTaskList,
  createCalendarReminderEvent,
  createCustomCalendarEvent,
  updateCustomCalendarEvent,
  deleteCustomCalendarEvent,
};
