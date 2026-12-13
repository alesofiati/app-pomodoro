import type { Profile, TimerMode } from '../constants'
import {
  isCycleStart,
  timersOf,
  type TimerSettings,
  type TimerState,
  type TimerStatus,
} from './machine'

/** O que as telas recebem em `timer:state`. Sem horários absolutos. */
export interface TimerSnapshot {
  profile: Profile
  /** Começo do ciclo: a tela oferece a escolha do perfil. */
  canPickProfile: boolean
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
    profile: state.profile,
    canPickProfile: isCycleStart(state),
    mode: state.mode,
    status: state.status,
    // Arredonda para cima: mostra 25:00 no início e 00:01 no último segundo.
    remainingSec: Math.ceil(state.remainingMs / 1000),
    totalSec: Math.round(state.totalMs / 1000),
    cycle: state.cycle,
    cycleLength: timersOf(settings, state.profile).longBreakEvery,
    cycleFocusDone: state.cycleFocusDone,
  }
}

export function sameSnapshot(a: TimerSnapshot | null, b: TimerSnapshot): boolean {
  if (!a) return false
  return (Object.keys(b) as (keyof TimerSnapshot)[]).every((k) => a[k] === b[k])
}
