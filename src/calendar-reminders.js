'use strict';

/**
 * Google Calendar reminder rules.
 *
 * Timed events: one notice when the event is first discovered, then 15 and 5 minutes before.
 * All-day events (birthdays and the like): 3 days, 1 day and on the day itself.
 *
 * The state is small and JSON-serialisable:
 *   seen: eventKey -> 1        (detects an event that was not there on the previous pass)
 *   sent: reminderKey -> ms    (each reminder is delivered at most once)
 * A first run only seeds `seen`, so installing this feature does not announce every existing
 * event, while today's all-day reminders still fire once.
 */

const DAY_MS = 86400000;

function eventKey(ev) {
  const id = String(ev?.id || '').trim();
  const anchor = ev?.allDay ? String(ev.startDate || '') : String(ev?.startMs || '');
  return id ? `${id}@${anchor}` : `${String(ev?.title || '')}|${anchor}`;
}

function isoToDayNumber(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return null;
  return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS);
}

/** Whole days from `fromIso` to `toIso` (both YYYY-MM-DD), or null when either is invalid. */
function daysBetween(fromIso, toIso) {
  const a = isoToDayNumber(fromIso);
  const b = isoToDayNumber(toIso);
  return a === null || b === null ? null : b - a;
}

function collectDueReminders({ state, events, nowMs, todayIso }) {
  const st = state && typeof state === 'object' ? state : {};
  st.v = 1;
  if (!st.seen || typeof st.seen !== 'object') st.seen = {};
  if (!st.sent || typeof st.sent !== 'object') st.sent = {};
  const firstRun = !st.seeded;
  const notices = [];
  const seenNow = {};
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

  for (const ev of Array.isArray(events) ? events : []) {
    if (!ev || !ev.title) continue;
    const key = eventKey(ev);
    seenNow[key] = 1;
    const isNew = !has(st.seen, key);
    const sentKey = suffix => `${key}|${suffix}`;
    const mark = suffix => { st.sent[sentKey(suffix)] = nowMs; };

    if (ev.allDay) {
      const days = daysBetween(todayIso, ev.startDate);
      if (days === 3 && !has(st.sent, sentKey('d3'))) {
        mark('d3');
        notices.push({ kind: 'd3', title: `۳ روز تا ${ev.title}`, detail: 'رویداد تمام‌روز تقویم گوگل' });
      } else if (days === 1 && !has(st.sent, sentKey('d1'))) {
        mark('d1');
        notices.push({ kind: 'd1', title: `۱ روز تا ${ev.title}`, detail: 'رویداد تمام‌روز تقویم گوگل' });
      } else if (days === 0 && !has(st.sent, sentKey('d0'))) {
        mark('d0');
        notices.push({ kind: 'd0', title: `${ev.title} امروز است`, detail: 'رویداد تمام‌روز تقویم گوگل' });
      }
      continue;
    }

    const startMs = Number(ev.startMs);
    if (!Number.isFinite(startMs) || startMs <= 0) continue;
    const remMin = (startMs - nowMs) / 60000;
    // A time that already passed is never announced again.
    if (remMin <= 0) continue;
    const when = ev.time ? `ساعت ${ev.time}` : 'تقویم گوگل';

    if (remMin <= 5) {
      if (!has(st.sent, sentKey('m5'))) {
        mark('m5');
        notices.push({ kind: 'm5', title: `۵ دقیقه تا ${ev.title}`, detail: when });
      }
    } else if (remMin <= 15) {
      if (!has(st.sent, sentKey('m15'))) {
        mark('m15');
        notices.push({ kind: 'm15', title: `۱۵ دقیقه تا ${ev.title}`, detail: when });
      }
    } else if (isNew && !firstRun && !has(st.sent, sentKey('new'))) {
      // Only events far enough ahead get the "new event" notice; closer ones are covered by
      // the 15/5-minute reminder instead of two notifications in the same pass.
      mark('new');
      notices.push({ kind: 'new', title: `رویداد جدید: ${ev.title}`, detail: when });
    }
  }

  st.seen = seenNow;
  st.seeded = true;

  // Keep the sent log bounded: anything older than a month cannot be in the sync window.
  const cutoff = nowMs - 30 * DAY_MS;
  for (const [key, ts] of Object.entries(st.sent)) {
    if (!Number.isFinite(ts) || ts < cutoff) delete st.sent[key];
  }

  return { state: st, notices, firstRun };
}

function normalizeEventText(text) {
  return String(text || '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u064B-\u065F\u0670\u200c]/g, ' ')
    .toLowerCase();
}

const EVENT_CATEGORIES = [
  {
    category: 'birthday',
    label: 'تولد',
    color: '#ff8fb1',
    re: /(تولد|زادروز|میلاد|birthday|bday|b-day)/i,
  },
  {
    category: 'interview',
    label: 'مصاحبه',
    color: '#c09cff',
    re: /(مصاحبه|interview|ارزیابی|گپ فنی|گزینش)/i,
  },
  {
    category: 'travel',
    label: 'سفر',
    color: '#ffd9a0',
    re: /(پرواز|flight|سفر|بلیت|بلیط|قطار|هتل|فرودگاه)/i,
  },
  {
    category: 'task',
    label: 'تسک',
    color: '#6fe3a0',
    re: /(تسک|task|todo|ددلاین|deadline|تحویل|ارسال|پرداخت|قسط|بیمه|تمدید|خرید|پیگیری)/i,
  },
  {
    category: 'meeting',
    label: 'قرار / جلسه',
    color: '#6ea8fe',
    re: /(جلسه|قرار|meeting|meet|call|تماس|اسکرام|scrum|standup|sync|zoom|دورهمی|ملاقات|ویزیت|دکتر|پزشک|کلاس|وبینار|webinar|هماهنگی|ناهار|شام|کافه)/i,
  },
  {
    category: 'occasion',
    label: 'مناسبت',
    color: '#ffd166',
    re: /(سالگرد|anniversary|مناسبت|جشن|عروسی|عقد|نامزدی|عید|ولنتاین|یلدا|نوروز)/i,
  },
];

/**
 * Deterministic keyword classifier for calendar event titles (no AI required).
 * Returns category, Persian label, accent color, and whether it is a neutral fallback.
 */
function classifyCalendarEvent(title, opts = {}) {
  if (opts.neutral) {
    return { category: 'neutral', label: 'رویداد', color: '#9aa6bd' };
  }
  const norm = normalizeEventText(title);
  for (const rule of EVENT_CATEGORIES) {
    if (rule.re.test(norm)) {
      return { category: rule.category, label: rule.label, color: rule.color };
    }
  }
  return {
    category: opts.allDay ? 'occasion' : 'meeting',
    label: opts.allDay ? 'مناسبت' : 'رویداد',
    color: opts.allDay ? '#ffd166' : '#8ab4ff',
  };
}

module.exports = { eventKey, daysBetween, collectDueReminders, classifyCalendarEvent };
