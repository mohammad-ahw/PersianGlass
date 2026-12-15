'use strict';

const {
  app,
  BrowserWindow,
  Tray,
  ipcMain,
  screen,
  nativeImage,
  Notification,
  powerMonitor,
  shell,
  safeStorage,
  dialog,
  systemPreferences,
  desktopCapturer,
} = require('electron');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');

const LOGIC = require('./src/logic');
const calendar = require('./src/calendar');
const prayer = require('./src/prayer');
const weather = require('./src/weather');
const { createWeatherRefresher } = require('./src/weather-scheduler');
const googleSync = require('./src/google-sync');
const calendarReminders = require('./src/calendar-reminders');
const winGlass = require('./src/win-glass');
const settingsSchema = require('./src/settings-schema');
const settingsStore = require('./src/settings-store');
const appearanceMath = require('./src/appearance');
const updater = require('./src/updater');
const broadcast = require('./src/broadcast');
const customNotifier = require('./src/custom-notifications');
const appIdentity = require('./src/app-identity');

const APP_DISPLAY_NAME = appIdentity.APP_DISPLAY_NAME;
const APP_USER_MODEL_ID = appIdentity.APP_USER_MODEL_ID;
const APP_ICON_PNG = path.join(__dirname, 'assets', 'icon.png');
const APP_ICON_ICO = path.join(__dirname, 'assets', 'icon.ico');
let extractedToastIconIco = '';
let extractedToastIconPng = '';
let cachedWindowIcon = null;

function getWindowIconPath() {
  const candidates = process.platform === 'win32'
    ? [extractedToastIconIco, APP_ICON_ICO, extractedToastIconPng, APP_ICON_PNG]
    : [APP_ICON_PNG, extractedToastIconPng];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return APP_ICON_ICO;
}

function getWindowIcon() {
  if (process.platform === 'win32') return getWindowIconPath();
  if (cachedWindowIcon && !cachedWindowIcon.isEmpty()) return cachedWindowIcon;
  const p = getWindowIconPath();
  try {
    const img = nativeImage.createFromPath(p);
    if (img && !img.isEmpty()) {
      cachedWindowIcon = img;
      return cachedWindowIcon;
    }
  } catch {}
  return p;
}

function getToastNotificationIcon() {
  if (extractedToastIconPng && fs.existsSync(extractedToastIconPng)) return extractedToastIconPng;
  if (extractedToastIconIco && fs.existsSync(extractedToastIconIco)) return extractedToastIconIco;
  return fs.existsSync(APP_ICON_PNG) ? APP_ICON_PNG : undefined;
}
// Windows shows the app identity (name + icon) in the taskbar, Alt+Tab, tray tooltip and toast
// headers, so set it before the single-instance lock and before any window exists.
// The settings folder is named after the package, so renaming the app for the UI must not move
// the user's settings, holiday overrides and backups into a fresh directory.
app.setName(APP_DISPLAY_NAME);
app.setPath('userData', path.join(app.getPath('appData'), 'persian-glass-widget'));
app.setAppUserModelId(APP_USER_MODEL_ID);

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

const AZAN_COLORS = { sobh: '#9fb8ff', zuhr: '#fff1c2', maghrib: '#ff8a4c' };
const AZAN_LABELS = { sobh: 'صبح', zuhr: 'ظهر', maghrib: 'مغرب' };
// Work-end reminder: same sequence as the Azan alarm, painted green.
const WORK_END_COLOR = '#6fe3a0';
const WORK_END_LABEL = 'پایان ساعت کاری';
// Flight alarm: a milk-white pulse with a plane animation, sent to every running copy.
const FLIGHT_COLOR = '#f6f9ff';
const FLIGHT_TEXT = 'هواپیما آماده‌ی پرواز است!';

/** The configured pulse/azan colour of one prayer, falling back to its default. */
function azanColorFor(key) {
  const saved = settings && settings.azanColors ? settings.azanColors[key] : '';
  if (/^#[0-9a-f]{6}$/i.test(String(saved || ''))) return String(saved);
  return AZAN_COLORS[key] || '#ff8a4c';
}

/** Whether the Azan sequence may play for a prayer (صبح / ظهر / مغرب). */
function azanPrayerEnabled(key) {
  const map = settings && settings.azanPrayers;
  if (!map || typeof map !== 'object') return true;
  return map[key] !== false;
}

/**
 * Developer-mode weather scenes. Only the raw reading the renderer derives its visuals from is
 * swapped, so every effect (sky, particles, icon, label) follows the real pipeline.
 */
const WEATHER_PREVIEWS = {
  clear: { t: 26, wmo: 0, w: 8, g: 15, p: 0, cc: 4, vis: 25, dust: 0, aqi: 42 },
  partly: { t: 21, wmo: 2, w: 12, g: 22, p: 0, cc: 55, vis: 20, dust: 0, aqi: 72 },
  rain: { t: 15, wmo: 63, w: 18, g: 30, p: 4, cc: 95, vis: 8, dust: 0, aqi: 61 },
  storm: { t: 14, wmo: 95, w: 36, g: 56, p: 9, cc: 100, vis: 5, dust: 0, aqi: 55 },
  snow: { t: -2, wmo: 73, w: 20, g: 34, p: 2, cc: 90, vis: 2, dust: 0, aqi: 45 },
  fog: { t: 9, wmo: 45, w: 4, g: 8, p: 0, cc: 80, vis: 0.6, dust: 0, aqi: 80 },
  dust: { t: 32, wmo: 0, w: 26, g: 46, p: 0, cc: 20, vis: 4, dust: 320, aqi: 168 },
  heat: { t: 43, wmo: 0, w: 10, g: 20, p: 0, cc: 3, vis: 20, dust: 0, aqi: 95 },
  cold: { t: -12, wmo: 0, w: 30, g: 50, p: 0, cc: 30, vis: 10, dust: 0, aqi: 58 },
};
const CORNER_MARGIN = 12;

function getShadowPad() {
  // The window is transparent and the card paints its own glass, so it needs a margin for the
  // CSS drop shadow and the frosted wallpaper layer that overhangs the card.
  return 56;
}

let mainWin = null;
let settingsWin = null;
let wizardWin = null;
let menuWin = null;
let pulseWins = [];
let tray = null;
let settings = null;
let cachedWeather = null;
let weatherRefresher = null;
let googleState = { events: [], allEvents: [] };
let googleTasksState = { connected: false, scopeMissing: false, authExpired: false, lists: [], activeListId: '@default', tasks: [], error: '' };
// Events for the reminder window (today + next days), separate from the today-only widget list.
let googleReminderEvents = [];
let calendarReminderState = null;
let calendarNotice = null;
let calendarNoticeUntil = 0;
let calendarNoticeTimer = null;
const CALENDAR_NOTICE_MS = 60000;
// User-created notifications, persisted in <userData>/custom-notifications.json.
let customNotifications = [];
let customNotice = null;
let customNoticeUntil = 0;
let customNoticeTimer = null;
const CUSTOM_NOTICE_MS = 60000;
let lastCityIsoDate = '';
let isQuitting = false;
let userHidden = false;
let calMonthOffset = 0;
let workSession = null;
let weatherIntervalId = null;
let minuteAlignTimer = null;
let previewActive = false;
let previewDims = null;
// Values in memory before a live preview started; restored when a drag never commits.
let previewSnapshot = null;
let previewIdleTimer = null;
let previewResizeTimer = null;
let lastRecoveryAt = 0;
let minimizeRecoverTimer = null;
let dragRestoreTimer = null;
let menuBlurTimer = null;
let azanElevated = false;
let azanSeqTimer1 = null;
let azanSeqTimer2 = null;
let azanSeqTimer3 = null;
let azanRaiseTimer = null;
let elevationHoldTimer = null;
let flightVariantOffset = 0;
const FLIGHT_FULL_MS = 14300;
let lastCardWidth = 288;
let lastCardHeight = 200;
let lastNeedsScroll = false;
let lastFullscreenBusy = false;

let lastAzanNotifiedKey = '';
let lastPreAzanNotifiedKey = '';
let azanPreviewUntil = 0;
let azanPreviewTimer = null;
// Which prayer the developer-mode test is showing; the widget needs it to paint the right label/colour.
let azanPreviewKey = '';
let workEndPulseUntil = 0;
let workEndPulseTimer = null;
let lastWorkEndKey = '';
let flightPulseUntil = 0;
let flightPulseTimer = null;
let lastOwnFlightId = '';
// The stream can echo our own flight before the publish call returns its id, so a short window
// after a local click drops any flight that comes back in.
let ownFlightSuppressUntil = 0;
let weatherPreviewMode = '';
let lastWallSampleKey = '';
let cachedWallAccent = null;
let cachedWallBackdrop = null;
let lastSentWallKey = '';

// Cached Azan schedule for (cityIsoDate + coords + tz + method + offsets)
let cachedAzan = {
  cacheKey: '',
  sr: 413,
  ss: 1012,
  todayTimes: [],
  tomorrowSobh: 324,
};

function getTargetDisplay() {
  const displays = screen.getAllDisplays();
  if (settings?.displayId) {
    const match = displays.find(d => d.id === settings.displayId);
    if (match) return match;
  }
  return screen.getPrimaryDisplay();
}

/**
 * Samples TranscodedWallpaper specifically under the widget's top-right desktop region
 * to derive adaptive ink contrast (>= 4.5) and harmonic accent glass RGB.
 */
function sampleWallpaperUnderWidget(bounds = null) {
  const b = bounds || (mainWin && !mainWin.isDestroyed() ? mainWin.getBounds() : null);
  const disp = b ? screen.getDisplayMatching(b) : getTargetDisplay();
  const db = disp.bounds;
  const pad = getShadowPad();
  const rx = b ? Math.max(0, Math.min(0.95, (b.x + pad - db.x) / Math.max(1, db.width))) : 0.78;
  const ry = b ? Math.max(0, Math.min(0.95, (b.y + pad - db.y) / Math.max(1, db.height))) : 0.02;
  const rw = b ? Math.max(0.05, Math.min(1 - rx, (b.width - pad * 2) / Math.max(1, db.width))) : 0.20;
  const rh = b ? Math.max(0.05, Math.min(1 - ry, (b.height - pad * 2) / Math.max(1, db.height))) : 0.35;

  try {
    const tw = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper');
    if (fs.existsSync(tw)) {
      const st = fs.statSync(tw);
      const sampleKey = `${st.mtimeMs}|${Math.round(rx * 50)}|${Math.round(ry * 50)}|${Math.round(rw * 50)}|${Math.round(rh * 50)}`;
      if (sampleKey === lastWallSampleKey && cachedWallAccent) return cachedWallAccent;

      const img = nativeImage.createFromPath(tw);
      if (!img.isEmpty()) {
        const W = 48;
        const H = 30;
        const bmp = img.resize({ width: W, height: H }).toBitmap();
        const x0 = Math.floor(rx * W);
        const x1 = Math.min(W, Math.max(x0 + 1, Math.ceil((rx + rw) * W)));
        const y0 = Math.floor(ry * H);
        const y1 = Math.min(H, Math.max(y0 + 1, Math.ceil((ry + rh) * H)));

        let wR = 0, wG = 0, wB = 0, wTotal = 0;
        let lumSum = 0, pxCount = 0;
        const toLin = c => {
          const s = c / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };

        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const idx = (y * W + x) * 4;
            const bCh = bmp[idx], gCh = bmp[idx + 1], rCh = bmp[idx + 2];
            const relLum = 0.2126 * toLin(rCh) + 0.7152 * toLin(gCh) + 0.0722 * toLin(bCh);
            lumSum += relLum;
            pxCount++;
            const max = Math.max(rCh, gCh, bCh);
            const min = Math.min(rCh, gCh, bCh);
            const sat = max > 0 ? (max - min) / max : 0;
            const weight = (0.15 + sat * 2.2) * (relLum > 0.03 && relLum < 0.85 ? 1.0 : 0.25);
            wR += rCh * weight;
            wG += gCh * weight;
            wB += bCh * weight;
            wTotal += weight;
          }
        }
        if (pxCount > 0 && wTotal > 0) {
          const wallLuminance = lumSum / pxCount;
          const res = {
            rgb: [Math.round(wR / wTotal), Math.round(wG / wTotal), Math.round(wB / wTotal)],
            wallLuminance: Math.round(wallLuminance * 1000) / 1000,
          };
          lastWallSampleKey = sampleKey;
          cachedWallAccent = res;
          return res;
        }
      }
    }
  } catch {}
  return { rgb: null, wallLuminance: 0.12 };
}

/** Windows accent colour as [r,g,b]; Windows' default blue when unavailable. */
function readSystemAccentRgb() {
  try {
    const val = systemPreferences.getAccentColor();
    if (typeof val === 'string' && val.length >= 6) {
      return [
        parseInt(val.slice(0, 2), 16) || 0,
        parseInt(val.slice(2, 4), 16) || 120,
        parseInt(val.slice(4, 6), 16) || 212,
      ];
    }
  } catch {}
  return [0, 120, 212];
}

function getWindowsAccentInfo() {
  const sample = sampleWallpaperUnderWidget();
  const accentRgb = readSystemAccentRgb();
  // Text/highlight accent follows the wallpaper; the card tint of the 'accent' tone mixes the
  // Windows accent in, so changing the Windows accent colour is visible in the widget and the
  // tone cannot collapse into the neutral board on a dark wallpaper.
  const [r, g, b] = sample.rgb || accentRgb;
  const sr = Math.round(r + (255 - r) * 0.54);
  const sg = Math.round(g + (255 - g) * 0.54);
  const sb = Math.round(b + (255 - b) * 0.54);
  const [gr, gg, gb] = appearanceMath.accentGlassRgb(sample.rgb, accentRgb);
  const hex2 = n => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return {
    hex: `#${hex2(r)}${hex2(g)}${hex2(b)}`,
    softHex: `#${hex2(sr)}${hex2(sg)}${hex2(sb)}`,
    softRgb: `${sr}, ${sg}, ${sb}`,
    accentRgb: `${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}`,
    // The real Windows accent, not the softened wallpaper mix: the task handle, the add button
    // and the settings switches wear this so they follow the accent the user picked in Windows.
    winHex: `#${hex2(accentRgb[0])}${hex2(accentRgb[1])}${hex2(accentRgb[2])}`,
    winRgb: `${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}`,
    glassRgb: `${gr}, ${gg}, ${gb}`,
    wallLuminance: sample.wallLuminance,
    accentBgr: ((gb & 0xff) << 16) | ((gg & 0xff) << 8) | (gr & 0xff),
  };
}

/**
 * The slice of the desktop wallpaper under the widget, frozen into a JPEG once per wallpaper
 * change. widget.css blurs it inside the card, so the glass shows what is really behind the
 * widget without asking Windows for acrylic or mica (both of which go flat when the unfocused
 * widget is not the active window).
 */
function getWallpaperBackdrop(bounds = null) {
  const b = bounds || (mainWin && !mainWin.isDestroyed() ? mainWin.getBounds() : null);
  const disp = b ? screen.getDisplayMatching(b) : getTargetDisplay();
  const db = disp.bounds;
  const pad = getShadowPad();
  const cardX = b ? b.x + pad : db.x + db.width - 288 - CORNER_MARGIN;
  const cardY = b ? b.y + pad : db.y + CORNER_MARGIN;
  const offsetX = cardX - db.x;
  const offsetY = cardY - db.y;

  try {
    const tw = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper');
    if (fs.existsSync(tw)) {
      const st = fs.statSync(tw);
      const wallKey = `${st.mtimeMs}|${disp.id}|${db.width}x${db.height}`;
      if (!cachedWallBackdrop || cachedWallBackdrop.wallKey !== wallKey) {
        const img = nativeImage.createFromPath(tw);
        if (!img.isEmpty()) {
          const sz = img.getSize();
          const scale = Math.max(db.width / Math.max(1, sz.width), db.height / Math.max(1, sz.height));
          const scaledW = Math.max(1, Math.round(sz.width * scale));
          const scaledH = Math.max(1, Math.round(sz.height * scale));
          const cropX = Math.max(0, (scaledW - db.width) / 2);
          const cropY = Math.max(0, (scaledH - db.height) / 2);
          const dataUrl = 'data:image/jpeg;base64,' + img.resize({ width: scaledW, height: scaledH }).toJPEG(88).toString('base64');
          cachedWallBackdrop = { wallKey, dataUrl, scaledW, scaledH, cropX, cropY };
        }
      }
      if (cachedWallBackdrop) {
        return {
          wallKey: cachedWallBackdrop.wallKey,
          dataUrl: cachedWallBackdrop.dataUrl,
          metrics: {
            offsetX,
            offsetY,
            scaledW: cachedWallBackdrop.scaledW,
            scaledH: cachedWallBackdrop.scaledH,
            cropX: cachedWallBackdrop.cropX,
            cropY: cachedWallBackdrop.cropY,
          },
        };
      }
    }
  } catch {}
  return { wallKey: '', dataUrl: '', metrics: null };
}

/** Wallpaper keys for the widget state: the image only when the wallpaper changed. */
function buildWallpaperPayload() {
  const wb = getWallpaperBackdrop();
  const out = { wallMetrics: wb.metrics };
  if (wb.wallKey && wb.wallKey !== lastSentWallKey && wb.dataUrl) {
    lastSentWallKey = wb.wallKey;
    out.wallDataUrl = wb.dataUrl;
  }
  return out;
}

/**
 * The exe Windows must launch later. A portable build unpacks itself into a temp folder and runs
 * from there, so process.execPath is a copy that is gone after exit; electron-builder names the
 * real launcher in PORTABLE_EXECUTABLE_FILE.
 */
function launcherExePath() {
  const portable = process.env.PORTABLE_EXECUTABLE_FILE;
  if (portable && fs.existsSync(portable)) return portable;
  return process.execPath;
}

function getLoginItemOpenAtLogin() {
  try {
    if (!app.isPackaged) {
      return Boolean(app.getLoginItemSettings({ path: process.execPath, args: [app.getAppPath()] }).openAtLogin);
    }
    const exe = launcherExePath();
    if (app.getLoginItemSettings({ path: exe }).openAtLogin) return true;
    // A portable run cannot read the entry back through the API (the temp copy differs), so the
    // Windows Run value written for this exe is the truth.
    const cmd = installedAutoStartCommand();
    return Boolean(cmd && cmd.toLowerCase().includes(exe.toLowerCase()));
  } catch {
    return false;
  }
}

/**
 * First-run wizard bookkeeping. The wizard opens once on a fresh install; closing it any way
 * (finish or skip) drops the marker file so it never opens again. A user who already has a
 * settings.json from an older build is marked as done without seeing the wizard.
 */
function onboardingMarkerPath() {
  return path.join(app.getPath('userData'), 'onboarding.json');
}

function markOnboardingDone() {
  try {
    const file = onboardingMarkerPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ version: 1, doneAt: new Date().toISOString() }), 'utf8');
  } catch {}
}

function shouldShowOnboarding() {
  if (fs.existsSync(onboardingMarkerPath())) return false;
  if (fs.existsSync(getDataPaths().settingsFile)) {
    markOnboardingDone();
    return false;
  }
  return true;
}

/** Every key comes from src/settings-schema.js; only process state is added here. */
function getDefaultSettings() {
  return {
    ...settingsSchema.defaults(),
    schemaVersion: settingsSchema.SCHEMA_VERSION,
    startWithWindows: getLoginItemOpenAtLogin(),
  };
}

function getDataPaths() {
  const dir = app.getPath('userData');
  return {
    dir,
    settingsFile: path.join(dir, 'settings.json'),
    weatherCacheFile: path.join(dir, 'weather-cache.json'),
    workSessionFile: path.join(dir, 'work-session.json'),
  };
}

function getCustomNotificationsPath() {
  return path.join(app.getPath('userData'), 'custom-notifications.json');
}

function loadCustomNotifications() {
  try {
    const raw = JSON.parse(fs.readFileSync(getCustomNotificationsPath(), 'utf8'));
    const list = Array.isArray(raw?.notifications) ? raw.notifications : [];
    const now = getCityClock(new Date());
    return list
      .map(item => {
        try {
          const n = customNotifier.normalizeNotification(item, item);
          // A one-time reminder whose date has already passed no longer has a next run.
          if (n.repeat === 'once' && !customNotifier.nextOccurrence(n, now)) n.enabled = false;
          return n;
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

function saveCustomNotifications() {
  try {
    fs.mkdirSync(path.dirname(getCustomNotificationsPath()), { recursive: true });
    fs.writeFileSync(getCustomNotificationsPath(), JSON.stringify({ version: 1, notifications: customNotifications }, null, 2), 'utf8');
  } catch (error) {
    broadcastLog('custom notifications save failed :: ' + ((error && error.message) || error));
  }
}

/**
 * Encrypts sensitive strings strictly using Windows DPAPI via safeStorage.
 * Never falls back to plaintext base64 if safeStorage is unavailable.
 */
function encryptSecret(plain) {
  if (!plain) return '';
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return 'enc:' + safeStorage.encryptString(String(plain)).toString('base64');
    }
  } catch {}
  return '';
}

function decryptSecret(stored) {
  if (!stored || typeof stored !== 'string') return '';
  try {
    if (stored.startsWith('enc:') && safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(Buffer.from(stored.slice(4), 'base64'));
    }
  } catch {}
  return '';
}

function normalizeAzanOffsets(src) {
  return settingsSchema.normalizeAzanOffsets(src, settings?.azanOffsets);
}

function loadSettings() {
  const defaults = getDefaultSettings();
  const { settingsFile } = getDataPaths();
  try {
    if (!fs.existsSync(settingsFile)) return defaults;
    const parsed = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
    // Migration is pure and only reinterprets files written before schema 13, so a saved
    // 'matte' (or 'liquid') choice is preserved on every later load.
    const merged = settingsSchema.migrateSettings(parsed, defaults);
    merged.startWithWindows = getLoginItemOpenAtLogin();
    // Migrate a plaintext legacy ICS URL into an encrypted safeStorage entry.
    if (parsed.googleIcsUrl && !parsed.googleIcsUrlEnc) {
      const enc = encryptSecret(parsed.googleIcsUrl);
      if (enc) merged.googleIcsUrlEnc = enc;
    }
    delete merged.googleIcsUrl;
    return merged;
  } catch (error) {
    settingsStore.logError(settingsStore.logDirFor(settingsFile), 'failed to load settings.json', error);
    return defaults;
  }
}

function saveSettings() {
  const { settingsFile } = getDataPaths();
  const res = settingsStore.saveSettingsFile(settingsFile, settings);
  if (!res.ok) console.error('settings save failed; see logs/settings.log');
  return res.ok;
}

function getPublicSettings() {
  const oauthJson = decryptSecret(settings.googleOAuthEnc);
  let oauthEmail = settings.googleOAuthEmail || '';
  if (!oauthEmail && oauthJson) {
    try { oauthEmail = JSON.parse(oauthJson).email || ''; } catch {}
  }
  // Secrets are write-only: the settings page learns whether one is stored, never its value.
  const {
    googleClientSecretEnc, googleOAuthEnc, googleIcsUrlEnc,
    ...publicSettings
  } = settings;
  return {
    ...publicSettings,
    googleAuthExpired: Boolean(getGoogleAuth()?.invalid),
    safeStorageAvailable: safeStorage.isEncryptionAvailable(),
    secretFlags: {
      googleClientSecret: Boolean(googleClientSecretEnc),
      googleIcsUrl: Boolean(googleIcsUrlEnc),
    },
    googleOAuthEmail: oauthEmail,
    offsetSobh: settings.azanOffsets.sobh,
    offsetZuhr: settings.azanOffsets.zuhr,
    offsetMaghrib: settings.azanOffsets.maghrib,
    windowsAccent: getWindowsAccentInfo(),
    displays: screen.getAllDisplays().map((d, idx) => ({
      id: d.id,
      label: d.label || `نمایشگر ${LOGIC.fa(idx + 1)} (${d.bounds.width}×${d.bounds.height})`,
      primary: d.id === screen.getPrimaryDisplay().id,
    })),
  };
}

function loadWeatherCache() {
  try {
    const { weatherCacheFile } = getDataPaths();
    if (!fs.existsSync(weatherCacheFile)) return null;
    const entry = JSON.parse(fs.readFileSync(weatherCacheFile, 'utf8'));
    if (!entry?.data?.current) return null;
    const sameCity = entry.data.cityName === settings.cityName
      && Math.abs(entry.latitude - settings.latitude) < 0.05
      && Math.abs(entry.longitude - settings.longitude) < 0.05;
    if (!sameCity || Date.now() - entry.savedAt > 12 * 3600 * 1000) return null;
    return entry.data;
  } catch {
    return null;
  }
}

function saveWeatherCache(data) {
  try {
    const { dir, weatherCacheFile } = getDataPaths();
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(weatherCacheFile, JSON.stringify({
      latitude: settings.latitude,
      longitude: settings.longitude,
      savedAt: Date.now(),
      data,
    }), 'utf8');
  } catch {}
}

function getCityClock(now = new Date()) {
  const tz = cachedWeather?.timezone || undefined;
  return calendar.cityClock(tz, now);
}

// Bumped whenever the automatic start is computed differently, so a start stored by an older
// build is recomputed instead of keeping a wrong value for the rest of the day.
const WORK_SESSION_VERSION = 2;

/**
 * The workday does not start at a fixed clock time: it starts three minutes before the widget
 * loads (the user is already at the desk before the app appears). The first launch of the day
 * writes the value to disk and every later launch that day reuses it, so closing and reopening
 * the widget never moves the start time; only the next day replaces it.
 */
function readWorkSession() {
  try {
    const { workSessionFile } = getDataPaths();
    const saved = JSON.parse(fs.readFileSync(workSessionFile, 'utf8'));
    if (!saved || saved.v !== WORK_SESSION_VERSION) return null;
    return typeof saved.date === 'string' && Number.isFinite(Number(saved.start)) ? saved : null;
  } catch {
    return null;
  }
}

function saveWorkSession(session) {
  try {
    const { dir, workSessionFile } = getDataPaths();
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(workSessionFile, JSON.stringify(session), 'utf8');
  } catch {}
}

function ensureWorkSession(clock = getCityClock(new Date())) {
  // Same day: the start recorded by the first launch is final, no matter how often the widget
  // is closed and reopened.
  if (workSession && workSession.date === clock.isoDate) return workSession;
  const saved = readWorkSession();
  if (saved && saved.date === clock.isoDate) {
    workSession = {
      date: saved.date,
      start: Math.max(0, Math.min(1439, Math.round(Number(saved.start)))),
      v: WORK_SESSION_VERSION,
    };
    return workSession;
  }
  // Widget load − 3 minutes: the clock is read on the first state push, while the window is still
  // being prepared, so this is the moment the widget came up (not the moment Windows booted).
  const start = Math.max(0, Math.min(1439, Math.round(clock.min - 3)));
  workSession = { date: clock.isoDate, start, v: WORK_SESSION_VERSION };
  saveWorkSession(workSession);
  return workSession;
}

/**
 * Effective start/end of today. Start is automatic (widget load − 3 min, remembered for the day)
 * unless the user turns «workAutoStart» off, which falls back to the start time from settings.
 * The end is never configured: it is always exactly nine hours after the start.
 */
function workTimesFor(clock = getCityClock(new Date())) {
  const session = ensureWorkSession(clock);
  const manual = Number(settings?.workStart);
  const start = settings?.workAutoStart === false && Number.isFinite(manual) ? Math.round(manual) : session.start;
  const bounded = Math.max(0, Math.min(1439, start));
  return { start: bounded, end: Math.min(1439, bounded + 9 * 60) };
}

/**
 * Caches daily Azan times (including tomorrow's actual Sobh) per city day/method/offsets
 * so minute ticks and notifications never rebuild full renderer state payloads.
 */
function getCachedAzan(clock) {
  const tzHours = typeof cachedWeather?.utcOffsetHours === 'number'
    ? cachedWeather.utcOffsetHours
    : -(clock.date.getTimezoneOffset()) / 60;
  const offs = settings.azanOffsets || { sobh: 0, zuhr: 0, maghrib: 0 };
  const method = settings.azanMethod || 'tehran';
  const key = `${clock.isoDate}|${settings.latitude.toFixed(3)}|${settings.longitude.toFixed(3)}|${tzHours}|${method}|${offs.sobh}|${offs.zuhr}|${offs.maghrib}`;
  if (cachedAzan.cacheKey === key) return cachedAzan;

  const today = prayer.computeSunAndAzan(clock.date, settings.latitude, settings.longitude, tzHours, method, offs);
  const tomorrowDate = new Date(clock.date.getFullYear(), clock.date.getMonth(), clock.date.getDate() + 1, 12);
  const tomorrow = prayer.computeSunAndAzan(tomorrowDate, settings.latitude, settings.longitude, tzHours, method, offs);

  cachedAzan = {
    cacheKey: key,
    sr: today.sr,
    ss: today.ss,
    todayTimes: [
      ['sobh', 'صبح', today.sobh, azanColorFor('sobh')],
      ['zuhr', 'ظهر', today.zuhr, azanColorFor('zuhr')],
      ['maghrib', 'مغرب', today.maghrib, azanColorFor('maghrib')],
    ],
    tomorrowSobh: tomorrow.sobh,
  };
  return cachedAzan;
}

function buildStatePayload(now = new Date()) {
  const wx = cachedWeather;
  const clock = getCityClock(now);
  lastCityIsoDate = clock.isoDate;
  const workTimes = workTimesFor(clock);

  const todayInfo = calendar.getDateInfo(clock.date, clock.date, settings.weekendMode || 'thufri');
  const az = getCachedAzan(clock);
  const nextHol = calendar.getNextOfficialHoliday(clock.date, settings.weekendMode || 'thufri');

  let viewYear = todayInfo.year;
  let viewMonth = todayInfo.month + calMonthOffset;
  while (viewMonth > 12) { viewMonth -= 12; viewYear += 1; }
  while (viewMonth < 1) { viewMonth += 12; viewYear -= 1; }
  const gridCells = calendar.buildMonthGrid(viewYear, viewMonth, clock.date, settings.weekendMode || 'thufri');
  const eventsByDate = new Map();
  for (const ev of (googleState.allEvents || [])) {
    if (!ev?.startDate) continue;
    if (!eventsByDate.has(ev.startDate)) eventsByDate.set(ev.startDate, []);
    const clsInfo = calendarReminders.classifyCalendarEvent(ev.title, { allDay: ev.allDay });
    eventsByDate.get(ev.startDate).push({
      title: ev.title,
      time: ev.time || '',
      allDay: Boolean(ev.allDay),
      category: clsInfo.category,
      color: clsInfo.color,
    });
  }
  for (const cell of gridCells) {
    const list = eventsByDate.get(cell.isoDate);
    if (list && list.length) {
      cell.events = list;
    }
  }
  const viewYearRegistered = calendar.hasYear(viewYear);

  const forecastView = weather.buildForecastView(wx, clock, settings.weekendMode || 'thufri');
  // Developer mode swaps the live reading for a synthetic scene without touching cachedWeather.
  const weatherPreview = WEATHER_PREVIEWS[weatherPreviewMode] || null;
  const curAqi = weatherPreview ? weatherPreview.aqi : wx?.aqi?.usAqi;
  const hasAqi = typeof curAqi === 'number' && Number.isFinite(curAqi);
  const hasWeather = Boolean(weatherPreview || wx?.current);
  const fetchedAt = wx?.fetchedAt || null;
  const isWeatherStale = Boolean(fetchedAt && (Date.now() - fetchedAt > 90 * 60 * 1000));

  const weatherRaw = weatherPreview ? { ...weatherPreview } : hasWeather ? {
    t: wx.current.t,
    wmo: wx.current.wmo,
    w: wx.current.w,
    g: wx.current.g,
    p: wx.current.p,
    cc: wx.current.cc,
    vis: wx.current.vis,
    dust: wx.aqi?.dust ?? 0,
    aqi: hasAqi ? curAqi : 0,
  } : null;

  return {
    nowEpoch: now.getTime(),
    cityTimeZone: clock.timeZone,
    m: clock.min,
    sec: clock.sec,
    d: clock.dow,
    cityLat: settings.latitude,
    sr: az.sr,
    ss: az.ss,
    azTimes: az.todayTimes,
    tomorrowSobh: az.tomorrowSobh,
    hasWeather,
    weatherRaw,
    curTemp: hasWeather ? Math.round(weatherPreview ? weatherPreview.t : wx.current.t) : null,
    todayMin: hasWeather ? forecastView.todayMin : null,
    todayMax: hasWeather ? forecastView.todayMax : null,
    fetchedAt,
    isWeatherStale,
    aq: hasAqi ? curAqi : null,
    aqiSource: wx?.aqi?.source || null,
    hasAqi,
    persianDateText: `${todayInfo.dayName} ${calendar.toPersianDigits(todayInfo.day)} ${todayInfo.monthName}`,
    gregorianText: calendar.formatGregorianDate(clock.date),
    isOfficialHoliday: todayInfo.isOfficialHoliday,
    officialHolidayTitle: todayInfo.holidayTitle,
    monthTitle: `${calendar.PERSIAN_MONTHS[viewMonth]} ${calendar.toPersianDigits(viewYear)}`,
    monthGregorianSpan: calendar.getGregorianSpanLabel(viewYear, viewMonth),
    calendarYearMissingNotice: viewYearRegistered ? '' : 'تعطیلات رسمی این سال ثبت نشده',
    nextHolidayTitle: nextHol?.title || '—',
    nextHolidayDays: typeof nextHol?.daysRemaining === 'number' ? String(nextHol.daysRemaining) : '',
    calendarCells: gridCells,
    hourly: forecastView.hourlyUntil18,
    days: forecastView.upcomingDays,
    // Appearance / layout / font / section settings are projected from the schema, the only
    // place that decides what the renderer consumes.
    ...settingsSchema.payloadFor(settings),
    // Today's work session: start = the widget's first launch of the day − 3 min (persisted for the
    // day), end = start + 9 hours. These override the plain settings values the schema projects.
    workStart: workTimes.start,
    workEnd: workTimes.end,
    scroll: lastNeedsScroll,
    // Set by the developer-mode Azan test so the widget plays its Azan animation like a real Azan.
    // The key tells the renderer which prayer is being tested (label, colour and icon follow it).
    azanPreview: Date.now() < azanPreviewUntil,
    azanPreviewKey: Date.now() < azanPreviewUntil ? azanPreviewKey : '',
    // Green work-end look: the widget keeps its Azan animation in green for 5 minutes.
    workEndPulse: Date.now() < workEndPulseUntil,
    // Milk-white flight look on the widget.
    flightPulse: Date.now() < flightPulseUntil,
    // Google Calendar reminder on the same Azan row (blended Google-palette colours).
    calendarNotice: Date.now() < calendarNoticeUntil ? calendarNotice : null,
    // User-created notification on the same row, painted with its palette colour.
    customNotice: Date.now() < customNoticeUntil ? customNotice : null,
    // The settings page lets each prayer pick its colour; the renderer paints its own animation
    // with the same value the pulse overlay uses.
    azanColors: settings ? { ...(settings.azanColors || AZAN_COLORS) } : { ...AZAN_COLORS },
    flightNotifyEnabled: settings ? settings.notifyFlightEnabled !== false : true,
    ...buildWallpaperPayload(),
    windowsAccent: getWindowsAccentInfo(),
    googleEvents: buildWidgetGoogleEvents(googleState.allEvents, googleState.events, clock, now.getTime()),
    googleTasks: {
      ...googleTasksState,
      connected: Boolean(settings?.googleOAuthEnc),
    },
  };
}

function pushState() {
  if (!mainWin || mainWin.isDestroyed()) return;
  mainWin.webContents.send('widget:state', buildStatePayload(new Date()));
}

function applyWindowGlass() {
  if (!mainWin || mainWin.isDestroyed()) return;
  // The card paints its own glass (see widget.css), so Windows must not paint acrylic or mica
  // behind it: a native material turns into a flat sheet as soon as the widget loses focus.
  winGlass.applyNativeGlass(mainWin, { mode: 'none' });
}

// Resolves once the renderer reports the size it actually rendered. The window is created with a
// guessed height, then the card's real content height arrives from the renderer; resizing after
// the window is already visible made the card snap open on every launch (the lower half looked
// like it cracked open). Bounds are applied while it is still hidden instead.
let firstWidgetSizeResolve = null;
function waitForFirstWidgetSize(timeoutMs = 400) {
  return new Promise(resolve => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (firstWidgetSizeResolve === finish) firstWidgetSizeResolve = null;
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    firstWidgetSizeResolve = finish;
  });
}

function reanchorWindow(cardW = lastCardWidth, cardH = lastCardHeight) {
  if (!mainWin || mainWin.isDestroyed()) return;
  lastCardWidth = Math.max(200, Math.min(500, Math.ceil(cardW)));
  lastCardHeight = Math.max(100, Math.ceil(cardH));

  const pad = getShadowPad();
  const disp = getTargetDisplay();
  const wa = disp.workArea;
  const target = LOGIC.anchorTopRight(wa, lastCardWidth, lastCardHeight, CORNER_MARGIN);
  const scrollChanged = target.scroll !== lastNeedsScroll;
  lastNeedsScroll = target.scroll;

  let nextBounds;
  if (settings.lockPosition !== false) {
    nextBounds = {
      x: target.x - pad,
      y: target.y - pad,
      width: target.width + pad * 2,
      height: target.height + pad * 2,
    };
  } else {
    const cur = mainWin.getBounds();
    const curRightEdge = cur.x + cur.width;
    const width = target.width + pad * 2;
    const height = target.height + pad * 2;
    const clampedX = Math.max(wa.x - pad, Math.min(wa.x + wa.width + pad - width, curRightEdge - width));
    const clampedY = Math.max(wa.y - pad, Math.min(wa.y + wa.height + pad - height, cur.y));
    nextBounds = { x: Math.round(clampedX), y: Math.round(clampedY), width: Math.round(width), height: Math.round(height) };
  }

  const b = mainWin.getBounds();
  if (Math.abs(b.x - nextBounds.x) >= 1 || Math.abs(b.y - nextBounds.y) >= 1
      || Math.abs(b.width - nextBounds.width) >= 1 || Math.abs(b.height - nextBounds.height) >= 1) {
    mainWin.setBounds(nextBounds);
  }
  // The frosted wallpaper has to follow the card, otherwise it shows the wrong piece of desktop.
  const wb = getWallpaperBackdrop(nextBounds);
  if (wb.metrics && mainWin.webContents && !mainWin.webContents.isDestroyed()) {
    mainWin.webContents.send('widget:wall-pos', wb.metrics);
  }
  if (scrollChanged) pushState();
}

function initWeatherRefresher() {
  weatherRefresher = createWeatherRefresher(
    () => weather.fetchWeatherAndAqi(settings.cityName, settings.latitude, settings.longitude),
    data => {
      cachedWeather = data;
      saveWeatherCache(data);
      cachedAzan.cacheKey = '';
      pushState();
    },
    () => {
      pushState();
    }
  );
}

function refreshWeather() {
  if (!weatherRefresher) initWeatherRefresher();
  return weatherRefresher.run();
}

/** Developer-mode status snapshot: cached reading, backoff and which providers answered. */
function getWeatherStatus() {
  const wx = cachedWeather;
  const st = weatherRefresher && weatherRefresher.getStatus ? weatherRefresher.getStatus() : null;
  return {
    cityName: settings ? settings.cityName : '',
    latitude: settings ? settings.latitude : null,
    longitude: settings ? settings.longitude : null,
    preview: weatherPreviewMode || '',
    hasWeather: Boolean(wx?.current),
    temp: wx?.current?.t ?? null,
    aqi: wx?.aqi?.usAqi ?? null,
    aqiSource: wx?.aqi?.source || null,
    fetchedAt: wx?.fetchedAt || null,
    ageMinutes: wx?.fetchedAt ? Math.round((Date.now() - wx.fetchedAt) / 60000) : null,
    refreshMinutes: settings ? (settings.refreshMinutes || 15) : 0,
    inFlight: Boolean(st && st.inFlight),
    failures: Number(st && st.errorCount) || 0,
    nextDelayMs: Number(st && st.nextDelayMs) || 0,
    providers: ['api.open-meteo.com', 'air-quality-api.open-meteo.com', 'air.tehran.ir'],
  };
}

/** Keeps the widget's Azan animation running for 5 minutes after a developer-mode test. */
function setAzanPreview(on, key = '', push = true) {
  clearTimeout(azanPreviewTimer);
  azanPreviewTimer = null;
  azanPreviewUntil = on ? Date.now() + LOGIC.AZAN_SEQ.haloMs : 0;
  if (on && Object.prototype.hasOwnProperty.call(AZAN_LABELS, String(key))) azanPreviewKey = String(key);
  if (!on) azanPreviewKey = '';
  if (on) {
    azanPreviewTimer = setTimeout(() => {
      azanPreviewTimer = null;
      azanPreviewUntil = 0;
      azanPreviewKey = '';
      pushState();
    }, LOGIC.AZAN_SEQ.haloMs);
  }
  if (push) pushState();
}

function resetSequenceTimers() {
  clearTimeout(azanSeqTimer1);
  clearTimeout(azanSeqTimer2);
  clearTimeout(azanSeqTimer3);
  clearTimeout(elevationHoldTimer);
  azanSeqTimer1 = null;
  azanSeqTimer2 = null;
  azanSeqTimer3 = null;
  elevationHoldTimer = null;
  destroyPulseWindows();
  if (mainWin && !mainWin.isDestroyed()) {
    try { mainWin.webContents.executeJavaScript("delete document.documentElement.dataset.azanVanish").catch(() => {}); } catch {}
  }
}

function stopAzanPreview() {
  resetSequenceTimers();
  if (azanElevated) endAzanElevation();
  setWorkEndPulse(false, false);
  setFlightPulse(false, false);
  setAzanPreview(false);
  azanLog('dev: azan test stopped');
}

/** Green work-end look: on for haloMs (the same 5-minute window the Azan animation uses). */
function setWorkEndPulse(on, push = true) {
  clearTimeout(workEndPulseTimer);
  workEndPulseTimer = null;
  workEndPulseUntil = on ? Date.now() + LOGIC.AZAN_SEQ.haloMs : 0;
  if (on) {
    workEndPulseTimer = setTimeout(() => {
      workEndPulseTimer = null;
      workEndPulseUntil = 0;
      pushState();
    }, LOGIC.AZAN_SEQ.haloMs);
  }
  if (push) pushState();
}

/** Milk-white flight look: on for haloMs, like the Azan animation window. */
function setFlightPulse(on, push = true) {
  clearTimeout(flightPulseTimer);
  flightPulseTimer = null;
  flightPulseUntil = on ? Date.now() + LOGIC.AZAN_SEQ.haloMs : 0;
  if (on) {
    flightPulseTimer = setTimeout(() => {
      flightPulseTimer = null;
      flightPulseUntil = 0;
      pushState();
    }, LOGIC.AZAN_SEQ.haloMs);
  }
  if (push) pushState();
}

/** Normal working day for the configured weekend mode and official-holiday calendar. */
function isWorkingDay(clock) {
  try {
    if (LOGIC.isWeekend(clock.dow, settings.weekendMode || 'thufri')) return false;
    const info = calendar.getDateInfo(clock.date, clock.date, settings.weekendMode || 'thufri');
    return !(info && info.isOfficialHoliday);
  } catch {
    return false;
  }
}

/** The work-end reminder reuses the Azan sequence verbatim, with the green theme. */
function playWorkEndSequence(endMin) {
  azanLog(`work-end sequence start @ ${formatHmFa(endMin)}`);
  // Drop any running Azan preview or flight glow first: their keys would otherwise win in the
  // renderer instead of the green work-end look.
  setAzanPreview(false, '', false);
  setFlightPulse(false, false);
  // Glow first, so the widget is already green during its own 5-second elevated phase.
  setWorkEndPulse(true, false);
  playAzanMomentSequence('workend', WORK_END_LABEL, endMin, {
    color: WORK_END_COLOR,
    toastTitle: WORK_END_LABEL,
    toastBody: `۵ دقیقه تا پایان ساعت کاری · ساعت ${formatHmFa(endMin)}`,
  });
}

/**
 * Fires at workEnd - 5 minutes, once per day and only on working days. The widget stays green
 * for the next 5 minutes, exactly like the Azan window after a real Azan.
 */
function checkWorkEndPulse(now = new Date()) {
  if (!settings || settings.showWorkCounter === false || settings.notifyWorkEndEnabled === false) return;
  const clock = getCityClock(now);
  const { start, end } = workTimesFor(clock);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return;
  const triggerMin = end - 5;
  if (triggerMin < 0 || triggerMin <= start) return;
  if (clock.min !== triggerMin) return;
  if (!isWorkingDay(clock)) return;
  // Never stamp the green pulse over a real Azan that is still in its 5-minute window.
  if (LOGIC.azanState(clock.min, getCachedAzan(clock).todayTimes).active) return;
  const key = `${clock.isoDate}_workend`;
  if (key === lastWorkEndKey) return;
  lastWorkEndKey = key;
  const lateSec = clock.sec - triggerMin * 60;
  if (lateSec > 60) {
    azanLog(`work-end pulse skipped: ${lateSec}s late`);
    return;
  }
  playWorkEndSequence(end);
}

/**
 * Persisted bookkeeping for calendar reminders: which events have been seen, and which reminder
 * for them has already been delivered. Lives in userData next to the other widget state.
 */
function calendarReminderStatePath() {
  return path.join(app.getPath('userData'), 'calendar-reminders.json');
}

function loadCalendarReminderState() {
  try {
    const saved = JSON.parse(fs.readFileSync(calendarReminderStatePath(), 'utf8'));
    return saved && typeof saved === 'object' ? saved : null;
  } catch {
    return null;
  }
}

function saveCalendarReminderState() {
  if (!calendarReminderState) return;
  try {
    fs.mkdirSync(path.dirname(calendarReminderStatePath()), { recursive: true });
    fs.writeFileSync(calendarReminderStatePath(), JSON.stringify(calendarReminderState), 'utf8');
  } catch {}
}

/**
 * Shows the in-widget calendar notice on the Azan row for a minute. The colours come from the
 * pulse palette (blue → red → yellow → green) in src/widget.css.
 */
function showCalendarNotice(title, detail) {
  calendarNotice = { title, detail };
  calendarNoticeUntil = Date.now() + CALENDAR_NOTICE_MS;
  clearTimeout(calendarNoticeTimer);
  calendarNoticeTimer = setTimeout(() => {
    if (Date.now() < calendarNoticeUntil) return;
    calendarNoticeUntil = 0;
    calendarNotice = null;
    pushState();
  }, CALENDAR_NOTICE_MS + 250);
  pushState();
}

/** The widget line for a user-created notification, painted with its chosen palette colour. */
function showCustomNotice(title, detail, color, durationMs = CUSTOM_NOTICE_MS) {
  const ms = Math.max(1000, Number(durationMs) || CUSTOM_NOTICE_MS);
  customNotice = { title, detail, color };
  customNoticeUntil = Date.now() + ms;
  clearTimeout(customNoticeTimer);
  customNoticeTimer = setTimeout(() => {
    if (Date.now() < customNoticeUntil) return;
    customNoticeUntil = 0;
    customNotice = null;
    pushState();
  }, ms + 250);
  pushState();
}

/**
 * Delivers one user-created notification: the same text goes to the Windows toast and the widget
 * line, and the selected colour is used by both the widget line and the optional fullscreen pulse.
 */
function fireCustomNotification(notification) {
  if (!notification) return;
  const detail = notification.pulse ? 'یادآور سفارشی · همراه با پالس' : 'یادآور سفارشی';
  try {
    showDesktopToast(notification.text, detail);
  } catch (error) {
    broadcastLog('custom toast failed :: ' + ((error && error.message) || error));
  }
  showCustomNotice(notification.text, detail, notification.color);

  if (!notification.pulse) return;
  // A real Azan or active Azan/Flight sequence keeps its own fullscreen overlay; the toast and
  // widget line still arrive.
  let azanActive = false;
  try {
    const clock = getCityClock(new Date());
    azanActive = LOGIC.azanState(clock.min, getCachedAzan(clock).todayTimes).active;
  } catch {}
  if (azanActive || azanSeqTimer1 || azanSeqTimer3 || Date.now() < flightPulseUntil) {
    broadcastLog('custom pulse skipped: higher-priority sequence active');
    return;
  }
  try {
    clearTimeout(elevationHoldTimer);
    azanElevated = true;
    elevateWidgetForAzan();
    spawnFullscreenPulseOverlays('zuhr', notification.color, { kind: 'custom' });
    elevationHoldTimer = setTimeout(() => {
      elevationHoldTimer = null;
      try { endAzanElevation(); } catch {}
    }, LOGIC.AZAN_SEQ.pulseMs + 400);
  } catch (error) {
    broadcastLog('custom pulse failed :: ' + ((error && error.stack) || error));
  }
}

/** Minute tick: fires every enabled reminder that matches the current city date/time once. */
function checkCustomNotifications(now = new Date()) {
  if (!customNotifications.length) return;
  const clock = getCityClock(now);
  let changed = false;
  for (const notification of customNotifications) {
    if (!customNotifier.isDueOn(notification, clock)) continue;
    const key = `${notification.id}@${clock.isoDate}T${notification.time}`;
    if (notification.lastFiredKey === key) continue;
    notification.lastFiredKey = key;
    notification.lastFiredAt = now.getTime();
    if (notification.repeat === 'once') notification.enabled = false;
    changed = true;
    try {
      fireCustomNotification(notification);
    } catch (error) {
      broadcastLog('custom notification failed :: ' + ((error && error.stack) || error));
    }
  }
  if (changed) saveCustomNotifications();
}

/**
 * Plays the same fullscreen ring pulse as Azan, but with the Google palette from the supplied
 * pulse stylesheet (one colour per ring, blended edge glow).
 */
function playCalendarPulse() {
  if (azanSeqTimer1 || azanSeqTimer3 || Date.now() < flightPulseUntil) {
    azanLog('calendar pulse skipped: higher-priority sequence active');
    return;
  }
  clearTimeout(elevationHoldTimer);
  azanElevated = true;
  try { elevateWidgetForAzan(); } catch (error) { azanLog('calendar elevate failed :: ' + ((error && error.message) || error)); }
  try {
    spawnFullscreenPulseOverlays('calendar', '#4285f4', { kind: 'google' });
  } catch (error) { azanLog('calendar pulse failed :: ' + ((error && error.stack) || error)); }
  elevationHoldTimer = setTimeout(() => {
    elevationHoldTimer = null;
    try { endAzanElevation(); } catch {}
  }, LOGIC.AZAN_SEQ.pulseMs + 400);
}

/**
 * Runs on every sync and every minute tick. All reminders due in this pass are combined into a
 * single Windows toast and a single widget notice, so a startup catch-up never spams the user.
 */
function checkCalendarReminders(now = new Date()) {
  if (!settings || settings.notifyCalendarEnabled === false) return;
  if (!googleReminderEvents.length) return;
  const clock = getCityClock(now);
  const res = calendarReminders.collectDueReminders({
    state: calendarReminderState || loadCalendarReminderState(),
    events: googleReminderEvents,
    nowMs: now.getTime(),
    todayIso: clock.isoDate,
  });
  calendarReminderState = res.state;
  if (res.notices.length || res.firstRun) saveCalendarReminderState();
  if (!res.notices.length) return;

  const first = res.notices[0];
  const extra = res.notices.length - 1;
  const title = extra
    ? `${first.title} و ${calendar.toPersianDigits(extra)} یادآور دیگر`
    : first.title;
  const detail = extra ? 'یادآورهای تقویم گوگل' : first.detail;
  try {
          showDesktopToast(title, detail);
  } catch (error) {
    azanLog('calendar toast failed :: ' + ((error && error.message) || error));
  }
  showCalendarNotice(title, detail);

  // A real Azan keeps its own pulse; its 5-minute window must not be replaced by a calendar ring.
  try {
    const azanActive = LOGIC.azanState(clock.min, getCachedAzan(clock).todayTimes).active;
    if (!azanActive) playCalendarPulse();
  } catch (error) {
    azanLog('calendar pulse guard failed :: ' + ((error && error.message) || error));
  }
  pushState();
}

/**
 * Builds the widget's "تقویم گوگل امروز" list:
 * - Today's timed events: dimmed once their time passes, classified by icon/color.
 * - Today's all-day events: never dimmed on the day itself, classified by icon/color.
 * - Tomorrow's all-day events: shown one day early as "فردا: ..." in dimmed neutral style.
 */
function buildWidgetGoogleEvents(allEvents, icsFallbackEvents, clock, nowMs) {
  const source = Array.isArray(allEvents) && allEvents.length ? allEvents : null;
  if (!source) {
    // ICS fallback (today-only items without allDay/endMs metadata)
    return (icsFallbackEvents || []).map(ev => {
      const clsInfo = calendarReminders.classifyCalendarEvent(ev.title, { allDay: !ev.time });
      let dimmed = false;
      if (ev.time) {
        const [hh, mm] = String(ev.time).split(':').map(Number);
        if (Number.isFinite(hh) && Number.isFinite(mm)) {
          dimmed = (clock.hh * 60 + clock.mm) > (hh * 60 + mm);
        }
      }
      return {
        title: ev.title,
        time: ev.time || '',
        allDay: !ev.time,
        dimmed,
        isTomorrowAllDay: false,
        category: clsInfo.category,
        color: clsInfo.color,
      };
    });
  }

  const out = [];
  for (const ev of source) {
    if (!ev || !ev.title) continue;
    const days = calendarReminders.daysBetween(clock.isoDate, ev.startDate);
    if (days === 0) {
      const clsInfo = calendarReminders.classifyCalendarEvent(ev.title, { allDay: ev.allDay });
      const endOrStart = ev.endMs && ev.endMs > ev.startMs ? ev.endMs : ev.startMs;
      const dimmed = ev.allDay ? false : (Number.isFinite(endOrStart) && nowMs > endOrStart);
      out.push({
        id: ev.id || '',
        title: ev.title,
        time: ev.time || '',
        allDay: Boolean(ev.allDay),
        dimmed,
        isTomorrowAllDay: false,
        category: clsInfo.category,
        color: clsInfo.color,
        startMs: ev.startMs || 0,
      });
    } else if (days === 1 && ev.allDay) {
      const clsInfo = calendarReminders.classifyCalendarEvent(ev.title, { neutral: true });
      out.push({
        id: ev.id || '',
        title: ev.title,
        time: '',
        allDay: true,
        dimmed: true,
        isTomorrowAllDay: true,
        category: clsInfo.category,
        color: clsInfo.color,
        startMs: ev.startMs || 0,
      });
    }
  }

  // Sort: today's non-dimmed first, then today's dimmed timed, then tomorrow's all-day preview
  out.sort((a, b) => {
    if (a.isTomorrowAllDay !== b.isTomorrowAllDay) return a.isTomorrowAllDay ? 1 : -1;
    if (a.dimmed !== b.dimmed) return a.dimmed ? 1 : -1;
    return (a.startMs || 0) - (b.startMs || 0);
  });
  return out;
}

function getGoogleAuth() {
  const oauthRaw = decryptSecret(settings.googleOAuthEnc);
  if (!oauthRaw) return null;
  try { return JSON.parse(oauthRaw); } catch { return null; }
}

let taskLocalMetaCache = null;
function getTaskMetaFilePath() {
  return path.join(app.getPath('userData'), 'task-meta.json');
}
function loadTaskLocalMeta() {
  if (taskLocalMetaCache) return taskLocalMetaCache;
  try {
    const raw = fs.readFileSync(getTaskMetaFilePath(), 'utf8');
    const parsed = JSON.parse(raw);
    taskLocalMetaCache = parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    taskLocalMetaCache = {};
  }
  return taskLocalMetaCache;
}
function saveTaskLocalMeta(meta) {
  taskLocalMetaCache = meta && typeof meta === 'object' ? meta : {};
  try { fs.writeFileSync(getTaskMetaFilePath(), JSON.stringify(taskLocalMetaCache), 'utf8'); } catch {}
}
function setTaskLocalMeta(taskId, patch) {
  if (!taskId) return;
  const all = loadTaskLocalMeta();
  const prev = all[taskId] && typeof all[taskId] === 'object' ? all[taskId] : {};
  const next = { ...prev, ...patch };
  if (!next.tag && !next.reminderAt) delete all[taskId];
  else all[taskId] = next;
  saveTaskLocalMeta(all);
}
function mergeTaskLocalMeta(tasks) {
  const all = loadTaskLocalMeta();
  return (tasks || []).map(t => {
    const m = all[t.id];
    return {
      ...t,
      tag: m?.tag || null,
      reminderAt: m?.reminderAt || '',
    };
  });
}

function saveGoogleAuth(auth) {
  if (!auth) return;
  const enc = encryptSecret(JSON.stringify(auth));
  if (enc) {
    settings.googleOAuthEnc = enc;
    saveSettings();
  }
}

function isGoogleAuthExpired(err) {
  return Boolean(googleSync.isAuthExpiredError?.(err) || err?.code === 'GOOGLE_AUTH_EXPIRED');
}

/** Keeps the connected email/client but marks the revoked refresh token so we stop retrying. */
function markGoogleAuthExpired(auth) {
  if (!auth || auth.invalid) return;
  saveGoogleAuth({ ...auth, accessToken: '', expiresAt: 0, invalid: true });
}

function setGoogleAuthExpiredState(base) {
  googleTasksState = {
    ...(base || googleTasksState),
    connected: true,
    scopeMissing: false,
    authExpired: true,
    error: '',
  };
  saveGoogleTasksCache(googleTasksState);
  pushState();
  return googleTasksState;
}

function getGoogleTasksCachePath() {
  return path.join(app.getPath('userData'), 'google-tasks-cache.json');
}
function loadGoogleTasksCache() {
  try {
    const raw = fs.readFileSync(getGoogleTasksCachePath(), 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.tasks)) {
      return {
        connected: Boolean(settings?.googleOAuthEnc),
        scopeMissing: Boolean(parsed.scopeMissing),
        authExpired: Boolean(getGoogleAuth()?.invalid),
        lists: Array.isArray(parsed.lists) ? parsed.lists : [],
        activeListId: String(parsed.activeListId || '@default'),
        tasks: mergeTaskLocalMeta(parsed.tasks),
        error: '',
      };
    }
  } catch {}
  return { connected: Boolean(settings?.googleOAuthEnc), scopeMissing: false, authExpired: Boolean(getGoogleAuth()?.invalid), lists: [], activeListId: '@default', tasks: [], error: '' };
}
function saveGoogleTasksCache(state) {
  try {
    fs.writeFileSync(getGoogleTasksCachePath(), JSON.stringify({
      scopeMissing: Boolean(state?.scopeMissing),
      authExpired: Boolean(state?.authExpired),
      lists: Array.isArray(state?.lists) ? state.lists : [],
      activeListId: String(state?.activeListId || '@default'),
      tasks: Array.isArray(state?.tasks) ? state.tasks : [],
    }), 'utf8');
  } catch {}
}

async function syncGoogleTasks(preferredListId) {
  const auth = getGoogleAuth();
  if (!auth) {
    googleTasksState = { connected: false, scopeMissing: false, authExpired: false, lists: [], activeListId: '@default', tasks: [], error: '' };
    saveGoogleTasksCache(googleTasksState);
    pushState();
    return googleTasksState;
  }
  if (auth.invalid) {
    return setGoogleAuthExpiredState();
  }
  try {
    const listId = preferredListId || googleTasksState.activeListId || '@default';
    const res = await googleSync.fetchGoogleTasksData(auth, listId);
    if (res.auth) saveGoogleAuth(res.auth);
    googleTasksState = {
      connected: true,
      scopeMissing: Boolean(res.scopeMissing),
      authExpired: false,
      lists: res.lists || [],
      activeListId: res.activeListId || '@default',
      tasks: mergeTaskLocalMeta(res.tasks || []),
      error: '',
    };
    saveGoogleTasksCache(googleTasksState);
  } catch (e) {
    if (isGoogleAuthExpired(e)) {
      markGoogleAuthExpired(auth);
      return setGoogleAuthExpiredState();
    }
    googleTasksState = {
      ...googleTasksState,
      connected: true,
      error: e.message || 'خطا در همگام‌سازی تسک‌ها',
    };
  }
  pushState();
  return googleTasksState;
}

async function syncGoogleServices() {
  const clock = getCityClock(new Date());
  let events = [];
  let allEvents = [];
  let usedOAuthCalendar = false;
  let reminderEvents = null;
  const summaryParts = [];

  const auth = getGoogleAuth();
  if (auth) {
    if (auth.invalid) {
      setGoogleAuthExpiredState();
      summaryParts.push('اتصال گوگل منقضی شده است؛ دوباره وصل کنید.');
    } else {
      try {
        const res = await googleSync.fetchGoogleOAuthData(auth, new Date(), clock.timeZone);
        if (res.auth) saveGoogleAuth(res.auth);
        usedOAuthCalendar = true;
        if (Array.isArray(res.events)) {
          allEvents = res.events;
          reminderEvents = res.events;
          const todays = res.events.filter(ev => ev.startDate === clock.isoDate);
          events.push(...todays.map(ev => ({ title: ev.title, time: ev.time })));
          summaryParts.push(`تقویم: ${todays.length} رویداد`);
        }
        await syncGoogleTasks();
        if (!googleTasksState.scopeMissing && !googleTasksState.authExpired) {
          const activeCount = (googleTasksState.tasks || []).filter(t => !t.completed).length;
          summaryParts.push(`تسک: ${activeCount} فعال`);
        }
      } catch (e) {
        if (isGoogleAuthExpired(e)) {
          markGoogleAuthExpired(auth);
          setGoogleAuthExpiredState();
          summaryParts.push('اتصال گوگل منقضی شده است؛ دوباره وصل کنید.');
        } else {
          summaryParts.push(`خطای OAuth: ${e.message}`);
        }
      }
    }
  } else {
    googleTasksState = { connected: false, scopeMissing: false, authExpired: false, lists: [], activeListId: '@default', tasks: [], error: '' };
  }

  // Prefer official Google Calendar API when OAuth is connected
  const icsUrl = decryptSecret(settings.googleIcsUrlEnc);
  if (!usedOAuthCalendar && icsUrl) {
    try {
      const icsEvents = await googleSync.fetchCalendarIcsEvents(icsUrl, new Date(), clock.timeZone);
      events.push(...icsEvents);
      summaryParts.push(`تقویم ICS: ${icsEvents.length} رویداد`);
    } catch (e) {
      summaryParts.push(`خطای ICS: ${e.message}`);
    }
  }

  googleState = { events, allEvents };
  googleReminderEvents = reminderEvents || [];
  checkCalendarReminders(new Date());
  pushState();
  return { summary: summaryParts.length ? summaryParts.join(' · ') : 'سرویس گوگل تنظیم نشده است.' };
}


function scheduleWeatherInterval() {
  if (weatherIntervalId) clearInterval(weatherIntervalId);
  const mins = Math.max(1, Number(settings.refreshMinutes) || 5);
  weatherIntervalId = setInterval(() => refreshWeather(), mins * 60 * 1000);
}

function applyZOrderMode(mode) {
  settings.zOrderMode = mode;
  saveSettings();
  if (!mainWin || mainWin.isDestroyed() || azanElevated) return;
  if (mode === 'topmost') {
    winGlass.applyWidgetWindowFlags(mainWin, false);
    mainWin.setAlwaysOnTop(true, 'floating');
  } else {
    mainWin.setAlwaysOnTop(false);
    winGlass.sendToDesktopBottom(mainWin);
  }
}

function recoverFromMinimizeOrHide() {
  if (isQuitting || userHidden || !mainWin || mainWin.isDestroyed()) return;
  clearTimeout(minimizeRecoverTimer);
  minimizeRecoverTimer = setTimeout(() => {
    if (isQuitting || userHidden || !mainWin || mainWin.isDestroyed()) return;
    if (mainWin.isMinimized() || winGlass.isWindowMinimized(mainWin)) {
      mainWin.restore();
    }
    if (!mainWin.isVisible()) {
      mainWin.showInactive();
    }
    if (settings.zOrderMode !== 'topmost') {
      winGlass.ensureDesktopZOrder(mainWin);
    } else {
      applyZOrderMode(settings.zOrderMode);
    }
  }, 30);
}

function createTrayIcon() {
  const w = 32, h = 32;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    const rowStart = y * (w * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < w; x++) {
      const idx = rowStart + 1 + x * 4;
      const inBox = x >= 2 && x <= 29 && y >= 2 && y <= 29;
      if (!inBox) {
        raw[idx] = raw[idx + 1] = raw[idx + 2] = raw[idx + 3] = 0;
        continue;
      }
      const dx = x - 20, dy = y - 11;
      const sun = dx * dx + dy * dy <= 20;
      const cloud = ((x - 13) ** 2 / 49 + (y - 20) ** 2 / 16 <= 1) || ((x - 19) ** 2 / 25 + (y - 21) ** 2 / 12 <= 1);
      if (cloud) {
        raw[idx] = 244; raw[idx + 1] = 246; raw[idx + 2] = 250; raw[idx + 3] = 245;
      } else if (sun) {
        raw[idx] = 255; raw[idx + 1] = 217; raw[idx + 2] = 160; raw[idx + 3] = 255;
      } else {
        raw[idx] = 32; raw[idx + 1] = 44; raw[idx + 2] = 72; raw[idx + 3] = 255;
      }
    }
  }
  function crc32(buf) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i];
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xEDB88320 : 0);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const t = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crcBuf]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  return nativeImage.createFromBuffer(png);
}

function getMenuItems() {
  return [
    { id: 'settings', label: 'تنظیمات', icon: 'settings' },
    { id: 'refresh', label: 'بروزرسانی اطلاعات', icon: 'refresh' },
    { id: 'autostart', label: 'اجرای خودکار با ویندوز', type: 'checkbox', checked: Boolean(settings.startWithWindows) },
    { type: 'separator' },
    { id: 'quit', label: 'خروج', icon: 'quit', danger: true },
  ];
}

function closeMenuWindow() {
  if (menuWin && !menuWin.isDestroyed()) menuWin.hide();
}

async function showCustomMenu() {
  clearTimeout(menuBlurTimer);
  const cursor = screen.getCursorScreenPoint();
  const disp = screen.getDisplayNearestPoint(cursor);
  const wa = disp.workArea;
  const menuW = 220;
  const menuH = 180;
  const x = Math.max(wa.x + 6, Math.min(wa.x + wa.width - menuW - 6, cursor.x - menuW + 16));
  const y = Math.max(wa.y + 6, Math.min(wa.y + wa.height - menuH - 6, cursor.y > wa.y + wa.height / 2 ? cursor.y - menuH - 6 : cursor.y + 6));

  if (!menuWin || menuWin.isDestroyed()) {
    menuWin = new BrowserWindow({
      width: menuW,
      height: menuH,
      x,
      y,
      useContentSize: true,
      transparent: false,
      frame: false,
      hasShadow: false,
      resizable: true,
      maximizable: false,
      minimizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      icon: getWindowIcon(),
      show: false,
      backgroundColor: '#00000000',
      backgroundMaterial: 'acrylic',
      webPreferences: {
        preload: path.join(__dirname, 'menu-preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    menuWin.on('blur', () => {
      clearTimeout(menuBlurTimer);
      menuBlurTimer = setTimeout(() => closeMenuWindow(), 120);
    });
    menuWin.on('closed', () => { menuWin = null; });
    await menuWin.loadFile(path.join(__dirname, 'src', 'menu.html'));
  }

  const waitForMenuHeight = () => new Promise(resolve => {
    let settled = false;
    const onH = (ev, h) => {
      if (settled || !menuWin || menuWin.isDestroyed() || ev.sender !== menuWin.webContents) return;
      settled = true;
      clearTimeout(timer);
      resolve(Number(h) || 0);
    };
    const timer = setTimeout(async () => {
      if (settled) return;
      settled = true;
      ipcMain.removeListener('menu:height', onH);
      // The menu can be gone by now; optional chaining plus a try block keeps the timeout from
      // rejecting with "undefined.catch" and leaving an unhandled promise.
      let fallbackH = 0;
      try {
        fallbackH = await menuWin?.webContents?.executeJavaScript("Math.ceil(Math.max(document.getElementById('menu')?.scrollHeight || 0, document.getElementById('menu')?.getBoundingClientRect().height || 0)) + 2");
      } catch {}
      resolve(Number(fallbackH) || menuH);
    }, 250);
    ipcMain.once('menu:height', onH);
  });

  const accent = getWindowsAccentInfo();
  const heightPromise = waitForMenuHeight();
  menuWin.webContents.send('menu:init', { items: getMenuItems(), accent });
  const measuredH = await heightPromise;
  const contentH = Math.max(120, measuredH || menuH);
  const finalY = Math.max(wa.y + 6, Math.min(wa.y + wa.height - contentH - 6, cursor.y > wa.y + wa.height / 2 ? cursor.y - contentH - 6 : cursor.y + 6));
  menuWin.setBounds({ x: Math.round(x), y: Math.round(finalY), width: menuW, height: contentH });
  winGlass.applyNativeGlass(menuWin, { mode: 'acrylic', cornerMode: 'round', accentBgr: accent.accentBgr, useSystemMaterial: true });
  menuWin.show();
  menuWin.focus();
}

function handleMenuAction(id) {
  clearTimeout(menuBlurTimer);
  closeMenuWindow();
  if (id === 'settings') openSettingsWindow();
  else if (id === 'refresh') { refreshWeather(); syncGoogleServices(); }
  else if (id === 'autostart') {
    settings.startWithWindows = !settings.startWithWindows;
    applyLoginItem(settings.startWithWindows);
    saveSettings();
  } else if (id === 'quit') { isQuitting = true; app.quit(); }
}

function resetPosition() {
  settings.lockPosition = true;
  saveSettings();
  reanchorWindow();
}

function openSettingsWindow() {
  if (settingsWin && !settingsWin.isDestroyed()) {
    if (settingsWin.isMinimized()) settingsWin.restore();
    settingsWin.show();
    settingsWin.moveTop();
    settingsWin.focus();
    return;
  }
  let shown = false;
  settingsWin = new BrowserWindow({
    width: 720,
    height: 560,
    useContentSize: true,
    transparent: false,
    frame: false,
    hasShadow: false,
    resizable: false,
    skipTaskbar: false,
    alwaysOnTop: true,
    icon: getWindowIcon(),
    show: false,
    backgroundColor: '#00000000',
    backgroundMaterial: 'mica',
    webPreferences: {
      preload: path.join(__dirname, 'settings-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  if (process.platform === 'win32' && typeof settingsWin.setAppDetails === 'function') {
    try {
      const iconPath = getWindowIconPath();
      const relaunchCmd = app.isPackaged ? `"${launcherExePath()}"` : `"${process.execPath}" "${app.getAppPath()}"`;
      settingsWin.setAppDetails({
        appId: APP_USER_MODEL_ID,
        appIconPath: iconPath,
        appIconIndex: 0,
        relaunchCommand: relaunchCmd,
        relaunchDisplayName: APP_DISPLAY_NAME,
      });
    } catch {}
  }
  const revealSettings = () => {
    if (shown || !settingsWin || settingsWin.isDestroyed()) return;
    shown = true;
    const accent = getWindowsAccentInfo();
    winGlass.applyNativeGlass(settingsWin, { mode: 'acrylic', cornerMode: 'round', tone: 'neutral', accentBgr: accent.accentBgr, useSystemMaterial: true });
    try {
      const iconPath = getWindowIconPath();
      settingsWin.setIcon(getWindowIcon());
      if (process.platform === 'win32' && typeof settingsWin.setAppDetails === 'function') {
        settingsWin.setAppDetails({
          appId: APP_USER_MODEL_ID,
          appIconPath: iconPath,
          appIconIndex: 0,
          relaunchDisplayName: APP_DISPLAY_NAME,
        });
      }
    } catch {}
    settingsWin.show();
    settingsWin.moveTop();
    settingsWin.focus();
  };
  settingsWin.loadFile(path.join(__dirname, 'src', 'settings.html'));
  settingsWin.once('ready-to-show', revealSettings);
  setTimeout(revealSettings, 400);
  settingsWin.on('closed', () => { settingsWin = null; });
}

function openWizardWindow() {
  if (wizardWin && !wizardWin.isDestroyed()) {
    wizardWin.show();
    wizardWin.moveTop();
    wizardWin.focus();
    return;
  }
  let shown = false;
  wizardWin = new BrowserWindow({
    width: 640,
    height: 600,
    useContentSize: true,
    transparent: false,
    frame: false,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    skipTaskbar: false,
    alwaysOnTop: true,
    icon: getWindowIcon(),
    show: false,
    backgroundColor: '#00000000',
    backgroundMaterial: 'mica',
    webPreferences: {
      preload: path.join(__dirname, 'wizard-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  if (process.platform === 'win32' && typeof wizardWin.setAppDetails === 'function') {
    try {
      const iconPath = getWindowIconPath();
      const relaunchCmd = app.isPackaged ? `"${launcherExePath()}"` : `"${process.execPath}" "${app.getAppPath()}"`;
      wizardWin.setAppDetails({
        appId: APP_USER_MODEL_ID,
        appIconPath: iconPath,
        appIconIndex: 0,
        relaunchCommand: relaunchCmd,
        relaunchDisplayName: APP_DISPLAY_NAME,
      });
    } catch {}
  }
  const revealWizard = () => {
    if (shown || !wizardWin || wizardWin.isDestroyed()) return;
    shown = true;
    const accent = getWindowsAccentInfo();
    winGlass.applyNativeGlass(wizardWin, { mode: 'acrylic', cornerMode: 'round', tone: 'neutral', accentBgr: accent.accentBgr, useSystemMaterial: true });
    try {
      wizardWin.setIcon(getWindowIcon());
    } catch {}
    wizardWin.show();
    wizardWin.moveTop();
    wizardWin.focus();
  };
  wizardWin.loadFile(path.join(__dirname, 'src', 'wizard.html'));
  wizardWin.once('ready-to-show', revealWizard);
  setTimeout(revealWizard, 400);
  wizardWin.on('closed', () => {
    wizardWin = null;
    markOnboardingDone();
  });
}

async function createMainWindow() {
  const pad = getShadowPad();
  const disp = getTargetDisplay();
  const initialCardW = Math.max(220, Math.min(460, Number(settings.widgetWidth) || 288));
  const initialCardH = lastCardHeight || 210;
  const target = LOGIC.anchorTopRight(disp.workArea, initialCardW, initialCardH, CORNER_MARGIN);
  lastCardWidth = target.width;
  lastCardHeight = target.height;

  const win = new BrowserWindow({
    width: target.width + pad * 2,
    height: target.height + pad * 2,
    x: target.x - pad,
    y: target.y - pad,
    useContentSize: true,
    // Transparent, because the card paints its own glass over the real desktop instead of asking
    // Windows for an acrylic or mica backdrop.
    transparent: true,
    frame: false,
    thickFrame: false,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: true,
    icon: getWindowIcon(),
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  mainWin = win;

  win.loadFile(path.join(__dirname, 'src', 'widget.html'));

  win.once('ready-to-show', async () => {
    if (mainWin !== win || win.isDestroyed()) return;
    winGlass.applyWidgetWindowFlags(win, settings.zOrderMode !== 'topmost');
    reanchorWindow(lastCardWidth, lastCardHeight);
    pushState();
    applyZOrderMode(settings.zOrderMode);
    // Wait for the renderer's measured height while still hidden, so the window is revealed at
    // its final size instead of snapping open after the first resize.
    await waitForFirstWidgetSize();
    if (mainWin !== win || win.isDestroyed()) return;
    applyWindowGlass();
    win.showInactive();
    refreshWeather();
    syncGoogleServices();
  });

  win.on('minimize', () => recoverFromMinimizeOrHide());
  win.on('hide', () => recoverFromMinimizeOrHide());

  win.on('close', e => {
    if (!isQuitting && mainWin === win) {
      e.preventDefault();
      userHidden = true;
      win.hide();
      win.webContents.send('widget:paused', true);
    }
  });

  // Windows drops the system acrylic when the card loses activation (it renders as a flat dark
  // tint until the widget is clicked again) and occasionally right after it is revealed, so the
  // material is re-applied on those transitions.
  win.on('show', () => applyWindowGlass());

  win.on('focus', () => {
    applyWindowGlass();
    if (mainWin === win && settings.zOrderMode !== 'topmost' && !azanElevated) {
      winGlass.sendToDesktopBottom(win);
    }
  });

  win.on('blur', () => {
    applyWindowGlass();
    if (mainWin === win && settings.zOrderMode !== 'topmost' && !azanElevated) {
      winGlass.sendToDesktopBottom(win);
    }
  });

  const onPosSettled = () => {
    if (mainWin !== win || win.isDestroyed()) return;
    clearTimeout(dragRestoreTimer);
    dragRestoreTimer = setTimeout(() => {
      if (mainWin !== win || win.isDestroyed()) return;
      if (settings.zOrderMode !== 'topmost' && !azanElevated) winGlass.sendToDesktopBottom(win);
      const [px, py] = win.getPosition();
      settings.x = px;
      settings.y = py;
      saveSettings();
    }, 150);
  };
  win.on('move', onPosSettled);
  win.on('moved', onPosSettled);
}

function formatHmFa(mins) {
  const m = ((mins % 1440) + 1440) % 1440;
  const h = String(Math.floor(m / 60)).padStart(2, '0');
  const mn = String(m % 60).padStart(2, '0');
  return calendar.toPersianDigits(`${h}:${mn}`);
}

/**
 * Registers (or removes) the app in Windows' startup list with the same identity Windows shows in
 * Task Manager: the packaged exe, or — while developing — electron.exe pointed at this folder.
 */
/** Reads the Windows auto-start command for this app's AppUserModelID, or '' when it is absent. */
function installedAutoStartCommand() {
  try {
    const out = execFileSync(
      'reg.exe',
      ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', APP_USER_MODEL_ID],
      { encoding: 'utf8', windowsHide: true, timeout: 4000 }
    );
    const line = out.split(/\r?\n/).find(row => row.includes('REG_SZ')) || '';
    return line.replace(/^.*REG_SZ\s+/, '').trim();
  } catch {
    return '';
  }
}

function applyLoginItem(openAtLogin) {
  // Windows must boot an exe that still exists at the next login: the portable launcher for a
  // packaged portable build, the unpacked exe for a dev run, never the temp copy of a portable
  // run — that path is deleted on exit, so Windows started nothing and auto-start looked broken.
  if (app.isPackaged) {
    const exe = launcherExePath();
    if (openAtLogin) appIdentity.syncAutoStartRegistryIfChanged({ targetExePath: exe, execFn: execFileSync });
    app.setLoginItemSettings({ openAtLogin, path: exe, args: [] });
    return;
  }
  const packagedExe = path.join(__dirname, 'dist', 'win-unpacked', `${APP_DISPLAY_NAME}.exe`);
  if (fs.existsSync(packagedExe)) {
    if (openAtLogin) appIdentity.syncAutoStartRegistryIfChanged({ targetExePath: packagedExe, execFn: execFileSync });
    app.setLoginItemSettings({ openAtLogin, path: packagedExe, args: [] });
    return;
  }
  app.setLoginItemSettings({ openAtLogin, path: process.execPath, args: [app.getAppPath()] });
}

/**
 * Windows takes a toast's app name from the Start Menu shortcut whose AppUserModelID matches, so
 * without one every notification is headed "Electron". Creating the shortcut once is enough for
 * Windows to use APP_DISPLAY_NAME from then on.
 */
/**
 * Copies the packaged icon to a real file: the Windows shell cannot read a path inside app.asar.
 */
function ensureToastIdentity() {
  const res = appIdentity.ensureToastRegistryIdentity({
    userDataDir: app.getPath('userData'),
    iconIcoPath: APP_ICON_ICO,
    iconPngPath: APP_ICON_PNG,
    displayName: APP_DISPLAY_NAME,
    appUserModelId: APP_USER_MODEL_ID,
    execFn: execFileSync,
  });
  extractedToastIconIco = res.iconIco;
  extractedToastIconPng = res.iconPng;
  if (res.updated) cachedWindowIcon = null;
}

function ensureStartMenuShortcut() {
  if (process.platform !== 'win32') return;
  try {
    const dir = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs');
    const lnk = path.join(dir, `${APP_DISPLAY_NAME}.lnk`);
    fs.mkdirSync(dir, { recursive: true });
    // Rewritten on every launch: Windows caches the toast header name and icon per
    // AppUserModelId from this shortcut, and a stale one kept showing "Electron".
    shell.writeShortcutLink(lnk, fs.existsSync(lnk) ? 'replace' : 'create', {
      // A packaged build launches itself; only a dev Electron needs the app folder as an argument,
      // otherwise Windows lists this shortcut as "Electron" with the Electron icon.
      // A portable run lives in a temp folder that disappears, so the shortcut points at the
      // launcher the user keeps; otherwise it stops working after the first run.
      target: app.isPackaged ? launcherExePath() : process.execPath,
      args: app.isPackaged ? '' : `"${app.getAppPath()}"`,
      cwd: app.isPackaged ? path.dirname(launcherExePath()) : app.getAppPath(),
      description: APP_DISPLAY_NAME,
      // Windows' shell cannot read an icon inside app.asar, so a packaged shortcut uses the icon
      // embedded in the exe itself (otherwise it falls back to the Electron icon).
      icon: app.isPackaged ? launcherExePath() : (fs.existsSync(APP_ICON_ICO) ? APP_ICON_ICO : process.execPath),
      iconIndex: 0,
      appUserModelId: APP_USER_MODEL_ID,
    });
  } catch {}
}

/**
 * Appends a line to <userData>/logs/azan.log. The Azan sequence runs in a hidden app, so without
 * this a missed pulse leaves no trace at all. Never throws.
 */
function azanLog(message) {
  try {
    const dir = path.join(app.getPath('userData'), 'logs');
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, 'azan.log'), `${new Date().toISOString()} ${message}\n`, 'utf8');
  } catch {}
}

/**
 * Shows one Windows toast for a widget reminder.
 */
function showDesktopToast(title, body) {
  // Prefer the toast pipeline: Windows resolves its header (name + icon) from the Start Menu
  // shortcut registered for this AppUserModelID instead of the legacy tray balloon owner.
  if (Notification.isSupported()) {
    try {
      new Notification({ title, body, icon: getToastNotificationIcon() }).show();
      return;
    } catch {}
  }
  if (process.platform === 'win32' && tray && !tray.isDestroyed()) {
    try {
      tray.displayBalloon({ iconType: 'info', title, content: body });
    } catch {}
  }
}

/**
 * Appends a line to <userData>/logs/broadcast.log. The announcement stream runs in the background,
 * so a dropped connection or a malformed message would otherwise leave no trace. Never throws.
 */
function broadcastLog(message) {
  try {
    const dir = path.join(app.getPath('userData'), 'logs');
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, 'broadcast.log'), `${new Date().toISOString()} ${message}\n`, 'utf8');
  } catch {}
}

/**
 * Shows one manual announcement: always a desktop toast, plus the Azan-style pulse when requested.
 * The pulse reuses the Azan elevation so the widget joins it above other windows, then drops back.
 */
function showAnnouncement(ann) {
  // A flight alarm looks nothing like a text announcement: white pulse, plane animation, and the
  // widget's own Azan-style line instead of a toast. A copy that published it already played it.
  if (ann.flight) {
    if (settings?.notifyFlightEnabled === false) {
      broadcastLog('flight ignored: disabled in settings');
      return;
    }
    if (ann.id && ann.id === lastOwnFlightId) return;
    if (Date.now() < ownFlightSuppressUntil) {
      broadcastLog('flight echo ignored (own click)');
      return;
    }
    broadcastLog(`flight received (${ann.id || 'no-id'})`);
    playFlightSequence();
    return;
  }
  broadcastLog(`showing: ${ann.title} — ${ann.body}`);
  try {
    showDesktopToast(ann.title, ann.body);
  } catch (error) {
    broadcastLog('toast failed :: ' + ((error && error.message) || error));
  }
  if (!ann.pulse) return;
  try {
    resetSequenceTimers();
    azanElevated = true;
    elevateWidgetForAzan();
    spawnFullscreenPulseOverlays('zuhr', ann.color || AZAN_COLORS.zuhr);
    elevationHoldTimer = setTimeout(() => {
      elevationHoldTimer = null;
      try { endAzanElevation(); } catch {}
    }, LOGIC.AZAN_SEQ.pulseMs + 400);
  } catch (error) {
    broadcastLog('pulse failed :: ' + ((error && error.stack) || error));
  }
}

function startBroadcastAnnouncements() {
  const client = broadcast.createBroadcastClient({
    statePath: path.join(app.getPath('userData'), 'broadcast-state.json'),
    onAnnouncement: showAnnouncement,
    log: broadcastLog,
  });
  client.start();
  broadcastLog(`listening on ${client.topic}`);
  return client;
}

/**
 * Plays the flight alarm locally: milk-white full-screen pulse with the plane animation, the
 * widget lifted above other windows, and its Azan-style line for the next 5 minutes.
 */
/**
 * Builds the query parameters for the built-in flight overlay (azan key, weather numbers, day,
 * date), so the widget's prayer time, weather, and occasions stay in sync with it.
 */
function flightOverlayQuery() {
  const clock = getCityClock(new Date());
  const az = getCachedAzan(clock);
  const activePreviewKey = Date.now() < azanPreviewUntil && azanPreviewKey && AZAN_LABELS[azanPreviewKey] ? azanPreviewKey : '';
  // Use the most recent Azan that has already passed (before Sobh -> yesterday's Maghrib).
  const passedAzan = [...az.todayTimes].reverse().find(a => a[2] <= clock.min);
  const lastAzanKey = passedAzan ? passedAzan[0] : (az.todayTimes[az.todayTimes.length - 1]?.[0] || 'maghrib');
  const azanKey = activePreviewKey || lastAzanKey || 'zuhr';

  const parts = String(clock.isoDate || '').split('-').map(Number);
  const dayNum = parts.length === 3 && parts.every(Number.isFinite)
    ? Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000)
    : Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);

  const step = flightVariantOffset++;
  const baseV = dayNum * 7 + (azanKey === 'zuhr' ? 0 : azanKey === 'maghrib' ? 13 : 3);
  const baseCh = dayNum + (azanKey === 'zuhr' ? 0 : azanKey === 'maghrib' ? 3 : 5);
  const baseAtm = ((dayNum * 3 + 5) % 13 + 13) % 13;

  const q = {
    azan: azanKey,
    lat: String(settings.latitude),
    day: String(dayNum),
    date: clock.isoDate,
    v: String(baseV + step),
    ch: String(baseCh + step),
    atm: String((baseAtm + step) % 13),
  };

  const weatherPreview = WEATHER_PREVIEWS[weatherPreviewMode] || null;
  const wx = cachedWeather;
  if (weatherPreview) {
    for (const k of ['t', 'wmo', 'w', 'g', 'p', 'cc', 'vis', 'dust', 'aqi']) {
      const v = weatherPreview[k];
      if (Number.isFinite(v)) q[k] = String(v);
    }
  } else {
    if (wx && wx.current) {
      for (const k of ['t', 'wmo', 'w', 'g', 'p', 'cc', 'vis']) {
        const v = wx.current[k];
        if (Number.isFinite(v)) q[k] = String(v);
      }
    }
    const dust = wx && wx.aqi ? wx.aqi.dust : null;
    if (Number.isFinite(dust)) q.dust = String(dust);
    const aqi = wx && wx.aqi ? (wx.aqi.usAqi ?? wx.aqi.aqi ?? wx.aqi.value) : null;
    if (Number.isFinite(aqi)) q.aqi = String(aqi);
  }
  return q;
}

/**
 * Spawns click-through transparent fullscreen overlays running the built-in src/flight-overlay.html
 * above all windows, without any background.
 */
async function captureScreenBackdrops(displays) {
  const map = new Map();
  try {
    const maxW = Math.max(480, ...displays.map(d => Math.round(d.bounds.width * 0.25)));
    const maxH = Math.max(270, ...displays.map(d => Math.round(d.bounds.height * 0.25)));
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: maxW, height: maxH },
    });
    for (let i = 0; i < displays.length; i++) {
      const d = displays[i];
      const match = sources.find(s => String(s.display_id) === String(d.id)) || sources[i] || sources[0];
      if (match && match.thumbnail && !match.thumbnail.isEmpty()) {
        map.set(d.id, match.thumbnail.toDataURL());
      }
    }
  } catch (error) {
    azanLog('flight backdrop capture failed :: ' + ((error && error.message) || error));
  }
  return map;
}

/**
 * Spawns click-through transparent fullscreen overlays running the built-in src/flight-overlay.html
 * above all windows (including the taskbar), without any browser window.
 */
async function spawnFlightPageOverlays(preCapturedPromise = null) {
  try {
    const query = flightOverlayQuery();
    const displays = screen.getAllDisplays();
    const screenBgByDisplayId = preCapturedPromise
      ? await preCapturedPromise
      : await captureScreenBackdrops(displays);

    destroyPulseWindows();

    let teardownArmed = false;
    const armTeardown = () => {
      if (teardownArmed) return;
      teardownArmed = true;
      clearTimeout(azanSeqTimer2);
      azanSeqTimer2 = setTimeout(() => destroyPulseWindows(), FLIGHT_FULL_MS);
    };

    for (const disp of displays) {
      const db = disp.bounds;
      const bgDataUrl = screenBgByDisplayId.get(disp.id) || '';
      const pw = new BrowserWindow({
        x: db.x,
        y: db.y,
        width: db.width,
        height: db.height,
        frame: false,
        transparent: true,
        focusable: false,
        skipTaskbar: true,
        hasShadow: false,
        resizable: false,
        show: false,
        backgroundColor: '#00000000',
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
        },
      });
      pw.setAlwaysOnTop(true, 'screen-saver');
      pw.setIgnoreMouseEvents(true);

      let revealed = false;
      const reveal = async () => {
        if (revealed || pw.isDestroyed()) return;
        revealed = true;
        if (bgDataUrl) {
          try {
            await pw.webContents.executeJavaScript(`window.setFlightBg && window.setFlightBg(${JSON.stringify(bgDataUrl)})`);
          } catch {}
        }
        if (pw.isDestroyed()) return;
        pw.showInactive();
        pw.setBounds(db);
        pw.setAlwaysOnTop(true, 'screen-saver');
        pw.moveTop();
        armTeardown();
        setTimeout(() => {
          if (pw.isDestroyed()) return;
          pw.setAlwaysOnTop(true, 'screen-saver');
          pw.moveTop();
          try { azanLog(`flight overlay shown: visible=${pw.isVisible()} onTop=${pw.isAlwaysOnTop()}`); } catch {}
        }, 60);
      };
      pw.webContents.once('did-finish-load', reveal);
      setTimeout(reveal, 500);

      pw.loadFile(path.join(__dirname, 'src', 'flight-overlay.html'), { query })
        .catch(error => azanLog('flight overlay load failed :: ' + ((error && error.message) || error)));
      pulseWins.push(pw);
    }

    setTimeout(armTeardown, 700);
    return true;
  } catch (error) {
    azanLog('flight overlay failed :: ' + ((error && error.message) || error));
    return false;
  }
}

function playFlightSequence(force = false, opts = {}) {
  const showToast = opts.toast !== false;
  const full = Boolean(opts.full);
  if (!force && settings?.notifyFlightEnabled === false) {
    azanLog('flight sequence skipped: disabled in settings');
    return;
  }
  azanLog(`flight sequence start (${full ? 'full' : 'pulse'})`);
  resetSequenceTimers();

  // Capture the screen backdrop BEFORE elevating the widget so the elevated widget itself is
  // not baked into the blurred background screenshot.
  const preCapturedBackdrop = full ? captureScreenBackdrops(screen.getAllDisplays()) : null;
  const startElevation = () => {
    try { elevateWidgetForAzan(); } catch (error) { azanLog('flight elevate failed :: ' + ((error && error.message) || error)); }
  };
  if (preCapturedBackdrop) {
    preCapturedBackdrop.then(startElevation, startElevation);
  } else {
    startElevation();
  }

  // A running Azan preview / work-end glow would win in the renderer, so clear them first.
  setAzanPreview(false, '', false);
  setWorkEndPulse(false, false);
  setFlightPulse(true, false);
  pushState();
  try {
    if (showToast && settings.notifyAzanEnabled) showDesktopToast(FLIGHT_TEXT, 'اعلام آماده‌ی پرواز');
  } catch (error) { azanLog('flight toast failed :: ' + ((error && error.message) || error)); }

  // Half of the Azan widget phase (2.5s) before launching either the pulse (single-click) or the
  // full frosted flight overlay (double-click), then return the widget cleanly to its layer.
  const delayMs = Math.round(LOGIC.AZAN_SEQ.widgetMs / 2);
  azanElevated = true;
  azanSeqTimer1 = setTimeout(async () => {
    azanSeqTimer1 = null;
    let usedFullOverlay = false;
    try {
      usedFullOverlay = full && await spawnFlightPageOverlays(preCapturedBackdrop);
      if (!usedFullOverlay) {
        spawnFullscreenPulseOverlays('flight', FLIGHT_COLOR, { kind: 'flight' });
      }
    } catch (error) { azanLog('flight overlay failed :: ' + ((error && error.message) || error)); }
    const holdMs = usedFullOverlay ? Math.max(0, FLIGHT_FULL_MS - 1200) : (LOGIC.AZAN_SEQ.pulseMs + 400);
    azanSeqTimer3 = setTimeout(() => {
      azanSeqTimer3 = null;
      if (usedFullOverlay) {
        // When the full frosted flight overlay is playing, the widget drops back to its layer
        // seamlessly under the overall glass dissolve instead of running a separate vanish.
        try { endAzanElevation(); } catch (error) { azanLog('end elevation failed :: ' + ((error && error.message) || error)); }
      } else {
        runWidgetVanishAndDrop();
      }
    }, holdMs);
  }, delayMs);
}

/**
 * Fires the flight alarm here and publishes it to every running copy. The id of our own message is
 * remembered so the stream echo does not play it a second time.
 */
async function triggerFlight(force = false, opts = {}) {
  const publish = opts.broadcast !== false;
  const showToast = opts.toast !== false;
  const full = Boolean(opts.full);
  if (!force && settings?.notifyFlightEnabled === false) {
    broadcastLog('flight trigger ignored: disabled in settings');
    return { id: '', disabled: true };
  }
  playFlightSequence(force, { toast: showToast, full });
  if (!publish) return { id: '', local: true };
  ownFlightSuppressUntil = Date.now() + 5000;
  let id = '';
  try {
    const res = await broadcast.publishAnnouncement({
      flight: true,
      color: FLIGHT_COLOR,
      title: FLIGHT_TEXT,
      body: FLIGHT_TEXT,
    });
    id = res && res.id ? String(res.id) : '';
    if (id) lastOwnFlightId = id;
    broadcastLog(`flight published ${id || '(no id)'}`);
  } catch (error) {
    broadcastLog('flight publish failed :: ' + ((error && error.message) || error));
  }
  return { id };
}

function destroyPulseWindows() {
  for (const pw of pulseWins) {
    if (pw && !pw.isDestroyed()) pw.destroy();
  }
  pulseWins = [];
}

/**
 * Spawns click-through full-screen Azan pulse overlays across every monitor for pulseMs.
 * Note: works cleanly on windowed & borderless fullscreen apps; exclusive D3D fullscreen may stay above.
 */
function spawnFullscreenPulseOverlays(azanKey, colorOverride = '', opts = {}) {
  destroyPulseWindows();
  const kind = opts.kind || '';
  // The Azan pulse switch must not silence the flight alarm: that is its own feature.
  if (!settings.azanScreenPulse && kind !== 'flight' && kind !== 'google' && kind !== 'custom') {
    azanLog('pulse skipped: azanScreenPulse is off');
    return;
  }

  // The pulse clock must start when an overlay is actually on screen; local file
  // loads can take a few hundred ms, which used to eat most of the animation.
  let teardownArmed = false;
  const armPulseTeardown = () => {
    if (teardownArmed) return;
    teardownArmed = true;
    clearTimeout(azanSeqTimer2);
    azanSeqTimer2 = setTimeout(() => destroyPulseWindows(), LOGIC.AZAN_SEQ.pulseMs);
  };

  const color = colorOverride || azanColorFor(azanKey);
  const widgetDisplay = mainWin && !mainWin.isDestroyed() ? screen.getDisplayMatching(mainWin.getBounds()) : getTargetDisplay();
  const displays = screen.getAllDisplays();

  for (const disp of displays) {
    const db = disp.bounds;
    const wa = disp.workArea;
    let originX = (wa.x - db.x) + wa.width - 140;
    let originY = (wa.y - db.y) + 70;
    if (disp.id === widgetDisplay.id && mainWin && !mainWin.isDestroyed()) {
      const mb = mainWin.getBounds();
      const pad = getShadowPad();
      originX = (mb.x + mb.width - pad - 110) - db.x;
      originY = (mb.y + pad + 56) - db.y;
    }

    const pw = new BrowserWindow({
      x: db.x,
      y: db.y,
      width: db.width,
      height: db.height,
      frame: false,
      transparent: true,
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      resizable: false,
      show: false,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: path.join(__dirname, 'pulse-preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    pw.setAlwaysOnTop(true, 'screen-saver');
    pw.setIgnoreMouseEvents(true);

    let revealed = false;
    const reveal = () => {
      if (revealed || pw.isDestroyed()) return;
      revealed = true;
      pw.webContents.send('pulse:init', { color, originX, originY, kind });
      pw.showInactive();
      pw.setBounds(db);
      pw.setAlwaysOnTop(true, 'screen-saver');
      pw.moveTop();
      armPulseTeardown();
      setTimeout(() => {
        if (pw.isDestroyed()) return;
        pw.setAlwaysOnTop(true, 'screen-saver');
        pw.moveTop();
        try { azanLog(`overlay shown: visible=${pw.isVisible()} onTop=${pw.isAlwaysOnTop()}`); } catch {}
      }, 60);
    };
    pw.once('ready-to-show', reveal);
    pw.webContents.once('did-finish-load', reveal);
    setTimeout(reveal, 300);

    // Colour + origin ride in the URL: the overlay can be revealed before its script has
    // registered the pulse:init listener, which used to leave every pulse orange and
    // anchored at the CSS default corner instead of the requested one.
    pw.loadFile(path.join(__dirname, 'src', 'azan-pulse.html'), {
      query: {
        color,
        kind,
        ox: String(Math.round(originX)),
        oy: String(Math.round(originY)),
      },
    }).catch(error => azanLog('overlay load failed :: ' + ((error && error.message) || error)));
    pulseWins.push(pw);
  }

  // Never leave invisible topmost overlays around if no overlay manages to reveal.
  setTimeout(armPulseTeardown, 500);
}

/**
 * Lifts the widget into the topmost band for the widget phase of the Azan sequence.
 * In the default desktop mode the widget is parented to the Explorer desktop shell, and
 * an owned window cannot be raised above unrelated apps, so it has to be detached first.
 */
function elevateWidgetForAzan() {
  if (!mainWin || mainWin.isDestroyed() || userHidden) return;
  if (mainWin.isMinimized() || winGlass.isWindowMinimized(mainWin)) mainWin.restore();
  winGlass.applyWidgetWindowFlags(mainWin, false);
  mainWin.showInactive();
  mainWin.setAlwaysOnTop(true, 'screen-saver');
  mainWin.moveTop();
  clearTimeout(azanRaiseTimer);
  azanRaiseTimer = setTimeout(() => {
    if (!azanElevated || !mainWin || mainWin.isDestroyed()) return;
    mainWin.setAlwaysOnTop(true, 'screen-saver');
    mainWin.moveTop();
  }, 200);
}

/**
 * Drops the widget out of the topmost band: it returns to its configured z-order while its
 * Azan animation keeps running for the whole 5-minute Azan window.
 */
function endAzanElevation() {
  azanElevated = false;
  clearTimeout(azanRaiseTimer);
  clearTimeout(elevationHoldTimer);
  azanRaiseTimer = null;
  elevationHoldTimer = null;
  if (!mainWin || mainWin.isDestroyed()) return;
  if (settings.zOrderMode === 'topmost') {
    winGlass.applyWidgetWindowFlags(mainWin, false);
    mainWin.setAlwaysOnTop(true, 'floating');
  } else {
    mainWin.setAlwaysOnTop(false);
    winGlass.sendToDesktopBottom(mainWin);
  }
}

async function runWidgetVanishAndDrop() {
  // If the widget is set to always-on-top or no app window overlaps it on the desktop, it stays
  // visible in place — only vanish when returning from above another application window.
  let onClearDesktop = false;
  if (settings?.zOrderMode !== 'topmost' && mainWin && !mainWin.isDestroyed()) {
    try {
      const physRect = screen.dipToScreenRect(mainWin, mainWin.getBounds());
      onClearDesktop = winGlass.isWidgetOnClearDesktop(mainWin, physRect);
    } catch {
      onClearDesktop = winGlass.isDesktopForeground();
    }
  }
  if (settings?.zOrderMode === 'topmost' || onClearDesktop) {
    azanLog('pulse window ended: on desktop/topmost, skipping vanish');
    try { endAzanElevation(); } catch (error) { azanLog('end elevation failed :: ' + ((error && error.message) || error)); }
    return;
  }
  azanLog('pulse window ended: widget vanish animation');
  try {
    if (mainWin && !mainWin.isDestroyed()) {
      const outScript = `(async () => {
        const root = document.documentElement;
        const card = document.getElementById('w');
        if (!card) return 'no-card';
        try { root.classList.toggle('rm', matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
        const r = card.getBoundingClientRect();
        const b = document.body.getBoundingClientRect();
        root.style.setProperty('--vx-l', (r.left - b.left) + 'px');
        root.style.setProperty('--vx-t', (r.top - b.top) + 'px');
        root.style.setProperty('--vx-w', r.width + 'px');
        root.style.setProperty('--vx-h', r.height + 'px');
        const az = getComputedStyle(card).getPropertyValue('--az').trim();
        root.style.setProperty('--vx-c', az || '#fff1c2');
        root.dataset.azanVanish = 'out';
        return new Promise(resolve => {
          let done = false;
          const onEnd = (e) => { if (e.target === card && String(e.animationName).startsWith('azan-vanish')) { if (done) return; done = true; card.removeEventListener('animationend', onEnd); resolve('out-ended'); } };
          card.addEventListener('animationend', onEnd);
          setTimeout(() => { if (!done) { done = true; card.removeEventListener('animationend', onEnd); resolve('timeout'); } }, 3300);
        });
      })()`;
      await mainWin.webContents.executeJavaScript(outScript);
      try { await mainWin.webContents.executeJavaScript(`(function(){try{delete document.documentElement.dataset.azanVanish;}catch(e){}return 'cleared';})()`); } catch (e) { azanLog('clear vanish attr failed :: ' + ((e && e.message) || e)); }
    }
  } catch (error) { azanLog('vanish animation failed :: ' + ((error && error.message) || error)); }
  azanLog('widget back to its normal layer');
  try { endAzanElevation(); } catch (error) { azanLog('end elevation failed :: ' + ((error && error.message) || error)); }
}

/**
 * Triggers the Azan sequence at t0:
 *  0..5s:      desktop toast + widget itself plays its Azan animation above all windows
 *  5s..8.6s:   multi-monitor fullscreen ring & edge pulse; the widget stays above all windows
 *              until the pulse is over instead of dropping at 5s
 *  after:      widget returns to its configured z-order while its Azan animation runs for the
 *              5-minute Azan window
 */
function playAzanMomentSequence(azanKey, azanLabel, targetMin, opts = {}) {
  const color = opts.color || azanColorFor(azanKey);
  azanLog(`sequence start: ${azanKey} @ ${formatHmFa(targetMin)} (widget ${LOGIC.AZAN_SEQ.widgetMs}ms + pulse ${LOGIC.AZAN_SEQ.pulseMs}ms)`);
  if (settings.notifyAzanEnabled) {
    try {
      showDesktopToast(
        opts.toastTitle || `اذان ${azanLabel}`,
        opts.toastBody || `وقت نماز است · ساعت ${formatHmFa(targetMin)}`
      );
    } catch (error) { azanLog('toast failed :: ' + ((error && error.message) || error)); }
  }

  resetSequenceTimers();
  if (azanKey !== 'workend') {
    setFlightPulse(false, false);
  }

  // The overlay is the part that is visible above other apps, so its timer is armed before the
  // widget is raised: a failure while elevating the widget must never cancel the pulse.
  azanElevated = true;
  azanSeqTimer1 = setTimeout(() => {
    azanSeqTimer1 = null;
    try { spawnFullscreenPulseOverlays(azanKey, color); } catch (error) {
      azanLog('pulse failed :: ' + ((error && error.stack) || error));
    }
    const holdMs = settings.azanScreenPulse ? LOGIC.AZAN_SEQ.pulseMs + 400 : 0;
    azanSeqTimer3 = setTimeout(() => {
      azanSeqTimer3 = null;
      runWidgetVanishAndDrop();
    }, holdMs);
  }, LOGIC.AZAN_SEQ.widgetMs);

  try { elevateWidgetForAzan(); } catch (error) { azanLog('elevate failed :: ' + ((error && error.stack) || error)); }
  try { pushState(); } catch (error) { azanLog('state push failed :: ' + ((error && error.message) || error)); }
}

/**
 * Checks Azan & 10-minute pre-Azan using cached Azan times (does NOT call buildStatePayload).
 */
function checkAzanNotifications(now = new Date()) {
  if (!settings || settings.sectionsEnabled?.azan === false) return;
  const clock = getCityClock(now);
  const az = getCachedAzan(clock);
  const m = clock.min;
  const sec = clock.sec;
  const times = az.todayTimes;

  const st = LOGIC.azanState(m, times);
  if (st.active) {
    const match = times.find(a => a[0] === st.key);
    const ak = `${st.key}_${clock.isoDate}`;
    if (match && ak !== lastAzanNotifiedKey) {
      lastAzanNotifiedKey = ak;
      // A prayer the user turned off is consumed silently: no widget look, pulse or toast.
      if (!azanPrayerEnabled(st.key)) {
        azanLog(`sequence skipped: ${st.key} is turned off`);
        return;
      }
      // Do not trigger if app booted or woke up >60 seconds after t0
      const lateSec = sec - match[2] * 60;
      if (lateSec <= 60) {
        // A real Azan always takes over a running developer preview, flight glow, or green work-end glow.
        if (azanPreviewUntil) setAzanPreview(false, '', false);
        if (workEndPulseUntil) setWorkEndPulse(false, false);
        if (flightPulseUntil) setFlightPulse(false, false);
        playAzanMomentSequence(st.key, st.label, match[2]);
      } else {
        azanLog(`sequence skipped: ${st.key} was ${lateSec}s ago (app started/woke too late)`);
      }
    }
    return;
  }

  const nextMatch = times.find(a => a[0] === st.key);
  const targetMin = nextMatch
    ? (nextMatch[2] > m ? nextMatch[2] : az.tomorrowSobh + 1440)
    : az.tomorrowSobh + 1440;
  const rem = LOGIC.remainMin(targetMin, sec);

  if (rem > 0 && rem <= LOGIC.AZAN_SEQ.preMin && settings.notifyBeforeAzan && azanPrayerEnabled(st.key)) {
    const nk = `${st.key}_${clock.isoDate}`;
    if (nk !== lastPreAzanNotifiedKey) {
      // Mark it only when the reminder is actually on: with the switch off the window used to be
      // consumed silently, so enabling it inside the last 10 minutes showed nothing.
      lastPreAzanNotifiedKey = nk;
      showDesktopToast(`${LOGIC.fa(rem)} دقیقه تا اذان ${st.label}`, `ساعت ${formatHmFa(targetMin)}`);
    }
  }
}

function scheduleMinuteAlignedScheduler() {
  if (minuteAlignTimer) clearTimeout(minuteAlignTimer);
  const now = new Date();
  const msUntilNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 40;
  minuteAlignTimer = setTimeout(() => {
    // One throwing tick used to stop the chain for the rest of the session, which silently
    // disabled every later Azan/pulse. The next minute is always scheduled in `finally`.
    try {
      const tickNow = new Date();
      const clock = getCityClock(tickNow);
      checkAzanNotifications(tickNow);
      checkWorkEndPulse(tickNow);
      checkCalendarReminders(tickNow);
      checkCustomNotifications(tickNow);
      pushState();
      if (lastCityIsoDate && clock.isoDate !== lastCityIsoDate) {
        lastCityIsoDate = clock.isoDate;
        refreshWeather();
      }
    } catch (error) {
      azanLog('minute tick failed :: ' + ((error && error.stack) || error));
    } finally {
      scheduleMinuteAlignedScheduler();
    }
  }, Math.max(500, msUntilNextMinute));
}

/**
 * Validates that IPC originates strictly from local bundled HTML pages.
 */
function isTrustedSender(event, allowedBasenames = null) {
  try {
    const url = event?.senderFrame?.url || event?.sender?.getURL() || '';
    if (!url.startsWith('file://')) return false;
    const base = path.basename(new URL(url).pathname).toLowerCase();
    if (allowedBasenames && !allowedBasenames.includes(base)) return false;
    return true;
  } catch {
    return false;
  }
}

app.whenReady().then(async () => {
  ensureToastIdentity();
  ensureStartMenuShortcut();
  settings = loadSettings();
  // Repair auto-start left behind by an older dev run: it pointed at Electron itself, so Windows
  // booted the dev shell and labelled the widget everywhere as "Electron". Only an entry that
  // already exists is rewritten, so turning auto-start off keeps it off.
  try {
    const autoStart = installedAutoStartCommand();
    const bootExe = launcherExePath();
    if (autoStart && !autoStart.toLowerCase().includes(bootExe.toLowerCase())) applyLoginItem(true);
  } catch {}
  calendar.setHolidayOverrideDir(app.getPath('userData'));
  cachedWeather = loadWeatherCache();
  googleTasksState = loadGoogleTasksCache();
  customNotifications = loadCustomNotifications();
  initWeatherRefresher();

  // Stamp the day's work start at launch, before the window is built, so the "first launch of
  // the day" is captured even if the window fails to appear later.
  ensureWorkSession(getCityClock(new Date()));

  await createMainWindow();

  tray = new Tray(createTrayIcon());
  tray.setToolTip(APP_DISPLAY_NAME);
  tray.on('click', () => {
    if (!mainWin || mainWin.isDestroyed()) return;
    userHidden = false;
    if (!mainWin.isVisible()) mainWin.showInactive();
    winGlass.applyWidgetWindowFlags(mainWin);
    applyWindowGlass();
    mainWin.webContents.send('widget:paused', false);
    if (settings.zOrderMode !== 'topmost') winGlass.sendToDesktopBottom(mainWin);
  });
  tray.on('double-click', () => openSettingsWindow());
  tray.on('right-click', () => showCustomMenu());

  if (shouldShowOnboarding()) {
    setTimeout(() => openWizardWindow(), 500);
  }

  const notifyAccentIfChanged = () => {
    lastWallSampleKey = '';
    const info = getWindowsAccentInfo();
    applyWindowGlass();
    pushState();
    if (settingsWin && !settingsWin.isDestroyed()) {
      settingsWin.webContents.send('settings:accent', info);
    }
  };
  try {
    systemPreferences.on('accent-color-changed', notifyAccentIfChanged);
  } catch {}
  try {
    const themesDir = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Themes');
    if (fs.existsSync(themesDir)) {
      let wallDebounce = null;
      fs.watch(themesDir, () => {
        clearTimeout(wallDebounce);
        wallDebounce = setTimeout(notifyAccentIfChanged, 300);
      });
    }
  } catch {}

  checkAzanNotifications(new Date());
  checkWorkEndPulse(new Date());
  checkCustomNotifications(new Date());
  scheduleMinuteAlignedScheduler();

  // PGW_AZAN_PREVIEW=1 (see Test-Azan.vbs) plays the real sequence once, shortly after launch, so
  // the widget raise + fullscreen pulse can be checked without waiting for an actual Azan time.
  if (process.env.PGW_AZAN_PREVIEW === '1') {
    setTimeout(() => {
      try {
        // Same rule as the settings test button: preview the next real Azan, with its own
        // label, colour and time, on both the widget and the full-screen pulse.
        const clock = getCityClock(new Date());
        const az = getCachedAzan(clock);
        const nextKey = LOGIC.azanState(clock.min, az.todayTimes).key;
        const key = Object.prototype.hasOwnProperty.call(AZAN_LABELS, nextKey) ? nextKey : 'zuhr';
        const t = az.todayTimes.find(a => a[0] === key);
        playAzanMomentSequence(key, AZAN_LABELS[key], t ? t[2] : clock.min);
        setAzanPreview(true, key);
      } catch (error) { azanLog('preview failed :: ' + ((error && error.stack) || error)); }
    }, 1500);
  }
  scheduleWeatherInterval();

  startBroadcastAnnouncements();

  if (settings.autoUpdate !== false) {
    setTimeout(() => { runAutoUpdateCheck({ manual: false }); }, 3500);
  }

  // Lightweight 250ms Show Desktop Z-order guard + fullscreen notification check
  setInterval(() => {
    if (!isQuitting && !userHidden && mainWin && !mainWin.isDestroyed()) {
      const minimized = winGlass.isWindowMinimized(mainWin) || !mainWin.isVisible();
      if (minimized) {
        // Debounced 250ms so Show Desktop / Win+D cannot trigger a restore storm.
        const now = Date.now();
        if (now - lastRecoveryAt >= 250) {
          lastRecoveryAt = now;
          recoverFromMinimizeOrHide();
        }
      } else if (settings.zOrderMode !== 'topmost' && !azanElevated) {
        winGlass.ensureDesktopZOrder(mainWin);
      }
      const fsBusy = winGlass.isUserInFullscreenApp();
      if (fsBusy !== lastFullscreenBusy) {
        lastFullscreenBusy = fsBusy;
        mainWin.webContents.send('widget:paused', fsBusy || userHidden);
      }
    }
  }, 250);

  setInterval(() => { syncGoogleServices(); }, 5 * 60 * 1000);
  setInterval(() => { if (settings?.googleOAuthEnc) syncGoogleTasks(); }, 60 * 1000);

  powerMonitor.on('resume', async () => {
    applyWindowGlass();
    reanchorWindow();
    scheduleMinuteAlignedScheduler();
    checkAzanNotifications(new Date());
    checkWorkEndPulse(new Date());
    pushState();
    refreshWeather();
    syncGoogleServices();
  });
  powerMonitor.on('unlock-screen', async () => {
    applyWindowGlass();
    reanchorWindow();
    scheduleMinuteAlignedScheduler();
    checkAzanNotifications(new Date());
    checkWorkEndPulse(new Date());
    pushState();
    refreshWeather();
    syncGoogleServices();
  });

  const onDisplayChange = () => {
    reanchorWindow();
    pushState();
  };
  screen.on('display-metrics-changed', onDisplayChange);
  screen.on('display-added', onDisplayChange);
  screen.on('display-removed', onDisplayChange);
});

app.on('second-instance', () => {
  if (mainWin && !mainWin.isDestroyed()) {
    userHidden = false;
    if (!mainWin.isVisible()) mainWin.showInactive();
    winGlass.applyWidgetWindowFlags(mainWin);
    applyWindowGlass();
    reanchorWindow();
    mainWin.webContents.send('widget:paused', false);
  }
});

// Widget IPC
ipcMain.on('widget:resize', (e, dims) => {
  if (!isTrustedSender(e, ['widget.html'])) return;
  if (!mainWin || mainWin.isDestroyed()) return;
  const w = Number(dims?.width ?? settings.widgetWidth ?? 256);
  const h = Number(dims?.height ?? lastCardHeight);
  if (!Number.isFinite(w) || !Number.isFinite(h)) return;
  // While a slider is being dragged the window follows the card, but the corner anchor is only
  // re-applied once the drag settles (settings:update performs the exact pass on 'change').
  if (previewActive) {
    previewDims = { w, h };
    clearTimeout(previewResizeTimer);
    previewResizeTimer = setTimeout(() => {
      previewActive = false;
      if (previewDims) reanchorWindow(previewDims.w, previewDims.h);
      previewDims = null;
    }, 160);
    return;
  }
  reanchorWindow(w, h);
  if (firstWidgetSizeResolve) firstWidgetSizeResolve();
});

ipcMain.on('widget:native-drag', e => {
  if (!isTrustedSender(e, ['widget.html'])) return;
  if (!mainWin || mainWin.isDestroyed() || settings.lockPosition !== false) return;
  winGlass.beginNativeDrag(mainWin);
});

ipcMain.on('widget:cal-offset', (e, offset) => {
  if (!isTrustedSender(e, ['widget.html'])) return;
  const next = Number(offset);
  if (!Number.isFinite(next)) return;
  calMonthOffset = Math.max(-24, Math.min(24, Math.trunc(next)));
  pushState();
});

ipcMain.on('widget:menu', e => {
  if (!isTrustedSender(e, ['widget.html'])) return;
  if (mainWin && !mainWin.isDestroyed()) showCustomMenu();
});
ipcMain.on('menu:select', (e, id) => {
  if (!isTrustedSender(e, ['menu.html'])) return;
  if (typeof id === 'string' && id.length <= 32) handleMenuAction(id);
});
ipcMain.on('menu:close', e => {
  if (!isTrustedSender(e, ['menu.html'])) return;
  closeMenuWindow();
});

ipcMain.on('widget:open-settings', e => {
  if (!isTrustedSender(e, ['widget.html'])) return;
  openSettingsWindow();
});

// One click on the flight row plays the widget look + the full-screen pulse here and sends the
// same alarm to every other copy at once. Two clicks run Downloads\Azan_Parvaz_Weather.html
// inside the app as a transparent click-through overlay above all windows. The copy that clicked
// never shows a Windows toast for its own flight.
ipcMain.on('widget:flight', (e, mode) => {
  if (!isTrustedSender(e, ['widget.html'])) return;
  if (settings?.notifyFlightEnabled === false) return;
  const full = mode === 'full';
  if (full) {
    const clock = getCityClock(new Date());
    const zuhr = getCachedAzan(clock).todayTimes.find(a => a[0] === 'zuhr');
    if (zuhr && clock.min >= 480 && clock.min < zuhr[2] - 30) {
      azanLog('flight full blocked: between 08:00 and Zuhr-30m');
      showCustomNotice('هنوز اذان رو نگفتن!', `${LOGIC.fa(zuhr[2] - clock.min)} دقیقه تا اذان ظهر`, '#ffd9a0', 4500);
      return;
    }
  }
  triggerFlight(false, { toast: false, broadcast: true, full })
    .catch(error => broadcastLog('flight failed :: ' + ((error && error.message) || error)));
});

ipcMain.on('widget:ignore-mouse', (e, ignore) => {
  if (!isTrustedSender(e, ['widget.html'])) return;
  if (!mainWin || mainWin.isDestroyed()) return;
  mainWin.setIgnoreMouseEvents(Boolean(ignore), { forward: true });
});

// Settings IPC
/** Schema-driven validation: unknown keys dropped, ranges clamped, enums whitelisted. */
function sanitizeSettingsPatch(raw, current = settings) {
  const p = settingsSchema.sanitizePatch(raw, current);
  if (raw && typeof raw === 'object'
      && ('offsetSobh' in raw || 'offsetZuhr' in raw || 'offsetMaghrib' in raw)) {
    p.azanOffsets = settingsSchema.normalizeAzanOffsets({
      sobh: 'offsetSobh' in raw ? raw.offsetSobh : current.azanOffsets.sobh,
      zuhr: 'offsetZuhr' in raw ? raw.offsetZuhr : current.azanOffsets.zuhr,
      maghrib: 'offsetMaghrib' in raw ? raw.offsetMaghrib : current.azanOffsets.maghrib,
    }, current.azanOffsets);
  }
  if ('displayId' in p) {
    p.displayId = p.displayId === null || p.displayId === '' ? null : Number(p.displayId);
  }
  return p;
}

ipcMain.handle('settings:get', e => {
  if (!isTrustedSender(e, ['settings.html', 'wizard.html'])) return null;
  return getPublicSettings();
});

// ---- User-created notifications ----
function notificationsPayload() {
  const clock = getCityClock(new Date());
  return {
    ok: true,
    notifications: customNotifications.map(n => ({
      ...n,
      summary: customNotifier.summarize(n),
      next: customNotifier.nextOccurrence(n, clock),
    })),
    palette: customNotifier.PALETTE,
    repeats: customNotifier.REPEATS,
    repeatNames: customNotifier.REPEAT_NAMES,
    weekdayNames: customNotifier.WEEKDAY_NAMES,
    googleConnected: Boolean(settings?.googleOAuthEnc),
  };
}

ipcMain.handle('notifications:list', e => {
  if (!isTrustedSender(e, ['settings.html'])) return null;
  return notificationsPayload();
});

ipcMain.handle('notifications:save', async (e, raw) => {
  if (!isTrustedSender(e, ['settings.html'])) return { ok: false, error: 'Unauthorized IPC sender' };
  const existing = customNotifications.find(n => n.id === String(raw?.id || '')) || null;
  let notification;
  try {
    notification = customNotifier.normalizeNotification(raw, existing);
  } catch (error) {
    return { ok: false, error: error.message || 'یادآور معتبر نیست.' };
  }
  if (!notification.id) notification.id = `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  let warning = '';
  const auth = getGoogleAuth();
  if (notification.calendar) {
    if (!auth) {
      notification.calendar = false;
      warning = 'حساب گوگل متصل نیست؛ یادآور ذخیره شد ولی به تقویم اضافه نشد.';
    } else {
      const clock = getCityClock(new Date());
      const next = customNotifier.nextOccurrence(notification, clock);
      if (!next) {
        notification.calendar = false;
        warning = 'زمان این یادآور گذشته است؛ به تقویم اضافه نشد.';
      } else {
        try {
          const opts = {
            text: notification.text,
            startIso: `${next.date}T${next.time}:00`,
            timeZone: clock.timeZone,
            rule: customNotifier.recurrenceRule(notification),
          };
          const res = notification.calendarEventId
            ? await googleSync.updateCustomCalendarEvent(auth, notification.calendarEventId, opts)
            : await googleSync.createCustomCalendarEvent(auth, opts);
          if (res.auth) saveGoogleAuth(res.auth);
          if (res.event?.id) notification.calendarEventId = String(res.event.id);
        } catch (error) {
          notification.calendar = false;
          warning = `ساخت رویداد تقویم ناموفق بود: ${error.message || error}`;
        }
      }
    }
  } else if (existing?.calendarEventId) {
    if (auth) {
      try {
        const res = await googleSync.deleteCustomCalendarEvent(auth, existing.calendarEventId);
        if (res.auth) saveGoogleAuth(res.auth);
        notification.calendarEventId = '';
      } catch (error) {
        warning = `حذف رویداد قبلی تقویم ناموفق بود: ${error.message || error}`;
        notification.calendarEventId = existing.calendarEventId;
      }
    } else {
      warning = 'حساب گوگل متصل نیست؛ رویداد قبلی تقویم حذف نشد.';
    }
  }

  const idx = customNotifications.findIndex(n => n.id === notification.id);
  if (idx >= 0) customNotifications[idx] = notification;
  else customNotifications.push(notification);
  saveCustomNotifications();
  return { ...notificationsPayload(), warning };
});

ipcMain.handle('notifications:delete', async (e, id) => {
  if (!isTrustedSender(e, ['settings.html'])) return { ok: false, error: 'Unauthorized IPC sender' };
  const item = customNotifications.find(n => n.id === String(id || '')) || null;
  let warning = '';
  if (item?.calendarEventId) {
    const auth = getGoogleAuth();
    if (auth) {
      try {
        const res = await googleSync.deleteCustomCalendarEvent(auth, item.calendarEventId);
        if (res.auth) saveGoogleAuth(res.auth);
      } catch (error) {
        warning = `رویداد تقویم حذف نشد: ${error.message || error}`;
      }
    } else {
      warning = 'حساب گوگل متصل نیست؛ رویداد تقویم این یادآور حذف نشد.';
    }
  }
  customNotifications = customNotifications.filter(n => n.id !== String(id || ''));
  saveCustomNotifications();
  return { ...notificationsPayload(), warning };
});

ipcMain.handle('notifications:toggle', (e, id, enabled) => {
  if (!isTrustedSender(e, ['settings.html'])) return { ok: false, error: 'Unauthorized IPC sender' };
  const item = customNotifications.find(n => n.id === String(id || ''));
  if (!item) return { ok: false, error: 'یادآور پیدا نشد.' };
  if (enabled && item.repeat === 'once' && !customNotifier.nextOccurrence(item, getCityClock(new Date()))) {
    return { ok: false, error: 'زمان این یادآور یک‌باره گذشته است؛ ابتدا آن را ویرایش کنید.' };
  }
  item.enabled = Boolean(enabled);
  saveCustomNotifications();
  return notificationsPayload();
});

ipcMain.handle('notifications:test', (e, raw) => {
  if (!isTrustedSender(e, ['settings.html'])) return { ok: false, error: 'Unauthorized IPC sender' };
  const clock = getCityClock(new Date());
  const sample = {
    ...raw,
    date: raw?.date || clock.isoDate,
    weekdays: Array.isArray(raw?.weekdays) && raw.weekdays.length ? raw.weekdays : [clock.dow],
    monthDay: raw?.monthDay || Number(clock.isoDate.slice(8, 10)),
  };
  try {
    const draft = customNotifier.normalizeNotification(sample, null);
    draft.id = 'test';
    fireCustomNotification(draft);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error.message || 'پیش‌نمایش ناموفق بود.' };
  }
});

/**
 * Live, disk-free preview used while a slider is being dragged: the widget updates immediately,
 * nothing is written, and the corner anchor is not touched until settings:update.
 */
ipcMain.handle('settings:preview', (e, rawPatch) => {
  if (!isTrustedSender(e, ['settings.html'])) return null;
  const patch = sanitizeSettingsPatch(rawPatch);
  const seq = Number(rawPatch?.__seq) || 0;
  if (typeof patch.fxMode === 'string') {
    settings.enableAnimations = patch.fxMode === 'full' || patch.fxMode === 'subtle';
  }
  if (typeof patch.tempBoxStyle === 'string') {
    settings.showTempBox = patch.tempBoxStyle !== 'none';
  }
  if (!previewSnapshot) previewSnapshot = { ...settings };
  Object.assign(settings, patch);
  previewActive = true;
  clearTimeout(previewIdleTimer);
  previewIdleTimer = setTimeout(() => {
    previewActive = false;
    // A drag that never sends its change event must not stay in memory: the next save
    // (window move, any toggle) would otherwise write the previewed value to disk.
    if (previewSnapshot) {
      settings = previewSnapshot;
      previewSnapshot = null;
      pushState();
    }
  }, 700);
  applyWindowGlass();
  pushState();
  return { ok: true, seq };
});

ipcMain.handle('settings:update', async (e, rawPatch) => {
  if (!isTrustedSender(e, ['settings.html', 'wizard.html'])) return null;
  const patch = sanitizeSettingsPatch(rawPatch);

  const cityChanged = (patch.cityName && patch.cityName !== settings.cityName)
    || (typeof patch.latitude === 'number' && Math.abs(patch.latitude - settings.latitude) > 0.001);
  const refreshChanged = typeof patch.refreshMinutes === 'number' && patch.refreshMinutes !== settings.refreshMinutes;

  if (typeof patch.googleClientSecret === 'string') {
    settings.googleClientSecretEnc = encryptSecret(patch.googleClientSecret);
    delete patch.googleClientSecret;
  }
  if (typeof patch.googleIcsUrl === 'string') {
    settings.googleIcsUrlEnc = encryptSecret(patch.googleIcsUrl);
    delete patch.googleIcsUrl;
  }
  if (typeof patch.startWithWindows === 'boolean') {
    applyLoginItem(patch.startWithWindows);
  }
  if (typeof patch.zOrderMode === 'string') applyZOrderMode(patch.zOrderMode);
  if (patch.sectionsEnabled && typeof patch.sectionsEnabled === 'object') {
    settings.sectionsEnabled = { ...settings.sectionsEnabled, ...patch.sectionsEnabled };
    delete patch.sectionsEnabled;
  }

  if (typeof patch.fxMode === 'string') {
    settings.enableAnimations = patch.fxMode === 'full' || patch.fxMode === 'subtle';
  }
  if (typeof patch.tempBoxStyle === 'string') {
    settings.showTempBox = patch.tempBoxStyle !== 'none';
  }
  previewActive = false;
  previewDims = null;
  previewSnapshot = null;
  clearTimeout(previewIdleTimer);
  clearTimeout(previewResizeTimer);
  Object.assign(settings, patch);
  cachedAzan.cacheKey = '';
  saveSettings();

  if (refreshChanged) scheduleWeatherInterval();

  applyWindowGlass();
  if (typeof patch.widgetWidth === 'number' || typeof patch.cornerRadius === 'number' || 'displayId' in patch || typeof patch.lockPosition === 'boolean') {
    reanchorWindow(settings.widgetWidth, lastCardHeight);
  }

  if (cityChanged) {
    cachedWeather = loadWeatherCache();
    weatherRefresher?.resetBackoff();
    await refreshWeather();
  } else {
    pushState();
  }
  return { ...getPublicSettings(), seq: Number(rawPatch?.__seq) || 0 };
});

ipcMain.handle('settings:reset', async e => {
  if (!isTrustedSender(e, ['settings.html'])) return null;
  previewSnapshot = null;
  settings = getDefaultSettings();
  cachedAzan.cacheKey = '';
  googleState = { events: [], allEvents: [] };
  googleTasksState = { connected: false, scopeMissing: false, authExpired: false, lists: [], activeListId: '@default', tasks: [], error: '' };
  googleReminderEvents = [];
  applyLoginItem(false);
  saveSettings();
  scheduleWeatherInterval();
  applyZOrderMode(settings.zOrderMode);
  applyWindowGlass();
  reanchorWindow(settings.widgetWidth, lastCardHeight);
  pushState();
  await refreshWeather();
  return getPublicSettings();
});

ipcMain.handle('settings:export', async e => {
  if (!isTrustedSender(e, ['settings.html'])) return { ok: false };
  const res = await dialog.showSaveDialog(settingsWin || mainWin, {
    title: 'ذخیره پشتیبان تنظیمات ویجت',
    defaultPath: 'persian-widget-settings.json',
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePath) return { ok: false };
  const safeCopy = { ...settings };
  delete safeCopy.googleOAuthEnc;
  delete safeCopy.googleClientSecretEnc;
  delete safeCopy.googleIcsUrlEnc;
  try {
    fs.writeFileSync(res.filePath, JSON.stringify(safeCopy, null, 2), 'utf8');
  } catch (error) {
    return { ok: false, error: (error && error.message) || 'نوشتن فایل پشتیبان ناموفق بود.' };
  }
  return { ok: true, path: res.filePath };
});

ipcMain.handle('settings:import', async e => {
  if (!isTrustedSender(e, ['settings.html'])) return { ok: false };
  const res = await dialog.showOpenDialog(settingsWin || mainWin, {
    title: 'بازیابی تنظیمات ویجت از فایل',
    properties: ['openFile'],
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePaths?.[0]) return { ok: false };
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8'));
  } catch (error) {
    return { ok: false, error: 'فایل پشتیبان معتبر نیست (JSON خراب یا خوانده نشد).' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'فایل پشتیبان ساختار درستی ندارد.' };
  }
  previewSnapshot = null;
  // A backup may come from an older schema: run the same pure migration a normal load uses.
  const imported = settingsSchema.sanitizePatch(settingsSchema.migrateSettings(raw, getDefaultSettings()), settings);
  Object.assign(settings, imported, { schemaVersion: settingsSchema.SCHEMA_VERSION });
  cachedAzan.cacheKey = '';
  saveSettings();
  applyZOrderMode(settings.zOrderMode);
  applyWindowGlass();
  reanchorWindow(settings.widgetWidth, lastCardHeight);
  scheduleWeatherInterval();
  await refreshWeather();
  return { ok: true, settings: getPublicSettings() };
});

ipcMain.handle('work:session', e => {
  if (!isTrustedSender(e, ['settings.html'])) return { ok: false };
  const clock = getCityClock(new Date());
  const { start, end } = workTimesFor(clock);
  return {
    ok: true,
    auto: settings?.workAutoStart !== false,
    start,
    end,
    // The detected start itself (widget load − 3 min) so the auto value can be checked.
    detected: workSession?.start ?? null,
    date: clock.isoDate,
  };
});

ipcMain.on('settings:reset-pos', e => { if (isTrustedSender(e, ['settings.html'])) resetPosition(); });
ipcMain.on('settings:open-dir', e => { if (isTrustedSender(e, ['settings.html'])) shell.openPath(app.getPath('userData')); });
ipcMain.on('system:open-url', (e, url) => {
  if (!isTrustedSender(e, ['settings.html', 'wizard.html'])) return;
  if (typeof url === 'string' && /^https:\/\//i.test(url)) shell.openExternal(url);
});
ipcMain.on('settings:close', e => {
  if (!isTrustedSender(e, ['settings.html'])) return;
  if (settingsWin && !settingsWin.isDestroyed()) settingsWin.close();
});

// First-run wizard: settings are applied through settings:update, then the window closes.
ipcMain.handle('wizard:complete', e => {
  if (!isTrustedSender(e, ['wizard.html'])) return { ok: false };
  markOnboardingDone();
  if (wizardWin && !wizardWin.isDestroyed()) wizardWin.close();
  return { ok: true };
});
ipcMain.on('wizard:close', e => {
  if (!isTrustedSender(e, ['wizard.html'])) return;
  if (wizardWin && !wizardWin.isDestroyed()) wizardWin.close();
});

ipcMain.handle('city:presets', e => isTrustedSender(e, ['settings.html', 'wizard.html']) ? weather.PRESET_CITIES : []);
ipcMain.handle('system:fonts', e => isTrustedSender(e, ['settings.html']) ? winGlass.getInstalledWindowsFonts() : []);
ipcMain.handle('city:search', (e, q) => isTrustedSender(e, ['settings.html', 'wizard.html']) && typeof q === 'string' ? weather.searchCities(q) : []);
ipcMain.handle('city:detect-ip', e => isTrustedSender(e, ['settings.html', 'wizard.html']) ? weather.detectCityByIp() : null);

// ---- Developer mode (settings page) ----
ipcMain.handle('dev:azan-test', (e, requestedKey) => {
  if (!isTrustedSender(e, ['settings.html']) || !settings) return { ok: false };
  const clock = getCityClock(new Date());
  const az = getCachedAzan(clock);
  // Without an explicit key (the single dev-tab button) test the NEXT Azan — that is the one the
  // widget is counting down to; it used to fall back to Zuhr even when Sobh was next.
  const nextKey = LOGIC.azanState(clock.min, az.todayTimes).key;
  const requested = String(requestedKey || '');
  const key = Object.prototype.hasOwnProperty.call(AZAN_LABELS, requested)
    ? requested
    : (Object.prototype.hasOwnProperty.call(AZAN_LABELS, nextKey) ? nextKey : 'zuhr');
  // The test toast must read like the real one: use that prayer's own time, not the current minute.
  const testedTime = az.todayTimes.find(a => a[0] === key);
  azanLog(`dev: azan test triggered from settings (${key})`);
  // An Azan test must clear the green work-end glow and flight glow, or the renderer would keep showing them.
  setWorkEndPulse(false, false);
  setFlightPulse(false, false);
  setAzanPreview(true, key, false);
  playAzanMomentSequence(key, AZAN_LABELS[key], testedTime ? testedTime[2] : clock.min);
  return { ok: true, key, label: AZAN_LABELS[key], color: azanColorFor(key), at: testedTime ? testedTime[2] : clock.min, widgetMs: LOGIC.AZAN_SEQ.widgetMs, pulseMs: LOGIC.AZAN_SEQ.pulseMs };
});

ipcMain.handle('dev:flight-test', async e => {
  if (!isTrustedSender(e, ['settings.html']) || !settings) return { ok: false };
  const res = await triggerFlight(true);
  return { ok: true, id: res.id };
});

ipcMain.handle('dev:azan-stop', e => {
  if (!isTrustedSender(e, ['settings.html'])) return { ok: false };
  stopAzanPreview();
  return { ok: true };
});

ipcMain.handle('dev:workend-test', e => {
  if (!isTrustedSender(e, ['settings.html']) || !settings) return { ok: false };
  const clock = getCityClock(new Date());
  const { start, end } = workTimesFor(clock);
  // The test must show the same end the widget counts down to (start + the configured workday).
  const endMin = Number.isFinite(end) && end > start ? end : clock.min;
  // Mark today's automatic reminder as done, so a dev test at the trigger minute cannot double-fire.
  lastWorkEndKey = `${clock.isoDate}_workend`;
  azanLog('dev: work-end pulse test triggered from settings');
  playWorkEndSequence(endMin);
  return { ok: true, color: WORK_END_COLOR, at: endMin, widgetMs: LOGIC.AZAN_SEQ.widgetMs, pulseMs: LOGIC.AZAN_SEQ.pulseMs };
});

ipcMain.handle('dev:calendar-test', e => {
  if (!isTrustedSender(e, ['settings.html']) || !settings) return { ok: false };
  // Prefer the next real timed event, so the test looks exactly like the real reminder.
  const next = googleReminderEvents
    .filter(ev => !ev.allDay && Number.isFinite(Number(ev.startMs)) && Number(ev.startMs) > Date.now())
    .sort((a, b) => a.startMs - b.startMs)[0];
  const title = next ? `۵ دقیقه تا ${next.title}` : '۵ دقیقه تا قرار تستی';
  const detail = next?.time ? `ساعت ${calendar.toPersianDigits(next.time)}` : 'یادآور تقویم گوگل';
  azanLog('dev: calendar reminder test triggered from settings');
  try {
          showDesktopToast(title, detail);
  } catch (error) {
    azanLog('calendar test toast failed :: ' + ((error && error.message) || error));
  }
  showCalendarNotice(title, detail);
  playCalendarPulse();
  return { ok: true, title, detail, usedEvent: Boolean(next) };
});

ipcMain.handle('dev:azan-log', e => {
  if (!isTrustedSender(e, ['settings.html'])) return { ok: false, text: '' };
  try {
    const text = fs.readFileSync(path.join(app.getPath('userData'), 'logs', 'azan.log'), 'utf8');
    return { ok: true, text: text.split('\n').filter(Boolean).slice(-30).join('\n') };
  } catch {
    return { ok: true, text: '' };
  }
});

ipcMain.handle('dev:weather-preview', (e, mode) => {
  if (!isTrustedSender(e, ['settings.html'])) return { ok: false };
  const next = String(mode || '');
  weatherPreviewMode = Object.prototype.hasOwnProperty.call(WEATHER_PREVIEWS, next) ? next : '';
  pushState();
  return { ok: true, mode: weatherPreviewMode };
});

ipcMain.handle('dev:weather-status', e => isTrustedSender(e, ['settings.html']) ? getWeatherStatus() : null);

ipcMain.handle('dev:weather-refresh', async e => {
  if (!isTrustedSender(e, ['settings.html'])) return { ok: false, status: null };
  await refreshWeather();
  return { ok: true, status: getWeatherStatus() };
});

ipcMain.handle('dev:weather-connection', async e => {
  if (!isTrustedSender(e, ['settings.html'])) return { ok: false, results: [] };
  const targets = [
    ['api.open-meteo.com', 'https://api.open-meteo.com/v1/forecast?latitude=35.6892&longitude=51.389&current=temperature_2m'],
    ['air-quality-api.open-meteo.com', 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=35.6892&longitude=51.389&current=us_aqi'],
  ];
  const results = [];
  for (const [host, url] of targets) {
    const started = Date.now();
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 7000);
      let res = null;
      try { res = await fetch(url, { signal: ctrl.signal }); } finally { clearTimeout(timer); }
      results.push({ host, ok: Boolean(res && res.ok), status: res ? res.status : 0, ms: Date.now() - started });
    } catch (error) {
      results.push({ host, ok: false, status: 0, ms: Date.now() - started, error: String((error && error.message) || error) });
    }
  }
  return { ok: true, results };
});

ipcMain.on('settings:open-logs', e => {
  if (!isTrustedSender(e, ['settings.html'])) return;
  const dir = path.join(app.getPath('userData'), 'logs');
  try { fs.mkdirSync(dir, { recursive: true }); } catch {}
  shell.openPath(dir);
});

// Google OAuth & Sync IPC
ipcMain.handle('google:oauth-start', async (e, arg) => {
  if (!isTrustedSender(e, ['settings.html', 'wizard.html'])) throw new Error('Unauthorized IPC sender');
  const clientId = typeof arg === 'string' ? arg : (arg?.clientId || '');
  const typedSecret = typeof arg === 'object' ? String(arg?.clientSecret || '').trim() : '';
  settings.googleClientId = String(clientId || '').trim();
  if (typedSecret) {
    const encSec = encryptSecret(typedSecret);
    if (encSec) settings.googleClientSecretEnc = encSec;
  }
  saveSettings();
  // The secret field is write-only in the UI, so a blank field means "use the stored secret".
  const clientSecret = typedSecret || decryptSecret(settings.googleClientSecretEnc);
  const auth = await googleSync.startGoogleOAuth(settings.googleClientId, clientSecret, url => shell.openExternal(url));
  const encAuth = encryptSecret(JSON.stringify(auth));
  if (!encAuth) throw new Error('رمزنگاری ویندوز (safeStorage) در دسترس نیست.');
  settings.googleOAuthEnc = encAuth;
  settings.googleOAuthEmail = auth.email || '';
  saveSettings();
  await syncGoogleServices();
  return { email: settings.googleOAuthEmail };
});
ipcMain.handle('google:oauth-disconnect', async e => {
  if (!isTrustedSender(e, ['settings.html'])) return false;
  settings.googleOAuthEnc = '';
  settings.googleOAuthEmail = '';
  saveSettings();
  await syncGoogleServices();
  return true;
});
ipcMain.handle('google:sync-now', e => isTrustedSender(e, ['settings.html']) ? syncGoogleServices() : null);

// Google Tasks real-time CRUD + Calendar reminder IPC
ipcMain.handle('tasks:sync', async (e, listId) => {
  if (!isTrustedSender(e, ['widget.html', 'settings.html'])) throw new Error('Unauthorized IPC sender');
  return syncGoogleTasks(listId);
});

ipcMain.handle('tasks:jalali-month', (e, offset = 0) => {
  if (!isTrustedSender(e, ['widget.html'])) throw new Error('Unauthorized IPC sender');
  const clock = getCityClock(new Date());
  const todayInfo = calendar.getDateInfo(clock.date, clock.date, settings.weekendMode || 'thufri');
  let viewYear = todayInfo.year;
  let viewMonth = todayInfo.month + (Number(offset) || 0);
  while (viewMonth > 12) { viewMonth -= 12; viewYear += 1; }
  while (viewMonth < 1) { viewMonth += 12; viewYear -= 1; }
  return {
    monthTitle: `${calendar.PERSIAN_MONTHS[viewMonth]} ${calendar.toPersianDigits(viewYear)}`,
    cells: calendar.buildMonthGrid(viewYear, viewMonth, clock.date, settings.weekendMode || 'thufri'),
    todayIso: clock.isoDate,
  };
});

ipcMain.handle('tasks:create', async (e, payload) => {
  if (!isTrustedSender(e, ['widget.html'])) throw new Error('Unauthorized IPC sender');
  const auth = getGoogleAuth();
  if (!auth) throw new Error('حساب گوگل متصل نیست.');
  const listId = payload?.listId || googleTasksState.activeListId || '@default';
  const res = await googleSync.createGoogleTask(auth, listId, payload || {});
  if (res.auth) saveGoogleAuth(res.auth);
  if (res.task?.id && (payload?.tag || payload?.reminderAt)) {
    setTaskLocalMeta(res.task.id, { tag: payload.tag || null, reminderAt: payload.reminderAt || '' });
  }
  if (payload?.reminderAt) {
    const clock = getCityClock(new Date());
    const remRes = await googleSync.createCalendarReminderEvent(res.auth || auth, {
      title: payload.title,
      notes: payload.notes || '',
      startIso: payload.reminderAt,
      timeZone: clock.timeZone,
    });
    if (remRes.auth) saveGoogleAuth(remRes.auth);
    if (!payload?.skipSync) await syncGoogleServices();
  } else if (!payload?.skipSync) {
    await syncGoogleTasks(listId);
  }
  return { ok: true, task: res.task };
});

ipcMain.handle('tasks:update', async (e, payload) => {
  if (!isTrustedSender(e, ['widget.html'])) throw new Error('Unauthorized IPC sender');
  const auth = getGoogleAuth();
  if (!auth) throw new Error('حساب گوگل متصل نیست.');
  const listId = payload?.listId || googleTasksState.activeListId || '@default';
  const taskId = String(payload?.taskId || '');
  if (!taskId) throw new Error('شناسه تسک نامعتبر است.');
  const patch = payload?.patch || {};
  if ('tag' in patch || 'reminderAt' in patch) {
    setTaskLocalMeta(taskId, {
      ...('tag' in patch ? { tag: patch.tag || null } : {}),
      ...('reminderAt' in patch ? { reminderAt: patch.reminderAt || '' } : {}),
    });
  }
  const hasRemoteFields = 'title' in patch || 'completed' in patch || 'due' in patch || 'notes' in patch;
  let updatedTask = null;
  if (hasRemoteFields) {
    const res = await googleSync.updateGoogleTask(auth, listId, taskId, patch);
    if (res.auth) saveGoogleAuth(res.auth);
    updatedTask = res.task;
  }
  if (!payload?.skipSync) await syncGoogleTasks(listId);
  return { ok: true, task: updatedTask };
});

ipcMain.handle('tasks:delete', async (e, payload) => {
  if (!isTrustedSender(e, ['widget.html'])) throw new Error('Unauthorized IPC sender');
  const auth = getGoogleAuth();
  if (!auth) throw new Error('حساب گوگل متصل نیست.');
  const listId = payload?.listId || googleTasksState.activeListId || '@default';
  const taskId = String(payload?.taskId || '');
  if (!taskId) throw new Error('شناسه تسک نامعتبر است.');
  const res = payload?.cascade === false
    ? await googleSync.deleteGoogleTask(auth, listId, taskId)
    : await googleSync.deleteGoogleTaskTree(auth, listId, taskId);
  if (res.auth) saveGoogleAuth(res.auth);
  for (const id of (res.deletedIds || [taskId])) {
    setTaskLocalMeta(id, { tag: null, reminderAt: '' });
  }
  if (!payload?.skipSync) await syncGoogleTasks(listId);
  return { ok: true };
});

ipcMain.handle('tasks:create-list', async (e, title) => {
  if (!isTrustedSender(e, ['widget.html'])) throw new Error('Unauthorized IPC sender');
  const auth = getGoogleAuth();
  if (!auth) throw new Error('حساب گوگل متصل نیست.');
  const res = await googleSync.createGoogleTaskList(auth, title);
  if (res.auth) saveGoogleAuth(res.auth);
  await syncGoogleTasks(res.list.id);
  return { ok: true, list: res.list };
});

ipcMain.handle('tasks:delete-list', async (e, listId) => {
  if (!isTrustedSender(e, ['widget.html'])) throw new Error('Unauthorized IPC sender');
  const auth = getGoogleAuth();
  if (!auth) throw new Error('حساب گوگل متصل نیست.');
  const res = await googleSync.deleteGoogleTaskList(auth, listId);
  if (res.auth) saveGoogleAuth(res.auth);
  await syncGoogleTasks('@default');
  return { ok: true };
});

ipcMain.handle('tasks:clear-completed', async (e, listId) => {
  if (!isTrustedSender(e, ['widget.html'])) throw new Error('Unauthorized IPC sender');
  const auth = getGoogleAuth();
  if (!auth) throw new Error('حساب گوگل متصل نیست.');
  const targetList = listId || googleTasksState.activeListId || '@default';
  const res = await googleSync.clearCompletedGoogleTasks(auth, targetList);
  if (res.auth) saveGoogleAuth(res.auth);
  await syncGoogleTasks(targetList);
  return { ok: true };
});

ipcMain.handle('tasks:remind', async (e, payload) => {
  if (!isTrustedSender(e, ['widget.html'])) throw new Error('Unauthorized IPC sender');
  const auth = getGoogleAuth();
  if (!auth) throw new Error('حساب گوگل متصل نیست.');
  const clock = getCityClock(new Date());
  const listId = payload?.listId || googleTasksState.activeListId || '@default';
  const taskId = String(payload?.taskId || '');
  const title = String(payload?.title || '').trim();
  const startIso = String(payload?.startIso || '').trim();
  if (!title || !startIso) throw new Error('عنوان یا زمان یادآور نامعتبر است.');

  const remRes = await googleSync.createCalendarReminderEvent(auth, {
    title,
    notes: payload?.notes || '',
    startIso,
    timeZone: clock.timeZone,
  });
  if (remRes.auth) saveGoogleAuth(remRes.auth);

  if (taskId) {
    setTaskLocalMeta(taskId, { reminderAt: startIso });
    const remClock = calendar.cityClock(clock.timeZone, new Date(Date.parse(startIso)));
    const updRes = await googleSync.updateGoogleTask(remRes.auth || auth, listId, taskId, {
      due: remClock.isoDate,
    });
    if (updRes.auth) saveGoogleAuth(updRes.auth);
  }
  await syncGoogleServices();
  return { ok: true };
});

ipcMain.handle('tasks:reconnect-google', async e => {
  if (!isTrustedSender(e, ['widget.html'])) throw new Error('Unauthorized IPC sender');
  const clientId = String(settings.googleClientId || '').trim();
  const clientSecret = decryptSecret(settings.googleClientSecretEnc);
  if (!clientId) {
    openSettingsWindow();
    return { ok: false, openedSettings: true };
  }
  const auth = await googleSync.startGoogleOAuth(clientId, clientSecret, url => shell.openExternal(url));
  saveGoogleAuth(auth);
  settings.googleOAuthEmail = auth.email || '';
  saveSettings();
  await syncGoogleServices();
  return { ok: true, email: settings.googleOAuthEmail };
});

// ---- GitHub Auto-Updater ----
let updateCheckInFlight = null;
let lastUpdateStatus = {
  state: 'idle',
  currentVersion: app.getVersion(),
  remoteVersion: app.getVersion(),
  checkedAt: 0,
  message: '',
};

function updaterLog(msg) {
  try {
    const dir = path.join(app.getPath('userData'), 'logs');
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, 'updater.log'), `${new Date().toISOString()} ${msg}\n`, 'utf8');
  } catch {}
}

async function runAutoUpdateCheck({ manual = false } = {}) {
  if (updateCheckInFlight) return updateCheckInFlight;
  updateCheckInFlight = (async () => {
    const curVer = app.getVersion();
    lastUpdateStatus = {
      state: 'checking',
      currentVersion: curVer,
      remoteVersion: curVer,
      checkedAt: Date.now(),
      message: 'در حال بررسی نسخه جدید در گیت‌هاب...',
    };
    const res = await updater.checkForUpdate(curVer, { isPackaged: app.isPackaged });
    if (res.error) {
      updaterLog(`check skipped/failed (${res.error})`);
      lastUpdateStatus = {
        state: res.error === 'no-release' ? 'up-to-date' : 'error',
        currentVersion: curVer,
        remoteVersion: res.remoteVersion || curVer,
        checkedAt: Date.now(),
        message: res.error === 'no-release'
          ? 'شما از آخرین نسخه استفاده می‌کنید.'
          : (manual ? `خطا در بررسی بروزرسانی (${res.error})` : ''),
      };
      return lastUpdateStatus;
    }

    if (!res.available) {
      updaterLog(`up-to-date (${curVer}, remote=${res.remoteVersion})`);
      lastUpdateStatus = {
        state: 'up-to-date',
        currentVersion: curVer,
        remoteVersion: res.remoteVersion || curVer,
        checkedAt: Date.now(),
        message: 'شما از آخرین نسخه استفاده می‌کنید.',
      };
      return lastUpdateStatus;
    }

    updaterLog(`update found: ${curVer} -> ${res.remoteVersion} (${res.assetKind})`);
    lastUpdateStatus = {
      state: 'downloading',
      currentVersion: curVer,
      remoteVersion: res.remoteVersion,
      checkedAt: Date.now(),
      message: `در حال دانلود نسخه ${res.remoteVersion}...`,
    };
    try {
      if (Notification.isSupported()) {
        new Notification({
          title: APP_DISPLAY_NAME,
          body: `نسخه جدید ${res.remoteVersion} یافت شد؛ در حال دانلود و بروزرسانی خودکار...`,
          icon: getToastNotificationIcon(),
          silent: true,
        }).show();
      }
    } catch {}

    try {
      await updater.prepareAndLaunchUpdater(res, {
        isPackaged: app.isPackaged,
        appPath: app.getAppPath(),
        execPath: process.execPath,
        workDir: path.join(app.getPath('userData'), 'update-staging'),
        logPath: path.join(app.getPath('userData'), 'logs', 'apply-update.log'),
      });
      updaterLog(`updater staged for ${res.remoteVersion}; quitting to apply & relaunch`);
      lastUpdateStatus = {
        state: 'installing',
        currentVersion: curVer,
        remoteVersion: res.remoteVersion,
        checkedAt: Date.now(),
        message: `در حال نصب نسخه ${res.remoteVersion} و اجرای مجدد...`,
      };
      isQuitting = true;
      setTimeout(() => app.quit(), 250);
      return lastUpdateStatus;
    } catch (err) {
      updaterLog(`update apply failed :: ${err?.stack || err}`);
      lastUpdateStatus = {
        state: 'error',
        currentVersion: curVer,
        remoteVersion: res.remoteVersion,
        checkedAt: Date.now(),
        message: `خطا در دانلود یا نصب نسخه جدید: ${err?.message || err}`,
      };
      return lastUpdateStatus;
    }
  })().finally(() => {
    updateCheckInFlight = null;
  });
  return updateCheckInFlight;
}

ipcMain.handle('app:version', e => {
  if (!isTrustedSender(e, ['settings.html'])) return null;
  return {
    version: app.getVersion(),
    repo: updater.DEFAULT_REPO,
    status: lastUpdateStatus,
  };
});

ipcMain.handle('app:check-update', async e => {
  if (!isTrustedSender(e, ['settings.html'])) return null;
  return await runAutoUpdateCheck({ manual: true });
});
