import { describe, expect, it } from 'vitest'
import { PROFILE_DEFAULTS } from '@shared/constants'
import {
  DEFAULT_SETTINGS,
  mergeSettings,
  resolveSettings,
  sanitizeSettings,
} from '@shared/settings'

describe('sanitizeSettings', () => {
  it('prende os tempos de cada perfil aos limites e arredonda', () => {
    expect(
      sanitizeSettings({
        profiles: {
          study: { focusMin: 500, shortBreakMin: 0, longBreakMin: 14.6, longBreakEvery: 1 },
        },
      }),
    ).toEqual({
      profiles: { study: { focusMin: 90, shortBreakMin: 1, longBreakMin: 15, longBreakEvery: 2 } },
    })
  })

  it('descarta tipos errados, NaN e chaves desconhecidas', () => {
    expect(
      sanitizeSettings({
        profiles: { work: { focusMin: '30', shortBreakMin: NaN, hack: 1 } },
        sound: 'yes',
        hack: true,
      }),
    ).toEqual({ profiles: { work: {} } })
  })

  it('ignora perfis malformados ou desconhecidos e as chaves planas antigas', () => {
    for (const input of [
      { profiles: 'x' },
      { profiles: { work: null } },
      { profiles: { hack: { focusMin: 30 } } },
      { lastProfile: 'x' },
      { focusMin: 30 },
    ]) {
      const out = sanitizeSettings(input)
      expect(out).not.toHaveProperty('focusMin')
      expect(out).not.toHaveProperty('lastProfile')
      expect(out.profiles ?? {}).not.toHaveProperty('hack')
      expect(out.profiles?.work ?? {}).toEqual({})
    }
  })

  it('aceita o último perfil usado', () => {
    expect(sanitizeSettings({ lastProfile: 'work' })).toEqual({ lastProfile: 'work' })
  })

  it('aceita booleanos', () => {
    expect(sanitizeSettings({ sound: false, alwaysOnTop: true })).toEqual({
      sound: false,
      alwaysOnTop: true,
    })
  })

  it('tema: aceita só escuro, claro ou sistema', () => {
    expect(sanitizeSettings({ theme: 'light' })).toEqual({ theme: 'light' })
    expect(sanitizeSettings({ theme: 'system' })).toEqual({ theme: 'system' })
    expect(sanitizeSettings({ theme: 'blue' })).toEqual({})
    expect(sanitizeSettings({ theme: true })).toEqual({})
  })

  it('não quebra com entradas que não são objeto', () => {
    expect(sanitizeSettings(null)).toEqual({})
    expect(sanitizeSettings(42)).toEqual({})
  })
})

describe('mergeSettings', () => {
  it('mudar um perfil não mexe no outro', () => {
    const merged = mergeSettings(DEFAULT_SETTINGS, { profiles: { work: { focusMin: 45 } } })
    expect(merged.profiles.work).toEqual({ ...PROFILE_DEFAULTS.work, focusMin: 45 })
    expect(merged.profiles.study).toEqual(PROFILE_DEFAULTS.study)
  })

  it('não altera os padrões nem compartilha objetos com eles', () => {
    const merged = mergeSettings(DEFAULT_SETTINGS, { profiles: { study: { focusMin: 30 } } })
    merged.profiles.work.focusMin = 1
    expect(DEFAULT_SETTINGS.profiles.study.focusMin).toBe(25)
    expect(DEFAULT_SETTINGS.profiles.work.focusMin).toBe(50)
  })
})

describe('resolveSettings', () => {
  it('completa com os padrões dos dois perfis e sugere Estudo', () => {
    expect(resolveSettings({})).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS.lastProfile).toBe('study')
    expect(DEFAULT_SETTINGS.profiles).toEqual({
      study: { focusMin: 25, shortBreakMin: 5, longBreakMin: 15, longBreakEvery: 4 },
      work: { focusMin: 50, shortBreakMin: 10, longBreakMin: 20, longBreakEvery: 3 },
    })
  })

  it('campos que faltam num perfil caem no padrão daquele perfil', () => {
    expect(resolveSettings({ profiles: { work: { focusMin: 40 } } }).profiles.work).toEqual({
      ...PROFILE_DEFAULTS.work,
      focusMin: 40,
    })
  })
})
