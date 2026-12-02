'use strict';

/*
 * settings-store.js - crash safe settings persistence.
 *
 * A settings write goes to `settings.json.tmp` first and is then renamed over the real file, so
 * a killed process can never leave a half written settings.json behind. Failures are reported to
 * <userData>/logs/settings.log instead of being swallowed.
 */

const fs = require('fs');
const path = require('path');

function logDirFor(filePath) {
  return path.join(path.dirname(filePath), 'logs');
}

/** Appends an ISO timestamped line to <logDir>/settings.log. Never throws. */
function logError(logDir, message, error) {
  try {
    fs.mkdirSync(logDir, { recursive: true });
    const detail = error && error.stack ? error.stack : String(error || '');
    fs.appendFileSync(
      path.join(logDir, 'settings.log'),
      `${new Date().toISOString()} ${message}${detail ? ' :: ' + detail : ''}\n`,
      'utf8'
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Writes JSON atomically: temp file in the same directory, fsync, rename.
 * @returns {{ok: true} | {ok: false, error: Error}}
 */
function writeJsonAtomic(filePath, value) {
  const dir = path.dirname(filePath);
  const tmp = `${filePath}.${process.pid}.tmp`;
  let fd = null;
  try {
    fs.mkdirSync(dir, { recursive: true });
    const text = JSON.stringify(value, null, 2);
    fd = fs.openSync(tmp, 'w');
    fs.writeFileSync(fd, text, 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tmp, filePath);
    return { ok: true };
  } catch (error) {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
    }
    try { fs.rmSync(tmp, { force: true }); } catch {}
    return { ok: false, error };
  }
}

/** Atomic write + failure logging. @returns {{ok: boolean, error?: Error}} */
function saveSettingsFile(filePath, value) {
  const res = writeJsonAtomic(filePath, value);
  if (!res.ok) logError(logDirFor(filePath), `failed to save ${path.basename(filePath)}`, res.error);
  return res;
}

function readSettingsFile(filePath) {
  try {
    return { ok: true, data: JSON.parse(fs.readFileSync(filePath, 'utf8')) };
  } catch (error) {
    return { ok: false, error };
  }
}

module.exports = { writeJsonAtomic, saveSettingsFile, readSettingsFile, logError, logDirFor };
