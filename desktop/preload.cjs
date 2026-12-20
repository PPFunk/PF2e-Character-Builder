// Gives the page a small "desktop" object: the app version, and update notices.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  version: () => ipcRenderer.invoke('app-version'),
  onUpdate: (cb) => ipcRenderer.on('update-available', (_e, v) => cb(v)),
  pending: () => ipcRenderer.invoke('pending-update'),
  installUpdate: () => ipcRenderer.invoke('install-update'),
  checkUpdate: () => ipcRenderer.invoke('check-update'),
});
