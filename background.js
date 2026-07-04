// background.js — service worker
// Routes the question to the configured provider: Anthropic API or a local Ollama server.

const SYSTEM_PROMPT =
  "You are a study assistant. The user gives you a question copied from a web page. " +
  "If it is multiple-choice, state the correct option letter/text first on its own line, " +
  "then give a 1-3 sentence explanation. If it is open-ended, answer concisely. " +
  "If the text is not actually a question, say so briefly.";

const COMPACT_PROMPT =
  "You are a study assistant. The user gives a multiple-choice question with its options. " +
  "Reply with ONLY the exact text of the correct option — no letter, no explanation, " +
  "no punctuation, nothing else. If it isn't a multiple-choice question, give the shortest possible answer.";

const DEFAULTS = {
  provider: "anthropic",            // "anthropic" | "gemini" | "ollama"
  apiKey: "",
  geminiApiKey: "",
  geminiModel: "gemini-2.5-flash",
  ollamaUrl: "http://localhost:11434",
  ollamaModel: "llama3.2"
};

async function getSettings() {
  return { ...DEFAULTS, ...(await chrome.storage.sync.get(Object.keys(DEFAULTS))) };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "ANSWER_QUESTION") {
    answer(msg.question, msg.compact).then(sendResponse);
    return true;
  }
  if (msg.type === "LIST_OLLAMA_MODELS") {
    listOllamaModels(msg.url).then(sendResponse);
    return true;
  }
});

async function answer(question, compact) {
  try {
    const s = await getSettings();
    const prompt = compact ? COMPACT_PROMPT : SYSTEM_PROMPT;
    if (s.provider === "gemini") return await askGemini(s, question, prompt);
    if (s.provider === "ollama") return await askOllama(s, question, prompt);
    return await askAnthropic(s, question, prompt);
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

// ---------- Anthropic ----------
async function askAnthropic(s, question, prompt) {
  if (!s.apiKey) {
    return { ok: false, error: "No API key set. Right-click the extension icon → Options." };
  }
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": s.apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 600,
      system: prompt,
      messages: [{ role: "user", content: question }]
    })
  });
  if (!res.ok) {
    return { ok: false, error: `Anthropic API error ${res.status}: ${(await res.text()).slice(0, 300)}` };
  }
  const data = await res.json();
  const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n").trim();
  return { ok: true, answer: text || "(empty response)" };
}

// ---------- Google Gemini ----------
async function askGemini(s, question, prompt) {
  if (!s.geminiApiKey) {
    return { ok: false, error: "No Gemini API key set. Right-click the extension icon → Options." };
  }
  const model = (s.geminiModel || "gemini-2.5-flash").trim();
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": s.geminiApiKey },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: prompt }] },
        contents: [{ role: "user", parts: [{ text: question }] }],
        generationConfig: { maxOutputTokens: 600 }
      })
    }
  );
  if (!res.ok) {
    return { ok: false, error: `Gemini API error ${res.status}: ${(await res.text()).slice(0, 300)}` };
  }
  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts || [])
    .filter(p => p.text).map(p => p.text).join("\n").trim();
  return { ok: true, answer: text || "(empty response)" };
}

// ---------- Ollama ----------
async function askOllama(s, question, prompt) {
  const base = normalizeUrl(s.ollamaUrl);
  let res;
  try {
    res = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: s.ollamaModel,
        stream: false,
        messages: [
          { role: "system", content: prompt },
          { role: "user", content: question }
        ]
      })
    });
  } catch (err) {
    return {
      ok: false,
      error:
        `Can't reach Ollama at ${base}. Is it running? ` +
        `Also make sure it allows extension origins — see Options page for the OLLAMA_ORIGINS setup.`
    };
  }
  if (res.status === 403) {
    return {
      ok: false,
      error:
        "Ollama rejected the request (403). You need to allow extension origins: " +
        "set OLLAMA_ORIGINS (see instructions on the Options page) and restart Ollama."
    };
  }
  if (res.status === 404) {
    return {
      ok: false,
      error: `Model "${s.ollamaModel}" not found. Run: ollama pull ${s.ollamaModel}`
    };
  }
  if (!res.ok) {
    return { ok: false, error: `Ollama error ${res.status}: ${(await res.text()).slice(0, 300)}` };
  }
  const data = await res.json();
  const text = (data.message && data.message.content ? data.message.content : "").trim();
  return { ok: true, answer: text || "(empty response)" };
}

async function listOllamaModels(url) {
  try {
    const res = await fetch(`${normalizeUrl(url)}/api/tags`);
    if (!res.ok) return { ok: false, error: `HTTP ${res.status} — check OLLAMA_ORIGINS setup below.` };
    const data = await res.json();
    return { ok: true, models: (data.models || []).map(m => m.name) };
  } catch (err) {
    return { ok: false, error: "Can't reach Ollama. Is it running at that URL?" };
  }
}

function normalizeUrl(u) {
  u = (u || "http://localhost:11434").trim();
  if (!/^https?:\/\//.test(u)) u = "http://" + u;
  return u.replace(/\/+$/, "");
}
