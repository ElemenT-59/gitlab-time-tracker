const { app, Menu, Tray, nativeImage, ipcMain, powerMonitor } = require('electron')
const path = require('path')

function createTray(win, showWindow) {
  const mac = process.platform === 'darwin'
  const icon = nativeImage.createFromPath(path.join(__dirname, mac ? 'trayTemplate.png' : '../dist/favicon.png'))
  if (icon.isEmpty()) throw new Error('Не найдена иконка приложения')
  if (mac) icon.setTemplateImage(true)
  const tray = new Tray(mac ? icon : icon.resize({ width: 32, height: 32 }))
  let menu
  let hasSummary = false
  let pendingOpen
  let status = 'loading'
  let timer

  function refresh() {
    if (status === 'ready' || status === 'error') win.webContents.send('tray:refresh')
  }

  function showMenu() {
    clearTimeout(pendingOpen)
    pendingOpen = null
    tray.popUpContextMenu(menu)
  }

  function openMenu() {
    if (pendingOpen) return
    if (status === 'disconnected') return showMenu()
    // Native menus are snapshots. Allow a short refresh, then show cached data on slow networks.
    pendingOpen = setTimeout(showMenu, 800)
    refresh()
  }

  function update({ status, dayProgress, weekProgress, synced }) {
    const messages = {
      disconnected: 'Подключите GitLab',
      loading: 'Синхронизация…',
      error: 'Ошибка синхронизации',
      ready: 'Обновлено в ' + synced,
    }
    hasSummary = status === 'ready'
    const lines = []
    if (status === 'ready') {
      lines.push('Сегодня ' + dayProgress, 'С понедельника ' + weekProgress)
    }
    lines.push(messages[status])
    tray.setToolTip(['GitLab Time Tracker', ...lines].join('\n'))
    menu = Menu.buildFromTemplate([
      ...lines.map(label => ({ label, enabled: false })),
      { type: 'separator' },
      { label: 'Открыть GitLab Time Tracker', click: showWindow },
      { label: 'Синхронизировать', enabled: status === 'ready' || status === 'error', click: refresh },
      { type: 'separator' },
      { label: 'Выйти', click: () => app.quit() },
    ])
  }

  update({ status })
  tray.on('click', mac ? openMenu : showWindow)
  tray.on('right-click', openMenu)
  win.on('focus', refresh)

  function receive(event, summary) {
    if (event.senderFrame !== win.webContents.mainFrame) return
    status = summary.status
    if (status === 'loading' || status === 'disconnected') {
      clearInterval(timer)
      const minutes = summary.minutes
      if (Number.isInteger(minutes) && minutes >= 1 && minutes <= 60) {
        timer = setInterval(refresh, minutes * 60_000)
      }
    }
    if (status === 'loading') {
      if (!hasSummary) update(summary)
      return
    }
    update(summary)
    if (pendingOpen) showMenu()
  }
  ipcMain.on('tray:update', receive)
  powerMonitor.on('resume', refresh)
  win.once('closed', () => {
    clearInterval(timer)
    clearTimeout(pendingOpen)
    powerMonitor.off('resume', refresh)
    ipcMain.off('tray:update', receive)
    tray.destroy()
  })
}

module.exports = createTray
