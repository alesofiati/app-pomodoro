import { describe, expect, it } from 'vitest'
import { BadgeDrag, type Point } from '../../src/main/badge-drag'

/**
 * Imita o XWayland: o cursor informado é a posição que o X11 acha que a janela
 * tem mais o ponteiro dentro da janela que está na tela. Enquanto o compositor
 * não aplica o pedido, a janela na tela fica onde estava e o cursor lido erra
 * exatamente pela diferença.
 */
function xwayland(start: Point) {
  let requested = { ...start }
  let onScreen = { ...start }
  const hand = { x: start.x + 20, y: start.y + 20 }
  return {
    hand,
    cursor: (): Point => ({
      x: requested.x + hand.x - onScreen.x,
      y: requested.y + hand.y - onScreen.y,
    }),
    request: (p: Point) => {
      requested = { ...p }
    },
    apply: () => {
      onScreen = { ...requested }
    },
    get onScreen() {
      return onScreen
    },
  }
}

describe('BadgeDrag', () => {
  it('segue o mouse quando a janela aplica cada posição', () => {
    const d = new BadgeDrag()
    d.start({ x: 100, y: 100 }, { x: 120, y: 120 })
    expect(d.move({ x: 130, y: 125 })).toEqual({ x: 110, y: 105 })
    expect(d.settled({ x: 130, y: 125 })).toEqual({})
    expect(d.move({ x: 150, y: 140 })).toEqual({ x: 130, y: 120 })
    d.settled({ x: 150, y: 140 })
    expect(d.end()).toEqual({ x: 130, y: 120 })
    expect(d.active).toBe(false)
  })

  it('mouse parado com o compositor atrasado: o badge não dispara sozinho', () => {
    // Bug: no monitor de 13" (Ubuntu, Wayland + XWayland) o badge seguia
    // andando em velocidade constante com a mão parada.
    const sys = xwayland({ x: 3775, y: 252 })
    const d = new BadgeDrag()
    d.start({ x: 3775, y: 252 }, sys.cursor())
    sys.hand.x -= 16 // a mão anda 16 px e para

    // Vários movimentos chegam antes de o compositor aplicar o primeiro pedido.
    for (let i = 0; i < 20; i++) {
      const target = d.move(sys.cursor())
      if (target) sys.request(target)
    }
    sys.apply()
    const after = d.settled(sys.cursor())
    if (after.move) sys.request(after.move)
    sys.apply()
    d.settled(sys.cursor())

    expect(sys.onScreen).toEqual({ x: 3759, y: 252 })
    expect(d.end()).toEqual({ x: 3759, y: 252 })
  })

  it('soltar com movimento pendente termina depois da confirmação', () => {
    const d = new BadgeDrag()
    d.start({ x: 0, y: 0 }, { x: 10, y: 10 })
    expect(d.move({ x: 20, y: 10 })).toEqual({ x: 10, y: 0 })
    expect(d.move({ x: 30, y: 10 })).toBeNull() // espera
    expect(d.end()).toBeNull()
    expect(d.settled({ x: 30, y: 10 })).toEqual({ move: { x: 20, y: 0 } })
    expect(d.settled({ x: 30, y: 10 })).toEqual({ done: { x: 20, y: 0 } })
    expect(d.active).toBe(false)
  })

  it('soltar sem ter movido devolve a posição inicial', () => {
    const d = new BadgeDrag()
    d.start({ x: 5, y: 6 }, { x: 50, y: 60 })
    expect(d.move({ x: 50, y: 60 })).toBeNull()
    expect(d.end()).toEqual({ x: 5, y: 6 })
  })

  it('fora de um arraste não faz nada', () => {
    const d = new BadgeDrag()
    expect(d.move({ x: 1, y: 1 })).toBeNull()
    expect(d.end()).toBeNull()
    expect(d.settled({ x: 1, y: 1 })).toEqual({})
  })
})
