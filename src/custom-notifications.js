'use strict';

/**
 * User-created notifications.
 *
 * A notification is stored as plain JSON:
 *   { id, text, color, pulse, repeat, time, date, weekdays, monthDay,
 *     calendar, calendarEventId, enabled, createdAt, lastFiredKey, lastFiredAt }
 *
 * repeat is one of: once | daily | weekly | monthly.
 * weekdays uses the app's Persian week: 0 = Saturday … 6 = Friday.
 * time is HH:MM in the widget's city timezone.
 */

// Colours already used by the app's own reminders: the three Azan rings, the green work-end
// pulse, the milk-white flight alarm, the Google palette and the calendar categories. Keeping
// the palette here means the settings swatches, the widget line and the fullscreen pulse always
// receive the same value.
const PALETTE = [
  { name: 'آبی اذان', color: '#9fb8ff' },
  { name: 'کرم اذان', color: '#fff1c2' },
  { name: 'نارنجی اذان', color: '#ff8a4c' },
  { name: 'سبز پایان کار', color: '#6fe3a0' },
  { name: 'سفید پرواز', color: '#f6f9ff' },
  { name: 'آبی گوگل', color: '#4285f4' },
  { name: 'قرمز گوگل', color: '#ea4335' },
  { name: 'زرد گوگل', color: '#fbbc05' },
  { name: 'سبز گوگل', color: '#34a853' },
  { name: 'بنفش مصاحبه', color: '#c09cff' },
  { name: 'صورتی تولد', color: '#ff8fb1' },
  { name: 'طلایی مناسبت', color: '#ffd166' },
];

const REPEATS = ['once', 'daily', 'weekly', 'monthly'];
const WEEKDAY_NAMES = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه'];
const REPEAT_NAMES = { once: 'یک‌بار', daily: 'روزانه', weekly: 'هفتگی', monthly: 'ماهانه' };

function pad2(value) {
  return String(value).padStart(2, '0');
}

function isValidIsoDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

function parseTime(value) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(value || '').trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return { hh, mm, min: hh * 60 + mm, text: `${pad2(hh)}:${pad2(mm)}` };
}

function isoAddDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

/** 0 = Saturday … 6 = Friday, matching calendar.cityClock().dow. */
function weekdayOfIso(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 1) % 7;
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function addMonths(year, monthIndex, count) {
  const total = year * 12 + monthIndex + count;
  return { year: Math.floor(total / 12), monthIndex: ((total % 12) + 12) % 12 };
}

function compareStamp(a, b) {
  return a.localeCompare(b);
}

function clockStamp(clock) {
  return `${clock.isoDate}T${pad2(clock.hh)}:${pad2(clock.mm)}`;
}

function normalizeNotification(raw, previous = null) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const text = String(src.text || '').trim();
  if (!text) throw new Error('متن اعلان خالی است.');
  if (text.length > 300) throw new Error('متن اعلان حداکثر ۳۰۰ نویسه است.');

  const color = PALETTE.some(p => p.color.toLowerCase() === String(src.color || '').toLowerCase())
    ? String(src.color).toLowerCase()
    : PALETTE[0].color;

  const repeat = REPEATS.includes(src.repeat) ? src.repeat : 'once';
  const time = parseTime(src.time);
  if (!time) throw new Error('ساعت اعلان معتبر نیست.');

  const notification = {
    ...(previous || {}),
    id: String(src.id || previous?.id || ''),
    text,
    color,
    pulse: src.pulse === true,
    repeat,
    time: time.text,
    date: '',
    weekdays: [],
    monthDay: 1,
    calendar: src.calendar === true,
    calendarEventId: String(src.calendarEventId || previous?.calendarEventId || ''),
    enabled: src.enabled !== false,
    createdAt: Number(src.createdAt || previous?.createdAt) || Date.now(),
    lastFiredKey: String(previous?.lastFiredKey || ''),
    lastFiredAt: Number(previous?.lastFiredAt) || 0,
  };

  if (repeat === 'once') {
    if (!isValidIsoDate(src.date)) throw new Error('تاریخ اعلان یک‌باره معتبر نیست.');
    notification.date = src.date;
  } else if (repeat === 'weekly') {
    const days = Array.isArray(src.weekdays) ? src.weekdays : [];
    const unique = [...new Set(days.map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
    if (!unique.length) throw new Error('برای تکرار هفتگی حداقل یک روز را انتخاب کنید.');
    notification.weekdays = unique;
  } else if (repeat === 'monthly') {
    const day = Number(src.monthDay);
    if (!Number.isInteger(day) || day < 1 || day > 31) throw new Error('روز ماه باید بین ۱ تا ۳۱ باشد.');
    notification.monthDay = day;
  }

  return notification;
}

/** Whether this notification should fire on the minute described by `clock`. */
function isDueOn(notification, clock) {
  if (!notification || notification.enabled === false) return false;
  const time = parseTime(notification.time);
  if (!time) return false;
  if (clock.hh !== time.hh || clock.mm !== time.mm) return false;

  if (notification.repeat === 'once') return notification.date === clock.isoDate;
  if (notification.repeat === 'daily') return true;
  if (notification.repeat === 'weekly') return Array.isArray(notification.weekdays) && notification.weekdays.includes(clock.dow);
  if (notification.repeat === 'monthly') return Number(clock.isoDate.slice(8, 10)) === Number(notification.monthDay);
  return false;
}

/**
 * The first matching date/time at or after `clock`, in the same city timezone. Returns null for a
 * one-time notification whose date has passed.
 */
function nextOccurrence(notification, clock) {
  const time = parseTime(notification.time);
  if (!time) return null;
  const nowKey = clockStamp(clock);

  if (notification.repeat === 'once') {
    const key = `${notification.date}T${time.text}`;
    return compareStamp(key, nowKey) >= 0 ? { date: notification.date, time: time.text } : null;
  }

  if (notification.repeat === 'daily') {
    const todayKey = `${clock.isoDate}T${time.text}`;
    const date = compareStamp(todayKey, nowKey) >= 0 ? clock.isoDate : isoAddDays(clock.isoDate, 1);
    return { date, time: time.text };
  }

  if (notification.repeat === 'weekly') {
    for (let offset = 0; offset <= 7; offset++) {
      const date = isoAddDays(clock.isoDate, offset);
      if (!notification.weekdays.includes(weekdayOfIso(date))) continue;
      if (compareStamp(`${date}T${time.text}`, nowKey) >= 0) return { date, time: time.text };
    }
    return null;
  }

  if (notification.repeat === 'monthly') {
    const [year, month] = clock.isoDate.split('-').map(Number);
    for (let offset = 0; offset <= 14; offset++) {
      const ym = addMonths(year, month - 1, offset);
      // Months shorter than the chosen day are skipped, exactly like isDueOn: a "31st" reminder
      // must not claim 28 February in the UI and then never fire.
      if (notification.monthDay > daysInMonth(ym.year, ym.monthIndex + 1)) continue;
      const date = `${ym.year}-${pad2(ym.monthIndex + 1)}-${pad2(notification.monthDay)}`;
      if (compareStamp(`${date}T${time.text}`, nowKey) >= 0) return { date, time: time.text };
    }
  }

  return null;
}

/** Google Calendar RRULE for this notification, or '' for a one-time event. */
function recurrenceRule(notification) {
  if (notification.repeat === 'daily') return 'RRULE:FREQ=DAILY';
  if (notification.repeat === 'weekly') {
    const byDay = ['SA', 'SU', 'MO', 'TU', 'WE', 'TH', 'FR'];
    const days = (notification.weekdays || []).map(d => byDay[d]).filter(Boolean);
    return days.length ? `RRULE:FREQ=WEEKLY;BYDAY=${days.join(',')}` : '';
  }
  if (notification.repeat === 'monthly') return `RRULE:FREQ=MONTHLY;BYMONTHDAY=${notification.monthDay}`;
  return '';
}

function summarize(notification) {
  const time = parseTime(notification.time);
  const at = time ? time.text : '';
  if (notification.repeat === 'once') return `${notification.date} · ${at}`;
  if (notification.repeat === 'daily') return `هر روز · ${at}`;
  if (notification.repeat === 'weekly') {
    const days = (notification.weekdays || []).map(d => WEEKDAY_NAMES[d]).filter(Boolean).join('، ');
    return `هر ${days} · ${at}`;
  }
  if (notification.repeat === 'monthly') return `روز ${notification.monthDay} هر ماه · ${at}`;
  return at;
}

module.exports = {
  PALETTE,
  REPEATS,
  REPEAT_NAMES,
  WEEKDAY_NAMES,
  parseTime,
  isValidIsoDate,
  weekdayOfIso,
  normalizeNotification,
  isDueOn,
  nextOccurrence,
  recurrenceRule,
  summarize,
};
