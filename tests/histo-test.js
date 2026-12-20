/* الزيادة اليومية شكلها إيه؟: gainBuckets() in validate.js.
   Run: node tests/histo-test.js   (HISTO_BAD=1..6 must FAIL: 1 a gap day counts as a daily gain,
   2 a drop counts as a gain, 3 fewer than 14 measured days still draws, 4 the 7+ bucket swallows 6,
   5 the median is the mean, 6 a missing reading counts as zero) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.HISTO_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8');
if (bad === '1') { src = src.replace("if (Date.parse(pts[i].date) - Date.parse(pts[i - 1].date) !== 86400000) { continue; }", ''); }
if (bad === '2') { src = src.replace('if (g < 0) { drops++; continue; }', ''); }
if (bad === '3') { src = src.replace('HISTO_MIN_DAYS = 14', 'HISTO_MIN_DAYS = 1'); }
if (bad === '4') { src = src.replace('[[0, 1], [2, 3], [4, 6], [7, null]]', '[[0, 1], [2, 3], [4, 7], [7, null]]'); }
if (bad === '5') { src = src.replace('var mid = Math.floor(vals.length / 2), median = vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;', 'var median = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;'); }
if (bad === '6') { src = src.replace("d.counts && typeof d.counts[key] === 'number' && isFinite(d.counts[key])", "d.counts && typeof (d.counts[key] || 0) === 'number'"); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined);
var gainBuckets = mod.exports.gainBuckets;
var K = 'youtube.subscribers';

function day(date, v) { var c = {}; c[K] = v; return { date: date, counts: c }; }
function days(list) { return list.map(function (x) { return day(x[0], x[1]); }); }
function seq(start, values) { /* consecutive calendar days from start, one value per day */
  var out = [], t = Date.parse(start + 'T00:00:00Z');
  values.forEach(function (v, i) { out.push([new Date(t + i * 86400000).toISOString().slice(0, 10), v]); });
  return days(out);
}

/* 1. Fifteen consecutive daily gains: the buckets, the median and the range are real numbers.
   The last day gains exactly 7, so a mutant that lets the 4-6 bucket swallow 7 is caught. */
var r1 = gainBuckets(seq('2026-12-01', [10, 11, 11, 13, 13, 13, 17, 17, 17, 17, 18, 18, 18, 18, 18, 25]), K);
chk(r1 && r1.waiting === false, 'fifteen daily gains produce a shape', JSON.stringify(r1));
chk(r1.days === 15, 'every back-to-back pair counts once', 'days ' + (r1 && r1.days));
chk(JSON.stringify(r1.buckets.map(function (b) { return b.count; })) === JSON.stringify([12, 1, 1, 1]), 'buckets 0-1/2-3/4-6/7+ split the gains', JSON.stringify(r1.buckets));
chk(r1.median === 0, 'median of mostly-zero gains is zero', 'median ' + r1.median);
chk(r1.max === 7, 'the biggest single day is reported', 'max ' + r1.max);
chk(r1.from === '2026-12-02' && r1.to === '2026-12-16', 'the range is the measured days, not the readings', r1.from + '..' + r1.to);

/* 2. A gap day is not a daily gain: the pair across the gap is skipped entirely. */
var r2 = gainBuckets(days([['2026-12-01', 10], ['2026-12-02', 12], ['2026-12-05', 40], ['2026-12-06', 41]]), K);
chk(r2.waiting === true && r2.days === 2, 'a gain spread over a gap never counts as a daily gain', JSON.stringify(r2));

/* 3. A drop is not a gain and is reported separately. */
var r3 = gainBuckets(seq('2026-12-01', [10, 12, 9, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10]), K);
chk(r3.waiting === false && r3.drops === 1, 'a down day is counted as a drop, not a gain', JSON.stringify({ d: r3.days, drops: r3.drops }));
chk(r3.buckets[0].count === 13, 'the drop never enters a bucket', JSON.stringify(r3.buckets));

/* 4. Thirteen measured days is not a shape yet: the card must wait with the real count. */
var r4 = gainBuckets(seq('2026-12-01', [10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10]), K);
chk(r4.waiting === true && r4.days === 13, 'under fourteen measured days it waits instead of drawing', JSON.stringify(r4));

/* 5. A missing reading is not a zero: the day simply has no gain. */
var r5 = gainBuckets(days([['2026-12-01', 10], ['2026-12-02', 11], ['2026-12-03', null], ['2026-12-04', 12]]), K);
chk(r5.waiting === true && r5.days === 1, 'a null reading is not counted as a zero gain', JSON.stringify(r5));

/* 6. No history at all is null, never an empty shape. */
chk(gainBuckets(null, K) === null && gainBuckets([], K).waiting === true, 'no history is null or a wait, never a shape');

console.log(fails ? 'histo-test FAIL ' + fails + ' of ' + n : 'histo-test PASS ' + n + ' checks');
process.exit(fails ? 1 : 0);
