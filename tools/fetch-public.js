/* Reads the public numbers (no login, no keys) and writes public.json in the app's data format.
   A source that fails is skipped and its last good values stay in public.json (older read time, never 0).
   Run: node tools/fetch-public.js   (needs Node 18+) */
'use strict';
var fs = require('fs'), path = require('path'), A = require('./adapt.js');
var UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
var UA_M = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
var SRC = {
  yt: { handle: 'BishoyNabil-Eng', channelId: 'UCTI-S-cSVeXYXo2gPYEs6xQ' },
  tr: { handle: 'TrendRadarAI' }, tiktok: 'bishoy.nabil80', pinterest: 'bishoyn023', blogger: 'almohandes-eg.blogspot.com',
  fb: { share: 'https://www.facebook.com/share/1G97dGe5D9/' }
};
function get(url, cookie, ua) {
  var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 20000);
  var h = { 'user-agent': ua || UA, 'accept-language': 'en-US,en;q=0.9' }; if (cookie) { h.cookie = cookie; }
  return fetch(url, { headers: h, signal: ctl.signal, redirect: 'follow' }).then(function (r) { clearTimeout(tm); if (!r.ok) { throw new Error('HTTP ' + r.status + ' ' + url); } return r.text(); });
}
function int(s) { var n = parseInt(String(s).replace(/,/g, ''), 10); return isFinite(n) && n >= 0 ? n : null; }
function subsFromPage(html) { var m = html.match(/"subscriberCountText":\{[^}]*?"simpleText":"([\d.,]+)(K|M)?\s*subscribers?"/i) || html.match(/([\d.,]+)(K|M)?\s+subscribers/i); if (!m) { return null; } var n = parseFloat(m[1].replace(/,/g, '')); if (m[2] === 'K') { n *= 1000; } if (m[2] === 'M') { n *= 1e6; } return m[2] ? null : int(Math.round(n)); }
/* The public Facebook page shows "33 followers" in its description meta. A rounded "1.2K" is never guessed: null keeps the last good value. */
function fbFromPage(html) { var m = html.match(/([\d.,]+)(K|M)?\s+followers?/i) || html.match(/([\d.,]+)(K|M)?\s*متابع/); if (!m) { return null; } return m[2] ? null : int(m[1]); }
function channelIdFromPage(html) { var m = html.match(/channel_id=(UC[A-Za-z0-9_-]{22})/) || html.match(/"channelId":"(UC[A-Za-z0-9_-]{22})"/); return m ? m[1] : null; }
function parseRss(xml) {
  var out = []; (xml.match(/<entry>[\s\S]*?<\/entry>/g) || []).forEach(function (e) {
    var title = (e.match(/<title>([\s\S]*?)<\/title>/) || [])[1], link = (e.match(/<link rel="alternate" href="([^"]+)"/) || [])[1], pub = (e.match(/<published>([^<]+)<\/published>/) || [])[1];
    var views = (e.match(/<media:statistics views="(\d+)"/) || [])[1], likes = (e.match(/<media:starRating count="(\d+)"/) || [])[1];
    if (title && pub && views !== undefined && /^https:\/\//.test(link || '')) { out.push({ title: title.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>'), url: link, publishedAt: pub, views: int(views), likes: likes === undefined ? null : int(likes) }); }
  });
  return out;
}
async function youtube(handle, id, ids, now) {
  var page = await get('https://www.youtube.com/@' + handle, 'CONSENT=YES+1; SOCS=CAI');
  var cid = id || channelIdFromPage(page), subs = subsFromPage(page), vids = [];
  if (cid) { vids = parseRss(await get('https://www.youtube.com/feeds/videos.xml?channel_id=' + cid)); }
  return { subs: subs, vids: vids.slice(0, 15), now: now };
}
async function tiktok(user) {
  var html = await get('https://www.tiktok.com/@' + user), m = html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/);
  var j = JSON.parse(m[1]), s = j.__DEFAULT_SCOPE__['webapp.user-detail'].userInfo.stats;
  return { followers: int(s.followerCount), videos: int(s.videoCount), likes: int(s.heartCount) };
}
async function blogger(host) { var j = JSON.parse(await get('https://' + host + '/feeds/posts/default?alt=json&max-results=0')); return int(j.feed['openSearch$totalResults']['$t']); }
async function facebook(url) { var html = await get(url, null, UA_M); var n = fbFromPage(html); if (n === null) { throw new Error('facebook followers not readable'); } return n; }
async function pinterest(user) {
  var html = await get('https://www.pinterest.com/' + user + '/'), i = html.indexOf('"username":"' + user + '"'); if (i < 0) { throw new Error('profile not found'); }
  var m = html.slice(i, i + 4000).match(/"follower_count":(\d+)/) || html.slice(Math.max(0, i - 4000), i).match(/"follower_count":(\d+)/g);
  if (!m) { throw new Error('followers not found'); } var v = Array.isArray(m) ? m[m.length - 1].match(/(\d+)/)[1] : m[1]; return int(v);
}
function mk(platform, metric, value, at) { return value === null || value === undefined ? null : { platform: platform, metric: metric, value: value, status: 'ok', readAt: at, source: 'public page' }; }
async function main() {
  var file = path.join(__dirname, '..', 'public.json'), old = JSON.parse(fs.readFileSync(file, 'utf8')), at = new Date().toISOString(), raw = { updatedAt: at, metrics: [], youtubeVideos: [], trendRadarVideos: [] }, done = [], failed = [];
  async function run(name, f) { try { await f(); done.push(name); } catch (e) { failed.push(name + ': ' + e.message); } }
  await run('youtube', async function () {
    var r = await youtube(SRC.yt.handle, SRC.yt.channelId, null, at); if (r.subs === null && !r.vids.length) { throw new Error('nothing readable'); }
    raw.metrics.push(mk('youtube', 'subscribers', r.subs, at), mk('youtube', 'views_last_13_videos', r.vids.length ? r.vids.slice(0, 13).reduce(function (a, v) { return a + (v.views || 0); }, 0) : null, at));
    r.vids.forEach(function (v) { raw.youtubeVideos.push(v); });
  });
  await run('trendradar_youtube', async function () {
    var r = await youtube(SRC.tr.handle, null, null, at); if (r.subs === null && !r.vids.length) { throw new Error('nothing readable'); }
    raw.metrics.push(mk('trendradar_youtube', 'subscribers', r.subs, at), mk('trendradar_youtube', 'views_last_15_videos', r.vids.length ? r.vids.reduce(function (a, v) { return a + (v.views || 0); }, 0) : null, at));
    r.vids.forEach(function (v) { raw.trendRadarVideos.push(v); });
  });
  await run('tiktok', async function () { var r = await tiktok(SRC.tiktok); raw.metrics.push(mk('tiktok', 'followers', r.followers, at), mk('tiktok', 'videos', r.videos, at), mk('tiktok', 'likes_total', r.likes, at)); });
  await run('blogger', async function () { raw.metrics.push(mk('blogger', 'posts', await blogger(SRC.blogger), at)); });
  await run('facebook', async function () { raw.metrics.push(mk('facebook', 'followers', await facebook(SRC.fb.share), at)); });
  await run('pinterest', async function () { raw.metrics.push(mk('pinterest', 'followers', await pinterest(SRC.pinterest), at)); });
  raw.metrics = raw.metrics.filter(Boolean);
  var fresh = A.adapt(raw).data, byOld = {}; old.platforms.forEach(function (p) { byOld[p.id] = p; });
  var plats = fresh.platforms.map(function (p) {
    var ok = p.metrics.some(function (m) { return m.state === 'ok'; });
    return ok ? p : (byOld[p.id] || p);
  });
  var out = { version: 1, updated_at: plats.reduce(function (a, p) { return p.read_at && Date.parse(p.read_at) > Date.parse(a) ? p.read_at : a; }, old.updated_at), platforms: plats };
  fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
  console.log('read ok: ' + (done.join(', ') || 'none') + (failed.length ? '\nfailed (kept old values): ' + failed.join(' | ') : ''));
  if (!done.length) { process.exit(1); }
}
module.exports = { parseRss: parseRss, subsFromPage: subsFromPage, channelIdFromPage: channelIdFromPage, fbFromPage: fbFromPage };
if (require.main === module) { main().catch(function (e) { console.error(e.message); process.exit(1); }); }
