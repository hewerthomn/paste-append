import { browser } from 'wxt/browser'
import { chatgpt } from '../adapters/chatgpt'
import { attachTooltip } from '../ui/tooltip'
import { DEFAULTS, KEY, loadSettings, normalizeSettings } from '../core/settings'
import { MODES, appendSuffix, type Mode } from '../core/separators'
import { chooseStrategy, textChunks, type Insertion } from '../core/large-text'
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
    let operation: AbortController | null = null
    let panel: HTMLDivElement | null = null
    const yieldToPage = () => new Promise<void>(resolve => setTimeout(resolve, 25))
    let host: HTMLSpanElement | null = null
    let button: HTMLButtonElement | null = null
    let tooltip: ReturnType<typeof attachTooltip> | null = null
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

    // Keep the floating surface outside the composer's clipping containers,
    // but anchor it to the live button (including after layout changes).
    let panelFrame = 0
    function positionPanel() {
      panelFrame = 0
      const el = panel
      if (!el) return
      const anchor = button?.isConnected ? button : chatgpt.findEditor()
      const rect = anchor?.getBoundingClientRect()
      const margin = 12, gap = 9
      const width = el.offsetWidth, height = el.offsetHeight
      const center = rect ? rect.left + rect.width / 2 : window.innerWidth / 2
      const left = Math.max(margin, Math.min(center - width / 2, window.innerWidth - width - margin))
      const above = rect ? rect.top - height - gap : window.innerHeight - height - 110
      const below = !!rect && above < margin && window.innerHeight - rect.bottom > rect.top
      const top = Math.max(margin, Math.min(below && rect ? rect.bottom + gap : above, window.innerHeight - height - margin))
      el.style.left = left + 'px'
      el.style.top = top + 'px'
      el.style.setProperty('--pa-arrow-x', Math.max(12, Math.min(width - 12, center - left)) + 'px')
      el.dataset.side = below ? 'below' : 'above'
      el.dataset.anchored = rect ? 'true' : 'false'
    }
    function schedulePanel() {
      if (panel && !panelFrame) panelFrame = requestAnimationFrame(positionPanel)
    }
    function removePanel() {
      cancelAnimationFrame(panelFrame)
      panelFrame = 0
      panel?.remove()
      panel = null
    }
    function makePanel(title: string, description: string) {
      removePanel()
      const el = document.createElement('div')
      el.className = 'pa-operation'
      el.setAttribute('role', 'dialog')
      el.setAttribute('aria-label', title)
      const heading = document.createElement('strong')
      heading.textContent = title
      const detail = document.createElement('div')
      detail.className = 'pa-operation-detail'
      detail.textContent = description
      el.append(heading, detail)
      document.body.append(el)
      panel = el
      schedulePanel()
      return el
    }
    const actionIcons = {
      native: '<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h3v16H5V5h3m0 7h8m-8 4h6"/>',
      chunks: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
      file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M8 13h8m-8 4h8"/>',
      force: '<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z"/>',
      cancel: '<path d="m6 6 12 12M18 6 6 18"/>',
    } as const
    function actionButton(container: HTMLElement, label: string, action: () => void, icon: keyof typeof actionIcons) {
      const item = document.createElement('button')
      item.type = 'button'
      const image = document.createElement('span')
      image.className = 'pa-action-icon'
      image.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + actionIcons[icon] + '</svg>'
      const text = document.createElement('span')
      text.textContent = label
      item.dataset.action = icon
      item.append(image, text)
      item.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); action() })
      container.append(item)
      return item
    }
    function askStrategy(count: number, signal: AbortSignal, valid: () => boolean): Promise<Insertion | null> {
      return new Promise(resolve => {
        const t = words(settings)
        const el = makePanel(t.largeTitle, count.toLocaleString() + ' ' + t.characters)
        let interval: ReturnType<typeof setInterval> | undefined
        const finish = (value: Insertion | null) => {
          clearInterval(interval)
          signal.removeEventListener('abort', cancel)
          removePanel()
          resolve(value)
        }
        const cancel = () => finish(null)
        for (const action of ['native', 'file', 'chunks', 'force'] as const) {
          actionButton(el, t[action], () => finish(action), action)
        }
        actionButton(el, t.cancel, cancel, 'cancel')
        signal.addEventListener('abort', cancel, { once: true })
        interval = setInterval(() => { if (!valid()) finish(null) }, 150)
        el.querySelector('button')?.focus({ preventScroll: true })
        if (signal.aborted) cancel()
      })
    }

    async function append(mode = settings.mode) {
      if (disposed || !ready || !settings.enabled || busy) return
      tooltip?.hide()
      closeMenu()
      const editor = chatgpt.findEditor()
      if (!editor) { notify(words(settings).missing); return }
      const route = location.href
      let expected = chatgpt.read(editor)
      const snapshot = { ...settings }
      const t = words(snapshot)
      const controller = new AbortController()
      operation = controller
      const signal = controller.signal
      const focus = document.activeElement
      const start = performance.now()
      let readMs = 0, formatMs = 0, insertionMs = 0, count = 0, inserted = 0
      let strategy: Insertion | 'ask' = 'ask'
      let result = 'cancelled'
      const valid = () => !disposed && settings.enabled && !signal.aborted && route === location.href &&
        editor.isConnected && chatgpt.findEditor() === editor && chatgpt.read(editor) === expected
      busy = true
      button?.setAttribute('aria-busy', 'true')
      try {
        const readStart = performance.now()
        const clip = await navigator.clipboard.readText()
        readMs = performance.now() - readStart
        count = clip.length
        if (!valid()) { result = 'stale'; notify(t.stale); return }
        if (!clip.length) { result = 'empty'; notify(t.empty); return }
        const formatStart = performance.now()
        const suffix = appendSuffix(expected, clip, mode, snapshot.custom)
        formatMs = performance.now() - formatStart
        const choice = chooseStrategy(suffix.length, snapshot.largeLimit, snapshot.largeAction)
        strategy = choice
        if (choice === 'ask') {
          const selected = await askStrategy(count, signal, valid)
          if (!selected) { notify(signal.aborted || valid() ? t.cancelled : t.stale); return }
          strategy = selected
        }
        if (!valid()) { result = 'stale'; notify(t.stale); return }
        if (strategy === 'force' && choice === 'ask' && !window.confirm(t.forceWarning + '\n' + t.confirmForce)) { notify(t.cancelled); return }
        if (!valid()) { result = 'stale'; notify(t.stale); return }
        if (strategy === 'native' || strategy === 'file') {
          const data = new DataTransfer()
          if (strategy === 'file') data.items.add(new File([clip], 'paste-append.txt', { type: 'text/plain' }))
          else data.setData('text/plain', suffix)
          const at = performance.now()
          const accepted = chatgpt.paste(editor, data, snapshot)
          insertionMs += performance.now() - at
          result = accepted
          // Even a handled event is not confirmation of attachment/upload.
          notify(accepted === 'requested' ? (strategy === 'file' ? t.fileRequested : t.pasteRequested) : t.pasteUnsupported)
          return
        }
        if (strategy === 'chunks') {
          const el = makePanel(t.working, '')
          const progress = document.createElement('progress')
          progress.max = suffix.length
          progress.value = 0
          if (snapshot.showProgress) el.append(progress)
          actionButton(el, t.cancel, () => controller.abort(), 'cancel')
          const detail = el.querySelector<HTMLElement>('.pa-operation-detail')!
          // Give the browser a chance to render and process cancel between transactions.
          await yieldToPage()
          for (const chunk of textChunks(suffix)) {
            if (!valid()) { result = 'interrupted'; notify(inserted ? t.partial : signal.aborted ? t.cancelled : t.stale); return }
            const at = performance.now()
            const changed = chatgpt.append(editor, chunk, { ...snapshot, keepFocus: true, scrollEnd: false })
            insertionMs += performance.now() - at
            if (!changed) { result = 'failed'; notify(t.partial); return }
            inserted += chunk.length
            expected = chatgpt.read(editor)
            progress.value = inserted
            if (snapshot.showProgress) detail.textContent = inserted.toLocaleString() + ' / ' + suffix.length.toLocaleString()
            await yieldToPage()
          }
          if (!valid()) { result = 'interrupted'; notify(t.partial); return }
          if (snapshot.scrollEnd) editor.scrollTop = editor.scrollHeight
          if (!snapshot.keepFocus && focus instanceof HTMLElement && focus.isConnected) focus.focus({ preventScroll: true })
        } else {
          const at = performance.now()
          const changed = chatgpt.append(editor, suffix, snapshot)
          insertionMs = performance.now() - at
          if (!changed) { result = 'failed'; notify(t.failed); return }
          inserted = suffix.length
        }
        result = 'success'
        notify(t.success, true)
      } catch {
        result = 'error'
        notify(inserted ? t.partial : t.failed)
      } finally {
        removePanel()
        if (snapshot.diagnostics) console.info('[Paste Append] Performance', {
          characters: count, insertedCharacters: inserted, strategy, result,
          clipboardMs: Math.round(readMs), formattingMs: Math.round(formatMs),
          insertionMs: Math.round(insertionMs), totalMs: Math.round(performance.now() - start),
        })
        operation = null
        busy = false
        button?.removeAttribute('aria-busy')
      }
    }

    function openMenu() {
      if (!host || !button || busy) return
      tooltip?.hide()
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
      tooltip?.destroy()
      tooltip = null
      closeMenu()
      host?.remove()
      host = null
      button = null
    }

    function reconcile() {
      frame = 0
      if (disposed) return
      schedulePanel()
      tooltip?.position()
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
      tooltip = attachTooltip(button, words(settings).append, () => !disposed && !busy && !menu && !panel && settings.enabled)
      host.append(button)
      anchor.element.insertAdjacentElement(anchor.after ? 'afterend' : 'beforebegin', host)
      if (busy) button.setAttribute('aria-busy', 'true')
      schedulePanel()
    }
    function schedule() { if (!disposed && !frame) frame = requestAnimationFrame(reconcile) }
    function outside(event: PointerEvent) { if (menu && !host?.contains(event.target as Node)) closeMenu() }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && operation) { event.preventDefault(); event.stopPropagation(); operation.abort(); return }
      if (event.key === 'Escape' && menu) { event.stopPropagation(); closeMenu(); button?.focus() }
    }
    const observer = new MutationObserver(schedule)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['id', 'data-testid', 'contenteditable', 'aria-hidden', 'aria-label', 'data-composer-markdown', 'data-composer-body', 'data-composer-footer-responsive', 'data-composer-leading-controls', 'data-composer-trailing-controls', 'data-dictation-button', 'data-composer-navigation-target'] })
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedulePanel, true)
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape, true)
    const onSettings: Parameters<typeof browser.storage.onChanged.addListener>[0] = (changes, area) => {
      if (area === 'local' && KEY in changes) {
        operation?.abort()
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
      operation?.abort()
      removePanel()
      observer.disconnect()
      cancelAnimationFrame(frame)
      clearTimeout(statusTimer)
      clearTimeout(feedbackTimer)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedulePanel, true)
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape, true)
      browser.storage.onChanged.removeListener(onSettings)
      browser.runtime.onMessage.removeListener(onMessage)
      removeHost()
      status?.remove()
    })
  },
})
