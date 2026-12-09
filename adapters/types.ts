import type { Settings } from '../core/settings'
export type Editor = HTMLTextAreaElement | HTMLElement
export interface ComposerAdapter {
  findEditor(): Editor | null
  findAnchor(editor: Editor, position: Settings['position']): { element: HTMLElement; after: boolean } | null
  read(editor: Editor): string
  paste(editor: Editor, data: DataTransfer, settings: Settings): 'requested' | 'unsupported'
  append(editor: Editor, suffix: string, settings: Settings): boolean
}
