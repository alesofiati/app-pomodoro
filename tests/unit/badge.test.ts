import { describe, expect, it } from 'vitest'
import { badgeView } from '@shared/badge'
import type { TimerSnapshot } from '@shared/timer'
import {
  badgeBounds,
  BADGE_SIZE,
  defaultBadgePosition,
  isOnScreen,
} from '../../src/main/badge-geometry'
import { circleBitmap } from '../../src/main/tray-icon'
import { trayColor, trayMenu, trayTooltip } from '../../src/main/tray-menu'

const snap = (o: Partial<TimerSnapshot> = {}): TimerSnapshot => ({
  mode: 'focus',
  status: 'running',
  remainingSec: 1122,
  totalSec: 1500,
  cycle: 1,
  cycleLength: 4,
  cycleFocusDone: false,
  ...o,
})

describe('badgeView', () => {
  it('foco rodando', () => {
    expect(badgeView(snap())).toMatchObject({
      tone: 'focus',
      label: 'Foco',
      paused: false,
      lastMinute: false,
    })
  })

  it('pausa rodando', () => {
    expect(badgeView(snap({ mode: 'short' }))).toMatchObject({
      tone: 'break',
      label: 'Pausa curta',
    })
  })

  it('pausado pelo usuário fica cinza e tracejado', () => {
    expect(badgeView(snap({ status: 'paused' }))).toMatchObject({
      tone: 'paused',
      label: 'Pausado',
      paused: true,
    })
  })

  it('último minuto acende a borda só rodando', () => {
    expect(badgeView(snap({ remainingSec: 60 }))).toMatchObject({
      lastMinute: true,
      label: 'Quase lá',
    })
    expect(badgeView(snap({ remainingSec: 61 })).lastMinute).toBe(false)
    expect(badgeView(snap({ remainingSec: 30, status: 'paused' })).lastMinute).toBe(false)
  })

  it('fração restante', () => {
    expect(badgeView(snap({ remainingSec: 750 })).remaining).toBe(0.5)
  })
})

describe('geometria do badge', () => {
  const work = { x: 0, y: 0, width: 1920, height: 1040 }

  it('posição padrão no canto superior direito, dentro da tela', () => {
    const pos = defaultBadgePosition(work)
    expect(isOnScreen(pos, [work])).toBe(true)
    expect(pos.y).toBe(24)
  })

  it('posição salva fora de qualquer tela é recusada', () => {
    expect(isOnScreen({ x: 2500, y: 100 }, [work])).toBe(false)
    expect(
      isOnScreen({ x: 2500, y: 100 }, [work, { x: 1920, y: 0, width: 1920, height: 1080 }]),
    ).toBe(true)
  })

  it('expande para a direita quando cabe', () => {
    expect(badgeBounds(100, 50, true, work)).toEqual({
      x: 100,
      y: 50,
      width: BADGE_SIZE.expandedWidth,
      height: BADGE_SIZE.height,
    })
  })

  it('perto da borda direita, expande para a esquerda e volta ao recolher', () => {
    const anchor = work.width - BADGE_SIZE.width - 10
    const open = badgeBounds(anchor, 50, true, work)
    expect(open.x + open.width).toBe(work.width)
    expect(badgeBounds(anchor, 50, false, work).x).toBe(anchor)
  })
})

describe('bandeja', () => {
  it('menu tem Mostrar, Iniciar/Pausar, Pular, Modo badge, backup e Sair', () => {
    const labels = (s: TimerSnapshot) =>
      trayMenu(s).flatMap((i) => (i === 'separator' ? [] : [i.label]))
    expect(labels(snap())).toEqual([
      'Mostrar',
      'Pausar',
      'Pular etapa',
      'Modo badge',
      'Exportar backup…',
      'Sair',
    ])
    expect(labels(snap({ status: 'ready' }))[1]).toBe('Iniciar')
  })

  it('tooltip mostra o tempo restante', () => {
    expect(trayTooltip(snap())).toBe('Pomodoro · Foco 18:42')
    expect(trayTooltip(snap({ status: 'paused' }))).toBe('Pomodoro · Pausado 18:42')
  })

  it('cor do ícone acompanha o modo', () => {
    expect(trayColor(snap())).toBe('#FF6B57')
    expect(trayColor(snap({ mode: 'long' }))).toBe('#3FCFB0')
    expect(trayColor(snap({ status: 'paused' }))).toBe('#6B6F7A')
  })

  it('círculo: centro opaco na cor pedida, canto transparente', () => {
    const buf = circleBitmap(16, '#FF6B57')
    const px = (x: number, y: number) => [...buf.subarray((y * 16 + x) * 4, (y * 16 + x) * 4 + 4)]
    expect(px(8, 8)).toEqual([0x57, 0x6b, 0xff, 255])
    expect(px(0, 0)[3]).toBe(0)
  })
})
