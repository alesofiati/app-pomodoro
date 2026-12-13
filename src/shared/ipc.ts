/**
 * Contrato IPC entre telas e processo principal.
 * Todo canal novo: nome `dominio:acao`, declarado aqui, exposto no preload
 * como função nomeada e validado no principal.
 */
import { PROFILES, TIMER_MODES, type Profile, type TimerMode } from './constants'
import { sanitizeSettings, type Settings, type SettingsPatch } from './settings'
import type { TimerCommand, TimerSnapshot } from './timer'

export const IpcChannel = {
  AppInfo: 'app:info',
  /** tela → principal: comando do timer. */
  TimerCommand: 'timer:command',
  /** tela → principal: estado atual (para a primeira pintura). */
  TimerGet: 'timer:get',
  /** principal → telas: estado mudou. */
  TimerState: 'timer:state',
  /** principal → telas: uma etapa terminou (tocar som, atualizar resumo). */
  TimerStageEnded: 'timer:stage-ended',
  /** tela → principal: resumo de estatísticas. */
  StatsGet: 'stats:get',
  /** tela → principal: configurações completas. */
  SettingsGet: 'settings:get',
  /** tela → principal: grava parte das configurações (validado no principal). */
  SettingsSet: 'settings:set',
  /** tela → principal: abrir ou fechar o modo badge. */
  WindowBadge: 'window:badge',
  /** badge → principal: arrastar a pílula (início, deslocamento, fim). */
  WindowBadgeDrag: 'window:badge-drag',
  /** tela → principal: tema em uso agora (escuro ou claro). */
  ThemeGet: 'theme:get',
  /** principal → telas: o tema em uso mudou (configuração ou sistema). */
  ThemeState: 'theme:state',
} as const

export type IpcChannelName = (typeof IpcChannel)[keyof typeof IpcChannel]

export interface AppInfo {
  name: string
  version: string
  /** process.platform do principal (ex.: "win32", "linux"). */
  platform: string
}

/**
 * Tema em uso, já resolvido pelo principal ("Sistema" vira escuro ou claro).
 * No Linux, prefers-color-scheme das telas não segue nativeTheme.themeSource:
 * por isso o principal decide e avisa.
 */
export type ActiveTheme = 'dark' | 'light'

export interface StageEndedEvent {
  endedMode: TimerMode
  completed: boolean
  nextMode: TimerMode
  /** Se o som deve tocar, conforme as configurações. */
  playSound: boolean
}

/**
 * Valida as configurações vindas das telas. `lastProfile` fica de fora: ele é
 * do timer (o perfil escolhido no ciclo), gravado só pelo principal.
 */
export function parseSettingsPatch(input: unknown): SettingsPatch {
  const patch = sanitizeSettings(input)
  delete patch.lastProfile
  return patch
}

/** Filtro das estatísticas: todos os perfis ou um só. */
export type StatsFilter = 'all' | Profile

/** Valida o filtro vindo da tela; o que não for um perfil conhecido vira Todos. */
export function parseStatsFilter(input: unknown): StatsFilter {
  return (PROFILES as readonly unknown[]).includes(input) ? (input as Profile) : 'all'
}

export interface StatsSummary {
  /** Filtro a que estes números pertencem (a tela pode ter trocado desde o pedido). */
  filter: StatsFilter
  today: { pomodoros: number; focusSec: number }
  /** Dias seguidos com pelo menos um pomodoro concluído. */
  streakDays: number
  week: {
    /** Segunda a domingo da semana atual. */
    days: { date: string; pomodoros: number }[]
    total: number
    /** Posição de hoje em `days` (0 = segunda). */
    todayIndex: number
  }
}

/** API exposta às telas em `window.pomodoro`. */
export interface PomodoroApi {
  getAppInfo(): Promise<AppInfo>
  timer: {
    command(cmd: TimerCommand): void
    get(): Promise<TimerSnapshot>
    /** Devolve a função que cancela a inscrição. */
    onState(listener: (state: TimerSnapshot) => void): () => void
    onStageEnded(listener: (event: StageEndedEvent) => void): () => void
  }
  stats: {
    /** Sem filtro, Todos. */
    get(filter?: StatsFilter): Promise<StatsSummary>
  }
  theme: {
    get(): Promise<ActiveTheme>
    /** Devolve a função que cancela a inscrição. */
    onChange(listener: (theme: ActiveTheme) => void): () => void
  }
  window: {
    /** Abre o badge (e tira a janela principal da frente) ou fecha e volta à principal. */
    setBadge(open: boolean): void
    /** Arraste do badge: início, cada movimento do ponteiro e fim. */
    badgeDrag(event: BadgeDragEvent): void
  }
  settings: {
    get(): Promise<Settings>
    /** Grava as chaves enviadas e devolve as configurações resultantes. */
    set(patch: SettingsPatch): Promise<Settings>
  }
}

/**
 * Arraste do badge. A tela só avisa as fases; o principal lê a posição real do
 * cursor no sistema, que não depende da janela que está se movendo.
 */
export type BadgeDragEvent = { phase: 'start' } | { phase: 'move' } | { phase: 'end' }

/** Valida um evento de arraste vindo do badge. Devolve null se for inválido. */
export function parseBadgeDrag(input: unknown): BadgeDragEvent | null {
  if (typeof input !== 'object' || input === null) return null
  const { phase } = input as { phase?: unknown }
  if (phase === 'start' || phase === 'move' || phase === 'end') return { phase }
  return null
}

const SIMPLE_COMMANDS = ['start', 'pause', 'toggle', 'reset', 'skip'] as const

/** Valida um comando vindo da tela. Devolve null se for inválido. */
export function parseTimerCommand(input: unknown): TimerCommand | null {
  if (typeof input !== 'object' || input === null) return null
  const { type, mode, profile } = input as { type?: unknown; mode?: unknown; profile?: unknown }
  if ((SIMPLE_COMMANDS as readonly unknown[]).includes(type)) {
    return { type: type as (typeof SIMPLE_COMMANDS)[number] }
  }
  if (type === 'setMode' && (TIMER_MODES as readonly unknown[]).includes(mode)) {
    return { type: 'setMode', mode: mode as TimerMode }
  }
  if (type === 'setProfile' && (PROFILES as readonly unknown[]).includes(profile)) {
    return { type: 'setProfile', profile: profile as Profile }
  }
  return null
}
