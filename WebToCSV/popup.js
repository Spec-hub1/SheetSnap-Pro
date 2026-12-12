const extpay = ExtPay("sheet-snap-pro");
const TRIAL_DAYS = 30;
const FREE_ROW_LIMIT = 25;

let isProUser = false;

// 1. Check Payment & 30-Day Free Trial Status
async function checkSubscriptionStatus() {
  const badge = document.getElementById("planBadge");
  const upgradeBox = document.getElementById("upgradeBox");
  const rowLimitNote = document.getElementById("rowLimitNote");
  const trialInfo = document.getElementById("trialInfo");
  const startTrialBtn = document.getElementById("startTrialBtn");

  try {
    const user = await extpay.getUser();
    const now = new Date();
    let trialActive = false;

    if (user.trialStartedAt) {
      const startMs = new Date(user.trialStartedAt).getTime();
      const trialEnd = new Date(startMs + TRIAL_DAYS * 24 * 60 * 60 * 1000);
      if (now < trialEnd) {
        trialActive = true;
        const daysLeft = Math.ceil((trialEnd - now) / (1000 * 60 * 60 * 24));
        trialInfo.textContent = `Trial: ${daysLeft}d left`;
      } else {
        trialInfo.textContent = "Trial ended";
      }
      startTrialBtn.style.display = "none";
    }

    if (user.paid || trialActive) {
      isProUser = true;
      badge.textContent = user.paid ? "PRO ACTIVE" : "PRO TRIAL";
      badge.className = "badge badge-pro";
      document.getElementById("proSection").classList.remove("locked");
      rowLimitNote.textContent = "Pro active: Unlimited rows unlocked.";
      if (user.paid) upgradeBox.style.display = "none";
    } else {
      isProUser = false;
      document.getElementById("proSection").classList.add("locked");
    }
  } catch (err) {
    setStatus("Offline mode: Free tier active.", "#b45309");
  }
}

// 2. Scan current page for standard HTML tables AND custom CSS Grids
async function scanTables() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || tab.url?.startsWith("chrome://")) return;

  try {
    const [{ result: tables }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const results = [];

        // A. Standard HTML <table> elements
        document.querySelectorAll("table").forEach((t, i) => {
          const firstRow = t.rows.item(0);
          results.push({
            type: "table",
            index: i,
            rows: t.rows.length,
            cols: firstRow ? firstRow.cells.length : 0
          });
        });

        // B. Custom CSS Grids & ARIA Grids/Tables (<div>, <section>, etc.)
        const gridCandidates = Array.from(
          document.querySelectorAll('div, section, [role="grid"], [role="table"]')
        );
        let gridIdx = 0;

        for (const el of gridCandidates) {
          if (el.closest("table")) continue;

          const style = window.getComputedStyle(el);
          const role = el.getAttribute("role");
          const isCssGrid = style.display === "grid" || style.display === "inline-grid";
          const isAriaGrid = role === "grid" || role === "table";

          if (!isCssGrid && !isAriaGrid) continue;

          // Check for explicit row wrappers first (e.g., role="row" or multi-cell row divs)
          const rowEls = Array.from(el.children).filter(
            (c) =>
              c.getAttribute("role") === "row" ||
              c.querySelectorAll('[role="cell"], [role="gridcell"], [role="columnheader"]').length >= 2
          );

          if (rowEls.length >= 2) {
            const firstRowCells = rowEls.at(0).children.length;
            if (firstRowCells >= 2) {
              results.push({
                type: "grid",
                index: gridIdx++,
                rows: rowEls.length,
                cols: firstRowCells
              });
            }
            continue;
          }

          // Otherwise check flat CSS Grid where direct children are individual cells
          const cells = Array.from(el.children).filter(
            (c) => c.offsetParent !== null && c.innerText.trim().length > 0
          );
          if (cells.length < 4) continue;

          const colTracks = style.gridTemplateColumns
            .split(" ")
            .filter((t) => t && t !== "none").length;

          if (colTracks >= 2 && cells.length >= colTracks * 2) {
            results.push({
              type: "grid",
              index: gridIdx++,
              rows: Math.ceil(cells.length / colTracks),
              cols: colTracks
            });
          }
        }

        return results;
      }
    });

    const select = document.getElementById("tableSelect");
    select.innerHTML = "";
    if (!tables || tables.length === 0) {
      select.innerHTML = '<option value="">No tables or CSS grids found</option>';
    } else {
      tables.forEach((t) => {
        const opt = document.createElement("option");
        opt.value = `${t.type}:${t.index}`;
        const label = t.type === "table" ? "Table" : "CSS Grid";
        opt.textContent = `${label} #${t.index + 1} (${t.rows} rows × ${t.cols} cols)`;
        select.appendChild(opt);
      });
    }
  } catch (err) {
    setStatus("Cannot access this page.", "#dc2626");
  }
}
// 3. Export Selected HTML Table OR CSS Grid (Free = 25 rows max, Pro = Unlimited)
document.getElementById("exportTableBtn").addEventListener("click", async () => {
  const selection = document.getElementById("tableSelect").value;
  if (!selection) return setStatus("No table or grid selected.", "#dc2626");

  const [type, idxStr] = selection.split(":");
  const targetIndex = Number(idxStr);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const maxRows = isProUser ? Infinity : FREE_ROW_LIMIT;

  const [{ result: csvData }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    args: [type, targetIndex, maxRows],
    func: (targetType, idx, limit) => {
      const clean = (txt) => `"${String(txt).replace(/\s+/g, " ").replace(/"/g, '""').trim()}"`;

      if (targetType === "table") {
        const table = document.querySelectorAll("table").item(idx);
        if (!table) return null;
        const allRows = Array.from(table.querySelectorAll("tr"));
        const slicedRows = allRows.slice(0, limit);
        const csv = slicedRows
          .map((tr) =>
            Array.from(tr.querySelectorAll("th, td"))
              .map((cell) => clean(cell.innerText))
              .join(",")
          )
          .join("\n");
        return { csv, totalRows: allRows.length, exportedRows: slicedRows.length };
      }

      // Extract matching CSS Grid or ARIA Grid by index
      const gridCandidates = Array.from(
        document.querySelectorAll('div, section, [role="grid"], [role="table"]')
      );
      let gridIdx = 0;

      for (const el of gridCandidates) {
        if (el.closest("table")) continue;

        const style = window.getComputedStyle(el);
        const role = el.getAttribute("role");
        const isCssGrid = style.display === "grid" || style.display === "inline-grid";
        const isAriaGrid = role === "grid" || role === "table";
        if (!isCssGrid && !isAriaGrid) continue;

        const rowEls = Array.from(el.children).filter(
          (c) =>
            c.getAttribute("role") === "row" ||
            c.querySelectorAll('[role="cell"], [role="gridcell"], [role="columnheader"]').length >= 2
        );

        let matrix = [];

        if (rowEls.length >= 2 && rowEls.at(0).children.length >= 2) {
          if (gridIdx !== idx) {
            gridIdx++;
            continue;
          }
          matrix = rowEls.map((row) =>
            Array.from(row.children).map((cell) => clean(cell.innerText))
          );
        } else {
          const cells = Array.from(el.children).filter(
            (c) => c.offsetParent !== null && c.innerText.trim().length > 0
          );
          if (cells.length < 4) continue;

          const colTracks = style.gridTemplateColumns
            .split(" ")
            .filter((t) => t && t !== "none").length;

          if (colTracks >= 2 && cells.length >= colTracks * 2) {
            if (gridIdx !== idx) {
              gridIdx++;
              continue;
            }
            for (let i = 0; i < cells.length; i += colTracks) {
              matrix.push(cells.slice(i, i + colTracks).map((c) => clean(c.innerText)));
            }
          } else {
            continue;
          }
        }

        const sliced = matrix.slice(0, limit);
        const csv = sliced.map((r) => r.join(",")).join("\n");
        return { csv, totalRows: matrix.length, exportedRows: sliced.length };
      }

      return null;
    }
  });

  if (!csvData) return setStatus("Failed to read selected table/grid.", "#dc2626");

  const prefix = type === "table" ? "table" : "grid";
  downloadCsv(csvData.csv, `${prefix}-${targetIndex + 1}.csv`);

  if (!isProUser && csvData.totalRows > FREE_ROW_LIMIT) {
    setStatus(`Exported ${FREE_ROW_LIMIT}/${csvData.totalRows} rows. Upgrade for all rows!`, "#d97706");
  } else {
    setStatus(`Exported ${csvData.exportedRows} rows to CSV!`, "#16a34a");
  }
});

// 4. PRO: Preview Detected Repeating Cards / Product Lists
document.getElementById("previewCardsBtn").addEventListener("click", async () => {
  if (!isProUser) return promptUpgrade("Smart Card/List detection is a Pro feature.");

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const [{ result: count }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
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

        const groups = {};
        for (const child of children) {
          const primaryClass = child.classList.item(0) || "no-class";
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

      bestChildren.forEach((c) => {
        c.style.outline = "2px solid #7c3aed";
        c.style.outlineOffset = "-2px";
        c.setAttribute("data-sheetsnap-highlight", "true");
      });

      return bestChildren.length;
    }
  });

  setStatus(
    count > 0 ? `Highlighted ${count} repeating items on page.` : "No repeating lists found.",
    count > 0 ? "#6d28d9" : "#dc2626"
  );
});

// 5. PRO: Multi-Page Smart List Scrape & Export (Delegated to Background Worker)
document.getElementById("exportSmartListBtn").addEventListener("click", async () => {
  if (!isProUser) return promptUpgrade("Multi-page list scraping is a Pro feature.");

  const maxPages = Math.min(20, Math.max(1, Number(document.getElementById("maxPages").value) || 1));
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  setStatus(`Scraping up to ${maxPages} page(s) in background...`, "#6d28d9");
  chrome.runtime.sendMessage(
    {
      action: "START_MULTI_SCRAPE",
      tabId: tab.id,
      maxPages
    },
    (response) => {
      if (response && !response.started && response.error) {
        setStatus(response.error, "#dc2626");
      }
    }
  );
});

// Helper: Trigger CSV download with UTF-8 BOM for Excel
function downloadCsv(csvText, filename) {
  const blob = new Blob(["\uFEFF" + csvText], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function setStatus(msg, color = "#1f2937") {
  const el = document.getElementById("status");
  el.textContent = msg;
  el.style.color = color;
}

function promptUpgrade(reason) {
  setStatus(reason, "#6d28d9");
  extpay.openPaymentPage();
}

// Billing & Trial Button Handlers
document.getElementById("startTrialBtn").addEventListener("click", () => extpay.openTrialPage());
document.getElementById("upgradeBtn").addEventListener("click", () => extpay.openPaymentPage());
document.getElementById("manageAccountLink").addEventListener("click", (e) => {
  e.preventDefault();
  extpay.openLoginPage();
});

// Unlock Pro UI immediately if user completes payment while popup is open
extpay.onPaid.addListener(() => {
  checkSubscriptionStatus();
  setStatus("Payment received! Pro features unlocked.", "#16a34a");
});

// Initialize
checkSubscriptionStatus();
scanTables();
