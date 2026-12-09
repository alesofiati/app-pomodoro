import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TimerController } from '../../src/main/timer'
import type { TimerSettings, TimerSnapshot } from '@shared/timer'

const settings: TimerSettings = {
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  longBreakEvery: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
}

function setup() {
  const changes: TimerSnapshot[] = []
  const ended = vi.fn()
  const timer = new TimerController({
    settings: () => settings,
    onChange: (s) => changes.push(s),
    onStageEnded: ended,
  })
  return { timer, changes, ended }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-09T12:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('TimerController', () => {
  it('envia o estado uma vez por segundo, não a cada tick', () => {
    const { timer, changes } = setup()
    timer.command({ type: 'start' })
    changes.length = 0
    vi.advanceTimersByTime(10_000)
    expect(changes.map((c) => c.remainingSec)).toEqual([
      1499, 1498, 1497, 1496, 1495, 1494, 1493, 1492, 1491, 1490,
    ])
    timer.dispose()
  })

  it('termina no horário certo e para de contar', () => {
    const { timer, ended, changes } = setup()
    timer.command({ type: 'start' })
    vi.advanceTimersByTime(25 * 60_000)
    expect(ended).toHaveBeenCalledTimes(1)
    expect(ended.mock.calls[0]?.[0]).toMatchObject({ status: 'completed', actualSec: 1500 })
    expect(changes.at(-1)).toMatchObject({ mode: 'short', status: 'ready', remainingSec: 300 })
    const count = changes.length
    vi.advanceTimersByTime(60_000)
    expect(changes.length).toBe(count)
  })

  it('não atrasa quando os ticks param (janela ocupada ou suspensão)', () => {
    const { timer, ended } = setup()
    timer.command({ type: 'start' })
    // O relógio anda 2 h sem nenhum tick rodar, como numa suspensão.
    vi.setSystemTime(Date.now() + 2 * 60 * 60_000)
    timer.tick() // powerMonitor 'resume'
    timer.tick()
    vi.advanceTimersByTime(1_000)
    expect(ended).toHaveBeenCalledTimes(1)
    expect(timer.snapshot()).toMatchObject({ mode: 'short' })
  })

  it('pausado não conta', () => {
    const { timer } = setup()
    timer.command({ type: 'start' })
    vi.advanceTimersByTime(5_000)
    timer.command({ type: 'pause' })
    vi.advanceTimersByTime(60_000)
    expect(timer.snapshot()).toMatchObject({ status: 'paused', remainingSec: 1495 })
  })
})

describe('TimerController.settingsChanged', () => {
  it('etapa parada mostra o novo tempo na hora', () => {
    let current = settings
    const changes: TimerSnapshot[] = []
    const timer = new TimerController({
      settings: () => current,
      onChange: (s) => changes.push(s),
      onStageEnded: () => undefined,
    })
    current = { ...settings, focusMin: 50 }
    timer.settingsChanged()
    expect(changes.at(-1)).toMatchObject({ remainingSec: 3000, totalSec: 3000 })
  })
})
