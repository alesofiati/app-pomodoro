import type Database from 'better-sqlite3'
import { localDate } from '@shared/format'

/** Nome sugerido para o arquivo de backup. */
export function backupFileName(now: number): string {
  return `pomodoro-backup-${localDate(now)}.db`
}

/** Copia o banco inteiro para `file`, com o app aberto (API de backup do SQLite). */
export async function backupDatabase(db: Database.Database, file: string): Promise<void> {
  await db.backup(file)
}
