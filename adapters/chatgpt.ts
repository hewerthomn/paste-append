import type { ComposerAdapter, Editor } from './types'
import type { Settings } from '../core/settings'

const EDITORS = [
  '[data-composer-body] [data-composer-input] [data-composer-markdown][contenteditable="true"][role="textbox"]',
  '[data-composer-markdown][contenteditable="true"][role="textbox"]',
  '#prompt-textarea[contenteditable="true"]',
  'form[data-chatgpt-composer] .ProseMirror[contenteditable="true"]',
  '[data-testid="prompt-textarea"][contenteditable="true"]',
  'main .ProseMirror[contenteditable="true"][role="textbox"]',
  'textarea#prompt-textarea',
]
const SEND = '#composer-submit-button, button[data-testid="send-button"], button[data-testid="stop-button"], button[data-testid="composer-send-button"], button[data-testid="fruitjuice-send-button"], button[data-testid="composer-speech-button"], button[aria-label="Send prompt"], button[aria-label="Stop generating"], button[aria-label="Start voice mode"], button[aria-label="Enviar"], button[aria-label="Enviar mensagem"], button[aria-label="Parar"], button[aria-label="Parar de gerar"], button[aria-label="Iniciar modo de voz"]'
const MIC = 'button[data-dictation-button], button[data-testid="composer-speech-button"], button[data-testid="dictation-button"], button[data-testid="voice-input-button"], button[aria-label="Dictate"], button[aria-label="Start dictation"], button[aria-label="Ditar"]'
const ATTACH = 'button[data-composer-navigation-target="add-context"], button[aria-label="Adicionar arquivos e mais"], button[data-testid="composer-plus-btn"], button[data-testid="attach-button"], button[aria-label="Add files and more"]'

function visible(el: HTMLElement) {
  return el.isConnected && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[aria-hidden="true"], [inert]')
}

function findEditor(): Editor | null {
  for (const selector of EDITORS) {
    const matches = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(el =>
      visible(el) && (el instanceof HTMLTextAreaElement ? !el.disabled && !el.readOnly : el.isContentEditable))
    if (matches.length === 1) return matches[0]
    if (matches.length > 1) {
      const focused = matches.filter(el => el.contains(document.activeElement))
      return focused.length === 1 ? focused[0] : null
    }
  }
  return null
}

function findAnchor(editor: Editor, position: Settings['position']) {
  // Current responsive ChatGPT composer: use stable data attributes, not generated classes.
  const body = editor.closest<HTMLElement>('[data-composer-body]')
  if (body) {
    const footer = body.querySelector<HTMLElement>('[data-composer-footer-responsive]')
    if (!footer) return null
    const trailing = footer.querySelector<HTMLElement>('[data-composer-trailing-controls]')
    const leading = footer.querySelector<HTMLElement>('[data-composer-leading-controls]')
    const find = (scope: HTMLElement | null, selector: string) =>
      scope ? Array.from(scope.querySelectorAll<HTMLElement>(selector)).find(visible) : undefined
    const mic = find(trailing, 'button[data-dictation-button]') ?? find(trailing, MIC)
    const attach = find(leading, ATTACH)
    // In the current layout send/stop/voice is the last visible native button
    // in the trailing controls, after the model picker and dictation.
    const actions = trailing ? Array.from(trailing.querySelectorAll<HTMLElement>('button'))
      .filter(el => visible(el) && !el.closest('[data-paste-append], [data-composer-model-picker]') && el !== mic) : []
    const submit = find(trailing, SEND) ?? actions.at(-1)
    if (position === 'attach' && attach) return { element: attach, after: true }
    if (position === 'mic' && mic) return { element: mic, after: false }
    if (submit && submit !== mic) return { element: submit, after: false }
    if (mic) return { element: mic, after: false }
    if (attach) return { element: attach, after: true }
    return null
  }
  // Only use controls within the closest composer container; never mount into another form.
  let scope: HTMLElement | null = editor.parentElement
  while (scope && scope !== document.body && scope.tagName !== 'MAIN') {
    const find = (selector: string) => Array.from(scope!.querySelectorAll<HTMLElement>(selector)).find(visible)
    const submit = find(SEND)
    const mic = find(MIC)
    const attach = find(ATTACH)
    if (submit || (mic && attach)) {
      if (position === 'attach' && attach) return { element: attach, after: true }
      if (position === 'mic' && mic) return { element: mic, after: false }
      const fallback = submit ?? mic
      if (fallback) return { element: fallback, after: false }
    }
    scope = scope.parentElement
  }
  return null
}

function read(editor: Editor): string {
  if (editor instanceof HTMLTextAreaElement) return editor.value
  // An empty ProseMirror paragraph normally contains a placeholder BR.
  if (!editor.textContent && !editor.querySelector('img, [contenteditable="false"]')) return ''
  return editor.innerText
}

function append(editor: Editor, suffix: string, settings: Settings): boolean {
  if (!editor.isConnected || !suffix) return false
  const previouslyFocused = document.activeElement
  const scrollTop = editor.scrollTop
  const selection = window.getSelection()
  try {
    editor.focus({ preventScroll: true })
    if (editor instanceof HTMLTextAreaElement) {
      editor.setSelectionRange(editor.value.length, editor.value.length)
    } else {
      if (!selection) return false
      const range = document.createRange()
      // Place the caret within the final text block, before a trailing
      // ProseMirror placeholder BR, rather than after the editor root.
      let last: Node = editor
      while (last.lastChild && !(last.lastChild instanceof HTMLBRElement) &&
             !(last.lastChild instanceof HTMLElement && last.lastChild.getAttribute('contenteditable') === 'false')) {
        last = last.lastChild
      }
      if (last.nodeType === Node.TEXT_NODE) range.setStart(last, last.textContent?.length ?? 0)
      else if (last.lastChild instanceof HTMLBRElement) range.setStartBefore(last.lastChild)
      else { range.selectNodeContents(last); range.collapse(false) }
      range.collapse(true)
      selection.removeAllRanges()
      selection.addRange(range)
    }
    if (document.activeElement !== editor && !editor.contains(document.activeElement)) return false
    // A single native editing operation retains the existing DOM and undo
    // transaction. No synthetic Enter, paste, submit or click on send.
    const before = read(editor)
    const accepted = document.execCommand('insertText', false, suffix)
    const changed = read(editor) !== before
    if (!accepted && !changed) return false
    if (settings.scrollEnd) editor.scrollTop = editor.scrollHeight
    else editor.scrollTop = scrollTop
    return changed
  } finally {
    if (!settings.keepFocus && previouslyFocused instanceof HTMLElement && previouslyFocused !== editor && previouslyFocused.isConnected) {
      previouslyFocused.focus({ preventScroll: true })
    }
  }
}

export const chatgpt: ComposerAdapter = { findEditor, findAnchor, read, append }
