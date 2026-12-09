import { join } from 'node:path'
import { app, BrowserWindow, ipcMain, powerMonitor } from 'electron'
import type Database from 'better-sqlite3'
import type { Settings } from '@shared/settings'
import { APP_ID, APP_NAME, DB_FILE_NAME, MAIN_WINDOW } from '@shared/constants'
import { localDate } from '@shared/format'
import {
  IpcChannel,
  parseTimerCommand,
  type AppInfo,
  type StageEndedEvent,
  type StatsSummary,
} from '@shared/ipc'
import { openDatabase } from './db/connection'
import { createSessionsRepo, type SessionsRepo } from './db/sessions-repo'
import { createSettingsRepo } from './db/settings-repo'
import { notifyStageEnded } from './notify'
import { buildStats } from './stats'
import { TimerController } from './timer'
import { createSecureWindow, loadRenderer } from './windows'

let mainWindow: BrowserWindow | null = null
let db: Database.Database | null = null
let timer: TimerController | null = null

// Testes e2e usam uma pasta de dados própria, para não tocar no banco real.
const userDataOverride = process.env['POMODORO_USER_DATA_DIR']
if (userDataOverride) app.setPath('userData', userDataOverride)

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
    const sessionsRepo = createSessionsRepo(db)
    const settingsRepo = createSettingsRepo(db)
    let settings = settingsRepo.get()

    timer = new TimerController({
      settings: () => settings,
      onChange: (snapshot) => broadcast(IpcChannel.TimerState, snapshot),
      onStageEnded: (ended, next) => {
        sessionsRepo.record(ended)
        // Só avisa quando a etapa chegou ao fim; pular e reiniciar são ações da pessoa.
        if (ended.status !== 'completed') return
        notifyStageEnded(next.mode)
        const event: StageEndedEvent = {
          endedMode: ended.mode,
          completed: true,
          nextMode: next.mode,
          playSound: settings.sound,
        }
        broadcast(IpcChannel.TimerStageEnded, event)
      },
    })

    // Ao acordar da suspensão, recalcula já: se passou do endAt, encerra uma vez.
    powerMonitor.on('resume', () => timer?.tick())

    registerIpc(sessionsRepo)

    ipcMain.handle(IpcChannel.SettingsGet, (): Settings => settings)
    ipcMain.handle(IpcChannel.SettingsSet, (_event, patch: unknown): Settings => {
      // settingsRepo.set valida tipos e limites e ignora o resto.
      settings = settingsRepo.set(patch)
      timer?.settingsChanged()
      mainWindow?.setAlwaysOnTop(settings.alwaysOnTop)
      return settings
    })

    mainWindow = createMainWindow(settings)
  })

  app.on('window-all-closed', () => app.quit())

  app.on('will-quit', () => {
    timer?.dispose()
    db?.close()
    db = null
  })
}

function broadcast(channel: string, payload: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(channel, payload)
  }
}

function createMainWindow(settings: Settings): BrowserWindow {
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
    alwaysOnTop: settings.alwaysOnTop,
    webPreferences: {
      // O som do fim de etapa toca sem clique, mesmo com a janela escondida.
      autoplayPolicy: 'no-user-gesture-required',
      backgroundThrottling: false,
    },
  })
  win.once('ready-to-show', () => win.show())
  win.on('closed', () => {
    mainWindow = null
  })
  void loadRenderer(win)
  return win
}

function registerIpc(sessionsRepo: SessionsRepo): void {
  ipcMain.handle(IpcChannel.AppInfo, (): AppInfo => {
    return { name: APP_NAME, version: app.getVersion(), platform: process.platform }
  })

  ipcMain.on(IpcChannel.TimerCommand, (_event, input: unknown) => {
    const cmd = parseTimerCommand(input)
    if (cmd) timer?.command(cmd)
  })

  ipcMain.handle(IpcChannel.TimerGet, () => timer?.snapshot())

  ipcMain.handle(IpcChannel.StatsGet, (): StatsSummary => {
    return buildStats(sessionsRepo, localDate(Date.now()))
  })
}
