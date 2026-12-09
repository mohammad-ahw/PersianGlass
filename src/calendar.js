'use strict';

const fs = require('fs');
const path = require('path');
const LOGIC = require('./logic');

const PERSIAN_MONTHS = [
  '', 'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
];

const PERSIAN_WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه'];
const PERSIAN_LETTERS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
const GREGORIAN_MONTHS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const BUNDLED_DATA_DIR = path.join(__dirname, '..', 'data');
let userOverrideDir = null;
const yearHolidayCache = new Map();

function setHolidayOverrideDir(dir) {
  userOverrideDir = dir || null;
  yearHolidayCache.clear();
}

function loadYearHolidays(jy) {
  if (yearHolidayCache.has(jy)) return yearHolidayCache.get(jy);
  const candidates = [];
  if (userOverrideDir) {
    candidates.push(path.join(userOverrideDir, `holidays-${jy}.json`));
    candidates.push(path.join(userOverrideDir, 'holidays', `holidays-${jy}.json`));
  }
  candidates.push(path.join(BUNDLED_DATA_DIR, `holidays-${jy}.json`));

  for (const fp of candidates) {
    try {
      if (fs.existsSync(fp)) {
        const parsed = JSON.parse(fs.readFileSync(fp, 'utf8'));
        const map = new Map(Object.entries(parsed?.holidays || {}));
        yearHolidayCache.set(jy, map);
        return map;
      }
    } catch {}
  }
  yearHolidayCache.set(jy, null);
  return null;
}

function hasYear(jy) {
  return loadYearHolidays(jy) !== null;
}

function toPersianDigits(input) {
  return LOGIC.fa(input);
}

const WEEKDAY_SHORT = { Sat: 0, Sun: 1, Mon: 2, Tue: 3, Wed: 4, Thu: 5, Fri: 6 };

/**
 * Computes exact city civil date & clock via Intl.DateTimeFormat (no shifted-Date tricks).
 */
function cityClock(timeZone, now = new Date()) {
  const tz = timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tehran';
  let parts;
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    });
    parts = Object.fromEntries(fmt.formatToParts(now).filter(p => p.type !== 'literal').map(p => [p.type, p.value]));
  } catch {
    const d = now;
    const hh = d.getHours(), mm = d.getMinutes(), ss = d.getSeconds();
    const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
    return {
      y, m, d: day, hh, mm, ss,
      dow: LOGIC.weekdayIdx(d),
      min: hh * 60 + mm,
      sec: hh * 3600 + mm * 60 + ss,
      isoDate: `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      date: new Date(y, m - 1, day, 12),
      timeZone: tz,
    };
  }
  const y = Number(parts.year);
  const m = Number(parts.month);
  const d = Number(parts.day);
  const hh = Number(parts.hour) % 24;
  const mm = Number(parts.minute);
  const ss = Number(parts.second);
  const dow = WEEKDAY_SHORT[parts.weekday] ?? LOGIC.weekdayIdx(new Date(y, m - 1, d, 12));
  return {
    y, m, d, hh, mm, ss,
    dow,
    min: hh * 60 + mm,
    sec: hh * 3600 + mm * 60 + ss,
    isoDate: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    date: new Date(y, m - 1, d, 12),
    timeZone: tz,
  };
}

/**
 * Uses Intl-based LOGIC.jalali cleanly as the single Jalaali conversion authority.
 */
function toJalali(date) {
  const j = LOGIC.jalali(date);
  return { year: j.y, month: j.m, day: j.d };
}

/**
 * Finds the exact Gregorian date corresponding to (jy, jm, jd) matching LOGIC.jalali.
 */
function toGregorian(jy, jm, jd) {
  // Initial estimate (~20 Mar of jy+621 + month offset) refined cleanly in <=3 steps
  let guess = new Date(jy + 621, 2, 20);
  const approxDays = (jm - 1) * 31 - (jm > 6 ? (jm - 7) : 0) + (jd - 1);
  guess = new Date(guess.getFullYear(), guess.getMonth(), guess.getDate() + approxDays);
  for (let i = 0; i < 6; i++) {
    const cur = LOGIC.jalali(guess);
    const diff = (jy - cur.y) * 365 + (jm - cur.m) * 30 + (jd - cur.d);
    if (diff === 0) break;
    guess = new Date(guess.getFullYear(), guess.getMonth(), guess.getDate() + diff);
  }
  return new Date(guess.getFullYear(), guess.getMonth(), guess.getDate());
}

function getDaysInPersianMonth(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  const esf29 = toGregorian(jy, 12, 29);
  const nextDay = new Date(esf29.getFullYear(), esf29.getMonth(), esf29.getDate() + 1);
  return LOGIC.jalali(nextDay).m === 12 ? 30 : 29;
}

function getPersianWeekdayIndex(date) {
  return LOGIC.weekdayIdx(date);
}

function isWeekend(pDow, weekendMode = 'thufri') {
  return LOGIC.isWeekend(pDow, weekendMode);
}

function getOfficialHolidayTitle(jy, jm, jd) {
  const map = loadYearHolidays(jy);
  if (!map) return null;
  return map.get(`${jy}-${jm}-${jd}`) || null;
}

function getDateInfo(date, today, weekendMode = 'thufri') {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const { year, month, day } = toJalali(d);
  const pDow = LOGIC.weekdayIdx(d);
  const holidayTitle = getOfficialHolidayTitle(year, month, day) || '';
  return {
    year,
    month,
    day,
    pDow,
    dayName: PERSIAN_WEEKDAYS[pDow],
    dayLetter: PERSIAN_LETTERS[pDow],
    monthName: PERSIAN_MONTHS[month],
    gregorianDate: d,
    holidayTitle,
    isOfficialHoliday: Boolean(holidayTitle),
    isWeekend: LOGIC.isWeekend(pDow, weekendMode),
    isToday: d.getTime() === t.getTime(),
  };
}

function buildMonthGrid(jy, jm, today, weekendMode = 'thufri') {
  const daysInMonth = getDaysInPersianMonth(jy, jm);
  const firstDay = toGregorian(jy, jm, 1);
  const leading = LOGIC.weekdayIdx(firstDay);
  const rows = Math.ceil((leading + daysInMonth) / 7);
  const total = rows * 7;
  const cells = [];

  const toIso = dt => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

  for (let i = 0; i < leading; i++) {
    const dt = new Date(firstDay.getFullYear(), firstDay.getMonth(), firstDay.getDate() - (leading - i));
    const info = getDateInfo(dt, today, weekendMode);
    cells.push({
      label: toPersianDigits(info.day),
      cls: 'o2',
      title: `${info.dayName} ${toPersianDigits(info.day)} ${info.monthName}${info.isOfficialHoliday ? ` · ${info.holidayTitle}` : ''}`,
      isoDate: toIso(dt),
      holidayTitle: info.isOfficialHoliday ? info.holidayTitle : '',
    });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dt = toGregorian(jy, jm, day);
    const info = getDateInfo(dt, today, weekendMode);
    let cls = '';
    if (info.isToday) cls = 't';
    else if (info.isOfficialHoliday && !info.isWeekend) cls = 'b';
    else if (info.isWeekend) cls = 'f';

    let title = `${info.dayName} ${toPersianDigits(info.day)} ${info.monthName}`;
    if (info.isOfficialHoliday) title += ` · ${info.holidayTitle}`;

    cells.push({
      label: toPersianDigits(info.day),
      cls,
      title,
      isoDate: toIso(dt),
      holidayTitle: info.isOfficialHoliday ? info.holidayTitle : '',
    });
  }

  const lastDay = toGregorian(jy, jm, daysInMonth);
  const trailing = total - cells.length;
  for (let i = 1; i <= trailing; i++) {
    const dt = new Date(lastDay.getFullYear(), lastDay.getMonth(), lastDay.getDate() + i);
    const info = getDateInfo(dt, today, weekendMode);
    cells.push({
      label: toPersianDigits(info.day),
      cls: 'o2',
      title: `${info.dayName} ${toPersianDigits(info.day)} ${info.monthName}${info.isOfficialHoliday ? ` · ${info.holidayTitle}` : ''}`,
      isoDate: toIso(dt),
      holidayTitle: info.isOfficialHoliday ? info.holidayTitle : '',
    });
  }

  return cells;
}

function getNextOfficialHoliday(fromDate, weekendMode = 'thufri') {
  const base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const startJ = toJalali(base);
  if (!hasYear(startJ.year)) {
    return {
      title: 'تعطیلات رسمی این سال ثبت نشده',
      daysRemaining: null,
      yearMissing: true,
    };
  }
  for (let i = 1; i <= 380; i++) {
    const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const { year, month, day } = toJalali(dt);
    const title = getOfficialHolidayTitle(year, month, day);
    if (title) {
      const pDow = LOGIC.weekdayIdx(dt);
      const onWeekend = LOGIC.isWeekend(pDow, weekendMode);
      return {
        title: `${toPersianDigits(day)} ${PERSIAN_MONTHS[month]} · ${title}${onWeekend ? ' (آخر هفته)' : ''}`,
        daysRemaining: i,
        onWeekend,
        yearMissing: false,
      };
    }
  }
  return {
    title: hasYear(startJ.year + 1) ? '—' : 'تعطیلات رسمی این سال ثبت نشده',
    daysRemaining: null,
    yearMissing: !hasYear(startJ.year + 1),
  };
}

function formatGregorianDate(date) {
  const y = date.getFullYear();
  const m = GREGORIAN_MONTHS[date.getMonth() + 1];
  const d = String(date.getDate()).padStart(2, '0');
  return `${y} ${m} ${d}`;
}

function getGregorianSpanLabel(jy, jm) {
  const start = toGregorian(jy, jm, 1);
  const end = toGregorian(jy, jm, getDaysInPersianMonth(jy, jm));
  const sm = GREGORIAN_MONTHS[start.getMonth() + 1];
  const em = GREGORIAN_MONTHS[end.getMonth() + 1];
  if (start.getFullYear() === end.getFullYear()) {
    return sm === em ? `${sm} ${start.getFullYear()}` : `${sm} – ${em} ${end.getFullYear()}`;
  }
  return `${sm} ${start.getFullYear()} – ${em} ${end.getFullYear()}`;
}

module.exports = {
  PERSIAN_MONTHS,
  PERSIAN_WEEKDAYS,
  PERSIAN_LETTERS,
  setHolidayOverrideDir,
  hasYear,
  cityClock,
  toPersianDigits,
  toJalali,
  toGregorian,
  getDaysInPersianMonth,
  getPersianWeekdayIndex,
  isWeekend,
  getOfficialHolidayTitle,
  getDateInfo,
  buildMonthGrid,
  getNextOfficialHoliday,
  formatGregorianDate,
  getGregorianSpanLabel,
};
