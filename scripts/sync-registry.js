'use strict';

const fs = require('fs');
const path = require('path');
const {
  APP_DISPLAY_NAME,
  ensureToastRegistryIdentity,
  syncAutoStartRegistryIfChanged,
} = require('../src/app-identity');

if (process.platform !== 'win32') process.exit(0);

const rootDir = path.resolve(__dirname, '..');
const appData = process.env.APPDATA || path.join(require('os').homedir(), 'AppData', 'Roaming');
const userDataDir = path.join(appData, 'persian-glass-widget');

const res = ensureToastRegistryIdentity({
  userDataDir,
  iconIcoPath: path.join(rootDir, 'assets', 'icon.ico'),
  iconPngPath: path.join(rootDir, 'assets', 'icon.png'),
});

const builtExe = path.join(rootDir, 'dist', 'win-unpacked', `${APP_DISPLAY_NAME}.exe`);
const runSync = fs.existsSync(builtExe)
  ? syncAutoStartRegistryIfChanged({ targetExePath: builtExe })
  : { updated: false };

console.log(`[sync-registry] toastUpdated=${res.updated} autoStartUpdated=${runSync.updated}`);
