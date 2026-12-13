import { describe, expect, it } from 'vitest'
import { badgeView } from '@shared/badge'
import type { TimerSnapshot } from '@shared/timer'
import { BADGE_SIZE, defaultBadgePosition, fitOnScreen } from '../../src/main/badge-geometry'
import { appIconScene, rasterize, trayIconScene } from '../../src/main/logo'
import { trayColor, trayMenu, trayTooltip } from '../../src/main/tray-menu'

const snap = (o: Partial<TimerSnapshot> = {}): TimerSnapshot => ({
  profile: 'study',
  canPickProfile: false,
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

  it('janela com os controles sempre à mostra: 332×52 mais a margem', () => {
    expect(BADGE_SIZE).toEqual({ width: 344, height: 64 })
  })

  it('posição padrão no canto superior direito, dentro da tela', () => {
    const pos = defaultBadgePosition(work)
    expect(fitOnScreen(pos, [work])).toEqual(pos)
    expect(pos.y).toBe(24)
  })

  it('posição salva fora de qualquer tela é recusada', () => {
    expect(fitOnScreen({ x: 2500, y: 100 }, [work])).toBeNull()
    const second = { x: 1920, y: 0, width: 1920, height: 1080 }
    expect(fitOnScreen({ x: 2500, y: 100 }, [work, second])).toEqual({ x: 2500, y: 100 })
  })

  // Bug: a pílula recolhida (212 px) salva rente à borda direita não cabe mais
  // com 344 px; em vez de voltar ao canto padrão, encosta na borda.
  it('posição salva que passa da borda é puxada para dentro da mesma tela', () => {
    expect(fitOnScreen({ x: 1700, y: 1000 }, [work])).toEqual({
      x: work.width - BADGE_SIZE.width,
      y: work.height - BADGE_SIZE.height,
    })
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
    expect(trayColor(snap({ status: 'paused' }))).toBe('#8C909C')
  })

  it('ícone da bandeja: anel na cor pedida, abertura no topo com o ponto, centro vazio', () => {
    const buf = rasterize(trayIconScene('#FF6B57'), 32, 'bgra')
    const px = (x: number, y: number) => [...buf.subarray((y * 32 + x) * 4, (y * 32 + x) * 4 + 4)]
    expect(px(16, 27)).toEqual([0x57, 0x6b, 0xff, 255]) // base do anel
    expect(px(5, 17)).toEqual([0x57, 0x6b, 0xff, 255]) // lado esquerdo
    expect(px(16, 17)[3]).toBe(0) // centro
    expect(px(16, 7)[3]).toBe(0) // abertura no topo
    expect(px(16, 4)).toEqual([0x57, 0x6b, 0xff, 255]) // ponto (folha)
    expect(px(0, 0)[3]).toBe(0)
  })

  it('ícone do app: fundo escuro arredondado, anel coral e folha verde-água', () => {
    const buf = rasterize(appIconScene(), 512, 'rgba', 1)
    const px = (x: number, y: number) => [...buf.subarray((y * 512 + x) * 4, (y * 512 + x) * 4 + 4)]
    expect(px(0, 0)[3]).toBe(0) // canto arredondado
    expect(px(256, 276)).toEqual([0x16, 0x17, 0x1c, 255]) // centro
    expect(px(256, 426)).toEqual([0xff, 0x6b, 0x57, 255]) // base do anel
    expect(px(220, 118)).toEqual([0x3f, 0xcf, 0xb0, 255]) // folha
  })
})
