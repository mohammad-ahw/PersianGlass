'use strict';

const $ = id => document.getElementById(id);
const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
const minToTime = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const timeToMin = s => { const [h, m] = (s || '07:00').split(':').map(Number); return (h || 0) * 60 + (m || 0); };

const SECTION_LABELS = {
  header: 'هدر و تقویم شمسی',
  weather: 'آب‌وهوا و پیش‌بینی',
  azan: 'اوقات شرعی و اذان',
};

let curSettings = {};
let presetCities = [];

const schemaApi = window.WidgetSettingsSchema || null;
const appearanceApi = window.WidgetAppearance || null;
let reqSeq = 0;
let ackedSeq = 0;

function schemaSpecFor(id) {
  if (!schemaApi) return null;
  const key = schemaApi.controls()[id];
  return key ? schemaApi.SCHEMA[key] : null;
}

/** Non-persistent preview used while dragging: nothing is written to disk. */
async function previewPatch(patch) {
  const seq = ++reqSeq;
  try { await window.settingsApi.preview({ ...patch, __seq: seq }); } catch {}
}

/** Persists a patch; a response older than the last acknowledged sequence is discarded. */
async function savePatch(patch) {
  const seq = ++reqSeq;
  let res = null;
  try {
    res = await window.settingsApi.update({ ...patch, __seq: seq });
  } catch (err) {
    $('googleSyncMsg').textContent = 'خطا در ذخیره تنظیمات: ' + ((err && err.message) || err);
    return curSettings;
  }
  const resSeq = Number(res && res.seq) || 0;
  if (resSeq && resSeq < ackedSeq) return curSettings; // stale
  if (resSeq) ackedSeq = resSeq;
  return res && typeof res === 'object' ? res : curSettings;
}

$('nav').onclick = e => {
  const btn = e.target.closest('button[data-tab]');
  if (!btn) return;
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('active', b === btn));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.id === 'tab-' + btn.dataset.tab));
  if (btn.dataset.tab === 'dev') refreshDevPanel();
  if (btn.dataset.tab === 'notifications') loadNotifications();
};
$('closeBtn').onclick = () => window.settingsApi.close();

function paintSlider(el) {
  const min = Number(el.min) || 0;
  const max = Number(el.max) || 100;
  const val = Number(el.value) || 0;
  const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
  el.style.setProperty('--pct', `${pct.toFixed(1)}%`);
}

function bindSlider(id, suf = '') {
  const el = $(id);
  const spec = schemaSpecFor(id);
  if (spec && spec.type === 'num') {
    if (typeof spec.min === 'number') el.min = String(spec.min);
    if (typeof spec.max === 'number') el.max = String(spec.max);
  }
  let raf = 0;
  let commitTimer = 0;
  let pending = null;
  el.oninput = e => {
    const v = +e.target.value;
    paintSlider(el);
    $(id + 'Val').textContent = fa(v) + suf;
    curSettings = { ...curSettings, [id]: v };
    pending = v;
    if (raf) return;
    // One preview per animation frame while the thumb moves: smooth, and never touches disk.
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (pending !== null) previewPatch({ [id]: pending });
      syncAppearanceControls();
    });
  };
  el.onchange = e => {
    const v = +e.target.value;
    pending = null;
    clearTimeout(commitTimer);
    // 150ms debounce: the widget state is written once when the slider is released.
    commitTimer = setTimeout(async () => {
      curSettings = await savePatch({ [id]: v });
      syncPresetHighlight();
    }, 150);
  };
}

function setSegValue(key, val) {
  const seg = document.querySelector(`.seg[data-seg="${key}"]`);
  if (!seg) return;
  seg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.val === String(val)));
}

function applyWindowAccent(accent) {
  if (!accent) return;
  const r = document.documentElement;
  if (accent.softHex) r.style.setProperty('--accent', accent.softHex);
  if (accent.softRgb) r.style.setProperty('--accent-rgb', accent.softRgb);
  if (accent.hex) r.style.setProperty('--accent-raw', accent.hex);
  // Toggle switches follow the real Windows accent, so they look the same as the ones in Windows
  // settings even when the card tone is mixed from the wallpaper.
  if (accent.winHex) r.style.setProperty('--accent-win', accent.winHex);
  if (accent.winRgb) r.style.setProperty('--accent-win-rgb', accent.winRgb);
}

const SIZE_PRESETS = {
  compact: {
    layoutMode: 'standard', widgetWidth: 232, paddingPx: 10, fontScale: 92, tempBoxStyle: 'subtle',
    showTempBox: true, showDividers: true, showGregorianDate: false, showHourlyForecast: false, showAzanClock: false,
  },
  standard: {
    layoutMode: 'standard', widgetWidth: 288, paddingPx: 15, fontScale: 100, tempBoxStyle: 'glass',
    showTempBox: true, showDividers: true, showGregorianDate: true, showAqi: true, showHourlyForecast: true,
    showDailyForecast: true, showAzanClock: true, showWorkCounter: true,
  },
  wide: {
    layoutMode: 'wide', widgetWidth: 440, paddingPx: 15, fontScale: 100, tempBoxStyle: 'glass',
    showTempBox: true, showDividers: true, showGregorianDate: true, showAqi: true, showHourlyForecast: true,
    showDailyForecast: true, showAzanClock: true, showWorkCounter: true,
  },
  strip: {
    layoutMode: 'strip', widgetWidth: 390, paddingPx: 10, fontScale: 94, tempBoxStyle: 'subtle',
    showTempBox: true, showDividers: false, showGregorianDate: false, showAqi: false, showAzanClock: false,
    showHourlyForecast: false, showDailyForecast: false,
  },
};

function syncPresetHighlight() {
  const w = Number(curSettings.widgetWidth) || 288;
  const lm = curSettings.layoutMode || 'standard';
  const p = Number(curSettings.paddingPx ?? 15);
  let active = '';
  if (lm === 'strip') active = 'strip';
  else if (lm === 'wide') active = 'wide';
  else if (w <= 240 && p <= 12) active = 'compact';
  else if (w >= 272 && w <= 306) active = 'standard';
  document.querySelectorAll('#presetGrid .preset-card').forEach(b => {
    b.classList.toggle('active', b.dataset.preset === active);
  });
}

$('presetGrid').onclick = async e => {
  const card = e.target.closest('.preset-card[data-preset]');
  if (!card) return;
  const preset = SIZE_PRESETS[card.dataset.preset];
  if (!preset) return;
  await savePatch({ ...preset });
  await loadAll();
};

function syncAppearanceControls() {
  const fMode = curSettings.fontMode || 'vazirmatn';
  $('rowCustomFont').classList.toggle('is-hidden', fMode !== 'custom');
  // The glass look is fixed now (frost + opacity), so nothing hides the opacity slider.
  $('rowGlassOpacity').classList.remove('is-hidden');
  if ($('contrastApplied')) {
    const info = appearanceApi
      ? appearanceApi.computeAppearance(curSettings).info
      : { highScrim: false, scrimAlpha: 0 };
    $('contrastApplied').textContent = info.highScrim
      ? fa(Math.round(info.scrimAlpha * 100)) + '٪'
      : 'بدون اعمال';
  }
}

document.querySelectorAll('.seg').forEach(seg => {
  const key = seg.dataset.seg;
  seg.onclick = async e => {
    const btn = e.target.closest('button[data-val]');
    if (!btn) return;
    const val = btn.dataset.val;
    setSegValue(key, val);
    const patch = { [key]: val };
    if (key === 'fxMode') patch.enableAnimations = (val === 'full' || val === 'subtle');
    if (key === 'tempBoxStyle') patch.showTempBox = (val !== 'none');
    if (key === 'fontMode' && val === 'custom' && !$('customFontName').value) {
      await populateSystemFonts();
      if ($('customFontName').value) patch.customFontName = $('customFontName').value;
    }
    curSettings = { ...curSettings, ...patch };
    syncAppearanceControls();
    curSettings = await savePatch(patch);
    syncPresetHighlight();
  };
});

let fontsLoaded = false;
async function populateSystemFonts() {
  const sel = $('customFontName');
  if (fontsLoaded && sel.options.length > 1) return;
  try {
    const fonts = await window.settingsApi.getSystemFonts();
    sel.textContent = '';
    for (const name of (fonts.length ? fonts : ['Segoe UI Variable Text', 'Segoe UI', 'Tahoma'])) {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      sel.appendChild(opt);
    }
    fontsLoaded = true;
    if (curSettings.customFontName && [...sel.options].some(o => o.value === curSettings.customFontName)) {
      sel.value = curSettings.customFontName;
    }
  } catch {}
}

function drawSectionOrder() {
  const list = $('sectionOrderList');
  const order = curSettings.sectionOrder || ['header', 'weather', 'azan'];
  const enabled = curSettings.sectionsEnabled || {};
  list.textContent = '';
  order.forEach((key, idx) => {
    const row = document.createElement('div');
    row.className = 'order-item';

    const lbl = document.createElement('span');
    lbl.textContent = SECTION_LABELS[key] || key;

    const btns = document.createElement('div');
    btns.className = 'order-btns';

    const up = document.createElement('button');
    up.className = 'mini-btn';
    up.textContent = '▲';
    up.disabled = idx === 0;
    up.onclick = async () => {
      const next = [...order];
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      curSettings = await savePatch({ sectionOrder: next });
      drawSectionOrder();
    };

    const dn = document.createElement('button');
    dn.className = 'mini-btn';
    dn.textContent = '▼';
    dn.disabled = idx === order.length - 1;
    dn.onclick = async () => {
      const next = [...order];
      [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
      curSettings = await savePatch({ sectionOrder: next });
      drawSectionOrder();
    };

    const sw = document.createElement('label');
    sw.className = 'switch';
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.checked = enabled[key] !== false;
    chk.onchange = async e => {
      curSettings = await savePatch({ sectionsEnabled: { [key]: e.target.checked } });
      syncAzanAvailability();
    };
    const sl = document.createElement('span');
    sl.className = 'slider';
    sw.append(chk, sl);

    btns.append(up, dn, sw);
    row.append(lbl, btns);
    list.appendChild(row);
  });
}

function populatePresetCities(list) {
  presetCities = list || [];
  const sel = $('presetCitySelect');
  sel.textContent = '';
  const def = document.createElement('option');
  def.value = '';
  def.textContent = 'انتخاب سریع شهر...';
  sel.appendChild(def);
  for (const c of presetCities) {
    const opt = document.createElement('option');
    opt.value = c.name;
    opt.textContent = c.name;
    sel.appendChild(opt);
  }
  if (presetCities.some(c => c.name === curSettings.cityName)) {
    sel.value = curSettings.cityName;
  }
}

function populateDisplays(displays) {
  const sel = $('displayIdSelect');
  if (!sel) return;
  sel.textContent = '';
  const auto = document.createElement('option');
  auto.value = '';
  auto.textContent = 'نمایشگر اصلی (خودکار)';
  sel.appendChild(auto);
  for (const d of (displays || [])) {
    const opt = document.createElement('option');
    opt.value = String(d.id);
    opt.textContent = d.label + (d.primary ? ' ★' : '');
    sel.appendChild(opt);
  }
  sel.value = curSettings.displayId ? String(curSettings.displayId) : '';
}

$('presetCitySelect').onchange = async e => {
  const c = presetCities.find(x => x.name === e.target.value);
  if (!c) return;
  curSettings = await savePatch({ cityName: c.name, latitude: c.latitude, longitude: c.longitude });
  $('curCityLabel').textContent = curSettings.cityName;
  $('citySearchResults').classList.remove('show');
};

$('displayIdSelect').onchange = async e => {
  const v = e.target.value;
  curSettings = await savePatch({ displayId: v ? Number(v) : null });
};

async function loadAll() {
  curSettings = await window.settingsApi.getAll();
  if (!curSettings) return;
  applyWindowAccent(curSettings.windowsAccent);

  const sliders = [
    ['glassFrost', '٪'],
    ['glassOpacity', '٪'],
    ['glassBorderAlpha', '٪'], ['fontScale', '٪'], ['widgetWidth', 'px'], ['paddingPx', 'px'], ['cornerRadius', 'px'],
  ];
  for (const [id, suf] of sliders) {
    $(id).value = curSettings[id] ?? 0;
    $(id + 'Val').textContent = fa($(id).value) + suf;
    paintSlider($(id));
    bindSlider(id, suf);
  }

  setSegValue('tempBoxStyle', curSettings.tempBoxStyle || (curSettings.showTempBox ? 'glass' : 'none'));
  setSegValue('fontMode', curSettings.fontMode || 'vazirmatn');
  setSegValue('shadowMode', curSettings.shadowMode || 'soft');
  setSegValue('fxMode', curSettings.fxMode || (curSettings.enableAnimations ? 'full' : 'tint'));
  setSegValue('tempUnit', curSettings.tempUnit || 'C');
  setSegValue('zOrderMode', curSettings.zOrderMode === 'topmost' ? 'topmost' : 'desktop');

  $('glassSheen').checked = curSettings.glassSheen !== false;
  syncAppearanceControls();
  syncPresetHighlight();
  populateSystemFonts();
  populateDisplays(curSettings.displays);

  ['glassSheen', 'adaptiveContrast', 'showAqi', 'showGregorianDate', 'showHourlyForecast', 'showDailyForecast', 'showAzanClock',
   'showDividers', 'showGearIcon', 'showWorkCounter', 'notifyAzanEnabled', 'notifyBeforeAzan',
   'azanScreenPulse', 'lockPosition', 'startWithWindows', 'autoUpdate'].forEach(id => {
    if ($(id)) $(id).checked = Boolean(curSettings[id]);
  });
  // Automatic start is on unless the user explicitly turned it off.
  $('workAutoStart').checked = curSettings.workAutoStart !== false;
  syncWorkStartInput();
  refreshWorkSessionInfo();

  $('curCityLabel').textContent = curSettings.cityName;
  $('refreshMinutes').value = String(curSettings.refreshMinutes || 5);
  $('azanMethod').value = curSettings.azanMethod || 'tehran';
  const offs = curSettings.azanOffsets || {};
  $('offSobh').value = offs.sobh ?? curSettings.offsetSobh ?? 0;
  $('offZuhr').value = offs.zuhr ?? curSettings.offsetZuhr ?? 0;
  $('offMaghrib').value = offs.maghrib ?? curSettings.offsetMaghrib ?? 0;
  const azc = curSettings.azanColors || {};
  $('azanColorSobh').value = azc.sobh || '#9fb8ff';
  $('azanColorZuhr').value = azc.zuhr || '#fff1c2';
  $('azanColorMaghrib').value = azc.maghrib || '#ff8a4c';
  const azp = curSettings.azanPrayers || {};
  $('playSobh').checked = azp.sobh !== false;
  $('playZuhr').checked = azp.zuhr !== false;
  $('playMaghrib').checked = azp.maghrib !== false;
  $('workStartTime').value = minToTime(curSettings.workStart);
  $('weekendMode').value = curSettings.weekendMode || 'thufri';
  $('idleMs').value = String(curSettings.idleMs ?? 45000);

  $('googleClientId').value = curSettings.googleClientId || '';
  // Secrets are write-only: the main process only reports whether one is stored.
  applySecretFlags(curSettings.secretFlags);
  const gOk = Boolean(curSettings.googleOAuthEmail) && !curSettings.googleAuthExpired;
  $('oauthStatus').textContent = curSettings.googleAuthExpired
    ? 'اتصال منقضی شده؛ دوباره وصل کنید'
    : (gOk ? curSettings.googleOAuthEmail : 'متصل نیست');
  $('oauthStatus').classList.toggle('ok', gOk);


  if (curSettings.safeStorageAvailable === false) {
    $('googleSyncMsg').textContent = 'هشدار: رمزنگاری سیستم (safeStorage) فعال نیست و رمزها ذخیره نمی‌شوند.';
  }

  drawSectionOrder();
  syncAzanAvailability();
  populatePresetCities(await window.settingsApi.getPresets());
}

['customFontName', 'azanMethod', 'weekendMode'].forEach(id => {
  $(id).onchange = e => savePatch({ [id]: e.target.value });
});
['refreshMinutes', 'idleMs'].forEach(id => {
  $(id).onchange = e => savePatch({ [id]: +e.target.value });
});

$('refreshWeatherBtn')?.addEventListener('click', async () => {
  const btn = $('refreshWeatherBtn');
  const before = btn.textContent;
  btn.disabled = true;
  btn.textContent = '...';
  try { await window.settingsApi.refreshWeatherNow(); } catch {}
  btn.textContent = before;
  btn.disabled = false;
});
['glassSheen', 'adaptiveContrast', 'showAqi', 'showGregorianDate', 'showHourlyForecast', 'showDailyForecast',
 'showAzanClock', 'showDividers', 'showGearIcon', 'showWorkCounter', 'notifyAzanEnabled',
 'notifyBeforeAzan', 'azanScreenPulse',
 'lockPosition', 'startWithWindows', 'autoUpdate'].forEach(id => {
  $(id).onchange = async e => {
    curSettings = await savePatch({ [id]: e.target.checked });
    if (id === 'glassSheen' || id === 'adaptiveContrast') syncAppearanceControls();
    if (['notifyAzanEnabled', 'notifyBeforeAzan', 'azanScreenPulse'].includes(id)) renderSystemNotifs();
  };
});

$('workStartTime').onchange = async e => {
  curSettings = await savePatch({ workStart: timeToMin(e.target.value) });
  refreshWorkSessionInfo();
};
function syncWorkStartInput() {
  const el = $('workStartTime');
  if (!el) return;
  el.disabled = curSettings.workAutoStart !== false;
  el.title = el.disabled ? 'شروع خودکار: زمان لود شدن ویجت منهای ۳ دقیقه' : 'ساعت شروع دستی';
}
// Shows the start the main process actually detected, plus the fixed 9-hour end.
async function refreshWorkSessionInfo() {
  const el = $('workSessionInfo');
  if (!el || !window.settingsApi?.getWorkSession) return;
  try {
    const r = await window.settingsApi.getWorkSession();
    if (!r?.ok) { el.textContent = ''; return; }
    const src = r.auto ? 'خودکار · لود ویجت − ۳ دقیقه' : 'دستی';
    el.textContent = `شروع امروز (${src}): ${fa(minToTime(r.start))} — پایان: ${fa(minToTime(r.end))}`;
  } catch { el.textContent = ''; }
}
$('workAutoStart').onchange = async e => {
  curSettings = await savePatch({ workAutoStart: e.target.checked });
  syncWorkStartInput();
  refreshWorkSessionInfo();
};
['playSobh', 'playZuhr', 'playMaghrib'].forEach((id, idx) => {
  const key = ['sobh', 'zuhr', 'maghrib'][idx];
  $(id).onchange = async e => {
    curSettings = await savePatch({ azanPrayers: { [key]: e.target.checked } });
  };
});
['offSobh', 'offZuhr', 'offMaghrib'].forEach((id, idx) => {
  const key = ['sobh', 'zuhr', 'maghrib'][idx];
  $(id).onchange = e => savePatch({
    azanOffsets: { [key]: Math.max(-15, Math.min(15, parseInt(e.target.value, 10) || 0)) },
  });
});

const AZAN_KEYS = [['sobh', 'صبح', 'azanColorSobh', 'testPulseSobh'], ['zuhr', 'ظهر', 'azanColorZuhr', 'testPulseZuhr'], ['maghrib', 'مغرب', 'azanColorMaghrib', 'testPulseMaghrib']];
AZAN_KEYS.forEach(([key, label, colorId, testId]) => {
  const colorEl = $(colorId);
  colorEl.onchange = async e => { curSettings = await savePatch({ azanColors: { [key]: e.target.value } }); };
  $(testId).onclick = async () => {
    $('testPulseStatus').textContent = `در حال پخش سکانس ${label} با رنگ ${colorEl.value}...`;
    try {
      const res = await window.settingsApi.testAzanSequence(key);
      $('testPulseStatus').textContent = res && res.ok
        ? `پالس ${label} پخش شد — رنگ ${res.color || colorEl.value}؛ ویجت ${fa(((res.widgetMs || 0) / 1000).toFixed(1))} ثانیه روی پنجره‌ها + ${fa(((res.pulseMs || 0) / 1000).toFixed(1))} ثانیه پالس.`
        : 'پخش نشد (ویجت در دسترس نیست).';
    } catch (err) {
      $('testPulseStatus').textContent = 'خطا: ' + ((err && err.message) || err);
    }
    setTimeout(refreshDevPanel, 9000);
  };
});

async function doCitySearch() {
  const q = $('cityQuery').value.trim();
  const pop = $('citySearchResults');
  if (q.length < 2) { pop.classList.remove('show'); return; }
  pop.textContent = '';
  const st = document.createElement('span');
  st.className = 'status';
  st.textContent = 'در حال جستجو...';
  pop.appendChild(st);
  pop.classList.add('show');
  const res = await window.settingsApi.searchCities(q);
  pop.textContent = '';
  if (!res.length) {
    const empty = document.createElement('span');
    empty.className = 'status';
    empty.textContent = 'نتیجه‌ای یافت نشد.';
    pop.appendChild(empty);
    return;
  }
  for (const c of res) {
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = c.name + (c.subTitle ? ` (${c.subTitle})` : '');
    b.onclick = async () => {
      curSettings = await savePatch({ cityName: c.name, latitude: c.latitude, longitude: c.longitude });
      $('curCityLabel').textContent = curSettings.cityName;
      pop.classList.remove('show');
    };
    pop.appendChild(b);
  }
}
$('citySearchBtn').onclick = doCitySearch;
$('cityQuery').onkeydown = e => { if (e.key === 'Enter') doCitySearch(); };
$('cityIpBtn').onclick = async () => {
  const c = await window.settingsApi.detectIp();
  if (c) {
    curSettings = await savePatch({ cityName: c.name, latitude: c.latitude, longitude: c.longitude });
    $('curCityLabel').textContent = curSettings.cityName;
  }
};

// Google Sync
$('googleCloudBtn').onclick = () => window.settingsApi.openExternalUrl('https://console.cloud.google.com/apis/credentials');
$('oauthConnectBtn').onclick = async () => {
  const cid = $('googleClientId').value.trim();
  const csec = $('googleClientSecret').value.trim();
  if (!cid) {
    $('googleDrawer').open = true;
    $('googleClientId').focus();
    $('googleSyncMsg').textContent = 'ابتدا Client ID رایگان خود را از Google Cloud بسازید یا از لینک ICS پایین استفاده کنید.';
    return;
  }
  $('googleSyncMsg').textContent = 'در حال باز کردن مرورگر...';
  try {
    const res = await window.settingsApi.startGoogleOAuth(cid, csec);
    $('oauthStatus').textContent = res.email || 'متصل شد';
    $('oauthStatus').classList.add('ok');
    $('googleSyncMsg').textContent = 'متصل شد.';
  } catch (err) { $('googleSyncMsg').textContent = 'خطا: ' + (err.message || err); }
};
$('oauthDisconnectBtn').onclick = async () => {
  await window.settingsApi.disconnectGoogleOAuth();
  $('oauthStatus').textContent = 'متصل نیست';
  $('oauthStatus').classList.remove('ok');
};
/** Shows "ذخیره شده ••••" for stored credentials; the value itself never reaches this page. */
function applySecretFlags(flags) {
  const f = flags || {};
  const pairs = [
    ['googleClientSecret', f.googleClientSecret, 'Google Client Secret (در ساخت Desktop App گوگل نمایش داده می‌شود)...'],
    ['googleIcsUrl', f.googleIcsUrl, 'روش فوری تقویم بدون API: لینک محرمانه (.ics)...'],
  ];
  for (const [id, stored, emptyHint] of pairs) {
    const el = $(id);
    if (!el) continue;
    el.value = '';
    el.dataset.stored = stored ? 'true' : 'false';
    el.placeholder = stored ? 'ذخیره شده ••••' : emptyHint;
    el.title = stored ? 'مقدار ذخیره شده است؛ برای جایگزینی دکمه تغییر را بزنید' : '';
  }
}

document.querySelectorAll('.secret-edit').forEach(btn => {
  btn.onclick = () => {
    const el = $(btn.dataset.target);
    if (!el) return;
    el.value = '';
    el.dataset.stored = 'false';
    el.placeholder = 'مقدار جدید را وارد کنید...';
    el.focus();
  };
});

$('saveGoogleBtn').onclick = async () => {
  const patch = {
    googleClientId: $('googleClientId').value.trim(),
  };
  // Blank secret fields mean "keep the stored value"; only typed values are sent.
  const secret = $('googleClientSecret').value.trim();
  const ics = $('googleIcsUrl').value.trim();
  if (secret) patch.googleClientSecret = secret;
  if (ics) patch.googleIcsUrl = ics;
  curSettings = await savePatch(patch);
  applySecretFlags(curSettings.secretFlags);
  const res = await window.settingsApi.testGoogleSync();
  $('googleSyncMsg').textContent = res?.summary || 'ذخیره شد';
};
$('testGoogleBtn').onclick = async () => {
  const res = await window.settingsApi.testGoogleSync();
  $('googleSyncMsg').textContent = res?.summary || 'بروزرسانی شد';
};

// System
$('exportBtn').onclick = async () => {
  const r = await window.settingsApi.exportSettings();
  if ($('updateStatusMsg') && r && !r.ok && r.error) $('updateStatusMsg').textContent = 'پشتیبان ذخیره نشد: ' + r.error;
};
$('importBtn').onclick = async () => {
  try {
    const r = await window.settingsApi.importSettings();
    if (r?.ok) {
      await loadAll();
      if ($('updateStatusMsg')) $('updateStatusMsg').textContent = 'تنظیمات با موفقیت بازیابی شد.';
    } else if ($('updateStatusMsg') && r?.error) {
      $('updateStatusMsg').textContent = 'بازیابی انجام نشد: ' + r.error;
    }
  } catch (err) {
    if ($('updateStatusMsg')) $('updateStatusMsg').textContent = 'بازیابی انجام نشد: ' + ((err && err.message) || err);
  }
};
$('resetPosBtn').onclick = () => window.settingsApi.resetPosition();
$('openDirBtn').onclick = () => window.settingsApi.openDataDir();
$('resetAllBtn').onclick = async () => { await window.settingsApi.resetDefaults(); await loadAll(); };

window.settingsApi.onAccentChanged?.(accent => applyWindowAccent(accent));

// ---- Developer mode ----
const WEATHER_PREVIEW_LABELS = {
  clear: 'آفتابی', partly: 'نیمه‌ابری', rain: 'بارانی', storm: 'رعدوبرق',
  snow: 'برفی', fog: 'مه‌آلود', dust: 'گردوغبار', heat: 'گرمای شدید', cold: 'سرمای شدید',
};

function fmtClock(ms) {
  if (!ms) return '—';
  try { return new Date(ms).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }); } catch { return '—'; }
}

async function refreshDevPanel() {
  if (!$('weatherConnStatus') || !$('devAzanLog')) return;
  try {
    const st = await window.settingsApi.getWeatherStatus();
    if (st) {
      const parts = [
        `شهر: ${st.cityName}`,
        `دما: ${st.temp == null ? '—' : fa(Math.round(st.temp)) + '°'}`,
        `AQI: ${st.aqi == null ? '—' : fa(st.aqi)}${st.aqiSource ? ' · ' + st.aqiSource : ''}`,
        `آخرین دریافت: ${fmtClock(st.fetchedAt)}${st.ageMinutes != null ? ` (${fa(st.ageMinutes)} دقیقه پیش)` : ''}`,
        `بازهٔ بروزرسانی: هر ${fa(st.refreshMinutes)} دقیقه`,
        st.failures > 0
          ? `خطاهای پیاپی: ${fa(st.failures)} · تلاش بعدی تا ${fa(Math.round((st.nextDelayMs || 0) / 60000))} دقیقه`
          : 'وضعیت: بدون خطا',
      ];
      if (st.preview) parts.push(`پیش‌نمایش فعال: ${WEATHER_PREVIEW_LABELS[st.preview] || st.preview}`);
      $('weatherConnStatus').textContent = parts.join(' · ');
      if ($('weatherPreviewMode')) $('weatherPreviewMode').value = st.preview || '';
      if ($('weatherPreviewStatus')) {
        $('weatherPreviewStatus').textContent = st.preview
          ? `ویجت صحنهٔ «${WEATHER_PREVIEW_LABELS[st.preview] || st.preview}» را نشان می‌دهد؛ برای بازگشت «واقعی» را انتخاب کن.`
          : '';
      }
    }
  } catch (err) {
    $('weatherConnStatus').textContent = 'وضعیت خوانده نشد: ' + ((err && err.message) || err);
  }
  try {
    const log = await window.settingsApi.getAzanLog();
    $('devAzanLog').textContent = (log && log.text) || 'هنوز رویدادی در azan.log ثبت نشده است.';
  } catch {}
}

$('testAzanBtn')?.addEventListener('click', async () => {
  $('testAzanStatus').textContent = 'در حال پخش سکانس...';
  try {
    const res = await window.settingsApi.testAzanSequence();
    $('testAzanStatus').textContent = res && res.ok
      ? `سکانس اذان ${res.label || ''} پخش شد: ویجت ${fa(((res.widgetMs || 0) / 1000).toFixed(1))} ثانیه + پالس ${fa(((res.pulseMs || 0) / 1000).toFixed(1))} ثانیه؛ انیمیشن اذان ویجت ۵ دقیقه.`
      : 'سکانس پخش نشد (ویجت در دسترس نیست).';
  } catch (err) {
    $('testAzanStatus').textContent = 'خطا: ' + ((err && err.message) || err);
  }
  setTimeout(refreshDevPanel, 8000);
});

$('testWorkEndBtn')?.addEventListener('click', async () => {
  $('testWorkEndStatus').textContent = 'در حال پخش پالس سبز پایان ساعت کاری...';
  try {
    const res = await window.settingsApi.testWorkEndPulse();
    $('testWorkEndStatus').textContent = res && res.ok
      ? `پالس سبز پایان ساعت کاری پخش شد: ویجت ${fa(((res.widgetMs || 0) / 1000).toFixed(1))} ثانیه + پالس ${fa(((res.pulseMs || 0) / 1000).toFixed(1))} ثانیه؛ درخشش سبز ویجت ۵ دقیقه.`
      : 'پخش نشد (ویجت در دسترس نیست).';
  } catch (err) {
    $('testWorkEndStatus').textContent = 'خطا: ' + ((err && err.message) || err);
  }
  setTimeout(refreshDevPanel, 8000);
});

$('stopAzanBtn')?.addEventListener('click', async () => {
  await window.settingsApi.stopAzanPreview();
  $('testAzanStatus').textContent = 'سکانس و انیمیشن اذان متوقف شد.';
  setTimeout(refreshDevPanel, 800);
});

$('azanLogDirBtn')?.addEventListener('click', () => window.settingsApi.openLogsDir());

$('testFlightBtn')?.addEventListener('click', async () => {
  $('testFlightStatus').textContent = 'در حال پخش اعلان پرواز...';
  try {
    const res = await window.settingsApi.testFlight();
    $('testFlightStatus').textContent = res && res.ok
      ? 'اعلان پرواز پخش شد.'
      : 'پخش نشد (ویجت در دسترس نیست).';
  } catch (err) {
    $('testFlightStatus').textContent = 'خطا: ' + ((err && err.message) || err);
  }
  setTimeout(refreshDevPanel, 8000);
});

$('testCalendarBtn')?.addEventListener('click', async () => {
  $('testCalendarStatus').textContent = 'در حال پخش یادآور تقویم...';
  try {
    const res = await window.settingsApi.testCalendarReminder();
    $('testCalendarStatus').textContent = res && res.ok
      ? `یادآور تقویم پخش شد: «${res.title}» — نوتیف ویندوز + اعلان گرادیانی ویجت + پالس پالت گوگل.`
      : 'پخش نشد (ویجت در دسترس نیست).';
  } catch (err) {
    $('testCalendarStatus').textContent = 'خطا: ' + ((err && err.message) || err);
  }
  setTimeout(refreshDevPanel, 8000);
});

$('weatherPreviewMode')?.addEventListener('change', async e => {
  const res = await window.settingsApi.setWeatherPreview(e.target.value);
  if (res && typeof res.mode === 'string') e.target.value = res.mode;
  await refreshDevPanel();
});

$('weatherRefreshBtn')?.addEventListener('click', async () => {
  $('weatherConnStatus').textContent = 'در حال دریافت از سرورها...';
  const res = await window.settingsApi.refreshWeatherNow();
  await refreshDevPanel();
  if (res && !res.ok) $('weatherConnStatus').textContent = 'بروزرسانی ناموفق بود.';
});

$('weatherConnTestBtn')?.addEventListener('click', async () => {
  $('weatherConnStatus').textContent = 'در حال تست اتصال...';
  const res = await window.settingsApi.testWeatherConnection();
  const lines = ((res && res.results) || []).map(r =>
    `${r.ok ? '✓' : '✗'} ${r.host} — ${r.ok ? 'HTTP ' + r.status : 'خطا'} · ${fa(r.ms)}ms`
  );
  $('weatherConnStatus').textContent = lines.length ? lines.join(' · ') : 'نتیجه‌ای برنگشت.';
});

async function refreshUpdateInfo() {
  try {
    const info = await window.settingsApi.getAppVersion?.();
    if (!info) return;
    if ($('appVersionBadge')) $('appVersionBadge').textContent = `v${info.version}`;
    if ($('updateStatusMsg') && info.status?.message) {
      $('updateStatusMsg').textContent = info.status.message;
    }
  } catch {}
}

$('checkUpdateBtn')?.addEventListener('click', async () => {
  const btn = $('checkUpdateBtn');
  const msg = $('updateStatusMsg');
  btn.disabled = true;
  if (msg) msg.textContent = 'در حال بررسی نسخه جدید در گیت‌هاب...';
  try {
    const st = await window.settingsApi.checkForUpdate?.();
    if (msg) msg.textContent = st?.message || 'بررسی انجام شد.';
  } catch (err) {
    if (msg) msg.textContent = 'خطا: ' + (err?.message || err);
  } finally {
    btn.disabled = false;
  }
});

// ---- Custom notifications ----
let notifData = { notifications: [], palette: [], repeats: [], repeatNames: {}, weekdayNames: [], googleConnected: false };
let notifEditingId = '';
let notifColor = '#9fb8ff';
let notifDays = new Set();
let notifFormReady = false;

const notifPad = n => String(n).padStart(2, '0');
function notifToday() {
  const d = new Date();
  return `${d.getFullYear()}-${notifPad(d.getMonth() + 1)}-${notifPad(d.getDate())}`;
}
function notifDefaultTime() {
  const d = new Date(Date.now() + 5 * 60000);
  return `${notifPad(d.getHours())}:${notifPad(d.getMinutes())}`;
}
function setNotifStatus(text, ok) {
  const el = $('notifStatus');
  if (!el) return;
  el.textContent = text || '';
  el.style.color = ok === true ? '#8fe9b0' : ok === false ? '#ff9b8a' : '';
}
function notifPalette() {
  return Array.isArray(notifData.palette) && notifData.palette.length
    ? notifData.palette
    : [{ name: 'آبی اذان', color: '#9fb8ff' }];
}
function renderNotifPalette() {
  const wrap = $('notifPalette');
  if (!wrap) return;
  wrap.textContent = '';
  for (const p of notifPalette()) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'notif-swatch' + (p.color.toLowerCase() === notifColor.toLowerCase() ? ' active' : '');
    b.style.background = p.color;
    b.title = p.name;
    b.dataset.color = p.color;
    b.onclick = () => { notifColor = p.color; renderNotifPalette(); };
    wrap.appendChild(b);
  }
}
function renderNotifWeekdays() {
  const wrap = $('notifWeekdays');
  if (!wrap) return;
  wrap.textContent = '';
  const names = Array.isArray(notifData.weekdayNames) && notifData.weekdayNames.length
    ? notifData.weekdayNames
    : ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه'];
  names.forEach((name, day) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'notif-day' + (notifDays.has(day) ? ' active' : '');
    b.textContent = name;
    b.dataset.day = String(day);
    b.onclick = () => {
      if (notifDays.has(day)) notifDays.delete(day);
      else notifDays.add(day);
      renderNotifWeekdays();
    };
    wrap.appendChild(b);
  });
}
function syncNotifRows() {
  const repeat = $('notifRepeat')?.value || 'once';
  $('notifDateRow')?.classList.toggle('is-hidden', repeat !== 'once');
  $('notifWeekRow')?.classList.toggle('is-hidden', repeat !== 'weekly');
  $('notifMonthRow')?.classList.toggle('is-hidden', repeat !== 'monthly');
}
function fillNotifMonthDays() {
  const sel = $('notifMonthDay');
  if (!sel || sel.options.length) return;
  for (let day = 1; day <= 31; day++) {
    const opt = document.createElement('option');
    opt.value = String(day);
    opt.textContent = fa(day);
    sel.appendChild(opt);
  }
}
function resetNotifForm() {
  notifEditingId = '';
  notifColor = notifPalette()[0].color;
  const d = new Date();
  notifDays = new Set([(d.getDay() + 1) % 7]);
  if ($('notifText')) $('notifText').value = '';
  if ($('notifTime')) $('notifTime').value = notifDefaultTime();
  if ($('notifRepeat')) $('notifRepeat').value = 'once';
  if ($('notifDate')) $('notifDate').value = notifToday();
  if ($('notifMonthDay')) $('notifMonthDay').value = String(d.getDate());
  if ($('notifPulse')) $('notifPulse').checked = false;
  if ($('notifCalendar')) $('notifCalendar').checked = false;
  renderNotifPalette();
  renderNotifWeekdays();
  syncNotifRows();
  setNotifStatus('', null);
}
function notifDraft() {
  return {
    id: notifEditingId,
    text: String($('notifText')?.value || '').trim(),
    color: notifColor,
    pulse: Boolean($('notifPulse')?.checked),
    repeat: $('notifRepeat')?.value || 'once',
    time: $('notifTime')?.value || '09:00',
    date: $('notifDate')?.value || notifToday(),
    weekdays: [...notifDays].sort((a, b) => a - b),
    monthDay: Number($('notifMonthDay')?.value) || 1,
    calendar: Boolean($('notifCalendar')?.checked),
  };
}
function notifSummaryLine(item) {
  const bits = [item.summary || ''].filter(Boolean);
  if (item.pulse) bits.push('پالس');
  if (item.calendar) bits.push('تقویم');
  if (item.next?.date) bits.push('بعدی: ' + item.next.date + ' ' + item.next.time);
  if (item.enabled === false) bits.push('خاموش');
  return bits.join(' · ');
}

const SYSTEM_NOTIFS = [
  { id: 'azan', label: 'اذان', desc: 'نوتیف ویندوز هنگام رسیدن وقت اذان', key: 'notifyAzanEnabled', color: '#fff1c2', azan: true },
  { id: 'preAzan', label: 'یادآور ۱۰ دقیقه قبل اذان', desc: 'اعلان زودتر از وقت اذان', key: 'notifyBeforeAzan', color: '#9fb8ff', azan: true },
  { id: 'azanPulse', label: 'پالس تمام‌صفحه اذان', desc: 'پالس روی همهٔ نمایشگرها', key: 'azanScreenPulse', color: '#ff8a4c', azan: true },
  { id: 'workEnd', label: 'پایان ساعت کاری', desc: 'اعلان ۵ دقیقه قبل از پایان ساعت کاری', key: 'notifyWorkEndEnabled', color: '#6fe3a0' },
  { id: 'flight', label: 'اعلان پرواز', desc: 'پالس سفید و انیمیشن هواپیما', key: 'notifyFlightEnabled', color: '#f6f9ff' },
  { id: 'calendar', label: 'یادآور تقویم گوگل', desc: 'یادآور رویدادهای تقویم', key: 'notifyCalendarEnabled', color: '#4285f4' },
];

function renderSystemNotifs() {
  const list = $('systemNotifList');
  if (!list) return;
  const azanSectionOn = curSettings.sectionsEnabled?.azan !== false;
  const items = SYSTEM_NOTIFS
    .filter(item => !item.azan || azanSectionOn)
    .filter(item => item.id !== 'workEnd' || curSettings.showWorkCounter !== false);
  list.textContent = '';
  for (const item of items) {
    const row = document.createElement('div');
    row.className = 'notif-item sys-notif-item';
    row.dataset.sys = item.id;

    const dot = document.createElement('span');
    dot.className = 'notif-dot';
    dot.style.background = item.color;
    dot.style.color = item.color;

    const main = document.createElement('div');
    main.className = 'notif-item-main';
    const title = document.createElement('b');
    title.textContent = item.label;
    const sub = document.createElement('small');
    sub.textContent = item.desc + (item.id === 'calendar' && !notifData.googleConnected ? ' · گوگل وصل نیست' : '');
    main.append(title, sub);

    const sw = document.createElement('label');
    sw.className = 'switch';
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.checked = curSettings[item.key] !== false;
    const mirror = $(item.key);
    if (mirror) mirror.checked = chk.checked;
    chk.onchange = async e => {
      curSettings = await savePatch({ [item.key]: e.target.checked });
      renderSystemNotifs();
    };
    const sl = document.createElement('span');
    sl.className = 'slider';
    sw.append(chk, sl);

    row.append(dot, main, sw);
    list.appendChild(row);
  }
  if ($('sysNotifCount')) $('sysNotifCount').textContent = fa(items.length);
  $('sysNotifAzanHint')?.classList.toggle('is-hidden', azanSectionOn);
}

/** Mirrors the Azan section switch: hidden there means hidden notification controls here. */
function syncAzanAvailability() {
  const on = curSettings.sectionsEnabled?.azan !== false;
  $('azanSettingsSec')?.classList.toggle('is-hidden', !on);
  $('azanDisabledNotice')?.classList.toggle('is-hidden', on);
  renderSystemNotifs();
}

function openNotifForm() {
  const form = $('notifForm');
  if (form) form.hidden = false;
  $('notifText')?.focus();
}

function closeNotifForm() {
  const form = $('notifForm');
  if (form) form.hidden = true;
  resetNotifForm();
}
function renderNotifList() {
  const list = $('notifList');
  if (!list) return;
  list.textContent = '';
  const items = Array.isArray(notifData.notifications) ? notifData.notifications : [];
  if ($('notifCount')) $('notifCount').textContent = fa(items.length);
  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'notif-empty';
    empty.textContent = 'هنوز یادآوری نساخته‌اید.';
    list.appendChild(empty);
    return;
  }
  for (const item of items) {
    const row = document.createElement('div');
    row.className = 'notif-item' + (item.enabled === false ? ' off' : '');
    row.dataset.id = item.id;

    const dot = document.createElement('span');
    dot.className = 'notif-dot';
    dot.style.background = item.color;
    dot.style.color = item.color;

    const main = document.createElement('div');
    main.className = 'notif-item-main';
    const title = document.createElement('b');
    title.textContent = item.text;
    const sub = document.createElement('small');
    sub.textContent = notifSummaryLine(item);
    main.append(title, sub);

    const actions = document.createElement('div');
    actions.className = 'notif-item-actions';

    const sw = document.createElement('label');
    sw.className = 'switch';
    sw.title = item.enabled === false ? 'روشن کردن' : 'خاموش کردن';
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.checked = item.enabled !== false;
    chk.onchange = async e => {
      const res = await window.settingsApi.toggleNotification(item.id, e.target.checked);
      if (res && res.ok) {
        notifData = res;
        renderNotifList();
      } else {
        e.target.checked = !e.target.checked;
        setNotifStatus(res?.error || 'تغییر وضعیت ناموفق بود.', false);
      }
    };
    const sl = document.createElement('span');
    sl.className = 'slider';
    sw.append(chk, sl);

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'btn';
    edit.textContent = 'ویرایش';
    edit.onclick = () => editNotif(item.id);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn danger';
    del.textContent = 'حذف';
    del.onclick = async () => {
      if (!window.confirm(`یادآور «${item.text}» حذف شود؟`)) return;
      const res = await window.settingsApi.deleteNotification(item.id);
      if (res && res.ok) {
        notifData = res;
        if (notifEditingId === item.id) resetNotifForm();
        renderNotifList();
        renderNotifPalette();
        renderNotifWeekdays();
        if (res.warning) setNotifStatus(res.warning, false);
        else setNotifStatus('یادآور حذف شد.', true);
      } else {
        setNotifStatus(res?.error || 'حذف ناموفق بود.', false);
      }
    };

    actions.append(sw, edit, del);
    row.append(dot, main, actions);
    list.appendChild(row);
  }
}
function editNotif(id) {
  const item = notifData.notifications.find(n => n.id === id);
  if (!item) return;
  notifEditingId = item.id;
  notifColor = item.color || notifPalette()[0].color;
  notifDays = new Set(Array.isArray(item.weekdays) ? item.weekdays : []);
  if ($('notifText')) $('notifText').value = item.text || '';
  if ($('notifTime')) $('notifTime').value = item.time || '09:00';
  if ($('notifRepeat')) $('notifRepeat').value = item.repeat || 'once';
  if ($('notifDate')) $('notifDate').value = item.date || notifToday();
  if ($('notifMonthDay')) $('notifMonthDay').value = String(item.monthDay || 1);
  if ($('notifPulse')) $('notifPulse').checked = Boolean(item.pulse);
  if ($('notifCalendar')) $('notifCalendar').checked = Boolean(item.calendar);
  renderNotifPalette();
  renderNotifWeekdays();
  syncNotifRows();
  openNotifForm();
  setNotifStatus('در حال ویرایش «' + item.text + '»', null);
  $('notifComposerSec')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function loadNotifications() {
  try {
    const res = await window.settingsApi.getNotifications();
    if (!res || !res.ok) return;
    notifData = res;
    fillNotifMonthDays();
    if (!notifFormReady) {
      notifFormReady = true;
      resetNotifForm();
    } else {
      renderNotifPalette();
      renderNotifWeekdays();
      syncNotifRows();
    }
    if ($('notifGoogleBadge')) {
      $('notifGoogleBadge').textContent = res.googleConnected ? 'تقویم: متصل' : 'تقویم: وصل نیست';
      $('notifGoogleBadge').classList.toggle('ok', Boolean(res.googleConnected));
    }
    renderNotifList();
    syncAzanAvailability();
  } catch (err) {
    setNotifStatus('خطا در دریافت یادآورها: ' + ((err && err.message) || err), false);
  }
}
$('notifRepeat')?.addEventListener('change', syncNotifRows);
$('notifSaveBtn')?.addEventListener('click', async () => {
  const draft = notifDraft();
  if (!draft.text) { setNotifStatus('متن اعلان را بنویسید.', false); return; }
  if (draft.repeat === 'weekly' && !draft.weekdays.length) {
    setNotifStatus('برای تکرار هفتگی حداقل یک روز را انتخاب کنید.', false);
    return;
  }
  $('notifSaveBtn').disabled = true;
  setNotifStatus('در حال ذخیره...', null);
  try {
    const res = await window.settingsApi.saveNotification(draft);
    if (!res || !res.ok) {
      setNotifStatus(res?.error || 'ذخیره ناموفق بود.', false);
      return;
    }
    const wasEditing = Boolean(notifEditingId);
    notifData = res;
    renderNotifList();
    closeNotifForm();
    setNotifStatus(res.warning || (wasEditing ? 'اعلان ویرایش شد.' : 'اعلان ذخیره شد.'), res.warning ? false : true);
  } catch (err) {
    setNotifStatus('خطا: ' + ((err && err.message) || err), false);
  } finally {
    $('notifSaveBtn').disabled = false;
  }
});
$('notifTestBtn')?.addEventListener('click', async () => {
  const draft = notifDraft();
  if (!draft.text) { setNotifStatus('برای پیش‌نمایش، متن اعلان را بنویسید.', false); return; }
  setNotifStatus('در حال پخش پیش‌نمایش...', null);
  try {
    const res = await window.settingsApi.testNotification(draft);
    setNotifStatus(res && res.ok ? 'پیش‌نمایش پخش شد: ویجت + ویندوز' + (draft.pulse ? ' + پالس' : '') : (res?.error || 'پیش‌نمایش ناموفق بود.'), Boolean(res && res.ok));
  } catch (err) {
    setNotifStatus('خطا: ' + ((err && err.message) || err), false);
  }
});
$('notifCancelBtn')?.addEventListener('click', closeNotifForm);
$('notifNewBtn')?.addEventListener('click', () => {
  resetNotifForm();
  openNotifForm();
});

loadAll().then(() => { refreshUpdateInfo(); loadNotifications(); });
