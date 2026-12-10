// Stage 3 tests: freshness rules, failed refreshes, halts and the calendar.
// Mock Alpaca only: these prove the app's handling, not how the real service answers.
const fs = require('fs');
const path = require('path');
const { open, ev, waitFor, SYMS, prevTrading, refTrading } = require('./lib');
const { KEYS, DEMO, live, noDemo, done } = require('./integrity-common');

module.exports = (test, assert, dir) => {
  /* ---------- freshness ---------- */
  test('integrity', 'streamed price: provider trade time and the 2 minute rule, even with the stream connected', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await live(s.page);
      const r = await ev(s.page, () => { setPart('stream', true, '', sessionGen); live.subs.add('TSTA'); const g = sessionGen;
        onTrade({ S: 'TSTA', p: 5.1, s: 100, t: new Date(Date.now() - 10e3).toISOString() }, g); const a = freshOf(bySym('TSTA'), 'px');
        onTrade({ S: 'TSTA', p: 5.2, s: 100, t: new Date(Date.now() - 5 * 60e3).toISOString() }, g); const b = freshOf(bySym('TSTA'), 'px');
        return { a, b, via: recF(bySym('TSTA'), 'px').via, stream: conn.parts.stream.ok } });
      assert(r.via === 'stream' && r.stream, JSON.stringify(r));
      assert(r.a.state === 'fresh', 'recent trade not fresh: ' + JSON.stringify(r.a));
      assert(r.b.state === 'stale' && (/No trade since/.test(r.b.label) || /Regular session closed/.test(r.b.label)), 'old trade with connected stream: ' + JSON.stringify(r.b));
    } finally { await done(s) }
  });
  test('integrity', 'snapshot-only price: retrieval time and the 45 second rule', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await live(s.page);
      const r = await ev(s.page, () => { const x = bySym('TSTB'), g = sessionGen;
        setF(x, 'px', 9, { src: 'alpaca-iex', pt: Date.now() - 600e3, rt: Date.now() - 10e3, via: 'snapshot' }, g); const a = freshOf(x, 'px');
        setF(x, 'px', 9, { src: 'alpaca-iex', pt: Date.now() - 600e3, rt: Date.now() - 60e3, via: 'snapshot' }, g); const b = freshOf(x, 'px');
        return { a, b } });
      assert(r.a.state === 'fresh', 'fresh snapshot: ' + JSON.stringify(r.a));
      assert(r.b.state === 'stale', 'old snapshot: ' + JSON.stringify(r.b));
    } finally { await done(s) }
  });
  test('integrity', 'stale quote, regular-session-closed wording and unconfirmed extended hours', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { quoteAge: 40e3 } });
    try {
      await live(s.page);
      // the Alpaca clock decides open or closed in Live: open for the quote check, then closed
      const r = await ev(s.page, () => { const n = Date.now(), x = bySym('TSTA'); cal.clock = { open: true, ts: n, next_open: n + 864e5, next_close: n + 3600e3, rt: n }; const q = freshOf(x, 'lq');
        cal.clock = { open: false, ts: n, next_open: n + 3600e3, next_close: n + 7200e3, rt: n };
        const p = freshOf(x, 'px'); sel = 'TSTA'; return { q, p, sess: sessNote(), tag: tagF(x, 'px') } });
      assert(r.q.state === 'stale' && /Stale quote/.test(r.q.label), 'quote: ' + JSON.stringify(r.q));
      assert(/^Regular session closed · last trade at/.test(r.p.label) && !/Market closed/.test(r.tag) && !/>Closed/.test(r.tag), 'closed wording: ' + JSON.stringify(r.p));
      assert(/times not confirmed/.test(r.sess), 'extended hours: ' + r.sess);
    } finally { await done(s) }
  });
  test('integrity', 'stale price or volume never qualifies a stock, but it stays visible', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await live(s.page);
      // regular session open by the clock, so the result does not depend on the time the test runs
      const r = await ev(s.page, () => { const n = Date.now(); cal.clock = { open: true, ts: n, next_open: n + 864e5, next_close: n + 3600e3, rt: n }; const x = bySym('TSTA'); const before = scanList('gain').map(s => s.sym).includes('TSTA');
        setF(x, 'px', x.px, { src: 'alpaca-iex', pt: Date.now() - 600e3, rt: Date.now() - 600e3, via: 'snapshot' }, sessionGen);
        pins.add('TSTA'); boxes[0].k = 'gain'; renderScan(); const after = scanList('gain').map(s => s.sym).includes('TSTA');
        const row = document.querySelector('#sb0 tr[data-s=TSTA]'); pins.delete('TSTA'); return { before, after, shown: !!row, tag: row ? row.querySelector('.fs') && row.querySelector('.fs').textContent : '' } });
      assert(r.before && !r.after, 'stale stock qualified: ' + JSON.stringify(r));
      assert(r.shown && /Stale/.test(r.tag), 'pinned stale stock not shown with its tag: ' + JSON.stringify(r));
    } finally { await done(s) }
  });
  test('integrity', 'previous-day values: valid all day, not usable when from an older day', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await live(s.page);
      const r = await ev(s.page, () => { const x = bySym('TSTA'), want = prevTradingDay();
        setF(x, 'prev', x.prev, { src: 'alpaca-iex', pt: Date.parse(want + 'T05:00:00Z'), rt: Date.now() - 6 * 3600e3 }, sessionGen); const a = freshOf(x, 'prev'), ua = usable(x, 'prev');
        setF(x, 'prev', x.prev, { src: 'alpaca-iex', pt: Date.parse(want + 'T05:00:00Z') - 5 * 864e5, rt: Date.now() }, sessionGen); const b = freshOf(x, 'prev'), ub = usable(x, 'prev');
        return { a, ua, b, ub, chgScan: scanVal(x, 'chg') } });
      assert(r.a.state === 'valid' && r.ua, 'previous trading day value: ' + JSON.stringify(r.a));
      assert(r.b.state === 'invalid' && !r.ub && /not the previous trading day/.test(r.b.label) && r.chgScan === null, 'older value: ' + JSON.stringify(r));
    } finally { await done(s) }
  });

  /* ---------- failures ---------- */
  test('integrity', 'failed refresh keeps the value: fresh while inside its window, stale after, error shown apart', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await live(s.page);
      const r = await ev(s.page, () => { const x = bySym('TSTC'), g = sessionGen, rt0 = Date.now() - 10e3;
        setF(x, 'px', 12.5, { src: 'alpaca-iex', pt: rt0 - 1000, rt: rt0, via: 'snapshot' }, g); failF(x, 'px', 'Alpaca 429', g);
        const m = recF(x, 'px'), a = { v: x.px, src: m.src, pt: m.pt, rt: m.rt, st: m.st, err: m.err && m.err.msg, f: freshOf(x, 'px').state, tag: tagF(x, 'px') };
        m.rt = Date.now() - 60e3; const b = { v: x.px, f: freshOf(x, 'px').state, err: !!m.err, tag: tagF(x, 'px') }; return { a, b, rt0 } });
      assert(r.a.v === 12.5 && r.a.src === 'alpaca-iex' && r.a.rt === r.rt0 && r.a.pt === r.rt0 - 1000 && r.a.st === 'ok', 'value or metadata changed: ' + JSON.stringify(r.a));
      assert(r.a.f === 'fresh' && r.a.err === 'Alpaca 429' && /refresh failed/.test(r.a.tag), 'inside window: ' + JSON.stringify(r.a));
      assert(r.b.v === 12.5 && r.b.f === 'stale' && r.b.err && /refresh failed/.test(r.b.tag), 'past window: ' + JSON.stringify(r.b));
    } finally { await done(s) }
  });
  test('integrity', 'initial fetch failure: N/A with the error reason', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await live(s.page);
      const r = await ev(s.page, () => { const x = liveStock('NEWX'); failF(x, 'px', 'Alpaca 500', sessionGen); return { v: x.px, st: recF(x, 'px').st, why: recF(x, 'px').why, cell: naCell(x, 'price'), shown: FLD.price[3](x.px) } });
      assert(r.v === null && r.st === 'error' && r.why === 'Alpaca 500' && /title="Alpaca 500"/.test(r.cell) && r.shown === 'N/A', JSON.stringify(r));
    } finally { await done(s) }
  });
  test('integrity', 'halt status: unsupported in Live and Replay, Demo values in Demo Data', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      const d = await ev(s.page, () => S.map(x => { const r = recF(x, 'halt'); return { st: r.st, src: r.src, ok: typeof x.halt === 'number' && r.v === x.halt } }));
      assert(d.every(x => x.st === 'ok' && x.src === 'demo' && x.ok), 'Demo: ' + JSON.stringify(d.find(x => !(x.st === 'ok' && x.src === 'demo' && x.ok))));
      await live(s.page);
      const l = await ev(s.page, () => { const x = bySym('TSTA'), r = recF(x, 'halt'); return { st: r.st, why: r.why, col: FLD.halts[2](x) } });
      assert(l.st === 'unsupported' && /not in Alpaca/.test(l.why) && l.col === null, 'Live: ' + JSON.stringify(l));
      await ev(s.page, () => startReplay({ syms: ['TSTA', 'TSTB'], date: '2026-12-04', start: 34200 }));
      const p = await ev(s.page, () => recF(S[0], 'halt').st);
      assert(p === 'unsupported', 'Replay: ' + p);
    } finally { await done(s) }
  });

  /* ---------- calendar ---------- */
  test('integrity', 'calendar: holidays and early closes from regular open and close; session fields ignored', async ({ url }) => {
    const ref = refTrading(), early = prevTrading(ref), hol = prevTrading(early);
    const s = await open(url, { mockAlpaca: { holiday: hol, earlyClose: early } });
    try {
      await live(s.page); await s.page.waitForTimeout(500);
      const r = await ev(s.page, ([e, h]) => ({ st: cal.st, e: cal.days[e], h: cal.days[h] || null, keys: Object.keys(cal.days[e] || {}) }), [early, hol]);
      assert(r.st === 'ok' && r.e && r.e.close === 13 * 3600 && r.e.open === 9.5 * 3600 && r.h === null, JSON.stringify(r));
      assert(r.keys.join() === 'open,close', 'deprecated session fields used: ' + r.keys);
    } finally { await done(s) }
  });
};
