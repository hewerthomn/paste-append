import { browser } from 'wxt/browser'
import { formatShortcut } from '../core/shortcuts'

export function attachTooltip(button: HTMLButtonElement, label: string, allowed: () => boolean) {
  let el: HTMLDivElement | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let generation = 0
  let hovered = false
  let focused = false
  let dismissed = false
  let disposed = false

  function position() {
    if (!el) return
    if (!button.isConnected || !allowed()) { hide(); return }
    const rect = button.getBoundingClientRect()
    const margin = 8, gap = 8
    const width = el.offsetWidth, height = el.offsetHeight
    const center = rect.left + rect.width / 2
    const left = Math.max(margin, Math.min(center - width / 2, window.innerWidth - width - margin))
    const above = rect.top - height - gap
    const top = above >= margin ? above : rect.bottom + gap
    el.style.left = left + 'px'
    el.style.top = Math.max(margin, Math.min(top, window.innerHeight - height - margin)) + 'px'
  }

  function hide() {
    generation++
    clearTimeout(timer)
    timer = undefined
    el?.remove()
    el = null
    button.removeAttribute('aria-describedby')
  }

  function dismiss() {
    dismissed = true
    hide()
  }

  function show() {
    timer = undefined
    if (disposed || dismissed || (!hovered && !focused) || !button.isConnected || !allowed()) return
    const request = ++generation
    const tip = document.createElement('div')
    tip.className = 'pa-tooltip'
    tip.id = 'pa-append-tooltip'
    tip.setAttribute('role', 'tooltip')
    const text = document.createElement('span')
    text.textContent = label
    tip.append(text)
    document.body.append(tip)
    el = tip
    button.setAttribute('aria-describedby', tip.id)
    position()
    // Fetch on each appearance so changes in chrome://extensions/shortcuts
    // appear immediately on the next hover/focus without reloading the page.
    void browser.runtime.sendMessage({ type: 'paste-append:get-shortcut' }).then((response: unknown) => {
      if (disposed || request !== generation || el !== tip || !allowed()) return
      if (!response || typeof response !== 'object' || !('shortcut' in response) || typeof response.shortcut !== 'string') return
      const key = formatShortcut(response.shortcut, 'mac' in response && response.mac === true)
      if (!key) return
      const badge = document.createElement('kbd')
      badge.className = 'pa-tooltip-key'
      badge.textContent = key
      badge.setAttribute('aria-label', response.shortcut)
      tip.append(badge)
      position()
    }).catch(() => { /* Keep the action label if the worker is unavailable. */ })
  }
  function schedule() {
    if (disposed || dismissed || el || timer || !allowed()) return
    timer = setTimeout(show, 350)
  }
  function enter(event: PointerEvent) {
    if (event.pointerType === 'touch') return
    hovered = true
    dismissed = false
    schedule()
  }
  function leave() {
    hovered = false
    // Mouse clicks do not create persistent keyboard-focus tooltips.
    if (!focused) { dismissed = false; hide() }
  }
  function focus() {
    focused = button.matches(':focus-visible')
    if (focused) { dismissed = false; schedule() }
  }
  function blur() {
    focused = false
    if (!hovered) { dismissed = false; hide() }
  }
  function escape(event: KeyboardEvent) {
    if (event.key === 'Escape' && (el || timer)) dismiss()
  }
  button.addEventListener('pointerenter', enter)
  button.addEventListener('pointerleave', leave)
  button.addEventListener('focus', focus)
  button.addEventListener('blur', blur)
  button.addEventListener('pointerdown', dismiss)
  button.addEventListener('click', dismiss)
  button.addEventListener('contextmenu', dismiss)
  window.addEventListener('scroll', position, true)
  window.addEventListener('resize', position)
  window.addEventListener('blur', hide)
  document.addEventListener('keydown', escape, true)
  return {
    hide: dismiss,
    position,
    destroy() {
      disposed = true
      hide()
      button.removeEventListener('pointerenter', enter)
      button.removeEventListener('pointerleave', leave)
      button.removeEventListener('focus', focus)
      button.removeEventListener('blur', blur)
      button.removeEventListener('pointerdown', dismiss)
      button.removeEventListener('click', dismiss)
      button.removeEventListener('contextmenu', dismiss)
      window.removeEventListener('scroll', position, true)
      window.removeEventListener('resize', position)
      window.removeEventListener('blur', hide)
      document.removeEventListener('keydown', escape, true)
    },
  }
}
