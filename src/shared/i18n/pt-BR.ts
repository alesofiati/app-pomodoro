import type { Profile, Theme, TimerMode } from '../constants'

/** Todos os textos de interface (telas e notificações). Nunca escreva texto solto no JSX. */
export const ptBR = {
  appName: 'Pomodoro',
  modes: {
    focus: 'Foco',
    short: 'Pausa curta',
    long: 'Pausa longa',
  } satisfies Record<TimerMode, string>,
  profiles: {
    study: 'Estudo',
    work: 'Trabalho',
  } satisfies Record<Profile, string>,
  /** Escolha do perfil no começo do ciclo (cabeçalho do timer). */
  profileMenu: {
    tip: 'Perfil do ciclo',
    button: (profile: string) => `Perfil do ciclo: ${profile}`,
    title: 'Começar o ciclo como',
    menu: 'Escolher perfil',
    locked: 'Perfil fixo até o fim do ciclo',
    lockedIcon: 'Perfil fixo',
    edit: 'Editar tempos dos perfis',
    summary: (focus: number, short: number, long: number) =>
      `Foco ${focus} · pausas ${short} e ${long} min`,
  },
  timer: {
    start: 'Iniciar',
    pause: 'Pausar',
    reset: 'Reiniciar',
    skip: 'Pular etapa',
    cycle: (profile: string, n: number, total: number) => `${profile} · ciclo ${n} de ${total}`,
    cycleProgress: (n: number, total: number) => `Progresso do ciclo: ${n} de ${total}`,
    modeTabs: 'Modo do timer',
  },
  /** Dicas ao passar o mouse, com o atalho de teclado. */
  tips: {
    start: 'Iniciar (Espaço)',
    pause: 'Pausar (Espaço)',
    reset: 'Reiniciar (R)',
    skip: 'Pular etapa (S)',
  },
  header: {
    badge: 'Modo badge',
    stats: 'Estatísticas',
    settings: 'Configurações',
  },
  today: {
    label: 'Hoje',
    pomodoros: (n: number) => `${n} ${n === 1 ? 'pomodoro' : 'pomodoros'}`,
    focusTime: 'Tempo focado',
  },
  nav: {
    back: 'Voltar ao timer',
  },
  settings: {
    title: 'Configurações',
    timesSection: 'Tempos por perfil',
    profileTabs: 'Perfil',
    defaultValues: 'Valores padrão do perfil',
    changedValues: 'Valores alterados',
    restoreDefaults: 'Restaurar padrão',
    appearanceSection: 'Aparência',
    theme: 'Tema',
    themes: { dark: 'Escuro', light: 'Claro', system: 'Sistema' } satisfies Record<Theme, string>,
    behaviorSection: 'Comportamento',
    decrease: (label: string) => `Diminuir ${label.toLowerCase()}`,
    increase: (label: string) => `Aumentar ${label.toLowerCase()}`,
    units: { min: 'min', cycles: 'ciclos' },
    fieldLabel: (label: string, unit: string, min: number, max: number) =>
      `${label}, em ${unit}, de ${min} a ${max}`,
    editingHint: (min: number, max: number, unit: string) =>
      `De ${min} a ${max} ${unit} · Enter confirma`,
    clampedHint: (value: number, unit: string) => `Ajustado ao limite: ${value} ${unit}`,
    focusMin: 'Foco',
    shortBreakMin: 'Pausa curta',
    longBreakMin: 'Pausa longa',
    longBreakEvery: 'Pausa longa a cada',
    badgeOnFocusStart: 'Virar badge ao iniciar o foco',
    autoStartBreaks: 'Iniciar pausas automaticamente',
    autoStartFocus: 'Iniciar foco automaticamente',
    sound: 'Tocar som ao terminar',
    alwaysOnTop: 'Manter janela sempre no topo',
    closeToTray: 'Fechar para a bandeja',
  },
  stats: {
    title: 'Estatísticas',
    today: 'Hoje',
    todayOf: (profile: string) => `Hoje · ${profile}`,
    filterLabel: 'Filtrar por perfil',
    filters: { all: 'Todos', study: 'Estudo', work: 'Trabalho' } satisfies Record<
      'all' | Profile,
      string
    >,
    completed: (n: number) => (n === 1 ? 'pomodoro concluído' : 'pomodoros concluídos'),
    ofFocus: 'de foco',
    streak: 'Sequência',
    days: (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`,
    thisWeek: 'Esta semana',
    pomodoros: (n: number) => `${n} ${n === 1 ? 'pomodoro' : 'pomodoros'}`,
    perDay: 'Pomodoros por dia',
    weekdays: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
    chartLabel: (parts: string[]) => `Pomodoros por dia nesta semana: ${parts.join(', ')}`,
    bar: (day: string, n: number) => `${day}: ${n}`,
  },
  badge: {
    title: 'Pomodoro (badge)',
    paused: 'Pausado',
    almostThere: 'Quase lá',
    pause: 'Pausar',
    resume: 'Continuar',
    start: 'Iniciar',
    skip: 'Pular etapa',
    open: 'Abrir janela completa',
    drag: 'Arrastar badge',
  },
  tray: {
    show: 'Mostrar',
    skip: 'Pular etapa',
    backup: 'Exportar backup…',
    quit: 'Sair',
  },
  backup: {
    dialogTitle: 'Exportar backup do Pomodoro',
    filterName: 'Banco SQLite',
    done: 'Backup salvo',
    failed: 'Não foi possível salvar o backup',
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
