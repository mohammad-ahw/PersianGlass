'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// First-run wizard bridge. It talks to the same settings/city channels as the settings page,
// plus wizard:complete / wizard:close to finish onboarding and the Google OAuth start.
contextBridge.exposeInMainWorld('wizardApi', {
  getState: () => ipcRenderer.invoke('settings:get'),
  getPresets: () => ipcRenderer.invoke('city:presets'),
  searchCities: q => ipcRenderer.invoke('city:search', q),
  detectIp: () => ipcRenderer.invoke('city:detect-ip'),
  update: patch => ipcRenderer.invoke('settings:update', patch),
  startGoogleOAuth: (clientId, clientSecret) => ipcRenderer.invoke('google:oauth-start', { clientId, clientSecret }),
  openExternal: url => ipcRenderer.send('system:open-url', url),
  complete: () => ipcRenderer.invoke('wizard:complete'),
  skip: () => ipcRenderer.send('wizard:close'),
});
