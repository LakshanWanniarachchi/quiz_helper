const $ = (id) => document.getElementById(id);

const DEFAULTS = {
  provider: "anthropic",
  apiKey: "",
  geminiApiKey: "",
  geminiModel: "gemini-2.5-flash",
  ollamaUrl: "http://localhost:11434",
  ollamaModel: "llama3.2",
  compact: false
};

function currentProvider() {
  return document.querySelector('input[name="provider"]:checked').value;
}

function toggleBoxes() {
  const p = currentProvider();
  $("anthropic-box").classList.toggle("hidden", p !== "anthropic");
  $("gemini-box").classList.toggle("hidden", p !== "gemini");
  $("ollama-box").classList.toggle("hidden", p !== "ollama");
}

// load
chrome.storage.sync.get(Object.keys(DEFAULTS)).then((stored) => {
  const s = { ...DEFAULTS, ...stored };
  document.querySelector(`input[name="provider"][value="${s.provider}"]`).checked = true;
  $("key").value = s.apiKey;
  $("gemini-key").value = s.geminiApiKey;
  $("gemini-model").value = s.geminiModel;
  $("ollama-url").value = s.ollamaUrl;
  $("ollama-model").value = s.ollamaModel;
  $("compact").checked = s.compact;
  toggleBoxes();
});

document.querySelectorAll('input[name="provider"]').forEach((r) =>
  r.addEventListener("change", toggleBoxes)
);

// save
$("save").addEventListener("click", async () => {
  await chrome.storage.sync.set({
    provider: currentProvider(),
    apiKey: $("key").value.trim(),
    geminiApiKey: $("gemini-key").value.trim(),
    geminiModel: $("gemini-model").value.trim() || DEFAULTS.geminiModel,
    ollamaUrl: $("ollama-url").value.trim() || DEFAULTS.ollamaUrl,
    ollamaModel: $("ollama-model").value.trim() || DEFAULTS.ollamaModel,
    compact: $("compact").checked
  });
  $("status").textContent = "Saved ✓";
  setTimeout(() => ($("status").textContent = ""), 2000);
});

// test Ollama connection + populate model list
$("test").addEventListener("click", () => {
  const out = $("test-result");
  out.textContent = "Testing…";
  chrome.runtime.sendMessage(
    { type: "LIST_OLLAMA_MODELS", url: $("ollama-url").value },
    (res) => {
      if (!res || !res.ok) {
        out.style.color = "#b91c1c";
        out.textContent = "✗ " + (res ? res.error : "No response from background worker.");
        return;
      }
      out.style.color = "#059669";
      if (res.models.length === 0) {
        out.textContent = "✓ Connected, but no models installed. Run: ollama pull llama3.2";
        return;
      }
      out.textContent = "✓ Connected. Installed models:\n" + res.models.join("\n");
      $("model-list").innerHTML = res.models
        .map((m) => `<option value="${m}"></option>`)
        .join("");
    }
  );
});
