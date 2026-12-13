import { describe, expect, it } from 'vitest'
import { formatClock, formatFocusTime, localDate } from '@shared/format'
import { initialState, toSnapshot } from '@shared/timer'
import { DEFAULT_SETTINGS } from '@shared/settings'

describe('formatação', () => {
  it('formatClock', () => {
    expect(formatClock(1500)).toBe('25:00')
    expect(formatClock(59)).toBe('00:59')
    expect(formatClock(5400)).toBe('90:00')
    expect(formatClock(-3)).toBe('00:00')
  })

  it('formatFocusTime', () => {
    expect(formatFocusTime(0)).toBe('0h00')
    expect(formatFocusTime(4500)).toBe('1h15')
    expect(formatFocusTime(59)).toBe('0h00')
  })

  it('localDate usa o fuso local', () => {
    const d = new Date(2026, 0, 5, 23, 59)
    expect(localDate(d.getTime())).toBe('2026-01-05')
  })
})

describe('toSnapshot', () => {
  it('arredonda o restante para cima', () => {
    const s = { ...initialState(DEFAULT_SETTINGS, 'study'), remainingMs: 200 }
    expect(toSnapshot(s, DEFAULT_SETTINGS)).toMatchObject({ remainingSec: 1, totalSec: 1500 })
  })
})
