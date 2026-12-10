// Stage 3 tests: data integrity, mode handling, provenance, freshness and failure visibility.
// All Live and Replay tests use the mock Alpaca in lib.js. They prove the app's handling of provider
// answers and failures; they do not prove how the real Alpaca service answers.
const fs = require('fs');
const path = require('path');
const { open, ev, waitFor, SYMS, prevTrading, refTrading } = require('./lib');

module.exports = (test, assert, dir) => {
  const KEYS = { gs_akey: '"TESTKEYID"', gs_asec: '"TESTSECRET"' };
  const DEMO = ['ZPHR', 'QRKX', 'NVYQ', 'TRVQ', 'HLXZ'];
  const live = async (page, feed) => {
    await ev(page, f => { live.key = 'K'; live.secret = 'S'; live.feed = f || 'iex'; startLive() }, feed || 'iex');
    await waitFor(page, () => MODE === 'live' && conn.parts.quotes, { timeout: 8000 });
    // the mock has no float data: clear the Float under box so these tests do not depend on it
    await ev(page, () => { $('#fFl').value = ''; dirty.scan = true });
    await page.waitForTimeout(300);
  };
  const noDemo = page => ev(page, d => S.filter(s => d.includes(s.sym)).length, DEMO);
  const done = async s => { await s.browser.close() };

  /* ---------- the mode never changes on failure ---------- */
  test('integrity', 'Live saved without keys: stays in Live, waiting for keys, no Demo Data', async ({ url }) => {
    const s = await open(url, { storage: { gs_mode: '"live"' }, mockAlpaca: true, wait: 1500 });
    try {
      const r = await ev(s.page, () => ({ mode: MODE, st: conn.state, n: S.length, badge: $('#modeB').textContent, bar: !$('#connBar').hidden, dlg: !$('#set').hidden }));
      assert(r.mode === 'live' && r.st === 'waiting' && r.n === 0, 'not waiting in Live: ' + JSON.stringify(r));
      assert(r.badge === 'Live (IEX)' && r.bar && r.dlg, 'badge, bar or dialog wrong: ' + JSON.stringify(r));
      assert(await noDemo(s.page) === 0, 'Demo tickers appeared');
      assert(!s.errors.length, s.errors.join('\n'));
    } finally { await done(s) }
  });
  test('integrity', 'Live with the network down: stays in Live with an error, no Demo Data', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { offline: true } });
    try {
      await ev(s.page, () => { live.key = 'K'; live.secret = 'S'; startLive() });
      await waitFor(s.page, () => conn.state === 'error', { timeout: 8000 });
      const r = await ev(s.page, () => ({ mode: MODE, n: S.length, msg: conn.msg, bar: !$('#connBar').hidden }));
      assert(r.mode === 'live' && r.n === 0 && /reach Alpaca/i.test(r.msg) && r.bar, JSON.stringify(r));
      assert(await noDemo(s.page) === 0, 'Demo tickers appeared');
    } finally { await done(s) }
  });
  test('integrity', 'stream error 406 marks the stream part and keeps Live', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await live(s.page);
      const r = await ev(s.page, () => { wsConnect(); live.ws.onmessage({ data: JSON.stringify([{ T: 'error', code: 406, msg: 'connection limit exceeded' }]) });
        return { mode: MODE, st: conn.state, p: Object.assign({}, conn.parts.stream) } });
      assert(r.mode === 'live' && r.p && !r.p.ok && /another device/.test(r.p.msg) && r.st === 'partial', JSON.stringify(r));
    } finally { await done(s) }
  });

  /* ---------- mode and status are separate ---------- */
  test('integrity', 'mode badge stays the same while the status changes', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { failOn: { movers: 503 }, delay: { snapshots: 600 } } });
    try {
      await ev(s.page, () => { live.key = 'K'; live.secret = 'S'; live.feed = 'iex'; startLive() });
      const a = await ev(s.page, () => ({ b: $('#modeB').textContent, st: conn.state, d: $('#dsrc').textContent }));
      await waitFor(s.page, () => conn.parts.quotes, { timeout: 8000 });
      const b = await ev(s.page, () => ({ b: $('#modeB').textContent, st: conn.state, d: $('#dsrc').textContent }));
      await ev(s.page, () => setPart('quotes', false, 'Alpaca 500', sessionGen));
      const c = await ev(s.page, () => ({ b: $('#modeB').textContent, st: conn.state, d: $('#dsrc').textContent }));
      assert(a.b === 'Live (IEX)' && b.b === 'Live (IEX)' && c.b === 'Live (IEX)', 'badge changed: ' + [a.b, b.b, c.b]);
      assert(a.st === 'connecting' && b.st === 'partial' && c.st === 'error', 'states: ' + [a.st, b.st, c.st]);
      assert(/^Partial/.test(b.d) && /^Error/.test(c.d), 'status text: ' + b.d + ' | ' + c.d);
    } finally { await done(s) }
  });

  /* ---------- partial and independent failures ---------- */
  for (const [part, other, banner] of [['movers', 'actives', /Top movers unavailable/], ['actives', 'movers', /Most active unavailable/]]) {
    test('integrity', 'only ' + part + ' fails: shown as partial, other results kept and labelled', async ({ url }) => {
      const s = await open(url, { mockAlpaca: { failOn: { [part]: 503 } } });
      try {
        await live(s.page);
        await ev(s.page, () => { boxes[0].k = 'gain'; boxes[1].k = 'news'; renderScan() });
        const r = await ev(s.page, ([p, o]) => ({ st: conn.state, p: conn.parts[p].ok, o: conn.parts[o].ok, rows: document.querySelectorAll('#sb0 tr[data-s]').length, ban: (document.querySelector('#sb0 .sbanner') || {}).textContent || '' }), [part, other]);
        assert(r.st === 'partial' && r.p === false && r.o === true, JSON.stringify(r));
        assert(r.rows >= 4, 'results from the working source missing: ' + r.rows);
        assert(banner.test(r.ban), 'banner: ' + r.ban);
      } finally { await done(s) }
    });
  }
  test('integrity', 'snapshots, news and calendar failures each show their own part', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { failOn: { news: 500, calendar: 500 } } });
    try {
      await live(s.page); await s.page.waitForTimeout(600);
      const r = await ev(s.page, () => ({ st: conn.state, n: conn.parts.news.ok, c: conn.parts.calendar.ok, q: conn.parts.quotes.ok, msg: conn.msg }));
      assert(r.st === 'partial' && r.n === false && r.c === false && r.q === true, JSON.stringify(r));
      assert(/News unavailable/.test(r.msg) && /Market calendar unavailable/.test(r.msg), r.msg);
    } finally { await done(s) }
    const s2 = await open(url, { mockAlpaca: { failOn: { snapshots: 500 } } });
    try {
      await live(s2.page);
      const r = await ev(s2.page, () => ({ st: conn.state, q: conn.parts.quotes, mode: MODE }));
      assert(r.st === 'error' && !r.q.ok && /500/.test(r.q.msg) && r.mode === 'live', JSON.stringify(r));
    } finally { await done(s2) }
  });
  test('integrity', 'calendar failure does not block quotes or scanners', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { failOn: { calendar: 500, clock: 500 } } });
    try {
      await live(s.page);
      await ev(s.page, () => { boxes[0].k = 'gain'; renderScan(); sel = 'TSTA'; renderInfo() });
      const r = await ev(s.page, () => ({ rows: document.querySelectorAll('#sb0 tr[data-s]').length, q: conn.parts.quotes.ok, sess: sessNote(), ro: regularOpen() }));
      assert(r.rows >= 4 && r.q, 'quotes or scanner blocked: ' + JSON.stringify(r));
      assert(r.sess === 'Market hours unknown' && r.ro === null, JSON.stringify(r));
    } finally { await done(s) }
  });
  test('integrity', 'one scanner source failing leaves every scanner box working', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { failOn: { movers: 503 } } });
    try {
      await live(s.page);
      const r = await ev(s.page, () => { myScans.push({ id: 'u_any', name: 'Over 1 dollar', conds: [{ f: 'price', op: '>', v: '1' }], any: false, sort: 'chg', dir: -1, usef: false });
        scN = 3; applySplit(); boxes[0].k = 'gain'; boxes[1].k = 'u:u_any'; boxes[2].k = 'log'; renderScan(); return [0, 1, 2].map(i => document.querySelectorAll('#sb' + i + ' tr[data-s]').length) });
      assert(r[0] >= 4 && r[1] >= 4 && r[2] >= 1, 'counts: ' + r);
    } finally { await done(s) }
  });
  test('integrity', 'fallback symbols are labelled and never ranked, logged or alerted', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { failOn: { movers: 503, actives: 503 }, anySymbol: true } });
    try {
      await live(s.page);
      await ev(s.page, () => { [0, 1, 2, 3].forEach((i, j) => boxes[i].k = ['gain', 'hod', 'gap', 'run'][j]); scN = 4; applySplit(); renderScan() });
      const r = await ev(s.page, () => ({ fb: S.filter(s => s.orig && s.orig.fallback).map(s => s.sym), rows: document.querySelectorAll('[id^=sb] tr[data-s]').length, log: scanLog.length, hod: hodRows.length, scanAl: alerts.filter(a => a.kind === 'scan' || a.kind === 'hod').length, ban: document.querySelector('#sb0 .sbanner').textContent, fbflag: live.fallback }));
      assert(r.fb.length >= 10 && r.fbflag, 'fallback symbols not loaded: ' + r.fb.length);
      assert(r.rows === 0 && r.log === 0 && r.hod === 0 && r.scanAl === 0, 'fallback symbols treated as results: ' + JSON.stringify(r));
      assert(/fallback symbols/.test(r.ban) && !/watchlist/i.test(r.ban), 'banner: ' + r.ban);
    } finally { await done(s) }
  });

  /* ---------- value and metadata consistency ---------- */
  const TRACKED = ['px', 'prev', 'open', 'hi', 'lo', 'vol', 'avg', 'lq', 'float', 'halt'];
  const consistent = page => ev(page, T => { const bad = []; S.forEach(s => T.forEach(f => { const r = recF(s, f); if (!r || r.v !== s[f]) bad.push(s.sym + '.' + f) })); return bad }, TRACKED);
  test('integrity', 'every tracked field matches its record on every update path', async ({ url }) => {
    // no code outside field-meta.js may assign a tracked field directly
    const files = ['data', 'components', 'pages', 'app'].flatMap(d => fs.readdirSync(path.join(dir, d)).map(f => path.join(dir, d, f)));
    const direct = files.filter(f => !f.endsWith('field-meta.js')).flatMap(f => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]))
      .filter(([, , l]) => /\b(s|ls|x|o)\.(px|prev|open|hi|lo|vol|avg|lq|float|halt)\s*(=(?!=)|\+=|-=)/.test(l)).map(([f, i]) => path.basename(f) + ':' + i);
    assert(!direct.length, 'direct writes outside setF: ' + direct);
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
      const r = await ev(s.page, () => { const x = bySym('TSTA'), q = freshOf(x, 'lq'); const d = calNow().d; cal.days[d] = { open: 0, close: 1 };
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
      const r = await ev(s.page, () => { const x = bySym('TSTA'); const before = scanList('gain').map(s => s.sym).includes('TSTA');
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

  /* ---------- Replay ---------- */
  const REP = Object.assign({ gs_mode: '"replay"', gs_rDate: '"2026-12-04"', gs_rSyms: '"TSTA, TSTB, TSTC, TSTD"', gs_rStart: '34200' }, {});
  test('integrity', 'Replay restores after reload when keys are saved', async ({ url }) => {
    const s = await open(url, { storage: Object.assign({}, REP, KEYS), mockAlpaca: true, wait: 2500 });
    try {
      await waitFor(s.page, () => MODE === 'replay' && S.length === 4, { timeout: 8000 });
      const r = await ev(s.page, () => ({ d: replayDate, st: conn.state, b: $('#modeB').textContent }));
      assert(r.d === '2026-12-04' && r.st === 'ready' && /^Replay 2026-12-04/.test(r.b), JSON.stringify(r));
    } finally { await done(s) }
  });
  test('integrity', 'Replay without saved keys keeps the selection and asks for keys', async ({ url }) => {
    const s = await open(url, { storage: REP, mockAlpaca: true, wait: 1500 });
    try {
      const r = await ev(s.page, () => ({ mode: MODE, st: conn.state, n: S.length, dlg: !$('#set').hidden, m: $('#sMode').value, d: $('#rDate').value, sy: $('#rSyms').value }));
      assert(r.mode === 'replay' && r.st === 'waiting' && r.n === 0, JSON.stringify(r));
      assert(r.dlg && r.m === 'replay' && r.d === '2026-12-04' && /TSTA/.test(r.sy), 'selection not kept: ' + JSON.stringify(r));
      assert(await noDemo(s.page) === 0, 'Demo tickers appeared');
    } finally { await done(s) }
  });
  test('integrity', 'Replay with bad keys or no bars stays in Replay with an error', async ({ url }) => {
    for (const mock of [{ fail: true }, { noBars: true }]) {
      const s = await open(url, { storage: Object.assign({}, REP, KEYS), mockAlpaca: mock, wait: 2500 });
      try {
        await waitFor(s.page, () => conn.state === 'error', { timeout: 8000 });
        const r = await ev(s.page, () => ({ mode: MODE, n: S.length, msg: conn.msg }));
        assert(r.mode === 'replay' && r.n === 0 && r.msg, JSON.stringify(mock) + ' ' + JSON.stringify(r));
        assert(await noDemo(s.page) === 0, 'Demo tickers appeared');
      } finally { await done(s) }
    }
  });
  test('integrity', 'Replay freshness follows the replay clock; later news stays hidden; rt is wall-clock time', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await ev(s.page, () => { live.key = 'K'; live.secret = 'S'; return startReplay({ syms: ['TSTA', 'TSTB'], date: '2026-12-04', start: 34200 }) });
      const r = await ev(s.page, () => { const x = bySym('TSTA'), m = recF(x, 'px'), a = freshOf(x, 'px').state;
        const rtWall = Math.abs(m.rt - Date.now()) < 120e3, ptDay = et(m.pt).d, notClock = m.rt !== replayMs(t);
        m.pt = replayMs(t - 600); const b = freshOf(x, 'px');
        x.rnews = [{ h: 'Earlier', t: t - 60, pt: replayMs(t - 60), rt: Date.now() }, { h: 'Later', t: t + 3600, pt: replayMs(t + 3600), rt: Date.now() }];
        sel = 'TSTA'; infoKey = ''; renderInfo(); const txt = $('#info').textContent; return { a, b, rtWall, ptDay, notClock, early: txt.includes('Earlier'), late: txt.includes('Later') } });
      assert(r.a === 'fresh' && r.b.state === 'stale' && /\(replay\)/.test(r.b.label), 'replay freshness: ' + JSON.stringify(r));
      assert(r.rtWall && r.notClock && r.ptDay === '2026-12-04', 'timestamps: ' + JSON.stringify(r));
      assert(r.early && !r.late, 'news after the replay clock shown: ' + JSON.stringify(r));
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

  /* ---------- mode switching ---------- */
  test('integrity', 'switching modes with a slow reply in flight leaks nothing', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { delay: { snapshots: 1200, news: 1200 } } });
    try {
      await ev(s.page, () => { live.key = 'K'; live.secret = 'S'; startLive() });
      await s.page.waitForTimeout(200);
      await ev(s.page, () => newDay());
      await s.page.waitForTimeout(2000);
      const a = await ev(s.page, () => ({ mode: MODE, tst: S.filter(x => /^TST/.test(x.sym)).length, al: alerts.filter(x => /TST/.test(x.sym + x.msg)).length, log: scanLog.filter(x => /^TST/.test(x.sym)).length }));
      assert(a.mode === 'sim' && !a.tst && !a.al && !a.log, 'Live leaked into Demo Data: ' + JSON.stringify(a));
      await ev(s.page, () => { startLive() }); await s.page.waitForTimeout(200);
      await ev(s.page, () => { startReplay({ syms: ['TSTA'], date: '2026-12-04', start: 34200 }).catch(() => {}) });
      await s.page.waitForTimeout(2500);
      const b = await ev(s.page, () => ({ mode: MODE, syms: S.map(x => x.sym), live: S.some(x => x.live) }));
      assert(b.mode === 'replay' && b.syms.join() === 'TSTA' && !b.live, 'Live leaked into Replay: ' + JSON.stringify(b));
    } finally { await done(s) }
  });
  const SETUP = { gs_customAl: JSON.stringify([{ id: 'c1', sym: '', f: 'chg', op: '>', v: 900, once: false, on: true }]), 'gs_dr_TSTA': JSON.stringify([{ k: 'hline', a: { t: 0, p: 999 } }]),
    gs_myScans: JSON.stringify([{ id: 'u1', name: 'Mine', conds: [{ f: 'price', op: '>', v: '3' }], any: false }]), gs_scfg0: JSON.stringify({ rows: 9 }), gs_sk0: '"gain"',
    gs_lay: JSON.stringify({ cS: 360, cT: 310, rA: 240, n: 2, ar: '2v' }), gs_cs: JSON.stringify({ tz: 'Asia/Singapore' }), gs_ux: JSON.stringify({ theme: 'dark' }), gs_scripts: JSON.stringify([{ id: 's1', name: 'M', code: 'plot(close)', on: true }]) };
  test('integrity', 'switching modes keeps saved alert rules, alert lines, scanner settings and layouts', async ({ url }) => {
    const s = await open(url, { storage: SETUP, mockAlpaca: true });
    try {
      await live(s.page);
      await ev(s.page, () => startReplay({ syms: ['TSTA'], date: '2026-12-04', start: 34200 }));
      await ev(s.page, () => newDay()); await s.page.waitForTimeout(300);
      const now = await ev(s.page, K => Object.fromEntries(K.map(k => [k, localStorage.getItem(k)])), Object.keys(SETUP));
      const changed = Object.keys(SETUP).filter(k => now[k] !== SETUP[k]);
      assert(!changed.length, 'saved setup changed: ' + changed);
      const mem = await ev(s.page, () => ({ al: customAl.length, my: myScans.length, rows: boxes[0].cfg.rows }));
      assert(mem.al === 1 && mem.my === 1 && mem.rows === 9, 'setup not kept in use: ' + JSON.stringify(mem));
    } finally { await done(s) }
  });
  test('integrity', 'SIP and IEX labels follow the feed actually used', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await live(s.page, 'sip');
      const a = await ev(s.page, () => ({ b: $('#modeB').textContent, src: recF(bySym('TSTA'), 'px').src }));
      assert(a.b === 'Live (SIP)' && a.src === 'alpaca-sip', JSON.stringify(a));
      await ev(s.page, () => startReplay({ syms: ['TSTA'], date: '2026-12-04', start: 34200 }));
      const b = await ev(s.page, () => ({ b: $('#modeB').textContent, src: recF(S[0], 'px').src }));
      assert(b.b === 'Replay 2026-12-04 · SIP' && b.src === 'alpaca-sip', JSON.stringify(b));
    } finally { await done(s) }
    const s2 = await open(url, { mockAlpaca: { failOn: { sipbars: 403 } } });
    try {
      await ev(s2.page, () => { live.key = 'K'; live.secret = 'S'; return startReplay({ syms: ['TSTA'], date: '2026-12-04', start: 34200 }) });
      const c = await ev(s2.page, () => ({ b: $('#modeB').textContent, src: recF(S[0], 'px').src, msg: conn.msg }));
      assert(c.b === 'Replay 2026-12-04 · IEX' && c.src === 'alpaca-iex' && /SIP unavailable, using IEX/.test(c.msg), JSON.stringify(c));
    } finally { await done(s2) }
  });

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
