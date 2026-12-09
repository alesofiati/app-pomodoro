import { contextBridge, ipcRenderer } from 'electron'
import { IpcChannel, type PomodoroApi } from '@shared/ipc'

// Só funções nomeadas. Nunca expor ipcRenderer inteiro.
const api: PomodoroApi = {
  getAppInfo: () => ipcRenderer.invoke(IpcChannel.AppInfo),
}

contextBridge.exposeInMainWorld('pomodoro', api)
