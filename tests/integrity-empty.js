// Stage 3 final correction, criterion 16: chart and quote panel empty states. When Live or Replay has
// nothing to show they give the real mode and connection reason and an "Open Data source" button; normal
// drawing is kept when data is available; Demo Data never shows one. Mock Alpaca only.
const { open, ev, waitFor, inkOf } = require('./lib');
const { KEYS, live, noDemo, done } = require('./integrity-common');

module.exports = (test, assert) => {
  const panels = page => ev(page, () => {
    const vis = el => !!el && !el.hidden && el.offsetParent !== null;
    const ch = [...document.querySelectorAll('#charts .cw')].find(w => !w.hidden && w.offsetParent);
    const ce = ch && ch.querySelector('.cempty'), qe = document.querySelector('#info > .empty-st');
    return { mode: MODE, st: conn.state, chart: vis(ce) ? ce.textContent : '', mini: !!(ce && ce.classList.contains('mini')),
      chartBtn: !!(vis(ce) && ce.querySelector('[data-open-ds]')), quote: qe && qe.offsetParent ? qe.textContent : '',
      quoteBtn: !!(qe && qe.querySelector('[data-open-ds]')), qwarn: !!document.querySelector('#info .qwarn'), px: !!document.querySelector('#iPx') };
  });
  // the button in each panel opens the Data source dialog, and changes nothing else
  const opensDialog = async (page, where) => {
    await ev(page, () => showDlg('set', false));
    const before = await ev(page, () => MODE);
    await page.click(where + ' [data-open-ds]');
    const r = await ev(page, () => ({ open: !document.querySelector('#set').hidden, mode: MODE }));
    await ev(page, () => showDlg('set', false));
    return r.open && r.mode === before;
  };

  test('integrity', 'empty states: Live without keys shows "Waiting for keys" in charts and quote panel, buttons open Data source', async ({ url }) => {
    const s = await open(url, { storage: { gs_mode: '"live"' }, mockAlpaca: true, wait: 1800 });
    try {
      const r = await panels(s.page);
      assert(r.mode === 'live' && r.st === 'waiting', JSON.stringify(r));
      assert(/^Live \(IEX\) · Waiting for keys/.test(r.chart) && r.chartBtn && !r.mini, 'chart: ' + JSON.stringify(r));
      assert(/^Live \(IEX\) · Waiting for keys/.test(r.quote) && r.quoteBtn, 'quote panel: ' + JSON.stringify(r));
      assert(await noDemo(s.page) === 0, 'Demo Data appeared');
      assert(await opensDialog(s.page, '#charts'), 'chart button did not open Data source');
      assert(await opensDialog(s.page, '#info'), 'quote panel button did not open Data source');
      assert(!s.errors.length, s.errors.join('\n'));
    } finally { await done(s) }
  });

  test('integrity', 'empty states: initial Live failure gives the real error in both panels, no values or Demo Data', async ({ url }) => {
    const s = await open(url, { storage: { ...KEYS, gs_mode: '"live"' }, mockAlpaca: { failOn: w => w === 'snapshots' || w === 'bars' }, wait: 3000 });
    try {
      const r = await panels(s.page);
      assert(r.mode === 'live' && r.st === 'error', JSON.stringify(r));
      assert(/^Live \(IEX\) · Error: /.test(r.chart) && r.chartBtn && !r.mini, 'chart: ' + JSON.stringify(r));
      assert(/^Live \(IEX\) · Error: /.test(r.quote) || (r.qwarn && r.px), 'quote panel: ' + JSON.stringify(r));
      const q = await ev(s.page, () => document.querySelector('#info').textContent);
      assert(/Error: /.test(q) && /Open Data source/.test(q), 'quote panel gives no reason: ' + q.slice(0, 200));
      assert(await noDemo(s.page) === 0, 'Demo Data appeared');
      assert(await opensDialog(s.page, '#charts') && await opensDialog(s.page, '#info'), 'buttons did not open Data source');
    } finally { await done(s) }
  });

  test('integrity', 'empty states: a failed chart-bar fetch says so in the chart; quote panel renders normally', async ({ url }) => {
    const s = await open(url, { storage: KEYS, mockAlpaca: { failOn: w => w === 'bars' } });
    try {
      await live(s.page);
      await waitFor(s.page, () => sel && bySym(sel) && bySym(sel).barsErr, { timeout: 6000 });
      await s.page.waitForTimeout(700);
      const r = await panels(s.page);
      assert(/^Live \(IEX\) · Chart bars unavailable: /.test(r.chart) && r.chartBtn, 'chart: ' + JSON.stringify(r));
      assert(!r.quote && !r.qwarn && r.px, 'quote panel should render normally: ' + JSON.stringify(r));
    } finally { await done(s) }
  });

  test('integrity', 'empty states: a later Live failure keeps the drawn chart and quote values, adds the reason, then clears on recovery', async ({ url }) => {
    let failing = false;
    const s = await open(url, { storage: KEYS, mockAlpaca: { failOn: w => failing && w === 'snapshots' } });
    try {
      await live(s.page);
      await waitFor(s.page, () => sel && bySym(sel) && bySym(sel).bars.length, { timeout: 6000 });
      await s.page.waitForTimeout(700);
      let r = await panels(s.page);
      assert(!r.chart && !r.quote && !r.qwarn && r.px, 'empty state shown while data is fine: ' + JSON.stringify(r));
      const ink0 = await inkOf(s.page, '#charts .cw canvas');
      failing = true; await ev(s.page, () => pollScan()); await s.page.waitForTimeout(1500);
      r = await panels(s.page);
      assert(r.st === 'error' && r.mini && /^Live \(IEX\) · Error: .*last bars received/.test(r.chart) && r.chartBtn, 'chart notice: ' + JSON.stringify(r));
      assert(r.qwarn && r.px && r.quoteBtn === false, 'quote panel should keep values with a warning: ' + JSON.stringify(r));
      const qb = await ev(s.page, () => !!document.querySelector('#info .qwarn [data-open-ds]'));
      assert(qb, 'quote warning has no Open Data source button');
      const top = await ev(s.page, () => document.querySelector('#info .qwarn').getBoundingClientRect().top < document.querySelector('#info .ihd').getBoundingClientRect().top);
      assert(top, 'quote warning is not above the company header');
      const ink1 = await inkOf(s.page, '#charts .cw canvas');
      assert(ink1 > ink0 * 0.5, 'chart stopped drawing: ' + ink0 + ' -> ' + ink1);
      assert(await opensDialog(s.page, '#charts') && await opensDialog(s.page, '#info .qwarn'), 'buttons did not open Data source');
      failing = false; await ev(s.page, () => pollScan()); await s.page.waitForTimeout(1500);
      r = await panels(s.page);
      assert(r.st !== 'error' && !r.chart && !r.qwarn, 'notices stayed after recovery: ' + JSON.stringify(r));
    } finally { await done(s) }
  });

  test('integrity', 'empty states: failed Replay load names Replay and the error in both panels', async ({ url }) => {
    const REP = { ...KEYS, gs_mode: '"replay"', gs_rDate: '"2026-12-04"', gs_rSyms: '"TSTA, TSTB"', gs_rStart: '34200' };
    const s = await open(url, { storage: REP, mockAlpaca: { failOn: { bars: 500, sipbars: 500 } }, wait: 3000 });
    try {
      const r = await panels(s.page);
      assert(r.mode === 'replay' && /^Replay 2026-12-04.* · Error: /.test(r.chart) && r.chartBtn, 'chart: ' + JSON.stringify(r));
      assert(/^Replay 2026-12-04.* · Error: /.test(r.quote) && r.quoteBtn, 'quote panel: ' + JSON.stringify(r));
      assert(await noDemo(s.page) === 0, 'Demo Data appeared');
    } finally { await done(s) }
  });

  test('integrity', 'empty states: Demo Data and healthy Live never show one', async ({ url }) => {
    const s = await open(url, { storage: KEYS, mockAlpaca: true });
    try {
      let r = await panels(s.page);
      assert(r.mode === 'sim' && !r.chart && !r.quote && !r.qwarn, 'Demo: ' + JSON.stringify(r));
      await live(s.page); await s.page.waitForTimeout(1500);
      r = await panels(s.page);
      assert(!r.chart && !r.quote && !r.qwarn, 'healthy Live: ' + JSON.stringify(r));
    } finally { await done(s) }
  });
};
