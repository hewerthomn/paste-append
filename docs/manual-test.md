# Manual acceptance checklist

Use a test conversation and non-sensitive clipboard text.

- [ ] Button is visible in a new conversation and existing conversation; no duplicates.
- [ ] The button appears before the microphone (or fallback send button) and does not overlap native controls.
- [ ] Append into empty editor, populated editor and with caret in the middle or selected text.
- [ ] Append repeatedly with blank line, custom separator, Markdown divider, quote and code mode.
- [ ] Test blank clipboard, Unicode, CRLF, tabs, long logs and code containing triple backticks.
- [ ] Verify exact multiline text survives when ChatGPT processes the draft; test copy-out and a disposable submitted message.
- [ ] Verify Cmd/Ctrl+Z removes the insertion without removing preceding draft.
- [ ] Verify existing file attachments and formatted draft remain intact.
- [ ] Confirm append never sends or stops generation; test while response is streaming when composer is editable.
- [ ] Switch conversations during a clipboard request; no stale write.
- [ ] Verify keyboard shortcuts and custom assignment in Chrome.
- [ ] Change settings without page reload; disable and enable extension.
- [ ] Check both themes, Portuguese and English, small viewport, tab navigation, Escape and right-click.
- [ ] Verify no duplicate button when composer re-renders or the extension is reloaded.
- [ ] Inspect extension permissions and network activity; no extension telemetry.

If insertion or undo fails, do not use the extension for important drafts until fixed. Report Chrome version, UI layout, reproduction steps and sanitized DOM selectors, not real clipboard data.
