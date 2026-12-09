import { LAST_MINUTE_SEC } from './constants'
import { t } from './i18n/pt-BR'
import type { TimerSnapshot } from './timer'

export type BadgeTone = 'focus' | 'break' | 'paused'

export interface BadgeView {
  tone: BadgeTone
  label: string
  /** Borda tracejada e tudo cinza. */
  paused: boolean
  /** Borda acesa nos 60 s finais de uma etapa rodando. */
  lastMinute: boolean
  /** Fração que ainda falta, de 0 a 1. */
  remaining: number
}

/** Aparência do badge para um estado do timer (canvas "Estados do badge"). */
export function badgeView(s: TimerSnapshot): BadgeView {
  const remaining = s.totalSec > 0 ? s.remainingSec / s.totalSec : 0
  if (s.status === 'paused') {
    return { tone: 'paused', label: t.badge.paused, paused: true, lastMinute: false, remaining }
  }
  const tone: BadgeTone = s.mode === 'focus' ? 'focus' : 'break'
  const lastMinute = s.status === 'running' && s.remainingSec <= LAST_MINUTE_SEC
  return {
    tone,
    label: lastMinute ? t.badge.almostThere : t.modes[s.mode],
    paused: false,
    lastMinute,
    remaining,
  }
}
