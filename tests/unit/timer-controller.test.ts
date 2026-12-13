import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TimerController } from '../../src/main/timer'
import { PROFILE_DEFAULTS } from '@shared/constants'
import type { TimerSettings, TimerSnapshot } from '@shared/timer'

const settings: TimerSettings = {
  profiles: { study: { ...PROFILE_DEFAULTS.study }, work: { ...PROFILE_DEFAULTS.work } },
  autoStartBreaks: false,
  autoStartFocus: false,
}

function setup() {
  const changes: TimerSnapshot[] = []
  const ended = vi.fn()
  const profileChanged = vi.fn()
  const timer = new TimerController({
    settings: () => settings,
    initialProfile: 'study',
    onChange: (s) => changes.push(s),
    onStageEnded: ended,
    onProfileChanged: profileChanged,
  })
  return { timer, changes, ended, profileChanged }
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
      initialProfile: 'study',
      onChange: (s) => changes.push(s),
      onStageEnded: () => undefined,
      onProfileChanged: () => undefined,
    })
    current = {
      ...settings,
      profiles: { ...settings.profiles, study: { ...settings.profiles.study, focusMin: 50 } },
    }
    timer.settingsChanged()
    expect(changes.at(-1)).toMatchObject({ remainingSec: 3000, totalSec: 3000 })
  })
})

describe('TimerController e perfil', () => {
  it('começa no perfil inicial', () => {
    expect(setup().timer.snapshot()).toMatchObject({ profile: 'study', totalSec: 1500 })
  })

  it('avisa uma vez quando a troca de perfil é aceita', () => {
    const { timer, profileChanged } = setup()
    timer.command({ type: 'setProfile', profile: 'work' })
    expect(profileChanged).toHaveBeenCalledTimes(1)
    expect(profileChanged).toHaveBeenCalledWith('work')
    expect(timer.snapshot()).toMatchObject({ profile: 'work', totalSec: 3000 })
  })

  it('não avisa quando a troca é ignorada ou é para o mesmo perfil', () => {
    const { timer, profileChanged } = setup()
    timer.command({ type: 'setProfile', profile: 'study' })
    timer.command({ type: 'start' })
    timer.command({ type: 'setProfile', profile: 'work' })
    expect(profileChanged).not.toHaveBeenCalled()
    timer.dispose()
  })
})

// Revisão: gravar o último perfil acontecia antes de avisar as telas; se a
// gravação falhasse, o estado novo nunca chegava a elas.
describe('TimerController: aviso de perfil depois do estado', () => {
  it('as telas recebem o perfil novo antes de onProfileChanged', () => {
    const calls: string[] = []
    const timer = new TimerController({
      settings: () => settings,
      initialProfile: 'study',
      onChange: (s) => calls.push(`state:${s.profile}`),
      onStageEnded: () => undefined,
      onProfileChanged: (p) => calls.push(`profile:${p}`),
    })
    timer.command({ type: 'setProfile', profile: 'work' })
    expect(calls).toEqual(['state:work', 'profile:work'])
  })
})
