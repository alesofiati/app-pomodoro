import { app, nativeTheme, screen, type BrowserWindow } from 'electron'
import { APP_NAME, MAIN_WINDOW } from '@shared/constants'
import { t } from '@shared/i18n/pt-BR'
import type { BadgeDragEvent } from '@shared/ipc'
import type { Settings } from '@shared/settings'
import type { TimerSnapshot } from '@shared/timer'
import { BadgeDrag } from './badge-drag'
import { BADGE_SIZE, defaultBadgePosition, fitOnScreen } from './badge-geometry'
import type { WindowStateRepo } from './db/window-state-repo'
import { createSecureWindow, loadRenderer } from './windows'

/** Fundo da janela principal antes de a tela pintar (igual a --color-bg de cada tema). */
const MAIN_BACKGROUND = { dark: '#16171C', light: '#F7F7F9' } as const
const mainBackground = () =>
  nativeTheme.shouldUseDarkColors ? MAIN_BACKGROUND.dark : MAIN_BACKGROUND.light

/**
 * Quanto esperar a janela confirmar uma posição ('move') antes de seguir o
 * arraste mesmo assim. Cobre sistemas que não avisam (ex.: Wayland puro).
 */
const SETTLE_TIMEOUT_MS = 50

// DIAGNÓSTICO TEMPORÁRIO (não vai para a main): POMODORO_DEBUG_DRAG=1
function debugDrag(data: Record<string, unknown>): void {
  if (process.env['POMODORO_DEBUG_DRAG']) console.error(JSON.stringify(data))
}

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

  /** Posição que o próprio app deu ao badge (no X11 getPosition pode estar atrasado). */
  private badgeX = 0
  private badgeY = 0
  private readonly drag = new BadgeDrag()
  private settleTimer: ReturnType<typeof setTimeout> | null = null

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

  /** A pessoa pediu a janela completa: fecha o badge (se aberto) e mostra a principal. */
  openFull(): void {
    this.closeBadge()
    this.showMain()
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
    this.badgeX = pos.x
    this.badgeY = pos.y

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
    // 'move' não é usado como posição (no X11 chega atrasado, com valores antigos),
    // só como aviso de que o pedido anterior foi aplicado.
    win.on('move', () => this.settleDrag('move'))
    win.on('closed', () => {
      this.badge = null
      this.drag.reset()
      this.clearSettleTimer()
      // Fechar o badge traz a janela principal de volta.
      if (!this.quitting) this.showMain()
    })
    void loadRenderer(win, 'badge')
    this.badge = win

    // No badge, só o badge: a principal some até a pessoa pedir para voltar
    // ("Abrir janela completa", "Mostrar" na bandeja ou abrir o app de novo).
    this.main?.hide()
  }

  closeBadge(): void {
    if (this.badge && !this.badge.isDestroyed()) this.badge.close()
  }

  get badgeOpen(): boolean {
    return !!this.badge && !this.badge.isDestroyed()
  }

  /**
   * Arraste feito pelo app (e não por -webkit-app-region): funciona em janela
   * transparente no Linux e não engole os cliques nos botões.
   * No Wayland o sistema ignora setPosition; não é erro.
   * Um movimento pendente por vez (ver badge-drag.ts): o próximo só sai depois
   * que a janela confirma o anterior com 'move', ou após SETTLE_TIMEOUT_MS.
   */
  dragBadge(event: BadgeDragEvent): void {
    const win = this.badge
    if (!win || win.isDestroyed()) return
    const cursor = screen.getCursorScreenPoint()
    if (event.phase === 'start') {
      this.drag.start({ x: this.badgeX, y: this.badgeY }, cursor)
      debugDrag({
        phase: 'start',
        session: process.env['XDG_SESSION_TYPE'],
        cursor,
        win: win.getBounds(),
        displays: screen
          .getAllDisplays()
          .map((d) => ({ id: d.id, bounds: d.bounds, scale: d.scaleFactor })),
      })
      return
    }
    if (event.phase === 'move') {
      const target = this.drag.move(cursor)
      debugDrag({ phase: 'move', cursor, target })
      if (target) this.applyDrag(win, target)
      return
    }
    // Também ao soltar: o Chromium agrupa movimentos rápidos e o último pode não chegar.
    const target = this.drag.move(cursor)
    if (target) this.applyDrag(win, target)
    const done = this.drag.end()
    debugDrag({ phase: 'end', cursor, target, done })
    if (done) this.finishDrag(win, done)
  }

  /** Pede a posição e espera a janela confirmar antes de ler o cursor de novo. */
  private applyDrag(win: BrowserWindow, target: { x: number; y: number }): void {
    this.clearSettleTimer()
    this.settleTimer = setTimeout(() => this.settleDrag('timeout'), SETTLE_TIMEOUT_MS)
    win.setPosition(target.x, target.y)
  }

  private settleDrag(by: 'move' | 'timeout'): void {
    const win = this.badge
    if (!win || win.isDestroyed() || !this.drag.active) return
    this.clearSettleTimer()
    const cursor = screen.getCursorScreenPoint()
    const next = this.drag.settled(cursor)
    debugDrag({ phase: 'settled', by, cursor, ...next })
    if (next.move) this.applyDrag(win, next.move)
    if (next.done) this.finishDrag(win, next.done)
  }

  /**
   * Fim do arraste: reaplica a posição final (no X11 um pedido isolado pode ser
   * desfeito pelo gerenciador de janelas) e salva. Não lê mais o cursor.
   * Usa a posição calculada: no X11, getBounds logo depois de setPosition ainda é a antiga.
   */
  private finishDrag(win: BrowserWindow, done: { x: number; y: number }): void {
    this.clearSettleTimer()
    win.setPosition(done.x, done.y)
    this.saveBadgePosition(done.x, done.y)
  }

  private clearSettleTimer(): void {
    if (this.settleTimer) clearTimeout(this.settleTimer)
    this.settleTimer = null
  }

  private badgePosition(): { x: number; y: number } {
    const areas = screen.getAllDisplays().map((d) => d.workArea)
    const saved = this.positions.get('badge')
    const fitted = saved ? fitOnScreen(saved, areas) : null
    if (fitted) return fitted
    return defaultBadgePosition(screen.getPrimaryDisplay().workArea)
  }

  /** Fim do arraste: guarda a posição e salva no banco. */
  private saveBadgePosition(x: number, y: number): void {
    this.badgeX = x
    this.badgeY = y
    this.positions.set('badge', { x, y })
  }
}
