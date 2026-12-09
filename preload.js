'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('widgetApi', {
  onState: cb => ipcRenderer.on('widget:state', (_, data) => cb(data)),
  onWallPos: cb => ipcRenderer.on('widget:wall-pos', (_, data) => cb(data)),
  onPaused: cb => ipcRenderer.on('widget:paused', (_, paused) => cb(paused)),
  resize: dims => ipcRenderer.send('widget:resize', dims),
  beginNativeDrag: () => ipcRenderer.send('widget:native-drag'),
  setCalendarOffset: offset => ipcRenderer.send('widget:cal-offset', offset),
  openMenu: () => ipcRenderer.send('widget:menu'),
  openSettings: () => ipcRenderer.send('widget:open-settings'),
  setIgnoreMouse: ignore => ipcRenderer.send('widget:ignore-mouse', Boolean(ignore)),
  // Flight alarm: double-click on the Azan icon triggers the flight sequence.
  flight: (mode) => ipcRenderer.send('widget:flight', mode),
  // Google Tasks real-time CRUD + Calendar reminder + reconnect
  syncTasks: listId => ipcRenderer.invoke('tasks:sync', listId),
  getJalaliMonth: offset => ipcRenderer.invoke('tasks:jalali-month', offset),
  createTask: payload => ipcRenderer.invoke('tasks:create', payload),
  updateTask: payload => ipcRenderer.invoke('tasks:update', payload),
  deleteTask: payload => ipcRenderer.invoke('tasks:delete', payload),
  clearCompletedTasks: listId => ipcRenderer.invoke('tasks:clear-completed', listId),
  createTaskList: title => ipcRenderer.invoke('tasks:create-list', title),
  deleteTaskList: listId => ipcRenderer.invoke('tasks:delete-list', listId),
  remindTask: payload => ipcRenderer.invoke('tasks:remind', payload),
  reconnectGoogle: () => ipcRenderer.invoke('tasks:reconnect-google'),
});
