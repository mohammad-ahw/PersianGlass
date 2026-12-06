'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('settingsApi', {
  getAll: () => ipcRenderer.invoke('settings:get'),
  // Live preview while dragging (no disk write); update persists on 'change'.
  preview: patch => ipcRenderer.invoke('settings:preview', patch),
  update: patch => ipcRenderer.invoke('settings:update', patch),
  resetDefaults: () => ipcRenderer.invoke('settings:reset'),
  exportSettings: () => ipcRenderer.invoke('settings:export'),
  importSettings: () => ipcRenderer.invoke('settings:import'),
  onAccentChanged: cb => ipcRenderer.on('settings:accent', (_, accent) => cb(accent)),
  resetPosition: () => ipcRenderer.send('settings:reset-pos'),
  openDataDir: () => ipcRenderer.send('settings:open-dir'),
  openExternalUrl: url => ipcRenderer.send('system:open-url', url),
  // Today's work session: the auto-detected start, its fixed 9-hour end and the raw boot minute.
  getWorkSession: () => ipcRenderer.invoke('work:session'),
  getPresets: () => ipcRenderer.invoke('city:presets'),
  getSystemFonts: () => ipcRenderer.invoke('system:fonts'),
  searchCities: q => ipcRenderer.invoke('city:search', q),
  detectIp: () => ipcRenderer.invoke('city:detect-ip'),
  startGoogleOAuth: (clientId, clientSecret) => ipcRenderer.invoke('google:oauth-start', { clientId, clientSecret }),
  disconnectGoogleOAuth: () => ipcRenderer.invoke('google:oauth-disconnect'),
  testGoogleSync: () => ipcRenderer.invoke('google:sync-now'),
  // OneDrive & To-Do
  browseOneDriveFile: () => ipcRenderer.invoke('onedrive:browse-file'),
  createDefaultOneDriveFile: () => ipcRenderer.invoke('onedrive:create-default'),
  addLocalTodo: title => ipcRenderer.invoke('onedrive:add-todo', title),
  startMsOAuth: clientId => ipcRenderer.invoke('onedrive:oauth-start', clientId),
  disconnectMsOAuth: () => ipcRenderer.invoke('onedrive:oauth-disconnect'),
  syncOneDriveNow: () => ipcRenderer.invoke('onedrive:sync-now'),
  listCloudFiles: () => ipcRenderer.invoke('onedrive:cloud-list'),
  createCloudSample: cloudPath => ipcRenderer.invoke('onedrive:cloud-create-sample', cloudPath),
  addCloudTodo: (target, title) => ipcRenderer.invoke('onedrive:add-cloud-todo', { target, title }),
  // Developer mode
  testAzanSequence: key => ipcRenderer.invoke('dev:azan-test', key),
  testFlight: () => ipcRenderer.invoke('dev:flight-test'),
  testWorkEndPulse: () => ipcRenderer.invoke('dev:workend-test'),
  stopAzanPreview: () => ipcRenderer.invoke('dev:azan-stop'),
  getAzanLog: () => ipcRenderer.invoke('dev:azan-log'),
  setWeatherPreview: mode => ipcRenderer.invoke('dev:weather-preview', mode),
  getWeatherStatus: () => ipcRenderer.invoke('dev:weather-status'),
  testWeatherConnection: () => ipcRenderer.invoke('dev:weather-connection'),
  refreshWeatherNow: () => ipcRenderer.invoke('dev:weather-refresh'),
  openLogsDir: () => ipcRenderer.send('settings:open-logs'),
  getAppVersion: () => ipcRenderer.invoke('app:version'),
  checkForUpdate: () => ipcRenderer.invoke('app:check-update'),
  close: () => ipcRenderer.send('settings:close'),
});
