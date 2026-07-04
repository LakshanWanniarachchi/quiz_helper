# Using Quiz Helper

> ⚠️ For studying and practice only — not for graded or proctored assessments.

## 1. First-time setup

1. Right-click the toolbar icon → **Options** (or open the popup → **Settings…**).
2. Choose a **Provider**:
   - **Anthropic API** — paste your key from the
     [Anthropic Console](https://console.anthropic.com/).
   - **Google Gemini** — paste your key from
     [Google AI Studio](https://aistudio.google.com/apikey). The model defaults to
     `gemini-2.5-flash`; you can type any Gemini model name.
   - **Ollama** — for a local model. Set the server URL and model, and follow the
     `OLLAMA_ORIGINS` one-time setup shown on the page so Ollama accepts requests from
     the extension.
3. Click **Save**.

Your key is stored in the browser's extension storage and is sent only to that
provider's host.

## 2. Two ways to ask

- **Select the question text.** A small **Answer** button appears near your selection.
  Click it. If you also select the answer options (A/B/C lines or radio/checkbox
  choices), dot mode can mark the correct one.
- **Scan page.** Open the popup and click **Scan page for a question**. It auto-detects
  a question and its radio/checkbox options.

## 3. Display modes

- **Panel** (default): a card in the bottom-right shows the full answer — the correct
  option first, then a short explanation.
- **Dot mode** (enable *Dot mode* in Options): shows only a small dot on the correct
  option. Click the dot to open the panel with the explanation. If the extension can't
  locate the option on the page, it falls back to the panel automatically.

## 4. Troubleshooting

| Message / symptom | Fix |
| --- | --- |
| "No API key set" / "No Gemini API key set" | Add the key in Options for the selected provider, then Save. |
| `Anthropic API error 4xx` / `Gemini API error 4xx` | Usually a bad or unauthorized key, or an invalid model name. Re-check the key and model in Options. |
| Ollama request rejected (403) | Set `OLLAMA_ORIGINS` (see the Options page) and restart Ollama. |
| `Model "…" not found` (Ollama) | Run `ollama pull <model>`. |
| "Can't run on this page" | Browser pages (`chrome://`, extension pages, the Web Store) block content scripts. Try a normal website. |
| Nothing happens on selection | Selection must be at least a few words long; make sure you selected actual text. |
