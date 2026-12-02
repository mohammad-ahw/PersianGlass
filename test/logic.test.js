'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const LOGIC = require('../src/logic');

test('logic: jalali conversion and Persian digits', () => {
  const j = LOGIC.jalali(new Date(2026, 2, 21, 12)); // 2026-03-21 = 1405-01-01
  assert.deepEqual(j, { y: 1405, m: 1, d: 1 });
  assert.equal(LOGIC.fa('1405/01/01'), '۱۴۰۵/۰۱/۰۱');
});

test('logic: azanTimes and azanState for Tehran', () => {
  const times = LOGIC.azanTimes(new Date(2026, 11, 3, 12), 35.6892, 51.389, 3.5);
  assert.equal(times.length, 3);
  assert.equal(times[0][0], 'sobh');
  assert.equal(times[1][0], 'zuhr');
  assert.equal(times[2][0], 'maghrib');
  assert.ok(times[0][2] < times[1][2] && times[1][2] < times[2][2]);

  const active = LOGIC.azanState(times[1][2] + 1, times);
  assert.equal(active.active, true);
  assert.equal(active.key, 'zuhr');
});

test('logic: workState handles weekend, holiday, work hours, and done', () => {
  assert.equal(LOGIC.workState(5, 600, { mode: 'thufri' }).cls, 'hol');
  assert.equal(LOGIC.workState(0, 600, { holiday: true, holidayTitle: 'عید' }).text, 'عید');
  assert.equal(LOGIC.workState(0, 300, { start: 420, end: 960 }).cls, 'off');
  assert.equal(LOGIC.workState(0, 945, { start: 420, end: 960 }).cls, 'almost');
  assert.equal(LOGIC.workState(0, 970, { start: 420, end: 960 }).cls, 'done');
});

test('logic: derive produces valid weather visual model', () => {
  const s = LOGIC.derive({ t: 22, w: 12, wmo: 0, cc: 10, m: 720, sr: 390, ss: 1050, date: new Date(2026, 4, 10, 12) });
  assert.equal(s.kind, 'clear');
  assert.equal(s.phase, 'day');
  assert.ok(s.sun);
  assert.match(LOGIC.tintFor(s), /^rgba\(/);
});
