'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const calendar = require('../src/calendar');

test('calendar: bundled holiday data exists for 1405 and 1406', () => {
  assert.equal(calendar.hasYear(1405), true);
  assert.equal(calendar.hasYear(1406), true);
});

test('calendar: toJalali and toGregorian round-trip', () => {
  const g = calendar.toGregorian(1405, 1, 1);
  assert.ok(g instanceof Date);
  const j = calendar.toJalali(g);
  assert.deepEqual(j, { year: 1405, month: 1, day: 1 });
});

test('calendar: cityClock returns valid Tehran clock', () => {
  const c = calendar.cityClock('Asia/Tehran', new Date('2026-12-03T10:00:00Z'));
  assert.equal(c.y, 2026);
  assert.equal(c.m, 12);
  assert.equal(c.d, 3);
  assert.equal(c.hh, 13);
  assert.equal(c.mm, 30);
});
