const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('trackerTray', {
  update: (summary) => ipcRenderer.send('tray:update', summary),
  onRefresh(callback) {
    const listener = () => callback()
    ipcRenderer.on('tray:refresh', listener)
    return () => ipcRenderer.removeListener('tray:refresh', listener)
  },
})
