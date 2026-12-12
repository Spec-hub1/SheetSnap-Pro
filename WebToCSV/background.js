importScripts("ExtPay.js");

const extpay = ExtPay("sheet-snap-pro");
extpay.startBackground();

const TRIAL_DAYS = 30;

async function verifyProAccess() {
  try {
    const ep = ExtPay("sheet-snap-pro");
    const user = await ep.getUser();
    if (user.paid) return true;
    if (user.trialStartedAt) {
      const startMs = new Date(user.trialStartedAt).getTime();
      const trialEnd = new Date(startMs + TRIAL_DAYS * 24 * 60 * 60 * 1000);
      if (new Date() < trialEnd) return true;
    }
  } catch (err) {
    console.error("ExtPay verification error:", err);
  }
  return false;
}

// Listen for multi-page scrape requests from popup.js
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "START_MULTI_SCRAPE") {
    (async () => {
      const allowed = await verifyProAccess();
      if (!allowed) {
        sendResponse({ started: false, error: "Pro license or active trial required." });
        return;
      }
      runMultiPageScrape(msg.tabId, msg.maxPages);
      sendResponse({ started: true });
    })();
    return true; // Keeps the message channel open for async sendResponse
  }
});

async function runMultiPageScrape(tabId, maxPages) {
  const allExtractedRows = [];

  for (let p = 0; p < maxPages; p++) {
    const shouldClickNext = p < maxPages - 1;
    let stepResult;

    try {
      const injection = await chrome.scripting.executeScript({
        target: { tabId },
        args: [shouldClickNext],
        func: scrapeAndAdvancePage
      });
      stepResult = injection?.[0]?.result;
    } catch (err) {
      break; // Tab closed or navigated to restricted chrome:// URL
    }

    if (!stepResult || stepResult.rows.length === 0) break;
    allExtractedRows.push(...stepResult.rows);

    if (!shouldClickNext || !stepResult.clickedNext) break;

    await waitForPageOrAjaxLoad(tabId, 2500);
  }

  if (allExtractedRows.length === 0) return;

  // Build UTF-8 CSV with BOM for Excel and encode safely as Base64
  const csvLines = allExtractedRows.map((cols) =>
    cols.map((val) => `"${String(val).replace(/\s+/g, " ").replace(/"/g, '""')}"`).join(",")
  );
  const csvContent = "\uFEFF" + csvLines.join("\n");
  const bytes = new TextEncoder().encode(csvContent);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64Csv = btoa(binary);
  const dataUrl = `data:text/csv;charset=utf-8;base64,${base64Csv}`;

  chrome.downloads.download({
    url: dataUrl,
    filename: `smart-list-export-${new Date().toISOString().slice(0, 10)}.csv`,
    saveAs: false
  });
}

// Injected into the target webpage on each step
function scrapeAndAdvancePage(shouldClickNext) {
  // Remove any preview outlines before scraping
  document.querySelectorAll("[data-sheetsnap-highlight]").forEach((el) => {
    el.style.outline = "";
    el.style.outlineOffset = "";
    el.removeAttribute("data-sheetsnap-highlight");
  });

  const candidates = Array.from(document.querySelectorAll("div, ul, ol, section, main, tbody"));
  let bestChildren = [];

  for (const el of candidates) {
    const children = Array.from(el.children).filter(
      (c) => c.innerText && c.innerText.trim().length > 10
    );
    if (children.length < 4) continue;

    // Group siblings by Tag + Primary Class (ignores extra modifier classes like 'featured')
    const groups = {};
    for (const child of children) {
      const primaryClass = child.classList?.[0] || "no-class";
      const signature = `${child.tagName}:${primaryClass}`;
      groups[signature] = groups[signature] || [];
      groups[signature].push(child);
    }

    for (const group of Object.values(groups)) {
      if (group.length > bestChildren.length) {
        bestChildren = group;
      }
    }
  }

  const rows = bestChildren
    .map((card) => {
      const lines = card.innerText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      const link = card.querySelector("a")?.href || "";
      return lines.length > 0 ? [...lines, link] : null;
    })
    .filter(Boolean);

  let clickedNext = false;
  if (shouldClickNext) {
    const nextBtn = Array.from(document.querySelectorAll("a, button")).find((el) => {
      if (el.disabled || el.getAttribute("aria-disabled") === "true") return false;
      const text = el.innerText.trim();
      const aria = (el.getAttribute("aria-label") || "").trim();
      const paginationRegex = /^(next|next page|go to next page|›|»|次へ)$/i;
      return (
        paginationRegex.test(text) ||
        el.getAttribute("rel") === "next" ||
        paginationRegex.test(aria)
      );
    });

    if (nextBtn) {
      nextBtn.click();
      clickedNext = true;
    }
  }

  return { rows, clickedNext };
}

// Handles both traditional page reloads and React/Vue in-place updates
function waitForPageOrAjaxLoad(tabId, spaDelayMs) {
  return new Promise((resolve) => {
    let didStartReload = false;

    const onUpdated = (updatedTabId, changeInfo) => {
      if (updatedTabId !== tabId) return;
      if (changeInfo.status === "loading") {
        didStartReload = true;
      } else if (didStartReload && changeInfo.status === "complete") {
        chrome.tabs.onUpdated.removeListener(onUpdated);
        setTimeout(resolve, 800);
      }
    };

    chrome.tabs.onUpdated.addListener(onUpdated);

    setTimeout(() => {
      if (!didStartReload) {
        chrome.tabs.onUpdated.removeListener(onUpdated);
        setTimeout(resolve, Math.max(0, spaDelayMs - 1000));
      }
    }, 1000);
  });
}
