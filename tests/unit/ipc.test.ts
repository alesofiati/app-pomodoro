import { describe, expect, it } from 'vitest'
import {
  parseBadgeDrag,
  parseSettingsPatch,
  parseStatsFilter,
  parseTimerCommand,
} from '@shared/ipc'

describe('parseTimerCommand', () => {
  it('aceita os comandos conhecidos', () => {
    expect(parseTimerCommand({ type: 'start' })).toEqual({ type: 'start' })
    expect(parseTimerCommand({ type: 'toggle' })).toEqual({ type: 'toggle' })
    expect(parseTimerCommand({ type: 'skip', extra: 1 })).toEqual({ type: 'skip' })
    expect(parseTimerCommand({ type: 'setMode', mode: 'long' })).toEqual({
      type: 'setMode',
      mode: 'long',
    })
  })

  it('aceita setProfile só com perfil conhecido', () => {
    expect(parseTimerCommand({ type: 'setProfile', profile: 'work' })).toEqual({
      type: 'setProfile',
      profile: 'work',
    })
    expect(parseTimerCommand({ type: 'setProfile', profile: 'x' })).toBeNull()
    expect(parseTimerCommand({ type: 'setProfile' })).toBeNull()
    expect(parseTimerCommand({ type: 'setProfile', profile: 1 })).toBeNull()
  })

  it('recusa o resto', () => {
    expect(parseTimerCommand({ type: 'setMode', mode: 'nap' })).toBeNull()
    expect(parseTimerCommand({ type: 'tick' })).toBeNull()
    expect(parseTimerCommand('start')).toBeNull()
    expect(parseTimerCommand(null)).toBeNull()
  })
})

describe('parseBadgeDrag', () => {
  it('aceita só as três fases', () => {
    expect(parseBadgeDrag({ phase: 'start' })).toEqual({ phase: 'start' })
    expect(parseBadgeDrag({ phase: 'move', dx: 5 })).toEqual({ phase: 'move' })
    expect(parseBadgeDrag({ phase: 'end' })).toEqual({ phase: 'end' })
    expect(parseBadgeDrag({ phase: 'fly' })).toBeNull()
    expect(parseBadgeDrag(null)).toBeNull()
  })
})

describe('parseStatsFilter', () => {
  it('aceita Todos e os perfis; o resto vira Todos', () => {
    expect(parseStatsFilter('work')).toBe('work')
    expect(parseStatsFilter('study')).toBe('study')
    expect(parseStatsFilter('all')).toBe('all')
    expect(parseStatsFilter('x')).toBe('all')
    expect(parseStatsFilter(undefined)).toBe('all')
    expect(parseStatsFilter({})).toBe('all')
  })
})

describe('parseSettingsPatch', () => {
  // Revisão: a ponte podia gravar lastProfile, que é do timer (perfil escolhido no ciclo).
  it('valida o patch e descarta lastProfile vindo das telas', () => {
    expect(
      parseSettingsPatch({
        lastProfile: 'work',
        sound: false,
        profiles: { work: { focusMin: 45 }, hack: {} },
      }),
    ).toEqual({ sound: false, profiles: { work: { focusMin: 45 } } })
  })

  it('não quebra com lixo', () => {
    expect(parseSettingsPatch(null)).toEqual({})
    expect(parseSettingsPatch('x')).toEqual({})
  })
})
