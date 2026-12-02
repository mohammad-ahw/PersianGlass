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
        'https://www.googleapis.com/auth/calendar.readonly',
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

  // 2. Google Calendar events for the city's today
  const events = [];
  try {
    const clock = calendar.cityClock(timeZone, now);
    const { dayStartMs, dayEndMs } = getCityDayBoundsUtc(clock);
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(new Date(dayStartMs).toISOString())}&timeMax=${encodeURIComponent(new Date(dayEndMs - 1000).toISOString())}&singleEvents=true&orderBy=startTime&maxResults=8`;
    const cal = await fetchJson(url, { headers });
    for (const ev of (cal?.items || [])) {
      let timeStr = '';
      if (ev.start?.dateTime) {
        const sc = calendar.cityClock(timeZone, new Date(ev.start.dateTime));
        timeStr = `${String(sc.hh).padStart(2, '0')}:${String(sc.mm).padStart(2, '0')}`;
      }
      events.push({ title: String(ev.summary || '(بدون عنوان)'), time: timeStr });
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

module.exports = {
  startGoogleOAuth,
  fetchGoogleOAuthData,
  parseIcsEventsForDate,
  fetchCalendarIcsEvents,
  fetchGmailImapUnread,
};
