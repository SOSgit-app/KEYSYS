# KEYSYS — Key Checkout & Tracking System

Air Force–themed Electron desktop application for managing facility key inventory, checkouts, and returns.

A static web build of the same UI is published on GitHub Pages at [https://sosgit-app.github.io/KEYSYS/](https://sosgit-app.github.io/KEYSYS/). The web version stores data in each browser (IndexedDB). Use **Save Backup** / **Restore Backup** or CSV export to move records between machines. Clearing site data resets that browser to the seed inventory.

## Prerequisites

- Node.js 20+
- npm 10+

## Quick Start

```bash
# Install dependencies
npm install

# Launch the desktop app in development mode
npm run dev

# Launch the browser UI in development mode
npm run dev:web
```

On first launch, the app copies `key_inventory.json` into your user data folder and uses that as the live inventory database. All checkouts and returns are persisted to `transactions.json` alongside it.

## Testing

```bash
# Run all tests once
npm test

# Watch mode (re-runs on file changes)
npm run test:watch

# Coverage report
npm run test:coverage

# Type-check renderer + main process
npm run typecheck
```

Tests live in the `tests/` directory:

| File | Coverage |
|---|---|
| `tests/keyUtils.test.ts` | Shared business logic (search, checkout/return rules, stats) |
| `tests/keysysService.test.ts` | Shared checkout/return operations used by desktop and web |
| `tests/browserApi.test.ts` | Browser API fallbacks |
| `tests/components.test.tsx` | React UI components (StatsBar, KeyTable) |

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Electron + Vite dev server |
| `npm run dev:web` | Start the browser UI at `/KEYSYS/` |
| `npm run build` | Production Electron build |
| `npm run build:web` | Static web build into `dist-web/` |
| `npm run preview` | Preview production Electron build |
| `npm run preview:web` | Preview the static web build |
| `npm run dist` | Build the Windows NSIS installer into `dist/` |
| `npm test` | Run Vitest test suite |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:coverage` | Vitest with V8 coverage |
| `npm run typecheck` | TypeScript validation |

## Features

- **Key Inventory** — Browse and search 600+ key records imported from your inventory report
- **Check Out** — Issue keys with holder name, unit, purpose, and quantity
- **Return** — Accept key returns and restore inventory counts
- **Transaction Log** — Full audit trail of all checkout/return activity
- **Persistent Storage** — Desktop builds save inventory and transactions in the Electron userData folder. The GitHub Pages build stores the same records in the browser.
- **In-app updates** — Installed Windows builds check GitHub Releases and can install a newer version

## Project Structure

```
KEYSYS/
├── key_inventory.json      # Seed inventory data
├── src/
│   ├── main/               # Electron main process + IPC handlers
│   ├── preload/            # Secure context bridge
│   ├── renderer/           # React UI (desktop + web)
│   └── shared/             # Types and business logic
├── tests/                  # Vitest unit & component tests
└── vitest.config.ts
```

## Data & Backups

The app creates a **profile folder** on your machine:

- **Windows:** `%APPDATA%\keysys\profile\`
- **macOS:** `~/Library/Application Support/keysys/profile/`
- **Linux:** `~/.config/keysys/profile/`

```
profile/
├── current/           # Live working data (auto-saved on every change)
│   ├── inventory.json
│   └── transactions.json
└── backups/           # Timestamped snapshots you create with Save Backup
    └── keysys-backup-2026-06-05_14-30-45.json
```

### File Menu

| Action | Shortcut | Description |
|---|---|---|
| **Save Backup** | Ctrl+S | Saves a timestamped snapshot to `backups/` |
| **Restore Backup…** | Ctrl+O | Pick a backup file to restore live data |
| **Open Profile Folder** | — | Opens the profile folder in File Explorer |
| **Help → Check for Updates…** | — | Looks for a newer GitHub Release and offers to install it |

Changes (checkouts, returns, add/remove keys) are saved automatically to `current/`. Use **Save Backup** when you want a restore point before major edits.

## Web version (GitHub Pages)

The browser build is served at [https://sosgit-app.github.io/KEYSYS/](https://sosgit-app.github.io/KEYSYS/).

- First visit seeds inventory from the public `key_inventory.json` in this repository.
- Checkouts, returns, and inventory edits stay in **that browser’s** IndexedDB storage.
- **Save Backup** downloads a JSON snapshot. **Restore Backup** loads a snapshot from another browser or from the desktop app.
- **Export CSV** downloads the current inventory.
- Hand receipts download or open as PDFs in the browser.
- Desktop-only features such as the File menu, profile folder, and in-app updates are replaced with the web controls above.

GitHub Actions (`.github/workflows/pages.yml`) builds and deploys the site on pushes to `main`. If Pages is not enabled yet, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.

## Install and Releases

KEYSYS ships as a Windows NSIS installer (`KEYSYS-Setup-<version>.exe`) on [GitHub Releases](https://github.com/SOSgit-app/KEYSYS/releases). Download the latest installer and run it. The current builds are unsigned, so Windows SmartScreen may warn on first launch.

### Cut a release

1. Merge the work you want to ship, then set `version` in `package.json` (for example `1.0.1`).
2. Commit that bump.
3. Tag the commit with the same version, prefixed with `v`:
   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```
4. GitHub Actions (`.github/workflows/release.yml`) tests, typechecks, builds the NSIS installer, and publishes a GitHub Release for that tag. The release includes the installer, `latest.yml`, and the blockmap that in-app updates need.

The tag must match `package.json` (`v1.0.1` with version `1.0.1`). Do not create the GitHub Release by hand unless you also upload those electron-builder artifacts.

### How updates work

Installed copies use `electron-updater` against GitHub Releases for `SOSgit-app/KEYSYS`.

- On launch, a packaged app checks for a newer release.
- **Help → Check for Updates…** runs the same check on demand.
- If a newer version exists, KEYSYS tells you and offers **Install Update**. The app downloads the installer and restarts to apply it.

Updates only run in the installed Windows app, not in `npm run dev`. The GitHub repository must be public so installed copies can read Releases without a token. Private-repo updates would require putting a GitHub token on every machine, which this app does not do.

## Data Location (legacy)

Older installs may have used `%APPDATA%\keysys\data\` — that data is migrated automatically to `profile/current/` on first launch.
