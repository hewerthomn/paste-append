import { browser } from 'wxt/browser'

export default defineBackground(() => {
  // Commands API is available in the background, not in the content script.
  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || typeof message !== 'object' || !('type' in message) ||
        message.type !== 'paste-append:get-shortcut' || sender.id !== browser.runtime.id) return
    void Promise.all([browser.commands.getAll(), browser.runtime.getPlatformInfo()])
      .then(([commands, platform]) => sendResponse({
        shortcut: commands.find(command => command.name === 'append-clipboard')?.shortcut ?? '',
        mac: platform.os === 'mac',
      }))
      .catch(() => sendResponse({ shortcut: '', mac: false }))
    return true
  })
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
