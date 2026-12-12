const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronFiles', {
  onOpenFile: cb => ipcRenderer.on('open-file', (e, f) => cb(f)),
  ready: () => ipcRenderer.send('renderer-ready'),
  registerType: () => ipcRenderer.invoke('register-file-type'),
  setLang: l => ipcRenderer.send('set-lang', l),
  onCloseRequest: cb => ipcRenderer.on('close-request', () => cb()),
  forceClose: () => ipcRenderer.send('force-close'),
});
contextBridge.exposeInMainWorld('electronSerial', {
  onPortList: cb => ipcRenderer.on('serial-port-list', (e, ports) => cb(ports)),
  choosePort: portId => ipcRenderer.send('serial-port-chosen', portId),
});
