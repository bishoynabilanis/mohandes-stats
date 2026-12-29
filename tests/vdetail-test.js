/* صفحة الفيديو الواحدة: videoDetail() in validate.js.
   Every stored reading of one video, the gain between consecutive readings, and that video's share of the channel's
   last-7-days view gains. A video never measured waits; one reading shows itself with no gain rather than a zero gain;
   the share only counts videos read on both sides of the week and disappears when the total is zero.
   Run: node tests/vdetail-test.js   (VD_BAD=1..4 must FAIL: 1 a video missing from the earlier snapshot counts as its
   full current value, 2 a negative gain is added to the channel total, 3 a single reading produces a zero gain,
   4 a video with no reading does not wait) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.VD_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8');
if (bad === '1') { src = src.replace("if (!nw || !was || typeof nw.v !== 'number' || typeof was.v !== 'number') { return; }", "if (!nw || typeof nw.v !== 'number') { return; }\n          if (!was) { total += nw.v; comparable += 1; if (u === url) { mine = nw.v; } return; }"); }
if (bad === '2') { src = src.replace('if (g <= 0) { return; }', ''); }
if (bad === '3') { src = src.replace('var gains = [];', 'var gains = [];\n    if (rows.length === 1) { gains = [{ from: rows[0].date, to: rows[0].date, delta: 0 }]; }'); }
if (bad === '4') { src = src.replace("if (!rows.length) { return { waiting: true, title: '', readings: [], gains: [], share: null }; }", "if (!rows.length) { return { waiting: false, title: '', readings: [], gains: [], share: null }; }"); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined);
var vd = mod.exports.videoDetail;
chk(typeof vd === 'function', 'videoDetail is exported');

var A = 'https://www.youtube.com/shorts/a', B = 'https://www.youtube.com/shorts/b', C = 'https://www.youtube.com/shorts/c';
var U = 'https://www.youtube.com/shorts/';
function snap(date, vids) { var v = {}; Object.keys(vids).forEach(function (k) { v[U + k] = { t: 'فيديو ' + k, v: vids[k] }; }); return { date: date, counts: {}, videos: v }; }
var days = [
  snap('2026-12-01', { a: 100, b: 50, c: 20 }),
  snap('2026-12-08', { a: 130, b: 60, c: 25 }),
  snap('2026-12-15', { a: 200, b: 70 })
];

/* one video: three readings, two gains, a share of the week */
var r = vd(days, A);
chk(r && r.waiting === false, 'a measured video computes');
chk(r && r.readings.length === 3, 'all three readings are listed, got ' + (r && r.readings.length));
chk(r && r.readings[0].date === '2026-12-01' && r.readings[2].date === '2026-12-15', 'readings run oldest to newest');
chk(r && r.readings[2].v === 200, 'the newest reading carries its own value, got ' + (r && r.readings[2].v));
chk(r && r.gains.length === 2, 'two gains between three readings, got ' + (r && r.gains.length));
chk(r && r.gains[0].delta === 30 && r.gains[1].delta === 70, 'each gain is to-minus-from, got ' + JSON.stringify(r && r.gains));
chk(r && r.title === 'فيديو a', 'the title comes from the snapshot, got ' + (r && r.title));
/* week: 12-08 -> 12-15, a +70, b +10, c is not in the newer snapshot so it does not count */
chk(r && r.share && r.share.mine === 70, 'the video own 7-day gain is named, got ' + JSON.stringify(r && r.share));
chk(r && r.share && r.share.total === 80, 'the channel total counts only videos read on both sides, got ' + (r && r.share && r.share.total));
chk(r && r.share && r.share.comparable === 2, 'the comparable count is reported, got ' + (r && r.share && r.share.comparable));

/* a video with one reading has no gain and no invented zero */
var one = [snap('2026-12-01', { a: 100 }), snap('2026-12-08', { a: 130 }), snap('2026-12-15', { a: 200, d: 5 })];
r = vd(one, 'https://www.youtube.com/shorts/d');
chk(r && r.waiting === false && r.readings.length === 1, 'a video read once still shows its reading, got ' + JSON.stringify(r && r.readings));
chk(r && r.gains.length === 0, 'one reading produces no gain at all, got ' + (r && r.gains.length));
chk(r && r.share === null, 'a video read once has no week share, got ' + JSON.stringify(r && r.share));

/* never measured waits */
r = vd(days, 'https://www.youtube.com/shorts/zzz');
chk(r && r.waiting === true, 'a video with no reading waits, got ' + JSON.stringify(r && r.waiting));

/* a falling week is not added to the total */
var fall = [snap('2026-12-01', { a: 100, b: 50 }), snap('2026-12-08', { a: 130, b: 60 }), snap('2026-12-15', { a: 200, b: 40 })];
r = vd(fall, A);
chk(r && r.share && r.share.total === 70, 'a video that fell is left out of the channel total, got ' + (r && r.share && r.share.total));
chk(r && r.share && r.share.comparable === 1, 'and it is not counted as comparable either, got ' + (r && r.share && r.share.comparable));

/* no earlier snapshot a week back means no share, not a guess */
var short = [snap('2026-12-14', { a: 190 }), snap('2026-12-15', { a: 200 })];
r = vd(short, A);
chk(r && r.waiting === false && r.share === null, 'with no week-earlier snapshot there is no share, got ' + JSON.stringify(r && r.share));

console.log((fails ? fails + ' of ' : 'all ') + n + ' checks ' + (fails ? 'failed' : 'passed'));
process.exit(fails ? 1 : 0);
