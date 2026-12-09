import { Menu, Tray, nativeImage, type NativeImage } from 'electron'
import type { TimerSnapshot } from '@shared/timer'
import { circleBitmap } from './tray-icon'
import { trayColor, trayMenu, trayTooltip, type TrayAction } from './tray-menu'

function iconFor(color: string): NativeImage {
  const image = nativeImage.createFromBitmap(circleBitmap(16, color), { width: 16, height: 16 })
  image.addRepresentation({
    scaleFactor: 2,
    width: 32,
    height: 32,
    buffer: circleBitmap(32, color),
  })
  return image
}

/** Ícone na bandeja com o tempo no tooltip e o menu do timer. */
export class TrayController {
  private tray: Tray | null = null
  private color = ''
  private menuKey = ''

  constructor(private readonly onAction: (action: TrayAction) => void) {}

  /** Tenta criar o ícone. No GNOME sem a extensão AppIndicator pode não aparecer. */
  create(initial: TimerSnapshot): boolean {
    try {
      this.color = trayColor(initial)
      this.tray = new Tray(iconFor(this.color))
      // Windows: clique simples abre a janela. No Linux só o menu existe.
      this.tray.on('click', () => this.onAction('show'))
      this.update(initial)
      return true
    } catch {
      this.tray = null
      return false
    }
  }

  get available(): boolean {
    return !!this.tray && !this.tray.isDestroyed()
  }

  update(s: TimerSnapshot): void {
    const tray = this.tray
    if (!tray || tray.isDestroyed()) return
    tray.setToolTip(trayTooltip(s))

    const color = trayColor(s)
    if (color !== this.color) {
      this.color = color
      tray.setImage(iconFor(color))
    }

    // Recria o menu só quando muda (no Linux recriar a cada segundo pisca).
    const items = trayMenu(s)
    const key = JSON.stringify(items)
    if (key === this.menuKey) return
    this.menuKey = key
    tray.setContextMenu(
      Menu.buildFromTemplate(
        items.map((item) =>
          item === 'separator'
            ? { type: 'separator' as const }
            : { label: item.label, click: () => this.onAction(item.action) },
        ),
      ),
    )
  }

  destroy(): void {
    this.tray?.destroy()
    this.tray = null
  }
}
