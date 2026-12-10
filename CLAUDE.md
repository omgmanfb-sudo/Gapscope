# Gapscope rules

## Code organisation (set by the owner, 2026-12-10)

Keep the app organised so a beginner can read it.

- **Screens go in `pages/`.** Each screen or main panel (scanners, charts, research, settings dialogs) is a page.
- **Shared pieces go in `components/`.** Anything used by more than one page.
- **Saving and loading goes in `data/`.** Browser storage, backups and migrations, and calls to Alpaca, Finnhub and other providers.
- **One job per file.**
- **No file over 300 lines.**
- **Before writing anything new, check if it already exists**, and reuse or extend it.
- **Reorganise one folder at a time** (for example `data/`, then `components/`, then `pages/`), without changing what the app does. The full test suite must pass after each folder, and each folder is its own commit.

## How the files fit together

- `index.html` holds the page head, all screen and dialog markup, and the list of files in load order.
- Files load with plain `<script src>` tags, one after another, in the order listed in `index.html`. They share one scope: a name declared at the top of one file can be used by files loaded after it. There are no imports, exports or build step.
- Order matters. Code that runs while the page loads can only use names from files listed above it. Functions called later (from clicks or the redraw loop) can live anywhere.
- Folders: `data/` (storage, backups, Demo Data, Alpaca, Finnhub, Alpha Vantage, Replay), `components/` (shared pieces such as charts, indicators, alerts, hotkeys), `pages/` (screens and dialogs), `app/` (the redraw loop and start-up), `styles/` (CSS, numbered in cascade order).
- When adding a file, add it to `index.html` in the right place and to the `SHELL` list in `sw.js`. A test checks both and the 300-line limit.
- Before/after checks for refactors: `node tests/compare.js <old-folder> <new-folder>` and `node tests/line-check.js <old index.html> <new-folder>`.

## Product rules (v13)

- Gapscope is a scanner-first market research workstation. No paper trading, order execution or broker credentials.
- Live, Replay and Demo Data stay clearly separate. A failed live connection shows an error; it never switches to Demo Data silently.
- Unsupported or missing data shows N/A, never zero or an invented value. Show source, retrieval time and status for important fields.
- API keys stay in browser storage. Never put them in backups, logs, error messages, the repo or notes.
- No paid APIs, subscriptions, backend server or new dependencies without the owner's approval.
- Emulate features of Day Trade Dash, TradingView and Vela in Gapscope's own design; never copy their look or branding.

## Working process

- Work in stages. Each stage ends with a commit, a deploy, and a report: what changed, retained, removed, tests run, results, known limitations, remaining work.
- Run `node tests/run.js` after every stage; scanner, chart, indicator, alert and replay tests must keep passing.
- Explain architecture changes before making them.
- Deploy: push to `main` (GitHub Pages), and bump the cache name in `sw.js`.
