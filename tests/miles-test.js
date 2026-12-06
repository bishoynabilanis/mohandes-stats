/* رحلة المشتركين: StatsValidate.milestones from daily readings. Run: node tests/miles-test.js   (MILES_BAD=1..6 must FAIL; 1 gives a pre-record milestone a made-up date, 2 dates a milestone by the last reading above it, 3 counts a milestone not yet reached, 4 skips sorting, 5 accepts non-number values, 6 drops the before-record milestone) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.MILES_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8'), b0 = src;
if (bad === '1') { src = src.replace('if (at === 0) { before = m; } else { reached.push', 'if (false) { before = m; } else { reached.push'); }
if (bad === '2') { src = src.replace('if (pts[j].v >= m) { at = j; break; }', 'if (pts[j].v >= m) { at = j; }'); }
if (bad === '3') { src = src.replace('if (m > cur) { break; }', 'if (m > cur + 1) { break; }'); }
if (bad === '4') { src = src.replace('pts.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });', ''); }
if (bad === '5') { src = src.replace("typeof v === 'number' && isFinite(v) && v >= 0 && Math.floor(v) === v) { pts.push", "v !== undefined && v !== null) { v = Number(v); pts.push"); }
if (bad === '6') { src = src.replace('if (at === 0) { before = m; }', 'if (at === 0) { }'); }
if (bad && src === b0) { throw new Error('mutation ' + bad + ' did not apply'); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined); var ms = mod.exports.milestones, K = 'youtube.subscribers';
function D(date, v) { var c = {}; if (v !== undefined) { c[K] = v; } return { date: date, counts: c }; }
var r = ms([D('2026-11-30', 39), D('2026-12-01', 45), D('2026-12-02', 52), D('2026-12-03', 52), D('2026-12-05', 120)], K);
chk(r && r.current === 120 && r.start === '2026-11-30', 'current is the latest reading, start the first');
chk(r && r.before === 25, 'milestones already passed on the first reading collapse into the highest (25), got ' + (r && r.before));
chk(r && JSON.stringify(r.reached) === '[{"m":50,"date":"2026-12-02"},{"m":100,"date":"2026-12-05"}]', 'dated milestones use the FIRST reading at or above, got ' + (r && JSON.stringify(r.reached)));
chk(r && r.next === 250 && r.left === 130, 'next milestone 250, 130 left');
/* reached earlier then dropped: still dated by first sight */
r = ms([D('2026-12-01', 40), D('2026-12-02', 60), D('2026-12-03', 55)], K);
chk(r && r.reached.length === 1 && r.reached[0].m === 50 && r.reached[0].date === '2026-12-02', 'a dip below keeps the first-seen date');
/* unsorted input */
r = ms([D('2026-12-05', 120), D('2026-11-30', 39), D('2026-12-02', 52)], K);
chk(r && r.current === 120 && r.start === '2026-11-30' && r.reached.length === 2 && r.reached[0].date === '2026-12-02', 'unsorted days are sorted by date first');
/* exactly on a milestone counts as reached, one below does not */
r = ms([D('2026-12-01', 30), D('2026-12-02', 50)], K);
chk(r && r.reached.length === 1 && r.reached[0].m === 50 && r.next === 100, 'exactly 50 counts as reached');
r = ms([D('2026-12-01', 30), D('2026-12-02', 49)], K);
chk(r && r.reached.length === 0 && r.next === 50 && r.left === 1, '49 has not reached 50');
/* single reading: everything passed is "before", nothing dated */
r = ms([D('2026-12-01', 120)], K);
chk(r && r.before === 100 && r.reached.length === 0, 'one reading: nothing can be dated');
/* bad inputs */
chk(ms(null, K) === null && ms([], K) === null && ms([D('2026-12-01')], K) === null, 'no usable reading gives null');
chk(ms([D('2026-12-01', '120'), D('2026-12-02', null), D('2026-12-03', -4), D('2026-12-04', 2.5)], K) === null, 'text, null, negative and fractional values are ignored');
r = ms([D('2026-12-01', 40), D('2026-12-02', 'x'), D('2026-12-03', 60)], K);
chk(r && r.current === 60 && r.reached.length === 1, 'a bad day between good ones is skipped');
r = ms([D('2026-12-01', 900), D('2026-12-02', 1000), D('2026-12-03', 1000)], K);
chk(r && r.reached.some(function (x) { return x.m === 1000 && x.date === '2026-12-02'; }) && r.next === 2500, '1000 reached is dated and the next goal moves on');
console.log(fails ? 'miles-test FAIL ' + fails + ' of ' + n : 'miles-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
