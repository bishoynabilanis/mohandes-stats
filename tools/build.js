/* Builds data.json from owner.json (numbers entered by the owner) and public.json (read hourly from public pages by the Action).
   Rules: a fresh owner value (read within 48 h) wins over a public one for views and other analytics; for plain counts (subscribers, followers, posts, videos) the newer read wins. A public value fills a gap, or replaces an owner value older than 48 h
   only when the public one is newer. Nothing is ever turned into 0. A file that breaks the contract, or a number that jumps too far, is refused
   and the last good data.json stays. Run: node tools/build.js   (exit 1 = refused, nothing written) */
'use strict';
var fs = require('fs'), path = require('path'), V = require('../validate.js');
var FRESH_MS = 48 * 3600 * 1000;
var ORDER = ['youtube', 'facebook', 'instagram', 'tiktok', 'pinterest', 'blogger', 'site', 'trendradar_youtube'];
var PUBLIC_ALLOWED = {
  youtube: ['subscribers', 'views_last_13_videos'], trendradar_youtube: ['subscribers', 'views_last_15_videos'],
  tiktok: ['followers', 'videos', 'likes_total'], blogger: ['posts'], pinterest: ['followers'], facebook: ['followers']
};
function t(s) { return Date.parse(s) || 0; }
function checkPublic(pub, opts) {
  var e = [];
  (pub.platforms || []).forEach(function (p) {
    (p.metrics || []).forEach(function (m) {
      var allowed = PUBLIC_ALLOWED[p.id];
      if (!(opts && opts.skipAllowlist) && (!allowed || allowed.indexOf(m.key) < 0)) { e.push('public.json may not carry ' + p.id + '.' + m.key); }
      if (!(opts && opts.skipSourceCheck) && m.source !== 'public') { e.push('public.json metric ' + p.id + '.' + m.key + ' is not marked public'); }
    });
  });
  return e;
}
/* Counts (subscribers, followers, posts, videos) are read straight from the platform page, so a newer public read wins.
   Anything about views is analytics: a fresh owner value wins, because public pages lag. */
function isCount(key) { return !/^views/.test(key) && !/views|watch|reach|engagement|impressions|clicks|likes|saves|comments/.test(key); }
function pick(om, pm, now, opts) {
  if (!om) { return pm; } if (!pm) { return om; }
  var fresh = om.state === 'ok' && now - t(om.read_at) <= FRESH_MS;
  if (fresh && isCount(om.key) && pm.state === 'ok' && t(pm.read_at) > t(om.read_at)) { fresh = false; }
  if (opts && opts.ownerAlways) { fresh = true; }
  if (opts && opts.publicAlways) { fresh = false; }
  if (fresh) { return om; }
  if (pm.state === 'ok' && !(om.state === 'ok' && t(om.read_at) >= t(pm.read_at))) { return pm; }
  return om;
}
function mergePlatform(o, p, now, opts) {
  if (!p || !(p.metrics || []).length && !(p.items || []).length) { return o; }
  var keys = [], map = {};
  (o.metrics || []).forEach(function (m) { keys.push(m.key); map[m.key] = { o: m }; });
  (p.metrics || []).forEach(function (m) { if (!map[m.key]) { keys.push(m.key); map[m.key] = {}; } map[m.key].p = m; });
  var out = JSON.parse(JSON.stringify(o)); out.metrics = keys.map(function (k) { return JSON.parse(JSON.stringify(pick(map[k].o, map[k].p, now, opts))); });
  var ownerFresh = (o.metrics || []).some(function (m) { return m.state === 'ok' && now - t(m.read_at) <= FRESH_MS; });
  if (!ownerFresh && p.items && p.items.length) { out.items = p.items; }
  if (!out.items && p.items && p.items.length) { out.items = p.items; }
  var oks = out.metrics.filter(function (m) { return m.state === 'ok'; });
  out.state = oks.length === 0 ? (out.metrics.length && out.metrics.every(function (m) { return m.state === 'unavailable'; }) ? 'unavailable' : 'waiting') : (oks.length === out.metrics.length ? 'ok' : 'partial');
  var ra = oks.reduce(function (a, m) { return t(m.read_at) > t(a) ? m.read_at : a; }, '1970-01-01T00:00:00Z');
  if (oks.length) { out.read_at = ra; } else { delete out.read_at; }
  return out;
}
function merge(owner, pub, now, opts) {
  var byPub = {}; (pub.platforms || []).forEach(function (p) { byPub[p.id] = p; });
  var plats = owner.platforms.map(function (o) { return mergePlatform(o, byPub[o.id], now, opts); });
  var upd = plats.reduce(function (a, p) { return p.read_at && t(p.read_at) > t(a) ? p.read_at : a; }, owner.updated_at);
  return { version: 1, updated_at: upd, platforms: plats };
}
/* مجموع نافذة متحركة (مشاهدات آخر N فيديو): نزوله الكبير طبيعي لما دفعة فيديوهات جديدة تطرد فيديوهات قديمة عالية المشاهدات من النافذة. الصعود ×3 يفضل محجوز للمراجعة. */
var WINDOW_SUM = /^views_last_\d+_videos$/;
function jumps(prev, next, opts) {
  var e = [];
  if (opts && opts.skipJump) { return e; }
  var pm = {}; (prev.platforms || []).forEach(function (p) { (p.metrics || []).forEach(function (m) { if (m.state === 'ok') { pm[p.id + '.' + m.key] = m.value; } }); });
  next.platforms.forEach(function (p) { p.metrics.forEach(function (m) {
    var old = pm[p.id + '.' + m.key];
    var drop = m.value < old / 3, spike = m.value > old * 3;
    if (WINDOW_SUM.test(m.key) && drop && !(opts && opts.windowSumDropGuard)) { drop = false; }
    if (m.state === 'ok' && typeof old === 'number' && old >= 50 && (spike || drop)) { e.push('jump held for review: ' + p.id + '.' + m.key + ' ' + old + ' -> ' + m.value); }
  }); });
  if (t(next.updated_at) < t(prev.updated_at)) { e.push('updated_at went backwards'); }
  return e;
}
/* A public 0 over an earlier real count is treated as "not read": the old value stays. A real 0 from owner.json is untouched. */
function dropPublicZeros(pub, prev, opts) {
  if (opts && opts.skipZeroGuard) { return pub; }
  var pm = {}; (prev.platforms || []).forEach(function (p) { (p.metrics || []).forEach(function (m) { if (m.state === 'ok' && typeof m.value === 'number') { pm[p.id + '.' + m.key] = m; } }); });
  var out = JSON.parse(JSON.stringify(pub));
  (out.platforms || []).forEach(function (p) { p.metrics = (p.metrics || []).map(function (m) { var o = pm[p.id + '.' + m.key]; return (m.state === 'ok' && m.value === 0 && o && o.value > 0) ? JSON.parse(JSON.stringify(o)) : m; }); });
  return out;
}
function build(owner, pub, prev, now, opts) {
  var errs = [];
  V.validate(owner).forEach(function (x) { errs.push('owner.json: ' + x); });
  V.validate(pub).forEach(function (x) { errs.push('public.json: ' + x); });
  errs = errs.concat(checkPublic(pub, opts));
  if (errs.length) { return { errors: errs }; }
  pub = dropPublicZeros(pub, prev, opts);
  var next = merge(owner, pub, now, opts);
  if (opts && opts.history) { next.platforms.forEach(function (p) { var sk = stuckFor(p, opts.history, now, opts); if (sk) { p.stuck = sk; } });
    var bw = weeklyBest(next.platforms, opts.history, opts);
    if (bw && !(opts && opts.weekOff)) { next.platforms.forEach(function (p) { if (p.id === bw.id) { p.best_week = { key: bw.key, delta: bw.delta, days: bw.days }; } }); } }
  var v = V.validate(next);
  if (v.length) { return { errors: v.map(function (x) { return 'merged: ' + x; }) }; }
  var j = jumps(prev, next, opts); if (j.length) { return { errors: j }; }
  return { data: next };
}
/* الرقم الواقف: a public follower count that has not moved for STUCK_DAYS straight recorded days gets p.stuck.
   Only public-sourced displayed counts qualify (history holds public reads); a day with no record is skipped,
   a day with a different value breaks the streak. No history, no flag - the nudge never invents movement. */
var FOLLOW_KEY = { youtube: 'subscribers', facebook: 'followers', instagram: 'followers', tiktok: 'followers', pinterest: 'followers' };
var STUCK_DAYS = 7;
function stuckFor(p, hist, now, opts) {
  var min = (opts && opts.stuckMinDays) || STUCK_DAYS;
  if (!hist || !Array.isArray(hist.days)) { return null; }
  var k = FOLLOW_KEY[p.id]; if (!k) { return null; }
  var m = null; (p.metrics || []).forEach(function (x) { if (x.key === k) { m = x; } });
  if (!m || m.state !== 'ok' || m.source !== 'public') { return null; }
  var streak = 0, oldest = null;
  for (var i = hist.days.length - 1; i >= 0; i--) {
    var v = (hist.days[i].counts || {})[p.id + '.' + k];
    if (v === undefined) { continue; }
    if (v === m.value) { streak++; oldest = hist.days[i].date; } else { break; }
  }
  if (streak < min || !oldest) { return null; }
  var days = Math.round((now - Date.parse(oldest + 'T12:00:00Z')) / 86400e3);
  return { key: k, days: days };
}
/* أحسن قناة: the recorded follower count with the biggest gain gets p.best_week.
   Newest recorded day vs the record nearest 7 days back (the oldest record when history is
   shorter - the line always says the real span). Needs two records at least 2 days apart and
   a gain above zero; a tie or no growth shows nothing. Deltas come from recorded reads only. */
var WEEK_SPAN = 7;
function weeklyBest(platforms, hist, opts) {
  if (!hist || !Array.isArray(hist.days) || hist.days.length < 2) { return null; }
  var best = null;
  (platforms || []).forEach(function (p) {
    var k = FOLLOW_KEY[p.id]; if (!k) { return; }
    var m = (p.metrics || []).filter(function (x) { return x.key === k; })[0];
    if (!m || m.source !== 'public') { return; }
    var full = p.id + '.' + k, recs = [];
    hist.days.forEach(function (d) { var v = (d.counts || {})[full]; if (v !== undefined) { recs.push({ date: d.date, v: v }); } });
    if (recs.length < 2) { return; }
    var latest = recs[recs.length - 1], cutoff = Date.parse(latest.date + 'T00:00:00Z') - ((opts && opts.weekSpan) || WEEK_SPAN) * 86400e3, base = recs[0];
    for (var i = recs.length - 2; i >= 0; i--) { if (Date.parse(recs[i].date + 'T00:00:00Z') <= cutoff) { base = recs[i]; break; } }
    var span = Math.round((Date.parse(latest.date + 'T00:00:00Z') - Date.parse(base.date + 'T00:00:00Z')) / 86400e3);
    var delta = latest.v - base.v;
    if (span < 2 || delta <= 0) { return; }
    if (!best || delta > best.delta) { best = { id: p.id, key: k, delta: delta, days: span }; }
  });
  return best;
}
module.exports = { build: build, merge: merge, PUBLIC_ALLOWED: PUBLIC_ALLOWED, FRESH_MS: FRESH_MS, stuckFor: stuckFor, STUCK_DAYS: STUCK_DAYS, weeklyBest: weeklyBest, WEEK_SPAN: WEEK_SPAN };
if (require.main === module) {
  var root = path.join(__dirname, '..'), rd = function (f) { return JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')); };
  var hist = null; try { hist = rd('history.json'); } catch (e) { /* no history yet: no stuck flags */ }
  var r = build(rd('owner.json'), rd('public.json'), rd('data.json'), Date.now(), { history: hist });
  if (r.errors) { console.error('REFUSED, data.json not changed:\n - ' + r.errors.join('\n - ')); process.exit(1); }
  var out = JSON.stringify(r.data, null, 1) + '\n';
  if (out !== fs.readFileSync(path.join(root, 'data.json'), 'utf8')) { fs.writeFileSync(path.join(root, 'data.json'), out); console.log('data.json updated'); } else { console.log('no change'); }
}
