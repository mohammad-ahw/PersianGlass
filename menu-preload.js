'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('menuApi', {
  onInit: cb => ipcRenderer.on('menu:init', (_, data) => cb(data)),
  reportHeight: h => ipcRenderer.send('menu:height', Number(h) || 0),
  select: id => ipcRenderer.send('menu:select', id),
  close: () => ipcRenderer.send('menu:close'),
});
