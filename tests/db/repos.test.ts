import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
import { openDatabase } from '../../src/main/db/connection'
import { createSessionsRepo } from '../../src/main/db/sessions-repo'
import { createSettingsRepo } from '../../src/main/db/settings-repo'
import { PROFILE_DEFAULTS } from '@shared/constants'
import { DEFAULT_SETTINGS } from '@shared/settings'
import type { EndedStage } from '@shared/timer'

let db: Database.Database

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

describe('settings repo', () => {
  it('sem nada salvo, devolve os padrões', () => {
    expect(createSettingsRepo(db).get()).toEqual(DEFAULT_SETTINGS)
  })

  it('grava só valores válidos, um bloco por perfil, e lê de volta', () => {
    const repo = createSettingsRepo(db)
    const result = repo.set({
      profiles: { work: { focusMin: 45, longBreakEvery: 99 } },
      sound: false,
      lastProfile: 'work',
      junk: 1,
      focusMin: 10,
    })
    expect(result.profiles.work).toEqual({
      ...PROFILE_DEFAULTS.work,
      focusMin: 45,
      longBreakEvery: 8,
    })
    expect(result.profiles.study).toEqual(PROFILE_DEFAULTS.study)
    expect(result).toMatchObject({ sound: false, lastProfile: 'work' })
    expect(createSettingsRepo(db).get()).toEqual(result)
    expect(db.prepare('SELECT key FROM settings ORDER BY key').pluck().all()).toEqual([
      'lastProfile',
      'profile.work',
      'sound',
    ])
  })

  it('gravações seguidas num perfil se somam e não mexem no outro', () => {
    const repo = createSettingsRepo(db)
    repo.set({ profiles: { work: { focusMin: 45 } } })
    const result = repo.set({ profiles: { work: { shortBreakMin: 8 } } })
    expect(result.profiles.work).toMatchObject({ focusMin: 45, shortBreakMin: 8 })
    expect(result.profiles.study).toEqual(PROFILE_DEFAULTS.study)
  })

  // Revisão: um bloco vazio gravava os padrões de um perfil que ninguém alterou.
  it('patch de perfil sem nenhum campo válido não grava nada', () => {
    const repo = createSettingsRepo(db)
    repo.set({ profiles: { work: null, study: { focusMin: 'x' } } })
    expect(db.prepare('SELECT key FROM settings').pluck().all()).toEqual([])
  })

  it('perfil salvo pela metade completa com os padrões dele', () => {
    db.prepare(
      `INSERT INTO settings (key, value) VALUES ('profile.study', '{"focusMin":30}')`,
    ).run()
    expect(createSettingsRepo(db).get().profiles.study).toEqual({
      ...PROFILE_DEFAULTS.study,
      focusMin: 30,
    })
  })

  it('ignora valor corrompido no banco', () => {
    db.prepare(`INSERT INTO settings (key, value) VALUES ('profile.work', 'not json')`).run()
    expect(createSettingsRepo(db).get().profiles.work).toEqual(PROFILE_DEFAULTS.work)
  })
})

describe('sessions repo', () => {
  const at = (iso: string) => new Date(iso).getTime()
  const stage = (overrides: Partial<EndedStage> = {}): EndedStage => ({
    mode: 'focus',
    profile: 'study',
    status: 'completed',
    plannedSec: 1500,
    actualSec: 1500,
    startedAt: at('2026-12-09T12:00:00Z'),
    endedAt: at('2026-12-09T12:25:00Z'),
    ...overrides,
  })

  it('grava a etapa com datas ISO em UTC e a data local', () => {
    const repo = createSessionsRepo(db)
    repo.record(stage())
    const row = db.prepare('SELECT * FROM sessions').get() as Record<string, unknown>
    expect(row).toMatchObject({
      mode: 'focus',
      profile: 'study',
      status: 'completed',
      planned_sec: 1500,
      actual_sec: 1500,
      started_at: '2026-12-09T12:00:00.000Z',
      ended_at: '2026-12-09T12:25:00.000Z',
    })
    expect(row['local_date']).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('o resumo do dia conta só focos concluídos', () => {
    const repo = createSessionsRepo(db)
    repo.record(stage())
    repo.record(stage({ actualSec: 1200, plannedSec: 1200 }))
    repo.record(stage({ status: 'skipped', actualSec: 300 }))
    repo.record(stage({ status: 'reset', actualSec: 60 }))
    repo.record(stage({ mode: 'short', actualSec: 300 }))
    const date = db.prepare('SELECT local_date FROM sessions LIMIT 1').pluck().get() as string
    expect(repo.day(date, null)).toEqual({ pomodoros: 2, focusSec: 2700 })
  })

  it('grava o perfil da etapa', () => {
    createSessionsRepo(db).record(stage({ profile: 'work' }))
    expect(db.prepare('SELECT profile FROM sessions').pluck().get()).toBe('work')
  })

  it('dia sem sessões dá zero', () => {
    expect(createSessionsRepo(db).day('2020-01-01', null)).toEqual({ pomodoros: 0, focusSec: 0 })
  })
})

describe('window_state repo', () => {
  it('guarda e devolve a posição do badge', async () => {
    const { createWindowStateRepo } = await import('../../src/main/db/window-state-repo')
    const repo = createWindowStateRepo(db)
    expect(repo.get('badge')).toBeNull()
    repo.set('badge', { x: 10.4, y: 20 })
    repo.set('badge', { x: 30, y: 40 })
    expect(repo.get('badge')).toEqual({ x: 30, y: 40 })
    expect(repo.get('main')).toBeNull()
  })
})
