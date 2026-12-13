import { describe, expect, it } from 'vitest'
import { PROFILE_DEFAULTS, type ProfileTimers } from '@shared/constants'
import {
  applySettings,
  initialState as initialFor,
  isCycleStart,
  prepare as prepareFor,
  reduce,
  toSnapshot,
  type TimerEvent,
  type TimerSettings,
  type TimerState,
} from '@shared/timer'
import type { TimerMode } from '@shared/constants'

const MIN = 60_000
const T0 = Date.UTC(2026, 11, 9, 12, 0, 0)

const settings: TimerSettings = {
  profiles: { study: { ...PROFILE_DEFAULTS.study }, work: { ...PROFILE_DEFAULTS.work } },
  autoStartBreaks: false,
  autoStartFocus: false,
}

/** Configurações com os tempos de Estudo alterados. */
const study = (timers: Partial<ProfileTimers>, base = settings): TimerSettings => ({
  ...base,
  profiles: { ...base.profiles, study: { ...base.profiles.study, ...timers } },
})

// Os testes antigos rodam no perfil Estudo, o padrão até a #9.
const initialState = (s: TimerSettings) => initialFor(s, 'study')
const prepare = (mode: TimerMode, s: TimerSettings, cycle?: number, done?: boolean) =>
  prepareFor(mode, s, 'study', cycle, done)

/** Aplica eventos em sequência, cada um no seu instante. */
function play(state: TimerState, steps: [number, TimerEvent][], s = settings) {
  const ended = []
  for (const [at, event] of steps) {
    const t = reduce(state, event, s, at)
    state = t.state
    if (t.ended) ended.push(t.ended)
  }
  return { state, ended }
}

/** Roda a etapa atual até o fim, a partir de `at`. */
function runToEnd(state: TimerState, at: number, s = settings) {
  const started = state.status === 'running' ? state : reduce(state, { type: 'start' }, s, at).state
  const end = (started.endAt ?? at) + 1
  return { ...reduce(started, { type: 'tick' }, s, end), at: end }
}

describe('contagem por endAt', () => {
  it('começa em Pronto no foco, ciclo 1, com o tempo cheio', () => {
    const s = initialState(settings)
    expect(s).toMatchObject({ mode: 'focus', status: 'ready', cycle: 1, remainingMs: 25 * MIN })
  })

  it('iniciar grava endAt = agora + restante', () => {
    const { state } = play(initialState(settings), [[T0, { type: 'start' }]])
    expect(state).toMatchObject({ status: 'running', endAt: T0 + 25 * MIN, startedAt: T0 })
  })

  it('o restante vem do relógio, não de quantos ticks aconteceram', () => {
    const { state } = play(initialState(settings), [
      [T0, { type: 'start' }],
      [T0 + 10 * MIN + 400, { type: 'tick' }],
    ])
    expect(state.remainingMs).toBe(15 * MIN - 400)
  })

  it('pausar guarda o restante e apaga o endAt; continuar recalcula', () => {
    const { state } = play(initialState(settings), [
      [T0, { type: 'start' }],
      [T0 + 5 * MIN, { type: 'pause' }],
      [T0 + 60 * MIN, { type: 'start' }],
    ])
    expect(state).toMatchObject({
      status: 'running',
      remainingMs: 20 * MIN,
      endAt: T0 + 80 * MIN,
      startedAt: T0,
    })
  })

  it('tick em Pronto ou Pausado não muda nada', () => {
    const ready = initialState(settings)
    expect(reduce(ready, { type: 'tick' }, settings, T0 + MIN).state).toBe(ready)
  })
})

describe('fim da etapa', () => {
  it('foco concluído grava sessão completed e prepara pausa curta', () => {
    const { state, ended } = runToEnd(initialState(settings), T0)
    expect(ended).toEqual({
      mode: 'focus',
      profile: 'study',
      status: 'completed',
      plannedSec: 1500,
      actualSec: 1500,
      startedAt: T0,
      endedAt: T0 + 25 * MIN,
    })
    expect(state).toMatchObject({ mode: 'short', status: 'ready', cycle: 1, cycleFocusDone: true })
  })

  it('computador suspenso: acordar depois do endAt encerra uma vez só, no horário do endAt', () => {
    const running = reduce(initialState(settings), { type: 'start' }, settings, T0).state
    const wake = T0 + 3 * 60 * MIN
    const first = reduce(running, { type: 'tick' }, settings, wake)
    const second = reduce(first.state, { type: 'tick' }, settings, wake + 250)
    expect(first.ended?.endedAt).toBe(T0 + 25 * MIN)
    expect(second.ended).toBeNull()
  })

  it('ciclo completo: foco → curta 3 vezes, depois foco → longa, e volta ao ciclo 1', () => {
    let state = initialState(settings)
    let at = T0
    const modes: string[] = []
    const cycles: number[] = []
    for (let i = 0; i < 9; i++) {
      modes.push(state.mode)
      cycles.push(state.cycle)
      const r = runToEnd(state, at)
      state = r.state
      at = r.at
    }
    expect(modes).toEqual([
      'focus',
      'short',
      'focus',
      'short',
      'focus',
      'short',
      'focus',
      'long',
      'focus',
    ])
    expect(cycles).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 1])
  })

  it('usa "pausa longa a cada" das configurações', () => {
    const s2 = study({ longBreakEvery: 2 })
    let state = initialState(s2)
    let at = T0
    const modes: string[] = []
    for (let i = 0; i < 4; i++) {
      modes.push(state.mode)
      const r = runToEnd(state, at, s2)
      state = r.state
      at = r.at
    }
    expect(modes).toEqual(['focus', 'short', 'focus', 'long'])
  })

  it('iniciar pausas automaticamente: a pausa já entra rodando', () => {
    const s2 = { ...settings, autoStartBreaks: true }
    const { state, at } = runToEnd(initialState(s2), T0, s2)
    expect(state).toMatchObject({ mode: 'short', status: 'running', endAt: at + 5 * MIN })
  })

  it('iniciar foco automaticamente: o foco já entra rodando depois da pausa', () => {
    const s2 = { ...settings, autoStartFocus: true }
    const afterFocus = runToEnd(initialState(s2), T0, s2)
    expect(afterFocus.state.status).toBe('ready')
    const afterBreak = runToEnd(afterFocus.state, afterFocus.at, s2)
    expect(afterBreak.state).toMatchObject({ mode: 'focus', status: 'running', cycle: 2 })
  })
})

describe('pular', () => {
  it('foco pulado grava skipped com o tempo corrido e não conta para o ciclo', () => {
    const { state, ended } = play(initialState(settings), [
      [T0, { type: 'start' }],
      [T0 + 10 * MIN, { type: 'skip' }],
    ])
    expect(ended).toEqual([
      expect.objectContaining({ mode: 'focus', status: 'skipped', actualSec: 600 }),
    ])
    expect(state).toMatchObject({ mode: 'short', status: 'ready', cycle: 1, cycleFocusDone: false })

    const afterBreak = runToEnd(state, T0 + 11 * MIN)
    expect(afterBreak.state).toMatchObject({ mode: 'focus', cycle: 1 })
  })

  it('pular o último foco do ciclo não dá pausa longa', () => {
    const last = prepare('focus', settings, 4)
    const { state } = play(last, [[T0, { type: 'skip' }]])
    expect(state).toMatchObject({ mode: 'short', cycle: 4 })
  })

  it('pular uma pausa depois de um foco concluído avança o ciclo', () => {
    const afterFocus = runToEnd(initialState(settings), T0)
    const { state, ended } = play(afterFocus.state, [[afterFocus.at, { type: 'skip' }]])
    expect(ended[0]).toMatchObject({ mode: 'short', status: 'skipped', actualSec: 0 })
    expect(state).toMatchObject({ mode: 'focus', cycle: 2 })
  })

  it('pular a pausa longa volta ao ciclo 1', () => {
    const long = prepare('long', settings, 4, true)
    expect(play(long, [[T0, { type: 'skip' }]]).state).toMatchObject({ mode: 'focus', cycle: 1 })
  })
})

describe('reiniciar', () => {
  it('volta ao tempo total, em Pronto, e grava reset se a etapa já tinha corrido', () => {
    const { state, ended } = play(initialState(settings), [
      [T0, { type: 'start' }],
      [T0 + 3 * MIN, { type: 'reset' }],
    ])
    expect(state).toMatchObject({ mode: 'focus', status: 'ready', remainingMs: 25 * MIN })
    expect(state.startedAt).toBeNull()
    expect(ended).toEqual([
      expect.objectContaining({ status: 'reset', actualSec: 180, endedAt: T0 + 3 * MIN }),
    ])
  })

  it('não grava nada se a etapa nunca rodou', () => {
    expect(play(initialState(settings), [[T0, { type: 'reset' }]]).ended).toEqual([])
  })

  it('mantém o ciclo e o modo', () => {
    const s = prepare('short', settings, 3, true)
    const { state } = play(s, [
      [T0, { type: 'start' }],
      [T0 + MIN, { type: 'reset' }],
    ])
    expect(state).toMatchObject({ mode: 'short', cycle: 3, cycleFocusDone: true })
  })
})

describe('trocar de aba', () => {
  it('com etapa em andamento, encerra como reset e prepara o modo escolhido em Pronto', () => {
    const { state, ended } = play(initialState(settings), [
      [T0, { type: 'start' }],
      [T0 + 2 * MIN, { type: 'setMode', mode: 'long' }],
    ])
    expect(ended).toEqual([expect.objectContaining({ mode: 'focus', status: 'reset' })])
    expect(state).toMatchObject({ mode: 'long', status: 'ready', remainingMs: 15 * MIN })
  })

  it('sem etapa em andamento, só troca o modo', () => {
    const { state, ended } = play(initialState(settings), [
      [T0, { type: 'setMode', mode: 'short' }],
    ])
    expect(ended).toEqual([])
    expect(state).toMatchObject({ mode: 'short', status: 'ready' })
  })
})

describe('mudança de configurações', () => {
  it('etapa que ainda não rodou já usa os novos tempos', () => {
    const s = applySettings(initialState(settings), study({ focusMin: 50 }))
    expect(s).toMatchObject({ status: 'ready', totalMs: 50 * MIN, remainingMs: 50 * MIN })
  })

  it('etapa em andamento mantém o tempo; o próximo modo usa o novo', () => {
    const changed = study({ focusMin: 50, shortBreakMin: 10 })
    const running = reduce(initialState(settings), { type: 'start' }, settings, T0).state
    const s = applySettings(running, changed)
    expect(s).toBe(running)
    const next = reduce(s, { type: 'tick' }, changed, T0 + 25 * MIN).state
    expect(next).toMatchObject({ mode: 'short', remainingMs: 10 * MIN })
  })

  it('pausada também mantém o tempo', () => {
    const paused = play(initialState(settings), [
      [T0, { type: 'start' }],
      [T0 + MIN, { type: 'pause' }],
    ]).state
    expect(applySettings(paused, study({ focusMin: 50 })).remainingMs).toBe(24 * MIN)
  })

  it('diminuir "pausa longa a cada" abaixo do ciclo atual prende o ciclo', () => {
    const s = prepare('focus', settings, 4)
    expect(applySettings(s, study({ longBreakEvery: 2 })).cycle).toBe(2)
  })
})

// Bug: o Espaço decidia entre iniciar e pausar na tela, com o estado que ela
// tinha. Dois Espaços seguidos mandavam "iniciar" duas vezes e o timer não
// pausava. Agora a tela manda "toggle" e o principal decide com o estado real.
describe('toggle (iniciar ou pausar)', () => {
  it('dois toggles seguidos iniciam e pausam', () => {
    const { state } = play(initialState(settings), [
      [T0, { type: 'toggle' }],
      [T0 + 50, { type: 'toggle' }],
    ])
    expect(state).toMatchObject({ status: 'paused', remainingMs: 25 * MIN - 50, endAt: null })
  })

  it('pausado: toggle continua de onde parou', () => {
    const { state } = play(initialState(settings), [
      [T0, { type: 'toggle' }],
      [T0 + 5 * MIN, { type: 'toggle' }],
      [T0 + 60 * MIN, { type: 'toggle' }],
    ])
    expect(state).toMatchObject({ status: 'running', endAt: T0 + 60 * MIN + 20 * MIN })
  })

  it('rodando com o tempo já esgotado: encerra a etapa, como o pause', () => {
    const running = reduce(initialState(settings), { type: 'start' }, settings, T0).state
    const t = reduce(running, { type: 'toggle' }, settings, T0 + 25 * MIN)
    expect(t.ended).toMatchObject({ mode: 'focus', status: 'completed' })
  })
})

describe('perfis', () => {
  it('começa no perfil pedido, com os tempos dele, no começo do ciclo', () => {
    const s = initialFor(settings, 'work')
    expect(s).toMatchObject({ profile: 'work', mode: 'focus', totalMs: 50 * MIN })
    expect(isCycleStart(s)).toBe(true)
  })

  it('setProfile no começo do ciclo troca o perfil e os tempos, sem gravar nada', () => {
    const t = reduce(
      initialFor(settings, 'work'),
      { type: 'setProfile', profile: 'study' },
      settings,
      T0,
    )
    expect(t.state).toMatchObject({ profile: 'study', totalMs: 25 * MIN, remainingMs: 25 * MIN })
    expect(t.ended).toBeNull()
  })

  it('setProfile fora do começo do ciclo é ignorado', () => {
    const toWork = { type: 'setProfile', profile: 'work' } as const
    const running = reduce(initialState(settings), { type: 'start' }, settings, T0).state
    const paused = reduce(running, { type: 'pause' }, settings, T0 + MIN).state
    const cycle2 = prepare('focus', settings, 2)
    const onBreak = prepare('short', settings, 1, true)
    for (const state of [running, paused, cycle2, onBreak]) {
      const t = reduce(state, toWork, settings, T0 + 2 * MIN)
      expect(t.state).toBe(state)
      expect(t.ended).toBeNull()
    }
  })

  // Corrida como a do bug #7: a tela manda setProfile antes de ver o timer iniciar.
  it('setProfile atrasado, depois de iniciar, não muda o perfil', () => {
    const { state } = play(initialState(settings), [
      [T0, { type: 'start' }],
      [T0 + 30, { type: 'setProfile', profile: 'work' }],
    ])
    expect(state).toMatchObject({ profile: 'study', status: 'running', totalMs: 25 * MIN })
  })

  it('reiniciar o foco do ciclo 1 volta ao começo do ciclo e aceita a troca', () => {
    const { state } = play(initialState(settings), [
      [T0, { type: 'start' }],
      [T0 + MIN, { type: 'reset' }],
      [T0 + 2 * MIN, { type: 'setProfile', profile: 'work' }],
    ])
    expect(state).toMatchObject({ profile: 'work', totalMs: 50 * MIN })
  })

  it('reiniciar no ciclo 2 não destrava o perfil', () => {
    const { state } = play(prepare('focus', settings, 2), [
      [T0, { type: 'start' }],
      [T0 + MIN, { type: 'reset' }],
      [T0 + 2 * MIN, { type: 'setProfile', profile: 'work' }],
    ])
    expect(state).toMatchObject({ profile: 'study', cycle: 2 })
  })

  it('Trabalho: longa de 20 min depois de 3 focos; depois volta ao começo do ciclo', () => {
    let state = initialFor(settings, 'work')
    let at = T0
    const modes: string[] = []
    for (let i = 0; i < 6; i++) {
      modes.push(state.mode)
      const r = runToEnd(state, at)
      state = r.state
      at = r.at
      if (state.mode === 'long') expect(state.totalMs).toBe(20 * MIN)
    }
    expect(modes).toEqual(['focus', 'short', 'focus', 'short', 'focus', 'long'])
    expect(state).toMatchObject({ mode: 'focus', cycle: 1, profile: 'work' })
    expect(isCycleStart(state)).toBe(true)
  })

  it('a etapa encerrada leva o perfil, concluída ou pulada', () => {
    const work = initialFor(settings, 'work')
    expect(runToEnd(work, T0).ended).toMatchObject({ profile: 'work', status: 'completed' })
    expect(reduce(work, { type: 'skip' }, settings, T0).ended).toMatchObject({
      profile: 'work',
      status: 'skipped',
    })
  })

  it('mudar o perfil que não está ativo não mexe na etapa parada', () => {
    const changed = {
      ...settings,
      profiles: { ...settings.profiles, work: { ...PROFILE_DEFAULTS.work, focusMin: 10 } },
    }
    const s = applySettings(initialState(settings), changed)
    expect(s.totalMs).toBe(25 * MIN)
  })

  it('mudar o perfil ativo com a etapa parada usa o novo tempo', () => {
    expect(applySettings(initialState(settings), study({ focusMin: 30 })).totalMs).toBe(30 * MIN)
  })

  it('isCycleStart: só no foco do ciclo 1, parado e sem ter começado', () => {
    expect(isCycleStart(initialState(settings))).toBe(true)
    expect(
      isCycleStart(reduce(initialState(settings), { type: 'start' }, settings, T0).state),
    ).toBe(false)
    expect(isCycleStart(prepare('short', settings))).toBe(false)
    expect(isCycleStart(prepare('focus', settings, 2))).toBe(false)
    expect(isCycleStart(prepare('focus', settings, 1, true))).toBe(false)
  })
})

describe('toSnapshot com perfil', () => {
  it('mostra o perfil, se dá para escolher e o tamanho do ciclo do perfil', () => {
    const work = initialFor(settings, 'work')
    expect(toSnapshot(work, settings)).toMatchObject({
      profile: 'work',
      canPickProfile: true,
      cycleLength: 3,
      totalSec: 3000,
    })
    const running = reduce(work, { type: 'start' }, settings, T0).state
    expect(toSnapshot(running, settings).canPickProfile).toBe(false)
  })
})
