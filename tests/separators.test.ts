import { describe, expect, it } from 'vitest'
import { appendSuffix, decodeSeparator } from '../core/separators'

describe('appendSuffix', () => {
  it('adds a blank line', () => expect(appendSuffix('draft','clip','blank')).toBe('\n\nclip'))
  it('does not duplicate trailing line breaks', () => expect(appendSuffix('draft\n','clip','blank')).toBe('\nclip'))
  it('does not prepend separator to empty draft', () => expect(appendSuffix('','clip','divider')).toBe('clip'))
  it('preserves spaces', () => expect(appendSuffix('draft','  clip  ','none')).toBe('  clip  '))
  it('handles empty clipboard', () => expect(appendSuffix('draft','','divider')).toBe(''))
  it('normalizes CRLF', () => expect(appendSuffix('draft','a\r\nb\rc','newline')).toBe('\na\nb\nc'))
  it('supports divider', () => expect(appendSuffix('draft','clip','divider')).toBe('\n\n---\n\nclip'))
  it('quotes each line', () => expect(appendSuffix('draft','a\nb','quote')).toBe('\n\n> a\n> b'))
  it('uses a longer fence when necessary', () => expect(appendSuffix('draft','```js\nx\n```','code')).toBe('\n\n````\n```js\nx\n```\n````'))
  it('decodes custom separators', () => expect(appendSuffix('draft','x','custom','\\n---\\t')).toBe('\n---\tx'))
  it('decodes escaped backslash literally', () => expect(decodeSeparator('\\\\n')).toBe('\\n'))
  it('supports large clipboard with many backticks', () => expect(appendSuffix('', '`x'.repeat(200000), 'code').length).toBe(400008))
  it('preserves whitespace-only clipboard', () => expect(appendSuffix('draft','  ','blank')).toBe('\n\n  '))
})
