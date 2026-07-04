// content.js — runs on every page.
// Two ways to ask:
//   1. Select question text → a small "Answer" button appears near the selection.
//   2. Popup "Scan page" → auto-detects a question + its option elements.
//
// Display: full panel (default) OR "dot mode" — a small green dot placed on the
// correct option element, with a click-to-see explanation. Toggle in Options.

(() => {
  let button = null;
  let panel = null;
  let lastOptionEls = []; // [{ letter, el, label }] from the most recent scan

  // ---------- floating button on text selection ----------
  document.addEventListener("mouseup", () => {
    setTimeout(() => {
      const sel = window.getSelection();
      const text = sel ? sel.toString().trim() : "";
      removeButton();
      if (text.length < 8) return;

      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      button = document.createElement("button");
      button.id = "qh-ask-btn";
      button.textContent = "Answer";
      button.style.top = `${window.scrollY + rect.bottom + 6}px`;
      button.style.left = `${window.scrollX + rect.left}px`;
      button.addEventListener("mousedown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        // Try to build an option→element map from the selection so dot mode works.
        lastOptionEls = parseOptionsFromSelection(text, range.cloneRange());
        ask(text);
      });
      document.body.appendChild(button);
    }, 10);
  });

  document.addEventListener("mousedown", (e) => {
    if (e.target !== button) removeButton();
  });

  function removeButton() {
    if (button) { button.remove(); button = null; }
  }

  // ---------- page scan (triggered from popup) ----------
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === "SCAN_PAGE") {
      const q = detectQuestion();
      if (q) {
        lastOptionEls = q.optionEls;
        ask(q.text);
        sendResponse({ ok: true });
      } else {
        sendResponse({ ok: false, error: "Couldn't detect a question. Select the question text instead." });
      }
    }
    return true;
  });

  // Returns { text, optionEls } or null.
  function detectQuestion() {
    const blocks = Array.from(
      document.querySelectorAll("h1,h2,h3,h4,p,div,legend,label,span")
    ).filter((el) => {
      if (el.closest("#qh-panel")) return false;
      const t = own(el);
      return t.length > 15 && t.length < 600 && t.includes("?") && isVisible(el);
    });
    if (!blocks.length) return null;

    const qEl = blocks[0];
    let text = own(qEl);

    const scope = qEl.closest("form, fieldset, section, article, div") || document.body;
    const inputs = Array.from(scope.querySelectorAll('input[type=radio], input[type=checkbox]'));
    const optionEls = [];
    inputs.slice(0, 10).forEach((inp, i) => {
      let labelEl = null;
      if (inp.id) labelEl = scope.querySelector(`label[for="${CSS.escape(inp.id)}"]`);
      if (!labelEl) labelEl = inp.closest("label");
      const label = labelEl ? labelEl.innerText.trim() : "";
      if (label) {
        optionEls.push({
          letter: String.fromCharCode(65 + optionEls.length),
          el: labelEl || inp,       // where to anchor the dot
          label
        });
      }
    });

    if (optionEls.length >= 2) {
      text += "\n\nOptions:\n" +
        optionEls.map((o) => `${o.letter}. ${o.label}`).join("\n");
    }
    return { text, optionEls };
  }

  function own(el) {
    return (el.innerText || "").trim().replace(/\s+/g, " ");
  }
  function isVisible(el) {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  // From a selection, build an option→element map so dot mode can anchor a dot.
  // Handles two layouts: (a) labelled A/B/C text lines, (b) radio/checkbox options.
  function parseOptionsFromSelection(text, range) {
    let container = range.commonAncestorContainer;
    if (container.nodeType === Node.TEXT_NODE) container = container.parentElement;
    if (!container) return [];
    // climb to an element that actually contains the options (the range's
    // ancestor is sometimes too shallow when the selection starts mid-node)
    let scope = container.closest("form, fieldset, section, article, ul, ol, div") || container;

    // ---- layout (b): radio / checkbox options ----
    const selLower = text.toLowerCase();
    const inputs = Array.from(scope.querySelectorAll('input[type=radio], input[type=checkbox]'));
    const byInput = [];
    inputs.forEach((inp) => {
      let labelEl = null;
      if (inp.id) labelEl = scope.querySelector(`label[for="${CSS.escape(inp.id)}"]`);
      if (!labelEl) labelEl = inp.closest("label");
      const label = labelEl ? labelEl.innerText.trim() : "";
      // only keep options whose text is part of what the user selected
      if (label && selLower.includes(label.toLowerCase())) {
        byInput.push({
          letter: String.fromCharCode(65 + byInput.length),
          label,
          el: labelEl || inp,
          anchorInput: labelEl ? null : inp
        });
      }
    });
    if (byInput.length >= 2) return byInput;

    // ---- layout (a): labelled A/B/C text lines ----
    const opts = [];
    text.split(/\n|(?=\([A-J]\))|(?=\b[A-J][.)]\s)/).forEach((raw) => {
      const m = raw.trim().match(/^[(\[]?([A-J])[)\].:]\s*(.+)$/);
      if (m && m[2].trim().length > 0) {
        opts.push({ letter: m[1].toUpperCase(), label: m[2].trim(), el: null });
      }
    });
    if (opts.length < 2) return [];

    const candidates = Array.from(scope.querySelectorAll("label,li,p,div,span,td"));
    opts.forEach((o) => {
      let best = null, bestLen = Infinity;
      const target = o.label.toLowerCase();
      for (const el of candidates) {
        if (el.closest("#qh-panel")) continue;
        const t = own(el).toLowerCase();
        if (t.includes(target) && t.length < bestLen) { best = el; bestLen = t.length; }
      }
      if (best) o.el = best;
    });
    const located = opts.filter((o) => o.el);
    return located.length >= 2 ? opts : [];
  }

  // ---------- ask ----------
  function ask(question) {
    removeButton();
    clearDots();
    chrome.storage.sync.get("compact").then(({ compact }) => {
      if (!compact) showPanel("Thinking…", true);
      chrome.runtime.sendMessage({ type: "ANSWER_QUESTION", question, compact: !!compact }, (res) => {
        if (chrome.runtime.lastError) {
          showPanel("Extension error: " + chrome.runtime.lastError.message, false);
          return;
        }
        if (!res.ok) { showPanel("⚠ " + res.error, false); return; }

        if (compact && lastOptionEls.length >= 2) {
          renderDot(res.answer);
        } else {
          showPanel(res.answer, false);
        }
      });
    });
  }

  // ---------- dot mode ----------
  // Figure out which option the answer points to, then mark it.
  function renderDot(answer) {
    const idx = matchCorrect(answer, lastOptionEls);
    if (idx < 0 || !lastOptionEls[idx] || !lastOptionEls[idx].el) {
      // couldn't map to an element — fall back to panel so the user still sees it
      showPanel(answer, false);
      return;
    }
    const o = lastOptionEls[idx];
    placeDot(o.el, answer, o.anchorInput);
  }

  // Parse the model's answer to find the correct option index.
  function matchCorrect(answer, options) {
    const firstLine = answer.split("\n").find((l) => l.trim().length) || "";
    // 1) leading / labelled letter: "B", "B.", "B)", "Answer: B", "Correct: B"
    const m = firstLine.match(/\b([A-J])\b(?![a-z])/);
    if (m) {
      const i = m[1].charCodeAt(0) - 65;
      if (i >= 0 && i < options.length) return i;
    }
    // 2) text match: the option label appears in the first line
    const lower = firstLine.toLowerCase();
    let best = -1, bestLen = 0;
    options.forEach((o, i) => {
      const lab = o.label.toLowerCase();
      if (lab && lower.includes(lab) && lab.length > bestLen) { best = i; bestLen = lab.length; }
    });
    return best;
  }

  let dotEls = [];
  function clearDots() {
    dotEls.forEach((d) => d.remove());
    dotEls = [];
  }

  function placeDot(anchor, answer, anchorInput) {
    const dot = document.createElement("span");
    dot.className = "qh-dot";
    dot.title = "Correct answer";
    if (anchorInput && anchorInput.parentNode) {
      // insert right after the radio/checkbox, before its text
      anchorInput.parentNode.insertBefore(dot, anchorInput.nextSibling);
    } else if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(dot, anchor);
    } else {
      document.body.appendChild(dot);
    }
    dot.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      showPanel(answer, false);
    });
    dotEls.push(dot);
    dot.classList.add("qh-dot-pulse");
    setTimeout(() => dot.classList.remove("qh-dot-pulse"), 1200);
  }

  // ---------- panel ----------
  function showPanel(text, loading) {
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "qh-panel";
      panel.innerHTML = `
        <div id="qh-panel-head">
          <span>Quiz Helper</span>
          <button id="qh-close" title="Close">✕</button>
        </div>
        <div id="qh-panel-body"></div>`;
      document.body.appendChild(panel);
      panel.querySelector("#qh-close").addEventListener("click", () => {
        panel.remove();
        panel = null;
      });
    }
    const body = panel.querySelector("#qh-panel-body");
    body.textContent = text;
    body.classList.toggle("qh-loading", !!loading);
  }
})();
