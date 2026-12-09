'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const n = require('../src/custom-notifications');

const clockAt = (isoDate, hh, mm) => ({
  isoDate,
  hh,
  mm,
  dow: n.weekdayOfIso(isoDate),
});

test('custom notifications: normalizes a daily reminder and validates required fields', () => {
  const daily = n.normalizeNotification({
    text: 'دارو',
    color: '#6fe3a0',
    repeat: 'daily',
    time: '09:05',
    pulse: true,
  });
  assert.equal(daily.text, 'دارو');
  assert.equal(daily.color, '#6fe3a0');
  assert.equal(daily.repeat, 'daily');
  assert.equal(daily.time, '09:05');
  assert.equal(daily.pulse, true);

  assert.throws(() => n.normalizeNotification({ text: '', repeat: 'daily', time: '09:00' }), /متن/);
  assert.throws(() => n.normalizeNotification({ text: 'x', repeat: 'once', time: '09:00' }), /تاریخ/);
  assert.throws(() => n.normalizeNotification({ text: 'x', repeat: 'weekly', time: '09:00' }), /یک روز/);
  assert.throws(() => n.normalizeNotification({ text: 'x', repeat: 'monthly', time: '09:00', monthDay: 40 }), /روز ماه/);
});

test('custom notifications: due matching respects repeat type and time', () => {
  const daily = n.normalizeNotification({ text: 'x', repeat: 'daily', time: '09:00' });
  assert.equal(n.isDueOn(daily, clockAt('2026-12-08', 9, 0)), true);
  assert.equal(n.isDueOn(daily, clockAt('2026-12-08', 9, 1)), false);

  const weekly = n.normalizeNotification({ text: 'x', repeat: 'weekly', time: '09:00', weekdays: [3] });
  assert.equal(n.isDueOn(weekly, clockAt('2026-12-08', 9, 0)), true);
  assert.equal(n.isDueOn(weekly, clockAt('2026-12-09', 9, 0)), false);

  const monthly = n.normalizeNotification({ text: 'x', repeat: 'monthly', time: '09:00', monthDay: 8 });
  assert.equal(n.isDueOn(monthly, clockAt('2026-12-08', 9, 0)), true);
  assert.equal(n.isDueOn(monthly, clockAt('2026-12-07', 9, 0)), false);

  const once = n.normalizeNotification({ text: 'x', repeat: 'once', time: '09:00', date: '2026-12-08' });
  assert.equal(n.isDueOn(once, clockAt('2026-12-08', 9, 0)), true);
  assert.equal(n.isDueOn(once, clockAt('2026-12-09', 9, 0)), false);
});

test('custom notifications: nextOccurrence and recurrenceRule', () => {
  const clock = clockAt('2026-12-08', 10, 0); // Tuesday
  const weekly = n.normalizeNotification({ text: 'x', repeat: 'weekly', time: '09:00', weekdays: [5] }); // Thursday
  assert.deepEqual(n.nextOccurrence(weekly, clock), { date: '2026-12-10', time: '09:00' });
  assert.equal(n.recurrenceRule(weekly), 'RRULE:FREQ=WEEKLY;BYDAY=TH');

  const monthly = n.normalizeNotification({ text: 'x', repeat: 'monthly', time: '12:00', monthDay: 15 });
  assert.deepEqual(n.nextOccurrence(monthly, clock), { date: '2026-12-15', time: '12:00' });
  assert.equal(n.recurrenceRule(monthly), 'RRULE:FREQ=MONTHLY;BYMONTHDAY=15');

  const monthly31 = n.normalizeNotification({ text: 'x', repeat: 'monthly', time: '09:00', monthDay: 31 });
  assert.deepEqual(n.nextOccurrence(monthly31, clockAt('2027-01-31', 10, 0)), { date: '2027-03-31', time: '09:00' });

  const daily = n.normalizeNotification({ text: 'x', repeat: 'daily', time: '09:00' });
  assert.deepEqual(n.nextOccurrence(daily, clock), { date: '2026-12-09', time: '09:00' });
  assert.equal(n.recurrenceRule(daily), 'RRULE:FREQ=DAILY');

  const once = n.normalizeNotification({ text: 'x', repeat: 'once', time: '09:00', date: '2026-12-08' });
  assert.equal(n.nextOccurrence(once, clock), null);
  assert.equal(n.recurrenceRule(once), '');
});
