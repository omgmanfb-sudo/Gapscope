// Stage 3 tests: field records, setF/failF sessions, N/A and zero.
// Mock Alpaca only: these prove the app's handling, not how the real service answers.
const fs = require('fs');
const path = require('path');
const { open, ev, waitFor, SYMS, prevTrading, refTrading } = require('./lib');
const { KEYS, DEMO, live, noDemo, done } = require('./integrity-common');

module.exports = (test, assert, dir) => {
  /* ---------- value and metadata consistency ---------- */
  const TRACKED = ['px', 'prev', 'open', 'hi', 'lo', 'vol', 'avg', 'lq', 'float', 'halt', 'cat'];
  const consistent = page => ev(page, T => { const bad = []; S.forEach(s => T.concat(s.replay ? ['rnews'] : []).forEach(f => { const r = recF(s, f); if (!r || r.v !== s[f]) bad.push(s.sym + '.' + f) })); return bad }, TRACKED);
  test('integrity', 'every tracked field matches its record on every update path', async ({ url }) => {
    // no code outside field-meta.js may assign a tracked field directly
    const files = ['data', 'components', 'pages', 'app'].flatMap(d => fs.readdirSync(path.join(dir, d)).map(f => path.join(dir, d, f)));
    // any object, any spelling of the assignment; alc.vol is the alert sound volume, not a stock field
    const FIELD = /\b(?!alc\.)[A-Za-z_$][\w$]*\.(px|prev|open|hi|lo|vol|avg|lq|float|halt|cat|rnews)\s*(=(?!=)|\+=|-=|\+\+|--)|\[\s*['"](px|prev|open|hi|lo|vol|avg|lq|float|halt|cat|rnews)['"]\s*\]\s*=(?!=)/;
    const direct = files.filter(f => !f.endsWith('field-meta.js')).flatMap(f => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]))
      .filter(([, , l]) => FIELD.test(l) || /\.(rnews|news)\.(push|unshift|splice)\(/.test(l)).map(([f, i]) => path.basename(f) + ':' + i);
    assert(!direct.length, 'direct writes outside setF: ' + direct);
    // inside field-meta.js, only setF and failF assign a field value (o[f]=), and initFields goes through setF
    const meta = fs.readFileSync(path.join(dir, 'data', 'field-meta.js'), 'utf8').split('\n');
    const writers = meta.filter(l => /\b[os]\[f\]\s*=(?!=)/.test(l)).map(l => (l.match(/function (\w+)/) || ['', '(inside ' + (meta.slice(0, meta.indexOf(l)).reverse().find(x => /function \w+/.test(x)) || '').match(/function (\w+)/)[1] + ')'])[1]);
    assert(writers.length === 2 && writers.every(w => /setF|failF/.test(w)), 'field writers in field-meta.js: ' + writers);
    assert(/function initFields[^\n]*setF\(/.test(meta.join('\n')), 'initFields does not use setF');
    const s = await open(url, { mockAlpaca: true });
    try {
      await ev(s.page, () => speedBtn(60)); await s.page.waitForTimeout(1500);
      let bad = await consistent(s.page); assert(!bad.length, 'Demo Data: ' + bad.slice(0, 5));
      await live(s.page);
      await ev(s.page, () => { live.subs.add('TSTA'); const now = new Date().toISOString(); onTrade({ S: 'TSTA', p: 5.55, s: 300, t: now }, sessionGen); onQuote({ S: 'TSTA', bp: 5.5, ap: 5.6, t: now }, sessionGen) });
      await ev(s.page, () => { const s = bySym('TSTB'); saveFloat(s, 3.3, sessionGen); const h = profOf('TSTA'); setF(h, 'profile', { name: 'X' }, { src: 'finnhub' }, sessionGen) });
      bad = await consistent(s.page); assert(!bad.length, 'Live: ' + bad.slice(0, 5));
      const held = await ev(s.page, () => { const h = profOf('TSTA'); return recF(h, 'profile').v === h.profile });
      assert(held, 'profile record out of step');
      await ev(s.page, () => startReplay({ syms: ['TSTA', 'TSTB', 'TSTC', 'TSTD'], date: '2026-12-04', start: 34200 }));
      await ev(s.page, () => speedBtn(60)); await s.page.waitForTimeout(1200);
      bad = await consistent(s.page); assert(!bad.length, 'Replay: ' + bad.slice(0, 5));
    } finally { await done(s) }
  });
  test('integrity', 'writes from an older session are refused by setF and failF', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await live(s.page);
      const r = await ev(s.page, () => { const g = sessionGen, a = bySym('TSTA'); newDay(); const b = S[0], px = b.px;
        return { set: setF(b, 'px', 1, {}, g), fail: failF(b, 'px', 'x', g), none: setF(b, 'px', 1, {}), oldObj: setF(a, 'px', 1, {}, g), same: b.px === px && !recF(b, 'px').err } });
      assert(!r.set && !r.fail && !r.none && !r.oldObj && r.same, JSON.stringify(r));
    } finally { await done(s) }
  });


  /* ---------- N/A and zero ---------- */
  test('integrity', 'zero versus unknown: N/A for missing previous close, 0 stays 0, unknown sorts last and fails conditions', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { noPrev: ['TSTD'], zeroVol: ['TSTC'] } });
    try {
      await live(s.page);
      const r = await ev(s.page, () => { const d = bySym('TSTD'), c = bySym('TSTC');
        const up = sortBy(S.filter(x => /^TST/.test(x.sym)), 'chg', 1).map(x => x.sym), dn = sortBy(S.filter(x => /^TST/.test(x.sym)), 'chg', -1).map(x => x.sym);
        return { chg: chg(d), cell: cell('chg', d), why: naWhy(d, 'chg'), vol: c.vol, volTxt: FLD.vol[3](c.vol), up: up[up.length - 1], dn: dn[dn.length - 1],
          cond: condOk({ f: 'chg', op: '<', v: '1000' }, d), pass: passes(d), gap: FLD.gap[2](d), prev: d.prev, rv: rvol(d) } });
      assert(r.chg === null && /N\/A/.test(r.cell) && /no previous close/i.test(r.why) && r.gap === null && r.prev === null, 'missing previous close: ' + JSON.stringify(r));
      assert(r.vol === 0 && r.volTxt === '0', 'genuine zero volume: ' + JSON.stringify(r));
      assert(r.up === 'TSTD' && r.dn === 'TSTD', 'unknown not last: ' + r.up + ' ' + r.dn);
      assert(r.cond === false && r.pass === false, 'unknown passed a condition: ' + JSON.stringify(r));
    } finally { await done(s) }
  });
  test('integrity', 'Volume vs yesterday: same result as the Stage 2 formula, N/A when unknown', async ({ url }) => {
    const s = await open(url);
    try {
      await ev(s.page, () => speedBtn(20)); await s.page.waitForTimeout(1200);
      const r = await ev(s.page, () => { const diff = S.map(x => Math.abs(rvol(x) - (x.avg ? x.vol / Math.max(1, x.avg * 1e6 * expFrac(t)) : 0))).reduce((a, b) => Math.max(a, b), 0);
        const x = S[0]; setF(x, 'avg', null, { src: 'demo', st: 'missing', why: 'test' }, sessionGen); return { diff, na: rvol(x), txt: FLD.rvol[3](rvol(x)), head: COLS.rvol } });
      assert(r.diff < 1e-12, 'calculation changed by ' + r.diff);
      assert(r.na === null && r.txt === 'N/A' && r.head === 'Vol/Yday', JSON.stringify(r));
    } finally { await done(s) }
  });

  test('integrity', 'new stocks are set up through setF: pending records, refused for an older session', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      const r = await ev(s.page, T => { const g = sessionGen, a = initFields({ sym: 'NEW1' }, g), old = initFields({ sym: 'NEW2' }, g - 1);
        return { ok: !!a && T.every(f => a[f] === null && a.m[f].st === 'pending' && a.m[f].v === null), old } }, ['px', 'prev', 'open', 'hi', 'lo', 'vol', 'avg', 'lq', 'float', 'halt', 'cat']);
      assert(r.ok && r.old === null, JSON.stringify(r));
    } finally { await done(s) }
  });
  test('integrity', 'a symbol looked up in Live gets its values and records', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { anySymbol: true } });
    try {
      await live(s.page);
      await ev(s.page, () => gotoSym('ZZZQ')); await s.page.waitForTimeout(500);
      const r = await ev(s.page, () => { const x = bySym('ZZZQ'); return x && { px: x.px, st: recF(x, 'px').st, src: recF(x, 'px').src, lookup: !!(store.get('watch', []) || []).includes('ZZZQ') } });
      assert(r && r.px > 0 && r.st === 'ok' && r.src === 'alpaca-iex' && r.lookup, 'looked-up symbol has no values: ' + JSON.stringify(r));
    } finally { await done(s) }
  });
  test('integrity', 'snapshot daily-bar values carry the daily bar time, prices the trade time, both apart from retrieval', async ({ url }) => {
    for (const mock of [{}, { noBarTime: true }]) {
      const s = await open(url, { mockAlpaca: Object.assign({ tradeAge: 5000 }, mock) });
      try {
        await live(s.page);
        const r = await ev(s.page, () => { const x = bySym('TSTB'), g = f => { const m = recF(x, f); return { pt: m.pt, rt: m.rt } }; return { px: g('px'), open: g('open'), hi: g('hi'), lo: g('lo'), vol: g('vol'), prev: g('prev'), now: Date.now() } });
        const day = Date.parse(refTrading() + 'T05:00:00Z');
        for (const f of ['open', 'hi', 'lo', 'vol']) {
          if (mock.noBarTime) assert(r[f].pt === null, f + ' got a time Alpaca did not send: ' + JSON.stringify(r[f]));
          else assert(r[f].pt === day && r[f].pt !== r.px.pt, f + ' provider time is not the daily bar time: ' + JSON.stringify({ f: r[f], px: r.px, day }));
          assert(r[f].rt > r.now - 60e3 && r[f].rt !== r[f].pt, f + ' retrieval time: ' + JSON.stringify(r[f]));
        }
        assert(Math.abs(r.px.pt - (r.now - 5000)) < 60e3 && r.px.rt !== r.px.pt, 'price times: ' + JSON.stringify(r.px));
      } finally { await done(s) }
    }
  });
};
