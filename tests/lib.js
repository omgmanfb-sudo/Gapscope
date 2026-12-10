// Shared helpers for the Gapscope browser tests.
// Serves a folder over http on a free port, opens Chromium, and offers a mock
// Alpaca API so live and replay modes can be tested without real keys or network.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' };

function serve(dir) {
  return new Promise(res => {
    const srv = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(dir, p);
      if (!f.startsWith(dir) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
      if (f.endsWith('index.html')) {
        // Test-only hook: the app keeps its code inside one block, so tests reach its
        // variables through an eval placed at the end of that block. Never shipped.
        // v13 Stage 1 and earlier wrap the code in one block: put the eval inside it.
        // From Stage 2 the code runs in the page's shared scope, so an indirect eval reaches it.
        const html = fs.readFileSync(f, 'utf8'), i = html.lastIndexOf('}\n</script>');
        if (html.includes('<script>\n{') && i > 0) return r.end(html.slice(0, i) + 'window.__ev=s=>eval(s);\n' + html.slice(i));
        const j = html.lastIndexOf('</body>');
        return r.end(html.slice(0, j) + '<script>window.__ev=s=>(0,eval)(s);</script>\n' + html.slice(j));
      }
      fs.createReadStream(f).pipe(r);
    });
    srv.listen(0, '127.0.0.1', () => res({ srv, url: 'http://127.0.0.1:' + srv.address().port + '/' }));
  });
}

// ---- mock Alpaca market data (synthetic, for tests only) ----
const SYMS = ['TSTA', 'TSTB', 'TSTC', 'TSTD'];
const BASE = { TSTA: 4, TSTB: 7.5, TSTC: 12, TSTD: 3.2 };
// Minute bars for one ET trading day, 7:00 to 16:00, with a steady climb so scanners have movers.
function minuteBars(sym, day) {
  const out = []; let px = BASE[sym];
  for (let m = 0; m < 540; m++) {
    const utc = Date.parse(day + 'T12:00:00Z') + m * 60000; // 7:00 ET is 12:00 UTC in winter
    const o = px; px = +(px * (1 + 0.0009 + 0.002 * Math.sin(m / 9))).toFixed(4);
    out.push({ t: new Date(utc).toISOString(), o, h: Math.max(o, px) * 1.001, l: Math.min(o, px) * 0.999, c: px, v: 20000 + (m % 30) * 1500, vw: (o + px) / 2 });
  }
  return out;
}
function dailyBars(sym, day) {
  const out = []; const end = Date.parse(day + 'T05:00:00Z');
  for (let i = 30; i >= 1; i--) { const t = new Date(end - i * 864e5); if (t.getUTCDay() % 6 === 0) continue; const p = BASE[sym] * 0.9; out.push({ t: t.toISOString(), o: p, h: p * 1.03, l: p * 0.97, c: p, v: 3e6 }); }
  return out;
}
function snapshot(sym) {
  const p = BASE[sym] * 1.25;
  return {
    latestTrade: { p, s: 100, t: new Date().toISOString() },
    latestQuote: { bp: p - 0.01, ap: p + 0.01, bs: 3, as: 4 },
    dailyBar: { o: BASE[sym], h: p * 1.01, l: BASE[sym] * 0.98, c: p, v: 4.2e6 },
    prevDailyBar: { o: BASE[sym], h: BASE[sym], l: BASE[sym], c: BASE[sym], v: 2.1e6 },
    minuteBar: { o: p, h: p, l: p, c: p, v: 5000 }
  };
}
// Routes every data.alpaca.markets / api.alpaca.markets request to synthetic answers.
async function mockAlpaca(page, opts = {}) {
  const day = opts.day || '2026-12-04';
  const log = [];
  await page.route(/alpaca\.markets/, async route => {
    const u = new URL(route.request().url()); log.push(u.pathname + u.search);
    const json = b => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
    if (opts.fail) return route.fulfill({ status: 401, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"message":"forbidden"}' });
    const syms = (u.searchParams.get('symbols') || '').split(',').filter(Boolean);
    if (u.pathname.includes('/screener/stocks/movers')) return json({ gainers: SYMS.map(s => ({ symbol: s, percent_change: 25, price: BASE[s] * 1.25 })), losers: [] });
    if (u.pathname.includes('/screener/stocks/most-actives')) return json({ most_actives: SYMS.map(s => ({ symbol: s, volume: 4e6 })) });
    if (u.pathname === '/v2/stocks/snapshots') { const o = {}; syms.filter(s => BASE[s]).forEach(s => o[s] = snapshot(s)); return json(o); }
    if (u.pathname === '/v2/stocks/bars') {
      const tf = u.searchParams.get('timeframe'); const o = {};
      syms.filter(s => BASE[s]).forEach(s => o[s] = tf === '1Day' ? dailyBars(s, day) : minuteBars(s, day));
      return json({ bars: o, next_page_token: null });
    }
    const m = u.pathname.match(/^\/v2\/stocks\/([A-Z.]+)\/bars/);
    if (m) return json({ bars: BASE[m[1]] ? (u.searchParams.get('timeframe') === '1Day' ? dailyBars(m[1], day) : minuteBars(m[1], day)) : [], next_page_token: null });
    if (/\/v2\/stocks\/[A-Z.]+\/trades/.test(u.pathname)) return json({ trades: [], next_page_token: null });
    if (u.pathname.includes('/news')) return json({ news: [{ id: 1, headline: 'Test headline for TSTA', source: 'testwire', created_at: day + 'T13:05:00Z', symbols: ['TSTA'], url: 'https://example.com/a' }], next_page_token: null });
    if (u.pathname.startsWith('/v2/assets')) return json({ symbol: 'TSTA', name: 'Test Company A' });
    return json({});
  });
  // No websocket in tests: replace it with a silent stub so live mode stays on REST polling.
  await page.addInitScript(() => {
    class FakeWS { constructor() { this.readyState = 0; setTimeout(() => this.onclose && this.onclose({}), 10) } send() {} close() {} }
    window.WebSocket = FakeWS;
  });
  return log;
}

async function open(url, opts = {}) {
  const browser = opts.browser || await chromium.launch();
  const ctx = await browser.newContext(opts.phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: opts.w || 1600, height: opts.h || 950 }, deviceScaleFactor: 1 });
  if (opts.storage) await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v)); sessionStorage.setItem('seeded', '1') } }, opts.storage);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_FAILED|net::/.test(m.text())) errors.push('console: ' + m.text()) });
  let alp = null;
  if (opts.mockAlpaca) alp = await mockAlpaca(page, opts.mockAlpaca === true ? {} : opts.mockAlpaca);
  // Block every other outside host so tests never depend on the internet.
  await page.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href) && !/alpaca\.markets/.test(u.href), r => r.abort());
  await page.goto(url + (opts.path || ''));
  await page.waitForTimeout(opts.wait || 1200);
  return { browser, ctx, page, errors, alp, own: !opts.browser };
}

// Counts canvas pixels that differ from the corner colour: a blank chart scores near 0.
async function inkOf(page, sel) {
  return page.evaluate(sel => {
    const c = document.querySelector(sel); if (!c || !c.width) return 0;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const r0 = d[0], g0 = d[1], b0 = d[2]; let n = 0;
    for (let i = 0; i < d.length; i += 16) if (Math.abs(d[i] - r0) + Math.abs(d[i + 1] - g0) + Math.abs(d[i + 2] - b0) > 40) n++;
    return n;
  }, sel);
}

// Runs fn inside the app's scope: ev(page, () => MODE) or ev(page, n => setN(n), 4)
const wrap = (fn, a) => '(' + fn.toString() + ')(' + (a === undefined ? '' : JSON.stringify(a)) + ')';
const ev = (page, fn, a) => page.evaluate(src => window.__ev(src), wrap(fn, a));
const waitFor = (page, fn, opts) => page.waitForFunction(src => window.__ev && window.__ev(src), wrap(fn), opts);
module.exports = { serve, open, mockAlpaca, inkOf, ev, waitFor, SYMS };
