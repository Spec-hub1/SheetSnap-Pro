# SheetSnap Pro 📊

A lightweight Manifest V3 Chrome extension that detects HTML tables and repeating page lists/grids, allowing users to preview and export web data directly to clean UTF-8 CSV files.

## ✨ Features

* **Automatic Table Detection:** Scans the active webpage for standard HTML `<table>` elements and exports selected tables to CSV.
* **Smart List & Grid Scraping:** Automatically identifies repeating card layouts, product grids, and list items on modern web pages.
* **Visual Highlighting:** Outlines detected lists on the page before scraping so you know exactly what data will be captured.
* **Multi-Page Scraping (Pro):** Automatically clicks "Next" pagination buttons across traditional page reloads and Single Page Applications (React/Vue) to compile multi-page datasets.
* **Clean UTF-8 CSV Downloads:** Formats extracted text with proper escaping and BOM encoding so files open cleanly in Excel and Google Sheets.
* **Freemium & Trial Support:** Integrated with [ExtensionPay](https://extensionpay.com) for 30-day free trials, monthly subscriptions, and lifetime licenses.

## 🛠️ Tech Stack

* **Manifest Version:** 3
* **Core:** Vanilla JavaScript, HTML5, CSS3
* **Chrome APIs:** `activeTab`, `scripting`, `storage`, `downloads`
* **Payments:** ExtensionPay (`ExtPay.js`)

## 🚀 Local Installation (Developer Mode)

1. Clone or download this repository:
   ```bash
   git clone https://github.com
   ```
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** using the toggle in the top-right corner.
4. Click **Load unpacked** and select the project root folder containing `manifest.json`.
5. Pin **SheetSnap Pro** to your toolbar and click the icon on any webpage to start scanning.

## 📁 Project Structure

```text
sheet-snap-pro/
├── manifest.json       # Extension configuration and permissions (MV3)
├── popup.html          # Extension popup UI
├── popup.js            # Table scanning, UI state, and trial/license checks
├── background.js       # Service worker for multi-page scraping and CSV downloads
├── ExtPay.js           # ExtensionPay library for subscription handling
└── icons/              # Extension icons (16x16, 48x48, 128x128)
```

## 🔒 Permissions Explained

* `activeTab` & `scripting`: Required to scan the current tab's DOM for tables and repeating lists when you click the extension.
* `downloads`: Required to save generated `.csv` files directly to your computer.
* `storage`: Stores user preferences and local trial/license state.

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.
