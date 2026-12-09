/**
 * Contrato IPC entre telas e processo principal.
 * Todo canal novo: nome `dominio:acao`, declarado aqui, exposto no preload
 * como função nomeada e validado no principal.
 */
export const IpcChannel = {
  AppInfo: 'app:info',
} as const

export type IpcChannelName = (typeof IpcChannel)[keyof typeof IpcChannel]

export interface AppInfo {
  name: string
  version: string
  /** process.platform do principal (ex.: "win32", "linux"). */
  platform: string
}

/** API exposta às telas em `window.pomodoro`. */
export interface PomodoroApi {
  getAppInfo(): Promise<AppInfo>
}
