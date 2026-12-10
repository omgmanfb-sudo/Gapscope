# Stage 3 migration and persistence results (PR 1, branch review/stage3-fixes)

This is what happens to saved data when Stage 3 loads. Each item is marked **Tested** (an automated test asserts it), **Inspected** (read in the code, no test asserts it) or **Unverified** (not checked).

Test run: 105 passed, 0 failed, after the round 3 correction batch (88 at `fa7ee9c` in round 2). All tests run in Chromium against a mock Alpaca, with browser storage seeded by the test. No real user's browser data was migrated.

Test locations: `run.js` = tests/run.js, `[migration]` = tests/integrity-migration.js, `[replay]` = tests/integrity-replay.js, `[credentials]` = tests/integrity-credentials.js, `[float]` = tests/integrity-float.js, `[modes]` = tests/integrity-modes.js, `[fields]` = tests/integrity-fields.js, `[clock]` = tests/integrity-clock.js, `[keys]` = tests/integrity-keys.js (round 3).

## Schema 1 to schema 2

Code: data/storage.js:10 (`MIGRATIONS`), :14 (`migrate`). It runs at load, before anything reads storage.

| Result | Evidence |
|---|---|
| `gs_schema` goes from 1 (or missing) to 2 | Tested: [migration] "migration to schema 2 keeps values, keys and settings"; run.js "every saved setting… survives two reloads" (asserts `gs_schema` = "2") |
| Runs once: later loads see schema 2 and skip it | Tested indirectly: the two-reload test sees no other changes. The skip itself is inspected (`if(m.to<=v)continue`). |
| A failed step stops, logs a warning and leaves schema at 1; values already rewritten are safe to rewrite again | Inspected: the float step converts only arrays; the profile step only touches entries without `src`. Not tested. |
| Saved mode keeps its value; `replay` is valid | Inspected: the migration does not touch `gs_mode`. Replay restore is tested in [replay]. |

## Application and chart settings

| Result | Evidence |
|---|---|
| These survive two reloads byte-for-byte, except `gs_oldSeen` and `gs_schema`: scans, scanner configs, colour rules, pins, layouts, chart drawings and alert lines, scripts, chart settings (`gs_cs`), app settings (`gs_ux`), indicators and their settings, custom alerts, alert sound settings, hotkeys, custom timeframes, `gs_watch`, Replay date and tickers | Tested: run.js "every saved setting… survives two reloads" (SAVED fixture, tests/run.js:271) |
| The saved setup is in use after reload (charts shown, theme, time zone, scanner box, hotkey, custom timeframe) | Tested: same test |
| Switching Live, Replay and Demo keeps saved alert rules, alert lines, scanner settings and layouts | Tested: [replay] "switching modes keeps saved alert rules…" |
| A float threshold the user typed survives reload | Tested: [float] "float filter set by the user…" |

## API keys (Alpaca, Finnhub, Alpha Vantage)

| Result | Evidence |
|---|---|
| `gs_akey`, `gs_asec`, `gs_fhkey`, `gs_avkey` survive two reloads unchanged | Tested: run.js two-reload test |
| Migration leaves `gs_akey`, `gs_asec`, `gs_fhkey` unchanged | Tested: [migration] "migration to schema 2 keeps values, keys and settings". `gs_avkey` is not in that fixture; it is covered only by the two-reload test. |
| Keys are never in a backup file | Tested: run.js "backup file holds every saved setting except API keys" (no TEST key strings in the file) |
| Backup import never writes key entries | Inspected: data/backup.js:4 skips `isSecretKey` (storage.js:13). Not tested. |
| A rejected or missing Alpaca check leaves every saved key and every key in use unchanged (Alpaca, Finnhub, Alpha Vantage), whatever optional keys were typed, and the mode stays | Tested: [credentials] "rejected keys while in Live…", "rejected keys when choosing Replay…", "missing keys…"; [keys] "rejected or missing Alpaca keys change no saved or in-use key…" (Live rejected, Replay rejected, missing) |
| The old-data clear never removes API keys | Tested: run.js "old trading data: export is checked…" |
| The secret never shows on the page after a rejected check | Tested: run.js "rejected keys show an error…"; [credentials] Replay test |
| After a passed check with Remember on, all four keys are saved and used; after a reload they are back in use and Live starts | Tested: [keys] "passed check with Remember on…" (data-source.js:26, alpaca-api.js:9 `useKeys`) |
| After a passed check with Remember off, the keys are used this session only: nothing new is written to storage, the saved copies are cleared, and after a reload Live waits for keys (no Demo Data) | Tested: [keys] "passed check with Remember off…" |
| Demo Data: optional keys follow Remember (on saves, off clears the saved copies); Alpaca keys are left alone; the Remember box and optional fields are shown in Demo Data | Tested: [keys] "Demo Data applies the Remember rule…" (data-source.js:17) |
| Forget keys clears every provider key, saved and in use. **Behaviour change:** before round 3 it cleared only the Alpaca keys | Tested: [keys] "Forget keys clears every provider key…" (data-source.js:34) |
| Profile, news and float requests use the keys in use (`live.fh`, `live.av`), not storage, so an unremembered key still works for the session | Tested indirectly: [news] Finnhub tests set the key in use; company-info.js:14, :33, :48, :51. Real Finnhub and Alpha Vantage are not called. |
| Deviation 4 (optional keys saved regardless of the check and Remember) | **Fixed in round 3.** |

## Cached company profiles and float

| Result | Evidence |
|---|---|
| Float `[value, savedTime]` becomes `{v, src:'alphavantage', rt:savedTime}` with no `pt` | Tested: [migration] "migration invents no provider or timestamp" |
| In use, cached float is `cache:alphavantage` with its saved time as `rt` and `pt` null | Tested: same test (Live record) |
| Profiles without a source get `src:'cache:unknown'` and `rt:null`; saved time `at` kept; values unchanged | Tested: [migration] "migration to schema 2…" and "migration invents no provider…" |
| In use, a migrated profile is `cache:unknown`, both times null, and shows "source unknown · age unknown" | Tested: [migration] "migration invents no provider…" |
| Migrated profile's `at` shown as "saved on" | Tested: [migration] "migrated profile shows its preserved save time as saved on…": the tag reads "source unknown · age unknown · saved on <date>", source stays `cache:unknown`, retrieval time unknown, and the saved entry is unchanged (acceptance item 45) |
| Restored float and profile go through setF | Tested: [fields] "every tracked field matches its record…"; code company-info.js:11, :47 |
| A new float from Alpha Vantage is saved as `{v, src:'alphavantage', rt}` | Inspected: company-info.js:49 `saveFloat`. The consistency test calls it but does not read back the saved cache. Real Alpha Vantage replies are unverified. |
| A new profile is saved with `src` (the providers that answered), `rt` and `at` | Inspected: company-info.js:22. Not tested: there is no Finnhub or Alpha Vantage profile mock. |
| Migrated caches survive later reloads | Inspected: the migration is skipped once schema is 2, and the cache keys are not rewritten. Not tested with a reload. |

## Backup export and schema 1 import

| Result | Evidence |
|---|---|
| Export includes every saved setting except API keys, plus `schema: 2` and `gs_schema` "2" | Tested: run.js "backup file holds every saved setting except API keys" |
| A schema 1 backup imports, then is migrated on reload (float converted, theme kept) | Tested: [migration] "a schema 1 backup imports and is migrated" |
| A backup from a newer schema is refused | Inspected: backup.js:4. Not tested. |

## Old paper-trading records and archive

| Result | Evidence |
|---|---|
| `gs_journal` and `gs_liveAcct` survive two reloads unchanged | Tested: run.js two-reload test |
| Archive export is checked (counts, records, settings, hotkeys, no API keys); nothing cleared without two clicks; unrelated settings and keys kept | Tested: run.js "old trading data: export is checked, nothing cleared without confirmation" |
| Closing the old-data dialog keeps everything | Tested: run.js "closing the old-data dialog keeps everything" |
| Neither the migration nor mode switches touch the archive | Inspected: storage.js:10 only touches `flt` and `prof`; app-state.js:19 clears memory, never storage. Also covered by the two-reload test. |

## Genuine zero values

| Result | Evidence |
|---|---|
| A saved float of 0 stays 0 through migration and shows "0.0M" with status ok | Tested: [migration] "a genuine historical zero survives migration" |
| A profile `sharesOut` of 0 and a custom-alert value of 0 stay 0 | Tested: same test |
| A Live day volume of 0 shows "0", not N/A | Tested: [fields] "zero versus unknown…" |

## Behaviour across reloads

| Result | Evidence |
|---|---|
| Settings, keys and old records survive two reloads | Tested: run.js two-reload test |
| Replay restores on reload with saved keys; without keys it waits and keeps the selection; with now-rejected keys or no bars it stays in Replay with an error | Tested: [replay] three restore tests |
| Live saved without keys reloads into Live, waiting for keys | Tested: [modes] "Live saved without keys…" |
| A saved float threshold stays the user's own after reload | Tested: [float] |
| Calendar cache reused on the same day | Tested: [clock] "clock is asked even when the calendar comes from the saved cache" |
| Calendar cache for a new day | Inspected: the cache key includes the day. Not tested. |
| Service worker update from `gapscope-v13-3` to `gapscope-v13-3r2` (round 3 adds components/empty-state.js) | Inspected: cache name bumped and the file is in SHELL (run.js offline-cache test checks the list). Not tested in a browser upgrade. |

## Unverified

- Real users' saved data beyond the fixtures, for example damaged JSON or unusual entry shapes.
- A reload partway through a migration.
- Real Finnhub and Alpha Vantage replies being saved as caches.
- Upgrading from a browser that has an earlier Stage 3 build cached.
