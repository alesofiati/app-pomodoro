import type { PomodoroApi } from '../../src/shared/ipc'

declare global {
  interface Window {
    pomodoro?: PomodoroApi
  }
}

export {}
