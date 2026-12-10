// Before/after comparison for refactors that must not change behaviour.
// Usage: node tests/compare.js <before-folder> <after-folder>
// Loads both builds with the same fixed clock, the same saved data and the same
// Demo Data random seed, runs the market for 10 minutes of demo time, then compares:
// screenshots (desktop, phone, every dialog), visible page text, the backup file,
// what every top-level name is (function, object...), event listeners on every
// element, saved data after load, and console errors.
const path = require('path');
const { chromium } = require('playwright');
const { serve, ev } = require('./lib');

const NAMES_RE = /^(?:async function|function|const|let|var)\s+([A-Za-z_$][\w$]*)/gm;
const fs = require('fs');
function topNames(dir) {
  // names declared at the top level of the app code, read from the before build
  let js = '';
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) js += m[1] + '\n';
  for (const m of html.matchAll(/<script src="([^"]+)"/g)) { const f = path.join(dir, m[1]); if (fs.existsSync(f)) js += fs.readFileSync(f, 'utf8') + '\n' }
  return [...new Set([...js.matchAll(NAMES_RE)].map(m => m[1]))];
}

const SAVED = {
  gs_akey: '"TESTKEYID"', gs_asec: '"TESTSECRET"', gs_mode: '"sim"', gs_sym: '"SKYQ"', gs_oldSeen: '"2000-01-01"',
  gs_myScans: JSON.stringify([{ id: 'u1', name: 'Mine', conds: [{ f: 'price', op: '>', v: '3' }], any: false, sort: 'chg', dir: -1, usef: true }]),
  gs_sk2: '"u:u1"', gs_scN: '3', gs_ind: JSON.stringify({ rsi: true, bb: true }), gs_lay: JSON.stringify({ cS: 360, cT: 300, rA: 260, n: 4, ar: '4g', scN: 3 }),
  'gs_dr_SKYQ:sim': JSON.stringify([{ k: 'hline', a: { t: 0, p: 3.5 }, d: false, last: 3 }]),
  gs_journal: JSON.stringify([{ id: 'j1', sym: 'XYZ', pnl: 5 }]),
  // smooth chart animations depend on frame timing, so they are off here to keep screenshots repeatable
  gs_cs: JSON.stringify({ animZoom: false, animScale: false, animPrice: false, momentum: false })
};

async function snapshot(dir, browser) {
  const { srv, url } = await serve(dir);
  const out = { shots: {}, errors: [] };
  const names = topNames(dir);
  for (const view of ['desktop', 'phone']) {
    const ctx = await browser.newContext(view === 'phone' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: 1600, height: 950 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v)); sessionStorage.setItem('seeded', '1') } }, SAVED);
    const page = await ctx.newPage();
    await page.clock.setFixedTime(new Date('2026-12-04T15:00:00Z'));
    page.on('pageerror', e => out.errors.push(view + ' pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/net::ERR_FAILED/.test(m.text())) out.errors.push(view + ' console: ' + m.text()) });
    await page.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href), r => r.abort());
    await page.goto(url); await page.waitForTimeout(1500);
    // freeze CSS transitions and the text caret so screenshots only differ when the app does
    await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}' });
    const settle = async () => { await ev(page, () => { Object.keys(dirty).forEach(k => dirty[k] = true); charts.forEach(c => c.dirty = true) }); await page.waitForTimeout(900) };
    await ev(page, () => { const d = document.getElementById('oldD'); if (d) d.hidden = true; speedBtn(0); seed = 4242; newDay(); speedBtn(0); for (let i = 0; i < 600; i++) simSecond(); speedBtn(0) });
    await settle();
    out.shots[view] = await page.screenshot();
    if (view === 'desktop') {
      out.text = await page.evaluate(() => document.body.innerText);
      out.html = await page.evaluate(() => document.body.innerHTML.replace(/<script[\s\S]*?<\/script>/g, '').replace(/>\s+</g, '><').trim());
      const dialogs = [['settings', () => openUX(0)], ['backup', () => openUX(UX_UI.length - 1)], ['chartset', () => openCS()], ['indset', () => openIS('rsi')], ['indlist', () => openInd()],
        ['scanset', () => openSX(boxes[0])], ['builder', () => openUB(null, boxes[0])], ['alerts', () => openAlD()], ['source', () => openSettings()], ['hotkeys', () => document.getElementById('hkBtn').click()],
        ['old', () => openOld()], ['ctx', () => openCtx(charts[0], 600, 400, 5)]];
      for (const [k, f] of dialogs) {
        await ev(page, f); await page.waitForTimeout(250);
        out.shots[k] = await page.screenshot();
        await ev(page, () => { document.querySelectorAll('.ov').forEach(o => o.hidden = true); const m = document.getElementById('ctxM'); if (m) m.hidden = true });
      }
      for (const id of ['pScan', 'pTape', 'pInfo', 'pChart']) {
        const [pop] = await Promise.all([page.waitForEvent('popup'), ev(page, id => document.querySelector('#' + id + ' .popB').click(), id)]);
        await pop.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}' });
        await ev(page, () => { Object.keys(dirty).forEach(k => dirty[k] = true); charts.forEach(c => c.dirty = true) }); await page.waitForTimeout(900);
        out.shots['popout-' + id] = await pop.screenshot(); await pop.close(); await page.waitForTimeout(400);
      }
      out.shots['after-popouts'] = await page.screenshot();
      out.backup = await ev(page, () => {
        let blob = null; const orig = URL.createObjectURL; URL.createObjectURL = b => { blob = b; return 'blob:x' };
        const oc = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {};
        exportAll(); URL.createObjectURL = orig; HTMLAnchorElement.prototype.click = oc; return blob.text();
      });
      out.backup = out.backup.replace(/"at": "[^"]+"/, '"at": "X"');
      out.storage = await page.evaluate(() => { const o = {}; Object.keys(localStorage).sort().forEach(k => o[k] = localStorage.getItem(k)); return o });
      out.kinds = await page.evaluate(n => { const o = {}; n.forEach(x => { try { o[x] = window.__ev('typeof ' + x) } catch (e) { o[x] = 'error: ' + e.message } }); return o }, names);
      // event listeners on every element, the document and the window
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('DOM.getDocument', { depth: -1 });
      const L = {};
      // window and document keep listener order (it decides which handler runs first); elements list their listener types
      const add = async (objectId, key) => { const r = await cdp.send('DOMDebugger.getEventListeners', { objectId }); if (r.listeners.length) L[key] = r.listeners.map(l => l.type + (l.useCapture ? '(capture)' : '')).sort((x, y) => /^(window|document)$/.test(key) ? 0 : x < y ? -1 : x > y ? 1 : 0).join(',') };
      for (const [expr, key] of [['window', 'window'], ['document', 'document']]) { const { result } = await cdp.send('Runtime.evaluate', { expression: expr }); await add(result.objectId, key) }
      const { result: list } = await cdp.send('Runtime.evaluate', { expression: '[...document.querySelectorAll("*")]' });
      const props = await cdp.send('Runtime.getProperties', { objectId: list.objectId, ownProperties: true });
      for (const p of props.result) {
        if (!/^\d+$/.test(p.name)) continue;
        const { result: d } = await cdp.send('Runtime.callFunctionOn', { objectId: p.value.objectId, functionDeclaration: 'function(){let k=this.tagName.toLowerCase()+(this.id?"#"+this.id:"");let e=this;while(!e.id&&e.parentElement){e=e.parentElement}return k+(e!==this?" in #"+e.id:"")}', returnByValue: true });
        const key = d.value; const before = Object.keys(L).filter(x => x.startsWith(key)).length;
        await add(p.value.objectId, before ? key + ' [' + before + ']' : key);
      }
      out.listeners = L;
    }
    await ctx.close();
  }
  srv.close();
  return out;
}

async function pixelDiff(browser, a, b) {
  if (a.equals(b)) return 0;
  const page = await browser.newPage();
  const n = await page.evaluate(async ([x, y]) => {
    const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s });
    const [A, B] = await Promise.all([load(x), load(y)]);
    if (A.width !== B.width || A.height !== B.height) return -1;
    const c = document.createElement('canvas'); c.width = A.width; c.height = A.height; const g = c.getContext('2d');
    g.drawImage(A, 0, 0); const da = g.getImageData(0, 0, c.width, c.height).data; g.clearRect(0, 0, c.width, c.height); g.drawImage(B, 0, 0); const db = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let i = 0; i < da.length; i += 4) if (da[i] !== db[i] || da[i + 1] !== db[i + 1] || da[i + 2] !== db[i + 2]) { n++; const p = i / 4, x = p % c.width, y = (p / c.width) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) } return n ? n + ' at x' + x0 + '-' + x1 + ' y' + y0 + '-' + y1 : 0;
  }, [a.toString('base64'), b.toString('base64')]);
  await page.close(); return n;
}

(async () => {
  const [A, B] = process.argv.slice(2).map(d => path.resolve(d));
  const browser = await chromium.launch({ args: ['--disable-gpu', '--disable-lcd-text', '--force-color-profile=srgb', '--font-render-hinting=none', '--disable-partial-raster', '--disable-skia-runtime-opts', '--run-all-compositor-stages-before-draw', '--disable-threaded-animation', '--disable-threaded-scrolling', '--disable-checker-imaging'] });
  const before = await snapshot(A, browser), after = await snapshot(B, browser);
  // CMP_DUMP=1 writes both sides' text, backup and saved data to /tmp so intended differences can be reviewed
  if (process.env.CMP_DUMP) for (const [n, o] of [['before', before], ['after', after]]) fs.writeFileSync('/tmp/cmp-' + n + '.json', JSON.stringify({ text: o.text, backup: o.backup, storage: o.storage }, null, 1));
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? '  SAME  ' : '  DIFF  ') + m) };
  for (const k of Object.keys(before.shots)) { const n = await pixelDiff(browser, before.shots[k], after.shots[k]); say(n === 0, 'screenshot ' + k + (n ? ' (' + n + ' pixels differ)' : '')); if (n) { fs.writeFileSync('/tmp/cmp-' + k + '-before.png', before.shots[k]); fs.writeFileSync('/tmp/cmp-' + k + '-after.png', after.shots[k]) } }
  say(before.text === after.text, 'visible page text');
  if (before.html !== after.html) { let i = 0; while (before.html[i] === after.html[i]) i++; console.log('  first markup difference: before …' + JSON.stringify(before.html.slice(i - 80, i + 80)) + '\n  after  …' + JSON.stringify(after.html.slice(i - 80, i + 80))) }
  say(before.html === after.html, 'page markup (scripts excluded)');
  say(before.backup === after.backup, 'backup file');
  say(JSON.stringify(before.storage) === JSON.stringify(after.storage), 'saved data after load');
  const kd = Object.keys(before.kinds).filter(k => before.kinds[k] !== after.kinds[k]);
  say(!kd.length, 'top-level names and their kinds (' + Object.keys(before.kinds).length + ' names)' + (kd.length ? ': ' + kd.map(k => k + ' ' + before.kinds[k] + '→' + after.kinds[k]).join(', ') : ''));
  const lk = [...new Set([...Object.keys(before.listeners), ...Object.keys(after.listeners)])].filter(k => before.listeners[k] !== after.listeners[k]);
  say(!lk.length, 'event listeners (' + Object.keys(before.listeners).length + ' elements)' + (lk.length ? ': ' + lk.map(k => k + ' ' + before.listeners[k] + '→' + after.listeners[k]).join(' | ') : ''));
  say(!after.errors.length, 'console errors after a clean load' + (after.errors.length ? ': ' + after.errors.join(' | ') : ''));
  if (before.errors.length) console.log('  note: before build had errors: ' + before.errors.join(' | '));
  await browser.close();
  console.log(bad ? bad + ' differences' : 'No differences');
  process.exit(bad ? 1 : 0);
})();
