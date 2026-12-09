import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
import { openDatabase } from '../../src/main/db/connection'
import { createSessionsRepo } from '../../src/main/db/sessions-repo'
import { createSettingsRepo } from '../../src/main/db/settings-repo'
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

  it('grava só valores válidos e lê de volta', () => {
    const repo = createSettingsRepo(db)
    const result = repo.set({ focusMin: 50, sound: false, longBreakEvery: 99, junk: 1 })
    expect(result).toMatchObject({ focusMin: 50, sound: false, longBreakEvery: 8 })
    expect(createSettingsRepo(db).get()).toEqual(result)
    expect(db.prepare('SELECT key FROM settings ORDER BY key').pluck().all()).toEqual([
      'focusMin',
      'longBreakEvery',
      'sound',
    ])
  })

  it('ignora valor corrompido no banco', () => {
    db.prepare(`INSERT INTO settings (key, value) VALUES ('focusMin', 'not json')`).run()
    expect(createSettingsRepo(db).get().focusMin).toBe(DEFAULT_SETTINGS.focusMin)
  })
})

describe('sessions repo', () => {
  const at = (iso: string) => new Date(iso).getTime()
  const stage = (overrides: Partial<EndedStage> = {}): EndedStage => ({
    mode: 'focus',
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
    expect(repo.day(date)).toEqual({ pomodoros: 2, focusSec: 2700 })
  })

  it('dia sem sessões dá zero', () => {
    expect(createSessionsRepo(db).day('2020-01-01')).toEqual({ pomodoros: 0, focusSec: 0 })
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
