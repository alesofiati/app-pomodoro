import { useCallback, useEffect, useState } from 'react'
import type { StatsSummary } from '@shared/ipc'

/** Resumo de estatísticas; recarrega ao fim de cada etapa e quando a janela volta ao foco. */
export function useStats(): StatsSummary | null {
  const [stats, setStats] = useState<StatsSummary | null>(null)

  const refresh = useCallback(() => {
    void window.pomodoro.stats.get().then(setStats)
  }, [])

  useEffect(() => {
    refresh()
    const unsubscribe = window.pomodoro.timer.onStageEnded(refresh)
    window.addEventListener('focus', refresh)
    return () => {
      unsubscribe()
      window.removeEventListener('focus', refresh)
    }
  }, [refresh])

  return stats
}
