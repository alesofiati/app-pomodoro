import { useEffect } from 'react'
import { playChime } from '../sound'

/** Toca o som de fim de etapa, em qualquer tela, se a configuração permitir. */
export function useStageSound(): void {
  useEffect(
    () =>
      window.pomodoro.timer.onStageEnded((event) => {
        if (event.playSound) playChime()
      }),
    [],
  )
}
