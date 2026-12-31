const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('trayMenuAPI', {
  onState: (cb) => {
    const handler = (_ev, payload) => cb(payload);
    ipcRenderer.on('tray-menu:state', handler);
    return () => ipcRenderer.removeListener('tray-menu:state', handler);
  },
  onTheme: (cb) => {
    const handler = (_ev, theme) => cb(theme);
    ipcRenderer.on('tray-menu:theme', handler);
    return () => ipcRenderer.removeListener('tray-menu:theme', handler);
  },
  invokeAction: (action, payload) => {
    ipcRenderer.send('tray-menu:action', { action, payload });
  },
  requestClose: () => {
    ipcRenderer.send('tray-menu:close');
  },
  reportContentHeight: (height) => {
    ipcRenderer.send('tray-menu:resize', height);
  },
});
