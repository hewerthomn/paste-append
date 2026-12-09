import { defineConfig } from 'wxt'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  manifest: {
    name: 'Paste Append',
    description: 'Append clipboard text to your ChatGPT draft without sending it.',
    permissions: ['storage', 'clipboardRead'],
    icons: { 16: 'icons/16.png', 32: 'icons/32.png', 48: 'icons/48.png', 128: 'icons/128.png' },
    commands: {
      'append-clipboard': {
        suggested_key: { default: 'Ctrl+Shift+Y', mac: 'Command+Shift+Y' },
        description: 'Append clipboard to ChatGPT',
      },
      'append-code': {
        suggested_key: { default: 'Alt+Shift+Y', mac: 'MacCtrl+Shift+Y' },
        description: 'Append clipboard as a Markdown code block',
      },
    },
  },
  vite: () => ({ plugins: [tailwindcss()] }),
})
