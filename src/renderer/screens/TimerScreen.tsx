import { TIMER_MODES, type TimerMode } from '@shared/constants'
import { formatClock, formatFocusTime } from '@shared/format'
import { t } from '@shared/i18n/pt-BR'
import type { TimerSnapshot } from '@shared/timer'
import {
  BadgeIcon,
  PauseIcon,
  PlayIcon,
  ResetIcon,
  SettingsIcon,
  SkipIcon,
  StatsIcon,
} from '../components/icons'
import { ProgressRing } from '../components/ProgressRing'
import { useTimerShortcuts } from '../hooks/useTimerShortcuts'
import { useStats } from '../hooks/useStats'
import type { Screen } from '../App'
import styles from './TimerScreen.module.css'

const accentOf = (mode: TimerMode) =>
  mode === 'focus' ? 'var(--color-focus)' : 'var(--color-break)'

interface TimerScreenProps {
  state: TimerSnapshot
  onNavigate: (screen: Screen) => void
}

export function TimerScreen({ state, onNavigate }: TimerScreenProps) {
  const today = useStats()?.today ?? { pomodoros: 0, focusSec: 0 }
  useTimerShortcuts(state)

  const { command } = window.pomodoro.timer
  const running = state.status === 'running'
  const accent = accentOf(state.mode)

  return (
    <main className={styles.screen} style={{ ['--accent' as string]: accent }}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.brandDot} aria-hidden="true" />
          <span className={styles.brandName}>{t.appName}</span>
        </div>
        <nav className={styles.actions}>
          {/* O modo badge chega na Fase 3. */}
          <button
            className={styles.iconButton}
            aria-label={t.header.badge}
            title={t.header.soon}
            disabled
          >
            <BadgeIcon />
          </button>
          <button
            className={styles.iconButton}
            aria-label={t.header.stats}
            onClick={() => onNavigate('stats')}
          >
            <StatsIcon />
          </button>
          <button
            className={styles.iconButton}
            aria-label={t.header.settings}
            onClick={() => onNavigate('settings')}
          >
            <SettingsIcon />
          </button>
        </nav>
      </header>

      <div className={styles.tabs} role="group" aria-label={t.timer.modeTabs}>
        {TIMER_MODES.map((mode) => (
          <button
            key={mode}
            className={styles.tab}
            aria-pressed={state.mode === mode}
            onClick={() => command({ type: 'setMode', mode })}
          >
            {t.modes[mode]}
          </button>
        ))}
      </div>

      <div className={styles.ringWrap}>
        <ProgressRing
          size={260}
          strokeWidth={10}
          remaining={state.totalSec > 0 ? state.remainingSec / state.totalSec : 0}
          color={accent}
        >
          <div className={styles.ringContent}>
            <span className={styles.modeLabel}>{t.modes[state.mode]}</span>
            <span className={styles.clock} role="timer" data-testid="clock">
              {formatClock(state.remainingSec)}
            </span>
            <span className={styles.cycleLabel}>
              {t.timer.cycle(state.cycle, state.cycleLength)}
            </span>
          </div>
        </ProgressRing>
      </div>

      <div className={styles.controls}>
        <button
          className={styles.roundButton}
          aria-label={t.timer.reset}
          onClick={() => command({ type: 'reset' })}
        >
          <ResetIcon />
        </button>
        <button
          className={styles.mainButton}
          onClick={() => command({ type: running ? 'pause' : 'start' })}
        >
          {running ? <PauseIcon /> : <PlayIcon />}
          <span>{running ? t.timer.pause : t.timer.start}</span>
        </button>
        <button
          className={styles.roundButton}
          aria-label={t.timer.skip}
          onClick={() => command({ type: 'skip' })}
        >
          <SkipIcon />
        </button>
      </div>

      <CycleDots state={state} />

      <footer className={styles.today}>
        <div className={styles.todayItem}>
          <span className={styles.todayLabel}>{t.today.label}</span>
          <span className={styles.todayValue} data-testid="today-count">
            {t.today.pomodoros(today.pomodoros)}
          </span>
        </div>
        <div className={`${styles.todayItem} ${styles.todayItemEnd}`}>
          <span className={styles.todayLabel}>{t.today.focusTime}</span>
          <span className={styles.todayValue}>{formatFocusTime(today.focusSec)}</span>
        </div>
      </footer>
    </main>
  )
}

function CycleDots({ state }: { state: TimerSnapshot }) {
  const done = state.cycle - 1 + (state.mode !== 'focus' && state.cycleFocusDone ? 1 : 0)
  return (
    <div
      className={styles.dots}
      role="img"
      aria-label={t.timer.cycleProgress(done, state.cycleLength)}
    >
      {Array.from({ length: state.cycleLength }, (_, i) => {
        const n = i + 1
        const kind = n <= done ? styles.dotDone : n === state.cycle ? styles.dotCurrent : ''
        return <span key={n} className={`${styles.dot} ${kind}`} />
      })}
    </div>
  )
}
