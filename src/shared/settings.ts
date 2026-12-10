import { SETTINGS_LIMITS, THEMES, type Theme } from './constants'

export interface Settings {
  focusMin: number
  shortBreakMin: number
  longBreakMin: number
  longBreakEvery: number
  badgeOnFocusStart: boolean
  autoStartBreaks: boolean
  autoStartFocus: boolean
  sound: boolean
  alwaysOnTop: boolean
  closeToTray: boolean
  theme: Theme
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  longBreakEvery: 4,
  badgeOnFocusStart: true,
  autoStartBreaks: true,
  autoStartFocus: false,
  sound: true,
  alwaysOnTop: false,
  closeToTray: true,
  theme: 'system',
}

type NumberKey = keyof typeof SETTINGS_LIMITS
type BooleanKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]

const NUMBER_KEYS = Object.keys(SETTINGS_LIMITS) as NumberKey[]
const BOOLEAN_KEYS = (Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]).filter(
  (k): k is BooleanKey => typeof DEFAULT_SETTINGS[k] === 'boolean',
)

/**
 * Valida valores que vieram de fora (IPC ou banco). Ignora chaves desconhecidas
 * e valores de tipo errado; números são arredondados e presos aos limites.
 */
export function sanitizeSettings(input: unknown): Partial<Settings> {
  if (typeof input !== 'object' || input === null) return {}
  const raw = input as Record<string, unknown>
  const out: Partial<Settings> = {}
  for (const key of NUMBER_KEYS) {
    const value = raw[key]
    if (typeof value !== 'number' || !Number.isFinite(value)) continue
    const { min, max } = SETTINGS_LIMITS[key]
    out[key] = Math.min(max, Math.max(min, Math.round(value)))
  }
  for (const key of BOOLEAN_KEYS) {
    const value = raw[key]
    if (typeof value === 'boolean') out[key] = value
  }
  const theme = raw['theme']
  if ((THEMES as readonly unknown[]).includes(theme)) out.theme = theme as Theme
  return out
}

/** Configurações completas: padrões sobrepostos pelos valores válidos de `input`. */
export function resolveSettings(input: unknown): Settings {
  return { ...DEFAULT_SETTINGS, ...sanitizeSettings(input) }
}
