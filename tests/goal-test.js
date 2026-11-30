/* الرقم الجاي: next round number, gap and progress. Run: node tests/goal-test.js   (GOAL_BAD=1, 2 or 3 must FAIL) */
'use strict';
var fs = require('fs'), path = require('path'), bad = process.env.GOAL_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var src = fs.readFileSync(path.join(__dirname, '..', 'validate.js'), 'utf8');
if (bad === '1') { src = src.replace('if (MILES[i] > v)', 'if (MILES[i] >= v)'); }                       /* a number on a milestone must move to the next one */
if (bad === '2') { src = src.replace("if (typeof v !== 'number' || !isFinite(v) || v < 0 || Math.floor(v) !== v) { return null; }", 'v = Number(v);'); } /* null would turn into 0 */
if (bad === '3') { src = src.replace('pct: Math.round((v - prev) / (MILES[i] - prev) * 100)', 'pct: Math.round(v / MILES[i] * 100)'); }
var mod = { exports: {} }; new Function('module', 'self', src)(mod, undefined); var g = mod.exports.nextGoal;
function eq(v, next, left, pct, m) { var r = g(v); chk(!!r && r.next === next && r.left === left && r.pct === pct, m + ' (got ' + JSON.stringify(r) + ')'); }
eq(36, 50, 14, 44, '36 followers: next 50, 14 to go, 44% of the 25-to-50 step');
eq(0, 10, 10, 0, 'a real 0: next 10, gap 10, bar empty');
eq(50, 100, 50, 0, 'exactly 50 moves on to 100');
eq(49, 50, 1, 96, '49: one to go');
eq(2, 10, 8, 20, '2: next 10');
chk(g(1000000) === null, 'past the last milestone: no goal');
chk(g(null) === null && g(undefined) === null, 'waiting (null) has no goal, never a bar at 0');
chk(g('7') === null && g(NaN) === null && g(-3) === null && g(2.5) === null, 'text, NaN, negative and fractions have no goal');
console.log(fails ? 'goal-test FAIL ' + fails + ' of ' + n : 'goal-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
