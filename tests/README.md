# Gapscope tests

Browser regression tests that run the real app in headless Chromium (Playwright).
They need no API keys and no internet: live and replay modes use a mock Alpaca
server with made-up tickers (TSTA to TSTD), and every other outside host is blocked.

    node tests/run.js                    # test this folder
    node tests/run.js /path/to/checkout  # test another copy, e.g. the release-v12 branch
    node tests/run.js --only=scanner,chart
    node tests/run.js --skip=trading

Groups: load, scanner, chart, indicator, alert, replay, live, settings, saved, popout, files, layout, phone, notrading.

The test server adds one line to index.html as it serves it (`window.__ev`), so tests can
read the app's internal state. That line is never part of the deployed app.

Refactor checks:

    node tests/compare.js <before-folder> <after-folder>   # screenshots, page text, backup, names, listeners, console
    node tests/line-check.js <old index.html> <new-folder>  # every CSS and JS line moved, none changed
