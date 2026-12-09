import { useCallback, useState } from 'react'
import { useStageSound } from './hooks/useStageSound'
import { useTimer } from './hooks/useTimer'
import { SettingsScreen } from './screens/SettingsScreen'
import { StatsScreen } from './screens/StatsScreen'
import { TimerScreen } from './screens/TimerScreen'

export type Screen = 'timer' | 'settings' | 'stats'

export function App() {
  const state = useTimer()
  const [screen, setScreen] = useState<Screen>('timer')
  const back = useCallback(() => setScreen('timer'), [])
  useStageSound()

  // A primeira resposta do principal chega em milissegundos; até lá, só o fundo.
  if (!state) return null
  if (screen === 'settings') return <SettingsScreen onBack={back} />
  if (screen === 'stats') return <StatsScreen onBack={back} />
  return <TimerScreen state={state} onNavigate={setScreen} />
}
