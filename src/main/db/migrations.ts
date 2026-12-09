import type Database from 'better-sqlite3'

export interface Migration {
  version: number
  name: string
  sql: string
}

/** Arquivos `migrations/NNN_nome.sql`, embutidos no build pelo Vite. */
const files = import.meta.glob<string>('./migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const FILE_PATTERN = /(?:^|\/)(\d{3})_([a-z0-9_]+)\.sql$/

/** Converte o mapa caminho → SQL numa lista ordenada, recusando nomes inválidos ou versões repetidas. */
export function parseMigrations(sources: Record<string, string>): Migration[] {
  const migrations = Object.entries(sources).map(([path, sql]) => {
    const match = FILE_PATTERN.exec(path)
    if (!match) throw new Error(`Nome de migration inválido: ${path}`)
    return { version: Number(match[1]), name: match[2] ?? '', sql }
  })
  migrations.sort((a, b) => a.version - b.version)
  migrations.forEach((m, i) => {
    if (m.version !== i + 1) {
      throw new Error(`Migrations fora de sequência: esperado ${i + 1}, achado ${m.version}`)
    }
  })
  return migrations
}

export const MIGRATIONS = parseMigrations(files)

/** Aplica em ordem as migrations que faltam, cada uma na sua transação. Retorna a versão final. */
export function migrate(db: Database.Database, migrations: Migration[] = MIGRATIONS): number {
  const current = db.pragma('user_version', { simple: true }) as number
  for (const m of migrations) {
    if (m.version <= current) continue
    db.transaction(() => {
      db.exec(m.sql)
      // PRAGMA não aceita parâmetro; a versão vem do nome do arquivo e é um inteiro.
      db.pragma(`user_version = ${Math.trunc(m.version)}`)
    })()
  }
  return db.pragma('user_version', { simple: true }) as number
}
