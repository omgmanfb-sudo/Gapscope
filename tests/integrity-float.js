// Stage 3 review, finding 1: unknown float and the Float under box (decision: option B).
// The untouched default box lets an unknown float through; a value the user typed does not.
// Mock Alpaca only: these prove the app's handling, not how the real service answers.
const { open, ev, waitFor } = require('./lib');
const { done } = require('./integrity-common');

module.exports = (test, assert) => {
  // Give three Demo stocks (that pass the other filters) a known float of 19.9M, 20M and 25M, and one an unknown float.
  const setup = page => ev(page, () => {
    // only stocks that pass every other filter, so the float rule alone decides
    const g = sessionGen, ok = S.filter(s => fieldOk(s, 'float') && setF(s, 'float', 1, { src: 'demo' }, g) && passes(s));
    const [a, b, c, d] = ok;
    setF(a, 'float', 19.9, { src: 'demo' }, g); setF(b, 'float', 20, { src: 'demo' }, g); setF(c, 'float', 25, { src: 'demo' }, g);
    setF(d, 'float', null, { src: 'demo', st: 'missing', why: 'test' }, g);
    return [a, b, c, d].map(s => s.sym);
  });
  const judge = (page, syms) => ev(page, q => q.map(k => {
    const s = bySym(k); return { pass: passes(s), lowf: scanList('lowf').includes(s), pillar: pillarsU(s)[4] };
  }), syms);
  const typeFloat = (page, v) => ev(page, v => { const e = $('#fFl'); e.value = v; e.dispatchEvent(new Event('input')) }, v);

  test('integrity', 'float filter, untouched default: below 20M passes, 20M and above fail, unknown passes', async ({ url }) => {
    const s = await open(url);
    try {
      const syms = await setup(s.page);
      const r = await judge(s.page, syms);
      assert(await ev(s.page, () => localStorage.getItem('gs_fFl') === null && $('#fFl').value === '20'), 'box is not the untouched default');
      assert(r[0].pass && !r[1].pass && !r[2].pass, 'known floats judged wrongly: ' + JSON.stringify(r));
      assert(r[3].pass, 'unknown float was excluded by the untouched default box');
      assert(!r[3].lowf && r[3].pillar === null, 'unknown float counted as low float: ' + JSON.stringify(r[3]));
    } finally { await done(s) }
  });

  test('integrity', 'float filter set by the user: unknown float fails, known values filtered normally', async ({ url }) => {
    const s = await open(url);
    try {
      const syms = await setup(s.page);
      await typeFloat(s.page, '20');
      let r = await judge(s.page, syms);
      assert(await ev(s.page, () => localStorage.getItem('gs_fFl')) === '"20"', 'typed value not saved');
      assert(r[0].pass && !r[1].pass && !r[2].pass && !r[3].pass, 'user-set 20M: ' + JSON.stringify(r));
      await typeFloat(s.page, '30');
      r = await judge(s.page, syms);
      assert(r[0].pass && r[1].pass && r[2].pass && !r[3].pass, 'user-set 30M: ' + JSON.stringify(r));
      // the choice survives a reload: the box is still the user's own value
      await s.page.reload(); await s.page.waitForTimeout(1200);
      const again = await ev(s.page, () => { const d = S.find(s => s.px >= 2 && s.px <= 20), g = sessionGen; setF(d, 'float', null, { src: 'demo', st: 'missing' }, g); return passes(d) });
      assert(!again, 'unknown float passed a saved user threshold after reload');
      // clearing the box turns the filter off for everyone
      await typeFloat(s.page, '');
      const cleared = await ev(s.page, () => { const g = sessionGen, x = S.find(s => fieldOk(s, 'float') && setF(s, 'float', 1, { src: 'demo' }, g) && passes(s)); setF(x, 'float', 250, { src: 'demo' }, g); return passes(x) });
      assert(cleared, 'cleared box still filters');
    } finally { await done(s) }
  });

  test('integrity', 'float filter in a scanner box\'s own filters: unknown float fails', async ({ url }) => {
    const s = await open(url);
    try {
      const syms = await setup(s.page);
      const r = await ev(s.page, q => { const b = { cfg: { useF: true, f: { fl: '20' } } }, pf = passF(b); return q.map(k => pf(bySym(k))) }, syms);
      assert(r[0] && !r[1] && !r[2] && !r[3], 'box filter: ' + JSON.stringify(r));
    } finally { await done(s) }
  });

  test('integrity', 'Live with no Alpha Vantage float data: the default box keeps rows, a typed value removes them', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await ev(s.page, () => { live.key = 'K'; live.secret = 'S'; store.set('avkey', ''); startLive() });
      await waitFor(s.page, () => MODE === 'live' && conn.parts.quotes && conn.parts.quotes.ok, { timeout: 8000 });
      await ev(s.page, () => { boxes[0].k = 'gain'; dirty.scan = true; renderScan() });
      await s.page.waitForTimeout(400);
      const before = await ev(s.page, () => ({ unknown: S.filter(scanUniverse).every(s => s.float == null), rows: document.querySelectorAll('#sb0 tr[data-s]').length, na: [...document.querySelectorAll('#sb0 tr[data-s]')].some(r => /N\/A/.test(r.textContent)) }));
      assert(before.unknown, 'mock unexpectedly has float data');
      assert(before.rows > 0 && before.na, 'default box emptied Live scanners or float not N/A: ' + JSON.stringify(before));
      assert(await ev(s.page, () => scanList('lowf').length === 0 && S.every(s => pillarsU(s)[4] === null)), 'unknown float qualified for low float');
      await typeFloat(s.page, '20');
      await ev(s.page, () => { dirty.scan = true; renderScan() });
      const after = await ev(s.page, () => document.querySelectorAll('#sb0 tr[data-s]').length);
      assert(after === 0, 'user-set threshold let unknown floats through: ' + after + ' rows');
    } finally { await done(s) }
  });
};
