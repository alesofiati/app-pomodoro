import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
import { openDatabase } from '../../src/main/db/connection'
import { createSessionsRepo } from '../../src/main/db/sessions-repo'
import { buildStats } from '../../src/main/stats'

let db: Database.Database

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

/** Insere direto com local_date fixa, como se gravada naquele dia. */
function seed(rows: [date: string, mode: string, status: string, sec: number, profile?: string][]) {
  const insert = db.prepare(
    `INSERT INTO sessions (mode, planned_sec, actual_sec, status, started_at, ended_at, local_date, profile)
     VALUES (?, ?, ?, ?, '2026-01-01T00:00:00.000Z', '2026-01-01T00:25:00.000Z', ?, ?)`,
  )
  for (const [date, mode, status, sec, profile = 'study'] of rows) {
    insert.run(mode, sec, sec, status, date, profile)
  }
}

describe('estatísticas', () => {
  // Hoje: quarta, 2026-12-09. Semana: 07 a 13.
  const today = '2026-12-09'

  beforeEach(() => {
    seed([
      ['2026-12-04', 'focus', 'completed', 1500], // sexta passada, quebra antes do sábado
      ['2026-12-06', 'focus', 'completed', 1500], // domingo passado
      ['2026-12-07', 'focus', 'completed', 1500],
      ['2026-12-07', 'focus', 'completed', 1500],
      ['2026-12-07', 'focus', 'skipped', 600],
      ['2026-12-08', 'focus', 'completed', 1500],
      ['2026-12-08', 'short', 'completed', 300],
      ['2026-12-09', 'focus', 'completed', 1500],
      ['2026-12-09', 'focus', 'completed', 3000],
      ['2026-12-09', 'focus', 'completed', 1200],
      ['2026-12-09', 'focus', 'reset', 400],
    ])
  })

  it('bate com as linhas da tabela sessions', () => {
    const stats = buildStats(createSessionsRepo(db), today, 'all')
    expect(stats.today).toEqual({ pomodoros: 3, focusSec: 5700 })
    expect(stats.streakDays).toBe(4) // 06, 07, 08, 09
    expect(stats.week.days.map((d) => d.pomodoros)).toEqual([2, 1, 3, 0, 0, 0, 0])
    expect(stats.week.total).toBe(6)
    expect(stats.week.todayIndex).toBe(2)
    expect(stats.week.days[0]?.date).toBe('2026-12-07')
  })

  it('a semana não inclui o domingo anterior', () => {
    const repo = createSessionsRepo(db)
    expect(repo.perDay('2026-12-07', '2026-12-13', null).has('2026-12-06')).toBe(false)
  })

  it('activeDays ignora datas futuras e vem em ordem decrescente', () => {
    seed([['2026-12-20', 'focus', 'completed', 1500]])
    expect(createSessionsRepo(db).activeDays(today, null).slice(0, 3)).toEqual([
      '2026-12-09',
      '2026-12-08',
      '2026-12-07',
    ])
  })

  it('banco vazio dá zeros', () => {
    db.exec('DELETE FROM sessions')
    const stats = buildStats(createSessionsRepo(db), today, 'all')
    expect(stats).toMatchObject({ streakDays: 0, week: { total: 0 }, today: { pomodoros: 0 } })
  })
})

describe('consultas por perfil', () => {
  const today = '2026-12-09'

  beforeEach(() => {
    seed([
      ['2026-12-07', 'focus', 'completed', 1500, 'study'],
      ['2026-12-08', 'focus', 'completed', 3000, 'work'],
      ['2026-12-09', 'focus', 'completed', 1500, 'study'],
      ['2026-12-09', 'focus', 'completed', 1500, 'study'],
      ['2026-12-09', 'focus', 'completed', 3000, 'work'],
      ['2026-12-09', 'focus', 'skipped', 900, 'work'],
      ['2026-12-09', 'short', 'completed', 600, 'work'],
    ])
  })

  it('o dia filtra por perfil e Todos é a soma', () => {
    const repo = createSessionsRepo(db)
    const study = repo.day(today, 'study')
    const work = repo.day(today, 'work')
    expect(study).toEqual({ pomodoros: 2, focusSec: 3000 })
    expect(work).toEqual({ pomodoros: 1, focusSec: 3000 })
    expect(repo.day(today, null)).toEqual({
      pomodoros: study.pomodoros + work.pomodoros,
      focusSec: study.focusSec + work.focusSec,
    })
  })

  it('por dia e dias ativos respeitam o perfil', () => {
    const repo = createSessionsRepo(db)
    expect([...repo.perDay('2026-12-07', '2026-12-13', 'work')]).toEqual([
      ['2026-12-08', 1],
      ['2026-12-09', 1],
    ])
    expect(repo.activeDays(today, 'study')).toEqual(['2026-12-09', '2026-12-07'])
    expect(repo.activeDays(today, null)).toEqual(['2026-12-09', '2026-12-08', '2026-12-07'])
  })
})

describe('buildStats com filtro de perfil', () => {
  const today = '2026-12-09'

  beforeEach(() => {
    seed([
      ['2026-12-07', 'focus', 'completed', 1500, 'study'],
      ['2026-12-08', 'focus', 'completed', 3000, 'work'],
      ['2026-12-09', 'focus', 'completed', 1500, 'study'],
      ['2026-12-09', 'focus', 'completed', 3000, 'work'],
      ['2026-12-09', 'focus', 'skipped', 900, 'work'],
    ])
  })

  it('cada perfil conta só as suas sessões, e Todos é a soma', () => {
    const repo = createSessionsRepo(db)
    const all = buildStats(repo, today, 'all')
    const study = buildStats(repo, today, 'study')
    const work = buildStats(repo, today, 'work')
    // O resumo diz de que filtro são os números (o título da tela usa isso).
    expect([all.filter, study.filter, work.filter]).toEqual(['all', 'study', 'work'])
    expect(work.today).toEqual({ pomodoros: 1, focusSec: 3000 })
    expect(work.week.total).toBe(2)
    expect(work.streakDays).toBe(2)
    expect(study.streakDays).toBe(1)
    expect(all.today.pomodoros).toBe(study.today.pomodoros + work.today.pomodoros)
    expect(all.today.focusSec).toBe(study.today.focusSec + work.today.focusSec)
    expect(all.week.total).toBe(study.week.total + work.week.total)
    all.week.days.forEach((d, i) => {
      expect(d.pomodoros).toBe(
        (study.week.days[i]?.pomodoros ?? 0) + (work.week.days[i]?.pomodoros ?? 0),
      )
    })
  })
})
