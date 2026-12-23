# KEYSYS — Key Checkout & Tracking System

Air Force–themed Electron desktop application for managing facility key inventory, checkouts, and returns.

## Prerequisites

- Node.js 20+
- npm 10+

## Quick Start

```bash
# Install dependencies
npm install

# Launch the app in development mode
npm run dev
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
| `tests/components.test.tsx` | React UI components (StatsBar, KeyTable) |

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Electron + Vite dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview production build |
| `npm test` | Run Vitest test suite |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:coverage` | Vitest with V8 coverage |
| `npm run typecheck` | TypeScript validation |

## Features

- **Key Inventory** — Browse and search 600+ key records imported from your inventory report
- **Check Out** — Issue keys with holder name, unit, purpose, and quantity
- **Return** — Accept key returns and restore inventory counts
- **Transaction Log** — Full audit trail of all checkout/return activity
- **Persistent Storage** — Inventory and transactions saved locally via Electron userData

## Project Structure

```
KEYSYS/
├── key_inventory.json      # Seed inventory data
├── src/
│   ├── main/               # Electron main process + IPC handlers
│   ├── preload/            # Secure context bridge
│   ├── renderer/           # React UI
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

Changes (checkouts, returns, add/remove keys) are saved automatically to `current/`. Use **Save Backup** when you want a restore point before major edits.

## Data Location (legacy)

Older installs may have used `%APPDATA%\keysys\data\` — that data is migrated automatically to `profile/current/` on first launch.
