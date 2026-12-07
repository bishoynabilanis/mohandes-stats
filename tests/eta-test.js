/* توصل إمتى؟: StatsValidate.etaGoal from the daily public reads. Run: node tests/eta-test.js   (ETA_BAD=1..7 must FAIL;
   1 shows an ETA from only 2 readings, 2 gives a date for a flat run, 3 collapses the range to one pace, 4 counts the ETA
   from the first reading instead of the last, 5 accepts fractional follower counts, 6 invents a goal past the top milestone, 7 shows a date when the short window stalls) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.ETA_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8'), b0 = src;
if (bad === '1') { src = src.replace('if (pts.length < 3) { return null; }', 'if (pts.length < 2) { return null; }'); }
if (bad === '2') { src = src.replace('if (a === null || a <= 0 || b === null || b <= 0) { return { flat: true, next: g.next, left: g.left }; }', 'if (a === null) { return { flat: true, next: g.next, left: g.left }; }'); }
if (bad === '3') { src = src.replace('var slow = Math.min.apply(null, rates), fast = Math.max.apply(null, rates);', 'var slow = rates[0], fast = rates[0];'); }
if (bad === '4') { src = src.replace('var last = pts[pts.length - 1].t;', 'var last = pts[0].t;'); }
if (bad === '5') { src = src.replace('Math.floor(v) === v && !isNaN(Date.parse(d.date))) { pts.push', '!isNaN(Date.parse(d.date))) { pts.push'); }
if (bad === '6') { src = src.replace('if (!g) { return null; }', 'if (!g) { g = { next: cur + 1, left: 1 }; }'); }
if (bad === '7') { src = src.replace('if (a === null || a <= 0 || b === null || b <= 0) { return { flat: true, next: g.next, left: g.left }; }', 'if (a === null || a <= 0) { return { flat: true, next: g.next, left: g.left }; }').replace('var rates = [a, b];', 'var rates = [a]; if (b > 0) { rates.push(b); }'); }
if (bad && src === b0) { throw new Error('mutation ' + bad + ' did not apply'); }
var V = new Function('module', 'window', src + '; return module.exports;')({ exports: {} }, {});
chk(typeof V.etaGoal === 'function', 'etaGoal exported');
function day(date, subs) { var c = {}; c['youtube.subscribers'] = subs; return { date: date, counts: c }; }
var KEY = 'youtube.subscribers';

/* fewer than 3 valid readings: no estimate at all */
chk(V.etaGoal([day('2026-12-04', 44), day('2026-12-05', 45)], KEY) === null, 'two readings give no ETA');
chk(V.etaGoal([day('2026-12-05', 45)], KEY) === null, 'one reading gives no ETA');
chk(V.etaGoal([], KEY) === null, 'no readings give no ETA');
chk(V.etaGoal(null, KEY) === null, 'missing history gives no ETA');

/* a flat run is honest: flat flag, never a date */
var flat = V.etaGoal([day('2026-12-03', 45), day('2026-12-04', 45), day('2026-12-05', 45)], KEY);
chk(flat && flat.flat === true, 'flat run says flat');
chk(flat && !flat.early && !flat.late, 'flat run has no dates');
chk(flat && flat.next === 50 && flat.left === 5, 'flat run still knows the goal');

/* steady pace: one date, counted from the last reading */
var same = V.etaGoal([day('2026-12-01', 41), day('2026-12-02', 42), day('2026-12-03', 43), day('2026-12-04', 44), day('2026-12-05', 45)], KEY);
chk(same && same.flat === false && same.next === 50 && same.left === 5, 'steady pace keeps the goal');
chk(same && same.early === '2026-12-10' && same.late === '2026-12-10', 'steady pace gives one date from the last reading');

/* speeding up: a range between the slower long window and the faster short window */
var rise = V.etaGoal([day('2026-12-01', 10), day('2026-12-02', 10), day('2026-12-03', 10), day('2026-12-04', 12), day('2026-12-05', 16)], KEY);
chk(rise && rise.flat === false, 'rising run is not flat');
chk(rise && rise.early === '2026-12-10', 'rising run early date from the faster window');
chk(rise && rise.late === '2026-12-11', 'rising run late date from the slower window');
chk(rise && rise.early !== rise.late, 'rising run keeps a real range');

/* gaps between readings count as real days, not as extra readings */
var gap = V.etaGoal([day('2026-12-01', 10), day('2026-12-03', 12), day('2026-12-05', 16)], KEY);
chk(gap && gap.early === '2026-12-11' && gap.late === '2026-12-11', 'gaps count as real days');

/* a long window that rose while the short window stalled or fell gives no estimate */
var stall = V.etaGoal([day('2026-11-30', 40), day('2026-12-01', 42), day('2026-12-02', 44), day('2026-12-03', 46), day('2026-12-04', 46), day('2026-12-05', 46), day('2026-12-06', 46)], KEY);
chk(stall && stall.flat === true && !stall.early, 'stalled short window says flat, no date');
var fall = V.etaGoal([day('2026-12-01', 52), day('2026-12-02', 51), day('2026-12-03', 50), day('2026-12-04', 49), day('2026-12-05', 48)], KEY);
chk(fall && fall.flat === true && !fall.early, 'falling run says flat, no date');

/* junk readings are ignored, never averaged in */
chk(V.etaGoal([day('2026-12-03', 40), { date: '2026-12-04', counts: { 'youtube.subscribers': 42.5 } }, day('2026-12-05', 45)], KEY) === null, 'fractional reading is ignored');
chk(V.etaGoal([day('2026-12-03', 40), { date: '2026-12-04', counts: {} }, day('2026-12-05', 45)], KEY) === null, 'missing count is ignored');

/* past the top milestone there is no goal and no ETA */
chk(V.etaGoal([day('2026-12-03', 999990), day('2026-12-04', 999995), day('2026-12-05', 1000000)], KEY) === null, 'top milestone has no ETA');

/* unsorted history still reads in date order */
var messy = V.etaGoal([day('2026-12-05', 45), day('2026-12-01', 41), day('2026-12-03', 43), day('2026-12-02', 42), day('2026-12-04', 44)], KEY);
chk(messy && messy.early === '2026-12-10' && messy.late === '2026-12-10', 'unsorted readings sort by date');

if (fails) { console.log(fails + ' of ' + n + ' checks FAILED'); process.exit(1); }
console.log('PASS (' + n + ' checks)');
