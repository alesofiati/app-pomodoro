import { describe, expect, it } from 'vitest'
import { parseTimerCommand } from '@shared/ipc'

describe('parseTimerCommand', () => {
  it('aceita os comandos conhecidos', () => {
    expect(parseTimerCommand({ type: 'start' })).toEqual({ type: 'start' })
    expect(parseTimerCommand({ type: 'skip', extra: 1 })).toEqual({ type: 'skip' })
    expect(parseTimerCommand({ type: 'setMode', mode: 'long' })).toEqual({
      type: 'setMode',
      mode: 'long',
    })
  })

  it('recusa o resto', () => {
    expect(parseTimerCommand({ type: 'setMode', mode: 'nap' })).toBeNull()
    expect(parseTimerCommand({ type: 'tick' })).toBeNull()
    expect(parseTimerCommand('start')).toBeNull()
    expect(parseTimerCommand(null)).toBeNull()
  })
})
