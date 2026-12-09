import { useEffect } from 'react'
import type { TimerSnapshot } from '@shared/timer'

/** Espaço inicia ou pausa, R reinicia, S pula. Só com a janela em foco. */
export function useTimerShortcuts(state: TimerSnapshot | null): void {
  useEffect(() => {
    if (!state) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const { command } = window.pomodoro.timer
      if (e.code === 'Space') {
        // Evita que o Espaço também "clique" o botão que estiver focado.
        e.preventDefault()
        command({ type: state.status === 'running' ? 'pause' : 'start' })
      } else if (e.code === 'KeyR') {
        command({ type: 'reset' })
      } else if (e.code === 'KeyS') {
        command({ type: 'skip' })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [state])
}
