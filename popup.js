document.getElementById("scan").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  chrome.tabs.sendMessage(tab.id, { type: "SCAN_PAGE" }, (res) => {
    const err = document.getElementById("err");
    if (chrome.runtime.lastError) {
      err.textContent = "Can't run on this page (browser pages are blocked). Try a normal website.";
      return;
    }
    if (res && !res.ok) err.textContent = res.error;
    else window.close();
  });
});

document.getElementById("opts").addEventListener("click", (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});
