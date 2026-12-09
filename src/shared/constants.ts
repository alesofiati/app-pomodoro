/** Identidade do app. O APP_ID precisa ser igual ao appId do electron-builder.yml. */
export const APP_ID = 'com.alexandre.pomodoro'
export const APP_NAME = 'Pomodoro'
export const DB_FILE_NAME = 'pomodoro.db'

export const MAIN_WINDOW = { width: 380, height: 640 } as const
export const BADGE_WINDOW = { width: 200, height: 52 } as const

export const TIMER_MODES = ['focus', 'short', 'long'] as const
export type TimerMode = (typeof TIMER_MODES)[number]

export const SESSION_STATUSES = ['completed', 'skipped', 'reset'] as const
export type SessionStatus = (typeof SESSION_STATUSES)[number]

/** Limites das configurações, em minutos (ou ciclos), validados no processo principal. */
export const SETTINGS_LIMITS = {
  focusMin: { min: 1, max: 90 },
  shortBreakMin: { min: 1, max: 30 },
  longBreakMin: { min: 1, max: 60 },
  longBreakEvery: { min: 2, max: 8 },
} as const
