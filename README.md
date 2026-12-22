<p align="center">
  <img src="assets/icons/icon-192.png" width="76" alt="WM_CHECKLIST">
</p>
<h1 align="center">WM_CHECKLIST</h1>
<p align="center">Offline-first checklist, purchase tracker, credits and subscriptions</p>
<p align="center">
  <a href="README.md">English</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.az.md">Azərbaycanca</a>
</p>
<p align="center">
  <a href="https://whtmst.github.io/checklist/"><strong>Live demo</strong></a> ·
  <a href="https://github.com/whtmst/checklist/issues">Report a bug</a> ·
  <a href="https://github.com/whtmst/checklist/discussions">Ideas</a>
</p>

A responsive offline checklist, purchase tracker and ledger for installments, credits and subscriptions (**PWA**) for desktop and mobile, built with plain **HTML / CSS / JS** - no server, no bundlers, no ads and no external trackers.

## Demo

**Live demo (GitHub Pages):** https://whtmst.github.io/checklist/

> **Privacy:** the repository contains only the interface. All your lists, prices, notes, credits and subscriptions stay in your browser's `localStorage`, and with cloud sync enabled they go straight to your own account at the provider you choose.

---

## Features

- **Tabs, categories and a combined "All" view**: group purchases by project, switch to one list of every item with global sorting, filters, moving/copying between tabs and a two-card summary strip (free money for the month and list progress) that never double-counts credits.
- **Credits, installments (0% taksit), Ninja and grace period**: monthly load, overpayment, card limit, payment schedule and the exact amount left to pay. An optional first payment date drives the schedule when the first payment lands in a later month. Ninja rates are configured per term (3/6/12/18/22 months), custom credit types are supported, and repaid credits have their own "Repaid" filter.
- **Subscriptions and "Finance"**: track recurring subscriptions (month, year) with a monthly and yearly equivalent, KPIs, an active filter, an overdue badge and deletion through the trash. The top "Finance" button shows credit, subscription and total monthly sums, the income load line, and a jump to the matching window; monthly income is edited from the same popover. The same popover opens a compact analytics window: spending by category and tab, subscriptions, cash vs credit, for this month, last month or all time.
- **Tuned to you**: currency presets and a custom symbol, store and subscription management (rename, hide, delete), hiding built-in credit types and creating your own, card limit and monthly income tracking, per-category budgets with a progress bar and overrun highlight, and money, date and time formats that follow the language with per-device overrides.
- **Quick search (Spotlight `Ctrl+K` / `/`)**: instant search across all tabs with filter chips (`Not bought`, `Bought`, `In credit`, `Cash`).
- **Multi-cloud sync (one active provider at a time)**:
  - **Local** - browser only, plus manual `.json` export/import (import asks **Replace / Merge / Cancel**) and a smart backup reminder (`Off` / 7 / 14 / 30 days, default 14).
  - **GitHub Secret Gist** - up to 10 MB (`raw_url` fallback), background checks via `ETag 304`, photos by URL.
  - **GitLab Private Snippets** - up to **50 MB**, native CORS, photos by URL.
  - **Dropbox (App Folder)** - **2 GB free**, **one-click** sign-in via OAuth 2.0 PKCE with a persistent `refresh_token`, plus **direct photo upload** from the device (up to 3 per item). For developers and their own copies, settings have a separate **"Own App Key"** spoiler.
- **Safe photo upload (Dropbox + WebP)**: before sending, each image is decoded by the browser's native decoder and redrawn on a clean `<canvas>` (max `1280px`, `WebP` compression) - this shrinks it 5-15x, strips all EXIF/GPS metadata and defuses the file. When a photo is explicitly deleted, or the trash is finally emptied, the files and empty folders in Dropbox are removed automatically; until then photos of deleted cards, categories and tabs wait in the trash.
- **Archive of completed items**: archive purchases with one button on the card or all at once from the archive window - items leave the working lists but keep their tab, category, credit and schedule, and restore in one click. The archive window shows totals: count, cash sum and the number of items in credit.
- **Trash and undo**: deleted items, categories, tabs and credits go to the trash first - each entity is a separate record, restore in one click from a toast or the trash window (a category and a tab come back as a shell, their contents stay in the trash and are restored separately), auto-cleanup by age (7-365 days, default 30), and Dropbox photos are removed only on final cleanup.
- **Offline mode (PWA), shortcuts and share links**: the app works without internet and, when connection returns, merges changes from different devices without duplicates; a long press on the icon offers `New item` and `Search`, and a link from the system share menu opens the form with the URL and title filled in when the source provides them.
- **Share a list as a read-only link**: from the toolbar, send the selected categories and items of the current tab as a link (the data lives in the `#fragment`, so the server never sees it) or as a `.json` file. An optional password of 8+ characters encrypts the payload with AES-GCM. The recipient sees a preview, picks a target tab and imports either as the author or into an existing category. Shared: titles, prices, notes, stores, priorities, checked marks and at most one https photo per item. Lost: credits, archive state, purchase date, Dropbox photos, settings and everything else in the app. Anyone with the link can read the list, so send the password separately.
- **3 interface languages (`RU` / `EN` / `AZ`), auto theme (`auto` / light / dark) and printing a list or card to PDF**: language and theme are stored locally on each device independently. A short onboarding tour runs on first launch.

---

## Screenshots

<p align="center">
  <img src="assets/screenshots/01-main-desktop.png" alt="Desktop checklist with summary cards" width="100%">
</p>
<p align="center">
  <img src="assets/screenshots/02-main-mobile.png" alt="Mobile checklist" width="300">
  <img src="assets/screenshots/03-finance.png" alt="Finance popover" width="420">
</p>
<p align="center">
  <img src="assets/screenshots/04-credits.png" alt="Credits window" width="420">
  <img src="assets/screenshots/05-subscriptions.png" alt="Subscriptions window" width="420">
</p>
<p align="center">
  <img src="assets/screenshots/06-settings-sync-mobile.png" alt="Sync settings on mobile" width="300">
</p>

---

## Sync

One cloud provider is active at a time: Local, GitHub Secret Gist, GitLab Private Snippets or Dropbox App Folder. Data lives in `localStorage` and, when a provider is connected, is pushed to your own account.

| Provider | Free limit | What it supports |
| --- | --- | --- |
| Local | browser only | manual `.json` export/import (import asks Replace / Merge / Cancel), smart backup reminder (`Off` / 7 / 14 / 30 days, default 14) |
| GitHub Secret Gist | up to 10 MB | `raw_url` fallback, background checks via `ETag 304`, photos by URL |
| GitLab Private Snippets | up to **50 MB** | native CORS, photos by URL |
| Dropbox App Folder | **2 GB** free | one-click sign-in via OAuth 2.0 PKCE with a persistent `refresh_token`, direct photo upload from the device (up to 3 per item) |

Tokens and OAuth data never leave the browser, except for requests to the API of the provider you chose.

`localStorage` has a browser-defined size limit. When it fills up, the app keeps working from memory and shows a storage warning instead of a "saved" confirmation: every write goes through `persist()` in `js/storage.js`, which reports failures to the UI.

---

## Your own Dropbox App Key (for your own copies)

In the main **WM_CHECKLIST** app Dropbox sign-in is already configured and works in one click. If you deploy your own copy on another domain:

1. Open the [Dropbox App Console](https://www.dropbox.com/developers/apps) → **Create app** → **Scoped access** → **App folder**.
2. On the **Permissions** tab check:
   - `account_info.read`
   - `files.metadata.read`
   - `files.content.read`
   - `files.content.write`
   and press **Submit**.
3. On the **Settings** tab add your URL to **Redirect URIs** and enable **Allow public clients** (for PKCE).
4. Copy the **App key** into `DROPBOX_APP_KEY` in `js/config.js` (or paste it in the app under **Settings → Sync → Dropbox → Own App Key**).

---

## Structure

```text
├── index.html          # Main app (PWA)
├── privacy.html        # Privacy policy (for direct links / OAuth)
├── terms.html          # Terms of use
├── DONATE.md           # Details for voluntary support
├── LICENSE             # Project license (source-available)
├── AGENTS.md           # Rules and context for AI agents
├── llms.txt            # Short app summary for AI agents
├── manifest.json       # PWA manifest
├── sw.js               # Service Worker (offline cache)
├── .gitignore          # Ignored files
├── css/
│   ├── tokens.css      # Palette, fonts and themes (dark / light)
│   └── styles.css      # Interface styles
├── js/
│   ├── i18n.js         # Locale loader (locales/*.json)
│   ├── config.js       # Configuration, credit math and XSS sanitization
│   ├── storage.js      # Local storage and auto-merge algorithm
│   ├── sync.js         # Multi-provider sync (GitHub / GitLab / Dropbox)
│   ├── share.js        # Read-only share links: snapshot, compression, AES-GCM
│   ├── photos.js       # Client-side WebP compression, EXIF cleanup and Dropbox folder cleanup
│   ├── render.js       # Interface rendering
│   └── app.js          # App logic and event handlers
├── locales/
│   ├── ru.json         # Russian locale
│   ├── en.json         # English locale
│   └── az.json         # Azerbaijani locale
├── rules/              # Development rules for agents
├── docs/
│   └── superpowers/    # Ideas, specs and plans
├── scripts/
│   └── verify.mjs      # JSON and locale consistency check
├── tests/              # node --test unit tests
└── assets/
    ├── fonts/          # Local Finlandica font
    ├── icons/          # PWA icons (192×192, 512×512)
    └── screenshots/    # README screenshots

.github/
├── FUNDING.yml         # Sponsorship button on GitHub
└── workflows/
    └── ci.yml          # CI: tests and checks
```

---

## License

Distributed under **source-available** terms (see [LICENSE](LICENSE)). It is not an open-source license by the OSI definition.

- You can use the app for free for personal, non-commercial purposes.
- You can modify the code for personal, non-commercial use.
- You cannot publish, distribute or transfer modified versions.
- Ideas, bug reports and pull requests are welcome in the original repository. Changes accepted by the author become part of the project.

---

## Feedback and support

- Suggest an idea: [GitHub Discussions](https://github.com/whtmst/checklist/discussions)
- Report a bug: [GitHub Issues](https://github.com/whtmst/checklist/issues)
- Support the project (strictly voluntary): [DONATE.md](DONATE.md)

© 2026 [Mikhail Palagin (Wht Mst)](https://whtmst.github.io/)
