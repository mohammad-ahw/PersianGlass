'use strict';

const fs = require('fs');
const path = require('path');

// Knowing the topic is the only way to publish to it, and the widget holds one long-lived stream
// to this address, so an announcement reaches every running copy within a second instead of
// waiting for a polling interval.
const TOPIC = 'pgw-mh-9f4c1a7e5b2d8c3';
const STREAM_URL = `https://ntfy.sh/${TOPIC}/json`;

function readState(statePath) {
  try {
    const raw = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    return typeof raw.lastId === 'string' ? raw.lastId : '';
  } catch {
    return '';
  }
}

function writeState(statePath, lastId) {
  try {
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    fs.writeFileSync(statePath, JSON.stringify({ lastId }), 'utf8');
  } catch {}
}

/**
 * Turns one streamed ntfy message into an announcement, or null when it is not one.
 * The body may be JSON ({ title, body, pulse, color }) or plain text, which then becomes the body.
 */
function normalizeAnnouncement(message) {
  if (!message || message.event !== 'message' || !message.message) return null;
  let payload;
  try {
    payload = JSON.parse(message.message);
  } catch {
    payload = { body: String(message.message) };
  }
  if (!payload || typeof payload !== 'object') return null;

  // The flight alarm carries no text of its own: its line and animation live in the app, so the
  // message only has to say "flight".
  const flight = payload.flight === true;
  const body = String(payload.body || '').trim().slice(0, 300);
  if (!body && !flight) return null;
  const title = String(payload.title || message.title || 'Persian Glass').trim().slice(0, 80);
  const color = /^#[0-9a-f]{6}$/i.test(String(payload.color || '')) ? String(payload.color) : '';

  return {
    id: String(message.id || ''),
    title: title || 'Persian Glass',
    body: body || title,
    pulse: payload.pulse === true,
    color,
    flight,
  };
}

/**
 * Keeps one streaming HTTP connection open and reconnects with a capped backoff.
 * `lastId` persists so a reconnect replays nothing that was already shown, while messages sent
 * while the widget was closed are still delivered once.
 */
function createBroadcastClient({ statePath, onAnnouncement, log = () => {} }) {
  let stopped = false;
  let started = false;
  let abort = null;
  let lastId = readState(statePath);
  let retryMs = 2000;

  async function connect() {
    abort = new AbortController();
    const url = `${STREAM_URL}?since=${encodeURIComponent(lastId || '0')}`;
    const res = await fetch(url, {
      signal: abort.signal,
      headers: { 'User-Agent': 'PersianGlass-Broadcast' },
    });
    if (!res.ok || !res.body) throw new Error(`stream HTTP ${res.status}`);

    log(`stream open (since=${lastId || '0'})`);
    retryMs = 2000;

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const text = line.trim();
        if (!text) continue;
        let msg;
        try {
          msg = JSON.parse(text);
        } catch {
          continue;
        }
        if (msg.event !== 'message') continue;
        if (msg.id) {
          lastId = String(msg.id);
          writeState(statePath, lastId);
        }
        const ann = normalizeAnnouncement(msg);
        if (!ann) continue;
        log(`received "${ann.title}" (pulse=${ann.pulse})`);
        try {
          onAnnouncement(ann);
        } catch (err) {
          log(`handler failed :: ${err?.message || err}`);
        }
      }
    }
  }

  async function loop() {
    while (!stopped) {
      try {
        await connect();
      } catch (err) {
        if (stopped) return;
        log(`stream error :: ${err?.message || err}; retry in ${retryMs}ms`);
      }
      if (stopped) return;
      await new Promise(resolve => setTimeout(resolve, retryMs));
      retryMs = Math.min(retryMs * 2, 30000);
    }
  }

  return {
    topic: TOPIC,
    start() {
      if (started) return;
      started = true;
      loop();
    },
    stop() {
      stopped = true;
      try {
        abort?.abort();
      } catch {}
    },
  };
}

/** Publishes one announcement to the topic; every listening widget receives it within a second. */
async function publishAnnouncement(payload) {
  const res = await fetch(`https://ntfy.sh/${TOPIC}`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    body: JSON.stringify(payload || {}),
  });
  if (!res.ok) throw new Error(`publish HTTP ${res.status}`);
  return res.json();
}

module.exports = { TOPIC, createBroadcastClient, normalizeAnnouncement, publishAnnouncement };
