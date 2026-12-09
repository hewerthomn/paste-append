import { browser } from 'wxt/browser'
import { chatgpt } from '../adapters/chatgpt'
import { DEFAULTS, KEY, loadSettings, normalizeSettings } from '../core/settings'
import { MODES, appendSuffix, type Mode } from '../core/separators'
import { modeLabels, words } from '../core/i18n'
import '../assets/chatgpt.css'

export default defineContentScript({
  matches: ['https://chatgpt.com/*'],
  runAt: 'document_idle',
  main(ctx) {
    console.debug('[Paste Append] Content script active')
    let settings = { ...DEFAULTS }
    let disposed = false
    let ready = false
    let busy = false
    let host: HTMLSpanElement | null = null
    let button: HTMLButtonElement | null = null
    let menu: HTMLDivElement | null = null
    let status: HTMLDivElement | null = null
    let frame = 0
    let lastDiagnostic = ''
    let feedbackTimer: ReturnType<typeof setTimeout> | undefined
    let statusTimer: ReturnType<typeof setTimeout> | undefined
    const svg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M12 11v6m-3-3h6"/></svg>'
    const check = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>'

    function closeMenu() {
      menu?.remove()
      menu = null
      button?.setAttribute('aria-expanded', 'false')
    }
    function notify(message: string, success = false) {
      if (disposed || (success && !settings.feedback)) return
      status?.remove()
      status = document.createElement('div')
      status.className = 'pa-status'
      status.setAttribute('role', success ? 'status' : 'alert')
      status.textContent = message
      document.body.append(status)
      clearTimeout(statusTimer)
      statusTimer = setTimeout(() => { status?.remove(); status = null }, 2500)
      if (success && button) {
        button.innerHTML = check
        clearTimeout(feedbackTimer)
        feedbackTimer = setTimeout(() => { if (button) button.innerHTML = svg }, 1000)
      }
    }

    async function append(mode = settings.mode) {
      if (disposed || !ready || !settings.enabled || busy) return
      closeMenu()
      const editor = chatgpt.findEditor()
      if (!editor) { notify(words(settings).missing); return }
      const route = location.href
      const initialText = chatgpt.read(editor)
      const snapshot = { ...settings }
      busy = true
      button?.setAttribute('aria-busy', 'true')
      try {
        // Read only in direct response to the user's action; never persist clipboard.
        const clip = await navigator.clipboard.readText()
        if (disposed || !settings.enabled) return
        if (route !== location.href || editor !== chatgpt.findEditor() || chatgpt.read(editor) !== initialText) {
          notify(words(settings).stale)
          return
        }
        if (!clip.length) { notify(words(settings).empty); return }
        const suffix = appendSuffix(initialText, clip, mode, snapshot.custom)
        if (!chatgpt.append(editor, suffix, snapshot)) { notify(words(settings).failed); return }
        notify(words(settings).success, true)
      } catch {
        notify(words(settings).failed)
      } finally {
        busy = false
        button?.removeAttribute('aria-busy')
      }
    }

    function openMenu() {
      if (!host || !button) return
      if (menu) { closeMenu(); return }
      const labels = modeLabels(settings)
      menu = document.createElement('div')
      menu.className = 'pa-menu'
      menu.setAttribute('role', 'group')
      menu.setAttribute('aria-label', words(settings).choose)
      for (const mode of MODES) {
        const item = document.createElement('button')
        item.type = 'button'
        item.textContent = labels[mode] + (mode === settings.mode ? ' ✓' : '')
        item.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); void append(mode) })
        menu.append(item)
      }
      host.append(menu)
      button.setAttribute('aria-expanded', 'true')
      menu.querySelector('button')?.focus()
    }

    function removeHost() {
      closeMenu()
      host?.remove()
      host = null
      button = null
    }

    function reconcile() {
      frame = 0
      if (disposed) return
      if (!ready || !settings.enabled || !settings.showButton) { removeHost(); return }
      const editor = chatgpt.findEditor()
      const anchor = editor && chatgpt.findAnchor(editor, settings.position)
      const diagnostic = !editor ? 'editor not found' : !anchor ? 'toolbar not found' : 'composer ready'
      if (diagnostic !== lastDiagnostic) {
        console.debug('[Paste Append] ' + diagnostic)
        lastDiagnostic = diagnostic
      }
      if (!anchor) { removeHost(); return }
      if (host?.isConnected && (anchor.after ? anchor.element.nextElementSibling === host : anchor.element.previousElementSibling === host)) return
      removeHost()
      host = document.createElement('span')
      host.className = 'pa-host'
      host.setAttribute('data-paste-append', 'true')
      button = document.createElement('button')
      button.type = 'button'
      button.className = 'pa-button'
      button.title = words(settings).append + ' · Shift / right-click: ' + words(settings).choose
      button.setAttribute('aria-label', words(settings).append)
      button.setAttribute('aria-expanded', 'false')
      button.innerHTML = svg
      button.addEventListener('mousedown', event => event.preventDefault())
      button.addEventListener('click', event => {
        event.preventDefault()
        event.stopPropagation()
        if (event.shiftKey) openMenu()
        else void append()
      })
      button.addEventListener('contextmenu', event => { event.preventDefault(); event.stopPropagation(); openMenu() })
      host.append(button)
      anchor.element.insertAdjacentElement(anchor.after ? 'afterend' : 'beforebegin', host)
    }
    function schedule() { if (!disposed && !frame) frame = requestAnimationFrame(reconcile) }
    function outside(event: PointerEvent) { if (menu && !host?.contains(event.target as Node)) closeMenu() }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && menu) { event.stopPropagation(); closeMenu(); button?.focus() }
    }
    const observer = new MutationObserver(schedule)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['id', 'data-testid', 'contenteditable', 'aria-hidden', 'aria-label', 'data-composer-markdown', 'data-composer-body', 'data-composer-footer-responsive', 'data-composer-leading-controls', 'data-composer-trailing-controls', 'data-dictation-button', 'data-composer-navigation-target'] })
    window.addEventListener('resize', schedule)
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape, true)
    const onSettings: Parameters<typeof browser.storage.onChanged.addListener>[0] = (changes, area) => {
      if (area === 'local' && KEY in changes) {
        settings = normalizeSettings(changes[KEY].newValue)
        ready = true
        removeHost()
        schedule()
      }
    }
    const onMessage: Parameters<typeof browser.runtime.onMessage.addListener>[0] = (message) => {
      if (!message || typeof message !== 'object' || !('type' in message)) return
      if (message.type === 'paste-append:command') void append('mode' in message && message.mode === 'code' ? 'code' : settings.mode)
    }
    browser.storage.onChanged.addListener(onSettings)
    browser.runtime.onMessage.addListener(onMessage)
    void loadSettings().then(value => { if (!ready) settings = value; ready = true; schedule() }).catch(() => { ready = true; schedule() })
    ctx.onInvalidated(() => {
      disposed = true
      observer.disconnect()
      cancelAnimationFrame(frame)
      clearTimeout(statusTimer)
      clearTimeout(feedbackTimer)
      window.removeEventListener('resize', schedule)
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape, true)
      browser.storage.onChanged.removeListener(onSettings)
      browser.runtime.onMessage.removeListener(onMessage)
      removeHost()
      status?.remove()
    })
  },
})
