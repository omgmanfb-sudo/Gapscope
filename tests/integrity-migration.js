// Stage 3 tests: schema 2 migration and preservation.
// Mock Alpaca only: these prove the app's handling, not how the real service answers.
const fs = require('fs');
const path = require('path');
const { open, ev, waitFor, SYMS, prevTrading, refTrading } = require('./lib');
const { KEYS, DEMO, live, noDemo, done } = require('./integrity-common');

module.exports = (test, assert, dir) => {
  /* ---------- migration ---------- */
  const OLD1 = { gs_schema: '1', gs_akey: '"TESTKEYID"', gs_asec: '"TESTSECRET"', gs_fhkey: '"TESTFH"', gs_theme: '"dark"',
    gs_flt: JSON.stringify({ TSTA: [4.5, 1765000000000], TSTB: [0, 1765000000001] }),
    gs_prof: JSON.stringify({ TSTA: { name: 'Test Co', sector: 'Tech', at: 1765000000002, sharesOut: 0 } }),
    gs_customAl: JSON.stringify([{ id: 'z', f: 'chg', op: '>', v: 0, on: true }]) };
  test('integrity', 'migration to schema 2 keeps values, keys and settings', async ({ url }) => {
    const s = await open(url, { storage: OLD1 });
    try {
      const r = await ev(s.page, () => ({ schema: store.get('schema'), flt: store.get('flt'), prof: store.get('prof'), ak: localStorage.getItem('gs_akey'), as: localStorage.getItem('gs_asec'), fh: localStorage.getItem('gs_fhkey'), th: localStorage.getItem('gs_theme'), al: localStorage.getItem('gs_customAl') }));
      assert(r.schema === 2, 'schema ' + r.schema);
      assert(r.ak === OLD1.gs_akey && r.as === OLD1.gs_asec && r.fh === OLD1.gs_fhkey && r.th === OLD1.gs_theme && r.al === OLD1.gs_customAl, 'keys or settings changed: ' + JSON.stringify(r));
      assert(r.flt.TSTA.v === 4.5 && r.prof.TSTA.name === 'Test Co' && r.prof.TSTA.at === 1765000000002, 'values changed: ' + JSON.stringify(r));
    } finally { await done(s) }
  });
  test('integrity', 'migration invents no provider or timestamp', async ({ url }) => {
    const s = await open(url, { storage: OLD1, mockAlpaca: true });
    try {
      const st = await ev(s.page, () => ({ flt: store.get('flt'), prof: store.get('prof') }));
      assert(st.flt.TSTA.src === 'alphavantage' && st.flt.TSTA.rt === 1765000000000 && !('pt' in st.flt.TSTA), 'float provenance: ' + JSON.stringify(st.flt.TSTA));
      assert(st.prof.TSTA.src === 'cache:unknown' && st.prof.TSTA.rt === null && !('pt' in st.prof.TSTA), 'profile provenance: ' + JSON.stringify(st.prof.TSTA));
      await live(s.page);
      const r = await ev(s.page, () => { const f = recF(bySym('TSTA'), 'float'), p = recF(profOf('TSTA'), 'profile'); return { f: [f.src, f.rt, f.pt], p: [p.src, p.rt, p.pt], pf: freshOf(profOf('TSTA'), 'profile').label } });
      assert(r.f[0] === 'cache:alphavantage' && r.f[1] === 1765000000000 && r.f[2] === null, 'float record: ' + r.f);
      assert(r.p[0] === 'cache:unknown' && r.p[1] === null && r.p[2] === null && /source unknown · age unknown/.test(r.pf), 'profile record: ' + JSON.stringify(r));
    } finally { await done(s) }
  });
  test('integrity', 'migrated profile shows its preserved save time as "saved on"; source and age stay unknown', async ({ url }) => {
    const s = await open(url, { storage: OLD1, mockAlpaca: true });
    try {
      await live(s.page);
      await ev(s.page, () => { gotoSym('TSTA'); infoKey = ''; renderInfo() });
      await s.page.waitForTimeout(1500);
      const r = await ev(s.page, () => { const t = document.querySelector('#info .ihd .fs'); return { txt: t && t.textContent, tip: t && t.title, want: new Date(1765000000002).toLocaleDateString(), p: store.get('prof').TSTA } });
      assert(r.txt && r.txt.includes('source unknown · age unknown · saved on ' + r.want), 'tag text: ' + JSON.stringify(r));
      assert(/Source: cache:unknown/.test(r.tip) && /Retrieved: unknown/.test(r.tip) && /Saved on: /.test(r.tip) && !/Provider time/.test(r.tip), 'tooltip: ' + r.tip);
      assert(r.p.at === 1765000000002 && r.p.rt === null && r.p.src === 'cache:unknown' && r.p.name === 'Test Co', 'saved profile changed: ' + JSON.stringify(r.p));
    } finally { await done(s) }
  });
  test('integrity', 'a genuine historical zero survives migration', async ({ url }) => {
    const s = await open(url, { storage: OLD1, mockAlpaca: true });
    try {
      const st = await ev(s.page, () => ({ f: store.get('flt').TSTB, so: store.get('prof').TSTA.sharesOut, al: JSON.parse(localStorage.getItem('gs_customAl'))[0].v }));
      assert(st.f.v === 0 && st.so === 0 && st.al === 0, 'zero changed: ' + JSON.stringify(st));
      await live(s.page);
      const r = await ev(s.page, () => ({ v: bySym('TSTB').float, st: recF(bySym('TSTB'), 'float').st, txt: ffl(bySym('TSTB').float) }));
      assert(r.v === 0 && r.st === 'ok' && r.txt === '0.0M', 'zero float became unknown: ' + JSON.stringify(r));
    } finally { await done(s) }
  });
  test('integrity', 'a schema 1 backup imports and is migrated', async ({ url }) => {
    const s = await open(url);
    try {
      await ev(s.page, () => importAll(new File([JSON.stringify({ app: 'Gapscope', v: 2, schema: 1, data: { gs_flt: JSON.stringify({ TSTA: [2.5, 1765000000000] }), gs_theme: '"dark"' } })], 'b.json')));
      await s.page.waitForTimeout(2500);
      const r = await ev(s.page, () => ({ schema: store.get('schema'), flt: store.get('flt'), th: store.get('theme') }));
      assert(r.schema === 2 && r.flt.TSTA.v === 2.5 && r.flt.TSTA.src === 'alphavantage' && r.th === 'dark', JSON.stringify(r));
    } finally { await done(s) }
  });
};
