import { app, screen, type BrowserWindow } from 'electron'
import { APP_NAME, MAIN_WINDOW } from '@shared/constants'
import { t } from '@shared/i18n/pt-BR'
import type { Settings } from '@shared/settings'
import type { TimerSnapshot } from '@shared/timer'
import { BADGE_SIZE, badgeBounds, defaultBadgePosition, isOnScreen } from './badge-geometry'
import type { WindowStateRepo } from './db/window-state-repo'
import { createSecureWindow, loadRenderer } from './windows'

const SAVE_DELAY_MS = 400
/** No X11 o mapeamento da janela é assíncrono: reaplica depois que ela aparece. */
const ON_TOP_RETRY_MS = 250

/**
 * Sempre no topo. No Windows, 'screen-saver' fica acima até de janelas em tela
 * cheia. No X11, o pedido feito antes de a janela estar mapeada se perde, por
 * isso é repetido logo depois.
 */
function keepOnTop(win: BrowserWindow): void {
  const apply = () => {
    if (win.isDestroyed()) return
    win.setAlwaysOnTop(true, process.platform === 'win32' ? 'screen-saver' : 'floating')
    if (process.platform === 'linux') win.setVisibleOnAllWorkspaces(true)
  }
  apply()
  setTimeout(apply, ON_TOP_RETRY_MS)
}

/**
 * Dono das duas janelas: a principal (380×640) e o badge flutuante.
 * Quem decide quando abrir o badge é o index; aqui fica o como.
 */
export class WindowManager {
  main: BrowserWindow | null = null
  badge: BrowserWindow | null = null
  /** Ligado por Sair: deixa a janela principal fechar de verdade. */
  quitting = false

  /** x da pílula recolhida; expandida para a esquerda, a janela fica antes dele. */
  private badgeAnchorX = 0
  /** Quanto a janela expandida andou para a esquerda (0 se cresceu para a direita). */
  private badgeShift = 0
  private badgeExpanded = false
  private saveTimer: ReturnType<typeof setTimeout> | null = null

  constructor(
    private readonly positions: WindowStateRepo,
    private readonly getSettings: () => Settings,
    /** A bandeja existe? Sem ela, fechar não pode esconder a janela. */
    private readonly hasTray: () => boolean,
  ) {}

  createMain(): BrowserWindow {
    const win = createSecureWindow({
      width: MAIN_WINDOW.width,
      height: MAIN_WINDOW.height,
      useContentSize: true,
      resizable: false,
      maximizable: false,
      fullscreenable: false,
      show: false,
      title: APP_NAME,
      backgroundColor: '#16171C',
      autoHideMenuBar: true,
      alwaysOnTop: this.getSettings().alwaysOnTop,
      webPreferences: {
        // O som do fim de etapa toca sem clique, mesmo com a janela minimizada.
        autoplayPolicy: 'no-user-gesture-required',
        backgroundThrottling: false,
      },
    })
    win.once('ready-to-show', () => win.show())
    win.on('close', (event) => {
      if (this.quitting) return
      if (this.getSettings().closeToTray && this.hasTray()) {
        event.preventDefault()
        win.hide()
      }
    })
    win.on('closed', () => {
      this.main = null
      // Fechou de verdade (sem bandeja): encerra, mesmo com o badge aberto.
      if (!this.quitting) app.quit()
    })
    void loadRenderer(win)
    this.main = win
    return win
  }

  /** Traz a janela principal de volta, de onde estiver (minimizada, escondida). */
  showMain(): void {
    const win = this.main ?? this.createMain()
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  }

  applySettings(settings: Settings): void {
    this.main?.setAlwaysOnTop(settings.alwaysOnTop)
  }

  /** Progresso no ícone da barra de tarefas. Onde não existe, não faz nada. */
  setProgress(s: TimerSnapshot): void {
    const win = this.main
    if (!win || win.isDestroyed()) return
    try {
      if (s.status === 'ready' || s.totalSec === 0) {
        win.setProgressBar(-1)
      } else {
        const done = 1 - s.remainingSec / s.totalSec
        win.setProgressBar(done, { mode: s.status === 'paused' ? 'paused' : 'normal' })
      }
    } catch {
      // Alguns ambientes Linux não têm barra de tarefas com progresso.
    }
  }

  openBadge(): void {
    if (this.badge && !this.badge.isDestroyed()) {
      this.badge.showInactive()
      return
    }
    const pos = this.badgePosition()
    this.badgeAnchorX = pos.x
    this.badgeShift = 0
    this.badgeExpanded = false

    const win = createSecureWindow({
      x: pos.x,
      y: pos.y,
      width: BADGE_SIZE.width,
      height: BADGE_SIZE.height,
      title: t.badge.title,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      show: false,
    })
    win.once('ready-to-show', () => win.showInactive())
    win.on('show', () => keepOnTop(win))
    win.on('moved', () => this.rememberBadgePosition())
    win.on('close', () => this.rememberBadgePosition(true))
    win.on('closed', () => {
      this.badge = null
      // Fechar o badge traz a janela principal de volta.
      if (!this.quitting) this.showMain()
    })
    void loadRenderer(win, 'badge')
    this.badge = win

    // A janela principal sai da frente, mas continua na barra de tarefas com o progresso.
    if (this.main?.isVisible()) this.main.minimize()
  }

  closeBadge(): void {
    if (this.badge && !this.badge.isDestroyed()) this.badge.close()
  }

  get badgeOpen(): boolean {
    return !!this.badge && !this.badge.isDestroyed()
  }

  setBadgeExpanded(expanded: boolean): void {
    const win = this.badge
    if (!win || win.isDestroyed() || expanded === this.badgeExpanded) return
    this.badgeExpanded = expanded
    const { y } = win.getBounds()
    const area = screen.getDisplayMatching(win.getBounds()).workArea
    const bounds = badgeBounds(this.badgeAnchorX, y, expanded, area)
    this.badgeShift = this.badgeAnchorX - bounds.x
    win.setBounds(bounds)
  }

  private badgePosition(): { x: number; y: number } {
    const areas = screen.getAllDisplays().map((d) => d.workArea)
    const saved = this.positions.get('badge')
    if (saved && isOnScreen(saved, areas)) return saved
    return defaultBadgePosition(screen.getPrimaryDisplay().workArea)
  }

  private rememberBadgePosition(now = false): void {
    const win = this.badge
    if (!win || win.isDestroyed()) return
    const { x, y } = win.getBounds()
    this.badgeAnchorX = x + (this.badgeExpanded ? this.badgeShift : 0)
    if (this.saveTimer) clearTimeout(this.saveTimer)
    const save = () => this.positions.set('badge', { x: this.badgeAnchorX, y })
    if (now) save()
    else this.saveTimer = setTimeout(save, SAVE_DELAY_MS)
  }
}
