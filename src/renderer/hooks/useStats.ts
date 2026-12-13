import { useCallback, useEffect, useState } from 'react'
import type { StatsFilter, StatsSummary } from '@shared/ipc'

/**
 * Resumo de estatísticas do filtro; recarrega ao fim de cada etapa, quando a
 * janela volta ao foco e quando o filtro muda.
 */
export function useStats(filter: StatsFilter = 'all'): StatsSummary | null {
  const [stats, setStats] = useState<StatsSummary | null>(null)

  const refresh = useCallback(() => {
    void window.pomodoro.stats.get(filter).then(setStats)
  }, [filter])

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
