import { describe, expect, it } from 'vitest'
import { cleanDraft, resolveDraft, stepDraft } from '@shared/numberField'

describe('cleanDraft', () => {
  it('fica só com dígitos, no máximo 2', () => {
    expect(cleanDraft('50')).toBe('50')
    expect(cleanDraft('5a0')).toBe('50')
    expect(cleanDraft('120')).toBe('12')
    expect(cleanDraft('-3')).toBe('3')
    expect(cleanDraft('1.5')).toBe('15')
    expect(cleanDraft('')).toBe('')
  })
})

describe('resolveDraft', () => {
  it('aceita valor dentro do limite', () => {
    expect(resolveDraft('50', 1, 90)).toEqual({ value: 50, clamped: false })
    expect(resolveDraft('07', 1, 90)).toEqual({ value: 7, clamped: false })
  })

  it('prende ao limite e avisa', () => {
    expect(resolveDraft('99', 1, 90)).toEqual({ value: 90, clamped: true })
    expect(resolveDraft('0', 1, 90)).toEqual({ value: 1, clamped: true })
    expect(resolveDraft('1', 2, 8)).toEqual({ value: 2, clamped: true })
  })

  it('vazio ou inválido não vira valor', () => {
    expect(resolveDraft('', 1, 90)).toBeNull()
    expect(resolveDraft('  ', 1, 90)).toBeNull()
    expect(resolveDraft('abc', 1, 90)).toBeNull()
  })
})

describe('stepDraft', () => {
  it('sobe e desce de 1 em 1 dentro dos limites', () => {
    expect(stepDraft('25', 25, 1, 1, 90)).toBe('26')
    expect(stepDraft('25', 25, -1, 1, 90)).toBe('24')
    expect(stepDraft('90', 90, 1, 1, 90)).toBe('90')
    expect(stepDraft('1', 1, -1, 1, 90)).toBe('1')
  })

  it('parte do rascunho, e do valor salvo se o rascunho for vazio', () => {
    expect(stepDraft('40', 25, 1, 1, 90)).toBe('41')
    expect(stepDraft('', 25, 1, 1, 90)).toBe('26')
  })

  it('rascunho fora do limite volta para o limite', () => {
    expect(stepDraft('99', 25, -1, 1, 90)).toBe('90')
    expect(stepDraft('0', 4, 1, 2, 8)).toBe('2')
  })
})
