const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('overlayAPI', {
  onToast: (cb) => {
    const handler = (_ev, payload) => cb(payload);
    ipcRenderer.on('overlay:toast', handler);
    return () => ipcRenderer.removeListener('overlay:toast', handler);
  },
  onLockOsd: (cb) => {
    const handler = (_ev, payload) => cb(payload);
    ipcRenderer.on('overlay:lock-osd', handler);
    return () => ipcRenderer.removeListener('overlay:lock-osd', handler);
  },
  onTheme: (cb) => {
    const handler = (_ev, theme) => cb(theme);
    ipcRenderer.on('overlay:theme', handler);
    return () => ipcRenderer.removeListener('overlay:theme', handler);
  },
  onClear: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('overlay:clear', handler);
    return () => ipcRenderer.removeListener('overlay:clear', handler);
  },
  notifyIdle: (channel, seq) => {
    ipcRenderer.send('overlay:idle', channel, seq);
  },
});
