export const LARGE_LIMITS = [2500, 5000, 10000, 25000, 0] as const
export const LARGE_ACTIONS = ['ask', 'native', 'chunks', 'file', 'force'] as const
export type LargeLimit = typeof LARGE_LIMITS[number]
export type LargeAction = typeof LARGE_ACTIONS[number]
export type Insertion = Exclude<LargeAction, 'ask'>

export function normalizeLimit(value: unknown): LargeLimit {
  return LARGE_LIMITS.includes(value as LargeLimit) ? value as LargeLimit : 5000
}
export function normalizeAction(value: unknown): LargeAction {
  return LARGE_ACTIONS.includes(value as LargeAction) ? value as LargeAction : 'native'
}
export function chooseStrategy(length: number, limit: LargeLimit, action: LargeAction): LargeAction {
  return limit > 0 && length > limit ? action : 'force'
}

// Preserve every UTF-16 code unit, including line breaks, and never split a surrogate pair.
// Prefer a nearby newline to avoid splitting typical log lines.
export function* textChunks(text: string, max = 1000): Generator<string> {
  if (!Number.isInteger(max) || max < 2) throw new RangeError('Invalid chunk size')
  for (let start = 0; start < text.length;) {
    let end = Math.min(text.length, start + max)
    if (end < text.length) {
      const newline = text.lastIndexOf('\n', end - 1)
      if (newline >= start + Math.floor(max / 2)) end = newline + 1
      const previous = text.charCodeAt(end - 1)
      const next = text.charCodeAt(end)
      if (previous >= 0xd800 && previous <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) end--
    }
    yield text.slice(start, end)
    start = end
  }
}
