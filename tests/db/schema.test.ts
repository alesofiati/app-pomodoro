import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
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
})
