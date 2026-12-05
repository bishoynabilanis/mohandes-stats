/* سلسلة النشر: consecutive Dubai days with a publish, best run, and honest window capping. Run: node tests/streak-test.js   (STREAK_BAD=1, 2, 3 or 4 must FAIL) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.STREAK_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8');
if (bad === '1') { src = src.replace('while (days[d1]) { current++; firstDay = d1; d1 = dayBefore(d1); }', 'while (d1 >= oldest) { current++; firstDay = d1; d1 = dayBefore(d1); }'); }   /* counts gaps as published days */
if (bad === '2') { src = src.replace("timeZone: 'Asia/Dubai'", "timeZone: 'UTC'"); }                                                                 /* days counted in UTC, not Dubai */
if (bad === '3') { src = src.replace('capped = firstDay === oldest;', 'capped = false;'); }                                                          /* a run at the window edge claims an exact length */
if (bad === '4') { src = src.split('if (run > best) { best = run; bestStart = runStart; }').join(''); }                                              /* best streak never computed */
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined); var streak = mod.exports.streak;
var NOW = Date.parse('2026-12-05T12:00:00Z'); /* 16:00 Dubai, Dec 5 */
function P() { var plats = []; for (var i = 0; i < arguments.length; i++) { plats.push({ id: 'p' + i, items: arguments[i] }); } return plats; }
function it(d) { return { title: 'م', date: d }; }

var r = streak(P([it('2026-12-05T08:00:00Z'), it('2026-12-04T09:00:00Z'), it('2026-12-03T09:00:00Z'), it('2026-12-01T09:00:00Z')]), NOW);
chk(!!r && r.current === 3, 'Dec 3-5 published, Dec 2 gap: current is 3, got ' + (r && r.current));
chk(!!r && r.best === 3, 'best run in the window is 3, got ' + (r && r.best));
chk(!!r && r.capped === false && r.bestCapped === false, 'run stops before the oldest visible day (Dec 1): nothing capped');
chk(!!r && r.oldest === '2026-12-01' && r.latest === '2026-12-05', 'oldest and latest days reported in Dubai time');

r = streak(P([it('2026-12-05T08:00:00Z'), it('2026-12-04T09:00:00Z')]), NOW);
chk(!!r && r.current === 2 && r.capped === true && r.best === 2 && r.bestCapped === true, 'run reaches the oldest visible day: capped, card must say على الأقل');

r = streak(P([it('2026-12-03T09:00:00Z'), it('2026-12-02T09:00:00Z')]), NOW);
chk(!!r && r.current === 0 && r.latest === '2026-12-03', 'nothing today or yesterday: streak broken, last publish Dec 3');
chk(!!r && r.best === 2 && r.bestCapped === true, 'broken today but best run still measured and capped at the edge');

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
chk(!!r && r.capped === false && r.bestCapped === true, 'only the run touching the oldest visible day is capped');

console.log(fails ? 'streak-test FAIL ' + fails + ' of ' + n : 'streak-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
