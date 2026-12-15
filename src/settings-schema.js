'use strict';

/*
 * settings-schema.js - single source of truth for widget settings.
 *
 * Every persisted key is declared once here with its type, bounds, default, the settings.html
 * control that edits it and whether the renderer consumes it. defaults(), sanitizePatch(),
 * migrateSettings() and payloadFor() are all derived from this table, and
 * test/settings-schema.test.js fails if the UI, the payload and this table drift apart.
 */

const SCHEMA_VERSION = 19;

/**
 * type:     'bool' | 'num' | 'enum' | 'str' | 'obj' | 'arr' | 'secret'
 * default:  value used on a fresh install
 * min/max:  numeric clamp (numbers only)
 * uiId:     id of the settings.html control (or uiIds for multi-control keys)
 * consumer: 'renderer' -> sent in the widget state payload, 'main' -> main process only
 * secret:   encrypted value that must never reach the settings page
 * maxLen:   string length cap
 */
const SCHEMA = {
  // ---- appearance / glass layer ----
  // The card paints its own glass in CSS (a frozen slice of the wallpaper behind it), so there is
  // one glass look with two sliders: frost strength here and the card opacity below.
  glassFrost: { type: 'num', min: 0, max: 100, default: 55, uiId: 'glassFrost', consumer: 'renderer' },
  glassOpacity: { type: 'num', min: 0, max: 88, default: 28, uiId: 'glassOpacity', consumer: 'renderer' },
  glassBorderAlpha: { type: 'num', min: 0, max: 65, default: 22, uiId: 'glassBorderAlpha', consumer: 'renderer' },
  glassSheen: { type: 'bool', default: true, uiId: 'glassSheen', consumer: 'renderer' },
  adaptiveContrast: { type: 'bool', default: true, uiId: 'adaptiveContrast', consumer: 'renderer' },
  tempBoxStyle: { type: 'enum', values: ['glass', 'subtle', 'none'], default: 'glass', uiId: 'tempBoxStyle', consumer: 'renderer' },
  showTempBox: { type: 'bool', default: true, consumer: 'renderer' },

  // ---- font ----
  fontMode: { type: 'enum', values: ['vazirmatn', 'system', 'custom'], default: 'vazirmatn', uiId: 'fontMode', consumer: 'renderer' },
  customFontName: { type: 'str', default: '', maxLen: 120, uiId: 'customFontName', consumer: 'renderer' },
  fontScale: { type: 'num', min: 85, max: 115, default: 100, uiId: 'fontScale', consumer: 'renderer' },

  // ---- layout ----
  widgetWidth: { type: 'num', min: 220, max: 460, default: 288, uiId: 'widgetWidth', consumer: 'renderer' },
  layoutMode: { type: 'enum', values: ['standard', 'wide', 'strip'], default: 'standard', uiId: 'presetGrid', consumer: 'renderer' },
  paddingPx: { type: 'num', min: 8, max: 24, default: 15, uiId: 'paddingPx', consumer: 'renderer' },
  cornerRadius: { type: 'num', min: 10, max: 28, default: 22, uiId: 'cornerRadius', consumer: 'renderer' },
  shadowMode: { type: 'enum', values: ['soft', 'strong', 'none'], default: 'soft', uiId: 'shadowMode', consumer: 'renderer' },

  // ---- sections ----
  sectionOrder: { type: 'arr', default: ['header', 'weather', 'azan'], uiId: 'sectionOrderList', consumer: 'renderer' },
  sectionsEnabled: { type: 'obj', default: { header: true, weather: true, azan: true }, consumer: 'renderer' },
  showGearIcon: { type: 'bool', default: true, uiId: 'showGearIcon', consumer: 'renderer' },
  showDividers: { type: 'bool', default: true, uiId: 'showDividers', consumer: 'renderer' },
  showGregorianDate: { type: 'bool', default: true, uiId: 'showGregorianDate', consumer: 'renderer' },
  showAqi: { type: 'bool', default: true, uiId: 'showAqi', consumer: 'renderer' },
  showHourlyForecast: { type: 'bool', default: true, uiId: 'showHourlyForecast', consumer: 'renderer' },
  showDailyForecast: { type: 'bool', default: true, uiId: 'showDailyForecast', consumer: 'renderer' },
  showAzanClock: { type: 'bool', default: true, uiId: 'showAzanClock', consumer: 'renderer' },
  showWorkCounter: { type: 'bool', default: true, uiId: 'showWorkCounter', consumer: 'renderer' },

  // ---- scene fx ----
  fxMode: { type: 'enum', values: ['full', 'subtle', 'tint', 'off'], default: 'full', uiId: 'fxMode', consumer: 'renderer' },
  enableAnimations: { type: 'bool', default: true, consumer: 'renderer' },
  dynamicTint: { type: 'bool', default: true, consumer: 'renderer' },

  // ---- location, weather, azan ----
  cityName: { type: 'str', default: 'تهران', maxLen: 80, uiId: 'presetCitySelect', consumer: 'main' },
  latitude: { type: 'num', min: -90, max: 90, default: 35.6892, uiId: 'cityQuery', consumer: 'main' },
  longitude: { type: 'num', min: -180, max: 180, default: 51.389, consumer: 'main' },
  tempUnit: { type: 'enum', values: ['C', 'F'], default: 'C', uiId: 'tempUnit', consumer: 'renderer' },
  refreshMinutes: { type: 'num', min: 1, max: 120, default: 5, uiId: 'refreshMinutes', consumer: 'main' },
  azanMethod: { type: 'enum', values: ['tehran', 'jafari', 'makkah', 'mwl'], default: 'tehran', uiId: 'azanMethod', consumer: 'main' },
  azanOffsets: { type: 'obj', default: { sobh: 0, zuhr: 0, maghrib: 0 }, uiIds: ['offSobh', 'offZuhr', 'offMaghrib'], consumer: 'main' },
  // One colour per prayer, shared by the widget's Azan animation and the full-screen pulse.
  azanColors: { type: 'obj', default: { sobh: '#9fb8ff', zuhr: '#fff1c2', maghrib: '#ff8a4c' }, uiIds: ['azanColorSobh', 'azanColorZuhr', 'azanColorMaghrib'], consumer: 'main' },
  // Which prayers play the Azan sequence (widget look + toast + fullscreen pulse).
  azanPrayers: { type: 'obj', default: { sobh: true, zuhr: true, maghrib: true }, uiIds: ['playSobh', 'playZuhr', 'playMaghrib'], consumer: 'main' },
  notifyAzanEnabled: { type: 'bool', default: true, uiId: 'notifyAzanEnabled', consumer: 'main' },
  notifyBeforeAzan: { type: 'bool', default: false, uiId: 'notifyBeforeAzan', consumer: 'main' },
  azanScreenPulse: { type: 'bool', default: true, uiId: 'azanScreenPulse', consumer: 'main' },
  notifyWorkEndEnabled: { type: 'bool', default: true, consumer: 'main' },
  notifyFlightEnabled: { type: 'bool', default: true, consumer: 'main' },
  notifyCalendarEnabled: { type: 'bool', default: true, consumer: 'main' },
  workStart: { type: 'num', min: 0, max: 1439, default: 420, uiId: 'workStartTime', consumer: 'renderer' },
  // Automatic start = the first widget launch of the day − 3 minutes (persisted for the day);
  // the end is always +9 hours.
  workAutoStart: { type: 'bool', default: true, uiId: 'workAutoStart', consumer: 'main' },
  weekendMode: { type: 'enum', values: ['thufri', 'fri'], default: 'thufri', uiId: 'weekendMode', consumer: 'renderer' },
  idleMs: { type: 'num', min: 0, max: 300000, default: 45000, uiId: 'idleMs', consumer: 'renderer' },

  // ---- window (main process only) ----
  displayId: { type: 'num', min: 0, max: 1e9, default: null, uiId: 'displayIdSelect', consumer: 'main', nullable: true },
  lockPosition: { type: 'bool', default: true, uiId: 'lockPosition', consumer: 'main' },
  zOrderMode: { type: 'enum', values: ['desktop', 'topmost'], default: 'desktop', uiId: 'zOrderMode', consumer: 'main' },
  startWithWindows: { type: 'bool', default: false, uiId: 'startWithWindows', consumer: 'main' },
  autoUpdate: { type: 'bool', default: true, uiId: 'autoUpdate', consumer: 'main' },
  x: { type: 'num', min: -20000, max: 20000, default: null, consumer: 'main', nullable: true },
  y: { type: 'num', min: -20000, max: 20000, default: null, consumer: 'main', nullable: true },

  // ---- Google (secrets are stored encrypted and never sent to the settings page) ----
  googleClientId: { type: 'str', default: '', maxLen: 200, uiId: 'googleClientId', consumer: 'main' },
  googleClientSecretEnc: { type: 'secret', default: '', uiId: 'googleClientSecret', consumer: 'main' },
  googleIcsUrlEnc: { type: 'secret', default: '', uiId: 'googleIcsUrl', consumer: 'main' },
  googleOAuthEnc: { type: 'secret', default: '', consumer: 'main' },
  googleOAuthEmail: { type: 'str', default: '', maxLen: 200, consumer: 'main' },

};

/** Controls that intentionally have no persisted key (search boxes, one-shot inputs). */
const UI_ONLY_CONTROLS = {
  cityQuery: 'search box; result is applied to cityName/latitude/longitude',
  weatherPreviewMode: 'developer mode: live weather scene preview, never persisted',
};

const DEFAULT_SECTION_ORDER = SCHEMA.sectionOrder.default;
const KNOWN_SECTIONS = DEFAULT_SECTION_ORDER.slice();

function isPlainObject(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function clampNum(v, min, max) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  if (typeof min === 'number' && n < min) return min;
  if (typeof max === 'number' && n > max) return max;
  return n;
}

/** Coerces one value to the declared type; returns undefined when it must be dropped. */
function coerce(key, value) {
  const spec = SCHEMA[key];
  if (!spec) return undefined;
  switch (spec.type) {
    case 'bool':
      return typeof value === 'boolean' ? value : undefined;
    case 'num':
      if (value === null && spec.nullable) return null;
      {
        const n = clampNum(value, spec.min, spec.max);
        return n === null ? undefined : n;
      }
    case 'enum':
      return spec.values.includes(value) ? value : undefined;
    case 'str':
      if (typeof value !== 'string') return undefined;
      return value.slice(0, spec.maxLen || 500);
    case 'secret':
      // Secrets arrive as plaintext over IPC and are encrypted by the main handler.
      return typeof value === 'string' ? value : undefined;
    case 'obj':
      return isPlainObject(value) ? value : undefined;
    case 'arr':
      return Array.isArray(value) ? value : undefined;
    default:
      return undefined;
  }
}

/** Defaults for every schema key (a fresh settings object). */
function defaults() {
  const out = {};
  for (const [key, spec] of Object.entries(SCHEMA)) {
    out[key] = isPlainObject(spec.default)
      ? { ...spec.default }
      : Array.isArray(spec.default)
        ? spec.default.slice()
        : spec.default;
  }
  return out;
}

/** Keys the widget renderer consumes, derived from the schema instead of a hand written list. */
function payloadKeys() {
  return Object.keys(SCHEMA).filter(key => SCHEMA[key].consumer === 'renderer');
}

/** Projection of a settings object used by buildStatePayload(). */
function payloadFor(settings) {
  const out = {};
  for (const key of payloadKeys()) {
    if (!settings || settings[key] === undefined) continue;
    const coerced = coerce(key, settings[key]);
    out[key] = coerced === undefined ? SCHEMA[key].default : coerced;
  }
  if (out.sectionOrder && !validSectionOrder(out.sectionOrder)) out.sectionOrder = DEFAULT_SECTION_ORDER.slice();
  if (out.sectionsEnabled && !isPlainObject(out.sectionsEnabled)) out.sectionsEnabled = { ...SCHEMA.sectionsEnabled.default };
  return out;
}

function validSectionOrder(order) {
  return Array.isArray(order)
    && order.length === KNOWN_SECTIONS.length
    && KNOWN_SECTIONS.every(k => order.includes(k));
}

function clampOffset(n) {
  return Math.max(-15, Math.min(15, Math.trunc(Number(n) || 0)));
}

function normalizeAzanOffsets(src, base) {
  const merged = { ...(base || SCHEMA.azanOffsets.default), ...(isPlainObject(src) ? src : {}) };
  return {
    sobh: clampOffset(merged.sobh),
    zuhr: clampOffset(merged.zuhr),
    maghrib: clampOffset(merged.maghrib),
  };
}

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

/** Keeps only valid #rrggbb values, falling back to that prayer's default colour. */
function normalizeAzanColors(src, base) {
  const merged = { ...(base || SCHEMA.azanColors.default), ...(isPlainObject(src) ? src : {}) };
  const pick = key => (HEX_COLOR_RE.test(String(merged[key] || '')) ? String(merged[key]).toLowerCase() : SCHEMA.azanColors.default[key]);
  return { sobh: pick('sobh'), zuhr: pick('zuhr'), maghrib: pick('maghrib') };
}

/** Keeps only booleans; every prayer plays by default. */
function normalizeAzanPrayers(src, base) {
  const merged = { ...(base || SCHEMA.azanPrayers.default), ...(isPlainObject(src) ? src : {}) };
  const pick = key => merged[key] !== false;
  return { sobh: pick('sobh'), zuhr: pick('zuhr'), maghrib: pick('maghrib') };
}

/**
 * Pure legacy migration. Only files written before schema 13 are reinterpreted, and the retired
 * 'acrylic' / 'matte' / 'none' backdrop fields are dropped: the glass look is fixed now, so they
 * are not written back to settings.json on every load.
 */
function migrateSettings(parsed, baseDefaults) {
  const src = isPlainObject(parsed) ? parsed : {};
  const defaultsObj = baseDefaults || defaults();
  const out = { ...defaultsObj, ...src };
  const version = Number(src.schemaVersion) || 0;

  if (version < 13) {
    out.lockPosition = src.lockPosition !== undefined ? Boolean(src.lockPosition) : true;
    if (typeof src.azanScreenPulse !== 'boolean') out.azanScreenPulse = true;
  }

  delete out.glassBlur;
  delete out.glassBlurStrength;
  delete out.glassLiquidStrength;
  delete out.glassBackdropMode;
  // Schema 16 left the card default at 256 (the work counter and the weather line wrapped) and
  // schema 17 trims it to 288 because 320 was too wide on the desktop. Each step only follows the
  // default the previous schema shipped, so a width the user picks by hand is never overwritten.
  if (version < 16 && out.widgetWidth === 256) out.widgetWidth = SCHEMA.widgetWidth.default;
  if (version < 17 && out.widgetWidth === 320) out.widgetWidth = SCHEMA.widgetWidth.default;
  // Schema 19 retired the Gmail unread section and its IMAP credentials.
  out.sectionOrder = (Array.isArray(out.sectionOrder) ? out.sectionOrder : []).filter(key => key !== 'gmail');
  delete out.gmailAddress;
  delete out.gmailAppPasswordEnc;
  if (!validSectionOrder(out.sectionOrder)) out.sectionOrder = DEFAULT_SECTION_ORDER.slice();
  out.sectionsEnabled = { ...defaultsObj.sectionsEnabled, ...(isPlainObject(src.sectionsEnabled) ? src.sectionsEnabled : {}) };
  delete out.sectionsEnabled.gmail;
  // Retired todo / Microsoft integration: its section, path and credentials are not written back.
  delete out.sectionsEnabled.todos;
  delete out.oneDriveLocalPath;
  delete out.oneDriveCloudPath;
  delete out.msClientId;
  delete out.msOAuthEnc;
  delete out.msOAuthEmail;
  delete out.syncMsToDo;
  delete out.syncOneDriveCloud;
  delete out.showDoneTodos;
  delete out.maxTodosShown;
  out.azanOffsets = normalizeAzanOffsets(
    isPlainObject(src.azanOffsets) ? src.azanOffsets : {
      sobh: src.offsetSobh || 0,
      zuhr: src.offsetZuhr || 0,
      maghrib: src.offsetMaghrib || 0,
    },
    defaultsObj.azanOffsets
  );
  out.azanColors = normalizeAzanColors(src.azanColors, defaultsObj.azanColors);
  out.azanPrayers = normalizeAzanPrayers(src.azanPrayers, defaultsObj.azanPrayers);
  if (typeof out.adaptiveContrast !== 'boolean') out.adaptiveContrast = SCHEMA.adaptiveContrast.default;
  // Schema 15 dropped the manual tone switcher: the card colour is always derived from the
  // wallpaper under it plus the Windows accent, so a stored choice is removed instead of being
  // written back to settings.json on every load.
  delete out.glassTone;
  out.schemaVersion = SCHEMA_VERSION;
  return out;
}

/** Plaintext IPC names that carry a secret but are stored under an *Enc key. */
const SECRET_PLAIN_KEYS = {
  googleClientSecret: 'googleClientSecretEnc',
  googleIcsUrl: 'googleIcsUrlEnc',
};

/**
 * Validates an incoming settings patch against the schema. Unknown keys are dropped, numbers
 * are clamped, enums are whitelisted and blank secrets are ignored (so an empty password field
 * never erases a stored credential).
 */
function sanitizePatch(raw, current) {
  const out = {};
  if (!isPlainObject(raw)) return out;
  for (const [key, value] of Object.entries(raw)) {
    if (key.startsWith('__')) continue;
    if (SECRET_PLAIN_KEYS[key]) {
      const str = typeof value === 'string' ? value : '';
      if (!str.trim()) continue; // blank means "keep the stored secret"
      out[key] = str;
      continue;
    }
    const spec = SCHEMA[key];
    if (!spec) continue;
    if (spec.type === 'secret') {
      const str = typeof value === 'string' ? value : '';
      if (!str.trim()) continue;
      out[key] = str;
      continue;
    }
    if (key === 'sectionOrder') {
      const order = value;
      if (validSectionOrder(order)) out.sectionOrder = order.slice();
      continue;
    }
    if (key === 'sectionsEnabled') {
      if (!isPlainObject(value)) continue;
      const base = isPlainObject(current?.sectionsEnabled) ? current.sectionsEnabled : SCHEMA.sectionsEnabled.default;
      out.sectionsEnabled = { ...base, ...value };
      continue;
    }
    if (key === 'azanOffsets') {
      out.azanOffsets = normalizeAzanOffsets(value, current?.azanOffsets);
      continue;
    }
    if (key === 'azanColors') {
      out.azanColors = normalizeAzanColors(value, current?.azanColors);
      continue;
    }
    if (key === 'azanPrayers') {
      out.azanPrayers = normalizeAzanPrayers(value, current?.azanPrayers);
      continue;
    }
    const coerced = coerce(key, value);
    if (coerced !== undefined) out[key] = coerced;
  }
  return out;
}

/** uiId -> settings key lookup, used by tests and the settings page. */
function controls() {
  const map = {};
  for (const [key, spec] of Object.entries(SCHEMA)) {
    if (spec.uiId) map[spec.uiId] = key;
    for (const id of spec.uiIds || []) map[id] = key;
  }
  return map;
}

/** Every settings.html control id (kept in sync by the schema test). */
function uiControlIds() {
  const ids = Object.keys(controls());
  for (const key of Object.keys(SECRET_PLAIN_KEYS)) if (!ids.includes(key)) ids.push(key);
  return ids;
}

const api = {
  SCHEMA_VERSION,
  SCHEMA,
  UI_ONLY_CONTROLS,
  DEFAULT_SECTION_ORDER,
  SECRET_PLAIN_KEYS,
  defaults,
  sanitizePatch,
  migrateSettings,
  payloadKeys,
  payloadFor,
  normalizeAzanOffsets,
  normalizeAzanColors,
  normalizeAzanPrayers,
  validSectionOrder,
  controls,
  uiControlIds,
  clampNum,
};

if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.WidgetSettingsSchema = api;
