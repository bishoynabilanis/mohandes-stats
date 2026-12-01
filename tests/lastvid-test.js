/* آخر فيديو كان امتى: newest dated video and whole days since. Run: node tests/lastvid-test.js   (LASTVID_BAD=1, 2 or 3 must FAIL) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.LASTVID_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8');
if (bad === '1') { src = src.replace('if (t > bt) { bt = t; best = it; }', 'if (bt < 0) { bt = t; best = it; }'); }          /* first dated item instead of the newest */
if (bad === '2') { src = src.replace('if (!best) { return null; }', 'return null;'); }                                    /* card would always hide */
if (bad === '3') { src = src.replace('Math.floor((now - bt) / 86400000)', 'Math.ceil((now - bt) / 86400000)'); }          /* rounds days up */
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined); var lv = mod.exports.lastVideo;
var NOW = Date.parse('2026-12-01T12:00:00Z');
var items = [
  { title: 'قديم', date: '2026-11-20T10:00:00Z' },
  { title: 'الأحدث', date: '2026-11-29T15:08:00Z' },
  { title: 'من غير تاريخ', date: null },
  { title: 'تاريخ بايظ', date: 'ليس تاريخاً' },
  { title: 'أقدم', date: '2026-11-25T09:00:00Z' }
];
var r = lv(items, NOW);
chk(!!r && r.title === 'الأحدث' && r.date === '2026-11-29T15:08:00Z', 'picks the newest dated item, not the first and not undated ones');
chk(!!r && r.days === 1, 'Nov 29 15:08 to Dec 1 12:00 is 1 whole day (floor), got ' + (r && r.days));
chk(lv([{ title: 'x', date: '2026-12-01T10:00:00Z' }], NOW).days === 0, 'same day is 0 days');
chk(lv([{ title: 'x', date: '2026-11-28T11:59:00Z' }], NOW).days === 3, '3 days and a minute is still 3 whole days');
chk(lv([{ title: 'x', date: '2027-01-01T00:00:00Z' }], NOW).days === 0, 'a future date is 0 days, never negative');
chk(lv([{ title: 'x' }, { title: 'y', date: null }], NOW) === null, 'nothing dated: null, so the card stays hidden');
chk(lv(null, NOW) === null && lv('مش قائمة', NOW) === null, 'missing or non-list items: null');
chk(lv([], NOW) === null, 'empty list: null');
chk(lv([{ title: '', date: '2026-11-30T00:00:00Z' }], NOW) === null, 'an item with no title does not count');
console.log(fails ? 'lastvid-test FAIL ' + fails + ' of ' + n : 'lastvid-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
