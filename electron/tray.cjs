const { app, Menu, Tray, nativeImage, ipcMain, powerMonitor } = require('electron')
const path = require('path')

function createTray(win, showWindow) {
  const mac = process.platform === 'darwin'
  const size = mac ? 18 : 32
  const icon = nativeImage.createFromPath(path.join(__dirname, '../dist/favicon.png'))
  if (icon.isEmpty()) throw new Error('Не найдена иконка приложения')
  const tray = new Tray(icon.resize({ width: size, height: size }))
  const refresh = () => win.webContents.send('tray:refresh')

  function update({ status, dayProgress, weekProgress, synced }) {
    const messages = {
      disconnected: 'Подключите GitLab',
      loading: 'Синхронизация…',
      error: 'Ошибка синхронизации',
      ready: 'Обновлено в ' + synced,
    }
    const lines = []
    if (status === 'ready') {
      lines.push('Сегодня ' + dayProgress, 'С понедельника ' + weekProgress)
    }
    lines.push(messages[status])
    tray.setToolTip(['GitLab Time Tracker', ...lines].join('\n'))
    tray.setContextMenu(Menu.buildFromTemplate([
      ...lines.map(label => ({ label, enabled: false })),
      { type: 'separator' },
      { label: 'Открыть GitLab Time Tracker', click: showWindow },
      { label: 'Синхронизировать', enabled: status === 'ready' || status === 'error', click: refresh },
      { type: 'separator' },
      { label: 'Выйти', click: () => app.quit() },
    ]))
  }

  update({ status: 'loading' })
  if (!mac) tray.on('click', showWindow)
  function receive(event, summary) {
    if (event.senderFrame === win.webContents.mainFrame) update(summary)
  }
  ipcMain.on('tray:update', receive)
  const timer = setInterval(refresh, 5 * 60 * 1000)
  powerMonitor.on('resume', refresh)
  win.once('closed', () => {
    clearInterval(timer)
    powerMonitor.off('resume', refresh)
    ipcMain.off('tray:update', receive)
    tray.destroy()
  })
}

module.exports = createTray
