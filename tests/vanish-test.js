/* الفيديو اللي اختفى من القايمة: vanish() in validate.js.
   The public channel list is a fixed window, so an upload pushing the oldest video out is not a disappearance. The card
   only reports when the catalogue itself shrank.
   Run: node tests/vanish-test.js   (VN_BAD=1..5 must FAIL: 1 a video missing from one reading only qualifies, 2 a
   repeated date counts as two readings, 3 rows are not newest-last-seen first, 4 the waiting shape is never returned,
   5 a new upload pushing the oldest video out counts as a disappearance) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.VN_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8');
if (bad === '1') { src = src.replace('if (latest.videos[url] || prev.videos[url]) { return; }', 'if (latest.videos[url]) { return; }'); }
if (bad === '2') { src = src.replace('snaps.forEach(function (d) { if (!uniq.length || uniq[uniq.length - 1].date !== d.date) { uniq.push(d); } });', 'var uniq = snaps.slice();'); }
if (bad === '3') { src = src.replace('rows.sort(function (a, b) { return a.lastSeen < b.lastSeen ? 1 : (a.lastSeen > b.lastSeen ? -1 : 0); });', ''); }
if (bad === '4') { src = src.replace('if (uniq.length < 2) { return { waiting: true, days: uniq.length }; }', 'if (uniq.length < 2) { return null; }'); }
if (bad === '5') { src = src.replace('      if (!(left > joined)) { return; }\n      if (latestCount >= wasKeys.length) { return; }', ''); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined);
var vanish = mod.exports.vanish;

var U = 'https://www.youtube.com/shorts/';
function day(date, vids) { var v = {}; Object.keys(vids).forEach(function (u) { v[U + u] = { t: 'فيديو ' + u, v: vids[u] }; }); return { date: date, counts: {}, videos: v }; }

/* the catalogue really shrank: 3 videos on Dec 1 and Dec 2, only 2 on Dec 3 and Dec 4, and goneA left. */
var shrunk = [
  day('2026-12-01', { goneA: 100, keepB: 10, keepC: 5 }),
  day('2026-12-02', { goneA: 101, keepB: 11, keepC: 6 }),
  day('2026-12-03', { keepB: 12, keepC: 7 }),
  day('2026-12-04', { keepB: 13, keepC: 8 })
];
var r = vanish(shrunk);
chk(!!r && r.waiting === false, 'a shrinking catalogue computes, not waiting');
chk(r && r.rows.length === 1, 'only goneA qualifies, got ' + (r && r.rows.length));
chk(r && r.rows[0].url === U + 'goneA', 'the row is goneA, got ' + (r && r.rows[0] && r.rows[0].url));
chk(r && r.rows[0].lastSeen === '2026-12-02', 'last seen is the real last day it appeared (Dec 2), got ' + (r && r.rows[0] && r.rows[0].lastSeen));
chk(r && r.rows[0].title === 'فيديو goneA', 'the title comes from the snapshot, got ' + (r && r.rows[0] && r.rows[0].title));
chk(r && r.rows[0].missed[0] === '2026-12-03' && r.rows[0].missed[1] === '2026-12-04', 'both missing readings are named, got ' + (r && r.rows[0] && r.rows[0].missed));
chk(r && r.compared[0] === '2026-12-03' && r.compared[1] === '2026-12-04', 'the compared readings are the last two, got ' + (r && r.compared));
chk(r && r.shrink && r.shrink.from === 3 && r.shrink.to === 2, 'the shrink is named (3 -> 2), got ' + JSON.stringify(r && r.shrink));
chk(r && r.cap === 2, 'the current catalogue size is reported, got ' + (r && r.cap));
chk(r && r.measured === 6, 'measured counts every earlier numeric reading (3 + 3 = 6), got ' + (r && r.measured));

/* the real data shape: a fixed 15-video window where every upload pushes the oldest one out. Nothing disappeared. */
function full(n, start) { var o = {}; for (var i = 0; i < n; i++) { o['v' + (start + i)] = 10 + i; } return o; }
var window15 = [
  day('2026-12-01', full(15, 0)),
  day('2026-12-02', full(15, 0)),
  day('2026-12-03', full(15, 1)),
  day('2026-12-04', full(15, 2))
];
r = vanish(window15);
chk(r && r.waiting === false && r.rows.length === 0, 'a fixed window where each upload pushes the oldest out reports nothing, got ' + (r && r.rows && r.rows.length));
chk(r && r.shrink === null, 'no shrink means no shrink claim, got ' + JSON.stringify(r && r.shrink));

/* a video missing from the latest reading only is not a disappearance yet: it needs two readings in a row */
var oneMiss = [day('2026-12-01', { a: 1, b: 2 }), day('2026-12-02', { a: 2, b: 3 }), day('2026-12-03', { a: 3 })];
r = vanish(oneMiss);
chk(r && r.waiting === false && r.rows.length === 0, 'missing from one reading only is not reported, got ' + (r && r.rows && r.rows.length));

/* order: most recently seen first */
var order = [
  day('2026-12-01', { old1: 1, old2: 2, keep: 3 }),
  day('2026-12-02', { old2: 4, keep: 4 }),
  day('2026-12-03', { keep: 5 }),
  day('2026-12-04', { keep: 6 })
];
r = vanish(order);
chk(r && r.rows.length === 2, 'two disappearances found in a shrinking catalogue, got ' + (r && r.rows && r.rows.length));
chk(r && r.rows[0].url === U + 'old2' && r.rows[1].url === U + 'old1', 'newest last-seen first (old2 then old1), got ' + (r && r.rows.map(function (x) { return x.url; }).join(',')));

/* a repeated date is one reading, not two */
var dup = [day('2026-12-01', { a: 1 }), day('2026-12-01', { a: 1 }), day('2026-12-01', {})];
r = vanish(dup);
chk(!!r && r.waiting === true && r.days === 1, 'one date repeated three times is still one reading, got ' + (r && r.days));

/* waiting shapes */
r = vanish([day('2026-12-01', { a: 1 })]);
chk(!!r && r.waiting === true && r.days === 1, 'one reading: waiting with 1 recorded day');
r = vanish([]);
chk(!!r && r.waiting === true && r.days === 0, 'no readings: waiting with 0 days');
r = vanish(null);
chk(!!r && r.waiting === true && r.days === 0, 'no history at all: waiting, not a crash');

/* days without a videos map are not readings for this card */
r = vanish([{ date: '2026-12-01', counts: {} }, { date: '2026-12-02', counts: {} }]);
chk(!!r && r.waiting === true && r.days === 0, 'days with no per-video map do not count as readings');

/* a non-numeric reading is not measured and cannot make a row */
var junk = [
  { date: '2026-12-01', videos: { x: { t: 'x', v: 'n/a' }, y: { t: 'y', v: 3 }, z: { t: 'z', v: 4 } } },
  { date: '2026-12-02', videos: { z: { t: 'z', v: 4 } } },
  { date: '2026-12-03', videos: {} }
];
r = vanish(junk);
chk(r && r.waiting === false && r.measured === 2, 'only the numeric earlier readings are measured, got ' + (r && r.measured));
chk(r && r.rows.length === 1 && r.rows[0].url === 'y', 'only the numeric one that left a shrunk catalogue is the row, got ' + (r && r.rows && r.rows.map(function (x) { return x.url; }).join(',')));

console.log((fails ? 'FAIL ' : 'PASS ') + n + ' checks' + (fails ? ' (' + fails + ' failed)' : ''));
process.exit(fails ? 1 : 0);
