import type { TimerMode } from '../constants'
import type { TimerSettings, TimerState, TimerStatus } from './machine'

/** O que as telas recebem em `timer:state`. Sem horários absolutos. */
export interface TimerSnapshot {
  mode: TimerMode
  status: TimerStatus
  remainingSec: number
  totalSec: number
  cycle: number
  cycleLength: number
  cycleFocusDone: boolean
}

export function toSnapshot(state: TimerState, settings: TimerSettings): TimerSnapshot {
  return {
    mode: state.mode,
    status: state.status,
    // Arredonda para cima: mostra 25:00 no início e 00:01 no último segundo.
    remainingSec: Math.ceil(state.remainingMs / 1000),
    totalSec: Math.round(state.totalMs / 1000),
    cycle: state.cycle,
    cycleLength: settings.longBreakEvery,
    cycleFocusDone: state.cycleFocusDone,
  }
}

export function sameSnapshot(a: TimerSnapshot | null, b: TimerSnapshot): boolean {
  if (!a) return false
  return (Object.keys(b) as (keyof TimerSnapshot)[]).every((k) => a[k] === b[k])
}
