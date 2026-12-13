import { join } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, nativeTheme, powerMonitor } from 'electron'
import type Database from 'better-sqlite3'
import { APP_ID, APP_NAME, DB_FILE_NAME } from '@shared/constants'
import { t } from '@shared/i18n/pt-BR'
import { localDate } from '@shared/format'
import {
  IpcChannel,
  parseBadgeDrag,
  parseSettingsPatch,
  parseStatsFilter,
  parseTimerCommand,
  type AppInfo,
  type ActiveTheme,
  type StageEndedEvent,
  type StatsSummary,
} from '@shared/ipc'
import type { Settings } from '@shared/settings'
import type { TimerSnapshot } from '@shared/timer'
import { openDatabase } from './db/connection'
import { createSessionsRepo } from './db/sessions-repo'
import { createSettingsRepo } from './db/settings-repo'
import { createWindowStateRepo } from './db/window-state-repo'
import { backupDatabase, backupFileName } from './db/backup'
import { notify, notifyStageEnded } from './notify'
import { buildStats } from './stats'
import { TimerController } from './timer'
import { TrayController } from './tray'
import type { TrayAction } from './tray-menu'
import { WindowManager } from './window-manager'
import { x11Relaunch } from './linux-display'

let db: Database.Database | null = null
let timer: TimerController | null = null
let windows: WindowManager | null = null
let tray: TrayController | null = null

// Testes e2e usam uma pasta de dados própria, para não tocar no banco real.
const userDataOverride = process.env['POMODORO_USER_DATA_DIR']
if (userDataOverride) app.setPath('userData', userDataOverride)

// Badge com fundo transparente em alguns drivers Linux.
if (process.platform === 'linux') app.commandLine.appendSwitch('enable-transparent-visuals')

// Precisa vir antes de qualquer notificação no Windows.
app.setAppUserModelId(APP_ID)

// Ubuntu com Wayland: reabre pelo XWayland para o badge arrastar (linux-display.ts).
const relaunch = x11Relaunch(process.platform, process.env, process.argv)

if (relaunch) {
  app.relaunch(relaunch)
  app.exit(0)
} else if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  // Segunda abertura traz a janela completa (também salva quem ficou sem bandeja).
  app.on('second-instance', () => windows?.openFull())
  app.whenReady().then(start)
  app.on('before-quit', () => {
    if (windows) windows.quitting = true
  })
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => {
    timer?.dispose()
    tray?.destroy()
    db?.close()
    db = null
  })
}

function start(): void {
  db = openDatabase(join(app.getPath('userData'), DB_FILE_NAME))
  const sessionsRepo = createSessionsRepo(db)
  const settingsRepo = createSettingsRepo(db)
  let settings = settingsRepo.get()
  let last: TimerSnapshot | null = null

  windows = new WindowManager(
    createWindowStateRepo(db),
    () => settings,
    () => tray?.available ?? false,
  )

  timer = new TimerController({
    settings: () => settings,
    initialProfile: settings.lastProfile,
    // Lembra o perfil já na escolha, para a sugestão valer mesmo se o app fechar.
    onProfileChanged: (lastProfile) => {
      try {
        settings = settingsRepo.set({ lastProfile })
      } catch (err) {
        // Só a sugestão do próximo ciclo se perde; o timer segue com o perfil escolhido.
        console.error('Não foi possível lembrar o último perfil', err)
      }
    },
    onChange: (snapshot) => {
      broadcast(IpcChannel.TimerState, snapshot)
      tray?.update(snapshot)
      windows?.setProgress(snapshot)
      if (settings.badgeOnFocusStart && enteredFocus(last, snapshot)) windows?.openBadge()
      last = snapshot
    },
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
  last = timer.snapshot()

  // Ao acordar da suspensão, recalcula já: se passou do endAt, encerra uma vez.
  powerMonitor.on('resume', () => timer?.tick())

  tray = new TrayController(onTrayAction)
  tray.create(last)

  ipcMain.handle(IpcChannel.AppInfo, (): AppInfo => {
    return { name: APP_NAME, version: app.getVersion(), platform: process.platform }
  })
  ipcMain.on(IpcChannel.TimerCommand, (_event, input: unknown) => {
    const cmd = parseTimerCommand(input)
    if (cmd) timer?.command(cmd)
  })
  ipcMain.handle(IpcChannel.TimerGet, () => timer?.snapshot())
  ipcMain.handle(IpcChannel.ThemeGet, (): ActiveTheme => activeTheme())
  // Muda com a configuração (themeSource) ou com o sistema, no tema "Sistema".
  nativeTheme.on('updated', () => broadcast(IpcChannel.ThemeState, activeTheme()))
  ipcMain.handle(IpcChannel.StatsGet, (_event, filter: unknown): StatsSummary => {
    return buildStats(sessionsRepo, localDate(Date.now()), parseStatsFilter(filter))
  })
  ipcMain.handle(IpcChannel.SettingsGet, (): Settings => settings)
  ipcMain.handle(IpcChannel.SettingsSet, (_event, patch: unknown): Settings => {
    // Valida tipos e limites e ignora o resto (inclusive lastProfile, que é do timer).
    settings = settingsRepo.set(parseSettingsPatch(patch))
    timer?.settingsChanged()
    windows?.applySettings(settings)
    // 'updated' nem sempre dispara ao trocar themeSource: avisa daqui também.
    broadcast(IpcChannel.ThemeState, activeTheme())
    return settings
  })
  ipcMain.on(IpcChannel.WindowBadge, (_event, open: unknown) => {
    if (open === true) windows?.openBadge()
    else if (open === false) windows?.closeBadge()
  })
  ipcMain.on(IpcChannel.WindowBadgeDrag, (_event, input: unknown) => {
    const drag = parseBadgeDrag(input)
    if (drag) windows?.dragBadge(drag)
  })

  // Antes de criar a janela, para ela já nascer com o fundo do tema certo.
  windows.applyTheme(settings)
  windows.createMain()
}

/** Entrou agora em Rodando no modo foco (iniciar, continuar ou início automático). */
function enteredFocus(prev: TimerSnapshot | null, next: TimerSnapshot): boolean {
  const isRunningFocus = (s: TimerSnapshot | null) => s?.status === 'running' && s.mode === 'focus'
  return isRunningFocus(next) && !isRunningFocus(prev)
}

function onTrayAction(action: TrayAction): void {
  switch (action) {
    case 'show':
      windows?.openFull()
      break
    case 'toggle':
      timer?.command({ type: 'toggle' })
      break
    case 'skip':
      timer?.command({ type: 'skip' })
      break
    case 'badge':
      windows?.openBadge()
      break
    case 'backup':
      void exportBackup()
      break
    case 'quit':
      app.quit()
      break
  }
}

async function exportBackup(): Promise<void> {
  if (!db) return
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: t.backup.dialogTitle,
    defaultPath: join(app.getPath('documents'), backupFileName(Date.now())),
    filters: [{ name: t.backup.filterName, extensions: ['db'] }],
  })
  if (canceled || !filePath) return
  try {
    await backupDatabase(db, filePath)
    notify(filePath, t.backup.done)
  } catch {
    notify(filePath, t.backup.failed)
  }
}

/** Tema em uso: themeSource já aplicado, ou o do sistema em "Sistema". */
function activeTheme(): ActiveTheme {
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
}

function broadcast(channel: string, payload: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(channel, payload)
  }
}
