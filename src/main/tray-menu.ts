/** Conteúdo do menu e do tooltip da bandeja, sem Electron, para poder testar. */
import { formatClock } from '@shared/format'
import { t } from '@shared/i18n/pt-BR'
import type { TimerSnapshot } from '@shared/timer'

export type TrayAction = 'show' | 'toggle' | 'skip' | 'badge' | 'backup' | 'quit'

export interface TrayMenuItem {
  action: TrayAction
  label: string
}

export function trayMenu(s: TimerSnapshot): (TrayMenuItem | 'separator')[] {
  return [
    { action: 'show', label: t.tray.show },
    'separator',
    { action: 'toggle', label: s.status === 'running' ? t.timer.pause : t.timer.start },
    { action: 'skip', label: t.tray.skip },
    { action: 'badge', label: t.header.badge },
    'separator',
    { action: 'backup', label: t.tray.backup },
    { action: 'quit', label: t.tray.quit },
  ]
}

export function trayTooltip(s: TimerSnapshot): string {
  const state = s.status === 'paused' ? t.badge.paused : t.modes[s.mode]
  return `${t.appName} · ${state} ${formatClock(s.remainingSec)}`
}

/** Cor do ícone da bandeja: modo atual, cinza se pausado. */
export function trayColor(s: TimerSnapshot): string {
  // Na bandeja o cinza é mais claro que o token (#6B6F7A), como no canvas da logo.
  if (s.status === 'paused') return '#8C909C'
  return s.mode === 'focus' ? '#FF6B57' : '#3FCFB0'
}
