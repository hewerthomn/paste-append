import { test, expect, chromium } from '@playwright/test'
import { resolve } from 'node:path'

test('shows actual shortcut on hover and removes tooltip on interaction', async () => {
  const extension = resolve('.output/chrome-mv3')
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true,
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
  })
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker')
    const commands = await worker.evaluate(async () => {
      const api = (globalThis as any).chrome
      await api.storage.local.set({ pasteAppendSettings: { language: 'pt' } })
      return await api.commands.getAll() as { name: string; shortcut: string }[]
    })
    const shortcut = commands.find(c => c.name === 'append-clipboard')?.shortcut
    await context.route('https://chatgpt.com/**', route => route.fulfill({
      contentType: 'text/html',
      body: '<main style="margin-top:100px"><form data-chatgpt-composer><textarea id="prompt-textarea">Draft</textarea><button type="button" data-testid="composer-speech-button">Mic</button><button type="submit" data-testid="send-button">Send</button></form></main>',
    }))
    const page = context.pages()[0] ?? await context.newPage()
    await page.goto('https://chatgpt.com/')
    const append = page.locator('[data-paste-append] button.pa-button')
    const tip = page.getByRole('tooltip')
    await append.hover()
    await expect(tip).toContainText('Colar ao final')
    if (shortcut) await expect(tip.locator('kbd')).toHaveAttribute('aria-label', shortcut)
    else await expect(tip.locator('kbd')).toHaveCount(0)
    await expect(append).not.toHaveAttribute('title', /.+/)
    await page.keyboard.press('Escape')
    await expect(tip).toHaveCount(0)
    await page.locator('#prompt-textarea').hover()
    await append.hover()
    await expect(tip).toBeVisible()
    await append.click({ button: 'right' })
    await expect(tip).toHaveCount(0)
    await expect(page.locator('.pa-menu')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.pa-menu')).toHaveCount(0)
    // Escape returns keyboard focus to the button; move focus away before testing mouse leave.
    await page.locator('#prompt-textarea').focus()
    await page.locator('#prompt-textarea').hover()
    await append.hover()
    await expect(tip).toBeVisible()
    await page.locator('#prompt-textarea').hover()
    await expect(tip).toHaveCount(0)
  } finally { await context.close() }
})
