/**
 * Arraste do badge, sem Electron, para poder testar.
 *
 * No Ubuntu com Wayland o app roda pelo XWayland. Ali, enquanto o botão está
 * pressionado, o cursor que o sistema informa é calculado a partir da posição
 * que o X11 acha que a janela tem. Se o app pede uma nova posição antes de o
 * compositor aplicar a anterior, o cursor lido "anda junto" com a janela e o
 * badge dispara sozinho (visto num monitor de 13" ao lado de um maior).
 *
 * Por isso só existe um movimento pendente de cada vez: o cursor é lido de
 * novo apenas depois que a janela confirmou a posição anterior (settled).
 */

export interface Point {
  x: number
  y: number
}

export class BadgeDrag {
  private origin: { win: Point; cursor: Point } | null = null
  private pending = false
  /** Chegou movimento (ou o soltar) enquanto havia um pendente. */
  private wanted = false
  private ending = false
  private last: Point = { x: 0, y: 0 }

  get active(): boolean {
    return this.origin !== null
  }

  start(win: Point, cursor: Point): void {
    this.origin = { win: { ...win }, cursor: { ...cursor } }
    this.last = { ...win }
    this.pending = false
    this.wanted = false
    this.ending = false
  }

  /** Movimento do mouse. Devolve a posição a aplicar, ou null para esperar. */
  move(cursor: Point): Point | null {
    if (!this.origin) return null
    if (this.pending) {
      this.wanted = true
      return null
    }
    return this.next(cursor)
  }

  /**
   * Soltou o botão. Devolve a posição final para salvar, ou null se ainda
   * espera a janela confirmar (aí a posição final sai de settled).
   */
  end(): Point | null {
    if (!this.origin) return null
    if (this.pending) {
      this.ending = true
      return null
    }
    return this.finish()
  }

  /**
   * A janela confirmou a última posição (ou o prazo de espera acabou).
   * Devolve o que fazer agora: mover de novo, terminar ou nada.
   */
  settled(cursor: Point): { move?: Point; done?: Point } {
    if (!this.origin || !this.pending) return {}
    this.pending = false
    if (this.wanted || this.ending) {
      this.wanted = false
      const target = this.next(cursor)
      // Soltando: aplica a última posição e termina no próximo settled.
      if (target) return { move: target }
    }
    if (this.ending) return { done: this.finish() }
    return {}
  }

  /** Cancela sem salvar (janela fechada). */
  reset(): void {
    this.origin = null
    this.pending = false
    this.wanted = false
    this.ending = false
  }

  private next(cursor: Point): Point | null {
    const o = this.origin
    if (!o) return null
    const target = {
      x: o.win.x + cursor.x - o.cursor.x,
      y: o.win.y + cursor.y - o.cursor.y,
    }
    if (target.x === this.last.x && target.y === this.last.y) return null
    this.last = target
    this.pending = true
    return target
  }

  private finish(): Point {
    const done = { ...this.last }
    this.reset()
    return done
  }
}
