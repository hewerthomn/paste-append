# Paste Append

Paste clipboard text at the end of the current ChatGPT message without moving the cursor manually or sending the message.

**Version 0.1.5 — local testing preview.** Chrome Manifest V3, WXT, TypeScript, Vue 3 and Tailwind CSS. No backend, accounts, telemetry or clipboard history.

## Test locally (Chrome)

Requires Node.js 22.12+ and npm.

    git clone https://github.com/hewerthomn/paste-append.git
    cd paste-append
    npm install
    npm run build

1. Open chrome://extensions in Chrome.
2. Enable Developer mode.
3. Click Load unpacked and select the project's .output/chrome-mv3 directory (not the repository root).
4. Reload existing chatgpt.com tabs.
5. Write a draft, move the cursor to the middle, copy some text, and click the clipboard-plus button near the microphone.
6. Check that the draft is intact and clipboard text is appended after a blank line. Nothing should be sent.

Click the extension toolbar icon to edit settings; click Save settings. Shift-click or right-click the composer button to choose a one-off format.

## Shortcuts

| Action | macOS | Windows/Linux |
|---|---|---|
| Append | Cmd+Shift+Y | Ctrl+Shift+Y |
| Append code block | Ctrl+Shift+Y | Alt+Shift+Y |
| Undo (native editor) | Cmd+Z | Ctrl+Z |

Configure shortcuts at chrome://extensions/shortcuts if Chrome leaves a command unassigned or it conflicts. Undo depends on the host editor's history; verify it in ChatGPT. The extension never triggers a submit or Enter event.

## Development

    npm run dev
    npm run typecheck
    npm test
    npm run build
    npx playwright install chromium
    npm run test:e2e
    npm run zip

WXT's dev command uses a separate browser profile by default. To test with an existing logged-in profile, use the production build and load unpacked. Rebuild, reload the extension and refresh ChatGPT after source edits.

The E2E test uses a simulated composer served via Playwright interception, not a live ChatGPT login. See docs/manual-test.md for the real-site checklist. CI runs on relevant PRs or manual dispatch, not on every push.

## Features

- Inline clipboard-plus button, independent of caret or selection.
- Native-style tooltip on hover or keyboard focus, displaying the actual active shortcut. Unassigned shortcuts are omitted; changes are picked up on the next hover.
- Default blank line; no separator, newline, Markdown divider, code fence, quote or custom separator.
- One-off format menu; safe Markdown fences even when copied text contains backticks.
- Preferences for button location, visibility, focus, scrolling and confirmation.
- English and Brazilian Portuguese interface; light/dark appearance.
- Explicit clipboard access; settings stored locally. No prompt data leaves the extension.
- Fail closed if the editor or conversation changes while reading the clipboard.

## Large clipboard

By default, formatted insertions over 5,000 UTF-16 code units use ChatGPT paste automatically. Existing explicit preferences are preserved. Choose Ask each time to open the compact menu anchored to the composer button. The settings popup has a stable 540 × 540 CSS-pixel size, with a scrollable settings area and persistent Save/Reset footer. Configure the limit (2,500 / 5,000 / 10,000 / 25,000 / unlimited) and default action in the popup.

- **Batches:** up to 1,000 code units per edit, yielding between edits. Cancel or Escape stops future batches; already inserted content remains. Undo may require multiple operations. Chunking can still be slow on a large draft and host formatting may differ.
- **ChatGPT paste:** dispatches a synthetic paste event with the formatted suffix, including the separator. It is not a trusted browser paste and may not trigger ChatGPT's actual paste handler or attachment behavior.
- **Attach TXT:** dispatches a synthetic paste event with a local text/plain File containing the original clipboard; no separator is inserted. The host may ignore or reject the event. Check attachments before retrying. The extension does not directly upload or send files; ChatGPT may upload a file if it handles the event.
- **Force:** performs one direct insertion, which can freeze the page. No automatic fallback after any paste request, to avoid duplicates.

Optional progress and performance metrics in DevTools (filter Paste Append) report only lengths, strategy, outcome and timings, never the clipboard itself. No telemetry. Text already present in the editor is not replaced.

## Troubleshooting

For the responsive composer, the extension uses data-composer-markdown, data-composer-body, data-composer-trailing-controls and data-dictation-button. Legacy selectors remain supported. If the button is missing, reload the extension and ChatGPT, then enable Verbose messages in DevTools Console and filter by Paste Append. The content script reports only discovery state, never clipboard or draft content.

## Architecture

core contains formatting, settings and translation logic. adapters contains site-specific editor discovery and insertion. entrypoints contains WXT content script, keyboard-command handler and Vue popup. Site-specific CSS is scoped to the extension's pa- classes.

The direct editor integration uses a collapsed selection and native insertText editing operations instead of overwriting innerHTML or simulating Enter. ChatGPT's private UI is subject to change; the button is mounted only when a known composer and toolbar are found. Native history and multiline formatting must be verified on the real site.

## Scope

ChatGPT on chatgpt.com only. Enter protection, clipboard image handling, other AI sites and Firefox are future work. Chrome Web Store publication is not included in this preview.

See [privacy policy](PRIVACY.md) and [license](LICENSE).
