// Stage 3 tests: Replay restore and freshness, mode switching.
// Mock Alpaca only: these prove the app's handling, not how the real service answers.
const fs = require('fs');
const path = require('path');
const { open, ev, waitFor, SYMS, prevTrading, refTrading } = require('./lib');
const { KEYS, DEMO, live, noDemo, done } = require('./integrity-common');

module.exports = (test, assert, dir) => {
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
  test('integrity', 'Replay restored on reload: saved keys now rejected, or no bars, stays in Replay with an error', async ({ url }) => {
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
        setF(x, 'rnews', [mkHead({ h: 'Earlier', provider: 'alpaca', t: t - 60, pt: replayMs(t - 60), rt: Date.now() }), mkHead({ h: 'Later', provider: 'alpaca', t: t + 3600, pt: replayMs(t + 3600), rt: Date.now() })], { src: 'alpaca' }, sessionGen);
        sel = 'TSTA'; infoKey = ''; renderInfo(); const txt = $('#info').textContent; return { a, b, rtWall, ptDay, notClock, early: txt.includes('Earlier'), late: txt.includes('Later') } });
      assert(r.a === 'fresh' && r.b.state === 'stale' && /\(replay\)/.test(r.b.label), 'replay freshness: ' + JSON.stringify(r));
      assert(r.rtWall && r.notClock && r.ptDay === '2026-12-04', 'timestamps: ' + JSON.stringify(r));
      assert(r.early && !r.late, 'news after the replay clock shown: ' + JSON.stringify(r));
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
};
