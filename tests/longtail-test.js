/* الفيديو اللي لسه شغّال: longtail() in validate.js and videosFrom() in tools/history.js.
   Run: node tests/longtail-test.js   (LT_BAD=1..8 must FAIL: 1 new videos qualify, 2 flat videos count as gains,
   3 one snapshot day is enough, 4 the waiting shape is never returned, 5 the window covers all history instead of
   the last 7 days, 6 undated videos qualify as old, 7 fewer than 3 measured videos is enough, 8 biggest gainer
   does not sort first; mutant 3 removes the gap fallback to the last two snapshots) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.LT_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8');
if (bad === '1') { src = src.replace('if (typeof pt !== \'number\' || lt - pt < LT_OLD_MS) { return; }', 'if (typeof pt !== \'number\') { return; }'); }
if (bad === '2') { src = src.replace('if (gain <= 0) { return; }', 'if (gain < 0) { return; }'); }
if (bad === '3') { src = src.replace('if (win.length < 2) { win = snaps.slice(-2); }', ''); }
if (bad === '4') { src = src.replace('if (twoReadings < LT_MIN_VIDEOS) { return { waiting: true, days: snaps.length }; }', 'if (twoReadings < LT_MIN_VIDEOS) { return null; }'); }
if (bad === '5') { src = src.replace('var winStart = lt - 7 * 86400000', 'var winStart = 0'); }
if (bad === '6') { src = src.replace('if (typeof pt !== \'number\' || lt - pt < LT_OLD_MS) { return; }', 'if (false) { return; }'); }
if (bad === '7') { src = src.replace('LT_MIN_VIDEOS = 3', 'LT_MIN_VIDEOS = 1'); }
if (bad === '8') { src = src.replace('rows.sort(function (a, b) { return b.gain - a.gain; });', 'rows.sort(function (a, b) { return a.gain - b.gain; });'); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined);
var longtail = mod.exports.longtail;
var H = require('../tools/history.js');

var U = 'https://www.youtube.com/shorts/';
function it(url, date) { return { title: 'فيديو', url: U + url, date: date, metrics: [{ label: 'مشاهدات', value: 1 }] }; }
function day(date, vids) { var v = {}; Object.keys(vids).forEach(function (u) { v[U + u] = { t: 'فيديو ' + u, v: vids[u] }; }); return { date: date, counts: {}, videos: v }; }
var items = [it('oldA', '2026-11-20T10:00:00+00:00'), it('oldB', '2026-11-21T10:00:00+00:00'), it('oldC', '2026-11-22T10:00:00+00:00'), it('oldD', '2026-11-23T10:00:00+00:00'), it('flat1', '2026-11-20T10:00:00+00:00'), it('new1', '2026-12-09T10:00:00+00:00'), { title: 'بلا تاريخ', url: U + 'nodate', metrics: [{ label: 'مشاهدات', value: 1 }] }];
/* snapshots: Dec 1, Dec 8, Dec 10. Old gainers: oldB +12, oldC +7, oldA +5, oldD +3. flat1 flat, new1 +50 (too new), nodate +50 (no date). */
var days = [
  day('2026-12-01', { oldA: 100, oldB: 100, oldC: 100, oldD: 100, flat1: 50, new1: 10, nodate: 10 }),
  day('2026-12-08', { oldA: 102, oldB: 108, oldC: 104, oldD: 101, flat1: 50, new1: 40, nodate: 40 }),
  day('2026-12-10', { oldA: 105, oldB: 112, oldC: 107, oldD: 103, flat1: 50, new1: 60, nodate: 60 })
];

var r = longtail(days, items);
chk(!!r && r.waiting === false, 'normal case computes, not waiting');
chk(r && r.videos.length === 4, 'only the 4 old gainers qualify (new and undated and flat excluded), got ' + (r && r.videos.length));
chk(r && r.videos[0].gain === 4 && r.videos[0].url === U + 'oldB', 'biggest gainer first, measured from the in-window Dec 8 reading (+4, not +12 from all history), got ' + (r && r.videos[0] && r.videos[0].gain));
chk(r && r.videos[1].gain === 3 && r.videos[2].gain === 3 && r.videos[3].gain === 2, 'the rest in descending gain order');
chk(r && r.videos[0].title === 'فيديو oldB', 'the row title comes from the snapshot, got ' + (r && r.videos[0] && r.videos[0].title));
chk(r && r.spanDays === 2 && r.from === '2026-12-08' && r.to === '2026-12-10', 'the named span is the real window Dec 8 - Dec 10, got ' + (r && r.spanDays));
chk(r && r.measured === 7, 'all 7 videos with two readings are measured, got ' + (r && r.measured));

/* window: with a snapshot inside the last 7 days, the gain is measured from that snapshot, not from all history */
var days2 = [
  day('2026-11-01', { oldA: 10, oldB: 10, oldC: 10 }),
  day('2026-12-08', { oldA: 20, oldB: 20, oldC: 20 }),
  day('2026-12-10', { oldA: 25, oldB: 24, oldC: 23 })
];
r = longtail(days2, items);
chk(r && r.waiting === false && r.videos.length === 3 && r.videos[0].gain === 5, 'the window base is the Dec 8 reading (+5), not all history (+15), got ' + (r && r.videos[0] && r.videos[0].gain));
chk(r && r.spanDays === 2 && r.from === '2026-12-08', 'the named span is the real 2 days, got ' + (r && r.spanDays));

/* waiting shapes */
r = longtail([days[0]], items);
chk(!!r && r.waiting === true && r.days === 1, 'one snapshot day: waiting with 1 recorded day');
r = longtail([], items);
chk(!!r && r.waiting === true && r.days === 0, 'no snapshots: waiting with 0 days');
r = longtail(null, items);
chk(!!r && r.waiting === true && r.days === 0, 'no history.json at all: waiting, not hidden, not a crash');
var few = [day('2026-12-09', { oldA: 100, oldB: 100 }), day('2026-12-10', { oldA: 110, oldB: 105 })];
r = longtail(few, items);
chk(!!r && r.waiting === true, 'fewer than 3 measured videos: waiting, not a thin list');

/* a gap over 7 days: the window holds only the latest reading, so it falls back to the last two snapshots */
var gapped = [day('2026-12-01', { oldA: 100, oldB: 100, oldC: 100 }), day('2026-12-10', { oldA: 104, oldB: 103, oldC: 102 })];
r = longtail(gapped, items);
chk(r && r.waiting === false && r.videos.length === 3 && r.spanDays === 9 && r.from === '2026-12-01', 'a gap over 7 days falls back to the last two snapshots with the real 9-day span');

/* honest zero state: measured enough, nothing moved */
var flat = [day('2026-12-09', { oldA: 100, oldB: 100, oldC: 100 }), day('2026-12-10', { oldA: 100, oldB: 100, oldC: 100 })];
r = longtail(flat, items);
chk(!!r && r.waiting === false && r.videos.length === 0, 'all flat: computed with an empty list (the card says nothing moved)');

/* a recount drop is not a gain */
var drop = [day('2026-12-09', { oldA: 100, oldB: 100, oldC: 100 }), day('2026-12-10', { oldA: 90, oldB: 100, oldC: 101 })];
r = longtail(drop, items);
chk(r && r.videos.length === 1 && r.videos[0].url === U + 'oldC', 'a drop and a flat never show, only the real +1, got ' + (r && r.videos.length));

/* no items at all: null, the card hides */
chk(longtail(days, []) === null && longtail(days, null) === null, 'no YouTube items: null, the card hides');

/* videosFrom: only real https+titled videos with a numeric views reading */
var pub = { platforms: [
  { id: 'youtube', metrics: [{ key: 'subscribers', label: 'مشتركين', value: 47, state: 'ok', source: 'public', read_at: '2026-12-10T05:00:00Z' }], items: [
    { title: 'أ', url: 'https://www.youtube.com/shorts/x1', metrics: [{ label: 'مشاهدات', value: 42 }] },
    { title: 'ب', url: 'https://www.youtube.com/shorts/x2', metrics: [{ label: 'مشاهدات', value: null }] },
    { title: 'ج', url: 'http://www.youtube.com/shorts/x3', metrics: [{ label: 'مشاهدات', value: 7 }] },
    { title: '', url: 'https://www.youtube.com/shorts/x4', metrics: [{ label: 'مشاهدات', value: 9 }] },
    { title: 'هـ', url: 'https://www.youtube.com/shorts/x5', metrics: [{ label: 'إعجابات', value: 3 }] }
  ] },
  { id: 'facebook', items: [{ title: 'و', url: 'https://facebook.com/p/1', metrics: [{ label: 'مشاهدات', value: 99 }] }] }
] };
var vids = H.videosFrom(pub);
chk(Object.keys(vids).length === 1 && vids['https://www.youtube.com/shorts/x1'] && vids['https://www.youtube.com/shorts/x1'].v === 42 && vids['https://www.youtube.com/shorts/x1'].t === 'أ', 'videosFrom keeps only the one fully-measured https YouTube video, got ' + Object.keys(vids).length);

/* update() folds the video snapshot into the day entry */
var h1 = H.update(null, pub, Date.parse('2026-12-10T05:00:00Z'));
chk(h1.days.length === 1 && h1.days[0].videos && h1.days[0].videos['https://www.youtube.com/shorts/x1'].v === 42, 'update() records the video snapshot on the day entry');
var h2 = H.update(h1, pub, Date.parse('2026-12-10T06:00:00Z'));
chk(h2.days.length === 1, 'a second run the same day overwrites, no duplicate day');

console.log(fails === 0 ? 'longtail-test PASS (' + n + ' checks)' : 'longtail-test FAILED (' + fails + '/' + n + ')');
process.exit(fails === 0 ? 0 : 1);
