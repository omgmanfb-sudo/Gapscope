# Gapscope

A day trading scanner, charting and paper trading simulator that runs in the browser on desktop and phone.

**Data sources** (tap the data button in the top bar):
- **Simulated market** (default): made-up tickers, news and halts, playable at up to 60x speed.
- **Alpaca live data**: enter your Alpaca API key ID and secret (paper account keys work). Keys are stored only in your browser.
- **Replay a past day**: plays real 1-minute bars from Alpaca for tickers you choose, second by second.

**Features**
- Scanners: HOD momentum, top gainers, running up, gappers, halts, news. Split view, custom columns and filters, per-scanner sounds.
- Charts: up to 4 linked charts (1m, 5m, 15m, daily), candles, Heikin Ashi, OHLC bars or line; VWAP, EMA 9/20/200, Bollinger Bands, volume, MACD, RSI.
- Chart navigation: drag to scroll back through several days of history and move prices up or down, drag the price axis to stretch it, scroll or pinch to zoom, double-click to reset, drag a chart's handle onto another chart to swap them.
- Charting-platform workflow: searchable Indicators list, remove an indicator from the chart legend, right-click menu (buy or sell limit at a price, add an alert, reset view), intervals from 1 minute to 1 hour plus daily, 1D/5D/All range buttons, mouse-wheel zoom, drag the time axis to stretch bars, crosshair price and time labels, magnet snapping for drawings, Ctrl+Z to undo a drawing.
- Indicator scripts: write your own indicators in a Pine Script v5 style (ta.*, math.*, input.*, plot, plotshape, hline, bgcolor, alertcondition), with examples. if/for blocks and strategies are not supported yet.
- Drawing tools: trend lines, alert price lines, boxes, Fibonacci retracement, measure, eraser.
- Trading: Level 2, time & sales, limit/market/stop orders, automatic stop-loss and profit-target brackets, risk-based share sizing, breakeven stop, custom hotkeys.
- Journal: every closed trade is saved with its chart for review, plus notes and stats.
- Layouts: drag panel edges to resize, presets, and a saved custom layout.
- Optional float data from Alpha Vantage with a free key.

**Install on a phone**: open the site in Safari (iPhone) or Chrome (Android) and use *Add to Home Screen*.

Orders are always paper trades filled inside the app. Not investment advice.
