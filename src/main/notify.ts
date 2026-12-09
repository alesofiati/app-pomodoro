import { Notification } from 'electron'
import type { TimerMode } from '@shared/constants'
import { t } from '@shared/i18n/pt-BR'

/** Notificação nativa. Falha em silêncio onde não há suporte. */
export function notify(body: string, title: string = t.notification.title): void {
  if (!Notification.isSupported()) return
  try {
    // O som do fim de etapa é tocado pelo app, conforme a configuração "Tocar som".
    new Notification({ title, body, silent: true }).show()
  } catch {
    // Sem servidor de notificações (ex.: alguns ambientes Linux).
  }
}

export function notifyStageEnded(nextMode: TimerMode): void {
  notify(t.notification.next[nextMode])
}
