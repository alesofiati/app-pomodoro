/** Contas de posição do badge, sem Electron, para poder testar. */
import { BADGE_MARGIN, BADGE_WINDOW } from '@shared/constants'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export const BADGE_SIZE = {
  width: BADGE_WINDOW.width + BADGE_MARGIN * 2,
  height: BADGE_WINDOW.height + BADGE_MARGIN * 2,
  expandedWidth: BADGE_WINDOW.expandedWidth + BADGE_MARGIN * 2,
}

/** Canto superior direito da área útil, com uma folga. */
export function defaultBadgePosition(workArea: Rect): { x: number; y: number } {
  return {
    x: workArea.x + workArea.width - BADGE_SIZE.width - 24,
    y: workArea.y + 24,
  }
}

/** A posição salva ainda cai dentro de alguma tela? (o monitor pode ter sido desligado) */
export function isOnScreen(pos: { x: number; y: number }, workAreas: Rect[]): boolean {
  return workAreas.some(
    (a) =>
      pos.x >= a.x &&
      pos.y >= a.y &&
      pos.x + BADGE_SIZE.width <= a.x + a.width &&
      pos.y + BADGE_SIZE.height <= a.y + a.height,
  )
}

/**
 * Limites da janela ao expandir ou recolher. A pílula cresce para a direita;
 * se não couber na tela, cresce para a esquerda e volta ao lugar ao recolher.
 * `anchorX` é o x da pílula recolhida.
 */
export function badgeBounds(anchorX: number, y: number, expanded: boolean, workArea: Rect): Rect {
  const width = expanded ? BADGE_SIZE.expandedWidth : BADGE_SIZE.width
  const right = workArea.x + workArea.width
  const x = expanded && anchorX + width > right ? Math.max(workArea.x, right - width) : anchorX
  return { x, y, width, height: BADGE_SIZE.height }
}
