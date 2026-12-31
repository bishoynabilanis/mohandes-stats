/* العنوان اتغيّر؟: titleChanges() in validate.js.
   The per-video snapshots keep the title the platform showed that day, so a change between two titled readings is an
   observation from our own records. A missing or empty title is never a change, a video is only compared with its own
   previous titled reading, and nothing here claims the change caused anything.
   Run: node tests/titlechange-test.js   (TC_BAD=1..5 must FAIL: 1 every titled reading counts as a change, 2 an empty
   title counts as a change, 3 the waiting shape is never returned, 4 rows are not newest-change first, 5 surrounding
   spaces count as a change) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.TC_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8');
if (bad === '1') { src = src.replace('if (was && was.title !== t) {', 'if (was) {'); }
if (bad === '2') { src = src.replace('        if (!t) { return; }', '        if (!t) { t = "بلا عنوان"; }'); }
if (bad === '3') { src = src.replace('if (uniq.length < 2) { return { waiting: true, days: uniq.length }; }\n    var last = {}, reads', 'if (uniq.length < 2) { return null; }\n    var last = {}, reads'); }
if (bad === '4') { src = src.replace("    rows.sort(function (a, b) { return a.to.date < b.to.date ? 1 : (a.to.date > b.to.date ? -1 : 0); });\n", ''); }
if (bad === '5') { src = src.replace("var t = typeof r.t === 'string' ? r.t.trim() : '';", "var t = typeof r.t === 'string' ? r.t : '';"); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined);
var titleChanges = mod.exports.titleChanges;

var U = 'https://www.youtube.com/shorts/';
function day(date, vids) { var v = {}; Object.keys(vids).forEach(function (u) { v[U + u] = { t: vids[u].t, v: vids[u].v }; }); return { date: date, counts: {}, videos: v }; }

/* a title that really changed: same video, two titled readings, different words */
var changed = [
  day('2026-12-01', { a: { t: 'الشفاط مش بيسحب', v: 10 }, b: { t: 'تركيب اللمبة', v: 5 } }),
  day('2026-12-02', { a: { t: 'الشفاط مش بيسحب', v: 12 }, b: { t: 'تركيب اللمبة', v: 6 } }),
  day('2026-12-03', { a: { t: 'الشفاط شغال بس مش بيسحب؟', v: 20 }, b: { t: 'تركيب اللمبة', v: 7 } })
];
var r = titleChanges(changed);
chk(!!r && r.waiting === false, 'three readings compute, not waiting');
chk(r && r.rows.length === 1, 'one title changed, got ' + (r && r.rows.length));
chk(r && r.rows[0].url === U + 'a', 'the row is video a, got ' + (r && r.rows[0] && r.rows[0].url));
chk(r && r.rows[0].from.title === 'الشفاط مش بيسحب' && r.rows[0].from.date === '2026-12-02', 'the old title and the reading it came from are named, got ' + JSON.stringify(r && r.rows[0] && r.rows[0].from));
chk(r && r.rows[0].to.title === 'الشفاط شغال بس مش بيسحب؟' && r.rows[0].to.date === '2026-12-03', 'the new title and its reading are named, got ' + JSON.stringify(r && r.rows[0] && r.rows[0].to));
chk(r && r.changed === 1, 'the changed count matches the rows, got ' + (r && r.changed));
chk(r && r.readings === 3, 'three distinct readings counted, got ' + (r && r.readings));
chk(r && r.comparable === 2, 'both videos have two or more titled readings, got ' + (r && r.comparable));
chk(r && r.from === '2026-12-01' && r.to === '2026-12-03', 'the window names its first and last reading, got ' + (r && r.from) + ' .. ' + (r && r.to));

/* no change at all: the card must be able to say so */
r = titleChanges([day('2026-12-01', { a: { t: 'نفس العنوان', v: 1 } }), day('2026-12-02', { a: { t: 'نفس العنوان', v: 2 } })]);
chk(r && r.waiting === false && r.rows.length === 0, 'an unchanged title reports nothing, got ' + (r && r.rows && r.rows.length));
chk(r && r.comparable === 1, 'one video with two titled readings, got ' + (r && r.comparable));

/* surrounding spaces are not a retitle */
r = titleChanges([day('2026-12-01', { a: { t: 'عنوان', v: 1 } }), day('2026-12-02', { a: { t: '  عنوان  ', v: 2 } })]);
chk(r && r.rows.length === 0, 'spaces around the same title are not a change, got ' + (r && r.rows && r.rows.length));

/* a video missing from the middle reading is compared with its own last titled reading, not with a blank */
var gap = [
  day('2026-12-01', { a: { t: 'قديم', v: 1 } }),
  day('2026-12-02', { b: { t: 'فيديو تاني', v: 1 } }),
  day('2026-12-03', { a: { t: 'جديد', v: 2 } })
];
r = titleChanges(gap);
chk(r && r.rows.length === 1, 'a returning video is compared with its last titled reading, got ' + (r && r.rows && r.rows.length));
chk(r && r.rows[0].from.date === '2026-12-01' && r.rows[0].to.date === '2026-12-03', 'both named readings are the real ones, got ' + JSON.stringify(r && r.rows[0] && [r.rows[0].from.date, r.rows[0].to.date]));

/* an empty or missing title is not a change and does not become a comparable reading */
var blank = [
  day('2026-12-01', { a: { t: '', v: 1 }, b: { t: 'عادي', v: 1 } }),
  day('2026-12-02', { a: { t: 'بقى فيه عنوان', v: 2 }, b: { t: '', v: 2 } }),
  day('2026-12-03', { a: { t: '', v: 3 }, b: { t: 'عادي', v: 3 } })
];
r = titleChanges(blank);
chk(r && r.rows.length === 0, 'an empty title never makes a change, got ' + (r && r.rows && r.rows.length));
chk(r && r.comparable === 1, 'only the video with two real titles is comparable, got ' + (r && r.comparable));

/* a non-numeric reading is not a reading for this card */
var junk = [day('2026-12-01', { a: { t: 'قديم', v: 1 } }), { date: '2026-12-02', counts: {}, videos: { a: { t: 'جديد', v: 'n/a' } } }];
r = titleChanges(junk);
chk(r && r.waiting === false && r.rows.length === 0, 'a non-numeric reading is skipped, got ' + (r && r.rows && r.rows.length));

/* newest change first */
var two = [
  day('2026-12-01', { a: { t: 'أ', v: 1 }, b: { t: 'ب', v: 1 } }),
  day('2026-12-02', { a: { t: 'أ2', v: 2 }, b: { t: 'ب', v: 2 } }),
  day('2026-12-03', { a: { t: 'أ2', v: 3 }, b: { t: 'ب2', v: 3 } })
];
r = titleChanges(two);
chk(r && r.rows.length === 2, 'two changes found, got ' + (r && r.rows && r.rows.length));
chk(r && r.rows[0].url === U + 'b' && r.rows[1].url === U + 'a', 'newest change first (b on Dec 3, then a on Dec 2), got ' + (r && r.rows.map(function (x) { return x.url; }).join(',')));

/* waiting shapes */
r = titleChanges([day('2026-12-01', { a: { t: 'x', v: 1 } })]);
chk(!!r && r.waiting === true && r.days === 1, 'one reading: waiting with 1 day');
r = titleChanges([]);
chk(!!r && r.waiting === true && r.days === 0, 'no readings: waiting with 0 days');
r = titleChanges(null);
chk(!!r && r.waiting === true && r.days === 0, 'no history at all: waiting, not a crash');
r = titleChanges([{ date: '2026-12-01', counts: {} }, { date: '2026-12-02', counts: {} }]);
chk(!!r && r.waiting === true && r.days === 0, 'days with no per-video map do not count as readings');

/* one date repeated is one reading, not two */
r = titleChanges([day('2026-12-01', { a: { t: 'x', v: 1 } }), day('2026-12-01', { a: { t: 'y', v: 1 } })]);
chk(!!r && r.waiting === true && r.days === 1, 'a repeated date is one reading, got ' + (r && r.days));

console.log((fails ? 'FAIL ' : 'PASS ') + n + ' checks' + (fails ? ' (' + fails + ' failed)' : ''));
process.exit(fails ? 1 : 0);
