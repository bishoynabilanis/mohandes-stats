/* الفيديوهات على المحور الزمني: videoTimeline() in validate.js.
   Run: node tests/timeline-test.js   (TL_BAD=1..6 must FAIL: 1 a reading after the first week counts,
   2 one reading is enough, 3 fewer than 3 measured videos still draws, 4 a missing video counts as zero views,
   5 a video without a publish date is placed, 6 a backwards counter inside the week is drawn as a real number) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.TL_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8');
if (bad === '1') { src = src.replace("end = pub + 7 * 86400000", 'end = Infinity'); }
if (bad === '2') { src = src.replace('if (seen.length < 2 || Date.parse(seen[seen.length - 1].date) - Date.parse(seen[0].date) < 86400000) { missing++; return; }', 'if (!seen.length) { missing++; return; }'); }
if (bad === '3') { src = src.replace('TIMELINE_MIN = 3', 'TIMELINE_MIN = 1'); }
if (bad === '4') { src = src.replace('if (seen.length < 2 || Date.parse(seen[seen.length - 1].date) - Date.parse(seen[0].date) < 86400000) { missing++; return; }', 'if (!seen.length) { pts.push({ url: it.url, title: it.title, date: it.date, views: 0, readings: 0 }); return; }'); }
if (bad === '5') { src = src.replace("var dated = items.filter(function (it) { return it && typeof it.url === 'string' && isTime(it.date); });", "var dated = items.filter(function (it) { return it && typeof it.url === 'string'; }).map(function (it) { return { url: it.url, title: it.title, date: isTime(it.date) ? it.date : '2026-12-01T00:00:00Z' }; });"); }
if (bad === '6') { src = src.replace('if (gain < 0) { missing++; return; }', ''); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined);
var videoTimeline = mod.exports.videoTimeline;

var U = 'https://www.youtube.com/shorts/';
function it(url, date) { return { title: 'فيديو ' + url, url: U + url, date: date }; }
function snap(date, vids) { var v = {}; Object.keys(vids).forEach(function (u) { v[U + u] = { t: 'فيديو ' + u, v: vids[u] }; }); return { date: date, counts: {}, videos: v }; }

/* Four videos, each with two or more readings inside its own first week. */
var items = [it('a', '2026-12-01T10:00:00Z'), it('b', '2026-12-02T10:00:00Z'), it('c', '2026-12-03T10:00:00Z'), it('d', '2026-12-04T10:00:00Z')];
var days = [
  snap('2026-12-01', { a: 10, b: 40 }),
  snap('2026-12-02', { a: 60, b: 45, c: 5 }),
  snap('2026-12-03', { a: 90, b: 50, c: 25 }),
  snap('2026-12-04', { a: 120, b: 55, c: 45, d: 7 }),
  snap('2026-12-05', { a: 130, b: 60, c: 65, d: 30 }),
  snap('2026-12-20', { a: 900, b: 400, c: 300, d: 200 })
];
var r1 = videoTimeline(days, items);
chk(r1 && r1.waiting === false, 'three or more measured videos draw the timeline', JSON.stringify(r1 && r1.points));
chk(r1.points.length === 4, 'every video with a real first week is plotted', 'points ' + (r1.points && r1.points.length));
chk(r1.missing === 0, 'no video is counted as missing when each has two in-week readings', 'missing ' + r1.missing);
var a = r1.points.filter(function (x) { return /\/a$/.test(x.url); })[0];
chk(a && a.views === 120, 'a video counts only readings inside its first week, never the later ones', 'a views ' + (a && a.views));
chk(r1.points[0].url.slice(-1) === 'a' && r1.points[3].url.slice(-1) === 'd', 'points come out in publish order', r1.points.map(function (x) { return x.url.slice(-1); }).join(','));
chk(r1.maxViews === 120, 'the tallest bar is the real maximum', 'max ' + r1.maxViews);

/* A video seen once inside its week is missing data, never zero views. */
var r1b = videoTimeline(days.concat([snap('2026-12-06', { e: 12 })]), items.concat([it('e', '2026-12-06T10:00:00Z')]));
chk(r1b.missing === 1 && r1b.points.length === 4, 'a video with one in-week reading is counted as missing data', 'missing ' + r1b.missing + ' points ' + r1b.points.length);

/* Two measured videos is not a timeline yet. */
var r2 = videoTimeline(days, items.slice(0, 2).concat([it('f', '2026-12-05T10:00:00Z')]));
chk(r2.waiting === true && r2.measured === 2, 'under three measured videos it waits with the real count', JSON.stringify(r2));

/* One reading inside the week is not a gain. */
var r3 = videoTimeline([snap('2026-12-01', { a: 10 })], [it('a', '2026-12-01T10:00:00Z')]);
chk(r3.waiting === true && r3.missing === 1 && r3.measured === 0, 'a single reading is missing data, not zero views', JSON.stringify(r3));

/* A backwards counter inside the week is not a number to draw. */
var r4 = videoTimeline([snap('2026-12-01', { a: 90 }), snap('2026-12-02', { a: 40 }), snap('2026-12-03', { a: 41 }), snap('2026-12-04', { a: 42 }), snap('2026-12-05', { a: 43 }), snap('2026-12-06', { a: 44 })], [it('a', '2026-12-01T10:00:00Z')]);
chk(r4.missing === 1 && r4.measured === 0, 'a week that starts by going down is missing data', JSON.stringify(r4));

/* No dated videos at all: the card hides. */
chk(videoTimeline(days, [{ title: 'بلا تاريخ', url: U + 'x' }]) === null, 'no dated videos hides the card');

console.log(fails ? 'timeline-test FAIL ' + fails + ' of ' + n : 'timeline-test PASS ' + n + ' checks');
process.exit(fails ? 1 : 0);
