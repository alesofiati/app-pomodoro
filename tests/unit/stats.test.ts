import { describe, expect, it } from 'vitest'
import { addDays, computeStreak, weekDates } from '@shared/stats'

describe('addDays', () => {
  it('atravessa meses, anos e anos bissextos', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
    expect(addDays('2026-03-10', -10)).toBe('2026-02-28')
  })
})

describe('weekDates', () => {
  it('vai de segunda a domingo', () => {
    // 2026-12-09 é quarta-feira.
    expect(weekDates('2026-12-09')).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ])
  })

  it('domingo pertence à semana que começou na segunda anterior', () => {
    expect(weekDates('2026-12-13')[0]).toBe('2026-12-07')
    expect(weekDates('2026-12-14')[0]).toBe('2026-12-14')
  })
})

describe('computeStreak', () => {
  const today = '2026-12-09'

  it('conta dias seguidos até hoje', () => {
    expect(computeStreak(['2026-12-09', '2026-12-08', '2026-12-07', '2026-12-05'], today)).toBe(3)
  })

  it('sem pomodoro hoje, mantém a sequência que terminou ontem', () => {
    expect(computeStreak(['2026-12-08', '2026-12-07'], today)).toBe(2)
  })

  it('zera quando ontem e hoje estão vazios', () => {
    expect(computeStreak(['2026-12-07', '2026-12-06'], today)).toBe(0)
    expect(computeStreak([], today)).toBe(0)
  })

  it('atravessa a virada de mês', () => {
    expect(computeStreak(['2026-12-01', '2026-11-30', '2026-11-29'], '2026-12-01')).toBe(3)
  })
})
