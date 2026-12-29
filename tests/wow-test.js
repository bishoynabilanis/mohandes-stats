/* المنصة دي أحسن من الأسبوع اللي فات؟ weekOverWeek() in validate.js.
   Needs 14+ history points. The earlier side must be a real week: 7 days, or 6 if that is the closest, never 8-9.
   A missing reading is never zero, and a falling number reports a negative delta instead of hiding.
   Run: node tests/wow-test.js   (WOW_BAD=1..4 must FAIL: 1 the 14-point floor is dropped, 2 an 8-9 day gap counts as
   last week, 3 a missing reading becomes zero, 4 the delta is computed the wrong way round) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.WOW_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8');
if (bad === '1') { src = src.replace('if (pts.length < 14) { return { waiting: true, points: pts.length }; }', ''); }
if (bad === '2') { src = src.replace('if (age === 7) { pick = pts[i]; pickAge = 7; break; }', 'if (age >= 6 && age <= 9) { pick = pts[i]; pickAge = age; break; }'); }
if (bad === '3') { src = src.replace("if (typeof v === 'number' && isFinite(v)) { pts.push({ date: d.date, v: v }); }", "pts.push({ date: d.date, v: (typeof v === 'number' && isFinite(v)) ? v : 0 });"); }
if (bad === '4') { src = src.replace('delta: last.v - pick.v', 'delta: pick.v - last.v'); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined);
var wow = mod.exports.weekOverWeek;
chk(typeof wow === 'function', 'weekOverWeek is exported');

function days(list) { return list.map(function (x) { return { date: x[0], counts: x[1], videos: {} }; }); }
function series(nDays, start) {
  var out = [], d0 = Date.UTC(2026, 10, 30);
  for (var i = 0; i < nDays; i++) {
    var d = new Date(d0 + i * 86400000).toISOString().slice(0, 10);
    out.push([d, { 'youtube.subscribers': (start || 40) + i }]);
  }
  return out;
}

/* twenty daily points, a clean week back */
var r = wow(days(series(20)), 'youtube.subscribers');
chk(r && r.waiting === false, 'twenty points compute');
chk(r && r.days === 7, 'the earlier side is seven days back, got ' + (r && r.days));
chk(r && r.prev.date === '2026-12-12' && r.last.date === '2026-12-19', 'both dates are named, got ' + JSON.stringify([r && r.prev.date, r && r.last.date]));
chk(r && r.delta === 7, 'the delta is last minus a week ago, got ' + (r && r.delta));

/* the floor: thirteen points wait instead of guessing */
r = wow(days(series(13)), 'youtube.subscribers');
chk(r && r.waiting === true && r.points === 13, 'under fourteen points waits, got ' + JSON.stringify(r));

/* two skipped days leave an 8-day hole and nothing at six: that is not last week */
var eight = series(20); eight.splice(12, 2);
r = wow(days(eight), 'youtube.subscribers');
chk(r && r.waiting === false && r.missingWeek === true, 'an 8-9 day gap is missingWeek, not a delta, got ' + JSON.stringify(r));
chk(r && r.delta === undefined, 'no delta is invented for a missing week');

/* six days is accepted when that is the closest real week */
var six = series(20); six.splice(12, 1);
r = wow(days(six), 'youtube.subscribers');
chk(r && r.missingWeek === false && r.days === 6, 'a 6-day gap is used and labelled 6, got ' + JSON.stringify(r && r.days));

/* a missing count on a day is skipped, never read as zero */
var hole = series(20); delete hole[19][1]['youtube.subscribers'];
r = wow(days(hole), 'youtube.subscribers');
chk(r && r.last.date === '2026-12-18', 'a day with no count is skipped, so the newest reading is the day before, got ' + (r && r.last.date));
chk(r && r.delta > 0, 'the delta stays positive, so the hole was not read as zero, got ' + (r && r.delta));

/* a falling number reports a negative delta */
var fall = series(20); fall[19][1]['youtube.subscribers'] = 5;
r = wow(days(fall), 'youtube.subscribers');
chk(r && r.delta < 0, 'a drop is a negative delta, got ' + (r && r.delta));

console.log((fails ? fails + ' of ' : 'all ') + n + ' checks ' + (fails ? 'failed' : 'passed'));
process.exit(fails ? 1 : 0);
