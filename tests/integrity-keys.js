// Stage 3 final correction, finding 1: provider-key persistence. Missing or rejected Alpaca keys leave every
// saved and in-use key unchanged (Alpaca, Finnhub, Alpha Vantage). After a passed check, or for Demo Data,
// the Remember box decides for every key typed. Mock Alpaca only.
const { open, ev } = require('./lib');
const { done } = require('./integrity-common');

module.exports = (test, assert) => {
  const GOOD = { key: 'TESTKEYID', secret: 'TESTSECRET' };
  const OLD = { gs_akey: '"TESTKEYID"', gs_asec: '"TESTSECRET"', gs_fhkey: '"OLDFH"', gs_avkey: '"OLDAV"' };
  const NAMES = ['gs_akey', 'gs_asec', 'gs_fhkey', 'gs_avkey'];
  const saved = page => ev(page, n => Object.fromEntries(n.map(k => [k, localStorage.getItem(k)])), NAMES);
  const inUse = page => ev(page, () => ({ key: live.key, secret: live.secret, fh: live.fh, av: live.av, mode: MODE }));
  const submit = async (page, o) => {
    await ev(page, () => document.querySelector('#dsrc').click());
    await page.selectOption('#sMode', o.mode);
    // in Demo Data the key fields are hidden: set the optional ones directly, as a person would have typed them
    if (o.mode !== 'sim') { await page.fill('#sKey', o.key || ''); await page.fill('#sSec', o.secret || ''); await page.fill('#sFh', o.fh || ''); await page.fill('#sAv', o.av || '') }
    else await ev(page, v => { $('#sFh').value = v[0]; $('#sAv').value = v[1] }, [o.fh || '', o.av || '']);
    if (o.mode === 'replay') { await page.fill('#rSyms', 'TSTA'); await page.fill('#rDate', '2026-12-04') }
    await ev(page, r => { document.querySelector('#sRem').checked = r; document.querySelector('#sForm').requestSubmit() }, o.remember);
    await page.waitForTimeout(1200);
    return ev(page, () => $('#sMsg').textContent);
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  test('integrity', 'keys: rejected or missing Alpaca keys change no saved or in-use key, whatever optional keys are typed', async ({ url }) => {
    const s = await open(url, { storage: OLD, mockAlpaca: { keys: GOOD } });
    try {
      const s0 = await saved(s.page), u0 = await inUse(s.page);
      for (const o of [{ mode: 'live', key: 'BAD', secret: 'BAD', fh: 'NEWFH', av: 'NEWAV', remember: true },
        { mode: 'replay', key: 'BAD', secret: 'BAD', fh: 'NEWFH2', av: '', remember: false },
        { mode: 'live', key: '', secret: '', fh: 'NEWFH3', av: 'NEWAV3', remember: true }]) {
        const msg = await submit(s.page, o);
        assert(/rejected|401|Enter your Alpaca key/i.test(msg), 'no error for ' + JSON.stringify(o) + ': ' + msg);
        assert(same(await saved(s.page), s0), 'saved keys changed after ' + JSON.stringify(o) + ': ' + JSON.stringify(await saved(s.page)));
        assert(same(await inUse(s.page), u0), 'keys in use or mode changed after ' + JSON.stringify(o) + ': ' + JSON.stringify(await inUse(s.page)));
      }
    } finally { await done(s) }
  });

  test('integrity', 'keys: passed check with Remember on saves every key typed and uses them', async ({ url }) => {
    const s = await open(url, { storage: { gs_fhkey: '"OLDFH"', gs_avkey: '"OLDAV"' }, mockAlpaca: { keys: GOOD } });
    try {
      await submit(s.page, { mode: 'live', ...GOOD, fh: 'NEWFH', av: 'NEWAV', remember: true });
      const k = await saved(s.page), u = await inUse(s.page);
      assert(same(k, { gs_akey: '"TESTKEYID"', gs_asec: '"TESTSECRET"', gs_fhkey: '"NEWFH"', gs_avkey: '"NEWAV"' }), 'saved: ' + JSON.stringify(k));
      assert(u.mode === 'live' && u.fh === 'NEWFH' && u.av === 'NEWAV' && u.key === GOOD.key, 'in use: ' + JSON.stringify(u));
      // after a reload the remembered keys are back in use and Live starts with them
      await s.page.reload(); await s.page.waitForTimeout(2000);
      const r = await inUse(s.page), st = await ev(s.page, () => conn.state);
      assert(r.mode === 'live' && r.key === GOOD.key && r.fh === 'NEWFH' && r.av === 'NEWAV' && st !== 'waiting', 'after reload: ' + JSON.stringify(r) + ' ' + st);
    } finally { await done(s) }
  });

  test('integrity', 'keys: passed check with Remember off uses the keys, saves none and clears the saved copies', async ({ url }) => {
    const s = await open(url, { storage: OLD, mockAlpaca: { keys: GOOD } });
    try {
      await submit(s.page, { mode: 'live', ...GOOD, fh: 'NEWFH', av: 'NEWAV', remember: false });
      const k = await saved(s.page), u = await inUse(s.page);
      assert(NAMES.every(n => k[n] === '""'), 'keys still saved: ' + JSON.stringify(k));
      assert(u.mode === 'live' && u.fh === 'NEWFH' && u.av === 'NEWAV' && u.key === GOOD.key, 'keys not in use this session: ' + JSON.stringify(u));
      const raw = await ev(s.page, () => JSON.stringify(localStorage));
      assert(!/NEWFH|NEWAV/.test(raw), 'a key not to be remembered was written to storage');
      // after a reload nothing was remembered: Live waits for keys, never Demo Data
      await s.page.reload(); await s.page.waitForTimeout(1500);
      const r = await ev(s.page, () => ({ mode: MODE, st: conn.state, fh: live.fh, av: live.av }));
      assert(r.mode === 'live' && r.st === 'waiting' && r.fh === '' && r.av === '', 'after reload: ' + JSON.stringify(r));
    } finally { await done(s) }
  });

  test('integrity', 'keys: Demo Data applies the Remember rule to optional keys and leaves Alpaca keys alone', async ({ url }) => {
    const s = await open(url, { storage: OLD });
    try {
      // the Remember box and the optional key fields are visible in Demo Data, since they apply there too
      await ev(s.page, () => document.querySelector('#dsrc').click()); await s.page.selectOption('#sMode', 'sim');
      const vis = await ev(s.page, () => ['#sRem', '#sFh', '#sAv'].map(q => !!$(q).offsetParent));
      assert(vis.every(Boolean), 'not visible in Demo Data (Remember, Finnhub, Alpha Vantage): ' + vis);
      await ev(s.page, () => showDlg('set', false));
      await submit(s.page, { mode: 'sim', fh: 'DEMOFH', av: 'DEMOAV', remember: true });
      let k = await saved(s.page), u = await inUse(s.page);
      assert(k.gs_fhkey === '"DEMOFH"' && k.gs_avkey === '"DEMOAV"' && k.gs_akey === OLD.gs_akey && k.gs_asec === OLD.gs_asec, 'Remember on: ' + JSON.stringify(k));
      assert(u.mode === 'sim' && u.key === GOOD.key && u.fh === 'DEMOFH', 'in use: ' + JSON.stringify(u));
      await submit(s.page, { mode: 'sim', fh: 'DEMOFH2', av: '', remember: false });
      k = await saved(s.page); u = await inUse(s.page);
      assert(k.gs_fhkey === '""' && k.gs_avkey === '""' && k.gs_akey === OLD.gs_akey && k.gs_asec === OLD.gs_asec, 'Remember off: ' + JSON.stringify(k));
      assert(u.fh === 'DEMOFH2' && u.av === '' && u.key === GOOD.key, 'in use: ' + JSON.stringify(u));
    } finally { await done(s) }
  });

  test('integrity', 'keys: Forget keys clears every provider key, saved and in use', async ({ url }) => {
    const s = await open(url, { storage: OLD });
    try {
      await ev(s.page, () => { document.querySelector('#dsrc').click(); document.querySelector('#sForget').click() });
      const k = await saved(s.page), u = await inUse(s.page);
      assert(NAMES.every(n => k[n] === '""') && !u.key && !u.secret && !u.fh && !u.av, JSON.stringify({ k, u }));
      assert(await ev(s.page, () => ['#sKey', '#sSec', '#sFh', '#sAv'].every(q => $(q).value === '')), 'fields not cleared');
    } finally { await done(s) }
  });
};
