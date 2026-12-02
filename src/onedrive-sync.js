'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

const MS_SCOPES = 'Tasks.ReadWrite Files.ReadWrite User.Read offline_access';

function base64Url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function fetchJson(url, options = {}, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    if (!res.ok) {
      const err = new Error(json?.error_description || json?.error?.message || `HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(url, options = {}, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    const text = await res.text();
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const j = JSON.parse(text);
        if (j?.error?.message) msg = j.error.message;
      } catch {}
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function detectLocalOneDriveDir() {
  const candidates = [
    process.env.OneDriveConsumer,
    process.env.OneDrive,
    process.env.OneDriveCommercial,
    path.join(process.env.USERPROFILE || '', 'OneDrive'),
  ].filter(Boolean);

  for (const dir of candidates) {
    try {
      if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) return dir;
    } catch {}
  }
  return '';
}

function getDefaultLocalTodoPath() {
  const od = detectLocalOneDriveDir();
  if (!od) return '';
  return path.join(od, 'widget-todo.md');
}

function parseTodoText(content, source = 'onedrive-local', extra = {}) {
  const lines = String(content || '').split(/\r?\n/);
  const items = [];
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;

    const md = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (md) {
      items.push({
        id: `line:${i}`,
        lineIndex: i,
        title: md[2].trim(),
        done: md[1].toLowerCase() === 'x',
        source,
        ...extra,
      });
      continue;
    }

    if (!trimmed.startsWith('#')) {
      const clean = trimmed.replace(/^[-*•]\s+/, '').trim();
      if (clean) {
        items.push({
          id: `line:${i}`,
          lineIndex: i,
          title: clean,
          done: false,
          source,
          ...extra,
        });
      }
    }
  }
  return items;
}

function parseTodoContentByExt(ext, raw, source, extra = {}) {
  if (ext === '.json') {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.map((t, idx) => ({
      id: String(t.id ?? idx),
      title: String(t.title || t.text || '').trim(),
      done: Boolean(t.done || t.completed),
      source,
      ...extra,
    })).filter(x => x.title);
  }
  return parseTodoText(raw, source, extra);
}

function applyToggleToContent(ext, raw, itemId) {
  if (ext === '.json') {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return null;
    const targetItem = arr.find((t, idx) => String(t.id ?? idx) === String(itemId));
    if (!targetItem) return null;
    targetItem.done = !targetItem.done;
    return JSON.stringify(arr, null, 2);
  }

  if (!String(itemId).startsWith('line:')) return null;
  const lineIdx = parseInt(String(itemId).slice(5), 10);
  const lines = String(raw || '').split(/\r?\n/);
  if (Number.isNaN(lineIdx) || lineIdx < 0 || lineIdx >= lines.length) return null;

  const line = lines[lineIdx];
  const md = line.match(/^(\s*[-*]\s+\[)([ xX])(\]\s+.+)$/);
  if (md) {
    const nextMark = md[2] === ' ' ? 'x' : ' ';
    lines[lineIdx] = md[1] + nextMark + md[3];
  } else {
    const clean = line.trim().replace(/^[-*•]\s+/, '');
    lines[lineIdx] = `- [x] ${clean}`;
  }
  return lines.join('\n');
}

function applyAppendToContent(ext, raw, title) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) return raw;
  if (ext === '.json') {
    let arr = [];
    try { arr = JSON.parse(raw || '[]'); } catch {}
    if (!Array.isArray(arr)) arr = [];
    arr.unshift({ id: Date.now().toString(), title: cleanTitle, done: false });
    return JSON.stringify(arr, null, 2);
  }
  const existing = String(raw || '');
  const prefix = existing.trim() ? (existing.endsWith('\n') ? '' : '\n') : '# کارهای من\n';
  return `${existing}${prefix}- [ ] ${cleanTitle}\n`;
}

// --- Local OneDrive folder helpers ---

function readLocalOneDriveTodos(filePath) {
  const target = String(filePath || '').trim();
  if (!target) return [];
  try {
    if (!fs.existsSync(target)) return [];
    const ext = path.extname(target).toLowerCase();
    const raw = fs.readFileSync(target, 'utf8');
    return parseTodoContentByExt(ext, raw, 'onedrive-local');
  } catch {
    return [];
  }
}

function toggleLocalOneDriveTodo(filePath, itemId) {
  const target = String(filePath || '').trim();
  if (!target || !fs.existsSync(target)) return false;
  const ext = path.extname(target).toLowerCase();
  const raw = fs.readFileSync(target, 'utf8');
  const next = applyToggleToContent(ext, raw, itemId);
  if (next == null) return false;
  fs.writeFileSync(target, next, 'utf8');
  return true;
}

function addLocalOneDriveTodo(filePath, title) {
  const target = String(filePath || '').trim();
  const cleanTitle = String(title || '').trim();
  if (!target || !cleanTitle) return false;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const ext = path.extname(target).toLowerCase();
  const existing = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  fs.writeFileSync(target, applyAppendToContent(ext, existing, cleanTitle), 'utf8');
  return true;
}

// --- Microsoft Browser OAuth 2.0 PKCE (To Do + OneDrive Cloud) ---

function startMicrosoftOAuth(clientId, openExternal) {
  const cleanId = String(clientId || '').trim();
  if (!cleanId) return Promise.reject(new Error('Azure Client ID وارد نشده است.'));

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
        const errDesc = reqUrl.searchParams.get('error_description');
        const code = reqUrl.searchParams.get('code');
        const retState = reqUrl.searchParams.get('state');

        if (errParam || !code || retState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<html dir="rtl"><body style="font-family:Tahoma;padding:30px"><h3>ورود مایکروسافت لغو شد یا خطا رخ داد.</h3></body></html>');
          if (!settled) { settled = true; reject(new Error(errDesc || errParam || 'Microsoft OAuth failed')); }
          server.close();
          return;
        }

        const addr = server.address();
        const redirectUri = `http://127.0.0.1:${addr.port}/callback`;

        const tokenBody = new URLSearchParams({
          client_id: cleanId,
          scope: MS_SCOPES,
          code,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
          code_verifier: verifier,
        });

        const tok = await fetchJson('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: tokenBody.toString(),
        });

        let email = '';
        try {
          const me = await fetchJson('https://graph.microsoft.com/v1.0/me?$select=userPrincipalName,mail,displayName', {
            headers: { Authorization: `Bearer ${tok.access_token}` },
          });
          email = me?.mail || me?.userPrincipalName || me?.displayName || '';
        } catch {}

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<html dir="rtl"><body style="font-family:Tahoma;background:#101522;color:#f4f6fa;padding:40px;text-align:center"><h2>حساب مایکروسافت (To Do + OneDrive) متصل شد</h2><p>می‌توانید این تب را ببندید و به ویجت برگردید.</p></body></html>');

        if (!settled) {
          settled = true;
          resolve({
            clientId: cleanId,
            email,
            accessToken: tok.access_token,
            refreshToken: tok.refresh_token || '',
            expiresAt: Date.now() + (tok.expires_in || 3500) * 1000,
          });
        }
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Microsoft OAuth Error');
        if (!settled) { settled = true; reject(e); }
      } finally {
        setTimeout(() => server.close(), 300);
      }
    });

    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      const redirectUri = `http://127.0.0.1:${port}/callback`;
      const authUrl = new URL('https://login.microsoftonline.com/common/oauth2/v2.0/authorize');
      authUrl.searchParams.set('client_id', cleanId);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_mode', 'query');
      authUrl.searchParams.set('scope', MS_SCOPES);
      authUrl.searchParams.set('code_challenge', challenge);
      authUrl.searchParams.set('code_challenge_method', 'S256');
      authUrl.searchParams.set('state', state);
      openExternal(authUrl.toString());
    });

    setTimeout(() => {
      if (!settled) {
        settled = true;
        server.close();
        reject(new Error('زمان ورود مایکروسافت به پایان رسید.'));
      }
    }, 180000);
  });
}

async function ensureFreshMsToken(auth) {
  if (!auth?.accessToken) return null;
  if (Date.now() < (auth.expiresAt || 0) - 60000) return auth;
  if (!auth.refreshToken || !auth.clientId) return auth;

  const body = new URLSearchParams({
    client_id: auth.clientId,
    scope: MS_SCOPES,
    refresh_token: auth.refreshToken,
    grant_type: 'refresh_token',
  });
  const tok = await fetchJson('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  return {
    ...auth,
    accessToken: tok.access_token,
    refreshToken: tok.refresh_token || auth.refreshToken,
    expiresAt: Date.now() + (tok.expires_in || 3500) * 1000,
  };
}

// --- Microsoft To Do Graph API ---

async function fetchMicrosoftTodos(auth) {
  const fresh = await ensureFreshMsToken(auth);
  if (!fresh?.accessToken) return { auth: fresh, todos: [] };

  const headers = { Authorization: `Bearer ${fresh.accessToken}` };
  const listsRes = await fetchJson('https://graph.microsoft.com/v1.0/me/todo/lists', { headers });
  const lists = listsRes?.value || [];
  const defaultList = lists.find(l => l.wellknownListName === 'defaultList') || lists[0];
  if (!defaultList) return { auth: fresh, todos: [] };

  const tasksRes = await fetchJson(
    `https://graph.microsoft.com/v1.0/me/todo/lists/${encodeURIComponent(defaultList.id)}/tasks?$filter=status ne 'completed'&$top=12`,
    { headers }
  );
  const todos = (tasksRes?.value || []).map(t => ({
    id: t.id,
    listId: defaultList.id,
    title: t.title || '',
    done: t.status === 'completed',
    source: 'ms-todo',
  })).filter(t => t.title);

  return { auth: fresh, todos };
}

async function completeMicrosoftTodo(auth, listId, taskId) {
  const fresh = await ensureFreshMsToken(auth);
  if (!fresh?.accessToken || !listId || !taskId) return fresh;
  await fetchJson(
    `https://graph.microsoft.com/v1.0/me/todo/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${fresh.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'completed' }),
    }
  );
  return fresh;
}

async function createMicrosoftTodo(auth, title) {
  const fresh = await ensureFreshMsToken(auth);
  const cleanTitle = String(title || '').trim();
  if (!fresh?.accessToken || !cleanTitle) return fresh;

  const headers = { Authorization: `Bearer ${fresh.accessToken}` };
  const listsRes = await fetchJson('https://graph.microsoft.com/v1.0/me/todo/lists', { headers });
  const lists = listsRes?.value || [];
  const defaultList = lists.find(l => l.wellknownListName === 'defaultList') || lists[0];
  if (!defaultList) return fresh;

  await fetchJson(
    `https://graph.microsoft.com/v1.0/me/todo/lists/${encodeURIComponent(defaultList.id)}/tasks`,
    {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: cleanTitle }),
    }
  );
  return fresh;
}

// --- OneDrive Cloud Graph API (/me/drive/root:/path:/content) ---

function encodeDrivePath(cloudPath) {
  return String(cloudPath || 'widget-todo.md')
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/');
}

async function listOneDriveCloudFiles(auth) {
  const fresh = await ensureFreshMsToken(auth);
  if (!fresh?.accessToken) return { auth: fresh, files: [] };

  const res = await fetchJson(
    'https://graph.microsoft.com/v1.0/me/drive/root/children?$select=name,size,file&$top=40',
    { headers: { Authorization: `Bearer ${fresh.accessToken}` } }
  );
  const files = (res?.value || [])
    .filter(x => x.file && /\.(md|txt|json)$/i.test(x.name))
    .map(x => x.name);
  return { auth: fresh, files };
}

async function fetchOneDriveCloudTodos(auth, cloudPath) {
  const fresh = await ensureFreshMsToken(auth);
  const cleanPath = String(cloudPath || '').trim();
  if (!fresh?.accessToken || !cleanPath) return { auth: fresh, todos: [], exists: false };

  const encoded = encodeDrivePath(cleanPath);
  const url = `https://graph.microsoft.com/v1.0/me/drive/root:/${encoded}:/content`;

  try {
    const raw = await fetchText(url, { headers: { Authorization: `Bearer ${fresh.accessToken}` } });
    const ext = path.extname(cleanPath).toLowerCase();
    const todos = parseTodoContentByExt(ext, raw, 'onedrive-cloud', { cloudPath: cleanPath });
    return { auth: fresh, todos, exists: true };
  } catch (err) {
    if (err.status === 404) {
      return { auth: fresh, todos: [], exists: false };
    }
    throw err;
  }
}

async function putOneDriveCloudContent(auth, cloudPath, content) {
  const fresh = await ensureFreshMsToken(auth);
  const cleanPath = String(cloudPath || 'widget-todo.md').trim();
  if (!fresh?.accessToken) return fresh;

  const encoded = encodeDrivePath(cleanPath);
  const ext = path.extname(cleanPath).toLowerCase();
  const contentType = ext === '.json' ? 'application/json' : 'text/plain; charset=utf-8';
  await fetchText(`https://graph.microsoft.com/v1.0/me/drive/root:/${encoded}:/content`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${fresh.accessToken}`,
      'Content-Type': contentType,
    },
    body: content,
  });
  return fresh;
}

async function toggleOneDriveCloudTodo(auth, cloudPath, itemId) {
  const fresh = await ensureFreshMsToken(auth);
  const cleanPath = String(cloudPath || '').trim();
  if (!fresh?.accessToken || !cleanPath) return fresh;

  const encoded = encodeDrivePath(cleanPath);
  const url = `https://graph.microsoft.com/v1.0/me/drive/root:/${encoded}:/content`;
  const raw = await fetchText(url, { headers: { Authorization: `Bearer ${fresh.accessToken}` } });
  const ext = path.extname(cleanPath).toLowerCase();
  const next = applyToggleToContent(ext, raw, itemId);
  if (next == null) return fresh;
  return await putOneDriveCloudContent(fresh, cleanPath, next);
}

async function addOneDriveCloudTodo(auth, cloudPath, title) {
  const fresh = await ensureFreshMsToken(auth);
  const cleanPath = String(cloudPath || 'widget-todo.md').trim();
  if (!fresh?.accessToken || !title?.trim()) return fresh;

  const encoded = encodeDrivePath(cleanPath);
  let existing = '';
  try {
    existing = await fetchText(`https://graph.microsoft.com/v1.0/me/drive/root:/${encoded}:/content`, {
      headers: { Authorization: `Bearer ${fresh.accessToken}` },
    });
  } catch (err) {
    if (err.status !== 404) throw err;
  }
  const ext = path.extname(cleanPath).toLowerCase();
  const next = applyAppendToContent(ext, existing, title);
  return await putOneDriveCloudContent(fresh, cleanPath, next);
}

module.exports = {
  detectLocalOneDriveDir,
  getDefaultLocalTodoPath,
  readLocalOneDriveTodos,
  toggleLocalOneDriveTodo,
  addLocalOneDriveTodo,
  startMicrosoftOAuth,
  fetchMicrosoftTodos,
  completeMicrosoftTodo,
  createMicrosoftTodo,
  listOneDriveCloudFiles,
  fetchOneDriveCloudTodos,
  putOneDriveCloudContent,
  toggleOneDriveCloudTodo,
  addOneDriveCloudTodo,
};
