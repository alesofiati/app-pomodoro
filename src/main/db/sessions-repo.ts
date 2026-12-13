import type Database from 'better-sqlite3'
import type { Profile } from '@shared/constants'
import { localDate } from '@shared/format'
import type { EndedStage } from '@shared/timer'

export interface DaySummary {
  pomodoros: number
  focusSec: number
}

export function createSessionsRepo(db: Database.Database) {
  const insert = db.prepare(
    `INSERT INTO sessions (mode, profile, planned_sec, actual_sec, status, started_at, ended_at, local_date)
     VALUES (:mode, :profile, :planned_sec, :actual_sec, :status, :started_at, :ended_at, :local_date)`,
  )
  // :profile NULL = todos os perfis.
  const daySummary = db.prepare<{ date: string; profile: Profile | null }, DaySummary>(
    `SELECT COUNT(*) AS pomodoros, COALESCE(SUM(actual_sec), 0) AS focusSec
     FROM sessions
     WHERE mode = 'focus' AND status = 'completed' AND local_date = :date
       AND (:profile IS NULL OR profile = :profile)`,
  )

  const perDay = db.prepare<
    { from: string; to: string; profile: Profile | null },
    { date: string; pomodoros: number }
  >(
    `SELECT local_date AS date, COUNT(*) AS pomodoros
     FROM sessions
     WHERE mode = 'focus' AND status = 'completed' AND local_date BETWEEN :from AND :to
       AND (:profile IS NULL OR profile = :profile)
     GROUP BY local_date`,
  )
  const activeDays = db.prepare<{ upTo: string; limit: number; profile: Profile | null }, string>(
    `SELECT DISTINCT local_date
     FROM sessions
     WHERE mode = 'focus' AND status = 'completed' AND local_date <= :upTo
       AND (:profile IS NULL OR profile = :profile)
     ORDER BY local_date DESC
     LIMIT :limit`,
  )

  return {
    /** Grava uma etapa encerrada. `local_date` é fixada agora, no fuso atual. */
    record(stage: EndedStage): void {
      db.transaction(() => {
        insert.run({
          mode: stage.mode,
          profile: stage.profile,
          planned_sec: stage.plannedSec,
          actual_sec: stage.actualSec,
          status: stage.status,
          started_at: new Date(stage.startedAt).toISOString(),
          ended_at: new Date(stage.endedAt).toISOString(),
          local_date: localDate(stage.endedAt),
        })
      })()
    },

    /** Resumo do dia; `profile` null = todos os perfis. */
    day(date: string, profile: Profile | null): DaySummary {
      return daySummary.get({ date, profile }) ?? { pomodoros: 0, focusSec: 0 }
    },

    /** Pomodoros concluídos por dia no intervalo (datas sem nenhum ficam de fora). */
    perDay(from: string, to: string, profile: Profile | null): Map<string, number> {
      return new Map(perDay.all({ from, to, profile }).map((r) => [r.date, r.pomodoros]))
    },

    /** Datas com pelo menos um pomodoro, da mais recente para trás. */
    activeDays(upTo: string, profile: Profile | null, limit = 3660): string[] {
      return activeDays.pluck().all({ upTo, limit, profile })
    },
  }
}

export type SessionsRepo = ReturnType<typeof createSessionsRepo>
