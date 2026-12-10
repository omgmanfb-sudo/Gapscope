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

Aim for fewer review rounds, not fewer checks.

- Work in stages. Explain architecture changes before making them.
- Run `node tests/run.js` after every stage. The scanner, chart, indicator, alert and replay tests must keep passing.
- Production is `main` (GitHub Pages). Do all work on a separate branch, opened as a pull request.

### 1. One implementation batch per scope

- Inspect the relevant code and the agreed baseline before changing anything.
- Put all approved changes for a scope into one batch. Make no unapproved scope changes, and keep behaviour outside the scope unchanged.
- Work incrementally, running the relevant tests after each logical change.

### 2. Self-review before handoff

- Run the complete test suite and read the complete diff, not just the file summary.
- Check initialisation, persistence, migration, caching, error handling and reload behaviour.
- Look for direct writes that bypass `setF`, stale asynchronous updates, data loss, wrong provenance and silent fallbacks.
- Check the 300-line limit, load order in `index.html`, the `sw.js` offline list and cache name, and compatibility with saved data.
- Do not call a requirement satisfied without both implementation and test evidence. A passing test name is not proof on its own.

### 3. One complete review package

Ask for review only when the package is complete, and send it in one message:

- baseline and implementation commit hashes
- complete diff and changed-file list
- full test log
- regression comparison against the baseline (`tests/compare.js`)
- acceptance-criteria checklist mapped to implementation files and tests
- migration and persistence results, where relevant
- known limitations and outstanding external validation
- whether anything was merged or deployed

### 4. One consolidated correction batch

- Address all review findings together where practical.
- If a finding seems wrong, explain why with specific code and test evidence. Never ignore it silently.
- Rerun the complete test suite, then send a short delta report with the updated evidence package.

### 5. Approval gates

- Never merge without the owner's explicit approval.
- Never deploy without a separate explicit approval. Merge approval does not imply deployment approval.
- Deploying means pushing to `main` (GitHub Pages). Bump the cache name in `sw.js` for every deployed change.

### 6. Honest validation

- Keep automated mock tests separate from real-provider validation. The tests use a mock Alpaca.
- Never claim a real API, provider, feed or production environment was verified when only mocks were used.
- Record unresolved limitations as open. Never treat them as passed.

### 7. Efficient verification and review

Keep the full quality standard while avoiding repeated work. The aim is less duplicated effort and fewer review cycles, never less verification.

- Use risk-based verification. Give the deepest scrutiny to credentials, persistence, migration, data integrity, provenance and asynchronous behaviour.
- Testing follows section 1 (targeted tests after each change) and section 2 (full suite and regression comparison before handoff). The acceptance matrix in section 3 maps every criterion to implementation files, exact test names and results, and marks each one tested, inspected, partially implemented or unverified.
- For a correction review, inspect the complete updated diff. Review changed code and its dependencies in detail, and reuse earlier evidence where the implementation under it has not changed.
- Do not repeat checks for no reason, but rerun any check a change could affect.
- Run independent work in parallel where it is safe, and coordinate changes to shared files.
- Never reduce required testing, omit evidence, weaken acceptance criteria or bypass approval gates to save time.
