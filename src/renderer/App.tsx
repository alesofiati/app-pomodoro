import { useTimer } from './hooks/useTimer'
import { TimerScreen } from './screens/TimerScreen'

export function App() {
  const state = useTimer()
  // A primeira resposta do principal chega em milissegundos; até lá, só o fundo.
  if (!state) return null
  return <TimerScreen state={state} />
}
