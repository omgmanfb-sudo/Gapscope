// Stage 3 final correction, finding 4: tests for criteria that were met by inspection only (21, 25, 27,
// 28, 30). Thresholds are the app's own (FR in components/freshness.js); these tests do not change them.
// Mock Alpaca only.
const { open, ev, waitFor } = require('./lib');
const { live, done } = require('./integrity-common');

module.exports = (test, assert) => {
  // Live with the Alpaca clock forced open, so session-closed wording does not depend on the time of day
  const openLive = async page => { await live(page); await ev(page, () => { const n = Date.now(); cal.clock = { open: true, ts: n, next_open: n + 864e5, next_close: n + 3600e3, rt: n } }) };

  test('integrity', 'display: unknown pillar inputs show "?" with an "Unknown" tooltip in the chart header', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await openLive(s.page);
      await ev(s.page, () => { sel = 'TSTA'; dirty.chart = true });
      await s.page.waitForTimeout(600);
      const r = await ev(s.page, () => { const sp = [...document.querySelectorAll('#pillars span')]; return { all: sp.map(x => x.textContent), unk: sp.filter(x => x.classList.contains('unk')).map(x => [x.textContent, x.title]), fl: floatU(bySym('TSTA')) } });
      assert(r.fl === null, 'float should be unknown without an Alpha Vantage key: ' + JSON.stringify(r));
      const f = r.unk.find(x => /Float/.test(x[0]));
      assert(f && f[0] === '? Float <10M' && /^Unknown/.test(f[1]), 'float pillar: ' + JSON.stringify(r));
      assert(!r.all.some(x => /^✓ Float/.test(x)), 'unknown float shown as met: ' + JSON.stringify(r));
    } finally { await done(s) }
  });

  test('integrity', 'display: snapshot-only price past 45 s reads "Stale · retrieved … ago" in its tag', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await openLive(s.page);
      const r = await ev(s.page, () => { const x = bySym('TSTB'), g = sessionGen;
        setF(x, 'px', 9, { src: 'alpaca-iex', pt: Date.now() - 600e3, rt: Date.now() - 60e3, via: 'snapshot' }, g);
        return { f: freshOf(x, 'px'), tag: tagF(x, 'px') } });
      assert(r.f.state === 'stale' && /^Stale · retrieved 1m( 0s)? ago$|^Stale · retrieved 60s ago$/.test(r.f.label), 'label: ' + JSON.stringify(r.f));
      assert(r.tag.includes('>' + r.f.label + '<') && /Retrieved: /.test(r.tag), 'tag: ' + r.tag);
    } finally { await done(s) }
  });

  test('integrity', 'display: open, high and low follow the price freshness rule', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await openLive(s.page);
      const r = await ev(s.page, () => { const x = bySym('TSTC'), g = sessionGen, out = [];
        for (const age of [5e3, 90e3]) {
          setF(x, 'px', 15, { src: 'alpaca-iex', pt: Date.now() - age, rt: Date.now() - age, via: 'snapshot' }, g);
          // the daily-bar fields keep their own (older) provider time; their freshness still follows the price
          ['open', 'hi', 'lo'].forEach(f => setF(x, f, 14, { src: 'alpaca-iex', pt: Date.now() - 36e5, rt: Date.now() - age, via: 'snapshot' }, g));
          out.push({ px: freshOf(x, 'px'), o: freshOf(x, 'open'), h: freshOf(x, 'hi'), l: freshOf(x, 'lo'), u: ['px', 'open', 'hi', 'lo'].map(f => usable(x, f)) });
        }
        return out });
      const same = a => JSON.stringify(a.o) === JSON.stringify(a.px) && JSON.stringify(a.h) === JSON.stringify(a.px) && JSON.stringify(a.l) === JSON.stringify(a.px);
      assert(r[0].px.state === 'fresh' && same(r[0]) && r[0].u.every(Boolean), 'fresh price: ' + JSON.stringify(r[0]));
      assert(r[1].px.state === 'stale' && same(r[1]) && !r[1].u.some(Boolean), 'stale price: ' + JSON.stringify(r[1]));
    } finally { await done(s) }
  });

  test('integrity', 'display: float 30 days, profile 7 days and news list 5 minutes age to stale with "retrieved" wording', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await openLive(s.page);
      const r = await ev(s.page, () => { const g = sessionGen, D = 864e5, x = bySym('TSTA'), h = { sym: 'TSTA' }, n = { sym: 'TSTA' }, o = {};
        const at = (obj, f, v, age) => { setF(obj, f, v, { src: 'test', pt: null, rt: Date.now() - age }, g); return freshOf(obj, f) };
        o.fIn = at(x, 'float', 5e6, 29 * D); o.fOut = at(x, 'float', 5e6, 31 * D); o.fWant = new Date(Date.now() - 31 * D).toLocaleDateString();
        o.pIn = at(h, 'profile', { name: 'Test Co' }, 6 * D); o.pOut = at(h, 'profile', { name: 'Test Co' }, 8 * D); o.pWant = new Date(Date.now() - 8 * D).toLocaleDateString();
        o.nIn = at(n, 'news', [], 4 * 60e3); o.nOut = at(n, 'news', [], 6 * 60e3); o.nWant = etTime(Date.now() - 6 * 60e3);
        o.fU = usable(x, 'float'); return o });
      assert(r.fIn.state === 'fresh' && r.fOut.state === 'stale' && r.fOut.label === 'Stale · retrieved ' + r.fWant && !r.fU, 'float: ' + JSON.stringify(r));
      assert(r.pIn.state === 'fresh' && r.pOut.state === 'stale' && r.pOut.label === 'Stale · retrieved ' + r.pWant, 'profile: ' + JSON.stringify(r));
      assert(r.nIn.state === 'fresh' && r.nOut.state === 'stale' && r.nOut.label === 'List stale · retrieved ' + r.nWant, 'news: ' + JSON.stringify(r));
    } finally { await done(s) }
  });

  test('integrity', 'display: previous-day values say "calendar not confirmed" when the calendar is unavailable', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { failOn: { calendar: 500 } } });
    try {
      await live(s.page);
      const r = await ev(s.page, () => { const x = bySym('TSTA'); return { want: prevTradingDay(), p: freshOf(x, 'prev'), a: freshOf(x, 'avg'), tag: tagF(x, 'prev'), cal: conn.parts.calendar, u: usable(x, 'prev') } });
      assert(r.want === null && r.cal && !r.cal.ok, 'calendar should be unavailable: ' + JSON.stringify(r));
      assert(r.p.state === 'valid' && r.p.label === 'calendar not confirmed' && r.a.label === 'calendar not confirmed', 'label: ' + JSON.stringify(r));
      assert(r.tag.includes('>calendar not confirmed<') && r.u === true, 'tag or usability: ' + JSON.stringify(r));
    } finally { await done(s) }
  });
};
