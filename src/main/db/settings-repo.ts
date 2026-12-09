import type Database from 'better-sqlite3'
import { resolveSettings, sanitizeSettings, type Settings } from '@shared/settings'

export function createSettingsRepo(db: Database.Database) {
  const selectAll = db.prepare<[], { key: string; value: string }>(
    'SELECT key, value FROM settings',
  )
  const upsert = db.prepare<{ key: string; value: string }>(
    `INSERT INTO settings (key, value) VALUES (:key, :value)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  )

  return {
    /** Configurações completas: o que está salvo e válido, completado pelos padrões. */
    get(): Settings {
      const raw: Record<string, unknown> = {}
      for (const row of selectAll.all()) {
        try {
          raw[row.key] = JSON.parse(row.value)
        } catch {
          // Valor corrompido: cai no padrão.
        }
      }
      return resolveSettings(raw)
    },

    /** Grava só as chaves válidas de `patch` e devolve as configurações resultantes. */
    set(patch: unknown): Settings {
      const valid = sanitizeSettings(patch)
      db.transaction(() => {
        for (const [key, value] of Object.entries(valid)) {
          upsert.run({ key, value: JSON.stringify(value) })
        }
      })()
      return this.get()
    },
  }
}

export type SettingsRepo = ReturnType<typeof createSettingsRepo>
