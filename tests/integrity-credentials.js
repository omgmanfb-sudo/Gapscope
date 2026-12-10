// Stage 3 review, finding 2: the key check decides whether the mode switches.
// Missing or rejected Alpaca keys change nothing (mode, keys in use, saved keys). Keys that pass the check
// switch the mode, and any later failure keeps that mode with its error. The mock accepts only one key pair.
// Mock Alpaca only: these prove the app's handling, not how the real service answers.
const { open, ev, waitFor } = require('./lib');
const { KEYS, done } = require('./integrity-common');

module.exports = (test, assert) => {
  const GOOD = { key: 'TESTKEYID', secret: 'TESTSECRET' };
  // fill in and submit the Data source dialog
  const submit = async (page, mode, key, secret, extra) => {
    await ev(page, () => document.querySelector('#dsrc').click());
    await page.selectOption('#sMode', mode);
    await page.fill('#sKey', key); await page.fill('#sSec', secret);
    if (mode === 'replay') { await page.fill('#rSyms', 'TSTA, TSTB'); await page.fill('#rDate', '2026-12-04') }
    await ev(page, rem => { document.querySelector('#sRem').checked = rem; document.querySelector('#sForm').requestSubmit() }, !!(extra && extra.remember));
    await page.waitForTimeout(1200);
    return ev(page, () => ({ mode: MODE, msg: $('#sMsg').textContent, open: !$('#set').hidden, key: live.key, secret: live.secret, savedKey: localStorage.getItem('gs_akey'), savedMode: localStorage.getItem('gs_mode'), st: conn.state }));
  };

  test('integrity', 'rejected keys while in Live: Live keeps running on the old keys, nothing saved', async ({ url }) => {
    const s = await open(url, { storage: { ...KEYS, gs_mode: '"live"' }, mockAlpaca: { keys: GOOD }, wait: 1500 });
    try {
      await waitFor(s.page, () => MODE === 'live' && conn.parts.quotes && conn.parts.quotes.ok, { timeout: 8000 });
      const r = await submit(s.page, 'live', 'BADKEY', 'BADSECRET');
      assert(/rejected|401/i.test(r.msg) && r.open, 'error not shown in the dialog: ' + JSON.stringify(r));
      assert(r.mode === 'live' && r.key === GOOD.key && r.secret === GOOD.secret, 'mode or keys in use changed: ' + JSON.stringify(r));
      assert(r.savedKey === KEYS.gs_akey && r.savedMode === '"live"', 'saved keys or mode changed: ' + JSON.stringify(r));
      await ev(s.page, () => pollScan());
      assert(await ev(s.page, () => conn.parts.quotes.ok && conn.state !== 'error'), 'Live stopped working after a rejected check');
    } finally { await done(s) }
  });

  test('integrity', 'rejected keys when choosing Replay from Demo Data: stays in Demo Data, no Replay loaded', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { keys: GOOD } });
    try {
      const before = await ev(s.page, () => S.map(x => x.sym).join());
      const r = await submit(s.page, 'replay', 'BADKEY', 'BADSECRET', { remember: true });
      assert(/rejected|401/i.test(r.msg) && r.open, 'error not shown in the dialog: ' + JSON.stringify(r));
      assert(r.mode === 'sim' && r.key === '' && r.savedKey === null && r.savedMode === null, 'mode or keys changed: ' + JSON.stringify(r));
      assert(await ev(s.page, () => S.map(x => x.sym).join()) === before && !(await ev(s.page, () => S.some(x => x.replay))), 'Replay data loaded');
      assert(!(await ev(s.page, () => document.body.innerText.includes('BADSECRET'))), 'secret visible on the page');
    } finally { await done(s) }
  });

  test('integrity', 'missing keys: no request is made and the mode stays', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { keys: GOOD } });
    try {
      const n0 = s.alp.length;
      const r = await submit(s.page, 'live', '', '');
      assert(/Enter your Alpaca key/.test(r.msg) && r.mode === 'sim' && r.savedMode === null, JSON.stringify(r));
      assert(s.alp.length === n0, 'a request was made without keys');
    } finally { await done(s) }
  });

  test('integrity', 'valid keys but no Replay bars: switches to Replay and stays there with an error', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { keys: GOOD, noBars: true } });
    try {
      const r = await submit(s.page, 'replay', GOOD.key, GOOD.secret);
      assert(r.mode === 'replay' && r.st === 'error' && r.savedMode === '"replay"', 'not in Replay with an error: ' + JSON.stringify(r));
      assert(r.open && /Replay could not load/.test(r.msg) && r.key === GOOD.key, 'error not shown or keys not in use: ' + JSON.stringify(r));
      assert(await ev(s.page, () => !S.some(x => ['ZPHR', 'QRKX', 'HLXZ'].includes(x.sym))), 'Demo Data appeared');
    } finally { await done(s) }
  });

  const noDemo = page => ev(page, () => !S.some(x => ['ZPHR', 'QRKX', 'HLXZ'].includes(x.sym)));
  test('integrity', 'valid keys then quotes and calendar fail: stays in Live with each error', async ({ url }) => {
    // the key check (SPY) passes; every later snapshot and calendar request fails
    const failOn = (w, u) => (w === 'snapshots' && u.searchParams.get('symbols') !== 'SPY') || w === 'calendar';
    const s = await open(url, { mockAlpaca: { keys: GOOD, failOn } });
    try {
      const r = await submit(s.page, 'live', GOOD.key, GOOD.secret);
      assert(r.mode === 'live' && !r.open && r.savedMode === '"live"', 'did not switch after a passed check: ' + JSON.stringify(r));
      await waitFor(s.page, () => conn.parts.quotes && conn.parts.calendar, { timeout: 8000 });
      const p = await ev(s.page, () => ({ mode: MODE, st: conn.state, q: conn.parts.quotes.ok, c: conn.parts.calendar.ok, bar: $('#connBar').textContent }));
      assert(p.mode === 'live' && p.st === 'error' && !p.q && !p.c && /snapshots failure/.test(p.bar), 'failures not shown or mode changed: ' + JSON.stringify(p));
      assert(await noDemo(s.page), 'Demo Data appeared');
    } finally { await done(s) }
  });

  test('integrity', 'valid keys then news fails: stays in Live, news error shown, quotes kept', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { keys: GOOD, failOn: { news: 500 } } });
    try {
      await submit(s.page, 'live', GOOD.key, GOOD.secret);
      await waitFor(s.page, () => conn.parts.quotes && conn.parts.news, { timeout: 8000 });
      const p = await ev(s.page, () => ({ mode: MODE, st: conn.state, q: conn.parts.quotes.ok, n: conn.parts.news.ok, bar: $('#dsrc').textContent }));
      assert(p.mode === 'live' && p.st === 'partial' && p.q && !p.n && /News unavailable/.test(p.bar), JSON.stringify(p));
      assert(await noDemo(s.page), 'Demo Data appeared');
    } finally { await done(s) }
  });
};
