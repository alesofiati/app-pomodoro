import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../../src/main/db/connection'
import { MIGRATIONS } from '../../src/main/db/migrations'
import { backupDatabase, backupFileName } from '../../src/main/db/backup'

const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

describe('backup', () => {
  it('copia o banco aberto com dados e esquema', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pomodoro-backup-'))
    dirs.push(dir)
    const db = openDatabase(join(dir, 'pomodoro.db'))
    db.prepare(`INSERT INTO settings (key, value) VALUES ('focusMin', '30')`).run()

    const target = join(dir, 'copia.db')
    await backupDatabase(db, target)
    db.close()

    const copy = new Database(target, { readonly: true })
    expect(copy.prepare('SELECT value FROM settings').pluck().get()).toBe('30')
    expect(copy.pragma('user_version', { simple: true })).toBe(MIGRATIONS.length)
    copy.close()
  })

  it('sugere um nome com a data', () => {
    expect(backupFileName(new Date(2026, 11, 9).getTime())).toBe('pomodoro-backup-2026-12-09.db')
  })
})
