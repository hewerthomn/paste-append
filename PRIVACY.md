# Privacy policy — Paste Append

Paste Append is a local browser extension for appending plain text from your system clipboard to a ChatGPT draft.

- Clipboard text is accessed only when you click the append button, choose a format or invoke an append shortcut.
- Clipboard and conversation text are not persisted, transmitted to any extension-operated service, sold or used for analytics. If you explicitly select the experimental TXT option, the extension supplies a local File to ChatGPT's paste handler; ChatGPT may upload it before you send the message. Optional local console diagnostics contain lengths and timings, not the text.
- The extension reads the current draft to determine where to insert the text and whether the draft changed during the operation.
- Only preferences are saved using browser.storage.local.
- Host access is limited to https://chatgpt.com/*, to locate and modify the message composer.
- The clipboardRead permission enables explicitly requested paste operations. Storage permission saves preferences.
- The extension never sends a message. Once you submit a draft yourself, ChatGPT's own privacy policy and settings govern that content.

Uninstalling the extension removes its local settings. For questions, use the repository's issue tracker: https://github.com/hewerthomn/paste-append/issues.
