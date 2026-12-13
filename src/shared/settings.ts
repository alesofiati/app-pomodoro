import {
  PROFILE_DEFAULTS,
  PROFILES,
  SETTINGS_LIMITS,
  THEMES,
  type Profile,
  type ProfileTimers,
  type Theme,
} from './constants'

export type { Profile, ProfileTimers } from './constants'

export interface Settings {
  /** Tempos de cada perfil. */
  profiles: Record<Profile, ProfileTimers>
  /** Perfil sugerido no começo do próximo ciclo. */
  lastProfile: Profile
  badgeOnFocusStart: boolean
  autoStartBreaks: boolean
  autoStartFocus: boolean
  sound: boolean
  alwaysOnTop: boolean
  closeToTray: boolean
  theme: Theme
}

/** Mudança parcial: só as chaves enviadas, e em cada perfil só os campos enviados. */
export type SettingsPatch = Partial<Omit<Settings, 'profiles'>> & {
  profiles?: Partial<Record<Profile, Partial<ProfileTimers>>>
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  profiles: { study: { ...PROFILE_DEFAULTS.study }, work: { ...PROFILE_DEFAULTS.work } },
  lastProfile: 'study',
  badgeOnFocusStart: true,
  autoStartBreaks: true,
  autoStartFocus: false,
  sound: true,
  alwaysOnTop: false,
  closeToTray: true,
  theme: 'system',
}

type TimerKey = keyof ProfileTimers
type BooleanKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]

const TIMER_KEYS = Object.keys(SETTINGS_LIMITS) as TimerKey[]
const BOOLEAN_KEYS = (Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]).filter(
  (k): k is BooleanKey => typeof DEFAULT_SETTINGS[k] === 'boolean',
)

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

function sanitizeTimers(input: unknown): Partial<ProfileTimers> {
  if (!isObject(input)) return {}
  const out: Partial<ProfileTimers> = {}
  for (const key of TIMER_KEYS) {
    const value = input[key]
    if (typeof value !== 'number' || !Number.isFinite(value)) continue
    const { min, max } = SETTINGS_LIMITS[key]
    out[key] = Math.min(max, Math.max(min, Math.round(value)))
  }
  return out
}

/**
 * Valida valores que vieram de fora (IPC ou banco). Ignora chaves e perfis
 * desconhecidos e valores de tipo errado; números são arredondados e presos aos limites.
 */
export function sanitizeSettings(input: unknown): SettingsPatch {
  if (!isObject(input)) return {}
  const out: SettingsPatch = {}
  const profiles = input['profiles']
  if (isObject(profiles)) {
    out.profiles = {}
    for (const profile of PROFILES) {
      if (profile in profiles) out.profiles[profile] = sanitizeTimers(profiles[profile])
    }
  }
  for (const key of BOOLEAN_KEYS) {
    const value = input[key]
    if (typeof value === 'boolean') out[key] = value
  }
  const theme = input['theme']
  if ((THEMES as readonly unknown[]).includes(theme)) out.theme = theme as Theme
  const lastProfile = input['lastProfile']
  if ((PROFILES as readonly unknown[]).includes(lastProfile))
    out.lastProfile = lastProfile as Profile
  return out
}

/** Junta a `current` os valores válidos de `patch`, campo a campo e perfil a perfil. */
export function mergeSettings(current: Readonly<Settings>, patch: unknown): Settings {
  const { profiles: patchProfiles, ...rest } = sanitizeSettings(patch)
  const profiles = {} as Record<Profile, ProfileTimers>
  for (const profile of PROFILES) {
    profiles[profile] = { ...current.profiles[profile], ...patchProfiles?.[profile] }
  }
  return { ...current, ...rest, profiles }
}

/** Configurações completas: padrões sobrepostos pelos valores válidos de `input`. */
export function resolveSettings(input: unknown): Settings {
  return mergeSettings(DEFAULT_SETTINGS, input)
}
