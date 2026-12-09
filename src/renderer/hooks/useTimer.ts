import { useEffect, useState } from 'react'
import type { TimerSnapshot } from '@shared/timer'

/** Estado do timer vindo do processo principal. Null até a primeira resposta. */
export function useTimer(): TimerSnapshot | null {
  const [state, setState] = useState<TimerSnapshot | null>(null)

  useEffect(() => {
    let alive = true
    const unsubscribe = window.pomodoro.timer.onState((next) => setState(next))
    void window.pomodoro.timer.get().then((initial) => {
      // Não sobrescreve um estado mais novo que já chegou pela inscrição.
      if (alive) setState((current) => current ?? initial)
    })
    return () => {
      alive = false
      unsubscribe()
    }
  }, [])

  return state
}
