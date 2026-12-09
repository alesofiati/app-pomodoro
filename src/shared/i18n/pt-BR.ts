import type { TimerMode } from '../constants'

/** Todos os textos de interface (telas e notificações). Nunca escreva texto solto no JSX. */
export const ptBR = {
  appName: 'Pomodoro',
  modes: {
    focus: 'Foco',
    short: 'Pausa curta',
    long: 'Pausa longa',
  } satisfies Record<TimerMode, string>,
  timer: {
    start: 'Iniciar',
    pause: 'Pausar',
    reset: 'Reiniciar',
    skip: 'Pular etapa',
    cycle: (n: number, total: number) => `Ciclo ${n} de ${total}`,
    cycleProgress: (n: number, total: number) => `Progresso do ciclo: ${n} de ${total}`,
    modeTabs: 'Modo do timer',
  },
  header: {
    badge: 'Modo badge',
    stats: 'Estatísticas',
    settings: 'Configurações',
    soon: 'Em breve',
  },
  today: {
    label: 'Hoje',
    pomodoros: (n: number) => `${n} ${n === 1 ? 'pomodoro' : 'pomodoros'}`,
    focusTime: 'Tempo focado',
  },
  notification: {
    title: 'Pomodoro',
    next: {
      focus: 'Hora de focar',
      short: 'Hora da pausa curta',
      long: 'Hora da pausa longa',
    } satisfies Record<TimerMode, string>,
  },
} as const

export const t = ptBR
