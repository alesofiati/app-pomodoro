import { app, nativeTheme, screen, type BrowserWindow } from 'electron'
import { APP_NAME, MAIN_WINDOW } from '@shared/constants'
import { t } from '@shared/i18n/pt-BR'
import type { BadgeDragEvent } from '@shared/ipc'
import type { Settings } from '@shared/settings'
import type { TimerSnapshot } from '@shared/timer'
import { BADGE_SIZE, badgeBounds, defaultBadgePosition, isOnScreen } from './badge-geometry'
import type { WindowStateRepo } from './db/window-state-repo'
import { createSecureWindow, loadRenderer } from './windows'

/** Fundo da janela principal antes de a tela pintar (igual a --color-bg de cada tema). */
const MAIN_BACKGROUND = { dark: '#16171C', light: '#F7F7F9' } as const
const mainBackground = () =>
  nativeTheme.shouldUseDarkColors ? MAIN_BACKGROUND.dark : MAIN_BACKGROUND.light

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
  private badgeY = 0
  /** Quanto a janela expandida andou para a esquerda (0 se cresceu para a direita). */
  private badgeShift = 0
  private badgeExpanded = false
  /** Janela e cursor quando o arraste começou; null fora de um arraste. */
  private dragOrigin: { x: number; y: number; cursorX: number; cursorY: number } | null = null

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
      backgroundColor: mainBackground(),
      autoHideMenuBar: true,
      alwaysOnTop: this.getSettings().alwaysOnTop,
      webPreferences: {
        // O som do fim de etapa toca sem clique, mesmo com a janela minimizada.
        autoplayPolicy: 'no-user-gesture-required',
        backgroundThrottling: false,
      },
    })
    win.once('ready-to-show', () => win.show())
    // Tema "Sistema": o sistema trocou de claro para escuro (ou o contrário).
    const followTheme = () => {
      if (!win.isDestroyed()) win.setBackgroundColor(mainBackground())
    }
    nativeTheme.on('updated', followTheme)
    win.on('closed', () => nativeTheme.off('updated', followTheme))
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
    this.applyTheme(settings)
  }

  /**
   * Tema: themeSource faz o prefers-color-scheme das telas seguir a escolha
   * ("system" segue o sistema). O badge fica sempre escuro (tokens.css).
   */
  applyTheme(settings: Settings): void {
    nativeTheme.themeSource = settings.theme
    const win = this.main
    if (win && !win.isDestroyed()) win.setBackgroundColor(mainBackground())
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
    this.badgeY = pos.y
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
    // A posição só muda pelo arraste do app (dragBadge), que salva ao soltar.
    // Não usa 'moved': no X11 ele chega atrasado, com posições antigas.
    win.on('closed', () => {
      this.badge = null
      this.dragOrigin = null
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
    // Durante o arraste a pílula não muda de tamanho.
    if (this.dragOrigin) return
    this.badgeExpanded = expanded
    const area = screen.getDisplayNearestPoint({ x: this.badgeAnchorX, y: this.badgeY }).workArea
    const bounds = badgeBounds(this.badgeAnchorX, this.badgeY, expanded, area)
    this.badgeShift = this.badgeAnchorX - bounds.x
    win.setBounds(bounds)
  }

  /**
   * Arraste feito pelo app (e não por -webkit-app-region): funciona em janela
   * transparente no Linux e não engole os eventos de mouse do hover.
   * No Wayland o sistema ignora setPosition; não é erro.
   */
  dragBadge(event: BadgeDragEvent): void {
    const win = this.badge
    if (!win || win.isDestroyed()) return
    if (event.phase === 'start') {
      // Posição que o próprio app deu à janela (getPosition no X11 pode estar atrasado).
      const x = this.badgeAnchorX - (this.badgeExpanded ? this.badgeShift : 0)
      const cursor = screen.getCursorScreenPoint()
      this.dragOrigin = { x, y: this.badgeY, cursorX: cursor.x, cursorY: cursor.y }
      return
    }
    const origin = this.dragOrigin
    if (!origin) return
    // Também ao soltar: o Chromium agrupa movimentos rápidos e o último pode não chegar.
    const cursor = screen.getCursorScreenPoint()
    const x = origin.x + cursor.x - origin.cursorX
    const y = origin.y + cursor.y - origin.cursorY
    win.setPosition(x, y)
    if (event.phase === 'move') return
    this.dragOrigin = null
    // Usa a posição calculada: no X11, getBounds logo depois de setPosition ainda é a antiga.
    this.saveBadgePosition(x, y)
  }

  private badgePosition(): { x: number; y: number } {
    const areas = screen.getAllDisplays().map((d) => d.workArea)
    const saved = this.positions.get('badge')
    if (saved && isOnScreen(saved, areas)) return saved
    return defaultBadgePosition(screen.getPrimaryDisplay().workArea)
  }

  /** Fim do arraste: guarda a âncora (x da pílula recolhida) e salva no banco. */
  private saveBadgePosition(x: number, y: number): void {
    // Expandida para a esquerda, a âncora fica à direita do x da janela.
    this.badgeAnchorX = x + (this.badgeExpanded ? this.badgeShift : 0)
    this.badgeY = y
    this.positions.set('badge', { x: this.badgeAnchorX, y })
  }
}
