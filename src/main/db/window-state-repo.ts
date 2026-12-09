import type Database from 'better-sqlite3'

export type WindowName = 'main' | 'badge'

export function createWindowStateRepo(db: Database.Database) {
  const select = db.prepare<{ name: string }, { x: number | null; y: number | null }>(
    'SELECT x, y FROM window_state WHERE name = :name',
  )
  const upsert = db.prepare<{ name: string; x: number; y: number }>(
    `INSERT INTO window_state (name, x, y) VALUES (:name, :x, :y)
     ON CONFLICT(name) DO UPDATE SET x = excluded.x, y = excluded.y`,
  )

  return {
    get(name: WindowName): { x: number; y: number } | null {
      const row = select.get({ name })
      if (!row || row.x === null || row.y === null) return null
      return { x: row.x, y: row.y }
    },
    set(name: WindowName, pos: { x: number; y: number }): void {
      upsert.run({ name, x: Math.round(pos.x), y: Math.round(pos.y) })
    },
  }
}

export type WindowStateRepo = ReturnType<typeof createWindowStateRepo>
