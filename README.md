# Quiz Helper

Select a question on any web page and get an AI answer. Answers show in a small panel,
or — in **dot mode** — as a discreet marker on the correct option.

> ⚠️ **Study aid only.** Intended for studying and practice quizzes. Do not use it on
> graded, proctored, or otherwise prohibited assessments.

A Chrome/Edge **Manifest V3** extension. Plain vanilla JavaScript — no build step, no
dependencies.

## Install (unpacked)

1. Open `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this folder (`quiz-helper/`).
4. Open the extension's **Options** (right-click the toolbar icon → Options) to pick a
   provider and add your API key.

After changing `manifest.json`, return to `chrome://extensions` and click **Reload** on
the extension.

## Providers

Pick one in **Options**. The chosen provider handles every question.

| Provider          | Setting(s) needed              | Calls host                              |
| ----------------- | ------------------------------ | --------------------------------------- |
| **Anthropic** (default) | API key                  | `api.anthropic.com`                     |
| **Google Gemini** | API key + model (free-text)    | `generativelanguage.googleapis.com`     |
| **Ollama** (local)| Server URL + model             | `localhost:11434` (or your URL)         |

- Anthropic key: <https://console.anthropic.com/>
- Gemini key: <https://aistudio.google.com/apikey> (default model `gemini-2.5-flash`)
- Ollama needs `OLLAMA_ORIGINS` set to allow extension requests — see the note on the
  Options page.

See [USAGE.md](USAGE.md) for end-user instructions.

## Architecture

- **`background.js`** — service worker and the "routing brain." Holds the prompts and
  provider `DEFAULTS`, listens for the `ANSWER_QUESTION` message, and dispatches it to
  `askAnthropic` / `askGemini` / `askOllama` based on the `provider` setting. Each
  returns `{ ok: true, answer }` or `{ ok: false, error }`.
- **`content.js`** — injected on every page. Shows the floating **Answer** button on
  text selection, runs **Scan page** detection, and renders the results panel and dot.
  It is **provider-agnostic** — it only sends `ANSWER_QUESTION` and displays the reply.
- **`options.html` / `options.js`** — settings UI. Reads/writes `chrome.storage.sync`.
- **`popup.html` / `popup.js`** — toolbar popup: **Scan page** button + Settings link.

The seam between the page UI and the AI is the `ANSWER_QUESTION` message, so adding a
provider never touches `content.js` or `popup.*`.

## Adding a provider

Gemini is the worked example. Four touchpoints:

1. **`manifest.json`** — add the API host to `host_permissions`
   (e.g. `https://generativelanguage.googleapis.com/*`).
2. **`background.js`** — add the provider's keys to `DEFAULTS`, write an
   `askX(s, question, prompt)` function returning `{ ok, answer }` / `{ ok, error }`,
   and add a branch in `answer()`.
3. **`options.html`** — add a provider radio and a `#x-box` fieldset with its inputs.
4. **`options.js`** — add the keys to `DEFAULTS`, toggle the box in `toggleBoxes()`,
   populate the inputs in the load block, and persist them in the save handler.

> The two `DEFAULTS` objects — in `background.js` and `options.js` — must stay in sync.

There is a Claude Code skill (`.claude/skills/quiz-helper-dev/`) that captures this
recipe for AI-assisted edits.
