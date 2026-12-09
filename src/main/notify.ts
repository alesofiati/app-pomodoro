import { Notification } from 'electron'
import type { TimerMode } from '@shared/constants'
import { t } from '@shared/i18n/pt-BR'

/** Notificação nativa do fim de etapa. Falha em silêncio onde não há suporte. */
export function notifyStageEnded(nextMode: TimerMode): void {
  if (!Notification.isSupported()) return
  try {
    new Notification({
      title: t.notification.title,
      body: t.notification.next[nextMode],
      // O som é tocado pelo app, conforme a configuração "Tocar som".
      silent: true,
    }).show()
  } catch {
    // Sem servidor de notificações (ex.: alguns ambientes Linux).
  }
}
