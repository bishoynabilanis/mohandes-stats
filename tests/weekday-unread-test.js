/* نفس اليوم من الأسبوع اللي فات + فيديوهات مالهاش قراءة: المنطق في validate.js.
   Run: node tests/weekday-unread-test.js   (WU_BAD=1..3 must each FAIL) */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), fails = 0, n = 0;
var bad = process.env.WU_BAD;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
function load() {
  var src = fs.readFileSync(path.join(root, 'validate.js'), 'utf8'), hit = true;
  if (bad === '1') { hit = src.indexOf("- 7 * 86400000).toISOString()") > 0; src = src.replace("- 7 * 86400000).toISOString()", "- 8 * 86400000).toISOString()"); }
  if (bad === '2') { hit = src.indexOf("if (b === null) { missing.push({ id: p.id, name: name, key: k }); return; }") > 0; src = src.replace("if (b === null) { missing.push({ id: p.id, name: name, key: k }); return; }", 'if (b === null) { b = 0; }'); }
  if (bad === '3') { hit = src.indexOf('if (r && typeof r.v === \'number\' && isFinite(r.v)) { reads++; }') > 0; src = src.replace('if (r && typeof r.v === \'number\' && isFinite(r.v)) { reads++; }', 'if (r) { reads++; }'); }
  if (!hit) { throw new Error('WU_BAD=' + bad + ' did not change validate.js (the code it targets moved)'); }
  var mod = { exports: {} };
  new Function('module', 'exports', src)(mod, mod.exports);
  return mod.exports;
}
var V = load();

/* ---------- نفس اليوم من الأسبوع اللي فات ---------- */
function day(date, counts) { return { date: date, counts: counts }; }
function plat(id, name) { return { id: id, name: name, metrics: [] }; }
var PLATS = [plat('youtube', 'يوتيوب'), plat('facebook', 'فيسبوك'), plat('instagram', 'إنستجرام'), plat('tiktok', 'تيك توك')];
/* الأحدث 2026-12-20، ونفس اليوم من الأسبوع اللي فات = 2026-12-13. */
var DAYS = [
  day('2026-12-12', { 'youtube.subscribers': 30, 'facebook.followers': 20 }),
  day('2026-12-13', { 'youtube.subscribers': 40, 'tiktok.followers': 5 }),
  day('2026-12-19', { 'youtube.subscribers': 45, 'facebook.followers': 25 }),
  day('2026-12-20', { 'youtube.subscribers': 50, 'facebook.followers': 30, 'tiktok.followers': 3 })
];
var r = V.weekday(DAYS, PLATS);
chk(!!r && r.waiting === false, 'المقارنة بتتكوّن لما فيه قراءة للأسبوع ده واللي فات');
chk(r.today === '2026-12-20', 'يوم المقارنة هو أحدث يوم فيه قراءة (' + (r && r.today) + ')');
chk(r.target === '2026-12-13', 'اليوم اللي بيتقارن بيه هو نفسه قبل ٧ أيام بالظبط (' + (r && r.target) + ')');
var byId = {};
(r.rows || []).forEach(function (x) { byId[x.id] = x; });
chk(!!byId.youtube, 'يوتيوب داخل المقارنة');
chk(byId.youtube && byId.youtube.delta === 10, 'فرق يوتيوب +10 (' + (byId.youtube && byId.youtube.delta) + ')');
chk(byId.youtube && byId.youtube.last.v === 40 && byId.youtube.last.date === '2026-12-13', 'القراءة القديمة بتاعت يوتيوب هي بتاعت 13 ديسمبر');
chk(byId.tiktok && byId.tiktok.delta === -2, 'فرق تيك توك -2، والنزول بيتحسب زي الطلوع (' + (byId.tiktok && byId.tiktok.delta) + ')');
chk(!byId.facebook, 'فيسبوك مالهاش قراءة يوم 13، فمش داخل المقارنة');
chk((r.missing || []).some(function (m) { return m.id === 'facebook'; }), 'فيسبوك متسجل "مفيش قراءة" مش صفر');
chk(!byId.instagram, 'إنستجرام مالهاش قراءة النهارده، فمش داخل المقارنة أصلاً');

/* فجوة ٨ أيام مش أسبوع: القراءة موجودة يوم 12 بس، فلازم تبقى "مفيش قراءة" مش مقارنة. */
var GAP8 = [
  day('2026-12-12', { 'youtube.subscribers': 40 }),
  day('2026-12-20', { 'youtube.subscribers': 50 })
];
var g8 = V.weekday(GAP8, PLATS);
chk(!!g8 && g8.waiting === true, 'فرق ٨ أيام مش أسبوع: مفيش مقارنة (' + JSON.stringify(g8 && { waiting: g8.waiting, target: g8.target }) + ')');
chk(!!g8 && g8.target === '2026-12-13', 'وبيقول التاريخ الناقص بالظبط (13 ديسمبر)');
chk(!!g8 && (g8.missing || []).some(function (m) { return m.id === 'youtube'; }), 'ويوتيوب متسجل ناقص، مش بصفر');

/* قراءة يوم 12 مالهاش أي علاقة: حتى لو موجودة، مش بديل عن يوم 13. */
chk(!!g8 && g8.waiting === true, 'قراءة أقرب يوم مش بتتحسب نفس اليوم');

/* ---------- فيديوهات مالهاش قراءة ---------- */
var ITEMS = [
  { url: 'u1', title: 'فيديو مقروء', date: '2026-12-01' },
  { url: 'u2', title: 'فيديو من غير قراءة', date: '2026-12-10' },
  { url: 'u3', title: 'فيديو من غير تاريخ', date: null }
];
var SNAPS = [
  { date: '2026-12-19', videos: { u1: { v: 100 } } },
  { date: '2026-12-20', videos: { u1: { v: 120 }, u2: { v: null } } }
];
var u = V.unreadVideos(SNAPS, ITEMS);
chk(!!u, 'القائمة بتتكوّن لما فيه فيديوهات');
chk(u.total === 3, 'العدد الكلي ٣ (' + (u && u.total) + ')');
chk(u.unread.length === 2, 'اتنين مالهاش قراءة (' + (u && u.unread.length) + ')');
chk(u.measured === 1, 'واحد متقاس (' + (u && u.measured) + ')');
chk(u.unread.every(function (x) { return x.url !== 'u1'; }), 'الفيديو اللي ليه قراءة مش في القايمة');
chk(u.unread.some(function (x) { return x.url === 'u2'; }), 'فيديو قيمته null متسجل مفيش قراءة');
chk(u.unread.some(function (x) { return x.url === 'u3' && x.date === null; }), 'فيديو من غير تاريخ نشر بيظهر من غير تاريخ');
chk(u.unread.every(function (x) { return !('delta' in x) && !('gain' in x); }), 'مفيش أي حساب ربح أو خسارة على الفيديوهات دي');

var u2 = V.unreadVideos([], ITEMS);
chk(!!u2 && u2.unread.length === 3, 'من غير أي لقطة محفوظة: كلهن مفيش قراءة، ومفيش اختراع صفر');

var u3 = V.unreadVideos(SNAPS, [{ url: 'u1', title: 'x', date: '2026-12-01' }]);
chk(!!u3 && u3.unread.length === 0 && u3.measured === 1, 'لما كل الفيديوهات متقاسة، القايمة فاضية');

console.log('weekday-unread-test ' + (fails ? 'FAIL ' + fails + ' of ' + n : 'PASS ' + n + ' checks'));
process.exit(fails ? 1 : 0);
