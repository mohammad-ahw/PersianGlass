'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const reminders = require('../src/calendar-reminders');
const calendar = require('../src/calendar');
const googleSync = require('../src/google-sync');

test('classifyCalendarEvent: detects birthday, interview, meeting, task, travel, occasion, and neutral', () => {
  assert.equal(reminders.classifyCalendarEvent('تولد علی', { allDay: true }).category, 'birthday');
  assert.equal(reminders.classifyCalendarEvent('Birthday party').category, 'birthday');
  assert.equal(reminders.classifyCalendarEvent('مصاحبه فنی شرکت').category, 'interview');
  assert.equal(reminders.classifyCalendarEvent('Tech Interview').category, 'interview');
  assert.equal(reminders.classifyCalendarEvent('جلسه تیم محصول').category, 'meeting');
  assert.equal(reminders.classifyCalendarEvent('پرداخت قسط بیمه').category, 'task');
  assert.equal(reminders.classifyCalendarEvent('پرواز تهران شیراز').category, 'travel');
  assert.equal(reminders.classifyCalendarEvent('سالگرد ازدواج', { allDay: true }).category, 'occasion');
  assert.equal(reminders.classifyCalendarEvent('هر چیزی', { neutral: true }).category, 'neutral');
});

test('calendar.buildMonthGrid: includes isoDate and holidayTitle on cells', () => {
  const cells = calendar.buildMonthGrid(1405, 1, new Date('2026-03-21T10:00:00Z'));
  assert.ok(cells.length >= 28);
  const firstOfMonth = cells.find(c => c.isoDate === '2026-03-21');
  assert.ok(firstOfMonth);
  assert.ok(firstOfMonth.holidayTitle.length > 0);
});

test('calendarReminders: collectDueReminders triggers 15m/5m timed and 1d/0d all-day notices', () => {
  const res = reminders.collectDueReminders({
    state: { v: 1, seeded: true, seen: { 'ev1@1000': 1 }, sent: {} },
    events: [
      { id: 'ev1', title: 'جلسه', allDay: false, startMs: 1000 + 4 * 60000, time: '10:00' },
      { id: 'bd1', title: 'تولد', allDay: true, startDate: '2026-12-08' },
    ],
    nowMs: 1000,
    todayIso: '2026-12-07',
  });
  assert.equal(res.notices.length, 2);
  assert.equal(res.notices[0].kind, 'm5');
  assert.equal(res.notices[1].kind, 'd1');
});
