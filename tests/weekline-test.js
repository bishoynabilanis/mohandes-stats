/* الأسبوع ده في سطر: weekLine() in validate.js.
   Run: node tests/weekline-test.js   (WL_BAD=1..5 must FAIL: 1 the base is always the oldest reading instead of the
   one closest to seven days back, 2 the span is hardcoded to seven days, 3 a video read on one side only is counted,
   4 subscribers are computed from a non-numeric side, 5 the newest video is the first item, not the latest) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.WL_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8');
if (bad === '1') { src = src.replace("uniq.forEach(function (d) { var t = Date.parse(d.date); if (t <= weekAgo && (!base || t > Date.parse(base.date))) { base = d; } });", "base = uniq[0];"); }
if (bad === '2') { src = src.replace('var spanDays = Math.round((lt - Date.parse(base.date)) / 86400000);', 'var spanDays = 7;'); }
if (bad === '3') { src = src.replace("        if (!was || typeof was.v !== 'number' || !isFinite(was.v)) { return; }\n        sum += cur.v - was.v; n++;", "        if (!was || typeof was.v !== 'number' || !isFinite(was.v)) { sum += cur.v; n++; return; }\n        sum += cur.v - was.v; n++;"); }
if (bad === '4') { src = src.replace("if (typeof a === 'number' && isFinite(a) && typeof b === 'number' && isFinite(b)) { subs =", "if (true) { subs ="); }
if (bad === '5') { src = src.replace("      if (!newest || Date.parse(it.date) > Date.parse(newest.date)) { newest = { title: typeof it.title === 'string' ? it.title : '', date: it.date }; }", "      if (!newest) { newest = { title: typeof it.title === 'string' ? it.title : '', date: it.date }; }"); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined);
var weekLine = mod.exports.weekLine;

var U = 'https://www.youtube.com/watch?v=';
function day(date, counts, vids) {
  var v = {}; Object.keys(vids || {}).forEach(function (u) { v[U + u] = { t: 'فيديو ' + u, v: vids[u] }; });
  return { date: date, counts: counts || {}, videos: v };
}
function it(u, date) { return { title: 'فيديو ' + u, url: U + u, date: date, metrics: [{ label: 'مشاهدات', value: 1 }] }; }
var items = [it('a', '2026-12-05T10:00:00+00:00'), it('d', '2026-12-26T10:00:00+00:00'), it('b', '2026-12-10T10:00:00+00:00'), { title: 'بلا تاريخ', url: U + 'nodate' }];

var days = [
  day('2026-12-01', { 'youtube.subscribers': 39 }, { a: 100, b: 50 }),
  day('2026-12-20', { 'youtube.subscribers': 45 }, { a: 150, b: 60, c: 10 }),
  day('2026-12-27', { 'youtube.subscribers': 48 }, { a: 200, b: 70, c: 40, d: 5 })
];
var r = weekLine(days, items);
chk(!!r && r.waiting === false, 'normal case computes, not waiting');
chk(r && r.subs && r.subs.from.v === 45 && r.subs.to.v === 48 && r.subs.delta === 3, 'subscribers measured from the reading closest to seven days back (45 -> 48, +3), got ' + JSON.stringify(r && r.subs));
chk(r && r.subs.from.date === '2026-12-20' && r.subs.to.date === '2026-12-27', 'both reading dates are the real ones, got ' + (r && r.subs && r.subs.from.date + ' -> ' + r.subs.to.date));
chk(r && r.spanDays === 7, 'the window is the real 7 days, got ' + (r && r.spanDays));
chk(r && r.views && r.views.delta === 90, 'views count only videos read on both sides (50+10+30=90), got ' + (r && r.views && r.views.delta));
chk(r && r.views.videos === 3, 'three videos were read on both sides, got ' + (r && r.views.videos));
chk(r && r.newest && r.newest.date === '2026-12-26T10:00:00+00:00' && r.newest.title === 'فيديو d', 'the newest video is the latest publish date, not the first item, got ' + JSON.stringify(r && r.newest));

/* a window shorter than a week is named by its real length, not called a week */
var shortDays = [day('2026-12-25', { 'youtube.subscribers': 46 }, { a: 190 }), day('2026-12-27', { 'youtube.subscribers': 48 }, { a: 200 })];
r = weekLine(shortDays, items);
chk(r && r.waiting === false && r.spanDays === 2, 'two readings two days apart report a 2-day window, got ' + (r && r.spanDays));
chk(r && r.subs && r.subs.delta === 2 && r.views && r.views.delta === 10, 'the short window still carries the real deltas, got ' + JSON.stringify(r && { s: r.subs && r.subs.delta, v: r.views && r.views.delta }));

/* a repeated date is one reading */
r = weekLine([day('2026-12-27', { 'youtube.subscribers': 48 }, { a: 200 }), day('2026-12-27', { 'youtube.subscribers': 48 }, { a: 200 })], items);
chk(!!r && r.waiting === true, 'the same date twice is one reading: waiting');

/* no subscribers count on one side: subscribers are left out, views still count */
r = weekLine([day('2026-12-20', {}, { a: 150 }), day('2026-12-27', { 'youtube.subscribers': 48 }, { a: 200 })], items);
chk(r && r.waiting === false && r.subs === null, 'a missing subscriber count is left out, not computed from nothing, got ' + JSON.stringify(r && r.subs));
chk(r && r.views && r.views.delta === 50, 'views still compute when subscribers are missing, got ' + (r && r.views && r.views.delta));

/* a non-numeric subscriber value is not a number */
r = weekLine([day('2026-12-20', { 'youtube.subscribers': 'n/a' }, { a: 150 }), day('2026-12-27', { 'youtube.subscribers': 48 }, { a: 200 })], items);
chk(r && r.subs === null, 'a non-numeric count is not used as a subscriber number, got ' + JSON.stringify(r && r.subs));

/* no items at all: the line still carries the numbers, without a newest video */
r = weekLine(shortDays, null);
chk(r && r.waiting === false && r.newest === null, 'no video list means no newest video, not a crash, got ' + JSON.stringify(r && r.newest));

/* waiting shapes */
r = weekLine([day('2026-12-27', { 'youtube.subscribers': 48 }, { a: 200 })], items);
chk(!!r && r.waiting === true && r.days === 1, 'one reading: waiting with 1 recorded day');
r = weekLine([], items);
chk(!!r && r.waiting === true && r.days === 0, 'no readings: waiting with 0 days');
r = weekLine(null, items);
chk(!!r && r.waiting === true && r.days === 0, 'no history at all: waiting, not a crash');
r = weekLine([{ date: '2026-12-20' }, { date: '2026-12-27' }], []);
chk(!!r && r.waiting === true, 'nothing readable on either side: waiting, not an empty line');

console.log((fails ? 'FAIL ' : 'PASS ') + n + ' checks' + (fails ? ' (' + fails + ' failed)' : ''));
process.exit(fails ? 1 : 0);
