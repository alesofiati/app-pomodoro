import type Database from 'better-sqlite3'
import { PROFILES } from '@shared/constants'
import { mergeSettings, resolveSettings, sanitizeSettings, type Settings } from '@shared/settings'

/** Cada perfil fica numa linha própria: `profile.study`, `profile.work`. */
const PROFILE_KEY_PREFIX = 'profile.'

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
      const profiles: Record<string, unknown> = {}
      for (const row of selectAll.all()) {
        let value: unknown
        try {
          value = JSON.parse(row.value)
        } catch {
          continue // Valor corrompido: cai no padrão.
        }
        if (row.key.startsWith(PROFILE_KEY_PREFIX)) {
          profiles[row.key.slice(PROFILE_KEY_PREFIX.length)] = value
        } else {
          raw[row.key] = value
        }
      }
      return resolveSettings({ ...raw, profiles })
    },

    /**
     * Grava só as chaves válidas de `patch` (cada perfil alterado como um bloco
     * inteiro) e devolve as configurações resultantes.
     */
    set(patch: unknown): Settings {
      const { profiles: patchProfiles, ...rest } = sanitizeSettings(patch)
      const merged = mergeSettings(this.get(), patch)
      db.transaction(() => {
        for (const [key, value] of Object.entries(rest)) {
          upsert.run({ key, value: JSON.stringify(value) })
        }
        for (const profile of PROFILES) {
          const changed = patchProfiles?.[profile]
          // Bloco sem nenhum campo válido: nada mudou nesse perfil.
          if (!changed || Object.keys(changed).length === 0) continue
          upsert.run({
            key: PROFILE_KEY_PREFIX + profile,
            value: JSON.stringify(merged.profiles[profile]),
          })
        }
      })()
      return merged
    },
  }
}

export type SettingsRepo = ReturnType<typeof createSettingsRepo>
