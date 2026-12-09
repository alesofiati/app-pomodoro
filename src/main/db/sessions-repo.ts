import type Database from 'better-sqlite3'
import { localDate } from '@shared/format'
import type { EndedStage } from '@shared/timer'

export interface DaySummary {
  pomodoros: number
  focusSec: number
}

export function createSessionsRepo(db: Database.Database) {
  const insert = db.prepare(
    `INSERT INTO sessions (mode, planned_sec, actual_sec, status, started_at, ended_at, local_date)
     VALUES (:mode, :planned_sec, :actual_sec, :status, :started_at, :ended_at, :local_date)`,
  )
  const daySummary = db.prepare<{ date: string }, DaySummary>(
    `SELECT COUNT(*) AS pomodoros, COALESCE(SUM(actual_sec), 0) AS focusSec
     FROM sessions
     WHERE mode = 'focus' AND status = 'completed' AND local_date = :date`,
  )

  const perDay = db.prepare<{ from: string; to: string }, { date: string; pomodoros: number }>(
    `SELECT local_date AS date, COUNT(*) AS pomodoros
     FROM sessions
     WHERE mode = 'focus' AND status = 'completed' AND local_date BETWEEN :from AND :to
     GROUP BY local_date`,
  )
  const activeDays = db.prepare<{ upTo: string; limit: number }, string>(
    `SELECT DISTINCT local_date
     FROM sessions
     WHERE mode = 'focus' AND status = 'completed' AND local_date <= :upTo
     ORDER BY local_date DESC
     LIMIT :limit`,
  )

  return {
    /** Grava uma etapa encerrada. `local_date` é fixada agora, no fuso atual. */
    record(stage: EndedStage): void {
      db.transaction(() => {
        insert.run({
          mode: stage.mode,
          planned_sec: stage.plannedSec,
          actual_sec: stage.actualSec,
          status: stage.status,
          started_at: new Date(stage.startedAt).toISOString(),
          ended_at: new Date(stage.endedAt).toISOString(),
          local_date: localDate(stage.endedAt),
        })
      })()
    },

    day(date: string): DaySummary {
      return daySummary.get({ date }) ?? { pomodoros: 0, focusSec: 0 }
    },

    /** Pomodoros concluídos por dia no intervalo (datas sem nenhum ficam de fora). */
    perDay(from: string, to: string): Map<string, number> {
      return new Map(perDay.all({ from, to }).map((r) => [r.date, r.pomodoros]))
    },

    /** Datas com pelo menos um pomodoro, da mais recente para trás. */
    activeDays(upTo: string, limit = 3660): string[] {
      return activeDays.pluck().all({ upTo, limit })
    },
  }
}

export type SessionsRepo = ReturnType<typeof createSessionsRepo>
