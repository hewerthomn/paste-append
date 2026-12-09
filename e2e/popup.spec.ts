import { test, expect, chromium } from '@playwright/test'
import { resolve } from 'node:path'

test('settings has stable intrinsic dimensions and persistent footer', async () => {
  const extension = resolve('.output/chrome-mv3')
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true,
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
    viewport: { width: 240, height: 240 },
  })
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker')
    const id = new URL(worker.url()).host
    await worker.evaluate(() => (globalThis as any).chrome.storage.local.set({
      pasteAppendSettings: { language: 'pt', largeAction: 'native' },
    }))
    const page = await context.newPage()
    await page.goto('chrome-extension://' + id + '/popup.html')
    const main = page.locator('.pa-settings')
    await expect(main).toBeVisible()
    await expect(page.locator('button[type=submit]')).toBeEnabled()
    // Emulate Chrome's provisional small viewport. The document must not
    // shrink to it, otherwise the actual toolbar popup can stay collapsed.
    const initial = await main.boundingBox()
    expect(initial?.width).toBe(540)
    expect(initial?.height).toBe(540)
    await page.setViewportSize({ width: 540, height: 540 })
    const footer = page.locator('.pa-settings-footer')
    const bounds = await footer.boundingBox()
    expect(bounds).not.toBeNull()
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(540)
    const form = page.locator('#settings-form')
    const area = await form.boundingBox()
    expect(area!.height).toBeGreaterThan(300)
    await expect(page.getByText('Clipboard extenso', { exact: true })).toBeVisible()
    await page.locator('select').first().selectOption('custom')
    await expect(page.locator('input[type=text]')).toBeVisible()
    await page.locator('button[type=submit]').click()
    await expect(page.getByRole('status')).toHaveText('Configurações salvas')
    const saved = await worker.evaluate(async () => (await (globalThis as any).chrome.storage.local.get('pasteAppendSettings')).pasteAppendSettings)
    expect(saved.mode).toBe('custom')
    expect(saved.largeAction).toBe('native')
  } finally { await context.close() }
})
