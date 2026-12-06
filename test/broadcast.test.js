'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const broadcast = require('../src/broadcast');

test('broadcast: parses a JSON announcement with pulse and colour', () => {
  const ann = broadcast.normalizeAnnouncement({
    event: 'message',
    id: 'abc123',
    message: JSON.stringify({ title: 'بروزرسانی', body: 'نسخه جدید آمد', pulse: true, color: '#6fe3a0' }),
  });
  assert.deepEqual(ann, {
    id: 'abc123',
    title: 'بروزرسانی',
    body: 'نسخه جدید آمد',
    pulse: true,
    color: '#6fe3a0',
    flight: false,
  });
});

test('broadcast: a flight alarm needs no body and keeps its flag', () => {
  const ann = broadcast.normalizeAnnouncement({
    event: 'message',
    id: 'f1',
    message: JSON.stringify({ flight: true, color: '#f6f9ff' }),
  });
  assert.equal(ann.flight, true);
  assert.equal(ann.color, '#f6f9ff');
  assert.equal(ann.body.length > 0, true);
});

test('broadcast: plain text becomes the body and a bad colour is dropped', () => {
  const ann = broadcast.normalizeAnnouncement({ event: 'message', id: 'x', message: 'سلام', title: 'عنوان' });
  assert.equal(ann.body, 'سلام');
  assert.equal(ann.title, 'عنوان');
  assert.equal(ann.pulse, false);
  assert.equal(ann.color, '');
});

test('broadcast: ignores open/keepalive events and empty bodies', () => {
  assert.equal(broadcast.normalizeAnnouncement({ event: 'open' }), null);
  assert.equal(broadcast.normalizeAnnouncement({ event: 'keepalive' }), null);
  assert.equal(broadcast.normalizeAnnouncement({ event: 'message', message: '   ' }), null);
});

test('broadcast: rejects unauthorised colour formats and caps lengths', () => {
  const ann = broadcast.normalizeAnnouncement({
    event: 'message',
    message: JSON.stringify({ body: 'x'.repeat(400), color: 'red; background:url(x)' }),
  });
  assert.equal(ann.color, '');
  assert.equal(ann.body.length, 300);
});
