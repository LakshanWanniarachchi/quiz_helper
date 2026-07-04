---
name: quiz-helper-dev
description: Use when adding or modifying an AI provider, changing quiz detection, or testing the Quiz Helper Chrome extension in c:\Users\laksh\Downloads\quiz-helper\quiz-helper. Covers the provider-routing pattern and the load-unpacked test loop.
---

# Quiz Helper — developer guide

Quiz Helper is a Chrome/Edge **Manifest V3** extension, plain vanilla JS, **no build
step and no dependencies**. Edit the source files directly and reload in the browser.

## Architecture map

The seam between the page UI and the AI is the `ANSWER_QUESTION` runtime message.

| File | Owns |
| --- | --- |
| `background.js` | Service worker. Prompts, provider `DEFAULTS`, the `ANSWER_QUESTION` listener, `answer()` router, and the `askAnthropic` / `askGemini` / `askOllama` functions. |
| `content.js` | Injected on every page. Selection **Answer** button, **Scan page** detection (`detectQuestion`), results panel (`showPanel`), and dot mode (`renderDot`/`matchCorrect`/`placeDot`). **Provider-agnostic.** |
| `options.html` / `options.js` | Settings UI. Reads/writes `chrome.storage.sync`. |
| `popup.html` / `popup.js` | Toolbar popup: Scan page + Settings link. |

Each `askX(s, question, prompt)` returns `{ ok: true, answer }` or `{ ok: false, error }`.
`answer()` picks the prompt (`SYSTEM_PROMPT` vs `COMPACT_PROMPT` by the `compact` flag)
and dispatches on `s.provider`.

## Add-a-provider checklist

Four touchpoints (Gemini is the reference implementation):

1. **`manifest.json`** — add the API host to `host_permissions`.
2. **`background.js`** — add the provider's keys to `DEFAULTS`; write
   `askX(s, question, prompt)` returning `{ ok, answer }` / `{ ok, error }`; add a
   branch in `answer()`.
3. **`options.html`** — add a `<input type="radio" name="provider" value="x">` and a
   `#x-box` fieldset with its inputs.
4. **`options.js`** — add keys to `DEFAULTS`, toggle `#x-box` in `toggleBoxes()`,
   populate inputs in the load block, persist them in the save handler.

> ⚠️ **Easy to miss:** the `DEFAULTS` object exists in **both** `background.js` and
> `options.js` and they must stay in sync — same keys, same default values.

## Testing (no build)

1. `chrome://extensions` → Developer mode → **Load unpacked** (first time) or **Reload**.
2. **Reload the extension** after any `manifest.json` or `background.js` change.
3. **Reload the target web page** after any `content.js` / `content.css` change
   (content scripts are injected at page load).
4. Check the **service worker** console (via the extension card → "service worker"
   link) for `background.js` errors, and the page's DevTools console for `content.js`.
5. Quick syntax check before reloading: `node --check background.js options.js popup.js`
   and `node -e "JSON.parse(require('fs').readFileSync('manifest.json','utf8'))"`.

## Gotchas

- A new API host **must** be in `host_permissions` or the `fetch` is blocked by CORS.
- API keys live in `chrome.storage.sync` — never hard-code them.
- `content.js` and `popup.*` are provider-agnostic; **do not** edit them for a
  provider-only change.
- Cloud APIs called from a content-script/service-worker context may need special
  headers (e.g. Anthropic requires `anthropic-dangerous-direct-browser-access: true`).
