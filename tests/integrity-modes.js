// Stage 3 tests: the mode never changes on failure, mode vs status, partial failures.
// Mock Alpaca only: these prove the app's handling, not how the real service answers.
const fs = require('fs');
const path = require('path');
const { open, ev, waitFor, SYMS, prevTrading, refTrading } = require('./lib');
const { KEYS, DEMO, live, noDemo, done } = require('./integrity-common');

module.exports = (test, assert, dir) => {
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
};
