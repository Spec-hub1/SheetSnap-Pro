# SheetSnap Pro 📊

A Manifest V3 Chrome extension built with Vanilla JavaScript that detects HTML tables, CSS grids, and repeating DOM lists, letting users preview and export structured data into UTF-8 CSV files.

🔗 **[Install from the Chrome Web Store](https://google.com)**

![SheetSnap Pro Demo](assets/demo.png)

## ✨ Key Features

* **Table & Grid Detection:** Scans the active tab for standard `<table>` elements as well as CSS Grid and ARIA grid layouts, showing row and column counts before download.
* **Heuristic Card & List Scraper (Pro):** Identifies repeating items (such as search results, directories, and product listings) without manual CSS selectors, complete with on-page visual highlighting.
* **Multi-Page Pagination Engine (Pro):** Automatically triggers "Next" controls across up to 20 pages—supporting both standard reloads and dynamic React/Vue updates—to merge datasets into one file.
* **Excel-Ready UTF-8 CSV Export:** Escapes special characters and prepends a UTF-8 BOM (`\uFEFF`) so files open cleanly in Excel, Google Sheets, and Apple Numbers.
* **Local-First & Freemium:** Runs locally in the browser with no external data uploads; includes a free tier (up to 25 rows per table) and a 30-day Pro trial powered by [ExtensionPay](https://extensionpay.com).

## 🏗️ Architecture & Technical Highlights

* **Manifest V3 Compliance:** Uses an event-driven service worker (`background.js`) and programmatic DOM injection via `chrome.scripting` rather than persistent background pages.
* **Resilient DOM Grouping:** Uses sibling-similarity heuristics to detect repeating card containers even on sites with obfuscated utility classes.
* **SPA & Page-Load Synchronization:** Combines `chrome.tabs.onUpdated` listeners with fallback timers to detect when asynchronous page transitions finish before scraping the next page.

## 🛠️ Tech Stack

* **Languages:** JavaScript (ES6+), HTML5, CSS3
* **Platform:** Chrome Extensions API (Manifest V3)
* **APIs:** `chrome.scripting`, `chrome.activeTab`, `chrome.downloads`, `chrome.storage`
* **Licensing & Payments:** ExtensionPay (`ExtPay.js`)

## 🚀 Local Setup

1. Clone the repository:
   ```bash
   git clone https://github.com<your-username>/sheet-snap-pro.git
   ```
2. Open Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the project directory.

## 📄 License

Distributed under the MIT License. See `LICENSE` for details.
