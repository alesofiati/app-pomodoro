import type { Profile } from '@shared/constants'
import {
  applySettings,
  initialState,
  reduce,
  sameSnapshot,
  toSnapshot,
  type EndedStage,
  type TimerCommand,
  type TimerEvent,
  type TimerSettings,
  type TimerSnapshot,
  type TimerState,
} from '@shared/timer'

export const TICK_MS = 250

export interface TimerControllerDeps {
  settings: () => TimerSettings
  /** Perfil do primeiro ciclo (o último usado). */
  initialProfile: Profile
  /** Chamado quando a troca de perfil é aceita, para lembrar o último usado. */
  onProfileChanged: (profile: Profile) => void
  /** Chamado quando uma etapa termina, com a etapa encerrada e o novo estado. */
  onStageEnded: (ended: EndedStage, next: TimerSnapshot) => void
  /** Chamado quando o que as telas mostram muda (no máximo uma vez por segundo rodando). */
  onChange: (snapshot: TimerSnapshot) => void
  now?: () => number
}

/**
 * Dono do estado do timer no processo principal. Não importa Electron, para
 * poder ser testado com relógio simulado.
 */
export class TimerController {
  private state: TimerState
  private last: TimerSnapshot | null = null
  private interval: ReturnType<typeof setInterval> | null = null
  private readonly now: () => number

  constructor(private readonly deps: TimerControllerDeps) {
    this.now = deps.now ?? Date.now
    this.state = initialState(deps.settings(), deps.initialProfile)
  }

  snapshot(): TimerSnapshot {
    return toSnapshot(this.state, this.deps.settings())
  }

  command(cmd: TimerCommand): void {
    this.dispatch(cmd)
  }

  /** Configurações mudaram: etapa parada usa os novos tempos já; em andamento, no próximo modo. */
  settingsChanged(): void {
    this.state = applySettings(this.state, this.deps.settings())
    this.dispatch({ type: 'tick' })
  }

  /** Recalcula a partir do relógio. Também usado ao acordar da suspensão. */
  tick(): void {
    this.dispatch({ type: 'tick' })
  }

  dispose(): void {
    this.stopTicking()
  }

  private dispatch(event: TimerEvent): void {
    const settings = this.deps.settings()
    const previousProfile = this.state.profile
    const { state, ended } = reduce(this.state, event, settings, this.now())
    this.state = state
    const snap = toSnapshot(state, settings)
    if (ended) this.deps.onStageEnded(ended, snap)
    if (!sameSnapshot(this.last, snap)) {
      this.last = snap
      this.deps.onChange(snap)
    }
    if (state.status === 'running') this.startTicking()
    else this.stopTicking()
    // Por último: as telas já têm o estado novo mesmo se lembrar o perfil falhar.
    if (state.profile !== previousProfile) this.deps.onProfileChanged(state.profile)
  }

  private startTicking(): void {
    if (this.interval) return
    this.interval = setInterval(() => this.tick(), TICK_MS)
  }

  private stopTicking(): void {
    if (!this.interval) return
    clearInterval(this.interval)
    this.interval = null
  }
}
