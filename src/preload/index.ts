import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IpcChannel, type PomodoroApi } from '@shared/ipc'

function subscribe<T>(channel: string, listener: (payload: T) => void): () => void {
  const handler = (_event: IpcRendererEvent, payload: T) => listener(payload)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

// Só funções nomeadas. Nunca expor ipcRenderer inteiro.
const api: PomodoroApi = {
  getAppInfo: () => ipcRenderer.invoke(IpcChannel.AppInfo),
  timer: {
    command: (cmd) => ipcRenderer.send(IpcChannel.TimerCommand, cmd),
    get: () => ipcRenderer.invoke(IpcChannel.TimerGet),
    onState: (listener) => subscribe(IpcChannel.TimerState, listener),
    onStageEnded: (listener) => subscribe(IpcChannel.TimerStageEnded, listener),
  },
  stats: {
    get: () => ipcRenderer.invoke(IpcChannel.StatsGet),
  },
  theme: {
    get: () => ipcRenderer.invoke(IpcChannel.ThemeGet),
    onChange: (listener) => subscribe(IpcChannel.ThemeState, listener),
  },
  window: {
    setBadge: (open) => ipcRenderer.send(IpcChannel.WindowBadge, open),
    badgeHover: (expanded) => ipcRenderer.send(IpcChannel.WindowBadgeHover, expanded),
    badgeDrag: (event) => ipcRenderer.send(IpcChannel.WindowBadgeDrag, event),
  },
  settings: {
    get: () => ipcRenderer.invoke(IpcChannel.SettingsGet),
    set: (patch) => ipcRenderer.invoke(IpcChannel.SettingsSet, patch),
  },
}

contextBridge.exposeInMainWorld('pomodoro', api)
