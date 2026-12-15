'use strict';

const L = window.LOGIC;
const $ = id => document.getElementById(id);
const fa = L.fa;
const deg = n => {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
  const val = S.tempUnit === 'F' ? Math.round(n * 9 / 5 + 32) : Math.round(n);
  return (val < 0 ? '−' : '') + fa(Math.abs(val)) + '°';
};
const pad = n => String(n).padStart(2, '0');
const hm = m => fa(pad(Math.floor(m / 60) % 24) + ':' + pad(Math.round(m) % 60));
const WEEKDAY_HEADERS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
const WEEKDAY_SHORT_MAP = { Sat: 0, Sun: 1, Mon: 2, Tue: 3, Wed: 4, Thu: 5, Fri: 6 };

const IC = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  partly: '<path d="M12 3v1.5M5.6 5.6l1.1 1.1M18.4 5.6l-1.1 1.1M4 12h1.5"/><path d="M9.5 11a4 4 0 017.7-1A3.5 3.5 0 0117 17H7.5a3 3 0 010-6h2z"/>',
  cloud: '<path d="M7 18a4 4 0 010-8 5.5 5.5 0 0110.4-1A4.5 4.5 0 0117 18z"/>',
  rain: '<path d="M7 14a4 4 0 010-8 5.5 5.5 0 0110.4-1A4.5 4.5 0 0117 14z"/><path d="M8 17.5l-1 3M12 17.5l-1 3M16 17.5l-1 3"/>',
  snow: '<path d="M7 13.5a4 4 0 010-8 5.5 5.5 0 0110.4-1A4.5 4.5 0 0117 13.5z"/><circle cx="8" cy="17.5" r=".9" fill="currentColor"/><circle cx="12" cy="18.5" r=".9" fill="currentColor"/><circle cx="16" cy="17.5" r=".9" fill="currentColor"/>',
  wind: '<path d="M3 9h11.5a2.5 2.5 0 10-2.5-2.5M3 13.5h15a2.5 2.5 0 11-2.5 2.5M3 18h7.5"/>',
};
const ICON_CLASS = { rain: 'r', sun: 'u', snow: 'snw', partly: 'prt', wind: 'wnd' };

const half = '<path d="M5 17a7 7 0 0114 0M2 17h20M12 6v2.5M5.5 9.5L7 11M18.5 9.5L17 11"/>';
const AI = {
  sobh: half + '<path d="M12 22v-3M10.5 20.5L12 19l1.5 1.5"/>',
  zuhr: IC.sun,
  maghrib: half + '<path d="M12 19v3M10.5 20.5L12 22l1.5-1.5"/>',
  // Green work-end reminder: same look as the Azan animation, with a clock icon.
  workend: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  // Milk-white flight alarm: a plane on the same Azan row.
  flight: '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 00-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/>',
  // Google Calendar reminder on the same Azan row.
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  // User-created notification on the same Azan row.
  custom: '<path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0"/>',
};
const AZC = { sobh: '#9fb8ff', zuhr: '#fff1c2', maghrib: '#ff8a4c', workend: '#6fe3a0', flight: '#f6f9ff', calendar: '#4285f4', custom: '#9fb8ff' };
const AZL = { sobh: 'صبح', zuhr: 'ظهر', maghrib: 'مغرب', workend: 'پایان ساعت کاری', flight: 'پرواز', calendar: 'تقویم', custom: 'یادآور' };

const EVENT_ICONS = {
  birthday: '<path d="M20 12v8a2 2 0 01-2 2H6a2 2 0 01-2-2v-8M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z"/>',
  interview: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2M3 13h18"/>',
  meeting: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  task: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.3 2.3 4.7-5"/>',
  travel: '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 00-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/>',
  occasion: '<path d="M12 3l2.2 4.8L19 10l-4.8 2.2L12 17l-2.2-4.8L5 10l4.8-2.2z"/>',
  neutral: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
};
const TASK_TAG_PRESETS = [
  { name: 'زرشکی', color: '#b86b77' },
  { name: 'قرمز', color: '#c97d7d' },
  { name: 'نارنجی', color: '#d49a6a' },
  { name: 'کهربایی', color: '#cfa55f' },
  { name: 'طلایی', color: '#cfb474' },
  { name: 'زیتونی', color: '#9cb074' },
  { name: 'سبز', color: '#78b090' },
  { name: 'فیروزه‌ای', color: '#6faeb8' },
  { name: 'آبی', color: '#7a9ec9' },
  { name: 'نیلی', color: '#7c86c4' },
  { name: 'بنفش', color: '#9e8ec4' },
  { name: 'صورتی', color: '#c484a6' },
];

const LEAF1 = '<path d="M6 0C10 3 11 7 6 11C1 7 2 3 6 0z"/>';
const LEAF2 = '<path d="M6 1l1.3 2.4 2.4-.8-.8 2.6 2.2 1.1-2.4 1 .4 2.6L6 8.8 4.9 9.9l.4-2.6-2.4-1 2.2-1.1-.8-2.6 2.4.8z"/>';
const PETAL = '<ellipse cx="6" cy="6" rx="3" ry="5"/>';
const rnd = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

const S = {
  nowEpoch: Date.now(),
  cityTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tehran',
  m: 0,
  sec: 0,
  d: 0,
  cityLat: 35.6892,
  sr: 413,
  ss: 1012,
  azTimes: [],
  tomorrowSobh: 324,
  hasWeather: false,
  weatherRaw: null,
  azanPreview: false,
  azanPreviewKey: '',
  workEndPulse: false,
  flightPulse: false,
  calendarNotice: null,
  googleEvents: [],
  googleTasks: { connected: false, scopeMissing: false, authExpired: false, lists: [], activeListId: '@default', tasks: [], error: '' },
  curTemp: null,
  todayMin: null,
  todayMax: null,
  fetchedAt: null,
  isWeatherStale: false,
  aq: null,
  hasAqi: false,
  persianDateText: '',
  gregorianText: '',
  isOfficialHoliday: false,
  officialHolidayTitle: '',
  monthTitle: '',
  monthGregorianSpan: '',
  calendarYearMissingNotice: '',
  nextHolidayTitle: '—',
  nextHolidayDays: '',
  calendarCells: [],
  hourly: [],
  days: [],
  widgetWidth: 288,
  layoutMode: 'standard',
  paddingPx: 15,
  cornerRadius: 22,
  scroll: false,
  windowsAccent: null,
  wallDataUrl: '',
  wallMetrics: null,
  glassFrost: 55,
  glassOpacity: 28,
  glassBorderAlpha: 22,
  glassSheen: true,
  adaptiveContrast: true,
  tempBoxStyle: 'glass',
  fxMode: 'full',
  fontMode: 'vazirmatn',
  customFontName: '',
  fontScale: 100,
  shadowMode: 'soft',
  dynamicTint: true,
  enableAnimations: true,
  showGearIcon: true,
  showDividers: true,
  showTempBox: true,
  showGregorianDate: true,
  showAqi: true,
  showHourlyForecast: true,
  showDailyForecast: true,
  showAzanClock: true,
  sectionOrder: ['header', 'weather', 'azan'],
  sectionsEnabled: { header: true, weather: true, azan: true },
  tempUnit: 'C',
  idleMs: 45000,
  workStart: 420,
  workEnd: 1020,
  showWorkCounter: true,
  weekendMode: 'thufri',
};

let fxKey = '';
let sectionLayoutKey = '';
let selOffset = 1;
let calMonthOffset = 0;
let suppressClickUntil = 0;
let hostPaused = false;
const prevHashes = Object.create(null);
let resizeTimer = 0;
let lastW = 0, lastH = 0;

function cityClockLocal(timeZone, now = new Date()) {
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || S.cityTimeZone,
      year: 'numeric', month: 'numeric', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hourCycle: 'h23', weekday: 'short',
    });
    const parts = Object.fromEntries(fmt.formatToParts(now).filter(p => p.type !== 'literal').map(p => [p.type, p.value]));
    const y = Number(parts.year), m = Number(parts.month), d = Number(parts.day);
    const hh = Number(parts.hour) % 24, mm = Number(parts.minute), ss = Number(parts.second);
    const calDate = new Date(y, m - 1, d, 12);
    return {
      y, m, d, hh, mm, ss,
      min: hh * 60 + mm,
      sec: hh * 3600 + mm * 60 + ss,
      dow: WEEKDAY_SHORT_MAP[parts.weekday] ?? L.weekdayIdx(calDate),
      date: calDate,
    };
  } catch {
    const hh = now.getHours(), mm = now.getMinutes(), ss = now.getSeconds();
    const calDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    return {
      y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate(),
      hh, mm, ss, min: hh * 60 + mm, sec: hh * 3600 + mm * 60 + ss,
      dow: L.weekdayIdx(calDate), date: calDate,
    };
  }
}

function computeTargetCardSize() {
  const wEl = $('w');
  const prevScroll = wEl.classList.contains('is-scroll');
  if (prevScroll) wEl.classList.remove('is-scroll');
  const rect = wEl.getBoundingClientRect();
  let extraH = 0;
  for (const p of wEl.querySelectorAll('.p.o')) {
    const innerH = p.firstElementChild ? p.firstElementChild.scrollHeight : 0;
    const curH = p.getBoundingClientRect().height;
    if (innerH > curH) extraH += (innerH - curH);
  }
  const w = Math.ceil(rect.width);
  const h = Math.ceil((wEl.scrollHeight || rect.height) + extraH);
  if (prevScroll) wEl.classList.add('is-scroll');
  return { w, h };
}

function sendResizeNow() {
  clearTimeout(resizeTimer);
  const { w, h } = computeTargetCardSize();
  if (h > 40 && (Math.abs(h - lastH) >= 2 || Math.abs(w - lastW) >= 2)) {
    lastW = w;
    lastH = h;
    window.widgetApi?.resize({ width: w, height: h });
  }
}

function scheduleResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(sendResizeNow, 80);
}

// One animation slot per panel: a shared slot let a second panel's animation cancel the first,
// which left the calendar open forever when the idle timer closed both panels at once.
const panelAnims = new WeakMap();

function cancelPanelAnim(p) {
  const st = panelAnims.get(p);
  if (!st) return;
  if (st.anim) cancelAnimationFrame(st.anim);
  if (st.fallback) clearTimeout(st.fallback);
  panelAnims.delete(p);
}

function finishTogglePanel(p, opened, prevScroll) {
  cancelPanelAnim(p);
  p.style.height = '';
  p.style.overflow = '';
  if (!opened) p.classList.remove('o');
  if (prevScroll) $('w').classList.add('is-scroll');
  sendResizeNow();
}

function animateTogglePanel(b, p, opened) {
  cancelPanelAnim(p);
  const wEl = $('w');
  const prevScroll = wEl.classList.contains('is-scroll');
  if (prevScroll) wEl.classList.remove('is-scroll');

  const startPanelH = Math.ceil(p.getBoundingClientRect().height);
  if (opened) {
    p.classList.add('o');
    p.style.height = '';
    p.style.overflow = 'hidden';
  } else {
    p.classList.add('o');
    p.style.overflow = 'hidden';
  }
  const targetPanelH = opened
    ? Math.ceil(p.firstElementChild ? p.firstElementChild.scrollHeight : p.scrollHeight)
    : 0;
  const fullOpenedCardH = Math.ceil(wEl.getBoundingClientRect().height);
  const baseCardH = opened
    ? Math.max(100, fullOpenedCardH - targetPanelH)
    : Math.max(100, fullOpenedCardH - startPanelH);

  p.style.height = `${startPanelH}px`;
  const w = Math.ceil(wEl.getBoundingClientRect().width);
  const duration = opened ? 210 : 180;
  const t0 = performance.now();
  const easeOutCubic = t => 1 - Math.pow(1 - t, 3);

  const step = now => {
    const rawT = Math.min(1, (now - t0) / duration);
    const eased = easeOutCubic(rawT);
    const curPanelH = Math.round(startPanelH + (targetPanelH - startPanelH) * eased);
    p.style.height = `${curPanelH}px`;
    const curCardH = baseCardH + curPanelH;
    lastW = w;
    lastH = curCardH;
    window.widgetApi?.resize({ width: w, height: curCardH });

    if (rawT < 1) {
      const st = panelAnims.get(p);
      if (st) st.anim = requestAnimationFrame(step);
    } else {
      finishTogglePanel(p, opened, prevScroll);
    }
  };
  panelAnims.set(p, {
    anim: requestAnimationFrame(step),
    fallback: setTimeout(() => finishTogglePanel(p, opened, prevScroll), duration + 70),
  });
}

const tog = (b, p) => {
  b.onclick = () => {
    if (Date.now() < suppressClickUntil) return;
    const opened = !p.classList.contains('o');
    b.setAttribute('aria-expanded', opened);
    animateTogglePanel(b, p, opened);
    bump();
  };
};

let idleT;
const bump = () => {
  clearTimeout(idleT);
  if (!S.idleMs || S.idleMs <= 0) return;
  idleT = setTimeout(() => {
    // Task details (sub-tasks + descriptions) always collapse on idle, even when active.
    let collapsed = false;
    if (expandedTaskId) {
      // Commit any note still being typed before the field is removed from the DOM.
      const ae = document.activeElement;
      if (ae && ae.classList && ae.classList.contains('task-det-in')) {
        try { ae.blur(); } catch {}
      }
      expandedTaskId = '';
      renderTasksDrawer();
      collapsed = true;
    }
    // Close transient popups/menus
    const pop = $('tasksJalaliPop');
    if (pop && !pop.hidden) { pop.hidden = true; remindTargetTask = null; collapsed = true; }
    const tagMenu = $('tasksTagMenu');
    if (tagMenu && !tagMenu.hidden) { tagMenu.hidden = true; collapsed = true; }

    // Calendar, weather and the tasks drawer collapse on idle ONLY when the widget is not active
    // (i.e. not focused/clicked). When active, the open section stays open.
    const widgetActive = (typeof document !== 'undefined' && typeof document.hasFocus === 'function')
      ? document.hasFocus()
      : false;
    if (!widgetActive) {
      for (const [b, p] of [['b1', 'p1'], ['b2', 'p2'], ['', 'pTasks']]) {
        const panelEl = $(p);
        if (panelEl && panelEl.classList.contains('o')) {
          cancelPanelAnim(panelEl);
          panelEl.classList.remove('o');
          panelEl.style.height = '';
          panelEl.style.overflow = '';
          if (p === 'pTasks') resetTasksTransientUi();
          collapsed = true;
        }
        if (b && $(b)) $(b).setAttribute('aria-expanded', 'false');
      }
    }

    if (collapsed) sendResizeNow();
    if (calMonthOffset !== 0) {
      calMonthOffset = 0;
      window.widgetApi?.setCalendarOffset?.(0);
    }
  }, S.idleMs);
};

tog($('b1'), $('p1'));
tog($('b2'), $('p2'));
$('gearBtn').onclick = e => {
  e.stopPropagation();
  window.widgetApi?.openSettings();
};
$('calPrev').onclick = e => {
  e.stopPropagation();
  calMonthOffset -= 1;
  window.widgetApi?.setCalendarOffset?.(calMonthOffset);
  bump();
};
$('calNext').onclick = e => {
  e.stopPropagation();
  calMonthOffset += 1;
  window.widgetApi?.setCalendarOffset?.(calMonthOffset);
  bump();
};
$('cm').onclick = e => {
  if (calMonthOffset !== 0) {
    e.stopPropagation();
    calMonthOffset = 0;
    window.widgetApi?.setCalendarOffset?.(0);
    bump();
  }
};

const appearanceApi = window.WidgetAppearance || null;

// The wallpaper slice that sits behind the card. main.js sends it once per wallpaper change and
// the card's position in the display on every re-anchor, so the frost always shows the real
// desktop under the widget instead of a flat Windows material.
let cachedWallDataUrl = '';
let wallLayerKey = '';
function applyWallpaperLayer() {
  const host = $('wallHost');
  if (!host) return;
  if (S.wallDataUrl) cachedWallDataUrl = S.wallDataUrl;
  const m = S.wallMetrics;
  const mKey = m
    ? [m.offsetX, m.offsetY, m.scaledW, m.scaledH, m.cropX, m.cropY].map(v => Math.round(Number(v) || 0)).join(',')
    : '';
  const key = `${cachedWallDataUrl.length}|${mKey}`;
  if (key === wallLayerKey) return;
  wallLayerKey = key;
  host.style.setProperty('--wall-img', cachedWallDataUrl ? `url("${cachedWallDataUrl}")` : 'none');
  if (m) {
    host.style.setProperty('--wall-size', `${Math.round(m.scaledW)}px ${Math.round(m.scaledH)}px`);
    host.style.setProperty('--wall-x', `${Math.round(-(m.cropX + m.offsetX))}px`);
    host.style.setProperty('--wall-y', `${Math.round(-(m.cropY + m.offsetY))}px`);
  }
}

function applyThemeVars() {
  const root = document.documentElement;
  const wEl = $('w');
  const wPx = Math.max(220, Math.min(460, Number(S.widgetWidth) || 288));
  const rPx = Math.max(10, Math.min(28, Number(S.cornerRadius) || 22));
  const innerPad = Math.max(7, Math.min(26, Number(S.paddingPx) || 15));

  let fontStack = `'Vazirmatn', Tahoma, sans-serif`;
  if (S.fontMode === 'system') {
    fontStack = `'Segoe UI Variable Text', 'Segoe UI', Tahoma, sans-serif`;
  } else if (S.fontMode === 'custom' && S.customFontName) {
    const safeName = String(S.customFontName).replace(/['"\\]/g, '');
    fontStack = `'${safeName}', 'Vazirmatn', 'Segoe UI', Tahoma, sans-serif`;
  }
  const fs = Math.max(0.85, Math.min(1.18, (Number(S.fontScale) || 100) / 100));
  const opNorm = appearanceApi
    ? appearanceApi.computeAppearance(S).info.opacityPct / 100
    : Math.max(0, Math.min(0.88, (S.glassOpacity ?? 28) / 100));
  root.style.setProperty('--card-w', `${wPx}px`);
  root.style.setProperty('--card-r', `${rPx}px`);
  root.style.setProperty('--pad', `${innerPad}px`);
  // Glass values (opacity, border alpha, sheen, adaptive scrim) come from one pure module so
  // the CSS contract and the tests can never drift from what the widget actually applies.
  if (appearanceApi) appearanceApi.applyAppearance(document, wEl, appearanceApi.computeAppearance(S));
  else root.style.setProperty('--glass-tint', opNorm.toFixed(2));
  root.style.setProperty('--font-family', fontStack);
  root.style.setProperty('--fs', fs.toFixed(2));

  // The settings panel glows with the Windows accent over the acrylic; the widget uses the same
  // accent so both read as one material.
  if (S.windowsAccent?.accentRgb) root.style.setProperty('--accent-rgb', S.windowsAccent.accentRgb);
  if (S.windowsAccent?.softHex) root.style.setProperty('--accent-soft', S.windowsAccent.softHex);
  // Task handle, add button and other small controls use the real Windows accent.
  if (S.windowsAccent?.winHex) root.style.setProperty('--accent-win', S.windowsAccent.winHex);
  if (S.windowsAccent?.winRgb) root.style.setProperty('--accent-win-rgb', S.windowsAccent.winRgb);

  const sa = S.shadowMode === 'strong' ? 0.36 : S.shadowMode === 'none' ? 0 : 0.28;
  if (!appearanceApi) root.style.setProperty('--shadow-alpha', sa.toFixed(2));
  document.body.classList.add('has-pad');

  // Adaptive contrast (>= 4.5) is opt-in via the adaptiveContrast switch and only fires on a
  // bright wallpaper at low opacity; the applied scrim is shown in the settings panel.
  const needsDarkScrim = appearanceApi
    ? appearanceApi.computeAppearance(S).classes['high-scrim']
    : (S.windowsAccent?.wallLuminance ?? 0.12) > 0.38 && opNorm < 0.50;
  wEl.classList.toggle('high-scrim', needsDarkScrim);

  wEl.classList.toggle('is-scroll', Boolean(S.scroll));
  wEl.classList.toggle('no-shadow', S.shadowMode === 'none');
  wEl.classList.toggle('cart--border-simple', S.glassSheen === false);
  wEl.classList.toggle('no-sheen', S.glassSheen === false);
  wEl.classList.toggle('layout-wide', S.layoutMode === 'wide');
  wEl.classList.toggle('layout-strip', S.layoutMode === 'strip');

  applyWallpaperLayer();

  const effectiveFx = S.fxMode || (S.enableAnimations ? 'full' : 'tint');
  document.body.classList.toggle('fx-subtle', effectiveFx === 'subtle');
  $('gearBtn').classList.toggle('disabled', !S.showGearIcon);
  updateAnimationPausedState();
}

function updateAnimationPausedState() {
  const effectiveFx = S.fxMode || (S.enableAnimations ? 'full' : 'tint');
  const shouldPause = hostPaused || document.hidden || effectiveFx === 'off' || effectiveFx === 'tint' || !S.enableAnimations;
  document.body.classList.toggle('paused', shouldPause);
}

function applySectionLayout() {
  const order = Array.isArray(S.sectionOrder) && S.sectionOrder.length
    ? S.sectionOrder
    : ['header', 'weather', 'azan'];
  const root = $('sectionsRoot');
  const en = S.sectionsEnabled || {};
  const vis = {
    header: en.header !== false,
    weather: en.weather !== false,
    // The Azan row is also the widget's notification line. If the user hides the Azan section,
    // keep it available only while a custom/calendar/flight/work-end notice is actually showing.
    azan: en.azan !== false || Boolean(S.customNotice || S.calendarNotice || S.flightPulse || S.workEndPulse),
  };
  // Re-appending the sections on every 2-second clock render restarts their CSS animations
  // (the Azan halo/ring), so the DOM is only touched when the layout actually changes.
  const layoutKey = order.join(',') + '|' + JSON.stringify(vis) + '|' + (S.showDividers !== false);
  if (layoutKey === sectionLayoutKey) return;
  sectionLayoutKey = layoutKey;

  let firstVisibleSeen = false;
  for (const key of order) {
    const el = $(`sec-${key}`);
    if (!el) continue;
    root.appendChild(el);
    const isVis = Boolean(vis[key]);
    el.hidden = !isVis;
    el.classList.toggle('has-sep', isVis && firstVisibleSeen && S.showDividers !== false);
    if (isVis) firstVisibleSeen = true;
  }
}

/* ===== SCENE LAYERS & DYNAMIC UPDATERS (DOM/CSSOM-based for strict style-src 'self' CSP) ===== */
function mkNode(tag, cls, st) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (st) {
    for (const [k, v] of Object.entries(st)) {
      if (v === undefined || v === null) continue;
      if (k.startsWith('--')) n.style.setProperty(k, String(v));
      else n.style[k] = String(v);
    }
  }
  return n;
}

function mkBoltSvg(st) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'bolt');
  svg.setAttribute('viewBox', '0 0 24 48');
  if (st) Object.assign(svg.style, st);
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', 'M14 0L4 26h7l-3 22L21 18h-7z');
  p.setAttribute('fill', '#fff6c8');
  svg.appendChild(p);
  return svg;
}

function mkLeafSvg(isAutumn, variant, blow, sz, fill, dim) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', `lfi${blow ? ' tum' : ''}`);
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.style.width = `${sz}px`;
  svg.style.fill = fill;
  if (dim) svg.style.opacity = '0.55';
  if (isAutumn) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', variant ? 'M6 0C10 3 11 7 6 11C1 7 2 3 6 0z' : 'M6 1l1.3 2.4 2.4-.8-.8 2.6 2.2 1.1-2.4 1 .4 2.6L6 8.8 4.9 9.9l.4-2.6-2.4-1 2.2-1.1-.8-2.6 2.4.8z');
    svg.appendChild(path);
  } else {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
    el.setAttribute('cx', '6'); el.setAttribute('cy', '6'); el.setAttribute('rx', '3'); el.setAttribute('ry', '5');
    svg.appendChild(el);
  }
  return svg;
}

function renderScene(s, mood, fxMode) {
  const fxEl = $('fx');
  fxEl.textContent = '';
  if (fxMode === 'off' || fxMode === 'tint') {
    $('fl').classList.remove('on');
    return;
  }
  const scaleN = n => fxMode === 'subtle' ? Math.max(1, Math.ceil(n * 0.45)) : n;
  const isDay = s.sunUp;
  const tw = s.tw;
  const wb = s.wbv;
  const w = S.weatherRaw?.w || 0;
  const F = 0.5 + w / 22;
  const R = (i, k) => rnd(i, k);
  const frag = document.createDocumentFragment();
  const add = (parent, node) => { parent.appendChild(node); return node; };

  const drops = (parent, n, len, op, dur, dw = 1.5) => {
    const cnt = scaleN(n);
    for (let i = 0; i < cnt; i++) {
      add(parent, mkNode('div', 'dr', {
        left: `${R(i, 9) * 118 - 10}%`,
        width: `${dw}px`,
        height: `${len}px`,
        animationDuration: `${dur * (0.85 + R(i, 10) * 0.3)}s`,
        animationDelay: `-${R(i, 11) * 2}s`,
        '--o': op * (0.6 + R(i, 46) * 0.4),
      }));
    }
  };
  const ripples = (parent, n) => {
    const cnt = scaleN(n);
    for (let i = 0; i < cnt; i++) {
      add(parent, mkNode('div', 'rp', { left: `${R(i, 27) * 100}%`, top: `${95 + R(i, 28) * 35}px`, animationDelay: `-${R(i, 29) * 1.4}s` }));
    }
  };
  const hail = n => {
    const cnt = scaleN(n);
    for (let i = 0; i < cnt; i++) {
      add(frag, mkNode('div', 'hl', { left: `${R(i, 60) * 115 - 8}%`, animationDuration: `${0.45 + R(i, 61) * 0.25}s`, animationDelay: `-${R(i, 62) * 1.5}s` }));
    }
  };
  const debris = (n, cl) => {
    const cnt = scaleN(n);
    for (let i = 0; i < cnt; i++) {
      add(frag, mkNode('div', 'lf', { top: `${20 + R(i, 30) * 90}px`, background: cl, animationDuration: `${1.6 + R(i, 31) * 1.8}s`, animationDelay: `-${R(i, 32) * 3}s` }));
    }
  };
  const dusts = n => {
    const cnt = scaleN(n);
    for (let i = 0; i < cnt; i++) {
      const z = 2 + R(i, 23) * 3;
      add(frag, mkNode('div', 'dust', { top: `${R(i, 24) * 140}px`, width: `${z}px`, height: `${z}px`, animationDuration: `${Math.max(0.9, 3.5 - w / 25) + R(i, 25) * 2}s`, animationDelay: `-${R(i, 26) * 5}s` }));
    }
  };
  const birds = n => {
    if (!isDay || wb >= 3) return;
    for (let i = 0; i < n; i++) {
      const bd = mkNode('div', 'bd', { top: `${14 + R(i, 33) * 40}px`, animationDuration: `${26 + R(i, 34) * 14}s`, animationDelay: `-${R(i, 35) * 30}s` });
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 12 6');
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', 'M0 1Q3 0 6 4Q9 0 12 1');
      svg.appendChild(p);
      bd.appendChild(svg);
      add(frag, bd);
    }
  };
  const motes = n => {
    if (!isDay) return;
    const cnt = scaleN(n);
    for (let i = 0; i < cnt; i++) {
      add(frag, mkNode('div', 'mt', { left: `${R(i, 36) * 100}%`, animationDuration: `${5 + R(i, 37) * 4}s`, animationDelay: `-${R(i, 38) * 8}s` }));
    }
  };
  const sps = (n, cls = 'sp') => {
    const cnt = scaleN(n);
    for (let i = 0; i < cnt; i++) {
      add(frag, mkNode('div', cls, { left: `${R(i, 16) * 100}%`, top: `${R(i, 17) * 80}%`, animationDelay: `-${R(i, 18) * 2.4}s` }));
    }
  };
  const flakes = n => {
    for (let i = 0; i < n; i++) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'sf');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.style.left = `${R(i, 39) * 90}%`;
      svg.style.top = `${R(i, 40) * 100}px`;
      svg.style.width = `${10 + R(i, 41) * 10}px`;
      svg.style.animationDuration = `${14 + R(i, 42) * 10}s`;
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', 'M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7');
      svg.appendChild(p);
      add(frag, svg);
    }
  };
  const crys = n => {
    add(frag, mkNode('div', 'cr', { left: '-34px', top: '-34px' }));
    if (n > 1) add(frag, mkNode('div', 'cr', { left: '-34px', top: '96px', animationDelay: '-3s' }));
  };
  const aurora = () => {
    if (!isDay) {
      add(frag, mkNode('div', 'au', { top: '18px' }));
      add(frag, mkNode('div', 'au', { top: '52px', animationDelay: '-4s' }));
    }
  };
  const mists = () => {
    add(frag, mkNode('div', 'mist', { top: '50px' }));
    add(frag, mkNode('div', 'mist', { top: '90px', animationDuration: '19s' }));
  };
  const hz = n => { for (let i = 0; i < n; i++) add(frag, mkNode('div', 'hz', { top: `${40 + i * 28}px`, animationDelay: `-${i * 0.8}s` })); };
  const confetti = n => {
    const cnt = scaleN(n);
    const Pc = ['#8fe9b0', '#ffd9a0', '#ff9bb0', '#9cc4ff'];
    for (let i = 0; i < cnt; i++) {
      add(frag, mkNode('div', 'cf', { left: `${R(i, 43) * 100}%`, background: Pc[i % 4], animationDuration: `${4 + R(i, 44) * 3}s`, animationDelay: `-${R(i, 45) * 6}s` }));
    }
  };

  const RP = [
    0,
    { n: 16, len: 6, op: 0.45, dur: 1.9, dw: 1, rp: 2, mist: 0.5 },
    { n: 20, len: 10, op: 0.65, dur: 1.2, rp: 4 },
    { n: 30, len: 14, op: 0.85, dur: 0.85, rp: 7 },
    { n: 46, len: 18, op: 1, dur: 0.6, rp: 11, mist: 0.7 },
    { n: 66, len: 24, op: 1, dur: 0.45, rp: 16, mist: 0.9 },
  ];
  const SP = [0, { n: 14, z: [2, 3.5], d: [8, 12] }, { n: 32, z: [2, 5], d: [5, 9] }, { n: 58, z: [2, 6], d: [3.5, 6.5] }];
  const clouds2 = (n, k) => {
    for (let i = 0; i < n; i++) {
      add(frag, mkNode('div', `cl ${k}`.trim(), {
        top: `${18 + R(i, 1) * 70}px`,
        transform: `scale(${0.8 + R(i, 2) * 0.7})`,
        animationDuration: `${(24 + R(i, 3) * 18) / F}s`,
        animationDelay: `-${R(i, 4) * 40 / F}s`,
      }));
    }
  };
  const snowf = (parent, p, sp) => {
    const cnt = scaleN(p.n);
    for (let i = 0; i < cnt; i++) {
      const z = p.z[0] + R(i, 12) * (p.z[1] - p.z[0]);
      add(parent, mkNode('div', 'sn', {
        left: `${R(i, 13) * 110 - 5}%`,
        width: `${z}px`,
        height: `${z}px`,
        animationDuration: `${(p.d[0] + R(i, 14) * (p.d[1] - p.d[0])) / (sp || 1)}s`,
        animationDelay: `-${R(i, 15) * 8}s`,
        opacity: 0.55 + R(i, 47) * 0.45,
      }));
    }
  };

  // Dynamic layer hosts updated cleanly every minute in updateDyn()
  const agw = mkNode('div', 'ag', { display: 'none' }); agw.id = 'agw';
  const dgw = mkNode('div', 'dg', { display: 'none' }); dgw.id = 'dgw';
  const sunw = mkNode('div', '', { inset: '0', display: 'none' }); sunw.id = 'sunw';
  const sunEl = mkNode('div', 'sun'); sunEl.id = 'sun'; sunw.appendChild(sunEl);
  const moonw = mkNode('div', '', { inset: '0', display: 'none' }); moonw.id = 'moonw';
  const moonEl = mkNode('div', 'moon'); moonEl.id = 'moon'; moonw.appendChild(moonEl);
  frag.append(agw, dgw, sunw, moonw);

  for (let i = 0; i < 28; i++) {
    const st = mkNode('div', 'star', { left: `${R(i, 5) * 100}%`, top: `${R(i, 6) * 75}%`, animationDelay: `-${R(i, 7) * 3}s`, animationDuration: `${2 + R(i, 8) * 2.5}s`, display: 'none' });
    st.dataset.s = String(i);
    frag.appendChild(st);
  }
  clouds2(s.clouds, ['', 'k', 'k2'][s.cloudDark]);

  if (s.haze === 'fog') {
    add(frag, mkNode('div', 'fog', { top: '20px' }));
    add(frag, mkNode('div', 'fog', { top: '55px', animationDuration: '24s' }));
    add(frag, mkNode('div', 'fog', { top: '90px', animationDuration: '15s' }));
  }
  if (s.haze === 'dust') {
    const ds = s.special.includes('duststorm');
    add(frag, mkNode('div', 'haze', { top: '10px' }));
    add(frag, mkNode('div', 'haze', { top: '70px', animationDuration: '17s' }));
    if (ds) add(frag, mkNode('div', 'haze', { top: '40px', animationDuration: '7s' }));
    dusts(14 + wb * 8 + (ds ? 20 : 0));
    if (wb >= 3) debris(6 + Math.round(Math.max(0, w - 40) / 4), 'rgba(185,140,75,.8)');
  }
  if (s.haze === 'smog') {
    add(frag, mkNode('div', 'haze g', { top: '10px' }));
    add(frag, mkNode('div', 'haze g', { top: '70px', animationDuration: '17s' }));
  }
  if (s.haze === 'mist') add(frag, mkNode('div', 'fog', { top: '95px', opacity: 0.35 }));
  {
    const vo = [0, 0.08, 0.18, 0.3, 0.45][s.vl];
    if (vo) {
      const bg = { dust: 'rgba(200,150,90,.5)', smog: 'rgba(150,140,130,.45)' }[s.haze] || 'rgba(225,232,240,.55)';
      add(frag, mkNode('div', 'veil', { background: bg, opacity: vo }));
    }
  }

  if (s.ptype === 'rain' || s.ptype === 'sleet') {
    const p = RP[Math.max(s.pl, 1)];
    const sl = s.ptype === 'sleet';
    const box = s.shower ? add(frag, mkNode('div', 'shw', { inset: '0' })) : frag;
    drops(box, sl ? Math.round(p.n * 0.6) : p.n, p.len, p.op, p.dur, p.dw || 1.5);
    if (!sl) ripples(box, p.rp);
    if (sl) snowf(box, SP[1]);
    if (p.mist) add(frag, mkNode('div', 'fog', { top: '95px', opacity: p.mist }));
    if (s.freezing) sps(10);
    if (s.hail) hail(30);
    if (s.thunder) {
      add(frag, mkBoltSvg({ left: '46px', top: '-2px' }));
      if (s.pl >= 4) add(frag, mkBoltSvg({ left: '118px', top: '0', animationDelay: '-2.6s' }));
    }
  }

  const bl = s.special.includes('blizzard');
  if (s.ptype === 'snow') {
    const box = s.shower ? add(frag, mkNode('div', 'shw', { inset: '0' })) : frag;
    snowf(box, SP[s.sl], bl ? 2 : 1);
    if (bl) add(frag, mkNode('div', 'wo'));
  }
  if (s.flurry) {
    snowf(frag, SP[2], 1.6);
    add(frag, mkNode('div', 'wo', { opacity: 0.6 }));
  }

  if (s.particle) {
    const aut = s.particle === 'leaf';
    const pal = aut ? ['#d9822b', '#c0502a', '#e0b341', '#a8672a', '#8f3a22'] : ['#ffc2d4', '#ffd9e4', '#ffffff'];
    const mode = s.pMode;
    const dim = (!isDay && !tw);
    const pCount = scaleN(s.pCount);
    for (let i = 0; i < pCount; i++) {
      const sz = (aut ? 9 : 6) + R(i, 50) * 5;
      const blow = mode === 'blow' || mode === 'swirl';
      const svg = mkLeafSvg(aut, i % 2, blow, sz, pal[i % pal.length], dim);
      const wrap = blow
        ? mkNode('div', 'lb', { top: `${10 + R(i, 51) * 110}px`, animationDuration: `${(mode === 'swirl' ? 1.4 : wb >= 3 ? 2.2 : 3.2) + R(i, 52) * 1.6}s`, animationDelay: `-${R(i, 53) * 4}s`, '--dy': `${-20 + R(i, 54) * 40}px` })
        : mkNode('div', 'lfall', { left: `${R(i, 55) * 80}%`, animationDuration: `${mode === 'fall' ? 9 + R(i, 56) * 5 : 5 + R(i, 56) * 3}s`, animationDelay: `-${mode === 'fall' ? i * 2.6 + R(i, 57) * 2 : R(i, 57) * 6}s`, '--dx': `${mode === 'fall' ? -18 + R(i, 58) * 36 : 45 + R(i, 58) * 70}px` });
      wrap.appendChild(svg);
      add(frag, wrap);
    }
  }

  const dry = s.ptype === 'none';
  if (s.band === 'cold') { add(frag, mkNode('div', 'frost')); if (dry) { mists(); sps(6); flakes(2); crys(1); } }
  if (s.band === 'vcold') { add(frag, mkNode('div', 'frost hard')); if (dry) { mists(); sps(14); flakes(5); crys(2); } }
  if (s.band === 'xcold') { add(frag, mkNode('div', 'frost hard')); crys(2); sps(16); }
  if (s.special.includes('diamonddust')) sps(12);
  if (s.special.includes('aurora')) aurora();
  if (dry && s.band === 'warm') { motes(10); hz(1); }
  if (s.band === 'heat') {
    hz(s.extreme ? 6 : 4);
    add(frag, mkNode('div', 'frost', { boxShadow: `inset 0 0 40px 6px rgba(255,100,50,${s.extreme ? 0.55 : 0.4})` }));
    add(frag, mkNode('div', '', { inset: 'auto 0 0 0', height: '60px', background: 'linear-gradient(transparent,rgba(255,110,60,.35))' }));
  }

  const clearSky = ['clear', 'few', 'partly'].includes(s.sky) && dry;
  if (clearSky && isDay) birds(2);
  if (clearSky && !isDay && s.stars > 8) add(frag, mkNode('div', 'ms'));
  if (s.special.includes('godrays')) add(frag, mkNode('div', 'gr'));
  if (s.special.includes('rainbow')) add(frag, mkNode('div', 'rb'));
  if (s.special.includes('pollen')) for (let i = 0; i < scaleN(14); i++) add(frag, mkNode('div', 'pol', { top: `${R(i, 80) * 130}px`, animationDuration: `${9 + R(i, 81) * 8}s`, animationDelay: `-${R(i, 82) * 12}s` }));
  if (s.special.includes('fireflies')) for (let i = 0; i < scaleN(10); i++) add(frag, mkNode('div', 'ff', { left: `${R(i, 70) * 90}%`, top: `${40 + R(i, 71) * 90}px`, animationDelay: `-${R(i, 72) * 6}s`, animationDuration: `${5 + R(i, 73) * 4}s` }));
  if (s.special.includes('yalda')) for (let i = 0; i < scaleN(14); i++) add(frag, mkNode('div', 'sp r', { left: `${R(i, 90) * 100}%`, top: `${R(i, 91) * 90}%`, animationDelay: `-${R(i, 92) * 2.4}s` }));
  if (s.special.includes('nowruz')) for (let i = 0; i < scaleN(14); i++) add(frag, mkNode('div', 'sp g', { left: `${R(i, 93) * 100}%`, top: `${R(i, 94) * 90}%`, animationDelay: `-${R(i, 95) * 2.4}s` }));

  {
    let n = [0, 5, 10, 15, 20][wb];
    if (bl) n = 22;
    else if (s.pl >= 4 || s.sl >= 3) n = Math.min(n, 6);
    n = scaleN(n);
    for (let i = 0; i < n; i++) {
      add(frag, mkNode('div', `wd${s.gusty && i % 3 === 0 ? ' g' : ''}`, {
        top: `${8 + R(i, 19) * 125}px`,
        width: `${40 + R(i, 20) * 60}px`,
        height: `${wb >= 3 ? 2 : 1.5}px`,
        opacity: 0.35 + wb * 0.13,
        animationDuration: `${Math.max(0.6, 2.6 - w / 35) * (0.8 + R(i, 21) * 0.5)}s`,
        animationDelay: `-${R(i, 22) * 2.5}s`,
      }));
    }
  }

  if (mood) confetti(mood === 2 ? 18 : 9);
  const slx = Math.min(w * 1.4 + (s.flurry ? 30 : 0), 95);
  fxEl.style.setProperty('--sl', slx + 'px');
  fxEl.style.setProperty('--rt', -(Math.atan(slx / 170) * 57.3) + 'deg');
  fxEl.appendChild(frag);
  $('fl').classList.toggle('on', s.thunder);
}

function moonShadow(m) {
  const X = Math.round(22 * m.illum);
  const sg = m.waxing ? -1 : 1;
  const c = m.warm ? '#ffd9a0' : '#f6f0d4';
  if (m.illum > 0.93) return { background: c, boxShadow: '0 0 14px rgba(255,248,210,.35)' };
  if (m.illum < 0.06) return { background: 'transparent', boxShadow: `inset -1.5px 0 0 ${c}` };
  return { background: 'transparent', boxShadow: `inset ${sg * X}px -2px 0 0 ${c},0 0 12px rgba(255,248,210,.2)` };
}

function updateDyn(s, fxMode) {
  if (fxMode === 'off' || fxMode === 'tint') return;
  const su = s.sun, sw = $('sunw'), sun = $('sun');
  if (sw && sun) {
    if (su) {
      const [r, g, b] = su.rgb;
      const sz = su.size * (s.band === 'heat' ? 1.12 : 1);
      sw.style.display = '';
      sw.style.opacity = String(su.op);
      sun.style.left = `${su.x}px`;
      sun.style.top = `${su.y}px`;
      sun.style.width = `${sz}px`;
      sun.style.height = `${sz}px`;
      sun.style.background = `radial-gradient(circle,#fffdf0,rgb(${r},${g},${b}) 62%,rgb(${r},${Math.max(0, g - 60)},${Math.max(0, b - 30)}))`;
      sun.style.boxShadow = `0 0 ${sz * 0.7}px ${sz * 0.22}px rgba(${r},${g},${b},.42)`;
      sun.style.setProperty('--rc', `rgba(${r},${g},${b},.32)`);
      sun.className = 'sun' + (su.cls ? ' ' + su.cls : '');
    } else {
      sw.style.display = 'none';
    }
  }
  const mo = s.moon, mw = $('moonw'), moon = $('moon');
  if (mw && moon) {
    if (mo) {
      const ms = moonShadow(mo);
      mw.style.display = '';
      mw.style.opacity = String(mo.op);
      moon.style.left = `${mo.x}px`;
      moon.style.top = `${mo.y}px`;
      moon.style.width = '22px';
      moon.style.height = '22px';
      moon.style.background = ms.background;
      moon.style.boxShadow = ms.boxShadow;
    } else {
      mw.style.display = 'none';
    }
  }
  const ag = $('agw'), dg = $('dgw');
  if (ag) { ag.style.display = s.day.ag > 0 ? '' : 'none'; ag.style.opacity = String(s.day.ag); }
  if (dg) { dg.style.display = s.day.dg > 0 ? '' : 'none'; dg.style.opacity = String(s.day.dg); }
  document.querySelectorAll('#fx .star').forEach(e => { e.style.display = (+e.dataset.s < s.stars) ? '' : 'none'; });
  const c = s.day.cloud;
  $('fx').style.setProperty('--cc', `rgba(${c[0]},${c[1]},${c[2]},.55)`);
}

function changed(key, val) {
  const s = typeof val === 'string' ? val : JSON.stringify(val);
  if (prevHashes[key] === s) return false;
  prevHashes[key] = s;
  return true;
}

function render() {
  applyThemeVars();
  const clk = cityClockLocal(S.cityTimeZone, new Date());
  const m = typeof S.m === 'number' ? S.m : clk.min;
  const sec = typeof S.sec === 'number' ? S.sec : clk.sec;
  const d = typeof S.d === 'number' ? S.d : clk.dow;

  // Header & Work counter (via LOGIC.workState)
  const ws = S.showWorkCounter
    ? L.workState(d, m, {
      start: S.workStart ?? 420,
      end: S.workEnd ?? 1020,
      mode: S.weekendMode || 'thufri',
      holiday: S.isOfficialHoliday,
      holidayTitle: S.officialHolidayTitle || 'تعطیل رسمی',
    })
    : { text: '', cls: '', mood: 0 };

  if (changed('header', [S.persianDateText, S.showGregorianDate, S.gregorianText, ws.text, ws.cls, S.workStart, S.workEnd])) {
    $('dt').textContent = S.persianDateText || '';
    const gdEl = $('gd');
    gdEl.textContent = S.showGregorianDate ? (S.gregorianText || '') : '';
    gdEl.title = gdEl.textContent;
    gdEl.style.display = S.showGregorianDate ? '' : 'none';
    const wkEl = $('wk');
    wkEl.textContent = ws.text;
    // Hovering the work counter shows the detected start and today's fixed 9-hour end.
    wkEl.title = ws.text ? `${ws.text} · شروع ${hm(S.workStart ?? 420)} — پایان ${hm(S.workEnd ?? 1020)}` : '';
    wkEl.className = ws.cls;
  }
  $('w').classList.toggle('m1', ws.mood === 1);
  $('w').classList.toggle('m2', ws.mood === 2);

  // Weather & Scene derivation exclusively from LOGIC.derive()
  const raw = S.weatherRaw || { wmo: 0, t: 18, w: 6, g: 6, p: 0, cc: 10, vis: 20, dust: 0, aqi: 0 };
  const derived = L.derive({
    ...raw,
    m,
    sr: S.sr,
    ss: S.ss,
    date: clk.date,
    lat: S.cityLat ?? 35.6892,
  });

  const condText = (S.hasAqi && S.showAqi && derived.sub === 'هوای آلوده') ? derived.main : derived.label;
  if (changed('weatherHead', [S.hasWeather, S.curTemp, S.todayMin, S.todayMax, S.tempBoxStyle, S.showTempBox, S.tempUnit, condText, S.isWeatherStale, S.fetchedAt])) {
    const tpEl = $('tp');
    tpEl.textContent = S.hasWeather ? deg(S.curTemp) : '—';
    tpEl.classList.toggle('stale', Boolean(S.hasWeather && S.isWeatherStale));
    const boxStyle = S.tempBoxStyle || (S.showTempBox ? 'glass' : 'none');
    tpEl.classList.toggle('tile', boxStyle === 'glass');
    tpEl.classList.toggle('tile-subtle', boxStyle === 'subtle');

    const condBox = $('condBox');
    condBox.classList.toggle('stale', Boolean(S.hasWeather && S.isWeatherStale));
    if (S.hasWeather && S.isWeatherStale && S.fetchedAt) {
      const fc = cityClockLocal(S.cityTimeZone, new Date(S.fetchedAt));
      const staleTip = `آخرین به‌روزرسانی: ${hm(fc.min)}`;
      tpEl.title = staleTip;
      condBox.title = staleTip;
    } else {
      tpEl.title = '';
      condBox.title = '';
    }

    $('cn').textContent = S.hasWeather ? condText : 'در حال دریافت...';
    $('rg').textContent = S.hasWeather ? `${deg(S.todayMin)} تا ${deg(S.todayMax)}` : '';
  }

  // Sky tint & weather scene
  const effectiveFx = S.fxMode || (S.enableAnimations ? 'full' : 'tint');
  if (S.dynamicTint !== false && effectiveFx !== 'off') {
    $('tint').style.background = `linear-gradient(180deg,${L.tintFor(derived)},transparent)`;
  } else {
    $('tint').style.background = 'none';
  }
  const nextFxKey = JSON.stringify([
    effectiveFx, derived.kind, derived.sky, derived.ptype, derived.pl, derived.sl,
    derived.wbv, derived.gusty, derived.band, derived.haze, derived.vl, derived.clouds,
    derived.cloudDark, derived.thunder, derived.hail, derived.shower, derived.freezing,
    derived.flurry, derived.particle, derived.pMode, derived.pCount, derived.special,
    derived.phase, ws.mood, Math.floor((raw.w || 0) / 8),
  ]);
  if (nextFxKey !== fxKey) {
    fxKey = nextFxKey;
    renderScene(derived, ws.mood, effectiveFx);
  }
  updateDyn(derived, effectiveFx);

  // Inline AQI (safe DOM textContent + valid number check)
  if (changed('aqi', [S.hasAqi, S.showAqi, S.aq])) {
    if (S.hasAqi && S.showAqi && typeof S.aq === 'number' && Number.isFinite(S.aq)) {
      const q = L.aqiBand(S.aq);
      const aq1El = $('aq1');
      aq1El.textContent = '';
      const spLabel = document.createElement('span');
      spLabel.style.color = q[2];
      spLabel.textContent = q[1];
      const spVal = document.createElement('span');
      spVal.style.color = 'var(--mute)';
      spVal.textContent = ` ${fa(S.aq)}`;
      aq1El.append(spLabel, spVal);
      const bar = $('aq2');
      bar.style.width = `${Math.min(S.aq / 300, 1) * 100}%`;
      bar.style.background = q[2];
      const aqiWrap = $('aqiWrap');
      aqiWrap.title = `شاخص کیفیت هوا: ${fa(S.aq)} (${q[1]})${S.aqiSource ? ' · منبع: ' + S.aqiSource : ''}`;
      aqiWrap.style.display = 'flex';
    } else {
      $('aqiWrap').title = '';
      $('aqiWrap').style.display = 'none';
    }
  }

  // Hourly until 18:00
  if (changed('hours', [S.showHourlyForecast, S.hourly, S.tempUnit, S.ss, Math.floor(m / 15)])) {
    const dot = pt => {
      if (pt.precipKind === 'rain') return '#8fb8ff';
      if (pt.precipKind === 'snow') return '#fff';
      if (m < S.ss && pt.hour * 60 >= S.ss && pt.hour * 60 - 60 < S.ss) return '#ff9f5a';
      return 'transparent';
    };
    const hoursEl = $('hours');
    hoursEl.textContent = '';
    if (S.showHourlyForecast && Array.isArray(S.hourly) && S.hourly.length) {
      S.hourly.forEach((pt, i) => {
        const div = document.createElement('div');
        if (i === 0) div.className = 'c';
        const sp = document.createElement('span');
        sp.textContent = fa(pt.hour);
        const dotEl = document.createElement('i');
        dotEl.className = 'hd2';
        dotEl.style.background = dot(pt);
        div.append(sp, document.createTextNode(deg(pt.temp)), dotEl);
        hoursEl.appendChild(div);
      });
      hoursEl.style.display = 'flex';
    } else {
      hoursEl.style.display = 'none';
    }
  }

  // Upcoming days (safe DOM + aria-label + snow/partly/wind icons)
  if (changed('days', [S.showDailyForecast, S.days, selOffset, S.tempUnit])) {
    const days = S.showDailyForecast ? (S.days || []) : [];
    const daysEl = $('days');
    daysEl.textContent = '';
    if (days.length) {
      if (!days.some(x => x.offset === selOffset)) selOffset = days[0].offset;
      let scaleMin = 0, scaleMax = 20;
      const minAll = Math.min(...days.map(x => x.min));
      const maxAll = Math.max(...days.map(x => x.max));
      if (minAll < 0 || maxAll > 20) { scaleMin = minAll - 2; scaleMax = Math.max(scaleMin + 4, maxAll + 2); }
      const span = scaleMax - scaleMin;

      for (const x of days) {
        const t = Math.max(0, Math.min(100, (x.min - scaleMin) / span * 100));
        const hgt = Math.max(8, Math.min(100 - t, (x.max - x.min) / span * 100));
        const icCls = ICON_CLASS[x.icon] || '';
        const cls = ['dc', x.offset === selOffset ? 's' : '', icCls, x.isWeekend ? 'h' : (x.isOfficialHoliday ? 'bh' : '')].filter(Boolean).join(' ');
        const btn = document.createElement('button');
        btn.className = cls;
        btn.dataset.off = String(x.offset);
        btn.setAttribute('aria-label', `${x.dayName} ${x.dateLabel}: ${x.condLabel}، حداقل ${deg(x.min)} و حداکثر ${deg(x.max)}`);

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.innerHTML = IC[x.icon] || IC.cloud;

        const maxSp = document.createElement('span');
        maxSp.textContent = deg(x.max);

        const cap = document.createElement('div');
        cap.className = 'cap';
        const barU = document.createElement('u');
        barU.style.bottom = `${t.toFixed(1)}%`;
        barU.style.height = `${hgt.toFixed(1)}%`;
        cap.appendChild(barU);

        const minEm = document.createElement('em');
        minEm.textContent = deg(x.min);

        const daySm = document.createElement('small');
        daySm.textContent = x.letter;

        btn.append(svg, maxSp, cap, minEm, daySm);
        btn.onclick = () => {
          if (Date.now() < suppressClickUntil) return;
          selOffset = x.offset;
          render();
          bump();
        };
        daysEl.appendChild(btn);
      }

      const selDay = days.find(x => x.offset === selOffset) || days[0];
      $('det').textContent = `${selDay.condLabel} · ${deg(selDay.min)} تا ${deg(selDay.max)}${selDay.precipProb ? ' · بارش ' + fa(selDay.precipProb) + '٪' : ''}`;
    } else {
      $('det').textContent = '';
    }
  }

  // Azan (upward-rounded seconds via LOGIC.remainMin + real tomorrowSobh + hidden clock during active Azan)
  const azanAllowed = S.sectionsEnabled?.azan !== false;
  // Even with the Azan section hidden, its row is used as the notification surface for custom
  // reminders, calendar notices and the flight/work-end alarms.
  const noticeSurface = azanAllowed || Boolean(S.customNotice || S.calendarNotice || S.flightPulse || S.workEndPulse);
  if (noticeSurface && Array.isArray(S.azTimes) && S.azTimes.length) {
    const az = L.azanState(m, S.azTimes);
    const azActive = azanAllowed && az.active;
    // Developer mode: the settings page can play the same Azan look on demand for 5 minutes.
    // The tested prayer's key comes from main, so label/colour/icon are not the next real one.
    const previewOn = azanAllowed && Boolean(S.azanPreview);
    // A real active Azan always wins over a developer preview or the green work-end glow.
    const previewKey = previewOn && !azActive && S.azanPreviewKey && AZC[S.azanPreviewKey] ? S.azanPreviewKey : '';
    const workEndOn = Boolean(S.workEndPulse) && !azActive;
    // The milk-white flight alarm wins over a leftover preview; main clears the others on every
    // trigger, this is the last line of defence.
    const flightOn = Boolean(S.flightPulse) && !azActive;
    // Google Calendar reminder: the same row, painted with the blended Google-palette gradient.
    const calendarOn = Boolean(S.calendarNotice) && !azActive && !flightOn && !S.customNotice;
    // User-created reminder: takes precedence over a calendar notice, but never over a real Azan.
    const customOn = Boolean(S.customNotice) && !azActive && !flightOn;
    const overrideKey = flightOn ? 'flight' : customOn ? 'custom' : calendarOn ? 'calendar' : workEndOn ? 'workend' : previewKey;
    const azOn = azActive || previewOn || workEndOn || flightOn || calendarOn || customOn;
    const azKey = overrideKey || az.key;
    const azLabel = overrideKey
      ? ((S.azTimes.find(a => a[0] === overrideKey) || [])[1] || AZL[overrideKey] || az.label)
      : az.label;
    const match = S.azTimes.find(a => a[0] === azKey);
    const targetMin = match
      ? (azOn || match[2] > m ? match[2] : (S.tomorrowSobh ?? match[2]) + 1440)
      : (S.tomorrowSobh ?? 324) + 1440;
    const rem = azOn ? 0 : L.remainMin(targetMin, sec);
    const isNear = !azOn && rem <= L.AZAN_SEQ.preMin;

    // Settings colours per prayer; the pulse overlay reads the same value from main.
    const azColor = azKey === 'custom'
      ? ((S.customNotice && S.customNotice.color) || AZC.custom)
      : ((S.azanColors && S.azanColors[azKey]) || AZC[azKey] || '#fff1c2');
    document.documentElement.style.setProperty('--az', azColor);
    $('az').classList.toggle('on', azOn);
    $('az').classList.toggle('near', isNear);
    $('az').classList.toggle('cal', calendarOn);
    $('az').classList.toggle('custom', customOn);
    $('azl').classList.toggle('on', azOn);
    $('ai').innerHTML = `<svg viewBox="0 0 24 24">${AI[azKey] || AI.zuhr}</svg>`;
    $('azt').textContent = (!azOn && S.showAzanClock) ? hm(targetMin % 1440) : '';
    if (azOn) {
      if (azKey === 'flight') {
        // Same row, same look as "اذان …", just the flight line.
        $('az1').textContent = 'هواپیما آماده‌ی پرواز است!';
        $('az2').textContent = 'اعلام آماده‌ی پرواز';
      } else if (azKey === 'calendar') {
        $('az1').textContent = S.calendarNotice.title || '';
        $('az2').textContent = S.calendarNotice.detail || '';
      } else if (azKey === 'custom') {
        $('az1').textContent = S.customNotice.title || '';
        $('az2').textContent = S.customNotice.detail || '';
      } else {
        const isWorkEnd = azKey === 'workend';
        $('az1').textContent = isWorkEnd ? azLabel : `اذان ${azLabel}`;
        $('az2').textContent = isWorkEnd ? `ساعت ${hm((S.workEnd ?? 1020) % 1440)}` : 'وقت نماز';
      }
    } else {
      $('az1').textContent = L.fmtRemain(rem);
      $('az2').textContent = `تا اذان ${azLabel}`;
    }
    $('az').title = !azOn && S.flightNotifyEnabled !== false ? 'دو بار کلیک: اعلان پرواز' : '';
  } else {
    $('azl').classList.remove('on');
  }

  // Calendar header indicator + expanded calendar grid & today's events
  if (changed('calendar', [S.monthTitle, S.monthGregorianSpan, S.calendarYearMissingNotice, S.calendarCells, S.nextHolidayTitle, S.nextHolidayDays, S.googleEvents])) {
    $('cm').textContent = S.monthTitle;
    $('cg').textContent = S.monthGregorianSpan;
    const missEl = $('calMissing');
    missEl.textContent = S.calendarYearMissingNotice || '';
    missEl.classList.toggle('show', Boolean(S.calendarYearMissingNotice));

    const ge = S.googleEvents || [];
    const calInd = $('calInd');
    if (calInd) {
      const activeTimed = ge.find(ev => !ev.allDay && !ev.dimmed && !ev.isTomorrowAllDay);
      const todayAllDay = ge.find(ev => ev.allDay && !ev.isTomorrowAllDay);
      const tomorrowAllDay = ge.find(ev => ev.isTomorrowAllDay);
      const passedTimed = ge.find(ev => !ev.allDay && ev.dimmed && !ev.isTomorrowAllDay);
      const pick = activeTimed || todayAllDay || tomorrowAllDay || passedTimed;
      if (pick) {
        const isMuted = Boolean(pick.dimmed || pick.isTomorrowAllDay);
        const cat = isMuted && pick.isTomorrowAllDay ? 'neutral' : (pick.category || 'meeting');
        calInd.hidden = false;
        calInd.classList.toggle('muted', isMuted);
        calInd.style.setProperty('--ev-c', isMuted ? '#9aa6bd' : (pick.color || '#8ab4ff'));
        calInd.innerHTML = `<svg viewBox="0 0 24 24">${EVENT_ICONS[cat] || EVENT_ICONS.neutral}</svg>`;
        calInd.title = pick.isTomorrowAllDay
          ? `فردا: ${pick.title}`
          : `${pick.time ? 'امروز ساعت ' + fa(pick.time) + ': ' : 'امروز: '}${pick.title}`;
      } else {
        calInd.hidden = true;
        calInd.innerHTML = '';
        calInd.title = '';
      }
    }

    const gEl = $('g');
    const tipEl = $('calTip');
    if (tipEl) tipEl.hidden = true;
    gEl.textContent = '';
    for (const lbl of WEEKDAY_HEADERS) {
      const b = document.createElement('b');
      b.textContent = lbl;
      gEl.appendChild(b);
    }
    for (const cell of (S.calendarCells || [])) {
      const sp = document.createElement('span');
      if (cell.cls) sp.className = cell.cls;
      if (cell.title) sp.title = cell.title;
      sp.textContent = cell.label;
      const cellEvents = Array.isArray(cell.events) ? cell.events : [];
      if (cell.holidayTitle || cellEvents.length) {
        sp.classList.add('has-ev');
        const dot = document.createElement('i');
        dot.className = 'cell-dot';
        const dotColor = cellEvents[0]?.color || '#8ab4ff';
        dot.style.setProperty('--ev-c', dotColor);
        sp.appendChild(dot);

        sp.addEventListener('mouseenter', () => {
          if (!tipEl) return;
          tipEl.textContent = '';
          const head = document.createElement('div');
          head.className = 'cal-tip-head';
          head.textContent = cell.title || cell.label;
          tipEl.appendChild(head);
          if (cell.holidayTitle) {
            const row = document.createElement('div');
            row.className = 'cal-tip-item';
            const d = document.createElement('span');
            d.className = 'cal-tip-dot';
            d.style.setProperty('--ev-c', '#8ab4ff');
            const t = document.createElement('span');
            t.textContent = cell.holidayTitle;
            row.append(d, t);
            tipEl.appendChild(row);
          }
          for (const ev of cellEvents.slice(0, 4)) {
            const row = document.createElement('div');
            row.className = 'cal-tip-item';
            const d = document.createElement('span');
            d.className = 'cal-tip-dot';
            d.style.setProperty('--ev-c', ev.color || '#8ab4ff');
            const t = document.createElement('span');
            t.textContent = `${ev.time ? fa(ev.time) + ' · ' : ''}${ev.title}`;
            row.append(d, t);
            tipEl.appendChild(row);
          }
          tipEl.hidden = false;
        });
        sp.addEventListener('mouseleave', () => {
          if (tipEl) tipEl.hidden = true;
        });
      }
      gEl.appendChild(sp);
    }

    $('nht').textContent = S.nextHolidayTitle || '—';
    $('nh').textContent = S.nextHolidayDays ? `· ${fa(S.nextHolidayDays)} روز دیگر` : '';

    const geEl = $('gevents');
    geEl.textContent = '';
    if (ge.length) {
      const list = document.createElement('div');
      list.className = 'ge-list';
      for (const ev of ge.slice(0, 5)) {
        const row = document.createElement('div');
        row.className = 'ge-row' + (ev.dimmed ? ' dimmed' : '');
        const ico = document.createElement('span');
        ico.className = 'ge-ico';
        ico.style.setProperty('--ev-c', ev.color || '#8ab4ff');
        ico.innerHTML = `<svg viewBox="0 0 24 24">${EVENT_ICONS[ev.category] || EVENT_ICONS.neutral}</svg>`;
        const txt = document.createElement('span');
        txt.className = 'ge-txt';
        txt.textContent = ev.isTomorrowAllDay
          ? `فردا: ${ev.title}`
          : `${ev.time ? fa(ev.time) + ' · ' : ''}${ev.title}`;
        row.append(ico, txt);
        list.appendChild(row);
      }
      geEl.appendChild(list);
      geEl.classList.add('show');
    } else {
      geEl.classList.remove('show');
    }
  }

  applySectionLayout();
  if (changed('tasks', [S.googleTasks]) && !tasksHasPendingOps()) {
    if (isTaskDetailInputFocused()) tasksRenderPending = true;
    else { tasksRenderPending = false; renderTasksDrawer(); }
  }
}

if (window.widgetApi) {
  window.widgetApi.onState(payload => {
    const prevTasks = S.googleTasks;
    Object.assign(S, payload);
    if (tasksHasPendingOps() && prevTasks) {
      S.googleTasks = prevTasks;
    }
    render();
    scheduleResize();
  });
  window.widgetApi.onWallPos?.(metrics => {
    S.wallMetrics = metrics;
    applyWallpaperLayer();
  });
  window.widgetApi.onPaused(paused => {
    hostPaused = Boolean(paused);
    updateAnimationPausedState();
  });
}

document.addEventListener('visibilitychange', () => {
  updateAnimationPausedState();
});

(function () {
  const wEl = $('w');
  let down = false, sx = 0, sy = 0;

  let isIgnoringMouse = false;
  const setIgnore = val => {
    if (isIgnoringMouse === val) return;
    isIgnoringMouse = val;
    window.widgetApi?.setIgnoreMouse(val);
  };

  wEl.addEventListener('mouseenter', () => setIgnore(false));

  // Flight alarm on the Azan countdown icon/row:
  // - Single click: if no 2nd click arrives within 1000 ms, plays the widget look + fullscreen pulse.
  // - Double click (within 1000 ms): plays the widget look + in-app frosted flight overlay.
  let flightClickT = null;
  $('az').addEventListener('click', e => {
    e.stopPropagation();
    if (S.flightNotifyEnabled === false) return;
    if (flightClickT) {
      clearTimeout(flightClickT);
      flightClickT = null;
      window.widgetApi?.flight('full');
      return;
    }
    flightClickT = setTimeout(() => {
      flightClickT = null;
      window.widgetApi?.flight('pulse');
    }, 1000);
  });
  document.addEventListener('pointermove', e => {
    const r = wEl.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (inside) setIgnore(false);
    else if (!down) setIgnore(true);
  });
  wEl.addEventListener('mouseleave', () => {
    if (!down) setIgnore(true);
  });

  // Live 2-second city clock sync for instant Azan countdown / second-level final minute
  setInterval(() => {
    const clk = cityClockLocal(S.cityTimeZone, new Date());
    const oldMin = S.m;
    const oldSec = S.sec;
    S.m = clk.min;
    S.sec = clk.sec;
    S.d = clk.dow;
    if (clk.min !== oldMin || Math.abs(clk.sec - oldSec) >= 2) {
      render();
    }
  }, 2000);

  wEl.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('#gearBtn, .cal-btn, .tasks-panel, input, select, button, label')) return;
    down = true;
    sx = e.screenX;
    sy = e.screenY;
  });

  window.addEventListener('pointermove', e => {
    if (!down) return;
    if (Math.hypot(e.screenX - sx, e.screenY - sy) > 4) {
      down = false;
      suppressClickUntil = Date.now() + 350;
      window.widgetApi?.setIgnoreMouse(false);
      window.widgetApi?.beginNativeDrag?.();
    }
  });

  const cancelDown = () => { down = false; };
  window.addEventListener('pointerup', cancelDown);
  window.addEventListener('pointercancel', cancelDown);
  window.addEventListener('blur', cancelDown);

  wEl.addEventListener('contextmenu', e => {
    e.preventDefault();
    window.widgetApi?.openMenu();
  });

  new ResizeObserver(() => scheduleResize()).observe(wEl);
})();

// ===== Bottom-line Double-Click Google Tasks Drawer =====
let selectedTaskTag = null;
let remindTargetTask = null;
let expandedTaskId = '';
let justDoneTaskId = '';
let enteringTaskId = '';

function resetTasksTransientUi() {
  expandedTaskId = '';
  const pop = $('tasksJalaliPop');
  if (pop) pop.hidden = true;
  const tagMenu = $('tasksTagMenu');
  if (tagMenu) tagMenu.hidden = true;
  remindTargetTask = null;
  renderTasksDrawer();
}
let tasksSyncDebounceTimer = null;
let tasksFlushInFlight = false;
const pendingTaskOps = new Map(); // key -> { kind: 'create'|'update'|'delete'|'clearDone'|'createList'|'deleteList'|'remind', ... }
let tasksRenderPending = false;
const TASKS_SYNC_DEBOUNCE_MS = 10000;

function tasksHasPendingOps() {
  return Boolean(tasksSyncDebounceTimer || tasksFlushInFlight || pendingTaskOps.size > 0);
}

function isTaskDetailInputFocused() {
  const ae = typeof document !== 'undefined' ? document.activeElement : null;
  return Boolean(ae && ae.classList && ae.classList.contains('task-det-in'));
}

function scheduleTasksSync(delayMs = TASKS_SYNC_DEBOUNCE_MS) {
  clearTimeout(tasksSyncDebounceTimer);
  tasksSyncDebounceTimer = setTimeout(() => {
    tasksSyncDebounceTimer = null;
    flushTasksQueue();
  }, delayMs);
}

async function flushTasksQueue() {
  if (tasksFlushInFlight || pendingTaskOps.size === 0) return;
  tasksFlushInFlight = true;
  const ops = Array.from(pendingTaskOps.entries());
  pendingTaskOps.clear();
  const listId = S.googleTasks?.activeListId || '@default';
  const idMap = new Map();
  const resolveId = id => {
    const key = String(id || '');
    return idMap.get(key) || key;
  };
  // A locally-created task gets a temporary id. Once Google returns the real id,
  // rename it everywhere so notes/subtasks keep working without waiting for a sync.
  const adoptRealId = (localId, realId) => {
    const from = String(localId || '');
    const to = String(realId || '');
    if (!from || !to || from === to) return;
    idMap.set(from, to);
    const arr = S.googleTasks?.tasks;
    if (Array.isArray(arr)) {
      for (const x of arr) {
        if (String(x.id) === from) x.id = to;
        if (String(x.parent) === from) x.parent = to;
      }
    }
    if (String(expandedTaskId) === from) expandedTaskId = to;
    if (String(enteringTaskId) === from) enteringTaskId = to;
    if (String(justDoneTaskId) === from) justDoneTaskId = to;
    for (const [key, p] of Array.from(pendingTaskOps.entries())) {
      if (p.kind === 'create' && p.payload && String(p.payload.parent || '') === from) p.payload.parent = to;
      if ((p.kind === 'update' || p.kind === 'delete') && String(p.taskId || '') === from) p.taskId = to;
      if (p.kind === 'remind' && p.payload && String(p.payload.taskId || '') === from) p.payload.taskId = to;
      if (String(key) === from && p.kind !== 'create') {
        pendingTaskOps.delete(key);
        pendingTaskOps.set(to, p);
      }
    }
  };
  let syncedState = null;
  let authFailed = false;
  // Ops that ran (or were intentionally skipped). A network failure must not lose the rest:
  // they are put back in the queue so the next flush sends them.
  const completed = new Set();
  try {
    for (const [localKey, op] of ops) {
      if (op.kind === 'create') {
        const rawParent = String(op.payload?.parent || '');
        if (rawParent.startsWith('tmp-') && !idMap.has(rawParent)) { completed.add(localKey); continue; }
        const created = await window.widgetApi?.createTask({
          ...op.payload,
          parent: rawParent ? resolveId(rawParent) : rawParent,
          skipSync: true,
        });
        if (String(localKey).startsWith('tmp-') && created?.task?.id) {
          adoptRealId(localKey, created.task.id);
        }
      } else if (op.kind === 'update') {
        const taskId = resolveId(op.taskId);
        if (String(taskId).startsWith('tmp-')) { completed.add(localKey); continue; }
        await window.widgetApi?.updateTask({ listId: op.listId, taskId, patch: op.patch, skipSync: true });
      } else if (op.kind === 'delete') {
        const taskId = resolveId(op.taskId);
        if (String(taskId).startsWith('tmp-')) { completed.add(localKey); continue; }
        await window.widgetApi?.deleteTask({ listId: op.listId, taskId, skipSync: true, cascade: op.cascade !== false });
      } else if (op.kind === 'clearDone') {
        await window.widgetApi?.clearCompletedTasks(op.listId);
      } else if (op.kind === 'createList') {
        await window.widgetApi?.createTaskList(op.title);
      } else if (op.kind === 'deleteList') {
        await window.widgetApi?.deleteTaskList(op.listId);
      } else if (op.kind === 'remind') {
        const payload = { ...(op.payload || {}) };
        if (payload.taskId) payload.taskId = resolveId(payload.taskId);
        if (String(payload.taskId || '').startsWith('tmp-')) payload.taskId = '';
        await window.widgetApi?.remindTask(payload);
      }
      completed.add(localKey);
    }
    syncedState = await window.widgetApi?.syncTasks(S.googleTasks?.activeListId || listId);
  } catch (err) {
    const errText = String((err && err.message) || err || '');
    if (/GOOGLE_AUTH_EXPIRED|expired or revoked|invalid_grant/i.test(errText)) authFailed = true;
  }
  for (const [key, op] of ops) {
    if (!completed.has(key) && !pendingTaskOps.has(key)) pendingTaskOps.set(key, op);
  }
  tasksFlushInFlight = false;
  if (authFailed) {
    // Stop retrying until the user reconnects; otherwise a revoked token loops forever.
    pendingTaskOps.clear();
    S.googleTasks = { ...(S.googleTasks || {}), connected: true, authExpired: true, error: '' };
    tasksRenderPending = false;
    renderTasksDrawer();
    return;
  }
  if (pendingTaskOps.size > 0) {
    scheduleTasksSync(600);
  } else {
    // Adopt the server snapshot so temporary ids become real ids and deleted
    // tasks (including subtasks) cannot come back on a later sync.
    if (syncedState && Array.isArray(syncedState.tasks)) S.googleTasks = syncedState;
    // Never re-render under a focused note/subtask field: the user is typing and
    // the local state already contains their input. Render on focusout instead.
    if (isTaskDetailInputFocused()) {
      tasksRenderPending = true;
    } else {
      tasksRenderPending = false;
      renderTasksDrawer();
    }
  }
}

function formatLocalDateTimeValue(dateObj) {
  const pad2 = n => String(n).padStart(2, '0');
  return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}T${pad2(dateObj.getHours())}:${pad2(dateObj.getMinutes())}`;
}

function renderTasksDrawer() {
  const st = S.googleTasks || {};
  const hitEl = $('tasksBottomHit');
  const drawerEl = $('pTasks');
  if (hitEl) hitEl.hidden = !st.connected;
  if (!st.connected) {
    if (drawerEl && drawerEl.classList.contains('o')) {
      cancelPanelAnim(drawerEl);
      drawerEl.classList.remove('o');
      drawerEl.style.height = '';
      drawerEl.style.overflow = '';
    }
    return;
  }

  const tasks = Array.isArray(st.tasks) ? st.tasks : [];

  const noticeEl = $('tasksNotice');
  if (noticeEl) {
    noticeEl.textContent = '';
    if (!st.connected) {
      noticeEl.hidden = false;
      const msg = document.createElement('span');
      msg.textContent = 'حساب گوگل متصل نیست.';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tasks-chip primary';
      btn.textContent = 'اتصال در تنظیمات';
      btn.addEventListener('click', () => window.widgetApi?.openSettings());
      noticeEl.append(msg, btn);
    } else if (st.scopeMissing || st.authExpired) {
      noticeEl.hidden = false;
      const msg = document.createElement('span');
      msg.textContent = st.scopeMissing ? 'نیاز به مجوز Google Tasks' : 'مجوز گوگل منقضی شده است. دوباره متصل شوید.';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tasks-chip primary';
      btn.textContent = 'اتصال مجدد';
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try { await window.widgetApi?.reconnectGoogle(); } catch {}
        btn.disabled = false;
      });
      noticeEl.append(msg, btn);
    } else if (st.error) {
      noticeEl.hidden = false;
      noticeEl.textContent = st.error;
    } else {
      noticeEl.hidden = true;
    }
  }

  const itemsEl = $('tasksItems');
  if (!itemsEl) return;
  itemsEl.textContent = '';
  if (!st.connected || st.scopeMissing) return;

  if (!tasks.length) {
    if (st.authExpired) return;
    const empty = document.createElement('div');
    empty.className = 'task-empty';
    empty.textContent = 'هنوز تسکی ثبت نشده است.';
    itemsEl.appendChild(empty);
    return;
  }

  // Group subtasks under their parent; only render subtasks inside the single expanded parent
  const byParent = new Map();
  const topLevel = [];
  for (const t of tasks) {
    if (t.parent) {
      if (!byParent.has(t.parent)) byParent.set(t.parent, []);
      byParent.get(t.parent).push(t);
    } else {
      topLevel.push(t);
    }
  }
  for (const t of topLevel) {
    const row = document.createElement('div');
    row.className = 'task-row'
      + (t.completed ? ' done' : '')
      + (justDoneTaskId === t.id ? ' just-done' : '')
      + (enteringTaskId === t.id ? ' entering' : '');

    const chk = document.createElement('button');
    chk.type = 'button';
    chk.className = 'task-chk' + (t.tag?.color ? ' has-tag' : '');
    if (t.tag?.color) chk.style.setProperty('--tc', t.tag.color);
    chk.textContent = t.completed ? '✓' : '';
    chk.title = t.completed ? 'بازگردانی به فعال' : 'تیک زدن (کلیک راست: تغییر رنگ)';
    chk.addEventListener('contextmenu', e => {
      e.preventDefault();
      e.stopPropagation();
      bump();
      const curIdx = t.tag?.color ? TASK_TAG_PRESETS.findIndex(p => p.color === t.tag.color) : -1;
      const nextTag = curIdx === TASK_TAG_PRESETS.length - 1 ? null : TASK_TAG_PRESETS[curIdx + 1];
      t.tag = nextTag;
      renderTasksDrawer();
      if (String(t.id).startsWith('tmp-')) {
        const pend = pendingTaskOps.get(t.id);
        if (pend && pend.kind === 'create') pend.payload.tag = nextTag;
      } else {
        const prev = pendingTaskOps.get(t.id);
        const prevPatch = prev?.kind === 'update' ? prev.patch : {};
        pendingTaskOps.set(t.id, {
          kind: 'update',
          listId: st.activeListId || '@default',
          taskId: t.id,
          patch: { ...prevPatch, tag: nextTag },
        });
      }
      scheduleTasksSync(TASKS_SYNC_DEBOUNCE_MS);
    });
    chk.addEventListener('click', e => {
      e.stopPropagation();
      bump();
      t.completed = !t.completed;
      t.status = t.completed ? 'completed' : 'needsAction';
      justDoneTaskId = t.completed ? t.id : '';
      st.tasks.sort((a, b) => (a.completed === b.completed ? 0 : a.completed ? 1 : -1));
      renderTasksDrawer();
      if (justDoneTaskId) setTimeout(() => { justDoneTaskId = ''; }, 500);
      if (String(t.id).startsWith('tmp-')) {
        const pend = pendingTaskOps.get(t.id);
        if (pend && pend.kind === 'create') pend.payload.completed = t.completed;
      } else {
        pendingTaskOps.set(t.id, {
          kind: 'update',
          listId: st.activeListId || '@default',
          taskId: t.id,
          patch: { completed: t.completed },
        });
      }
      scheduleTasksSync(TASKS_SYNC_DEBOUNCE_MS);
    });

    const body = document.createElement('div');
    body.className = 'task-body';

    const titleEl = document.createElement('div');
    titleEl.className = 'task-title';
    titleEl.textContent = t.title;
    titleEl.title = t.notes ? `${t.title}\n${t.notes}` : t.title;
    body.appendChild(titleEl);

    const subs = !t.parent ? byParent.get(t.id) : null;
    const isExpanded = !t.parent && expandedTaskId === t.id;
    if (!t.parent) {
      const expBtn = document.createElement('button');
      expBtn.type = 'button';
      expBtn.className = 'task-exp-btn'
        + ((subs && subs.length) || t.notes ? ' has-sub' : '')
        + (isExpanded ? ' open' : '');
      expBtn.title = isExpanded ? 'بستن جزئیات و زیروظیفه‌ها' : 'جزئیات و زیروظیفه‌ها';
      expBtn.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 6l4 4 4-4"/></svg>';
      const toggleExpand = (e) => {
        if (e) e.stopPropagation();
        bump();
        expandedTaskId = expandedTaskId === t.id ? '' : t.id;
        renderTasksDrawer();
        scheduleResize();
      };
      expBtn.addEventListener('click', toggleExpand);
      titleEl.style.cursor = 'pointer';
      titleEl.addEventListener('click', toggleExpand);
      body.appendChild(expBtn);
    }

    if (t.reminderAt) {
      const remDt = new Date(Date.parse(t.reminderAt));
      if (!Number.isNaN(remDt.getTime())) {
        const duePill = document.createElement('span');
        duePill.className = 'task-due-pill';
        duePill.textContent = `⏰ ${fa(String(remDt.getHours()).padStart(2, '0'))}:${fa(String(remDt.getMinutes()).padStart(2, '0'))}`;
        body.appendChild(duePill);
      }
    } else if (t.due) {
      const duePill = document.createElement('span');
      duePill.className = 'task-due-pill';
      duePill.textContent = fa(t.due.slice(5));
      body.appendChild(duePill);
    }

    const acts = document.createElement('div');
    acts.className = 'task-actions';

    const remBtn = document.createElement('button');
    remBtn.type = 'button';
    remBtn.className = 'task-act';
    remBtn.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="8" cy="8.5" r="5.2"/><path d="M8 5.8v2.9l1.8 1.2M5.2 2.2L3.5 3.6M10.8 2.2l1.7 1.4"/></svg>';
    remBtn.title = 'یادآور و ددلاین';
    remBtn.addEventListener('click', e => {
      e.stopPropagation();
      bump();
      openRemindPopover(t);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'task-act del';
    delBtn.textContent = '✕';
    delBtn.title = 'حذف تسک';
    delBtn.addEventListener('click', e => {
      e.stopPropagation();
      bump();
      // Collect this task and all of its (nested) subtasks so they are removed together
      const toDelete = [t.id];
      let changed = true;
      while (changed) {
        changed = false;
        for (const x of (st.tasks || [])) {
          if (x.parent && toDelete.includes(String(x.parent)) && !toDelete.includes(String(x.id))) {
            toDelete.push(String(x.id));
            changed = true;
          }
        }
      }
      row.classList.add('removing');
      // Animate this task's subtasks out together with it (only when it is the expanded one)
      if (expandedTaskId === t.id) {
        itemsEl?.querySelectorAll('.task-row.is-subtask').forEach(r => r.classList.add('removing'));
      }
      setTimeout(() => {
        st.tasks = (st.tasks || []).filter(x => !toDelete.includes(String(x.id)));
        if (expandedTaskId === t.id) expandedTaskId = '';
        renderTasksDrawer();
        scheduleResize();
      }, 220);
      for (const id of toDelete) {
        const key = String(id);
        const pending = pendingTaskOps.get(key);
        if (pending && pending.kind === 'create') pendingTaskOps.delete(key);
        // Keep a delete op even for temporary ids: if the create is already in
        // flight, its real id is mapped back and this delete runs next flush.
        pendingTaskOps.set(key, {
          kind: 'delete',
          listId: st.activeListId || '@default',
          taskId: key,
          cascade: key === String(t.id),
        });
      }
      scheduleTasksSync(TASKS_SYNC_DEBOUNCE_MS);
    });

    acts.append(remBtn, delBtn);
    row.append(chk, body, acts);
    itemsEl.appendChild(row);

    if (isExpanded) {
      const expWrap = document.createElement('div');
      expWrap.className = 'task-exp-wrap';

      const subRows = [];
      if (subs && subs.length) {
        for (const sub of subs) {
          const sRow = document.createElement('div');
          sRow.className = 'task-row is-subtask' + (sub.completed ? ' done' : '') + (justDoneTaskId === sub.id ? ' just-done' : '') + (enteringTaskId === sub.id ? ' entering' : '');
          const sChk = document.createElement('button');
          sChk.type = 'button';
          sChk.className = 'task-chk';
          sChk.textContent = sub.completed ? '✓' : '';
          sChk.addEventListener('click', e => {
            e.stopPropagation();
            bump();
            sub.completed = !sub.completed;
            sub.status = sub.completed ? 'completed' : 'needsAction';
            justDoneTaskId = sub.completed ? sub.id : '';
            renderTasksDrawer();
            if (justDoneTaskId) setTimeout(() => { justDoneTaskId = ''; }, 500);
            if (String(sub.id).startsWith('tmp-')) {
              const pend = pendingTaskOps.get(sub.id);
              if (pend && pend.kind === 'create') pend.payload.completed = sub.completed;
            } else {
              pendingTaskOps.set(sub.id, { kind: 'update', listId: st.activeListId || '@default', taskId: sub.id, patch: { completed: sub.completed } });
            }
            scheduleTasksSync(TASKS_SYNC_DEBOUNCE_MS);
          });
          const sTitle = document.createElement('div');
          sTitle.className = 'task-title';
          sTitle.style.flex = '1';
          sTitle.textContent = sub.title;
          const sDel = document.createElement('button');
          sDel.type = 'button';
          sDel.className = 'task-act del';
          sDel.textContent = '✕';
          sDel.addEventListener('click', e => {
            e.stopPropagation();
            bump();
            sRow.classList.add('removing');
            setTimeout(() => {
              st.tasks = st.tasks.filter(x => x.id !== sub.id);
              renderTasksDrawer();
              scheduleResize();
            }, 220);
            const subKey = String(sub.id);
            const subPending = pendingTaskOps.get(subKey);
            if (subPending && subPending.kind === 'create') pendingTaskOps.delete(subKey);
            pendingTaskOps.set(subKey, { kind: 'delete', listId: st.activeListId || '@default', taskId: subKey, cascade: false });
            scheduleTasksSync(TASKS_SYNC_DEBOUNCE_MS);
          });
          sRow.append(sChk, sTitle, sDel);
          subRows.push(sRow);
        }
      }

      const notesIn = document.createElement('input');
      notesIn.type = 'text';
      notesIn.className = 'task-det-in';
      notesIn.placeholder = 'توضیحات...';
      notesIn.value = t.notes || '';
      const syncNotesClass = () => notesIn.classList.toggle('has-val', Boolean(String(notesIn.value || '').trim()));
      syncNotesClass();
      notesIn.addEventListener('input', () => { syncNotesClass(); bump(); });
      notesIn.addEventListener('focus', bump);
      notesIn.addEventListener('change', () => {
        syncNotesClass();
        bump();
        t.notes = notesIn.value.trim();
        const prev = pendingTaskOps.get(t.id);
        if (prev && prev.kind === 'create') {
          // Not synced yet: keep the note on the pending create instead of
          // replacing it with an update that references a temporary id.
          prev.payload.notes = t.notes;
        } else {
          const prevPatch = prev?.kind === 'update' ? prev.patch : {};
          pendingTaskOps.set(t.id, {
            kind: 'update',
            listId: st.activeListId || '@default',
            taskId: t.id,
            patch: { ...prevPatch, notes: t.notes },
          });
        }
        scheduleTasksSync(TASKS_SYNC_DEBOUNCE_MS);
      });

      const subForm = document.createElement('form');
      subForm.className = 'task-sub-form';
      const subIn = document.createElement('input');
      subIn.type = 'text';
      subIn.className = 'task-det-in';
      subIn.placeholder = 'زیروظیفه جدید + Enter';
      subIn.addEventListener('focus', bump);
      subForm.appendChild(subIn);
      subForm.addEventListener('submit', e => {
        e.preventDefault();
        bump();
        const subTitle = String(subIn.value || '').trim();
        if (!subTitle) return;
        const tmpSubId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        st.tasks.push({
          id: tmpSubId,
          listId: st.activeListId || '@default',
          parent: t.id,
          title: subTitle,
          notes: '',
          tag: null,
          reminderAt: '',
          due: '',
          completed: false,
          status: 'needsAction',
        });
        enteringTaskId = tmpSubId;
        expandedTaskId = t.id;
        setTimeout(() => { if (enteringTaskId === tmpSubId) enteringTaskId = ''; }, 260);
        subIn.value = '';
        renderTasksDrawer();
        scheduleResize();
        pendingTaskOps.set(tmpSubId, {
          kind: 'create',
          payload: {
            listId: st.activeListId || '@default',
            parent: t.id,
            title: subTitle,
          },
        });
        scheduleTasksSync(TASKS_SYNC_DEBOUNCE_MS);
      });

      const colorsRow = document.createElement('div');
      colorsRow.className = 'task-det-colors';
      for (const preset of TASK_TAG_PRESETS) {
        const cBtn = document.createElement('button');
        cBtn.type = 'button';
        cBtn.className = 'task-tag-opt' + (t.tag?.color === preset.color ? ' sel' : '');
        cBtn.style.setProperty('--tc', preset.color);
        cBtn.addEventListener('click', () => {
          bump();
          const nextTag = t.tag?.color === preset.color ? null : preset;
          t.tag = nextTag;
          renderTasksDrawer();
          const prev = pendingTaskOps.get(t.id);
          if (prev && prev.kind === 'create') {
            prev.payload.tag = nextTag;
          } else {
            const prevPatch = prev?.kind === 'update' ? prev.patch : {};
            pendingTaskOps.set(t.id, {
              kind: 'update',
              listId: st.activeListId || '@default',
              taskId: t.id,
              patch: { ...prevPatch, tag: nextTag },
            });
          }
          scheduleTasksSync(TASKS_SYNC_DEBOUNCE_MS);
        });
        colorsRow.appendChild(cBtn);
      }

      expWrap.append(notesIn);
      subRows.forEach(r => expWrap.appendChild(r));
      expWrap.append(subForm, colorsRow);
      itemsEl.appendChild(expWrap);
    }
  }
}

let remCalOffset = 0;
let selectedRemIso = '';
let addReminderAt = '';

async function renderRemindJalaliCalendar() {
  const grid = $('remCalGrid');
  const monthEl = $('remCalMonth');
  if (!grid || !monthEl) return;
  let data = null;
  try {
    data = await window.widgetApi?.getJalaliMonth(remCalOffset);
  } catch {}
  if (!data) {
    data = { monthTitle: S.monthTitle, cells: S.calendarCells || [], todayIso: '' };
  }
  monthEl.textContent = data.monthTitle || '';
  if (!selectedRemIso) {
    const todayCell = (data.cells || []).find(c => c.cls === 't');
    selectedRemIso = todayCell?.isoDate || data.todayIso || new Date().toISOString().slice(0, 10);
  }
  grid.textContent = '';
  for (const lbl of WEEKDAY_HEADERS) {
    const b = document.createElement('b');
    b.textContent = lbl;
    grid.appendChild(b);
  }
  for (const cell of (data.cells || [])) {
    const sp = document.createElement('span');
    sp.textContent = cell.label;
    if (cell.cls) sp.className = cell.cls;
    if (cell.isoDate && cell.isoDate === selectedRemIso) sp.classList.add('sel');
    if (cell.isoDate) {
      sp.addEventListener('click', e => {
        e.stopPropagation();
        bump();
        selectedRemIso = cell.isoDate;
        for (const el of grid.querySelectorAll('span.sel')) el.classList.remove('sel');
        sp.classList.add('sel');
      });
    }
    grid.appendChild(sp);
  }
  scheduleResize();
}

function closeRemindPopover() {
  const pop = $('tasksJalaliPop');
  if (pop && !pop.hidden) {
    pop.hidden = true;
    remindTargetTask = null;
    scheduleResize();
  }
}

async function openRemindPopover(taskOrAdd) {
  const pop = $('tasksJalaliPop');
  if (!pop) return;
  // Toggle closed if clicking the same clock icon again
  if (!pop.hidden && remindTargetTask === taskOrAdd) {
    closeRemindPopover();
    return;
  }
  remindTargetTask = taskOrAdd;
  remCalOffset = 0;

  let baseDt = new Date(Date.now() + 60 * 60 * 1000);
  if (taskOrAdd && taskOrAdd !== '__add__' && taskOrAdd.reminderAt) {
    const parsed = Date.parse(taskOrAdd.reminderAt);
    if (Number.isFinite(parsed)) baseDt = new Date(parsed);
  } else if (taskOrAdd === '__add__' && addReminderAt) {
    const parsed = Date.parse(addReminderAt);
    if (Number.isFinite(parsed)) baseDt = new Date(parsed);
  }
  selectedRemIso = taskOrAdd && taskOrAdd !== '__add__' && taskOrAdd.due
    ? taskOrAdd.due
    : `${baseDt.getFullYear()}-${String(baseDt.getMonth() + 1).padStart(2, '0')}-${String(baseDt.getDate()).padStart(2, '0')}`;

  const hIn = $('remHourIn');
  const mIn = $('remMinIn');
  if (hIn) hIn.value = String(baseDt.getHours()).padStart(2, '0');
  if (mIn) mIn.value = String(baseDt.getMinutes()).padStart(2, '0');

  pop.hidden = false;
  await renderRemindJalaliCalendar();
}

(function initTasksDrawer() {
  const hitZone = $('tasksBottomHit');
  const pTasks = $('pTasks');
  if (!hitZone || !pTasks) return;

  const toggleDrawer = () => {
    const opened = !pTasks.classList.contains('o');
    if (!opened) resetTasksTransientUi();
    animateTogglePanel(null, pTasks, opened);
    bump();
  };

  hitZone.addEventListener('dblclick', e => {
    e.stopPropagation();
    toggleDrawer();
  });

  // Keep auto-collapse timer alive while interacting inside Tasks drawer
  pTasks.addEventListener('pointerdown', () => bump());
  pTasks.addEventListener('keydown', () => bump());

  // Dedicated MSI PC list: no list switcher UI needed

  // Single colored tag dot button -> opens compact color menu
  const tagBtn = $('tasksTagBtn');
  const tagMenu = $('tasksTagMenu');
  if (tagBtn && tagMenu) {
    const updateTagBtn = () => {
      if (selectedTaskTag) {
        tagBtn.style.setProperty('--tc', selectedTaskTag.color);
        tagBtn.classList.add('has-tag');
        tagBtn.title = `تگ: ${selectedTaskTag.name}`;
      } else {
        tagBtn.style.removeProperty('--tc');
        tagBtn.classList.remove('has-tag');
        tagBtn.title = 'انتخاب تگ رنگی';
      }
    };
    for (const preset of TASK_TAG_PRESETS) {
      const opt = document.createElement('button');
      opt.type = 'button';
      opt.className = 'task-tag-opt';
      opt.style.setProperty('--tc', preset.color);
      opt.addEventListener('click', () => {
        bump();
        if (selectedTaskTag && selectedTaskTag.color === preset.color) {
          selectedTaskTag = null;
          opt.classList.remove('sel');
        } else {
          selectedTaskTag = preset;
          for (const sib of tagMenu.querySelectorAll('.task-tag-opt')) sib.classList.remove('sel');
          opt.classList.add('sel');
        }
        updateTagBtn();
        tagMenu.hidden = true;
        scheduleResize();
      });
      tagMenu.appendChild(opt);
    }
    tagBtn.addEventListener('click', e => {
      e.stopPropagation();
      bump();
      tagMenu.hidden = !tagMenu.hidden;
      scheduleResize();
    });
  }

  // Jalali calendar reminder picker for adding a new task
  const remToggleBtn = $('tasksRemToggleBtn');
  const clearAddReminder = () => {
    addReminderAt = '';
    remToggleBtn?.classList.remove('active');
  };
  if (remToggleBtn) {
    remToggleBtn.addEventListener('click', e => {
      e.stopPropagation();
      bump();
      openRemindPopover('__add__');
    });
  }

  // Click anywhere outside the Jalali picker / tag menu to close them
  document.addEventListener('pointerdown', e => {
    const pop = $('tasksJalaliPop');
    if (pop && !pop.hidden && !e.target.closest('#tasksJalaliPop, #tasksRemToggleBtn, .task-act')) {
      closeRemindPopover();
    }
    if (tagMenu && !tagMenu.hidden && !e.target.closest('#tasksTagMenu, #tasksTagBtn')) {
      tagMenu.hidden = true;
      scheduleResize();
    }
  });

  // A sync may have arrived while a note/subtask field was focused. Refresh the
  // list once the field loses focus, after any pending save has been queued.
  document.addEventListener('focusout', e => {
    const el = e.target;
    if (!el || !el.classList || !el.classList.contains('task-det-in')) return;
    setTimeout(() => {
      if (!tasksRenderPending || tasksHasPendingOps() || isTaskDetailInputFocused()) return;
      tasksRenderPending = false;
      renderTasksDrawer();
    }, 0);
  });

  // Clear-done button removed; completed tasks stay muted at the bottom

  $('tasksAddForm')?.addEventListener('submit', e => {
    e.preventDefault();
    bump();
    const input = $('tasksInput');
    const title = String(input?.value || '').trim();
    if (!title) return;
    if (S.googleTasks?.authExpired) { renderTasksDrawer(); return; }
    const reminderAt = addReminderAt;
    const listId = S.googleTasks?.activeListId || '@default';
    const tmpId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newTask = {
      id: tmpId,
      listId,
      title,
      notes: '',
      tag: selectedTaskTag,
      reminderAt,
      due: reminderAt ? reminderAt.slice(0, 10) : '',
      completed: false,
      status: 'needsAction',
    };
    if (!S.googleTasks) S.googleTasks = { connected: true, lists: [], activeListId: listId, tasks: [] };
    if (!Array.isArray(S.googleTasks.tasks)) S.googleTasks.tasks = [];
    // Insert right under the last active task (before completed tasks) with smooth fade-in
    const firstDoneIdx = S.googleTasks.tasks.findIndex(t => t.completed);
    if (firstDoneIdx === -1) S.googleTasks.tasks.push(newTask);
    else S.googleTasks.tasks.splice(firstDoneIdx, 0, newTask);
    enteringTaskId = tmpId;
    setTimeout(() => { if (enteringTaskId === tmpId) enteringTaskId = ''; }, 320);
    input.value = '';
    clearAddReminder();
    if (tagMenu) tagMenu.hidden = true;
    closeRemindPopover();
    renderTasksDrawer();
    scheduleResize();

    pendingTaskOps.set(tmpId, {
      kind: 'create',
      payload: {
        listId,
        title,
        tag: newTask.tag,
        reminderAt,
        due: newTask.due,
      },
    });
    scheduleTasksSync(TASKS_SYNC_DEBOUNCE_MS);
  });

  $('remCalPrev')?.addEventListener('click', e => {
    e.stopPropagation();
    bump();
    remCalOffset -= 1;
    renderRemindJalaliCalendar();
  });
  $('remCalNext')?.addEventListener('click', e => {
    e.stopPropagation();
    bump();
    remCalOffset += 1;
    renderRemindJalaliCalendar();
  });
  $('tasksRemindSaveBtn')?.addEventListener('click', () => {
    bump();
    if (!selectedRemIso) return;
    const [y, m, d] = selectedRemIso.split('-').map(Number);
    const hh = Math.max(0, Math.min(23, Number($('remHourIn')?.value) || 0));
    const mm = Math.max(0, Math.min(59, Number($('remMinIn')?.value) || 0));
    const dt = new Date(y, m - 1, d, hh, mm, 0, 0);
    if (Number.isNaN(dt.getTime())) return;
    const isoStr = dt.toISOString();
    const target = remindTargetTask;
    closeRemindPopover();

    if (target === '__add__') {
      addReminderAt = isoStr;
      remToggleBtn?.classList.add('active');
    } else if (target) {
      target.reminderAt = isoStr;
      target.due = selectedRemIso;
      renderTasksDrawer();
      scheduleResize();
      const pendingCreate = pendingTaskOps.get(target.id);
      if (pendingCreate && pendingCreate.kind === 'create') {
        // Still local: let the pending create carry the reminder so the task
        // and its calendar event are created together.
        pendingCreate.payload.reminderAt = isoStr;
        pendingCreate.payload.due = selectedRemIso;
      } else {
        pendingTaskOps.set(`rem-${target.id}`, {
          kind: 'remind',
          payload: {
            listId: S.googleTasks?.activeListId || '@default',
            taskId: String(target.id).startsWith('tmp-') ? '' : target.id,
            title: target.title,
            notes: target.notes,
            tag: target.tag,
            startIso: isoStr,
          },
        });
      }
      scheduleTasksSync(TASKS_SYNC_DEBOUNCE_MS);
    }
  });
})();

render();
