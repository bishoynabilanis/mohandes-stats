/* Turns the reach head's raw file ({updatedAt, metrics[], youtubeVideos[]}) into the app's data.json (contract version 1).
   Run: node tools/adapt.js raw.json > data.json   (the validator must pass before anything is committed) */
'use strict';
var V = require('../validate.js');
var NAMES = { youtube: 'يوتيوب', facebook: 'فيسبوك', instagram: 'إنستجرام', pinterest: 'بنترست', tiktok: 'تيك توك', blogger: 'المدونة', site: 'الموقع', trendradar_youtube: 'تريند رادار (يوتيوب)' };
var LABEL = {
  'youtube.subscribers': 'مشتركين', 'youtube.views_last_13_videos': 'مشاهدات الفيديوهات الأخيرة', 'youtube.videos_in_feed': 'فيديوهات',
  'facebook.followers': 'متابعين', 'facebook.reach_7d': 'وصل لكام واحد (٧ أيام)', 'facebook.engagement_7d': 'تفاعل (٧ أيام)', 'facebook.posts_7d': 'منشورات (٧ أيام)',
  'instagram.followers': 'متابعين', 'instagram.following': 'بيتابع', 'instagram.media': 'منشورات', 'instagram.post_reach': 'وصول المنشورات', 'instagram.likes': 'إعجابات', 'instagram.comments': 'تعليقات', 'instagram.saves': 'حفظ',
  'pinterest.followers': 'متابعين', 'pinterest.views_clicks': 'مشاهدات ونقرات', 'pinterest.following': 'بيتابع', 'pinterest.pins': 'دبابيس', 'pinterest.monthly_views': 'مشاهدات الشهر',
  'tiktok.followers': 'متابعين', 'tiktok.videos': 'فيديوهات', 'tiktok.likes_total': 'إعجابات',
  'blogger.posts': 'مقالات', 'blogger.views': 'مشاهدات', 'blogger.views_today': 'مشاهدات النهارده', 'blogger.views_yesterday': 'مشاهدات إمبارح', 'blogger.views_7d': 'مشاهدات ٧ أيام', 'blogger.views_month': 'مشاهدات الشهر', 'blogger.views_all_time': 'كل المشاهدات', 'blogger.followers': 'متابعين', 'blogger.comments': 'تعليقات',
  'trendradar_youtube.subscribers': 'مشتركين', 'trendradar_youtube.views_last_15_videos': 'مشاهدات آخر ١٥ فيديو', 'trendradar_youtube.videos_in_feed': 'فيديوهات', 'trendradar_youtube.videos': 'فيديوهات', 'trendradar_youtube.lifetime_views_per_video_sum': 'مشاهدات الفيديوهات (مجموع كل فيديو)', 'trendradar_youtube.studio_28d_views_displayed': 'مشاهدات ٢٨ يوم (تقريبي، من لوحة ستوديو)', 'trendradar_youtube.studio_28d_watch_hours_displayed': 'ساعات المشاهدة ٢٨ يوم (من لوحة ستوديو)', 'trendradar_youtube.analytics_views_48h': 'مشاهدات آخر ٤٨ ساعة (تحليلات)',
  'site.visits': 'زيارات'
};
var NOTE = {
  'trendradar_youtube.studio_28d_views_displayed': 'الرقم تقريبي زي ما معروض في ستوديو (٢٫٧ ألف)، ومش بيطابق مجموع الفيديوهات. السبب مش معروف، فعرضناهم الاتنين من غير دمج.',
  'trendradar_youtube.views_last_15_videos': 'قناة منفصلة عن قناة المهندس، ومش بتتجمع معاها. القائمة العامة بتعرض آخر ١٥ فيديو بس.',
  'youtube.views_last_13_videos': 'من مصدرين: قائمة القناة العامة، وتحليلات يوتيوب للفيديوهات الأحدث. ممكن يتأخر عن الرقم الحقيقي.',
  'blogger.views_today': 'اليوم بتوقيت بلوجر (المحيط الهادي).',
  'blogger.views_yesterday': 'إمبارح بتوقيت بلوجر (المحيط الهادي).',
  'blogger.views_all_time': 'المدونة بدأت يوم ٢٥ نوفمبر.',
  'facebook.reach_7d': 'ناس مختلفة شافت المحتوى في آخر ٧ أيام.',
  'facebook.engagement_7d': 'تفاعل المنشورات في نفس الـ٧ أيام.',
  'instagram.post_reach': 'الحساب اتفتح يوم ٢٨ نوفمبر، والأرقام لسه صغيرة.'
};
var POSTS_AR = { 'kettle': 'الغلاية', 'water heater': 'السخان', 'blender Short article': 'مقال الخلاط (الشورت)', 'maintenance schedule': 'جدول الصيانة', 'washer': 'الغسالة', 'microwave': 'الميكروويف', 'vacuum': 'المكنسة', 'dishwasher': 'غسالة الأطباق', 'blender 5 reasons': 'الخلاط (٥ أسباب)', 'hair dryer': 'السشوار', 'LG washer': 'غسالة LG' };
var ORDER = { youtube: 1, facebook: 2, instagram: 3, tiktok: 4, pinterest: 5, blogger: 6, site: 7, trendradar_youtube: 8 };
function sourceKind(s) {
  s = String(s || '');
  if (/needs login/i.test(s)) { return 'login'; }
  if (/studio/i.test(s)) { return 'owner'; }
  if (/analytics \(|stats, read by|read by the/i.test(s)) { return 'owner'; }
  if (/^No analytics|none/i.test(s)) { return 'none'; }
  if (/graph api/i.test(s)) { return 'api'; }
  return 'public';
}
function metricVal(p, k) { for (var i = 0; i < p.metrics.length; i++) { if (p.metrics[i].key === k && p.metrics[i].state === 'ok') { return p.metrics[i].value; } } return null; }
function num(v) { return typeof v === 'number' && isFinite(v) && v >= 0 ? v : null; }
function adapt(raw) {
  var plats = {};
  function P(id) { return plats[id] || (plats[id] = { id: id, name: NAMES[id], metrics: [], items: [], read_at: null }); }
  var unknown = [], skipped = [];
  (raw.metrics || []).forEach(function (m) {
    if (!NAMES[m.platform]) { unknown.push(m.platform); return; }
    var p = P(m.platform), key = m.platform + '.' + m.metric;
    if (m.metric === 'posts_top3') {
      (Array.isArray(m.value) ? m.value : []).forEach(function (x) {
        p.items.push({ title: x.title, url: x.url || null, date: x.publishedAt, kind: 'منشور', metrics: [{ label: 'تفاعلات', value: num((x.reactions || 0) + (x.shares || 0)) }, { label: 'إعجابات', value: num(x.reactions) }, { label: 'مشاركات', value: num(x.shares) }] });
      });
      return;
    }
    if (m.metric === 'per_post_metrics') {
      (Array.isArray(m.value) ? m.value : []).forEach(function (x) {
        p.items.push({ title: (x.type === 'carousel' ? 'منشور متعدد الصور' : 'منشور صورة'), url: x.url || null, date: x.publishedAt, kind: 'منشور', metrics: [{ label: 'وصول', value: num(x.reach) }, { label: 'إعجابات', value: num(x.likes) }, { label: 'تعليقات', value: num(x.comments) }, { label: 'حفظ', value: num(x.saves) }] });
      });
      return;
    }
    if (m.metric === 'views_daily' && m.value && typeof m.value === 'object' && !Array.isArray(m.value)) {
      p.series = Object.keys(m.value).sort().map(function (k) { return { date: k, value: num(m.value[k]) }; }).filter(function (x) { return x.value !== null; });
      p.series_label = 'مشاهدات يوم بيوم';
      return;
    }
    if (m.metric === 'views_per_post' && m.value && typeof m.value === 'object' && !Array.isArray(m.value)) {
      Object.keys(m.value).forEach(function (k) { p.items.push({ title: POSTS_AR[k] || k, url: null, date: null, kind: 'مقال', metrics: [{ label: 'مشاهدات', value: num(m.value[k]) }] }); });
      p._postSum = Object.keys(m.value).reduce(function (a, k) { return a + (num(m.value[k]) || 0); }, 0);
      return;
    }
    if (m.metric === 'pin_stats') {
      (Array.isArray(m.value) ? m.value : []).forEach(function (x) {
        p.items.push({ title: x.title, url: x.url || null, date: x.publishedAt || null, kind: 'دبوس', metrics: [{ label: 'مشاهدات', value: num(x.impressions) }, { label: 'حفظ', value: num(x.saves) }, { label: 'نقرات', value: num(x.clicks) }] });
      });
      return;
    }
    if (m.metric === 'views_mismatch_flag') { if (m.value === true) { p._mismatch = true; } return; }
    if (typeof m.value === 'string' && /^\d+(\.\d+)?K$/i.test(m.value)) { m = Object.assign({}, m, { value: Math.round(parseFloat(m.value) * 1000) }); }
    if (m.value !== null && typeof m.value === 'object') { skipped.push(key); return; }
    var state = m.status === 'ok' && num(m.value) !== null ? 'ok' : (m.status === 'not_available' ? 'unavailable' : 'waiting');
    var out = { key: m.metric, label: LABEL[key] || m.metric, value: state === 'ok' ? m.value : null, state: state, source: m.platform === 'trendradar_youtube' ? (/^studio_28d/.test(m.metric) ? 'owner' : 'public') : sourceKind(m.source) };
    if (state === 'ok') { out.read_at = m.readAt; if (!p.read_at || Date.parse(m.readAt) > Date.parse(p.read_at)) { p.read_at = m.readAt; } }
    if (NOTE[key]) { out.note = NOTE[key]; }
    p.metrics.push(out);
  });
  (raw.youtubeVideos || []).forEach(function (v) {
    var mm = [{ label: 'مشاهدات', value: num(v.views) }];
    if (num(v.likes) !== null) { mm.push({ label: 'إعجابات', value: num(v.likes) }); }
    if (num(v.comments) !== null) { mm.push({ label: 'تعليقات', value: num(v.comments) }); }
    if (num(v.views_48h) !== null) { mm.push({ label: 'آخر ٤٨ ساعة', value: num(v.views_48h) }); }
    P('youtube').items.push({ title: v.titleAr || v.title, url: v.url || null, date: v.publishedAt, kind: 'فيديو', metrics: mm });
  });
  (raw.trendRadarVideos || []).forEach(function (v) {
    P('trendradar_youtube').items.push({ title: v.title, url: v.url || null, date: v.publishedAt, kind: 'فيديو', metrics: [{ label: 'مشاهدات', value: num(v.views) }] });
  });
  Object.keys(NAMES).forEach(function (id) { P(id); });
  var list = Object.keys(plats).map(function (k) { return plats[k]; }).sort(function (a, b) { return ORDER[a.id] - ORDER[b.id]; });
  list.forEach(function (p) {
    p.items.sort(function (a, b) { return (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0); });
    if (!p.items.length) { delete p.items; }
    if (p._postSum !== undefined) {
      var tot = metricVal(p, 'views_all_time');
      if (tot !== null && tot !== p._postSum) { p.notes = ['مجموع مشاهدات المقالات ' + p._postSum + ' أقل من إجمالي المدونة ' + tot + '. الإجمالي هو الرقم الأصلي، وفرق المشاهدات مش مفسّر (ممكن صفحات تانية غير المقالات).']; }
      delete p._postSum;
    }
    if (p._mismatch) { p.notes = (p.notes || []).concat(['لوحة ستوديو (٢٨ يوم) ومجموع مشاهدات الفيديوهات مش متطابقين. الاتنين معروضين زي ما هما، والسبب لسه مش معروف.']); delete p._mismatch; }
    var ok = p.metrics.filter(function (m) { return m.state === 'ok'; }).length;
    p.state = ok === 0 ? (p.metrics.length && p.metrics.every(function (m) { return m.state === 'unavailable'; }) ? 'unavailable' : 'waiting') : (ok === p.metrics.length ? 'ok' : 'partial');
    if (!p.read_at) { delete p.read_at; }
  });
  var out = { version: 1, updated_at: raw.updatedAt, platforms: list };
  var errs = V.validate(out);
  if (errs.length) { throw new Error('data does not match the contract: ' + errs.join(' | ')); }
  return { data: out, ignored_platforms: unknown, skipped_metrics: skipped };
}
module.exports = { adapt: adapt };
if (require.main === module) {
  var raw = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8'));
  var r = adapt(raw);
  if (r.ignored_platforms.length) { process.stderr.write('ignored unknown platforms: ' + r.ignored_platforms.join(',') + '\n'); }
  if (r.skipped_metrics.length) { process.stderr.write('skipped metrics with unreadable shape: ' + r.skipped_metrics.join(',') + '\n'); }
  process.stdout.write(JSON.stringify(r.data, null, 1) + '\n');
}
