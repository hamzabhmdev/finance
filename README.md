# Skool Finance

A private, offline-first Progressive Web App for tracking personal and business expenses.

- **Local-first** — all data is stored on your device (localStorage). Nothing is uploaded.
- **Offline** — works with no connection after first load (service worker).
- **Installable** — open in Safari and "Add to Home Screen" to use like a native iPhone app.
- **No dependencies, no build step** — plain HTML, CSS and JavaScript modules.

## Features

Dashboard with daily/weekly/monthly/yearly totals, personal vs professional split, monthly
averages, budgets, and "how much your business must earn". Fast expense entry, searchable
transaction history, reports and trend charts, category management, JSON/CSV backup, import,
and an optional PIN lock.

## Run locally

Serve the folder over HTTP (a service worker requires http/https, not `file://`):

```bash
npx serve .
# or
python3 -m http.server 8000
```

Then open the shown URL.

## Deploy (free)

Push to GitHub and enable **Settings → Pages → Deploy from branch → main / root**.
Open the published `https://…github.io/finance/` URL in Safari and add it to your Home Screen.

## Tests

```bash
node tests/calc.test.mjs
```
