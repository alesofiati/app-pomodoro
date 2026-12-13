import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Database from 'better-sqlite3'
import { openDatabase } from '../../src/main/db/connection'
import { MIGRATIONS, migrate } from '../../src/main/db/migrations'

let db: Database.Database

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  db.close()
})

const insertSession = (overrides: Record<string, unknown> = {}) =>
  db
    .prepare(
      `INSERT INTO sessions (mode, planned_sec, actual_sec, status, started_at, ended_at, local_date)
       VALUES (:mode, :planned_sec, :actual_sec, :status, :started_at, :ended_at, :local_date)`,
    )
    .run({
      mode: 'focus',
      planned_sec: 1500,
      actual_sec: 1500,
      status: 'completed',
      started_at: '2026-12-09T12:00:00.000Z',
      ended_at: '2026-12-09T12:25:00.000Z',
      local_date: '2026-12-09',
      ...overrides,
    })

describe('migrations do zero', () => {
  it('cria as tabelas e marca user_version com a última migration', () => {
    const tables = db
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`)
      .pluck()
      .all()
    expect(tables).toEqual(expect.arrayContaining(['sessions', 'settings', 'window_state']))
    expect(db.pragma('user_version', { simple: true })).toBe(MIGRATIONS.length)
  })

  it('não reaplica migrations já aplicadas', () => {
    expect(() => migrate(db)).not.toThrow()
    expect(db.pragma('user_version', { simple: true })).toBe(MIGRATIONS.length)
  })
})

describe('tabela sessions', () => {
  it('aceita uma sessão válida', () => {
    expect(insertSession().changes).toBe(1)
  })

  it('recusa modo desconhecido', () => {
    expect(() => insertSession({ mode: 'nap' })).toThrow(/CHECK/)
  })

  it('recusa status desconhecido', () => {
    expect(() => insertSession({ status: 'paused' })).toThrow(/CHECK/)
  })

  it('recusa perfil desconhecido', () => {
    expect(() =>
      db
        .prepare(
          `INSERT INTO sessions (mode, planned_sec, actual_sec, status, started_at, ended_at, local_date, profile)
           VALUES ('focus', 1, 1, 'completed', 'a', 'b', '2026-12-09', 'x')`,
        )
        .run(),
    ).toThrow(/CHECK/)
  })
})

describe('migration 002: perfis', () => {
  let old: Database.Database

  /** Banco como estava na versão 1 (antes dos perfis). */
  beforeEach(() => {
    old = new Database(':memory:')
    migrate(old, MIGRATIONS.slice(0, 1))
  })

  afterEach(() => {
    old.close()
  })

  const setting = (key: string, value: string) =>
    old.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(key, value)
  const keys = () => old.prepare('SELECT key FROM settings ORDER BY key').pluck().all()
  const studyRow = () =>
    old.prepare(`SELECT value FROM settings WHERE key = 'profile.study'`).pluck().get() as
      string | undefined

  it('sessões antigas viram Estudo e os tempos salvos viram o perfil Estudo', () => {
    old
      .prepare(
        `INSERT INTO sessions (mode, planned_sec, actual_sec, status, started_at, ended_at, local_date)
         VALUES ('focus', 1500, 1500, 'completed', 'a', 'b', '2026-12-01')`,
      )
      .run()
    setting('focusMin', '30')
    setting('shortBreakMin', '7')
    setting('sound', 'false')

    migrate(old)

    expect(old.pragma('user_version', { simple: true })).toBe(2)
    expect(old.prepare('SELECT profile FROM sessions').pluck().all()).toEqual(['study'])
    expect(keys()).toEqual(['profile.study', 'sound'])
    expect(JSON.parse(studyRow() ?? 'null')).toEqual({ focusMin: 30, shortBreakMin: 7 })
  })

  it('valor corrompido não trava a migration e é descartado', () => {
    setting('focusMin', 'not json')
    setting('longBreakMin', '20')
    expect(() => migrate(old)).not.toThrow()
    expect(JSON.parse(studyRow() ?? 'null')).toEqual({ longBreakMin: 20 })
    expect(keys()).toEqual(['profile.study'])
  })

  it('sem tempos salvos, não cria o perfil Estudo', () => {
    setting('sound', 'true')
    migrate(old)
    expect(keys()).toEqual(['sound'])
  })
})
