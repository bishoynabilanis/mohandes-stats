/* الفرق بين المنصتين: منطق المقارنة في validate.js.
   Run: node tests/gap-test.js   (GAP_BAD=1..6 must each FAIL) */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), fails = 0, n = 0;
var bad = process.env.GAP_BAD;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
function load() {
  var src = fs.readFileSync(path.join(root, 'validate.js'), 'utf8'), hit = true;
  if (bad === '1') { hit = src.indexOf("m.state !== 'ok'") > 0; src = src.replace("if (!m || m.state !== 'ok' || typeof m.value !== 'number' || !isFinite(m.value) || m.value < 0 || !isTime(m.read_at)) { return; }", "if (!m) { return; }\n      if (m.state !== 'ok') { m = { key: m.key, value: 0, read_at: new Date().toISOString() }; }"); }
  if (bad === '2') { hit = src.indexOf('age >= 0 && age <= GAP_FRESH_MS') > 0; src = src.replace('fresh: age >= 0 && age <= GAP_FRESH_MS', 'fresh: true'); }
  if (bad === '3') { hit = src.indexOf('dates.slice(-GAP_WINDOW)') > 0; src = src.replace('dates.slice(-GAP_WINDOW)', 'dates.slice(0)'); }
  if (bad === '4') { hit = src.indexOf('fresh: age >= 0 && age <= GAP_FRESH_MS') > 0; src = src.replace('fresh: age >= 0 && age <= GAP_FRESH_MS', 'fresh: age <= GAP_FRESH_MS'); }
  if (bad === '5') { hit = src.indexOf('age <= GAP_FRESH_MS') > 0; src = src.replace('age <= GAP_FRESH_MS', 'age < GAP_FRESH_MS'); }
  if (bad === '6') { hit = src.indexOf("diff > 0 ? 'opening'") > 0; src = src.replace("diff > 0 ? 'opening' : (diff < 0 ? 'closing' : 'flat')", "diff > 0 ? 'closing' : (diff < 0 ? 'opening' : 'flat')"); }
  if (!hit) { throw new Error('GAP_BAD=' + bad + ' did not change validate.js (the code it targets moved)'); }
  var mod = { exports: {} };
  new Function('module', 'exports', src)(mod, mod.exports);
  return mod.exports;
}
var V = load();
var NOW = Date.parse('2026-12-18T06:00:00Z');
function metric(key, value, readAt, state) { return { key: key, label: key, value: value, state: state || 'ok', source: 'public', read_at: readAt }; }
function plat(id, name, mets) { return { id: id, name: name, state: 'ok', metrics: mets }; }
var FRESH = '2026-12-18T05:30:00Z', OLD = '2026-12-16T12:00:00Z', EDGE = '2026-12-17T04:00:00Z'; /* EDGE = 26h before NOW */
function day(d, yt, fb) { var c = { 'youtube.subscribers': yt, 'facebook.followers': fb }; return { date: d, counts: c }; }
/* ٧ قراءات يومية (آخر ٧ أيام): القيمة الأولى والأخيرة هي اللي بتحدد التغيير، والنص في النص ماله تأثير. */
var DATES = ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
function hist(a0, a1, b0, b1) {
  return DATES.map(function (d, i) {
    var last = i === DATES.length - 1;
    return day(d, last ? a1 : a0, last ? b1 : b0);
  });
}
var DAYS = hist(40, 48, 32, 34); /* يوتيوب +8، فيسبوك +2 */
function plats(o) {
  o = o || {};
  return [
    plat('youtube', 'يوتيوب', [metric('subscribers', o.yt === undefined ? 48 : o.yt, o.ytAt || FRESH)]),
    plat('facebook', 'فيسبوك', [metric('followers', o.fb === undefined ? 34 : o.fb, o.fbAt || FRESH)]),
    plat('instagram', 'إنستجرام', [metric('followers', null, null, 'waiting')]),
    plat('tiktok', 'تيك توك', [metric('followers', 2, FRESH)]),
    plat('pinterest', 'بنترست', [metric('followers', 1, FRESH)]),
    plat('blogger', 'المدونة', [metric('views_all_time', 900, FRESH)])
  ];
}
var r = V.gap(DAYS, plats(), NOW);
chk(!!r, 'a comparison comes back when two platforms have a reading');
chk(r && r.a.id === 'youtube' && r.b.id === 'facebook', 'the two biggest readable platforms are compared (not the small ones)');
chk(r && r.gap === 14, 'the gap is the real difference (48 - 34 = 14)');
chk(r && r.a.value === 48 && r.b.value === 34, 'each side carries its own number');
chk(r && r.a.read_at === FRESH && r.b.read_at === FRESH, 'each side carries its own reading time');
chk(r && r.a.fresh === true && r.b.fresh === true, 'a reading under 26 hours is fresh');
chk(!r || (r.a.id !== 'instagram' && r.b.id !== 'instagram'), 'a platform with a waiting number never enters the comparison');
chk(r && r.a.delta === 8 && r.b.delta === 2, 'the 7-reading change is per platform (YouTube 40 to 48, Facebook 32 to 34)');
chk(r && r.trend === 'opening', 'a bigger gain on the leading side means the gap is opening');
chk(r && r.why === null, 'a decided trend carries no unknown reason');

var rc = V.gap(hist(48, 48, 32, 40), plats(), NOW);
chk(rc && rc.trend === 'closing', 'a bigger gain on the trailing side means the gap is closing');
var rf = V.gap(hist(44, 48, 30, 34), plats(), NOW);
chk(rf && rf.trend === 'flat', 'the same gain on both sides leaves the gap flat');
var re = V.gap(DAYS, plats({ yt: 40, fb: 40 }), NOW);
chk(re && re.gap === 0 && re.trend === 'opening', 'equal counts give a zero gap and the real trend still comes from the readings');

var rs = V.gap(DAYS, plats({ fbAt: OLD }), NOW);
chk(rs && rs.trend === 'unknown' && rs.why === 'stale', 'an old reading blocks any gap-trend claim');
chk(rs && rs.gap === 14 && rs.b.fresh === false, 'the numbers and dates still show when one side is old');
var rb = V.gap(DAYS, plats({ fbAt: EDGE }), NOW);
chk(rb && rb.b.fresh === true && rb.trend === 'opening', 'exactly 26 hours is still fresh (the boundary is inclusive)');

var rn = V.gap(DAYS, plats(), NOW);
var rNoHist = V.gap(null, plats(), NOW);
chk(rNoHist && rNoHist.trend === 'unknown' && rNoHist.why === 'readings' && rNoHist.gap === 14, 'no history at all still shows the numbers, with no trend claim');
chk(rNoHist && rNoHist.a.delta === null, 'no history means no invented change');
var oneDay = [day('2026-12-18', 48, 34)];
var r1 = V.gap(oneDay, plats(), NOW);
chk(r1 && r1.why === 'readings', 'one recorded day is not two readings, so no trend claim');

/* نافذة آخر ٧ قراءات: القفزة القديمة (قبل النافذة) مش من الأسبوع ده ومش بتدخل الحساب. */
var oldJump = [day('2026-12-01', 10, 30)].concat(DAYS);
var rw = V.gap(oldJump, plats(), NOW);
chk(rw && rw.a.delta === 8, 'a reading older than the last 7 days does not inflate the 7-reading change');
chk(rw && rw.from === '2026-12-12' && rw.to === '2026-12-18', 'the window is the last 7 recorded days, and it says so');

/* تعادل: ترتيب ثابت بترتيب المنصات، مش عشوائي كل رسمة. */
var tied = [plat('facebook', 'فيسبوك', [metric('followers', 50, FRESH)]), plat('youtube', 'يوتيوب', [metric('subscribers', 50, FRESH)])];
var t1 = V.gap(DAYS, tied, NOW), t2 = V.gap(DAYS, tied, NOW);
chk(t1 && t1.a.id === 'facebook' && t2 && t2.a.id === 'facebook', 'a tie keeps the platform order from the file, the same every render');

chk(V.gap(DAYS, plats({ yt: null }), NOW) === null || V.gap(DAYS, plats({ yt: null }), NOW).a.id !== 'youtube', 'a platform whose number is not a real number is left out');
var oneReadable = [plat('youtube', 'يوتيوب', [metric('subscribers', 48, FRESH)]), plat('facebook', 'فيسبوك', [metric('followers', null, null, 'waiting')])];
chk(V.gap(DAYS, oneReadable, NOW) === null, 'fewer than two readable platforms hides the card');
chk(V.gap(DAYS, [], NOW) === null && V.gap(DAYS, null, NOW) === null, 'no platforms at all hides the card');

/* القراءة اللي تاريخها في المستقبل مش "طازجة" ولا بتتحسب. */
var future = V.gap(DAYS, plats({ fbAt: '2026-12-18T09:00:00Z' }), NOW);
chk(future && future.b.fresh === false, 'a reading from the future is not called fresh');

console.log(fails ? 'gap-test FAIL ' + fails + ' of ' + n : 'gap-test PASS ' + n + ' checks');
process.exit(fails ? 1 : 0);
