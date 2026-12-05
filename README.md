# Gapscope

A day trading scanner, charting and paper trading simulator that runs in the browser on desktop and phone.

**Data sources** (tap the data button in the top bar):
- **Simulated market** (default): made-up tickers, news and halts, playable at up to 60x speed.
- **Alpaca live data**: enter your Alpaca API key ID and secret (paper account keys work). Keys are stored only in your browser.
- **Replay a past day**: plays real 1-minute bars from Alpaca for tickers you choose, second by second.

**Features**
- Scanners: HOD momentum, top gainers, low float gainers, running up, running down, gappers, 5 pillars scan, 5 pillar alerts, halts, news. Up to 4 scanners at once, an alert-type column, colored cells, custom columns and filters, per-scanner sounds.
- Scanner customisation: build your own scanners from any conditions (with starter templates and a live match preview); each scanner has its own filters, rows, run time window, columns (choose and reorder from 23, including a trend sparkline, distance from VWAP, high-of-day age, pre-market high and volume, ATR), sort, text size, alert mode, cooldown and ringtone. Color rules, pin or hide stocks (right-click or press and hold), a scanner log of every stock caught today, and link groups so a scanner can drive only certain charts.
- Settings (top bar): trading defaults and quick share buttons, which trade buttons and rows show, large-order confirmation; practice account starting equity, margin, commissions and daily limits (max loss lockout, max trades, max position, max order value); Level 2 and time & sales rows, sizes, colors and filters; quote panel sections and their order; theme, accent and up/down colors, font, list text size, header items, alerts list; download and load a settings backup file (API keys are left out).
- Alerts: per-alert on/off, 13 sounds including a voice that reads the alert, volume up to 200%, custom alerts (price, change, 5 min move, relative volume, volume, float), desktop pop-up notifications, and alerts keep working in a background tab.
- Time zones: show times in any of 20 zones; world trading session bands (Asia, London, New York); option to hide pre-market and after hours.
- Stock quote panel: today's stats, range, five pillars, headlines, company profile (with an optional free Finnhub or Alpha Vantage key) and SEC filings link.
- Momentum desk layout with 4 charts (10s, 1m, 5m, daily), 3 scanners and the quote panel. Any panel can pop out into its own window for a second monitor.
- Type anywhere to pick a symbol. Trading hotkeys use Shift (Shift+B buy, Shift+S sell) and can be changed.
- Chart settings: candle colors, hollow candles, log or percent scale, grid, crosshair, countdown to bar close, watermark, session shading, smooth zoom, momentum scrolling and more.
- Charts: up to 8 linked charts in 13 arrangements; any interval from 5 seconds to hours (add your own, star favorites), and daily, candles, Heikin Ashi, OHLC bars or line; VWAP, EMA 9/20/200, Bollinger Bands, volume, MACD, RSI.
- Values on the chart: volume and its 20-bar average with a scale; small colored value tags at each indicator's price on the scale (scale numbers under a tag are hidden so nothing overlaps) for VWAP, EMAs, Bollinger Bands, MACD, RSI and script plots; press and hold (mouse or finger) to see a data box with every price and indicator value for that bar.
- Indicator settings: every built-in indicator has Inputs, Style and Visibility settings (lengths, source, moving average type, colors, line width and style, levels, and where its values show). Open them from the gear next to an indicator's name on the chart or in the Indicators list.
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
