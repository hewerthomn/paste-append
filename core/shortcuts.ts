/** Display only the registered shortcut; do not invent a default if unassigned. */
export function formatShortcut(shortcut: string, mac: boolean): string {
  const value = shortcut.trim()
  if (!value) return ''
  if (!mac) return value.replace(/\s*\+\s*/g, '+')
  const symbols: Record<string, string> = {
    command: '⌘', cmd: '⌘', meta: '⌘', macctrl: '⌃', ctrl: '⌃', control: '⌃',
    alt: '⌥', option: '⌥', shift: '⇧',
  }
  return value.split('+').map(part => part.trim()).map(part => symbols[part.toLowerCase()] ?? part).join('')
}
