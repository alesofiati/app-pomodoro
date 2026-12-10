import type { SessionStatus, TimerMode } from '../constants'
import type { Settings } from '../settings'

export type TimerStatus = 'ready' | 'running' | 'paused'

export type TimerSettings = Pick<
  Settings,
  | 'focusMin'
  | 'shortBreakMin'
  | 'longBreakMin'
  | 'longBreakEvery'
  | 'autoStartBreaks'
  | 'autoStartFocus'
>

export interface TimerState {
  mode: TimerMode
  status: TimerStatus
  /** Duração total da etapa atual, fixada quando a etapa foi preparada. */
  totalMs: number
  /** Tempo restante. Enquanto roda, é recalculado a partir de `endAt`. */
  remainingMs: number
  /** Horário (epoch ms) em que a etapa termina; só existe rodando. */
  endAt: number | null
  /** Primeiro início da etapa; null se ainda não rodou. */
  startedAt: number | null
  /** Número do foco dentro do ciclo, de 1 a `longBreakEvery`. */
  cycle: number
  /** O foco deste número de ciclo foi concluído (não pulado). */
  cycleFocusDone: boolean
}

export type TimerCommand =
  | { type: 'start' }
  | { type: 'pause' }
  /** Inicia ou pausa conforme o estado real (Espaço, botão Iniciar/Pausar, bandeja). */
  | { type: 'toggle' }
  | { type: 'reset' }
  | { type: 'skip' }
  | { type: 'setMode'; mode: TimerMode }

export type TimerEvent = TimerCommand | { type: 'tick' }

/** Etapa encerrada, pronta para virar uma linha em `sessions`. */
export interface EndedStage {
  mode: TimerMode
  status: SessionStatus
  plannedSec: number
  actualSec: number
  startedAt: number
  endedAt: number
}

export interface Transition {
  state: TimerState
  ended: EndedStage | null
}

const MINUTE = 60_000

export function durationMs(mode: TimerMode, settings: TimerSettings): number {
  const minutes =
    mode === 'focus'
      ? settings.focusMin
      : mode === 'short'
        ? settings.shortBreakMin
        : settings.longBreakMin
  return minutes * MINUTE
}

/** Etapa nova, parada no início. */
export function prepare(
  mode: TimerMode,
  settings: TimerSettings,
  cycle = 1,
  cycleFocusDone = false,
): TimerState {
  const totalMs = durationMs(mode, settings)
  return {
    mode,
    status: 'ready',
    totalMs,
    remainingMs: totalMs,
    endAt: null,
    startedAt: null,
    cycle: Math.min(Math.max(cycle, 1), settings.longBreakEvery),
    cycleFocusDone,
  }
}

export function initialState(settings: TimerSettings): TimerState {
  return prepare('focus', settings)
}

function run(state: TimerState, now: number): TimerState {
  return {
    ...state,
    status: 'running',
    endAt: now + state.remainingMs,
    startedAt: state.startedAt ?? now,
  }
}

function endStage(state: TimerState, status: SessionStatus, now: number): EndedStage {
  const endedAt = status === 'completed' && state.endAt !== null ? Math.min(now, state.endAt) : now
  const remaining = status === 'completed' ? 0 : state.remainingMs
  return {
    mode: state.mode,
    status,
    plannedSec: Math.round(state.totalMs / 1000),
    actualSec: Math.round((state.totalMs - remaining) / 1000),
    startedAt: state.startedAt ?? now,
    endedAt,
  }
}

/** Escolhe e prepara a etapa que vem depois de `state`, concluída ou pulada. */
function advance(
  state: TimerState,
  completed: boolean,
  settings: TimerSettings,
  now: number,
): TimerState {
  let next: TimerState
  if (state.mode === 'focus') {
    const earnedLong = completed && state.cycle >= settings.longBreakEvery
    next = prepare(earnedLong ? 'long' : 'short', settings, state.cycle, completed)
  } else if (!state.cycleFocusDone) {
    // Foco anterior foi pulado: o ciclo não avança.
    next = prepare('focus', settings, state.cycle)
  } else {
    const cycle = state.mode === 'long' ? 1 : state.cycle + 1
    next = prepare('focus', settings, cycle)
  }
  const autoStart = next.mode === 'focus' ? settings.autoStartFocus : settings.autoStartBreaks
  return autoStart ? run(next, now) : next
}

/**
 * Função pura que aplica um evento ao timer. `now` vem de fora (relógio do
 * sistema em produção, relógio simulado nos testes).
 */
export function reduce(
  state: TimerState,
  event: TimerEvent,
  settings: TimerSettings,
  now: number,
): Transition {
  switch (event.type) {
    case 'start':
      if (state.status === 'running') return { state, ended: null }
      return { state: run(state, now), ended: null }

    case 'pause': {
      if (state.status !== 'running' || state.endAt === null) return { state, ended: null }
      const remainingMs = Math.max(0, state.endAt - now)
      if (remainingMs === 0) return reduce(state, { type: 'tick' }, settings, now)
      return { state: { ...state, status: 'paused', remainingMs, endAt: null }, ended: null }
    }

    case 'toggle':
      // Decide aqui, e não na tela: a tela pode ainda não ter recebido o último estado.
      return reduce(state, { type: state.status === 'running' ? 'pause' : 'start' }, settings, now)

    case 'tick': {
      if (state.status !== 'running' || state.endAt === null) return { state, ended: null }
      const remainingMs = Math.max(0, state.endAt - now)
      if (remainingMs > 0) return { state: { ...state, remainingMs }, ended: null }
      return {
        state: advance(state, true, settings, now),
        ended: endStage(state, 'completed', now),
      }
    }

    case 'skip': {
      const current = settle(state, now)
      return {
        state: advance(current, false, settings, now),
        ended: endStage(current, 'skipped', now),
      }
    }

    case 'reset': {
      const current = settle(state, now)
      return {
        state: prepare(current.mode, settings, current.cycle, current.cycleFocusDone),
        ended: current.startedAt !== null ? endStage(current, 'reset', now) : null,
      }
    }

    case 'setMode': {
      const current = settle(state, now)
      return {
        state: prepare(event.mode, settings, current.cycle, current.cycleFocusDone),
        ended: current.startedAt !== null ? endStage(current, 'reset', now) : null,
      }
    }
  }
}

/**
 * Aplica configurações novas. Uma etapa que ainda não rodou passa a usar os
 * novos tempos na hora; uma etapa em andamento só no próximo modo.
 */
export function applySettings(state: TimerState, settings: TimerSettings): TimerState {
  if (state.startedAt === null) {
    return prepare(state.mode, settings, state.cycle, state.cycleFocusDone)
  }
  if (state.cycle > settings.longBreakEvery) {
    return { ...state, cycle: settings.longBreakEvery }
  }
  return state
}

/** Atualiza `remainingMs` de uma etapa rodando para o instante `now`. */
function settle(state: TimerState, now: number): TimerState {
  if (state.status !== 'running' || state.endAt === null) return state
  return { ...state, remainingMs: Math.max(0, state.endAt - now) }
}
