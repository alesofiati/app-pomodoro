import type { StatsFilter, StatsSummary } from '@shared/ipc'
import { computeStreak, weekDates } from '@shared/stats'
import type { SessionsRepo } from './db/sessions-repo'

/** Monta o resumo da tela de estatísticas. Nada aqui é salvo: tudo sai de consulta. */
export function buildStats(
  sessions: SessionsRepo,
  today: string,
  filter: StatsFilter,
): StatsSummary {
  const profile = filter === 'all' ? null : filter
  const dates = weekDates(today)
  const counts = sessions.perDay(dates[0] ?? today, dates[6] ?? today, profile)
  const days = dates.map((date) => ({ date, pomodoros: counts.get(date) ?? 0 }))
  return {
    filter,
    today: sessions.day(today, profile),
    streakDays: computeStreak(sessions.activeDays(today, profile), today),
    week: {
      days,
      total: days.reduce((sum, d) => sum + d.pomodoros, 0),
      todayIndex: dates.indexOf(today),
    },
  }
}
