import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, resolveSettings, sanitizeSettings } from '@shared/settings'

describe('sanitizeSettings', () => {
  it('prende os números aos limites e arredonda', () => {
    expect(
      sanitizeSettings({ focusMin: 500, shortBreakMin: 0, longBreakMin: 14.6, longBreakEvery: 1 }),
    ).toEqual({ focusMin: 90, shortBreakMin: 1, longBreakMin: 15, longBreakEvery: 2 })
  })

  it('descarta tipos errados, NaN e chaves desconhecidas', () => {
    expect(
      sanitizeSettings({ focusMin: '30', sound: 'yes', shortBreakMin: NaN, hack: true }),
    ).toEqual({})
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

describe('resolveSettings', () => {
  it('completa com os padrões', () => {
    expect(resolveSettings({ focusMin: 50 })).toEqual({ ...DEFAULT_SETTINGS, focusMin: 50 })
  })
})
