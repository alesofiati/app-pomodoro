import { useCallback, useEffect, useState } from 'react'
import type { Settings } from '@shared/settings'

/** Configurações do principal. Cada mudança é gravada na hora. */
export function useSettings(): [Settings | null, (patch: Partial<Settings>) => void] {
  const [settings, setSettings] = useState<Settings | null>(null)

  useEffect(() => {
    let alive = true
    void window.pomodoro.settings.get().then((s) => alive && setSettings(s))
    return () => {
      alive = false
    }
  }, [])

  const update = useCallback((patch: Partial<Settings>) => {
    // Mostra já; o principal valida e devolve o valor final.
    setSettings((current) => (current ? { ...current, ...patch } : current))
    void window.pomodoro.settings.set(patch).then(setSettings)
  }, [])

  return [settings, update]
}
