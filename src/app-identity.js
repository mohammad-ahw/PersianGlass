'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const APP_DISPLAY_NAME = 'Persian Glass Widget';
const APP_USER_MODEL_ID = 'com.persian.glasswidget';

/**
 * Copies srcPath to destPath only when destPath is missing or its bytes differ.
 * Returns { path, changed }.
 */
function syncFileIfChanged(srcPath, destPath) {
  try {
    if (!srcPath || !fs.existsSync(srcPath)) return { path: '', changed: false };
    const srcBuf = fs.readFileSync(srcPath);
    if (!srcBuf.length) return { path: '', changed: false };
    if (fs.existsSync(destPath)) {
      try {
        const destBuf = fs.readFileSync(destPath);
        if (destBuf.length === srcBuf.length && Buffer.compare(destBuf, srcBuf) === 0) {
          return { path: destPath, changed: false };
        }
      } catch {}
    }
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.writeFileSync(destPath, srcBuf);
    return { path: destPath, changed: true };
  } catch {
    return { path: '', changed: false };
  }
}

/** Reads a REG_SZ value from the Windows Registry, returning '' if absent. */
function readRegValue(key, valueName, execFn = execFileSync) {
  try {
    const out = execFn('reg.exe', ['query', key, '/v', valueName], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 4000,
    });
    const line = String(out || '').split(/\r?\n/).find(row => row.includes('REG_SZ')) || '';
    return line.replace(/^.*REG_SZ\s+/, '').trim();
  } catch {
    return '';
  }
}

/**
 * Ensures the per-user AppUserModelId registry entry matches the current app name and icon.
 * If the icon files or registry values changed, deletes the stale key and writes the current one.
 */
function ensureToastRegistryIdentity({
  userDataDir,
  iconIcoPath,
  iconPngPath,
  displayName = APP_DISPLAY_NAME,
  appUserModelId = APP_USER_MODEL_ID,
  execFn = execFileSync,
  platform = process.platform,
} = {}) {
  if (!userDataDir) return { updated: false, iconIco: '', iconPng: '' };
  const ico = syncFileIfChanged(iconIcoPath, path.join(userDataDir, 'app-icon.ico'));
  const png = syncFileIfChanged(iconPngPath, path.join(userDataDir, 'app-icon.png'));
  const iconUri = ico.path || png.path || '';

  if (platform !== 'win32') {
    return { updated: ico.changed || png.changed, iconIco: ico.path, iconPng: png.path };
  }

  const key = `HKCU\\Software\\Classes\\AppUserModelId\\${appUserModelId}`;
  const curName = readRegValue(key, 'DisplayName', execFn);
  const curIcon = readRegValue(key, 'IconUri', execFn);
  const needsUpdate = ico.changed || png.changed || curName !== displayName || (iconUri && curIcon !== iconUri);

  if (needsUpdate) {
    try {
      execFn('reg.exe', ['delete', key, '/f'], { windowsHide: true, timeout: 4000 });
    } catch {}
    try {
      execFn('reg.exe', ['add', key, '/v', 'DisplayName', '/t', 'REG_SZ', '/d', displayName, '/f'], {
        windowsHide: true,
        timeout: 4000,
      });
      if (iconUri) {
        execFn('reg.exe', ['add', key, '/v', 'IconUri', '/t', 'REG_SZ', '/d', iconUri, '/f'], {
          windowsHide: true,
          timeout: 4000,
        });
      }
    } catch {}
  }

  return { updated: needsUpdate, iconIco: ico.path, iconPng: png.path };
}

/**
 * If an auto-start entry already exists in HKCU\...\Run and points to a different executable,
 * deletes the stale value and writes the current targetExePath.
 */
function syncAutoStartRegistryIfChanged({
  targetExePath,
  appUserModelId = APP_USER_MODEL_ID,
  execFn = execFileSync,
  platform = process.platform,
} = {}) {
  if (platform !== 'win32' || !targetExePath) return { updated: false };
  const runKey = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
  const current = readRegValue(runKey, appUserModelId, execFn);
  if (!current) return { updated: false };

  const expected = `"${targetExePath}"`;
  if (current.toLowerCase() === expected.toLowerCase()) return { updated: false };

  try {
    execFn('reg.exe', ['delete', runKey, '/v', appUserModelId, '/f'], { windowsHide: true, timeout: 4000 });
  } catch {}
  try {
    execFn('reg.exe', ['add', runKey, '/v', appUserModelId, '/t', 'REG_SZ', '/d', expected, '/f'], {
      windowsHide: true,
      timeout: 4000,
    });
    return { updated: true };
  } catch {
    return { updated: false };
  }
}

module.exports = {
  APP_DISPLAY_NAME,
  APP_USER_MODEL_ID,
  syncFileIfChanged,
  readRegValue,
  ensureToastRegistryIdentity,
  syncAutoStartRegistryIfChanged,
};
