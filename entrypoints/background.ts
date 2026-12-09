import { browser } from 'wxt/browser'

export default defineBackground(() => {
  browser.commands.onCommand.addListener(async (command) => {
    if (command !== 'append-clipboard' && command !== 'append-code') return
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) return
    // The content script exists only on chatgpt.com. No tabs permission is needed.
    try {
      await browser.tabs.sendMessage(tab.id, { type: 'paste-append:command', mode: command === 'append-code' ? 'code' : undefined })
    } catch {
      // Unsupported page, or extension was just installed and the tab needs reload.
    }
  })
})
