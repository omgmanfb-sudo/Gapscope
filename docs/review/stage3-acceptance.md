# Stage 3 acceptance checklist (PR 1, branch review/stage3-fixes)

Each Rev 10 criterion, plus the round 2 findings, mapped to the code that implements it and the tests that cover it. Every row was checked against the code and the test body, not only the test name.

- Baseline: Stage 2, `a08d5c6`.
- Code: `0eef244`, `611d0de` (on main), plus `2b43ddf`…`fa7ee9c` (round 2) and the final correction batch on this branch (round 3, after `c728ef0`).
- Tests: 105 passed, 0 failed after round 3 (`review/stage3-r3/test-run.txt` in project files). All tests use a mock Alpaca (and, for news, a mock Finnhub), so nothing here is validated against the real services.

**Status:** Met = implemented and the test checks it. Met (inspected) = implemented, but no test asserts this exact point. Partial = only part is done. Not met. Superseded = replaced by an owner decision.

Test names are abbreviated; the file is in brackets (`[keys]`, `[empty]` and `[display]` are new in round 3). `run.js` = tests/run.js; `[x]` = tests/integrity-x.js.

## Field records and write path

| # | Criterion | Implementation | Tests | Status and evidence |
|---|---|---|---|---|
| 1 | Record {v, src, pt, rt, st, why, err} for each tracked field | data/field-meta.js:18 `setF`, :24 `failF`, :44 `initFields` | "every tracked field matches its record…" [fields] | Met. Value and record are equal for every stock in Demo, Live and Replay. |
| 2 | setF/failF are the only writers; a direct write fails a test | field-meta.js; every write site uses setF | same test: static scan of data/, components/, pages/, app/, and of field-meta.js itself | Met. The scan covers any variable, bracket writes, ++/-- and list pushes. Exception: `alc.vol` (alert volume). |
| 3 | Initialisation through setF | field-meta.js:44; callers alpaca-live.js:8, demo-market.js:36, replay.js:9 | "new stocks are set up through setF…" [fields] | Met. Records start pending; an older session gets null. |
| 4 | setF/failF refuse an older or missing session | field-meta.js:19, :25 | "writes from an older session are refused…" [fields]; "switching modes with a slow reply…" [replay] | Met. |
| 5 | Tracked list includes halt, profile, news items | TRACKED (field-meta.js:11) adds `cat`; profile and news on holders (company-info.js:11, :28) | [fields], [news] | Met. Profile and news use per-symbol holders, not stock fields. Replay `rnews` is checked in Replay only. |
| 6 | Derived values N/A when an input is not ok | stock-helpers.js:3 `rvol`, `chg`; freshness.js `scanVal`, `chgU`, `rvolU` | "zero versus unknown…" [fields] | Met. Covers change and gap. From-VWAP and 1m/5m are guarded by `usableAll` before ranking (inspected). |
| 7 | Looked-up symbol gets values | pages/symbol-search.js:7 passes the session | "a symbol looked up in Live gets its values…" [fields] | Met. Fixed in round 2; the test failed before the fix. |
| 8 | Daily-bar fields use the daily bar time | alpaca-live.js:11 `applySnap` | "snapshot daily-bar values carry the daily bar time…" [fields] | Met. Tested with the bar time present and absent. |

## Mode, status and restore

| # | Criterion | Implementation | Tests | Status and evidence |
|---|---|---|---|---|
| 9 | Mode badge separate from connection status | pages/mode-status.js:8 `renderConn` | "mode badge stays the same while the status changes" [modes] | Met. |
| 10 | No failure changes the mode or brings Demo Data | app-state.js:19 `enterMode`; no failure path calls newDay | [modes] network down, 406, partial; [credentials] post-validation failures; [replay] restore errors | Met. |
| 11 | Data source: missing or rejected keys keep the mode; switch only after keys pass | pages/data-source.js:18 (missing), :24–26 (check, then `useKeys`); alpaca-api.js candidate creds | run.js "rejected keys show an error…" (unchanged); [credentials] 6 tests; [keys] "rejected or missing Alpaca keys change no saved or in-use key…" | Met. Rev 10 said "save the mode at once"; the owner chose "switch only after keys pass" (Superseded). |
| 12 | Live saved without keys: Live, waiting for keys | app/start.js:16; alpaca-live.js:136 `liveWaiting` | "Live saved without keys…" [modes] | Met. |
| 13 | Replay restore with keys, without keys, bad keys or no bars | app/start.js:16; replay.js:19 `startReplay`, :60 `replayWaiting` | [replay] three restore tests; [credentials] "valid keys but no Replay bars" | Met. |
| 14 | Mode start clears only temporary state | app-state.js:19 | "switching modes with a slow reply…", "switching modes keeps saved alert rules…" [replay] | Met. Clearing the news, metric and profile caches is inspected, not asserted. |
| 15 | Partial failures: each part has its own state | alpaca-api.js `setPart`, PART_NAMES; parts movers, actives, quotes, stream, news, calendar, clock, bars | [modes] "only … fails", "snapshots, news and calendar failures…"; [clock] | Met. |
| 16 | Empty state with reason and an "Open Data source" button in scanners, charts and quote panel | mode-status.js:18 `noDataMsg` (scanners); global `#connBar`; components/empty-state.js:8 `emptyWhy`, :13 `emptyHtml`, :15 `chartEmpty`; chart-draw.js:5, :7, :10; quote-panel.js:28, :40 (`qwarn`); app/loop.js:25; data-source.js:8 (button listeners on `#charts` and `#info`, so pop-outs work); alpaca-live.js:87, :89 (`barsErr`) | [modes] "Live saved without keys"; [empty] 6 tests: waiting for keys, initial Live failure, failed chart bars, later failure and recovery, failed Replay load, none in Demo or healthy Live | Met. Full empty state when there is nothing to draw; when data exists and the connection fails later, the chart and quote panel keep the last values and add a notice with the reason and the button. Demo Data never shows one. |
| 17 | SIP/IEX in badge and sources; SIP→IEX fallback shown | mode-status.js `modeLabel`; replay.js `replayFeed` | "SIP and IEX labels follow the feed actually used" [replay] | Met. |

## Fallback symbols and scanners

| # | Criterion | Implementation | Tests | Status and evidence |
|---|---|---|---|---|
| 18 | Origin per live stock; only movers or actives are ranked | alpaca-live.js:32 `pollScan`; stock-helpers.js:11 `scanUniverse`; freshness.js:37 `usableAll` | "fallback symbols are labelled and never ranked…" [modes] | Met. No rows, log, HOD rows or alerts from fallback symbols. |
| 19 | Banners for failed sources | mode-status.js:22 `scanBanner` | [modes] "only … fails" (banner text), fallback test | Met. |
| 20 | Unknown sorts last both ways; conditions on unknown fail | scanners.js:86 `sortBy`; `ge`/`le`; `condOk` via `scanVal` | "zero versus unknown…" [fields] | Met. |
| 21 | Pillars with unknown inputs: not met, shown as unknown | scanners.js:62 `pillarsU`; quote-panel.js:59 `pillarsHtml` ("?") | [float] asserts the float pillar is null; [display] "unknown pillar inputs show ?…" | Met. The chart header shows "? Float <10M" with an "Unknown…" tooltip, never ✓. |
| 22 | Float filter, option B (round 2) | scanners.js:51 `floatPass`, :52, :59 | [float] 4 tests | Met. Exactly 20M now fails (Stage 2 let it pass), per the owner's wording. |
| 23 | Halts N/A in Live and Replay, Demo values in Demo | alpaca-live.js:9, replay.js:17 `unsupF`; price-ticks.js:24 | "halt status…" [freshness] | Met. |

## Freshness

| # | Criterion | Implementation | Tests | Status and evidence |
|---|---|---|---|---|
| 24 | Streamed price: trade time, 2 min | freshness.js:12 `freshOf` | "streamed price…" [freshness] | Met. |
| 25 | Snapshot-only price: retrieval time, 45 s, "Stale · retrieved …" | freshOf | "snapshot-only price…" [freshness]; [display] "snapshot-only price past 45 s reads Stale · retrieved … ago" | Met. The label and the tag text are asserted. |
| 26 | Quote 30 s; "Regular session closed · last trade at"; no plain "Closed" | freshOf | "stale quote, regular-session-closed wording…" [freshness] | Met. |
| 27 | Open, high, low, volume follow the price rule | freshOf | "stale price or volume never qualifies…" [freshness]; [display] "open, high and low follow the price freshness rule" | Met. Open, high and low get the price's state and label, fresh and stale, and their usability follows it. |
| 28 | Float 30 d, profile 7 d, news list 5 min | freshOf | [migration] profile "source unknown · age unknown"; [display] "float 30 days, profile 7 days and news list 5 minutes age to stale…" | Met. Each is fresh just inside its window and stale just outside, with "Stale · retrieved <date>" or "List stale · retrieved <time>"; a stale float is not usable. |
| 29 | Stale never qualifies, stays visible when pinned | freshness.js:34 `usable`; mode-status.js `staleTag` | "stale price or volume never qualifies…" [freshness] | Met. |
| 30 | Previous-day values: valid when dated the previous trading day; older not usable; no calendar → "calendar not confirmed" | freshOf (prev, avg) | "previous-day values…" [freshness]; [display] "previous-day values say calendar not confirmed…" | Met. With the calendar request failing, prev and avg are valid with "calendar not confirmed" in the tag. |
| 31 | Failed refresh keeps value and times; fresh inside the window; error apart | field-meta.js:24 `failF`; freshness.js:46 `tagF` | "failed refresh keeps the value…" [freshness]; [news] partial failure | Met. |
| 32 | Initial failure: N/A with the reason | failF | "initial fetch failure…" [freshness] | Met. |
| 33 | Replay freshness on the replay clock; rt is wall clock | freshOf (replay); replay.js:9 | "Replay freshness follows the replay clock…" [replay] | Met. |

## Calendar and clock

| # | Criterion | Implementation | Tests | Status and evidence |
|---|---|---|---|---|
| 34 | Calendar: regular open and close only, holidays, early closes; session fields ignored; cached for the day | market-calendar.js:11 `loadCalendar` | "calendar: holidays and early closes…" [freshness]; "clock is asked even when…" [clock] (cache) | Met. |
| 35 | Clock for current status, timestamp, next open and close | market-calendar.js:25 `loadClock`, :34 `clockOpen`, :41 `regularOpen`; quote-panel.js:24 `sessNote` | [clock] 6 tests | Met (round 2). |
| 36 | Calendar failure never blocks data; "Market hours unknown" | regularOpen, sessNote | "calendar failure does not block quotes…" [modes] (calendar and clock both failing); [clock] "calendar fails, clock works" | Met. If only the calendar fails, Live shows the clock's status instead of "Market hours unknown". That follows finding 5. |
| 37 | Extended hours "times not confirmed" | sessNote | [freshness], [clock] | Met. |

## Provenance, news and N/A

| # | Criterion | Implementation | Tests | Status and evidence |
|---|---|---|---|---|
| 38 | Source tags (source, provider time, retrieved, status, refresh failure) on key fields | freshness.js:46 `tagF`; used in quote-panel.js, chart-header.js:7, tape.js:4 | "failed refresh…" (tag text), "initial fetch failure" (cell title) [freshness] | Met. |
| 39 | Headline provenance: provider, publisher, published, retrieved | field-meta.js:41 `mkHead`; alpaca-live.js:56 `pollNews`; company-info.js:28 `fetchNews`; replay.js:66 `replayHeads`; demo-market.js:33 | [news] 6 tests | Met (round 2). |
| 40 | Replay news hidden until published | quote-panel.js (filter by `t`); price-ticks.js (`newsDone`) | "Replay headlines…" [news]; "Replay freshness…" [replay] | Met. |
| 41 | Unknown is null and shows N/A; genuine 0 shows 0 | components/helpers.js:10 `NA`; scanner-fields.js | "zero versus unknown…" [fields]; "a genuine historical zero survives migration" [migration] | Met. |
| 42 | No previous close: open never used | applySnap | "zero versus unknown…" [fields] | Met. |
| 43 | Volume vs yesterday: rename only, formula unchanged | stock-helpers.js:3; scanner-fields.js:22 | "Volume vs yesterday…" [fields]; compare.js (Demo values identical) | Met. Early closes are not reflected, as approved. |

## Migration, persistence and files

| # | Criterion | Implementation | Tests | Status and evidence |
|---|---|---|---|---|
| 44 | Schema 2 migration keeps everything; invents no provenance; keeps zeros; backups carry the schema | data/storage.js:10, :14; data/backup.js | [migration] 4 tests; run.js saved tests | Met. Details in stage3-migration.md. |
| 45 | Migrated profile's saved time shown as "saved on" | `at` kept in the cache (storage.js); freshness.js:12 `savedOn`, :24 label, :51 tooltip | [migration] "migrated profile shows its preserved save time as saved on…" | Met. The quote panel shows "source unknown · age unknown · saved on <date>"; the tooltip has "Source: cache:unknown", "Retrieved: unknown" and "Saved on". The saved data is unchanged. |
| 46 | New files added to index.html and the sw.js SHELL; cache bumped; no file over 300 lines | index.html, sw.js (`gapscope-v13-3r2`; new components/empty-state.js) | run.js "offline cache lists every file…"; [index] "each Stage 3 test file is under 300 lines" | Met. |
| 47 | All 28 original tests pass, scanner/chart/indicator/alert/replay included | tests/run.js | full run: 105 passed | Met. Only original-test changes: the two schema 2 assertions. |

## Open items

- **Round 3 closed:** 16 (empty states), 45 ("saved on"), and the inspected-only items 21, 25, 27, 28 and 30 now have tests. Provider-key persistence (deviation 4) is fixed; see stage3-migration.md.
- **Still inspected only:** 6 (from-VWAP and 1m/5m guards), 14 (clearing the news, metric and profile caches).
- **Superseded (11):** "save the mode at once" was replaced by the owner's decision to switch only after the keys pass.
- **Deviations** listed in the round 2 response still stand, except optional keys (fixed in round 3): 20M boundary, IEX key check, restore with now-rejected keys, `cat`/`rnews` fields, clock gaps, news before stocks load, streamed high/low.
- **Needs real Alpaca:** calendar, clock, snapshots, stream, news, rejected-key status codes, SIP fallback.
