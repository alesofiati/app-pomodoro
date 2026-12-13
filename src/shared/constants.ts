/** Identidade do app. O APP_ID precisa ser igual ao appId do electron-builder.yml. */
export const APP_ID = 'com.alexandre.pomodoro'
export const APP_NAME = 'Pomodoro'
export const DB_FILE_NAME = 'pomodoro.db'

export const MAIN_WINDOW = { width: 380, height: 640 } as const
/**
 * Pílula do badge, sempre com os controles à mostra. Não muda de tamanho com
 * o mouse: redimensionar a janela sob o cursor fazia o ponteiro sumir.
 */
export const BADGE_WINDOW = { width: 332, height: 52 } as const
/** Margem transparente em volta da pílula, para a borda acesa do último minuto. */
export const BADGE_MARGIN = 6
/** Nos últimos segundos, o badge acende a borda. */
export const LAST_MINUTE_SEC = 60

export const TIMER_MODES = ['focus', 'short', 'long'] as const
export type TimerMode = (typeof TIMER_MODES)[number]

/** Tema da janela principal. "system" segue o sistema operacional. */
export const THEMES = ['dark', 'light', 'system'] as const
export type Theme = (typeof THEMES)[number]

export const SESSION_STATUSES = ['completed', 'skipped', 'reset'] as const
export type SessionStatus = (typeof SESSION_STATUSES)[number]

/** Limites das configurações, em minutos (ou ciclos), validados no processo principal. */
export const SETTINGS_LIMITS = {
  focusMin: { min: 1, max: 90 },
  shortBreakMin: { min: 1, max: 30 },
  longBreakMin: { min: 1, max: 60 },
  longBreakEvery: { min: 2, max: 8 },
} as const

/** Perfis de uso. Cada um tem seus tempos; o resto das configurações é único. */
export const PROFILES = ['study', 'work'] as const
export type Profile = (typeof PROFILES)[number]

export interface ProfileTimers {
  focusMin: number
  shortBreakMin: number
  longBreakMin: number
  longBreakEvery: number
}

/** Padrões de cada perfil; "Restaurar padrão" volta a eles. */
export const PROFILE_DEFAULTS: Readonly<Record<Profile, Readonly<ProfileTimers>>> = {
  study: { focusMin: 25, shortBreakMin: 5, longBreakMin: 15, longBreakEvery: 4 },
  work: { focusMin: 50, shortBreakMin: 10, longBreakMin: 20, longBreakEvery: 3 },
}
