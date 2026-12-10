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
}

/** Canto superior direito da área útil, com uma folga. */
export function defaultBadgePosition(workArea: Rect): { x: number; y: number } {
  return {
    x: workArea.x + workArea.width - BADGE_SIZE.width - 24,
    y: workArea.y + 24,
  }
}

/**
 * Onde reabrir o badge a partir da posição salva. A tela é a que contém o canto
 * superior esquerdo; se a pílula passar da borda, é puxada para dentro dela.
 * Devolve null se o canto não cai em tela nenhuma (o monitor pode ter sido desligado).
 */
export function fitOnScreen(
  pos: { x: number; y: number },
  workAreas: Rect[],
): { x: number; y: number } | null {
  const a = workAreas.find(
    (r) => pos.x >= r.x && pos.y >= r.y && pos.x < r.x + r.width && pos.y < r.y + r.height,
  )
  if (!a) return null
  return {
    x: Math.max(a.x, Math.min(pos.x, a.x + a.width - BADGE_SIZE.width)),
    y: Math.max(a.y, Math.min(pos.y, a.y + a.height - BADGE_SIZE.height)),
  }
}
