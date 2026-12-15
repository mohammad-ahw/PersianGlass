'use strict';

const $ = id => document.getElementById(id);
const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
const TOTAL_STEPS = 6;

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

const PRAYERS = [
  { key: 'sobh', label: 'صبح', id: 'praySobh' },
  { key: 'zuhr', label: 'ظهر', id: 'prayZuhr' },
  { key: 'maghrib', label: 'مغرب', id: 'prayMaghrib' },
];

const LAYOUT_LABELS = { compact: 'جمع‌وجور', standard: 'کلاسیک', wide: 'عریض', strip: 'نوار مینیمال' };

let step = 0;
let curSettings = {};

// Azan
let azanOn = true;
let city = { name: 'تهران', latitude: 35.6892, longitude: 51.389 };
let prayers = { sobh: true, zuhr: true, maghrib: true };

// Work
let workOn = true;
let workAuto = true;
let workStart = 420;
let weekendMode = 'thufri';

// Google
let googleOn = false;
let googleEmail = '';
let googleBusy = false;

// Look
let chosenPreset = 'standard';
let tempUnit = 'C';
let glassOpacity = 28;

let citySearchTimer = null;
let citySearchSeq = 0;

function applyWindowAccent(accent) {
  if (!accent) return;
  const r = document.documentElement;
  if (accent.softHex) r.style.setProperty('--accent', accent.softHex);
  if (accent.softRgb) r.style.setProperty('--accent-rgb', accent.softRgb);
  if (accent.hex) r.style.setProperty('--accent-raw', accent.hex);
  if (accent.winHex) r.style.setProperty('--accent-win', accent.winHex);
  if (accent.winRgb) r.style.setProperty('--accent-win-rgb', accent.winRgb);
}

function setSeg(segId, val) {
  document.querySelectorAll(`#${segId} button[data-val]`).forEach(b => b.classList.toggle('active', b.dataset.val === String(val)));
}

function setChoice(groupId, val) {
  document.querySelectorAll(`#${groupId} button[data-val]`).forEach(b => b.classList.toggle('active', b.dataset.val === String(val)));
}

function minToTime(m) {
  const v = ((Number(m) % 1440) + 1440) % 1440;
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
}

function timeToMin(s) {
  const [h, m] = String(s || '07:00').split(':').map(Number);
  if (!Number.isFinite(h)) return 420;
  return Math.max(0, Math.min(1439, (h || 0) * 60 + (Number.isFinite(m) ? m : 0)));
}

function paintSlider() {
  const el = $('glassOpacity');
  const min = Number(el.min) || 0;
  const max = Number(el.max) || 100;
  const pct = max > min ? ((Number(el.value) - min) / (max - min)) * 100 : 0;
  el.style.setProperty('--pct', `${pct.toFixed(1)}%`);
  $('glassOpacityVal').textContent = fa(el.value) + '٪';
}

// ---- city (type to search) ----
function setChosenCity(c) {
  city = { name: c.name, latitude: c.latitude, longitude: c.longitude };
  $('cityChosen').textContent = c.name;
  $('cityResults').classList.remove('show');
  syncSummary();
}

function showCityResults(list, emptyText) {
  const box = $('cityResults');
  box.textContent = '';
  if (!list.length) {
    const st = document.createElement('span');
    st.className = 'status';
    st.textContent = emptyText;
    box.appendChild(st);
    box.classList.add('show');
    return;
  }
  for (const c of list) {
    const b = document.createElement('button');
    const name = document.createElement('span');
    name.textContent = c.name;
    const sub = document.createElement('small');
    sub.textContent = c.subTitle || '';
    b.append(name, sub);
    b.onclick = () => setChosenCity(c);
    box.appendChild(b);
  }
  box.classList.add('show');
}

async function runCitySearch() {
  const q = $('citySearch').value.trim();
  const seq = ++citySearchSeq;
  if (q.length < 2) {
    $('cityResults').classList.remove('show');
    return;
  }
  showCityResults([], 'در حال جستجو...');
  let res = [];
  try { res = await window.wizardApi.searchCities(q); } catch {}
  if (seq !== citySearchSeq) return;
  showCityResults(res || [], 'شهری با این نام پیدا نشد.');
}

// ---- visibility / summary ----
function syncPanels() {
  $('azanPanel').classList.toggle('is-hidden', !azanOn);
  $('azanOffNote').classList.toggle('is-hidden', azanOn);
  $('workPanel').classList.toggle('is-hidden', !workOn);
  $('workOffNote').classList.toggle('is-hidden', workOn);
  $('workManualRow').classList.toggle('is-hidden', workAuto);
  $('workModeHint').textContent = workAuto
    ? 'خودکار: از وقتی ویجت باز می‌شود (منهای ۳ دقیقه) حساب می‌شود؛ یعنی همان ساعت ورود شما.'
    : 'دستی: ساعت شروع را خودتان پایین مشخص می‌کنید.';
  $('googlePanel').classList.toggle('is-hidden', !googleOn);
  $('googleOffNote').classList.toggle('is-hidden', googleOn);
}

function syncSummary() {
  $('sumAzan').textContent = azanOn ? 'روشن' : 'خاموش';
  $('sumCity').textContent = azanOn ? city.name : '—';
  const picked = PRAYERS.filter(p => prayers[p.key]).map(p => p.label);
  $('sumPrayers').textContent = azanOn ? (picked.length ? picked.join('، ') : 'هیچ‌کدام') : '—';
  $('sumWork').textContent = workOn ? (workAuto ? 'خودکار' : `دستی از ${fa(minToTime(workStart))}`) : 'خاموش';
  $('sumWeekend').textContent = workOn ? (weekendMode === 'fri' ? 'فقط جمعه' : 'پنجشنبه و جمعه') : '—';
  $('sumGoogle').textContent = googleOn ? (googleEmail ? `متصل (${googleEmail})` : 'هنوز وصل نشده') : 'خاموش';
  $('sumLayout').textContent = LAYOUT_LABELS[chosenPreset] || chosenPreset;
  $('sumStartup').textContent = $('startWithWindows').checked ? 'روشن' : 'خاموش';
}

function renderStep() {
  document.querySelectorAll('.step').forEach(s => s.classList.toggle('active', Number(s.dataset.step) === step));
  $('progressFill').style.width = `${Math.round(((step + 1) / TOTAL_STEPS) * 100)}%`;
  $('backBtn').classList.toggle('is-hidden', step === 0);
  $('nextBtn').textContent = step === 0 ? 'شروع' : step === TOTAL_STEPS - 1 ? 'شروع ویجت' : 'بعدی';
  $('stepCount').textContent = step === 0 ? '' : `قدم ${fa(step)} از ${fa(TOTAL_STEPS - 1)}`;
  document.querySelector('.body').scrollTop = 0;
  if (step === TOTAL_STEPS - 1) syncSummary();
}

function collectPatch() {
  return {
    ...(SIZE_PRESETS[chosenPreset] || {}),
    cityName: city.name,
    latitude: city.latitude,
    longitude: city.longitude,
    azanMethod: $('azanMethod').value,
    sectionsEnabled: { azan: azanOn },
    azanPrayers: { ...prayers },
    notifyAzanEnabled: $('notifyAzanEnabled').checked,
    notifyBeforeAzan: $('notifyBeforeAzan').checked,
    azanScreenPulse: $('azanScreenPulse').checked,
    showWorkCounter: workOn,
    workAutoStart: workAuto,
    workStart,
    weekendMode,
    notifyWorkEndEnabled: $('notifyWorkEndEnabled').checked,
    tempUnit,
    glassOpacity: Number($('glassOpacity').value),
    startWithWindows: $('startWithWindows').checked,
    autoUpdate: $('autoUpdate').checked,
  };
}

async function finish() {
  const btn = $('nextBtn');
  btn.disabled = true;
  btn.textContent = 'در حال اعمال...';
  try {
    await window.wizardApi.update(collectPatch());
  } catch {}
  try { await window.wizardApi.complete(); } catch {}
}

$('nextBtn').onclick = () => {
  if (step >= TOTAL_STEPS - 1) { finish(); return; }
  step += 1;
  renderStep();
};
$('backBtn').onclick = () => {
  if (step <= 0) return;
  step -= 1;
  renderStep();
};
$('skipBtn').onclick = () => window.wizardApi.skip();

// ---- step 1: azan ----
$('azanChoice').onclick = e => {
  const btn = e.target.closest('button[data-val]');
  if (!btn) return;
  azanOn = btn.dataset.val === 'on';
  setChoice('azanChoice', btn.dataset.val);
  syncPanels();
  syncSummary();
};
$('citySearch').oninput = () => {
  clearTimeout(citySearchTimer);
  citySearchTimer = setTimeout(runCitySearch, 280);
};
$('citySearch').onkeydown = e => {
  if (e.key === 'Enter') {
    clearTimeout(citySearchTimer);
    runCitySearch();
  }
};
$('cityDetectBtn').onclick = async () => {
  const btn = $('cityDetectBtn');
  btn.disabled = true;
  btn.textContent = 'در حال پیدا کردن...';
  let c = null;
  try { c = await window.wizardApi.detectIp(); } catch {}
  btn.disabled = false;
  btn.textContent = 'موقعیت من';
  if (c) setChosenCity(c);
  else showCityResults([], 'موقعیت پیدا نشد؛ نام شهر را تایپ کنید.');
};
$('azanMethod').onchange = () => syncSummary();
PRAYERS.forEach(p => {
  $(p.id).onchange = e => {
    prayers[p.key] = e.target.checked;
    syncSummary();
  };
});

// ---- step 2: work ----
$('workChoice').onclick = e => {
  const btn = e.target.closest('button[data-val]');
  if (!btn) return;
  workOn = btn.dataset.val === 'on';
  setChoice('workChoice', btn.dataset.val);
  syncPanels();
  syncSummary();
};
$('workModeSeg').onclick = e => {
  const btn = e.target.closest('button[data-val]');
  if (!btn) return;
  workAuto = btn.dataset.val === 'auto';
  setSeg('workModeSeg', workAuto ? 'auto' : 'manual');
  syncPanels();
  syncSummary();
};
$('workStartTime').onchange = e => {
  workStart = timeToMin(e.target.value);
  e.target.value = minToTime(workStart);
  syncSummary();
};
$('weekendSeg').onclick = e => {
  const btn = e.target.closest('button[data-val]');
  if (!btn) return;
  weekendMode = btn.dataset.val;
  setSeg('weekendSeg', weekendMode);
  syncSummary();
};

// ---- step 3: google ----
$('googleChoice').onclick = e => {
  const btn = e.target.closest('button[data-val]');
  if (!btn) return;
  googleOn = btn.dataset.val === 'on';
  setChoice('googleChoice', btn.dataset.val);
  syncPanels();
  syncSummary();
};
$('googleCloudBtn').onclick = () => window.wizardApi.openExternal('https://console.cloud.google.com/apis/credentials');
$('googleConnectBtn').onclick = async () => {
  if (googleBusy) return;
  const cid = $('googleClientId').value.trim();
  const secret = $('googleClientSecret').value.trim();
  const status = $('googleStatus');
  if (!cid) {
    status.textContent = 'اول Client ID را وارد کنید.';
    $('googleClientId').focus();
    return;
  }
  googleBusy = true;
  $('googleConnectBtn').disabled = true;
  status.textContent = 'مرورگر باز شد؛ وارد حساب گوگل شوید...';
  try {
    const res = await window.wizardApi.startGoogleOAuth(cid, secret);
    googleEmail = (res && res.email) || 'حساب گوگل';
    status.textContent = 'با موفقیت وصل شد.';
    $('googleClientSecret').value = '';
  } catch (err) {
    status.textContent = 'وصل نشد: ' + ((err && err.message) || err);
  }
  googleBusy = false;
  $('googleConnectBtn').disabled = false;
  syncSummary();
};

// ---- step 4: look ----
$('presetGrid').onclick = e => {
  const card = e.target.closest('.preset-card[data-preset]');
  if (!card) return;
  chosenPreset = card.dataset.preset;
  document.querySelectorAll('#presetGrid .preset-card').forEach(c => c.classList.toggle('active', c === card));
  syncSummary();
};
$('tempUnitSeg').onclick = e => {
  const btn = e.target.closest('button[data-val]');
  if (!btn) return;
  tempUnit = btn.dataset.val;
  setSeg('tempUnitSeg', tempUnit);
};
$('glassOpacity').oninput = e => {
  glassOpacity = Number(e.target.value);
  paintSlider();
};

// ---- step 5: system ----
$('startWithWindows').onchange = () => syncSummary();
$('autoUpdate').onchange = () => syncSummary();

async function init() {
  let s = null;
  try { s = await window.wizardApi.getState(); } catch {}
  curSettings = s || {};
  applyWindowAccent(curSettings.windowsAccent);

  // Azan
  azanOn = curSettings.sectionsEnabled ? curSettings.sectionsEnabled.azan !== false : true;
  setChoice('azanChoice', azanOn ? 'on' : 'off');
  if (curSettings.cityName) {
    city = {
      name: curSettings.cityName,
      latitude: Number(curSettings.latitude) || city.latitude,
      longitude: Number(curSettings.longitude) || city.longitude,
    };
  }
  $('cityChosen').textContent = city.name;
  $('azanMethod').value = curSettings.azanMethod || 'tehran';
  const savedPrayers = curSettings.azanPrayers || {};
  PRAYERS.forEach(p => {
    prayers[p.key] = savedPrayers[p.key] !== false;
    $(p.id).checked = prayers[p.key];
  });
  $('notifyAzanEnabled').checked = curSettings.notifyAzanEnabled !== false;
  $('azanScreenPulse').checked = curSettings.azanScreenPulse !== false;
  $('notifyBeforeAzan').checked = curSettings.notifyBeforeAzan === true;

  // Work
  workOn = curSettings.showWorkCounter !== false;
  setChoice('workChoice', workOn ? 'on' : 'off');
  workAuto = curSettings.workAutoStart !== false;
  setSeg('workModeSeg', workAuto ? 'auto' : 'manual');
  workStart = Number.isFinite(Number(curSettings.workStart)) ? Number(curSettings.workStart) : 420;
  $('workStartTime').value = minToTime(workStart);
  weekendMode = curSettings.weekendMode === 'fri' ? 'fri' : 'thufri';
  setSeg('weekendSeg', weekendMode);
  $('notifyWorkEndEnabled').checked = curSettings.notifyWorkEndEnabled !== false;

  // Google
  googleOn = false;
  setChoice('googleChoice', 'off');
  googleEmail = curSettings.googleOAuthEmail && !curSettings.googleAuthExpired ? curSettings.googleOAuthEmail : '';
  $('googleClientId').value = curSettings.googleClientId || '';

  // Look
  const w = Number(curSettings.widgetWidth) || 288;
  const lm = curSettings.layoutMode || 'standard';
  const p = Number(curSettings.paddingPx ?? 15);
  if (lm === 'strip') chosenPreset = 'strip';
  else if (lm === 'wide') chosenPreset = 'wide';
  else if (w <= 240 && p <= 12) chosenPreset = 'compact';
  else chosenPreset = 'standard';
  document.querySelectorAll('#presetGrid .preset-card').forEach(c => c.classList.toggle('active', c.dataset.preset === chosenPreset));
  tempUnit = curSettings.tempUnit === 'F' ? 'F' : 'C';
  setSeg('tempUnitSeg', tempUnit);
  glassOpacity = Number.isFinite(Number(curSettings.glassOpacity)) ? Number(curSettings.glassOpacity) : 28;
  $('glassOpacity').value = String(glassOpacity);
  paintSlider();

  // System: run at Windows startup is on by default.
  $('startWithWindows').checked = true;
  $('autoUpdate').checked = curSettings.autoUpdate !== false;

  syncPanels();
  syncSummary();
  renderStep();
}

init();
