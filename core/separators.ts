export const MODES = ['none', 'newline', 'blank', 'divider', 'code', 'quote', 'custom'] as const
export type Mode = typeof MODES[number]

export function decodeSeparator(value: string): string {
  return value.replace(/\\([\\ntr])/g, (_, key: string) => (({ n: '\n', t: '\t', r: '\r', '\\': '\\' } as Record<string, string>)[key] ?? key))
}

export function appendSuffix(existing: string, clipboard: string, mode: Mode, custom = '\\n\\n'): string {
  if (!clipboard.length) return ''
  const content = clipboard.replace(/\r\n?/g, '\n')
  let body = content
  let separator = '\n\n'
  switch (mode) {
    case 'none': separator = ''; break
    case 'newline': separator = '\n'; break
    case 'divider': separator = '\n\n---\n\n'; break
    case 'custom': separator = decodeSeparator(custom); break
    case 'quote': body = content.split('\n').map(line => '> ' + line).join('\n'); break
    case 'code': {
      const runs = content.match(/`+/g) ?? []
      const fence = '`'.repeat(runs.reduce((length, run) => Math.max(length, run.length + 1), 3))
      body = fence + '\n' + content + (content.endsWith('\n') ? '' : '\n') + fence
      break
    }
  }
  // Do not trim the draft or clipboard. Avoid adding redundant line breaks for
  // the two simple newline modes; custom and divider are literal.
  if (mode === 'blank' || mode === 'newline' || mode === 'code' || mode === 'quote') {
    const trailing = existing.match(/\n*$/)?.[0].length ?? 0
    separator = '\n'.repeat(Math.max(0, separator.length - trailing))
  }
  return (existing.length ? separator : '') + body
}
