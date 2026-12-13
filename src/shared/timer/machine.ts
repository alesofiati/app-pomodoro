import type { Profile, ProfileTimers, SessionStatus, TimerMode } from '../constants'
import type { Settings } from '../settings'

export type TimerStatus = 'ready' | 'running' | 'paused'

/** Tempos dos dois perfis; a máquina usa os do perfil do estado. */
export type TimerSettings = Pick<Settings, 'profiles' | 'autoStartBreaks' | 'autoStartFocus'>

export interface TimerState {
  /** Perfil do ciclo; só muda no começo do ciclo (`isCycleStart`). */
  profile: Profile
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
  /** Escolhe o perfil; só vale no começo do ciclo, senão é ignorado. */
  | { type: 'setProfile'; profile: Profile }

export type TimerEvent = TimerCommand | { type: 'tick' }

/** Etapa encerrada, pronta para virar uma linha em `sessions`. */
export interface EndedStage {
  mode: TimerMode
  profile: Profile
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

export function timersOf(settings: TimerSettings, profile: Profile): ProfileTimers {
  return settings.profiles[profile]
}

export function durationMs(mode: TimerMode, timers: ProfileTimers): number {
  const minutes =
    mode === 'focus'
      ? timers.focusMin
      : mode === 'short'
        ? timers.shortBreakMin
        : timers.longBreakMin
  return minutes * MINUTE
}

/** Etapa nova, parada no início. */
export function prepare(
  mode: TimerMode,
  settings: TimerSettings,
  profile: Profile,
  cycle = 1,
  cycleFocusDone = false,
): TimerState {
  const timers = timersOf(settings, profile)
  const totalMs = durationMs(mode, timers)
  return {
    profile,
    mode,
    status: 'ready',
    totalMs,
    remainingMs: totalMs,
    endAt: null,
    startedAt: null,
    cycle: Math.min(Math.max(cycle, 1), timers.longBreakEvery),
    cycleFocusDone,
  }
}

export function initialState(settings: TimerSettings, profile: Profile): TimerState {
  return prepare('focus', settings, profile)
}

/** Começo do ciclo: o único momento em que o perfil pode mudar. */
export function isCycleStart(state: TimerState): boolean {
  return (
    state.status === 'ready' &&
    state.startedAt === null &&
    state.mode === 'focus' &&
    state.cycle === 1 &&
    !state.cycleFocusDone
  )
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
    profile: state.profile,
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
  const { profile } = state
  let next: TimerState
  if (state.mode === 'focus') {
    const earnedLong = completed && state.cycle >= timersOf(settings, profile).longBreakEvery
    next = prepare(earnedLong ? 'long' : 'short', settings, profile, state.cycle, completed)
  } else if (!state.cycleFocusDone) {
    // Foco anterior foi pulado: o ciclo não avança.
    next = prepare('focus', settings, profile, state.cycle)
  } else {
    const cycle = state.mode === 'long' ? 1 : state.cycle + 1
    next = prepare('focus', settings, profile, cycle)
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
        state: prepare(
          current.mode,
          settings,
          current.profile,
          current.cycle,
          current.cycleFocusDone,
        ),
        ended: current.startedAt !== null ? endStage(current, 'reset', now) : null,
      }
    }

    case 'setMode': {
      const current = settle(state, now)
      return {
        state: prepare(
          event.mode,
          settings,
          current.profile,
          current.cycle,
          current.cycleFocusDone,
        ),
        ended: current.startedAt !== null ? endStage(current, 'reset', now) : null,
      }
    }

    case 'setProfile':
      if (!isCycleStart(state) || state.profile === event.profile) return { state, ended: null }
      return { state: prepare('focus', settings, event.profile), ended: null }
  }
}

/**
 * Aplica configurações novas. Uma etapa que ainda não rodou passa a usar os
 * novos tempos na hora; uma etapa em andamento só no próximo modo.
 */
export function applySettings(state: TimerState, settings: TimerSettings): TimerState {
  if (state.startedAt === null) {
    return prepare(state.mode, settings, state.profile, state.cycle, state.cycleFocusDone)
  }
  const { longBreakEvery } = timersOf(settings, state.profile)
  if (state.cycle > longBreakEvery) {
    return { ...state, cycle: longBreakEvery }
  }
  return state
}

/** Atualiza `remainingMs` de uma etapa rodando para o instante `now`. */
function settle(state: TimerState, now: number): TimerState {
  if (state.status !== 'running' || state.endAt === null) return state
  return { ...state, remainingMs: Math.max(0, state.endAt - now) }
}
