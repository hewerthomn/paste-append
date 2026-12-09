import { test, expect, chromium } from '@playwright/test'
import { resolve } from 'node:path'

test('appends at end, does not send, survives composer replacement', async () => {
  const extension = resolve('.output/chrome-mv3')
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true,
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
  })
  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://chatgpt.com' })
    await context.route('https://chatgpt.com/**', route => route.fulfill({
      contentType: 'text/html',
      body: '<main><form data-chatgpt-composer><div id="prompt-textarea" contenteditable="true">Existing draft</div><div><button type="button" data-testid="composer-plus-btn">+</button><button type="button" data-testid="composer-speech-button">Mic</button><button type="submit" data-testid="send-button">Send</button></div></form></main><script>window.sent=0;document.querySelector("form").addEventListener("submit",e=>{e.preventDefault();window.sent++})</script>',
    }))
    const page = context.pages()[0] ?? await context.newPage()
    await page.goto('https://chatgpt.com/')
    await page.bringToFront()
    await page.evaluate(async () => navigator.clipboard.writeText('new clipboard'))
    const editor = page.locator('#prompt-textarea')
    await editor.click()
    await page.keyboard.press('Home')
    const append = page.locator('[data-paste-append] button.pa-button')
    await expect(append).toBeVisible()
    await append.click()
    await expect(editor).toHaveText(/Existing draft[\s\n]+new clipboard/)
    expect(await page.evaluate(() => (window as unknown as { sent: number }).sent)).toBe(0)
    await page.evaluate(() => {
      const form = document.querySelector('form')!
      form.replaceWith(form.cloneNode(true))
      document.querySelector('[data-paste-append]')?.remove()
    })
    await expect(append).toHaveCount(1)
    await page.evaluate(async () => navigator.clipboard.writeText('second'))
    await append.click()
    await expect(editor).toHaveText(/new clipboard[\s\n]+second/)
  } finally {
    await context.close()
  }
})
