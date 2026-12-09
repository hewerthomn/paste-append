import { describe, expect, it } from 'vitest'
import { chooseStrategy, normalizeAction, normalizeLimit, textChunks } from '../core/large-text'
describe('large clipboard', () => {
  it('uses direct insertion at and below the limit', () => {
    expect(chooseStrategy(5000, 5000, 'ask')).toBe('force')
    expect(chooseStrategy(5001, 5000, 'ask')).toBe('ask')
  })
  it('supports unlimited and automatic modes', () => {
    expect(chooseStrategy(100000, 0, 'ask')).toBe('force')
    expect(chooseStrategy(5001, 5000, 'native')).toBe('native')
  })
  it('migrates missing or invalid settings', () => {
    expect(normalizeLimit(undefined)).toBe(5000)
    expect(normalizeLimit(-5)).toBe(5000)
    expect(normalizeLimit(0)).toBe(0)
    expect(normalizeAction('bad')).toBe('native')
    expect(normalizeAction(undefined)).toBe('native')
    expect(normalizeAction('ask')).toBe('ask')
  })
  it('retains all whitespace and unicode across chunk boundaries', () => {
    const text = ('abc\n😀  \n').repeat(900)
    const pieces = [...textChunks(text, 7)]
    expect(pieces.join('')).toBe(text)
    expect(pieces.every(p => p.length <= 7 && !/[\uD800-\uDBFF]$/.test(p))).toBe(true)
  })
  it('handles a long single line and empty content', () => {
    expect([...textChunks('a'.repeat(2501))].map(p => p.length)).toEqual([1000,1000,501])
    expect([...textChunks('')]).toEqual([])
    expect(() => [...textChunks('x', 1)]).toThrow()
  })
})
