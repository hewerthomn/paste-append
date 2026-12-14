import { describe, expect, it } from 'vitest'
import { formatShortcut } from '../core/shortcuts'
describe('formatShortcut', () => {
  it('formats macOS modifiers', () => {
    expect(formatShortcut('Command+Shift+Y', true)).toBe('⌘⇧Y')
    expect(formatShortcut('MacCtrl+Option+Y', true)).toBe('⌃⌥Y')
    expect(formatShortcut('⌘⇧Y', true)).toBe('⌘⇧Y')
  })
  it('keeps Windows and Linux shortcuts readable', () => {
    expect(formatShortcut('Ctrl + Shift + Y', false)).toBe('Ctrl+Shift+Y')
  })
  it('does not invent an unassigned shortcut', () => {
    expect(formatShortcut('', true)).toBe('')
    expect(formatShortcut('  ', false)).toBe('')
  })
})
