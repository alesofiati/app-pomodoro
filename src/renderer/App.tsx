import { useCallback, useState } from 'react'
import { Badge } from './badge/Badge'
import { useStageSound } from './hooks/useStageSound'
import { useTimer } from './hooks/useTimer'
import { SettingsScreen } from './screens/SettingsScreen'
import { StatsScreen } from './screens/StatsScreen'
import { TimerScreen } from './screens/TimerScreen'

export type Screen = 'timer' | 'settings' | 'stats'

const isBadge = window.location.hash === '#badge'

export function App() {
  return isBadge ? <BadgeApp /> : <MainApp />
}

function BadgeApp() {
  const state = useTimer()
  return state ? <Badge state={state} /> : null
}

function MainApp() {
  const state = useTimer()
  const [screen, setScreen] = useState<Screen>('timer')
  const back = useCallback(() => setScreen('timer'), [])
  useStageSound()

  // A primeira resposta do principal chega em milissegundos; até lá, só o fundo.
  if (!state) return null
  if (screen === 'settings') return <SettingsScreen activeProfile={state.profile} onBack={back} />
  if (screen === 'stats') return <StatsScreen onBack={back} />
  return <TimerScreen state={state} onNavigate={setScreen} />
}
