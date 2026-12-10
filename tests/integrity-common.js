// Shared helpers for the Stage 3 integrity tests (mock Alpaca only).
const { ev, waitFor } = require('./lib');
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
module.exports = { KEYS, DEMO, live, noDemo, done };
