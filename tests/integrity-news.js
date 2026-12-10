// Stage 3 review, finding 4: headline provenance. Every headline records its provider, its publisher,
// its publication time and the wall-clock time the reply arrived, in Live, Replay and Demo Data.
// Mock Alpaca and a mock Finnhub only: these prove the app's handling, not how the real services answer.
const { open, ev, waitFor } = require('./lib');
const { live, done } = require('./integrity-common');

module.exports = (test, assert) => {
  const PUB = Date.parse('2026-12-03T15:00:00Z');
  // Finnhub company news: one item, or a status code to fail with, after an optional delay
  const finnhub = (page, status, delay) => page.route(/finnhub\.io/, async r => {
    if (delay) await new Promise(x => setTimeout(x, delay));
    if (status) return r.fulfill({ status, headers: { 'access-control-allow-origin': '*' }, body: '{}' });
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify([{ headline: 'Finnhub item', source: 'fhwire', datetime: PUB / 1000, url: 'https://example.com/f' }]) });
  });
  // keep=true refreshes the same holder (a later refresh); otherwise it starts empty
  const news = (page, keep) => ev(page, async keep => { const t0 = Date.now(); if (keep) newsCache.TSTA.at = 0; else delete newsCache.TSTA; await fetchNews('TSTA'); const h = newsCache.TSTA, r = recF(h, 'news');
    return { t0, src: r.src, st: r.st, err: r.err && r.err.msg, rt: r.rt, items: (h.news || []).map(n => ({ h: n.h, provider: n.provider, publisher: n.publisher, pt: n.pt, rt: n.rt })) } }, !!keep);

  test('integrity', 'news provider attribution with Alpaca and Finnhub; retrieval time taken after each reply', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { delay: { news: 400 } } });
    try {
      await finnhub(s.page, 0, 300); await ev(s.page, () => { live.fh = 'FH' }); // the Finnhub key in use (as after Data source)
      await live(s.page);
      const r = await news(s.page);
      const a = r.items.find(x => x.provider === 'alpaca'), f = r.items.find(x => x.provider === 'finnhub');
      assert(r.src === 'alpaca,finnhub' && r.st === 'ok' && !r.err, 'holder: ' + JSON.stringify(r));
      assert(a && a.publisher === 'testwire' && a.pt === Date.parse('2026-12-04T13:05:00Z'), 'Alpaca item: ' + JSON.stringify(a));
      assert(f && f.publisher === 'fhwire' && f.pt === PUB, 'Finnhub item: ' + JSON.stringify(f));
      assert(a.rt >= r.t0 + 400 && f.rt >= a.rt + 300 && r.rt >= f.rt, 'retrieval times not taken after each reply: ' + JSON.stringify({ t0: r.t0, a: a.rt, f: f.rt, rec: r.rt }));
    } finally { await done(s) }
  });

  test('integrity', 'partial news failure: the answering provider is kept, the other\'s error is shown beside it', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { failOn: { news: 500 } } });
    try {
      await finnhub(s.page, 0); await ev(s.page, () => { live.fh = 'FH' }); // the Finnhub key in use (as after Data source)
      await live(s.page);
      let r = await news(s.page);
      assert(r.src === 'finnhub' && r.st === 'ok' && r.items.length === 1 && r.items[0].provider === 'finnhub' && /Alpaca news/.test(r.err), 'Alpaca failed: ' + JSON.stringify(r));
      await s.page.unroute(/finnhub\.io/); await finnhub(s.page, 503);
      r = await news(s.page, true);
      assert(r.st === 'ok' && r.items.length === 1 && /Finnhub news 503/.test(r.err), 'both failed after an answer: value kept with error: ' + JSON.stringify(r));
    } finally { await done(s) }
  });

  test('integrity', 'all news providers fail at first: N/A with the reasons', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { failOn: { news: 500 } } });
    try {
      await finnhub(s.page, 500); await ev(s.page, () => { live.fh = 'FH' }); // the Finnhub key in use (as after Data source)
      await live(s.page);
      const r = await news(s.page);
      assert(r.st === 'error' && !r.items.length && /Alpaca news/.test(r.err) && /Finnhub news 500/.test(r.err), JSON.stringify(r));
    } finally { await done(s) }
  });

  test('integrity', 'Live catalysts are headline records; a failed news poll keeps them and shows the error', async ({ url }) => {
    const at = new Date(Date.now() - 10 * 60e3).toISOString();
    let fail = false;
    const s = await open(url, { mockAlpaca: { newsAt: at, delay: { news: 300 }, failOn: w => fail && w === 'news' } });
    try {
      await live(s.page);
      // start from no catalyst, so this poll's reply is the one recorded
      const r = await ev(s.page, async () => { setF(bySym('TSTA'), 'cat', null, { src: 'alpaca', st: 'missing' }, sessionGen); const t0 = Date.now(); await pollNews(); const x = bySym('TSTA'), m = recF(x, 'cat'), y = recF(bySym('TSTB'), 'cat');
        return { t0, c: x.cat, src: m.src, pt: m.pt, rt: m.rt, done: x.newsDone, other: [bySym('TSTB').cat, y.st, y.why] } });
      assert(r.c && r.c.provider === 'alpaca' && r.c.publisher === 'testwire' && r.c.h === 'Test headline for TSTA', 'catalyst record: ' + JSON.stringify(r.c));
      assert(r.src === 'alpaca' && r.pt === Date.parse(at) && r.c.pt === r.pt && r.rt >= r.t0 + 300 && r.c.rt === r.rt && r.done, 'catalyst times: ' + JSON.stringify(r));
      assert(r.other[0] === null && r.other[1] === 'missing' && /No headline today/.test(r.other[2]), 'no-news stock: ' + JSON.stringify(r.other));
      fail = true;
      const f = await ev(s.page, async () => { await pollNews(); const x = bySym('TSTA'), m = recF(x, 'cat'); return { h: x.cat && x.cat.h, st: m.st, err: m.err && m.err.msg, part: conn.parts.news.ok } });
      assert(f.h === 'Test headline for TSTA' && f.st === 'ok' && /test news failure/.test(f.err) && f.part === false, 'failed poll: ' + JSON.stringify(f));
    } finally { await done(s) }
  });

  test('integrity', 'Replay headlines: provenance, and hidden until the replay clock reaches publication', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { delay: { news: 300 } } });
    try {
      // the mock headline is published at 8:05 ET (29100 s); the replay starts at 8:00
      const r = await ev(s.page, async () => { live.key = 'K'; live.secret = 'S'; const t0 = Date.now(); await startReplay({ syms: ['TSTA', 'TSTB'], date: '2026-12-04', start: 28800 });
        const x = bySym('TSTA'), m = recF(x, 'rnews'); sel = 'TSTA'; infoKey = ''; renderInfo();
        return { t0, list: x.rnews, src: m.src, rt: m.rt, cat: x.cat, done: x.newsDone, panel: $('#info').textContent.includes('Test headline'), news: S.filter(s => s.cat && s.newsDone).length } });
      const n = r.list && r.list[0];
      assert(n && n.provider === 'alpaca' && n.publisher === 'testwire' && n.pt === Date.parse('2026-12-04T13:05:00Z') && n.t === 29100, 'replay headline: ' + JSON.stringify(n));
      assert(r.src === 'alpaca' && n.rt === r.rt && r.rt >= r.t0 + 300 && r.cat && r.cat.h === n.h, 'replay provenance: ' + JSON.stringify(r));
      assert(!r.done && !r.panel && r.news === 0, 'headline shown before its publication time: ' + JSON.stringify(r));
      const after = await ev(s.page, () => { while (t < 29160) { t++; S.forEach(step) } infoKey = ''; renderInfo(); const x = bySym('TSTA'); return { done: x.newsDone, panel: $('#info').textContent.includes('Test headline'), mins: FLD.news[2](x) } });
      assert(after.done && after.panel && after.mins >= 0, 'headline not shown after publication: ' + JSON.stringify(after));
    } finally { await done(s) }
  });

  test('integrity', 'Demo Data headlines are labelled as made up, with no publication or retrieval time', async ({ url }) => {
    const s = await open(url);
    try {
      await ev(s.page, () => speedBtn(60)); await s.page.waitForTimeout(800);
      const r = await ev(s.page, () => { const x = S.find(s => s.cat && s.newsDone); sel = x.sym; infoKey = ''; renderInfo();
        return { c: x.cat, src: recF(x, 'cat').src, panel: $('#info').textContent.includes('Demo Data headline (made up)'), text: headText(x.cat) } });
      assert(r.c.provider === 'demo' && r.c.publisher === 'Demo Data (made up)' && r.c.pt === null && r.c.rt === null && r.src === 'demo', JSON.stringify(r));
      assert(r.panel && /made-up Demo Data headline/.test(r.text), 'not labelled as made up: ' + JSON.stringify(r));
    } finally { await done(s) }
  });
};
