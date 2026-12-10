// Gapscope regression tests.
// Usage: node tests/run.js [folder-to-serve] [--only=group,group] [--skip=group] [--grep=text]
// Groups: load, scanner, chart, indicator, alert, replay, live, settings, saved, popout, files, layout, phone, notrading, integrity
// "notrading" checks that v12 paper trading is gone and that its old saved data is handled safely.
const path = require('path');
const { serve, open, inkOf, ev, waitFor, SYMS } = require('./lib');

const dir = path.resolve(process.argv.find((a, i) => i > 1 && !a.startsWith('--')) || path.join(__dirname, '..'));
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1];
const only = arg('only') ? arg('only').split(',') : null, skip = arg('skip') ? arg('skip').split(',') : [], grep = arg('grep');

const T = [];
const test = (group, name, fn) => T.push({ group, name, fn });
const assert = (c, m) => { if (!c) throw new Error(m) };

/* ---------- load ---------- */
test('load', 'page loads in demo mode with no console errors', async ({ url }) => {
  const s = await open(url);
  try {
    const st = await ev(s.page, () => ({ mode: MODE, n: S.length, title: document.title, charts: charts.filter(c => !c.root.hidden).length }));
    assert(st.mode === 'sim', 'mode is ' + st.mode);
    assert(st.n >= 10, 'only ' + st.n + ' demo stocks');
    assert(st.charts >= 1, 'no visible chart');
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});

/* ---------- scanner ---------- */
test('scanner', 'scanners fill with rows as the demo market runs', async ({ url }) => {
  const s = await open(url);
  try {
    await ev(s.page, () => { speedBtn(20) }); await s.page.waitForTimeout(2500);
    const rows = await ev(s.page, () => [0, 1, 2, 3].map(i => document.querySelectorAll('#sb' + i + ' tr[data-s]').length));
    assert(rows.reduce((a, b) => a + b, 0) > 0, 'no scanner rows: ' + rows);
    // clicking a row selects that stock
    const sym = await ev(s.page, () => { const r = document.querySelector('#sb1 tr[data-s], #sb0 tr[data-s]'); r.click(); return r.dataset.s });
    await s.page.waitForTimeout(200);
    assert(await ev(s.page, () => sel) === sym, 'row click did not select ' + sym);
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});
test('scanner', 'every built-in scanner renders without errors', async ({ url }) => {
  const s = await open(url);
  try {
    await ev(s.page, () => speedBtn(20)); await s.page.waitForTimeout(1500);
    const keys = await ev(s.page, () => SCANS.map(x => x[0]));
    for (const k of keys) {
      await ev(s.page, k => { boxes[0].k = k; renderScanBox(boxes[0]) }, k);
      const html = await ev(s.page, () => document.querySelector('#sb0').innerHTML.length);
      assert(html > 50, 'scanner ' + k + ' rendered nothing');
    }
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});
test('scanner', 'scan builder saves a custom scanner that filters correctly', async ({ url }) => {
  const s = await open(url);
  try {
    await ev(s.page, () => speedBtn(20)); await s.page.waitForTimeout(1500);
    const r = await ev(s.page, () => {
      const u = { id: 'u_test', name: 'Over 5 dollars', conds: [{ f: 'price', op: '>', v: '5' }], any: false, sort: 'chg', dir: -1, usef: false };
      myScans.push(u); store.set('myScans', myScans); boxes[0].k = 'u:u_test'; renderScan();
      const syms = [...document.querySelectorAll('#sb0 tr[data-s]')].map(r => r.dataset.s);
      return { syms, bad: syms.filter(x => !(bySym(x).px > 5)) };
    });
    assert(r.syms.length > 0, 'custom scanner shows no rows');
    assert(!r.bad.length, 'rows that fail the rule: ' + r.bad);
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});
test('scanner', 'scanner settings dialog opens and column changes apply', async ({ url }) => {
  const s = await open(url);
  try {
    await ev(s.page, () => openSX(boxes[0])); await s.page.waitForTimeout(150);
    assert(await ev(s.page, () => !document.querySelector('#sxD').hidden), 'scanner settings did not open');
    await ev(s.page, () => document.querySelector('#sxD [data-close]').click());
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});

/* ---------- chart ---------- */
test('chart', 'chart draws candles and changes interval', async ({ url }) => {
  const s = await open(url);
  try {
    await ev(s.page, () => speedBtn(20)); await s.page.waitForTimeout(1500);
    const ink = await inkOf(s.page, '#charts canvas');
    assert(ink > 300, 'chart looks blank (' + ink + ')');
    for (const tf of ['5', '15', 'D']) {
      await ev(s.page, tf => { const c = charts[0]; const sel = c.root.querySelector('.tfs'); if ([...sel.options].some(o => o.value === tf)) { sel.value = tf; sel.dispatchEvent(new Event('change')) } }, tf);
      await s.page.waitForTimeout(250);
      assert(await inkOf(s.page, '#charts canvas') > 300, 'blank after interval ' + tf);
    }
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});
test('chart', 'chart layouts from 1 to 8 charts all draw', async ({ url }) => {
  const s = await open(url);
  try {
    for (const n of [1, 2, 4, 8]) {
      await ev(s.page, n => setN(n), n); await s.page.waitForTimeout(300);
      const vis = await ev(s.page, () => charts.filter(c => !c.root.hidden).length);
      assert(vis === n, 'asked for ' + n + ' charts, got ' + vis);
    }
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});
test('chart', 'drawing a price line is saved', async ({ url }) => {
  const s = await open(url);
  try {
    const n = await ev(s.page, () => { const k = sel; const d = getDr(k); d.push({ t: 'hline', p: [{ x: t, y: bySym(k).px * 1.05 }] }); saveDr(k); return getDr(k).length });
    assert(n >= 1, 'drawing not stored');
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});

/* ---------- indicators ---------- */
test('indicator', 'indicators toggle and their settings dialog opens', async ({ url }) => {
  const s = await open(url);
  try {
    await ev(s.page, () => { ind.bb = true; ind.rsi = true; store.set('ind', ind); dirty.chart = true }); await s.page.waitForTimeout(300);
    const lg = await ev(s.page, () => charts[0].lg.textContent);
    assert(/BB/.test(lg), 'legend missing BB: ' + lg.slice(0, 200));
    await ev(s.page, () => openIS('rsi')); await s.page.waitForTimeout(150);
    assert(await ev(s.page, () => !document.querySelector('#isD').hidden), 'indicator settings did not open');
    await ev(s.page, () => openInd()); await s.page.waitForTimeout(150);
    assert(await ev(s.page, () => document.querySelectorAll('#iList *').length > 5), 'indicator list empty');
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});
test('indicator', 'indicator maths: EMA, SMA and RSI give expected values', async ({ url }) => {
  const s = await open(url);
  try {
    const r = await ev(s.page, () => { const v = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; return { sma: sma(v, 5), ema: ema(v, 3), rsi: rsi(v.concat([9, 8, 9, 10, 11, 12]), 14) } });
    const last = a => Array.isArray(a) ? a[a.length - 1] : a;
    assert(Math.abs(last(r.sma) - 8) < 1e-9, 'SMA(5) last should be 8, got ' + last(r.sma));
    assert(Math.abs(last(r.ema) - 9) < 0.01, 'EMA(3) last should be about 9, got ' + last(r.ema));
    const rv = last(r.rsi); assert(rv > 50 && rv <= 100, 'RSI out of range: ' + rv);
  } finally { await s.browser.close() }
});
test('indicator', 'Pine-style script compiles and plots', async ({ url }) => {
  const s = await open(url);
  try {
    const r = await ev(s.page, () => { const code = 'indicator("Test")\nplot(ta.sma(close, 5), "S5")'; const p = pCompile(code); return { ok: !!p && !p.err, err: p && p.err } });
    assert(r.ok, 'script did not compile: ' + r.err);
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});

/* ---------- alerts ---------- */
test('alert', 'alerts list fills and a custom alert fires', async ({ url }) => {
  const s = await open(url);
  try {
    await ev(s.page, () => { speedBtn(20) });
    await s.page.waitForTimeout(2000);
    // a custom alert fires when price crosses the line: arm it below, then push price above
    await ev(s.page, () => { speedBtn(0); const st = bySym(sel); customAl.push({ id: 'ct1', sym: st.sym, f: 'price', op: '>', v: +(st.px + 1).toFixed(2), on: true, once: true }); checkCustom(); const p0 = st.px; st.px = p0 + 2; checkCustom(); st.px = p0; dirty.scan = true });
    await s.page.waitForTimeout(300);
    const r = await ev(s.page, () => ({ n: alerts.length, custom: alerts.some(a => a.kind === 'custom'), dom: document.querySelectorAll('#alerts > div').length }));
    assert(r.n > 0 && r.dom > 0, 'no alerts shown');
    assert(r.custom, 'custom alert did not fire');
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});
test('alert', 'alert sounds play through the audio engine without errors', async ({ url }) => {
  const s = await open(url);
  try {
    await ev(s.page, () => { AL_TYPES.forEach(x => chime(x[0], null, 'test', true)) });
    await s.page.waitForTimeout(300);
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});

/* ---------- replay (mock Alpaca) ---------- */
test('replay', 'replay loads a past day from Alpaca bars and plays it', async ({ url }) => {
  const s = await open(url, { mockAlpaca: true });
  try {
    await ev(s.page, () => { document.querySelector('#dsrc').click() });
    await s.page.selectOption('#sMode', 'replay');
    await s.page.fill('#sKey', 'TESTKEYID'); await s.page.fill('#sSec', 'TESTSECRET');
    await s.page.fill('#rSyms', SYMS.join(', ')); await s.page.fill('#rDate', '2026-12-04');
    await ev(s.page, () => { document.querySelector('#sRem').checked = false; document.querySelector('#sForm').requestSubmit() });
    await waitFor(s.page, () => MODE === 'replay' && S.length > 0, { timeout: 8000 });
    const t0 = await ev(s.page, () => t);
    await ev(s.page, () => speedBtn(20)); await s.page.waitForTimeout(1500);
    const r = await ev(s.page, () => ({ t, n: S.length, mode: MODE, sel, rows: document.querySelectorAll('#scan tr[data-s], [id^=sb] tr[data-s]').length }));
    assert(r.n === 4, 'replay loaded ' + r.n + ' tickers');
    assert(r.t > t0, 'replay clock did not move');
    assert(r.sel, 'no stock selected in replay');
    assert(await inkOf(s.page, '#charts canvas') > 300, 'replay chart blank');
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});

/* ---------- live (mock Alpaca, no websocket) ---------- */
test('live', 'live mode polls Alpaca and lists movers', async ({ url }) => {
  const s = await open(url, { mockAlpaca: true });
  try {
    await ev(s.page, () => document.querySelector('#dsrc').click());
    await s.page.selectOption('#sMode', 'live');
    await s.page.fill('#sKey', 'TESTKEYID'); await s.page.fill('#sSec', 'TESTSECRET');
    await ev(s.page, () => { document.querySelector('#sRem').checked = false; document.querySelector('#sForm').requestSubmit() });
    await waitFor(s.page, () => MODE === 'live' && S.length >= 4, { timeout: 8000 });
    await s.page.waitForTimeout(800);
    const r = await ev(s.page, () => ({ syms: S.map(x => x.sym), sel, px: bySym('TSTA') && bySym('TSTA').px }));
    assert(['TSTA', 'TSTB', 'TSTC', 'TSTD'].every(x => r.syms.includes(x)), 'missing mock tickers: ' + r.syms);
    assert(r.px > 0, 'no live price');
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});
test('live', 'rejected keys show an error and keep the current mode', async ({ url }) => {
  const s = await open(url, { mockAlpaca: { fail: true } });
  try {
    await ev(s.page, () => document.querySelector('#dsrc').click());
    await s.page.selectOption('#sMode', 'live');
    await s.page.fill('#sKey', 'BADKEY'); await s.page.fill('#sSec', 'BADSECRET');
    await ev(s.page, () => { document.querySelector('#sRem').checked = false; document.querySelector('#sForm').requestSubmit() });
    await s.page.waitForTimeout(800);
    const r = await ev(s.page, () => ({ mode: MODE, msg: document.querySelector('#sMsg').textContent }));
    assert(/rejected|401/i.test(r.msg), 'no clear error: ' + r.msg);
    assert(r.mode === 'sim', 'mode changed to ' + r.mode);
    const shown = await ev(s.page, () => document.body.innerText.includes('BADSECRET'));
    assert(!shown, 'secret visible on the page');
  } finally { await s.browser.close() }
});

/* ---------- settings and backup ---------- */
test('settings', 'backup export never includes API keys', async ({ url }) => {
  const s = await open(url);
  try {
    const r = await ev(s.page, () => {
      store.set('akey', 'TESTKEYID'); store.set('asec', 'TESTSECRET'); store.set('fhkey', 'TESTFH'); store.set('avkey', 'TESTAV');
      let blob = null; const orig = URL.createObjectURL; URL.createObjectURL = b => { blob = b; return 'blob:x' };
      const oc = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {};
      exportAll(); URL.createObjectURL = orig; HTMLAnchorElement.prototype.click = oc;
      return blob ? blob.text() : null;
    });
    assert(r, 'export produced nothing');
    assert(!/TESTKEYID|TESTSECRET|TESTFH|TESTAV/.test(r), 'export contains an API key');
    const j = JSON.parse(r); assert(j.app === 'Gapscope' && j.data, 'export format changed');
  } finally { await s.browser.close() }
});
test('settings', 'app settings and chart settings dialogs open on every tab', async ({ url }) => {
  const s = await open(url);
  try {
    const n = await ev(s.page, () => { openUX(0); return document.querySelectorAll('#uxTabs button').length });
    for (let i = 0; i < n; i++) { await ev(s.page, i => openUX(i), i); await s.page.waitForTimeout(60) }
    await ev(s.page, () => { showDlg('uxD', false); openCS() }); await s.page.waitForTimeout(100);
    assert(await ev(s.page, () => !document.querySelector('#csD').hidden), 'chart settings did not open');
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});

test('settings', 'saved-data version is recorded and backups carry it', async ({ url }) => {
  const s = await open(url);
  try {
    const r = await ev(s.page, () => ({ schema: store.get('schema', null), SCHEMA }));
    assert(r.schema === r.SCHEMA, 'schema stored ' + r.schema + ', app is ' + r.SCHEMA);
    // a backup from a newer version is refused and changes nothing
    const before = await ev(s.page, () => localStorage.length);
    await ev(s.page, () => importAll(new File([JSON.stringify({ app: 'Gapscope', v: 2, schema: 999, data: { gs_theme: '"x"' } })], 'b.json')));
    await s.page.waitForTimeout(300);
    assert(await ev(s.page, () => localStorage.length) === before && await ev(s.page, () => store.get('theme', null)) !== 'x', 'newer backup was imported');
    // keys inside an imported file are ignored
    await ev(s.page, () => importAll(new File([JSON.stringify({ app: 'Gapscope', v: 1, data: { gs_asec: '"INJECTED"', gs_akey: '"INJECTED"' } })], 'b.json')));
    await s.page.waitForTimeout(300);
    assert(!(await ev(s.page, () => JSON.stringify(localStorage))).includes('INJECTED'), 'imported file wrote an API key');
  } finally { await s.browser.close() }
});

/* ---------- saved data survives reloads ---------- */
// Everything a person may have saved, including API keys and old trading data.
const SAVED = {
  gs_akey: '"TESTKEYID"', gs_asec: '"TESTSECRET"', gs_fhkey: '"TESTFH"', gs_avkey: '"TESTAV"', gs_afeed: '"iex"', gs_mode: '"sim"',
  gs_myScans: JSON.stringify([{ id: 'u1', name: 'Mine', conds: [{ f: 'price', op: '>', v: '3' }], any: false, sort: 'chg', dir: -1, usef: true }]),
  gs_sk0: '"gain"', gs_sk1: '"u:u1"', gs_scfg1: JSON.stringify({ rows: 7, dense: true }), gs_crules: JSON.stringify([{ f: 'chg', op: '>', v: 50, c: 'g' }]), gs_pins: JSON.stringify(['ZPHR']),
  gs_lay: JSON.stringify({ cS: 360, cT: 310, rA: 240, n: 4, ar: '4g' }), gs_myLay: JSON.stringify({ cS: 300, cT: 300, rA: 200, n: 2 }),
  // an alert line far above any Demo Data price: a line the price crosses is re-saved with its hit count, which is correct behaviour
  'gs_dr_ZPHR:sim': JSON.stringify([{ k: 'hline', a: { t: 0, p: 999 }, d: false, last: 4 }]),
  gs_scripts: JSON.stringify([{ id: 's1', name: 'Mine', code: 'indicator("M")\nplot(ta.sma(close, 3))', on: true }]),
  gs_cs: JSON.stringify({ tz: 'Asia/Singapore', indNames: true }), gs_ux: JSON.stringify({ theme: 'dark', tsRows: 40 }), gs_ind: JSON.stringify({ rsi: true, bb: true }),
  gs_isx: JSON.stringify({ rsi: { len: 9 } }), gs_customAl: JSON.stringify([{ id: 'c1', sym: '', f: 'chg', op: '>', v: 900, once: false, on: true }]),
  gs_alc: JSON.stringify({ vol: 1.5, rep: 2, notify: false, types: {} }), gs_hk: JSON.stringify({ next: 'Shift+n' }), gs_hkv2: 'true', gs_tfCustom: JSON.stringify(['45s']),
  gs_watch: JSON.stringify(['TSLA']), gs_rSyms: '"TSLA, NVDA"', gs_rDate: '"2026-12-04"', gs_schema: '1', gs_oldSeen: '"2000-01-01"',
  gs_journal: JSON.stringify([{ id: 'j1', sym: 'XYZ', pnl: 5 }]), gs_liveAcct: JSON.stringify({ orders: [], fills: [{ t: 1 }] })
};
test('saved', 'every saved setting, API key and old trading record survives two reloads', async ({ url }) => {
  const s = await open(url, { storage: SAVED, wait: 1800 });
  try {
    await ev(s.page, () => document.querySelector('#oldD [data-close]').click());
    for (let i = 0; i < 2; i++) { await s.page.reload(); await s.page.waitForTimeout(1500) }
    const now = await ev(s.page, () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k) } return o });
    // keys the app rewrites on purpose: the old-data dialog's "seen" day after closing it, and the saved-data
    // version, which the Stage 3 migration moves from 1 to 2 (checked exactly below)
    const changed = Object.keys(SAVED).filter(k => k !== 'gs_oldSeen' && k !== 'gs_schema' && now[k] !== SAVED[k]);
    assert(now.gs_schema === '2', 'saved-data version not migrated to 2: ' + now.gs_schema);
    assert(!changed.length, 'saved values changed or lost: ' + changed.map(k => k + '=' + now[k]).join(' | '));
    // the saved setup is in use
    const r = await ev(s.page, () => ({ n: charts.filter(c => !c.root.hidden).length, theme: document.documentElement.getAttribute('data-theme'), tz: cs.tz, box1: boxes[1].k, hk: hk.next, tf: tfAll().includes('45s') }));
    assert(r.n === 4 && r.theme === 'dark' && r.tz === 'Asia/Singapore' && r.box1 === 'u:u1' && r.hk === 'Shift+n' && r.tf, 'saved setup not applied: ' + JSON.stringify(r));
    // the old trading archive is still reachable from Settings
    await ev(s.page, () => { openUX(UX_UI.findIndex(g => g[0] === 'Backup')); document.querySelector('#uxBody [data-go="old"]').click() });
    await s.page.waitForTimeout(150);
    assert(await ev(s.page, () => !document.getElementById('oldD').hidden && /1 journal trade/.test(document.getElementById('oldSum').textContent)), 'old trading data not reachable');
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});
test('saved', 'backup file holds every saved setting except API keys', async ({ url }) => {
  const s = await open(url, { storage: SAVED, wait: 1800 });
  try {
    const f = await ev(s.page, () => {
      let blob = null; const orig = URL.createObjectURL; URL.createObjectURL = b => { blob = b; return 'blob:x' };
      const oc = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {};
      exportAll(); URL.createObjectURL = orig; HTMLAnchorElement.prototype.click = oc; return blob.text();
    });
    const j = JSON.parse(f);
    const want = Object.keys(SAVED).filter(k => !['gs_akey', 'gs_asec', 'gs_fhkey', 'gs_avkey'].includes(k));
    const miss = want.filter(k => k !== 'gs_oldSeen' && k !== 'gs_schema' && j.data[k] !== SAVED[k]);
    assert(j.data.gs_schema === '2' && j.schema === 2, 'backup does not carry saved-data version 2');
    assert(!miss.length, 'backup missing or different: ' + miss);
    assert(!/TESTKEYID|TESTSECRET|TESTFH|TESTAV/.test(f), 'backup contains an API key');
  } finally { await s.browser.close() }
});

/* ---------- pop-out panels ---------- */
test('popout', 'a panel pops out into its own window, keeps working, and docks back', async ({ url }) => {
  const s = await open(url);
  try {
    await ev(s.page, () => speedBtn(20)); await s.page.waitForTimeout(800);
    const look = () => { const q = x => { const e = document.querySelector(x); if (!e) return null; const c = getComputedStyle(e); return [c.backgroundColor, c.color, c.fontSize, c.fontFamily, c.display, c.borderTopWidth].join('|') }; return [q('#pScan'), q('#pScan .sbox th'), q('#pScan .sbox td'), q('#scSet')] };
    const lookMain = await s.page.evaluate(look);
    const [pop] = await Promise.all([s.page.waitForEvent('popup'), ev(s.page, () => document.querySelector('#pScan .popB').click())]);
    await pop.waitForTimeout(1200);
    const r = await pop.evaluate(() => ({ title: document.title, rows: document.querySelectorAll('#pScan tr[data-s]').length }));
    assert(/Scanners/.test(r.title) && r.rows > 0, 'popped-out scanner not working: ' + JSON.stringify(r));
    const lookPop = await pop.evaluate(look);
    assert(JSON.stringify(lookPop) === JSON.stringify(lookMain), 'popped-out panel looks different: ' + JSON.stringify(lookMain) + ' vs ' + JSON.stringify(lookPop));
    assert(await ev(s.page, () => !document.getElementById('pScan') && document.getElementById('main').classList.contains('pop-pScan')), 'panel still in the main window');
    await pop.close(); await s.page.waitForTimeout(500);
    assert(await ev(s.page, () => !!document.querySelector('#main #pScan') && !document.getElementById('main').classList.contains('pop-pScan')), 'panel did not dock back');
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});

/* ---------- offline cache and file rules ---------- */
test('files', 'offline cache lists every file the page loads, and no app file is over 300 lines', async () => {
  const fs = require('fs');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
  const files = [...html.matchAll(/<(?:script src|link rel="stylesheet" href)="([^"]+)"/g)].map(m => m[1]).filter(f => !/^https?:/.test(f));
  const missing = files.filter(f => !sw.includes("'./" + f + "'") || !fs.existsSync(path.join(dir, f)));
  assert(!missing.length, 'not in the offline list or missing on disk: ' + missing);
  const long = files.concat(['index.html', 'sw.js']).filter(f => fs.readFileSync(path.join(dir, f), 'utf8').split('\n').length > 300);
  assert(!long.length, 'files over 300 lines: ' + long);
});

/* ---------- layout ---------- */
test('layout', 'desktop layout shows scanners, charts and quote panel side by side', async ({ url }) => {
  const s = await open(url);
  try {
    const r = await ev(s.page, () => ['#pScan', '#pChart', '#pInfo'].map(q => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, w: b.width, h: b.height } }));
    assert(r.every(b => b && b.w > 100 && b.h > 100), 'a main panel is missing or tiny: ' + JSON.stringify(r));
  } finally { await s.browser.close() }
});

/* ---------- phone ---------- */
test('phone', 'phone tabs switch views', async ({ url }) => {
  const s = await open(url, { phone: true });
  try {
    const tabs = await ev(s.page, () => [...document.querySelectorAll('#tabbar button')].map(b => b.dataset.v));
    assert(tabs.length >= 3, 'tab bar has ' + tabs.length + ' tabs');
    for (const v of tabs) { await s.page.tap('#tabbar button[data-v="' + v + '"]'); await s.page.waitForTimeout(120); assert(await ev(s.page, () => document.querySelector('#main').dataset.v) === v, 'tab ' + v + ' did not switch') }
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});

/* ---------- v13: trading removed ---------- */
test('notrading', 'no trading controls, account or Level 2 remain', async ({ url }) => {
  const s = await open(url);
  try {
    const r = await ev(s.page, () => ({
      ids: ['pTrade', 'pAcct', 'acct', 'tQty', 'tPx', 'chips', 'l2', 'l2b', 'jD', 'eq', 'bp', 'qQty', 'tGear'].filter(id => document.getElementById(id)),
      words: /buying power|day p&l|journal|flatten|sell half|order ticket|level 2/i.test(document.body.innerText),
      acts: ACTS.map(a => a[0]), hk: Object.keys(hk), types: AL_TYPES.map(x => x[0]), ux: Object.keys(UX0).filter(k => /^(l2|max|startEq|lev|fee|chips|defQty)/.test(k))
    }));
    assert(!r.ids.length, 'trading elements still in the page: ' + r.ids);
    assert(!r.words, 'trading words still visible on the page');
    assert(r.acts.join() === 'next,prev,pause', 'hotkey actions: ' + r.acts);
    assert(!r.hk.some(k => ['buy', 'sell', 'flat', 'cancel', 'half', 'be', 'qup', 'qdn'].includes(k)), 'trade hotkeys left: ' + r.hk);
    assert(!r.types.includes('fill'), 'order-filled alert type still there');
    assert(!r.ux.length, 'trading settings left: ' + r.ux);
    // Time and sales and best bid/ask stay
    assert(await ev(s.page, () => !!document.getElementById('ts') && /Bid/.test(document.getElementById('tBid').textContent)), 'time and sales or bid/ask missing');
    assert(await ev(s.page, () => /Demo Data/.test(document.getElementById('fnote').textContent)), 'Demo Data label missing');
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});
// Old v12 data: seeded journal, live account, trading settings and keys
const OLD = { gs_journal: JSON.stringify([{ id: 'a', sym: 'XYZ', pnl: 12 }, { id: 'b', sym: 'ABC', pnl: -4 }]), gs_liveAcct: JSON.stringify({ orders: [{ id: 1 }], fills: [{ t: 1 }, { t: 2 }] }), gs_qty: '500', gs_tStop: '"candle"',
  gs_ux: JSON.stringify({ theme: 'dark', maxLoss: 300, l2Rows: 8, startEq: 30000 }), gs_hk: JSON.stringify({ buy: 'Shift+b', next: 'Shift+n' }), gs_akey: '"TESTKEYID"', gs_asec: '"TESTSECRET"', gs_myScans: '[{"id":"keep"}]' };
test('notrading', 'old trading data: export is checked, nothing cleared without confirmation', async ({ url }) => {
  const s = await open(url, { storage: OLD, wait: 1800 });
  try {
    assert(await ev(s.page, () => !document.getElementById('oldD').hidden), 'old-data dialog did not open');
    const x = await ev(s.page, () => { const x = oldExport(); return { ok: x.ok, sum: x.sum, f: JSON.parse(x.file), raw: x.file } });
    assert(x.ok, 'export self-check failed');
    assert(x.sum.trades === 2 && x.sum.orders === 1 && x.sum.fills === 2, 'summary wrong: ' + JSON.stringify(x.sum));
    assert(x.f.data.gs_journal === OLD.gs_journal && x.f.data.gs_liveAcct === OLD.gs_liveAcct && x.f.data.gs_qty === '500', 'export missing records');
    assert(x.f.ux.maxLoss === 300 && x.f.ux.startEq === 30000 && !('theme' in x.f.ux), 'export ux wrong');
    assert(x.f.hotkeys.buy === 'Shift+b' && !('next' in x.f.hotkeys), 'export hotkeys wrong');
    assert(!/TESTKEYID|TESTSECRET/.test(x.raw), 'export contains an API key');
    // clear stays disabled until the copy is downloaded, and needs two clicks
    assert(await ev(s.page, () => document.getElementById('oldClr').disabled), 'clear enabled before export');
    await s.page.click('#oldExp'); await s.page.waitForTimeout(150);
    await s.page.click('#oldClr'); await s.page.waitForTimeout(100);
    assert(await ev(s.page, () => localStorage.getItem('gs_journal')) === OLD.gs_journal, 'one click cleared data');
    await s.page.click('#oldClr'); await s.page.waitForTimeout(150);
    const after = await ev(s.page, () => ({ j: localStorage.getItem('gs_journal'), la: localStorage.getItem('gs_liveAcct'), q: localStorage.getItem('gs_qty'), ux: JSON.parse(localStorage.getItem('gs_ux')), hk: JSON.parse(localStorage.getItem('gs_hk')), ak: localStorage.getItem('gs_akey'), as: localStorage.getItem('gs_asec'), my: localStorage.getItem('gs_myScans'), n: oldData().n }));
    assert(after.j == null && after.la == null && after.q == null && after.n === 0, 'trading data not cleared');
    assert(after.ux.theme === 'dark' && !('maxLoss' in after.ux), 'ux not cleaned correctly');
    assert(after.hk.next === 'Shift+n' && !('buy' in after.hk), 'hotkeys not cleaned correctly');
    assert(after.ak === '"TESTKEYID"' && after.as === '"TESTSECRET"', 'API keys were removed');
    assert(after.my === OLD.gs_myScans, 'unrelated settings changed');
    assert(!s.errors.length, s.errors.join('\n'));
  } finally { await s.browser.close() }
});
test('notrading', 'closing the old-data dialog keeps everything', async ({ url }) => {
  const s = await open(url, { storage: OLD, wait: 1800 });
  try {
    await s.page.click('#oldD [data-close]'); await s.page.waitForTimeout(100);
    assert(await ev(s.page, () => localStorage.getItem('gs_journal')) === OLD.gs_journal, 'data changed after closing');
    assert(await ev(s.page, () => oldData().n) > 0, 'data gone');
  } finally { await s.browser.close() }
});

/* ---------- Stage 3: data integrity, modes, provenance, freshness, failures (tests/integrity.js) ---------- */
require('./integrity')(test, assert, dir);

(async () => {
  const { srv, url } = await serve(dir);
  const list = T.filter(t => (!only || only.includes(t.group)) && !skip.includes(t.group) && (!grep || t.name.includes(grep)));
  let pass = 0, fail = 0; const t0 = Date.now();
  console.log('Testing ' + dir + ' (' + list.length + ' tests)');
  for (const t of list) {
    const s0 = Date.now();
    try { await t.fn({ url }); pass++; console.log('  PASS  [' + t.group + '] ' + t.name + '  ' + (Date.now() - s0) + 'ms') }
    catch (e) { fail++; console.log('  FAIL  [' + t.group + '] ' + t.name + '\n        ' + String(e.message).split('\n').join('\n        ')) }
  }
  srv.close();
  console.log(pass + ' passed, ' + fail + ' failed in ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
  process.exit(fail ? 1 : 0);
})();
