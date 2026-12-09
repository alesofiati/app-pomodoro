import Database from 'better-sqlite3'
import { migrate } from './migrations'

/** Abre (ou cria) o banco, liga WAL e aplica as migrations pendentes. */
export function openDatabase(file: string): Database.Database {
  const db = new Database(file)
  if (file !== ':memory:') db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  migrate(db)
  return db
}
