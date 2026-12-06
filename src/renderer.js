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
};
const AZC = { sobh: '#9fb8ff', zuhr: '#fff1c2', maghrib: '#ff8a4c', workend: '#6fe3a0', flight: '#f6f9ff' };
const AZL = { sobh: 'صبح', zuhr: 'ظهر', maghrib: 'مغرب', workend: 'پایان ساعت کاری', flight: 'پرواز' };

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
  flightArmed: false,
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
  glassOpacity: 28,
  glassBorderAlpha: 22,
  glassSheen: true,
  adaptiveContrast: true,
  showDoneTodos: false,
  maxTodosShown: 4,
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
  sectionOrder: ['header', 'weather', 'azan', 'todos', 'gmail'],
  sectionsEnabled: { header: true, weather: true, azan: true, todos: false, gmail: false },
  tempUnit: 'C',
  idleMs: 45000,
  workStart: 420,
  workEnd: 1020,
  showWorkCounter: true,
  weekendMode: 'thufri',
  googleEvents: [],
  googleUnreadCount: null,
  googleLatestSubject: '',
  todos: [],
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
    // Collapse every open panel first and resize once: animating them one by one fought over the
    // card height (and each new animation cancelled the previous one).
    let collapsed = false;
    for (const [b, p] of [['b1', 'p1'], ['b2', 'p2']]) {
      const panelEl = $(p);
      if (panelEl.classList.contains('o')) {
        cancelPanelAnim(panelEl);
        panelEl.classList.remove('o');
        panelEl.style.height = '';
        panelEl.style.overflow = '';
        collapsed = true;
      }
      $(b).setAttribute('aria-expanded', 'false');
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
  else root.style.setProperty('--glass-alpha', opNorm.toFixed(2));
  root.style.setProperty('--font-family', fontStack);
  root.style.setProperty('--fs', fs.toFixed(2));

  // The settings panel glows with the Windows accent over the acrylic; the widget uses the same
  // accent so both read as one material.
  if (S.windowsAccent?.accentRgb) root.style.setProperty('--accent-rgb', S.windowsAccent.accentRgb);
  if (S.windowsAccent?.softHex) root.style.setProperty('--accent-soft', S.windowsAccent.softHex);

  const sa = S.shadowMode === 'strong' ? 0.36 : S.shadowMode === 'none' ? 0 : 0.20;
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
  wEl.classList.toggle('no-sheen', S.glassSheen === false);
  wEl.classList.toggle('layout-wide', S.layoutMode === 'wide');
  wEl.classList.toggle('layout-strip', S.layoutMode === 'strip');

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

function applySectionLayout(hasTodos, hasGmail) {
  const order = Array.isArray(S.sectionOrder) && S.sectionOrder.length
    ? S.sectionOrder
    : ['header', 'weather', 'azan', 'todos', 'gmail'];
  const root = $('sectionsRoot');
  const en = S.sectionsEnabled || {};
  const vis = {
    header: en.header !== false,
    weather: en.weather !== false,
    azan: en.azan !== false,
    todos: en.todos === true && (hasTodos || S.showDoneTodos),
    gmail: en.gmail === true && hasGmail,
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
  if (S.sectionsEnabled?.azan !== false && Array.isArray(S.azTimes) && S.azTimes.length) {
    const az = L.azanState(m, S.azTimes);
    // Developer mode: the settings page can play the same Azan look on demand for 5 minutes.
    // The tested prayer's key comes from main, so label/colour/icon are not the next real one.
    const previewOn = Boolean(S.azanPreview);
    // A real active Azan always wins over a developer preview or the green work-end glow.
    const previewKey = previewOn && !az.active && S.azanPreviewKey && AZC[S.azanPreviewKey] ? S.azanPreviewKey : '';
    const workEndOn = Boolean(S.workEndPulse) && !az.active;
    // The milk-white flight alarm wins over a leftover preview; main clears the others on every
    // trigger, this is the last line of defence.
    const flightOn = Boolean(S.flightPulse) && !az.active;
    const overrideKey = flightOn ? 'flight' : workEndOn ? 'workend' : previewKey;
    const azOn = az.active || previewOn || workEndOn || flightOn;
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
    const azColor = (S.azanColors && S.azanColors[azKey]) || AZC[azKey] || '#fff1c2';
    document.documentElement.style.setProperty('--az', azColor);
    $('az').classList.toggle('on', azOn);
    $('az').classList.toggle('near', isNear);
    $('azl').classList.toggle('on', azOn);
    $('ai').innerHTML = `<svg viewBox="0 0 24 24">${AI[azKey] || AI.zuhr}</svg>`;
    $('azt').textContent = (!azOn && S.showAzanClock) ? hm(targetMin % 1440) : '';
    if (azOn) {
      if (azKey === 'flight') {
        // Same row, same look as "اذان …", just the flight line.
        $('az1').textContent = 'هواپیما آماده‌ی پرواز است!';
        $('az2').textContent = 'اعلام آماده‌ی پرواز';
      } else {
        const isWorkEnd = azKey === 'workend';
        $('az1').textContent = isWorkEnd ? azLabel : `اذان ${azLabel}`;
        $('az2').textContent = isWorkEnd ? `ساعت ${hm((S.workEnd ?? 1020) % 1440)}` : 'وقت نماز';
      }
    } else {
      $('az1').textContent = L.fmtRemain(rem);
      $('az2').textContent = `تا اذان ${azLabel}`;
    }
    // Only when the developer key is set: the double-click shortcut is otherwise off entirely.
    $('az').title = !azOn && S.flightArmed ? 'دو بار کلیک: اعلان پرواز' : '';
  } else {
    $('azl').classList.remove('on');
  }

  // Calendar (incremental DOM with safe textContent)
  if (changed('calendar', [S.monthTitle, S.monthGregorianSpan, S.calendarYearMissingNotice, S.calendarCells, S.nextHolidayTitle, S.nextHolidayDays, S.googleEvents])) {
    $('cm').textContent = S.monthTitle;
    $('cg').textContent = S.monthGregorianSpan;
    const missEl = $('calMissing');
    missEl.textContent = S.calendarYearMissingNotice || '';
    missEl.classList.toggle('show', Boolean(S.calendarYearMissingNotice));

    const gEl = $('g');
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
      gEl.appendChild(sp);
    }

    $('nht').textContent = S.nextHolidayTitle || '—';
    $('nh').textContent = S.nextHolidayDays ? `· ${fa(S.nextHolidayDays)} روز دیگر` : '';

    const ge = S.googleEvents || [];
    const geEl = $('gevents');
    geEl.textContent = '';
    if (ge.length) {
      const head = document.createElement('b');
      head.textContent = 'تقویم گوگل امروز:';
      geEl.appendChild(head);
      for (const ev of ge.slice(0, 3)) {
        geEl.appendChild(document.createElement('br'));
        const rowSp = document.createElement('span');
        rowSp.textContent = `${ev.time ? fa(ev.time) + ' · ' : ''}${ev.title}`;
        geEl.appendChild(rowSp);
      }
      geEl.classList.add('show');
    } else {
      geEl.classList.remove('show');
    }
  }

  // To-Do list (safe textContent + send only item.id on toggle)
  const rawTodos = Array.isArray(S.todos) ? S.todos : [];
  const visibleTodos = (S.showDoneTodos ? rawTodos : rawTodos.filter(t => !t.done)).slice(0, S.maxTodosShown || 4);
  if (changed('todos', [visibleTodos, rawTodos.length])) {
    const openCount = rawTodos.filter(t => !t.done).length;
    $('todoCount').textContent = rawTodos.length ? `${fa(openCount)} مانده` : '';
    const todoWrap = $('todoList');
    todoWrap.textContent = '';
    for (const item of visibleTodos) {
      const row = document.createElement('div');
      row.className = 'todo-item' + (item.done ? ' done' : '');
      row.title = item.source === 'ms-todo' ? 'Microsoft To Do' : item.source === 'onedrive-cloud' ? 'OneDrive Cloud' : 'OneDrive Local';
      const box = document.createElement('span');
      box.className = 'todo-box';
      box.textContent = item.done ? '✓' : '';
      const txt = document.createElement('span');
      txt.className = 'todo-title';
      txt.textContent = item.title;
      row.append(box, txt);
      row.onclick = () => window.widgetApi?.toggleTodo(item.id);
      todoWrap.appendChild(row);
    }
  }

  // Gmail (safe DOM nodes + textContent)
  const hasGmail = typeof S.googleUnreadCount === 'number';
  if (changed('gmail', [hasGmail, S.googleUnreadCount, S.googleLatestSubject])) {
    const gt = $('gmailText');
    gt.textContent = '';
    if (hasGmail) {
      gt.append(document.createTextNode('ایمیل خوانده‌نشده: '));
      const b = document.createElement('b');
      b.textContent = fa(S.googleUnreadCount);
      gt.appendChild(b);
      $('gmailSub').textContent = S.googleLatestSubject ? String(S.googleLatestSubject).slice(0, 28) : 'Gmail';
    } else {
      $('gmailSub').textContent = '';
    }
  }

  applySectionLayout(visibleTodos.length > 0, hasGmail);
}

if (window.widgetApi) {
  window.widgetApi.onState(payload => {
    Object.assign(S, payload);
    render();
    scheduleResize();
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

  // Flight alarm: double-click the Azan countdown icon/row. The developer key (Developer settings)
  // decides whether this does anything at all; main also refuses unarmed requests.
  $('az').addEventListener('dblclick', e => {
    e.stopPropagation();
    if (!S.flightArmed) return;
    window.widgetApi?.flight();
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
    if (e.button !== 0 || e.target.closest('#gearBtn, .cal-btn, .todo-item')) return;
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

render();
