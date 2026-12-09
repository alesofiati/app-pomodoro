/** Cálculos de estatísticas sobre datas locais AAAA-MM-DD. Funções puras. */

function parse(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

function format(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

export function addDays(date: string, days: number): string {
  const d = parse(date)
  d.setDate(d.getDate() + days)
  return format(d)
}

/** As sete datas da semana de `date`, de segunda a domingo. */
export function weekDates(date: string): string[] {
  const weekday = (parse(date).getDay() + 6) % 7 // segunda = 0
  const monday = addDays(date, -weekday)
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

/**
 * Dias seguidos com pelo menos um pomodoro. Se hoje ainda não tem nenhum, a
 * sequência que terminou ontem continua valendo (o dia ainda não acabou).
 * `datesWithPomodoros` pode vir em qualquer ordem.
 */
export function computeStreak(datesWithPomodoros: Iterable<string>, today: string): number {
  const days = new Set(datesWithPomodoros)
  let cursor = days.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (days.has(cursor)) {
    streak++
    cursor = addDays(cursor, -1)
  }
  return streak
}
