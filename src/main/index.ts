import { join } from 'node:path'
import { app, ipcMain, type BrowserWindow } from 'electron'
import type Database from 'better-sqlite3'
import { APP_ID, APP_NAME, DB_FILE_NAME, MAIN_WINDOW } from '@shared/constants'
import { IpcChannel, type AppInfo } from '@shared/ipc'
import { openDatabase } from './db/connection'
import { createSecureWindow, loadRenderer } from './windows'

let mainWindow: BrowserWindow | null = null
let db: Database.Database | null = null

// Precisa vir antes de qualquer notificação no Windows.
app.setAppUserModelId(APP_ID)

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  })

  app.whenReady().then(() => {
    db = openDatabase(join(app.getPath('userData'), DB_FILE_NAME))
    registerIpc()
    mainWindow = createMainWindow()
  })

  app.on('window-all-closed', () => app.quit())

  app.on('will-quit', () => {
    db?.close()
    db = null
  })
}

function createMainWindow(): BrowserWindow {
  const win = createSecureWindow({
    width: MAIN_WINDOW.width,
    height: MAIN_WINDOW.height,
    useContentSize: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    show: false,
    title: APP_NAME,
    backgroundColor: '#16171C',
    autoHideMenuBar: true,
  })
  win.once('ready-to-show', () => win.show())
  win.on('closed', () => {
    mainWindow = null
  })
  void loadRenderer(win)
  return win
}

function registerIpc(): void {
  ipcMain.handle(IpcChannel.AppInfo, (): AppInfo => {
    return { name: APP_NAME, version: app.getVersion(), platform: process.platform }
  })
}
