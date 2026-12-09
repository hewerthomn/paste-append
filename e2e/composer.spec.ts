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

test('supports responsive composer without prompt-textarea ID', async () => {
  const extension = resolve('.output/chrome-mv3')
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true,
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
  })
  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://chatgpt.com' })
    await context.route('https://chatgpt.com/**', route => route.fulfill({
      contentType: 'text/html',
      body: "<div class=\"grid\"><fieldset><div data-composer-layout=\"single-line\"><div data-composer-body><div data-composer-attachments></div><div data-composer-footer-responsive data-composer-rows=\"responsive\"><div data-composer-leading-controls=\"true\"><div><button type=\"button\" data-composer-navigation-target=\"add-context\" aria-label=\"Adicionar arquivos e mais\">+</button></div></div><div data-composer-input><div data-rich-text-layout=\"single-line\"><div class=\"ProseMirror\" contenteditable=\"true\" role=\"textbox\" aria-multiline=\"true\" aria-label=\"Pergunte ao ChatGPT\" data-composer-markdown><p>Existing draft</p></div></div></div><div data-composer-expansion-control></div><div data-composer-trailing-controls=\"true\"><div><div data-composer-model-picker><button type=\"button\" aria-label=\"Selecionar modelo do ChatGPT\">Alta</button></div><div><div><button type=\"button\" data-dictation-button=\"idle\" aria-label=\"Ditar\">Mic</button></div><div><button type=\"button\" aria-label=\"Parar\">Stop</button></div></div></div></div></div></div></div></fieldset></div>" + '<script>window.sent=0;document.querySelector(\'button[aria-label="Parar"]\').addEventListener("click",()=>window.sent++)</script>',
    }))
    const page = context.pages()[0] ?? await context.newPage()
    await page.goto('https://chatgpt.com/')
    await page.bringToFront()
    const editor = page.locator('[data-composer-markdown]')
    const host = page.locator('[data-paste-append]')
    const append = host.locator('button.pa-button')
    await expect(append).toBeVisible()
    await expect(page.locator('[data-paste-append] + button[data-dictation-button]')).toHaveCount(1)
    await editor.click()
    await page.keyboard.press('Home')
    await page.evaluate(() => navigator.clipboard.writeText('new clipboard'))
    await append.click()
    await expect(editor).toHaveText(/Existing draft[\s\n]+new clipboard/)
    expect(await page.evaluate(() => (window as unknown as { sent: number }).sent)).toBe(0)
    await page.evaluate(() => {
      const controls = document.querySelector('[data-composer-trailing-controls]')!
      const replacement = controls.cloneNode(true) as HTMLElement
      replacement.querySelector('[data-paste-append]')?.remove()
      controls.replaceWith(replacement)
    })
    await expect(host).toHaveCount(1)
    await expect(page.locator('[data-paste-append] + button[data-dictation-button]')).toHaveCount(1)
    await page.evaluate(() => navigator.clipboard.writeText('second'))
    await append.click()
    await expect(editor).toHaveText(/new clipboard[\s\n]+second/)
  } finally {
    await context.close()
  }
})

test('large clipboard asks before editing and supports cancelling or batching', async () => {
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true,
    args: ['--disable-extensions-except=' + resolve('.output/chrome-mv3'), '--load-extension=' + resolve('.output/chrome-mv3')],
  })
  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://chatgpt.com' })
    await context.route('https://chatgpt.com/**', route => route.fulfill({
      contentType: 'text/html',
      body: '<html lang="en"><main><form data-chatgpt-composer><textarea id="prompt-textarea">Existing draft</textarea><button type="button" data-testid="composer-speech-button">Mic</button><button type="submit" data-testid="send-button">Send</button></form></main></html>',
    }))
    const page = context.pages()[0] ?? await context.newPage()
    await page.goto('https://chatgpt.com/')
    await page.bringToFront()
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker')
    await worker.evaluate(() => (globalThis as any).chrome.storage.local.set({ pasteAppendSettings: { largeAction: 'ask', language: 'en' } }))
    await page.reload()
    await page.evaluate(() => navigator.clipboard.writeText('x'.repeat(6001)))
    const editor = page.locator('#prompt-textarea')
    const append = page.locator('[data-paste-append] button.pa-button')
    await append.click()
    const panel = page.locator('.pa-operation')
    await expect(panel).toBeVisible()
    const panelBox = await panel.boundingBox()
    const buttonBox = await append.boundingBox()
    expect(panelBox).not.toBeNull()
    expect(buttonBox).not.toBeNull()
    expect(Math.abs(panelBox!.y - (buttonBox!.y + buttonBox!.height)) < 20 || Math.abs(panelBox!.y + panelBox!.height - buttonBox!.y) < 20).toBe(true)
    await expect(editor).toHaveValue('Existing draft')
    await panel.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(panel).toHaveCount(0)
    await expect(editor).toHaveValue('Existing draft')
    await append.click()
    await panel.getByRole('button', { name: 'Insert in batches' }).click()
    await expect(panel).toHaveCount(0)
    await expect(editor).toHaveValue('Existing draft\n\n' + 'x'.repeat(6001))
  } finally { await context.close() }
})

test('large clipboard defaults to ChatGPT paste without a menu', async () => {
  const extension = resolve('.output/chrome-mv3')
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true,
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
  })
  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://chatgpt.com' })
    await context.route('https://chatgpt.com/**', route => route.fulfill({
      contentType: 'text/html',
      body: '<main><form data-chatgpt-composer><textarea id="prompt-textarea">draft</textarea><button type="button" data-testid="composer-speech-button">Mic</button><button type="submit" data-testid="send-button">Send</button></form></main>',
    }))
    const page = context.pages()[0] ?? await context.newPage()
    await page.goto('https://chatgpt.com/')
    await page.bringToFront()
    const editor = page.locator('#prompt-textarea')
    await editor.evaluate(el => el.addEventListener('paste', e => {
      e.preventDefault()
      const input = el as HTMLTextAreaElement
      input.value += (e as ClipboardEvent).clipboardData?.getData('text/plain') ?? ''
    }))
    await page.evaluate(() => navigator.clipboard.writeText('x'.repeat(6001)))
    await page.locator('[data-paste-append] button.pa-button').click()
    await expect(editor).toHaveValue('draft\n\n' + 'x'.repeat(6001))
    await expect(page.locator('.pa-operation')).toHaveCount(0)
  } finally { await context.close() }
})
