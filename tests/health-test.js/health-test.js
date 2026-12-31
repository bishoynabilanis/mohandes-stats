/* الملف سليم؟: historyHealth() in validate.js.
   A read-only pass over the stored readings so an odd number on a card can be checked against the data behind it. It
   names the row it is unhappy with, counts what it read, and never edits anything.
   Run: node tests/health-test.js   (HL_BAD=1..5 must FAIL: 1 a repeated day passes, 2 a date out of order passes,
   3 a video reading that is not a number passes, 4 a day with no platform counts passes, 5 a future date passes) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.HL_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8');
if (bad === '1') { src = src.replace("if (seen[date]) { rows.push({ kind: 'dup'", "if (false) { rows.push({ kind: 'dup'"); }
if (bad === '2') { src = src.replace('if (prevDate && date < prevDate) {', 'if (false) {'); }
if (bad === '3') { src = src.replace("if (!r || typeof r.v !== 'number' || !isFinite(r.v) || r.v < 0) {", 'if (!r) {'); }
if (bad === '4') { src = src.replace("if (!d.counts || typeof d.counts !== 'object' || Array.isArray(d.counts)) {", 'if (false) {'); }
if (bad === '5') { src = src.replace('if (date > nowDubai) {', 'if (false) {'); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined);
var health = mod.exports.historyHealth;

function day(date, counts, videos) { var d = { date: date, counts: counts || {} }; if (videos !== undefined) { d.videos = videos; } return d; }
var U = 'https://www.youtube.com/shorts/';
function kinds(r) { return r.rows.map(function (x) { return x.kind; }).join(','); }

/* a clean file: two readings, three numeric per-video readings, nothing to report */
var clean = [day('2026-12-01', { 'youtube.subscribers': 40 }, { a: { t: 'x', v: 10 }, b: { t: 'y', v: 4 } }), day('2026-12-02', { 'youtube.subscribers': 41 }, { a: { t: 'x', v: 12 } })];
var r = health(clean);
chk(r && r.ok === true, 'a clean file is ok, got ' + JSON.stringify(r && r.rows));
chk(r && r.rows.length === 0, 'a clean file reports no rows');
chk(r && r.days === 2, 'two readings counted, got ' + (r && r.days));
chk(r && r.videos === 3, 'three numeric per-video readings counted, got ' + (r && r.videos));

/* a repeated day */
r = health([day('2026-12-01', {}), day('2026-12-01', {})]);
chk(r && r.ok === false && kinds(r) === 'dup', 'a repeated day is reported as dup, got ' + kinds(r));
chk(r && r.rows[0] && r.rows[0].date === '2026-12-01', 'the repeated day names its date, got ' + (r && r.rows[0] && r.rows[0].date));

/* a date out of order */
r = health([day('2026-12-02', {}), day('2026-12-01', {})]);
chk(r && kinds(r) === 'order', 'a date before the one above it is reported as order, got ' + kinds(r));
chk(r && r.rows[0] && r.rows[0].date === '2026-12-01', 'the out-of-order row names the date, got ' + (r && r.rows[0] && r.rows[0].date));

/* a future date */
r = health([day('2099-01-01', {})]);
chk(r && kinds(r) === 'future', 'a future date is reported, got ' + kinds(r));

/* a day with no platform counts */
r = health([{ date: '2026-12-01' }]);
chk(r && kinds(r) === 'counts', 'a day with no counts is reported, got ' + kinds(r));

/* counts as a list is not a counts map */
r = health([{ date: '2026-12-01', counts: [] }]);
chk(r && kinds(r) === 'counts', 'a counts list is reported as counts, got ' + kinds(r));

/* a video reading that is not a number: named by its url, and not counted */
r = health([day('2026-12-01', {}, { 'https://www.youtube.com/shorts/a': { t: 'x', v: 'n/a' }, b: { t: 'y', v: 3 } })]);
chk(r && kinds(r) === 'video', 'a non-numeric video reading is reported, got ' + kinds(r));
chk(r && r.rows[0] && String(r.rows[0].detail).indexOf(U + 'a') >= 0, 'the row names the video url, got ' + (r && r.rows[0] && r.rows[0].detail));
chk(r && r.videos === 1, 'only the numeric reading is counted, got ' + (r && r.videos));

/* videos that are not an object at all */
r = health([day('2026-12-01', {}, [1, 2, 3])]);
chk(r && kinds(r) === 'videos', 'a videos list that is not an object is reported, got ' + kinds(r));

/* a date that is not a real yyyy-mm-dd */
r = health([day('12/01/2026', {})]);
chk(r && kinds(r) === 'date', 'an unreadable date is reported, got ' + kinds(r));

/* a reading that is not an object */
r = health(['nope']);
chk(r && kinds(r) === 'day', 'a reading that is not an object is reported, got ' + kinds(r));

/* the file itself is not a list */
r = health(null);
chk(r && r.ok === false && r.days === 0 && kinds(r) === 'file', 'no list at all: file row, zero readings, got ' + kinds(r));
r = health({ days: [] });
chk(r && r.ok === false && kinds(r) === 'file', 'an object instead of a list is a file problem, got ' + kinds(r));

/* several problems at once are all named, in file order */
r = health([day('2026-12-02', {}), day('2026-12-02', {}), day('2026-12-01', {}), day('2099-01-01', {})]);
chk(r && r.ok === false, 'a messy file is not ok');
chk(r && r.rows && r.rows.length === 3, 'dup, order and future are all reported, got ' + (r && r.rows ? r.rows.length : '?') + ' (' + kinds(r) + ')');

/* empty list is a valid, clean file */
r = health([]);
chk(r && r.ok === true && r.days === 0 && r.videos === 0, 'an empty list is clean, got ' + JSON.stringify(r));

console.log((fails ? 'FAIL ' : 'PASS ') + n + ' checks' + (fails ? ' (' + fails + ' failed)' : ''));
process.exit(fails ? 1 : 0);
