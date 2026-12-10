import { useEffect, useRef, type PointerEvent } from 'react'
import { badgeView } from '@shared/badge'
import { formatClock } from '@shared/format'
import { t } from '@shared/i18n/pt-BR'
import type { TimerSnapshot } from '@shared/timer'
import { ProgressRing } from '../components/ProgressRing'
import {
  DragHandleIcon,
  ExpandIcon,
  SmallPauseIcon,
  SmallPlayIcon,
  SmallSkipIcon,
} from '../components/icons'
import styles from './Badge.module.css'

const TONE_COLOR = {
  focus: 'var(--color-focus)',
  break: 'var(--color-break)',
  paused: 'var(--color-paused)',
} as const

/** Pílula flutuante: tempo sempre visível; controles ao passar o mouse. */
export function Badge({ state }: { state: TimerSnapshot }) {
  const view = badgeView(state)
  const { command } = window.pomodoro.timer
  const running = state.status === 'running'
  const toggleLabel = running
    ? t.badge.pause
    : state.status === 'paused'
      ? t.badge.resume
      : t.badge.start

  // Arraste: a tela só avisa as fases; o principal lê o cursor do sistema.
  const dragPointer = useRef<number | null>(null)

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragPointer.current = e.pointerId
    window.pomodoro.window.badgeDrag({ phase: 'start' })
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragPointer.current === e.pointerId) window.pomodoro.window.badgeDrag({ phase: 'move' })
  }
  const endDrag = () => {
    if (dragPointer.current === null) return
    dragPointer.current = null
    window.pomodoro.window.badgeDrag({ phase: 'end' })
  }

  useEffect(() => {
    document.body.classList.add(styles.transparentBody ?? '')
    document.title = t.badge.title
  }, [])

  const className = [
    styles.pill,
    view.paused ? styles.paused : '',
    view.lastMinute ? styles.lastMinute : '',
  ].join(' ')

  return (
    <div
      className={className}
      style={{ ['--tone' as string]: TONE_COLOR[view.tone] }}
      onMouseEnter={() => window.pomodoro.window.badgeHover(true)}
      onMouseLeave={() => window.pomodoro.window.badgeHover(false)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      data-testid="badge"
    >
      <span className={styles.handle} title={t.badge.drag} aria-hidden="true">
        <DragHandleIcon />
      </span>
      <ProgressRing
        size={32}
        strokeWidth={4}
        remaining={view.remaining}
        color={TONE_COLOR[view.tone]}
        compact
      />
      <div className={styles.text}>
        <span className={styles.time} role="timer" data-testid="badge-clock">
          {formatClock(state.remainingSec)}
        </span>
        <span className={styles.label}>{view.label}</span>
      </div>
      <div className={styles.controls}>
        {/* Dicas pelo title nativo: a janela do badge é baixa demais para a dica do canvas. */}
        <button
          className={styles.control}
          aria-label={toggleLabel}
          title={toggleLabel}
          onClick={() => command({ type: running ? 'pause' : 'start' })}
        >
          {running ? <SmallPauseIcon /> : <SmallPlayIcon />}
        </button>
        <button
          className={styles.control}
          aria-label={t.badge.skip}
          title={t.badge.skip}
          onClick={() => command({ type: 'skip' })}
        >
          <SmallSkipIcon />
        </button>
        <button
          className={styles.control}
          aria-label={t.badge.open}
          title={t.badge.open}
          onClick={() => window.pomodoro.window.setBadge(false)}
        >
          <ExpandIcon />
        </button>
      </div>
    </div>
  )
}
