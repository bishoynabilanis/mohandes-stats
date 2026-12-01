/* Contract + adapter test. Run: node tests/contract-test.js    (CONTRACT_BAD=1, 2, 3, 4 or 5 node tests/contract-test.js must FAIL) */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var root = path.join(__dirname, '..'), bad = process.env.CONTRACT_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var vsrc = fs.readFileSync(path.join(root, 'validate.js'), 'utf8');
if (bad === '1') { vsrc = vsrc.replace("} else if (m.value !== null) { e.push(x + 'waiting or unavailable must have value null (never 0)'); }", "}"); }
if (bad === '5') { vsrc = vsrc.replace("        if (it.date != null && !isTime(it.date)) { e.push(y + 'date must be a time or null'); }\n", ""); }
var mod = { exports: {} }; new Function('module', 'self', vsrc)(mod, undefined); var V = mod.exports;
var asrc = fs.readFileSync(path.join(root, 'tools/adapt.js'), 'utf8');
if (bad === '2') { asrc = asrc.replace("value: state === 'ok' ? m.value : null", "value: state === 'ok' ? m.value : 0"); }
if (bad === '4') { asrc = asrc.replace("m.platform === 'trendradar_youtube' ? (/^studio_28d/.test(m.metric) ? 'owner' : 'public') : sourceKind(m.source)", 'sourceKind(m.source)'); }
if (bad === '3') { asrc = asrc.replace("var state = m.status === 'ok' && num(m.value) !== null ? 'ok'", "var state = m.status === 'ok' ? 'ok'"); }
var am = { exports: {} }; new Function('module', 'require', 'process', asrc)(am, function (p) { return p === '../validate.js' ? V : require(p); }, { argv: [] });
var A = am.exports;
function good() { return { version: 1, updated_at: '2026-11-29T22:00:00+04:00', platforms: [{ id: 'youtube', name: 'يوتيوب', state: 'ok', metrics: [{ key: 'subscribers', label: 'مشتركين', value: 36, state: 'ok', read_at: '2026-11-29T22:00:00+04:00' }] }] }; }
chk(V.validate(good()).length === 0, 'a good file passes');
var d = good(); d.version = 2; chk(V.validate(d).length > 0, 'wrong version rejected');
d = good(); d.updated_at = 'x'; chk(V.validate(d).length > 0, 'bad updated_at rejected');
d = good(); d.platforms[0].id = 'twitter'; chk(V.validate(d).length > 0, 'unknown platform rejected');
d = good(); d.platforms.push(JSON.parse(JSON.stringify(d.platforms[0]))); chk(V.validate(d).length > 0, 'duplicate platform rejected');
d = good(); d.platforms[0].metrics[0].value = null; chk(V.validate(d).length > 0, 'ok with null value rejected');
d = good(); d.platforms[0].metrics[0].value = -3; chk(V.validate(d).length > 0, 'negative number rejected');
d = good(); d.platforms[0].metrics.push({ key: 'views', label: 'مشاهدات', value: 0, state: 'waiting' }); chk(V.validate(d).length > 0, 'waiting metric with 0 rejected (never 0 for waiting)');
d = good(); d.platforms[0].metrics.push({ key: 'views', label: 'مشاهدات', value: 0, state: 'unavailable' }); chk(V.validate(d).length > 0, 'unavailable metric with 0 rejected');
d = good(); d.platforms[0].items = [{ title: 'x', url: 'http://insecure.example/' }]; chk(V.validate(d).length > 0, 'http item url rejected');
d = good(); d.platforms[0].items = [{ title: 'x', url: null, date: 'مش تاريخ' }]; chk(V.validate(d).length > 0, 'item with a bad date rejected');
d = good(); d.platforms[0].items = [{ title: 'x', url: null, date: '2026-11-29T15:08:00Z' }, { title: 'y', url: null, date: null }]; chk(V.validate(d).length === 0, 'items with a good date or no date pass');
d = good(); d.platforms[0].metrics[0].read_at = undefined; chk(V.validate(d).length > 0, 'ok metric without read_at rejected');
var raw = { updatedAt: '2026-11-29T22:25:00+04:00', metrics: [
  { platform: 'youtube', metric: 'subscribers', value: 36, status: 'ok', readAt: '2026-11-29T22:23:00+04:00', source: 'YouTube channel page (public)' },
  { platform: 'blogger', metric: 'views', value: null, status: 'waiting_owner', readAt: '2026-11-29T22:23:00+04:00', source: 'Blogger Stats (needs login)' },
  { platform: 'instagram', metric: 'followers', value: 0, status: 'ok', readAt: '2026-11-29T22:24:56+04:00', source: 'Instagram Graph API' },
  { platform: 'site', metric: 'visits', value: null, status: 'not_available', readAt: '2026-11-29T22:23:00+04:00', source: 'No analytics on the site pages yet' },
  { platform: 'tiktok', metric: 'followers', value: 'n/a', status: 'ok', readAt: '2026-11-29T22:23:00+04:00', source: 'x' },
  { platform: 'instagram', metric: 'per_post_metrics', value: [{ id: 'a', type: 'carousel', publishedAt: '2026-11-29T22:19:00+04:00', url: 'https://www.instagram.com/p/a/', reach: 0, likes: 0, comments: 0, saves: 0 }], status: 'ok', readAt: '2026-11-29T22:24:56+04:00', source: 'Instagram Graph API' },
  { platform: 'trendradar_youtube', metric: 'subscribers', value: 5, status: 'ok', readAt: '2026-11-29T22:34:00+04:00', source: 'YouTube Studio (read-only)' },
  { platform: 'trendradar_youtube', metric: 'studio_28d_views_displayed', value: '2.7K', status: 'ok', readAt: '2026-11-29T22:34:00+04:00', source: 'YouTube Studio (read-only)' },
], youtubeVideos: [{ title: 'T', titleAr: 'عنوان', publishedAt: '2026-11-29T15:08:00Z', views: 44 }] };
var r; try { r = A.adapt(raw); } catch (e) { chk(false, 'adapter threw on a normal file: ' + e.message); }
if (r) {
  var by = {}; r.data.platforms.forEach(function (p) { by[p.id] = p; });
  var bv = by.blogger.metrics[0]; chk(bv.state === 'waiting' && bv.value === null, 'waiting_owner becomes waiting with null (not 0)');
  var ig = by.instagram.metrics[0]; chk(ig.state === 'ok' && ig.value === 0, 'a real 0 from the platform stays 0 and ok');
  chk(by.site.state === 'unavailable' && by.site.metrics[0].value === null, 'not_available becomes unavailable with null');
  var tt = by.tiktok.metrics[0]; chk(tt.state === 'waiting' && tt.value === null, 'an ok status with a non-number value is waiting, never shown as a number');
  chk(by.instagram.items && by.instagram.items.length === 1 && by.instagram.items[0].url === 'https://www.instagram.com/p/a/', 'instagram per-post goes to items with its url');
  chk(by.youtube.items[0].title === 'عنوان' && by.youtube.items[0].metrics[0].value === 44, 'youtube video uses the Arabic title and its views');
  var tr = by.trendradar_youtube.metrics; chk(tr[0].source === 'public' && tr[1].source === 'owner' && tr[1].value === 2700, 'trend radar: only the Studio 28-day row is owner, the rest public');
  chk(r.data.platforms.length === 8, 'all eight platforms exist even with no numbers');
  chk(r.data.platforms.map(function (p) { return p.id; }).join() === 'youtube,facebook,instagram,tiktok,pinterest,blogger,site,trendradar_youtube', 'platform order is fixed');
  chk(JSON.stringify(r.data).indexOf('needs login') < 0 && JSON.stringify(r.data).indexOf('Graph') < 0, 'raw English source text does not leak into data.json');
}
var real = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8')); chk(V.validate(real).length === 0, 'the shipped data.json passes the contract');
console.log(fails ? 'contract-test FAIL ' + fails + ' of ' + n : 'contract-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
