// Stage 3 review, finding 5: Live regular-session status comes from the Alpaca clock; the calendar gives
// regular open and close times, holidays and early closes. Each can fail without the other.
// Mock Alpaca only: these prove the app's handling, not how the real service answers.
const { open, ev, waitFor, etDay } = require('./lib');
const { live, done } = require('./integrity-common');

module.exports = (test, assert) => {
  const today = etDay(Date.now());
  const state = page => ev(page, () => ({ open: regularOpen(), note: sessNote(), clock: conn.parts.clock && conn.parts.clock.ok, calendar: conn.parts.calendar && conn.parts.calendar.ok, quotes: conn.parts.quotes && conn.parts.quotes.ok, c: cal.clock }));
  const ready = page => waitFor(page, () => conn.parts.clock && conn.parts.calendar, { timeout: 8000 });

  test('integrity', 'clock open on a calendar holiday: the clock decides, with its next close', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { holiday: today, clock: { open: true, closeIn: 3600e3, openIn: 864e5 } } });
    try {
      await live(s.page); await ready(s.page);
      const r = await state(s.page);
      assert(await ev(s.page, d => regularDay(d) === null, today), 'calendar should list no session today');
      assert(r.open === true && /Regular session open · closes/.test(r.note), 'clock not used: ' + JSON.stringify(r));
      assert(r.c && r.c.ts && r.c.next_close > Date.now() && r.c.rt, 'clock timestamp or next close not kept: ' + JSON.stringify(r.c));
    } finally { await done(s) }
  });

  test('integrity', 'clock closed: closed whatever the time of day, with its next open; extended hours unconfirmed', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { clock: { open: false, openIn: 7200e3, closeIn: 30000e3 } } });
    try {
      await live(s.page); await ready(s.page);
      const r = await state(s.page);
      assert(r.open === false && /Regular session closed · opens/.test(r.note) && /times not confirmed/.test(r.note), JSON.stringify(r));
    } finally { await done(s) }
  });

  test('integrity', 'passing the clock\'s next open flips the status before the next refresh', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { clock: { open: false, openIn: 2500, closeIn: 3600e3 } } });
    try {
      await live(s.page); await ready(s.page);
      const a = await ev(s.page, () => regularOpen());
      await s.page.waitForTimeout(2600);
      const b = await ev(s.page, () => regularOpen());
      assert(a === false && b === true, 'before ' + a + ', after ' + b);
    } finally { await done(s) }
  });

  test('integrity', 'clock fails, calendar works: calendar hours used, clock error shown, quotes unaffected', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { failOn: { clock: 500 } } });
    try {
      await live(s.page); await ready(s.page);
      const r = await state(s.page);
      const byCal = await ev(s.page, () => { const n = et(Date.now()), d = cal.days[n.d]; return !!d && n.s >= d.open && n.s < d.close });
      assert(r.clock === false && r.calendar === true && r.quotes === true && r.c === null, 'parts: ' + JSON.stringify(r));
      assert(r.open === byCal, 'not the calendar answer: ' + JSON.stringify({ open: r.open, byCal }));
      assert(await ev(s.page, () => /Market clock unavailable/.test($('#dsrc').textContent)), 'clock error not shown');
    } finally { await done(s) }
  });

  test('integrity', 'calendar fails, clock works: status from the clock, calendar error shown', async ({ url }) => {
    const s = await open(url, { mockAlpaca: { failOn: { calendar: 500 }, clock: { open: true, closeIn: 3600e3 } } });
    try {
      await live(s.page); await ready(s.page);
      const r = await state(s.page);
      assert(r.calendar === false && r.clock === true && r.quotes === true && r.open === true && /open · closes/.test(r.note), JSON.stringify(r));
    } finally { await done(s) }
  });

  test('integrity', 'clock is asked even when the calendar comes from the saved cache', async ({ url }) => {
    const s = await open(url, { mockAlpaca: true });
    try {
      await live(s.page); await ready(s.page);
      const n1 = s.alp.filter(x => x.startsWith('/v2/clock')).length, c1 = s.alp.filter(x => x.startsWith('/v2/calendar')).length;
      await ev(s.page, () => startLive()); await s.page.waitForTimeout(800);
      const n2 = s.alp.filter(x => x.startsWith('/v2/clock')).length, c2 = s.alp.filter(x => x.startsWith('/v2/calendar')).length;
      assert(c1 === 1 && c2 === 1, 'calendar should come from the cache the second time: ' + c1 + ', ' + c2);
      assert(n1 === 1 && n2 === 2, 'clock not asked again: ' + n1 + ', ' + n2);
    } finally { await done(s) }
  });
};
