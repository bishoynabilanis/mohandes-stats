/* سلسلة النشر: consecutive Dubai days with a publish, best run, and honest observed-window capping.
   Run: node tests/streak-test.js   (STREAK_BAD=1, 2, 3, 4 or 5 must FAIL) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.STREAK_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8');
if (bad === '1') { src = src.replace('while (days[d1]) { current++; firstDay = d1; d1 = dayBefore(d1); }', 'while (d1 >= oldest) { current++; firstDay = d1; d1 = dayBefore(d1); }'); }   /* counts gaps as published days */
if (bad === '2') { src = src.replace("timeZone: 'Asia/Dubai'", "timeZone: 'UTC'"); }                                                                 /* days counted in UTC, not Dubai */
if (bad === '3') { src = src.replace('capped = windowStart !== null && firstDay <= windowStart;', 'capped = false;'); }                              /* a run at the window edge claims an exact length */
if (bad === '4') { src = src.split('if (run > best) { best = run; bestStart = runStart; }').join(''); }                                              /* best streak never computed */
if (bad === '5') { src = src.replace('pOldest > windowStart', 'pOldest < windowStart'); }                                                            /* window edge from the earliest page, not the latest: short pages look observed */
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined); var streak = mod.exports.streak;
var NOW = Date.parse('2026-12-05T12:00:00Z'); /* 16:00 Dubai, Dec 5 */
function P() { var plats = []; for (var i = 0; i < arguments.length; i++) { plats.push({ id: 'p' + i, items: arguments[i] }); } return plats; }
function it(d) { return { title: 'م', date: d }; }
function daily(from, to) { var out = [], d = Date.parse(from + 'T09:00:00Z'), end = Date.parse(to + 'T09:00:00Z'); while (d <= end) { out.push(it(new Date(d).toISOString())); d += 86400000; } return out; }

/* Short dated lists are complete, not truncated: they never cap. */
var r = streak(P([it('2026-12-05T08:00:00Z'), it('2026-12-04T09:00:00Z'), it('2026-12-03T09:00:00Z'), it('2026-12-01T09:00:00Z')]), NOW);
chk(!!r && r.current === 3, 'Dec 3-5 published, Dec 2 gap: current is 3, got ' + (r && r.current));
chk(!!r && r.best === 3, 'best run in the window is 3, got ' + (r && r.best));
chk(!!r && r.capped === false && r.bestCapped === false, 'a partial dated list is complete data: nothing capped');
chk(!!r && r.oldest === '2026-12-01' && r.latest === '2026-12-05', 'oldest and latest days reported in Dubai time');

r = streak(P([it('2026-12-05T08:00:00Z'), it('2026-12-04T09:00:00Z')]), NOW);
chk(!!r && r.current === 2 && r.capped === false && r.best === 2 && r.bestCapped === false, 'two dated items only: exact 2-day streak, no cap');

r = streak(P([it('2026-12-03T09:00:00Z'), it('2026-12-02T09:00:00Z')]), NOW);
chk(!!r && r.current === 0 && r.latest === '2026-12-03', 'nothing today or yesterday: streak broken, last publish Dec 3');
chk(!!r && r.best === 2 && r.bestCapped === false, 'broken today but the older 2-day run still measured exactly');

chk(streak(P([it('2026-12-05T08:00:00Z')]), NOW).current === 1, 'a publish today alone is a 1-day streak');
r = streak(P([it('2026-12-04T09:00:00Z'), it('2026-12-03T09:00:00Z')]), NOW);
chk(!!r && r.current === 2, 'nothing today yet: streak counts from yesterday');

r = streak(P([it('2026-12-04T21:30:00Z'), it('2026-12-04T00:30:00Z')]), NOW);
chk(!!r && r.current === 2, 'Dubai days: 21:30Z is already tomorrow in Dubai, 00:30Z is same-day morning: 2 days, got ' + (r && r.current));

r = streak(P([it('2026-12-05T08:00:00Z')], [it('2026-12-04T09:00:00Z')]), NOW);
chk(!!r && r.current === 2, 'publishes on different platforms still make one streak');

chk(streak(null, NOW) === null && streak('مش قائمة', NOW) === null && streak([], NOW) === null, 'missing or non-list platforms: null, card hides');
chk(streak(P([{ title: 'م' }, it('2027-01-01T00:00:00Z')]), NOW) === null, 'undated and future-dated items only: null, no phantom days');
chk(streak(P([it('2026-12-05T08:00:00Z'), it('2026-12-05T10:00:00Z')]), NOW).current === 1, 'two posts on one day count once');

r = streak(P([it('2026-12-05T08:00:00Z'), it('2026-12-02T09:00:00Z'), it('2026-12-01T09:00:00Z')]), NOW);
chk(!!r && r.current === 1 && r.best === 2, 'gap yesterday: current is 1, best is the older 2-day run, got current ' + (r && r.current) + ' best ' + (r && r.best));

/* A full dated page (15 items, the YouTube fetch page) limits the observed window. */
var fullA = daily('2026-11-21', '2026-12-05'); /* 15 items, daily */
chk(fullA.length === 15, 'fixture: full page is 15 items');
r = streak(P(fullA), NOW);
chk(!!r && r.current === 15 && r.capped === true && r.best === 15 && r.bestCapped === true, 'run reaches a full page edge: capped, got current ' + (r && r.current) + ' capped ' + (r && r.capped));

/* Ibrahim's case: one long-window full page, one short-window full page. The streak looks exact at 9 days, but
   the second page cannot see Nov 26, so the break day is unobserved: the card must say "على الأقل". */
var yt = daily('2026-11-20', '2026-11-25').concat(daily('2026-11-27', '2026-12-05')); /* 15 items, gap Nov 26 */
var tr = [it('2026-11-27T08:00:00Z'), it('2026-11-27T18:00:00Z'), it('2026-11-28T08:00:00Z'), it('2026-11-28T18:00:00Z'),
  it('2026-11-29T08:00:00Z'), it('2026-11-29T18:00:00Z'), it('2026-11-30T08:00:00Z'), it('2026-11-30T18:00:00Z'),
  it('2026-12-01T08:00:00Z'), it('2026-12-02T08:00:00Z'), it('2026-12-02T18:00:00Z'), it('2026-12-03T08:00:00Z'),
  it('2026-12-04T08:00:00Z'), it('2026-12-05T06:00:00Z'), it('2026-12-05T07:00:00Z')]; /* 15 items, oldest Nov 27 */
chk(yt.length === 15 && tr.length === 15, 'fixture: both platforms hold full dated pages');
r = streak(P(yt, tr), NOW);
chk(!!r && r.current === 9, 'visible run is Nov 27..Dec 5 = 9 days, got ' + (r && r.current));
chk(!!r && r.capped === true, 'break day Nov 26 is before the latest full-page edge (Nov 27): capped, not exact');
chk(!!r && r.best === 9 && r.bestCapped === true, 'best run capped the same way, got best ' + (r && r.best) + ' bestCapped ' + (r && r.bestCapped));

/* The same streak with the second platform partial (complete data) is exact. */
r = streak(P(yt, [it('2026-11-28T08:00:00Z'), it('2026-11-29T08:00:00Z')]), NOW);
chk(!!r && r.current === 9 && r.capped === false, 'a partial second platform does not limit the window: exact 9 days');

/* A platform with a full page but undated items says nothing about days. */
var undated = []; for (var i = 0; i < 15; i++) { undated.push({ title: 'م' + i }); }
r = streak(P(undated, [it('2026-12-05T08:00:00Z'), it('2026-12-04T08:00:00Z')]), NOW);
chk(!!r && r.current === 2 && r.capped === false, 'a full but undated page is not window-limiting');

console.log(fails ? 'streak-test FAIL ' + fails + ' of ' + n : 'streak-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
