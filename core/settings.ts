import { browser } from 'wxt/browser'
import { normalizeLimit, normalizeAction, type LargeLimit, type LargeAction } from './large-text'
import { MODES, type Mode } from './separators'

export type Settings = {
  enabled: boolean; showButton: boolean; mode: Mode; custom: string;
  position: 'mic' | 'send' | 'attach'; keepFocus: boolean; scrollEnd: boolean;
  largeLimit: LargeLimit; largeAction: LargeAction; showProgress: boolean; diagnostics: boolean;
  feedback: boolean; language: 'auto' | 'en' | 'pt';
}
export const DEFAULTS: Settings = {
  enabled: true, showButton: true, mode: 'blank', custom: '\\n\\n',
  largeLimit: 5000, largeAction: 'native', showProgress: true, diagnostics: false,
  position: 'mic', keepFocus: true, scrollEnd: true, feedback: true, language: 'auto',
}
export const KEY = 'pasteAppendSettings'
export function normalizeSettings(value: unknown): Settings {
  const s = value && typeof value === 'object' ? value as Partial<Settings> : {}
  const boolean = (key: keyof Settings) => typeof s[key] === 'boolean' ? s[key] as boolean : DEFAULTS[key] as boolean
  return {
    enabled: boolean('enabled'), showButton: boolean('showButton'),
    mode: MODES.includes(s.mode as Mode) ? s.mode! : DEFAULTS.mode,
    custom: typeof s.custom === 'string' ? s.custom.slice(0, 2000) : DEFAULTS.custom,
    position: s.position === 'send' || s.position === 'attach' ? s.position : 'mic',
    keepFocus: boolean('keepFocus'), scrollEnd: boolean('scrollEnd'), feedback: boolean('feedback'),
    largeLimit: normalizeLimit(s.largeLimit), largeAction: normalizeAction(s.largeAction),
    showProgress: boolean('showProgress'), diagnostics: boolean('diagnostics'),
    language: s.language === 'en' || s.language === 'pt' ? s.language : 'auto',
  }
}
export async function loadSettings(): Promise<Settings> {
  return normalizeSettings((await browser.storage.local.get(KEY))[KEY])
}
export async function saveSettings(settings: Settings) {
  await browser.storage.local.set({ [KEY]: normalizeSettings(settings) })
}
