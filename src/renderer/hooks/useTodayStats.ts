import { useCallback, useEffect, useState } from 'react'
import type { StatsSummary } from '@shared/ipc'
import { playChime } from '../sound'

/** Resumo do dia; recarrega ao fim de cada etapa e quando a janela volta ao foco. */
export function useTodayStats(): StatsSummary['today'] {
  const [today, setToday] = useState<StatsSummary['today']>({ pomodoros: 0, focusSec: 0 })

  const refresh = useCallback(() => {
    void window.pomodoro.stats.get().then((s) => setToday(s.today))
  }, [])

  useEffect(() => {
    refresh()
    const unsubscribe = window.pomodoro.timer.onStageEnded((event) => {
      if (event.playSound) playChime()
      refresh()
    })
    window.addEventListener('focus', refresh)
    return () => {
      unsubscribe()
      window.removeEventListener('focus', refresh)
    }
  }, [refresh])

  return today
}
