'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pulseApi', {
  onInit: cb => ipcRenderer.on('pulse:init', (_, data) => cb(data)),
});
