'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('widgetApi', {
  onState: cb => ipcRenderer.on('widget:state', (_, data) => cb(data)),
  onPaused: cb => ipcRenderer.on('widget:paused', (_, paused) => cb(paused)),
  resize: dims => ipcRenderer.send('widget:resize', dims),
  beginNativeDrag: () => ipcRenderer.send('widget:native-drag'),
  setCalendarOffset: offset => ipcRenderer.send('widget:cal-offset', offset),
  openMenu: () => ipcRenderer.send('widget:menu'),
  openSettings: () => ipcRenderer.send('widget:open-settings'),
  toggleTodo: id => ipcRenderer.send('widget:toggle-todo', String(id || '')),
  setIgnoreMouse: ignore => ipcRenderer.send('widget:ignore-mouse', Boolean(ignore)),
  // Flight alarm: double-click on the Azan icon (main ignores it unless the developer key is set).
  flight: () => ipcRenderer.send('widget:flight'),
});
