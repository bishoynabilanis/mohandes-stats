/* Auto-refresh test: owner/public merge, guards, workflow path guard. Run: node tests/refresh-test.js
   REFRESH_BAD=1..12 must FAIL (1 public beats fresh owner, 2 allowlist off, 3 jump check off, 4 stale owner never replaced, 5 public source check off, 6 workflow commits everything, 7 rounded numbers guessed, 8 public zero over a real count allowed, 9 feed video count allowlisted, 10 rounded facebook followers guessed, 11 windowed-sum drop guard back on, 14 the push is not retried after main moves, 15 the test step runs a fixed short list instead of every test, 16 the workflow drops back to Node 20). */
'use strict';
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..'), bad = process.env.REFRESH_BAD, fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var B = require('../tools/build.js'), V = require('../validate.js');
var opts = {};
if (bad === '1') { opts.publicAlways = true; } if (bad === '2') { opts.skipAllowlist = true; } if (bad === '3') { opts.skipJump = true; }
if (bad === '8') { opts.skipZeroGuard = true; }
if (bad === '4') { opts.ownerAlways = true; } if (bad === '5') { opts.skipSourceCheck = true; }
if (bad === '9') { B.PUBLIC_ALLOWED.youtube.push('videos_in_feed'); }
if (bad === '11') { opts.windowSumDropGuard = true; }
if (bad === '12') { opts.stuckMinDays = 1; } if (bad === '13') { opts.weekOff = true; }
if (bad === '10') { B.PUBLIC_ALLOWED.facebook = ['reach_7d']; }
var NOW = Date.parse('2026-11-30T12:00:00Z');
function iso(h) { return new Date(NOW - h * 3600e3).toISOString(); }
var IDS = ['youtube', 'facebook', 'instagram', 'tiktok', 'pinterest', 'blogger', 'site', 'trendradar_youtube'];
function file(over) { return { version: 1, updated_at: iso(1), platforms: IDS.map(function (id) { var p = { id: id, name: id, state: 'waiting', metrics: [] }; (over[id] || []).forEach(function (m) { p.metrics.push({ key: m[0], label: m[0], value: m[1], state: 'ok', source: m[3] || 'owner', read_at: iso(m[2]) }); }); if (p.metrics.length) { p.state = 'ok'; p.read_at = p.metrics[0].read_at; } return p; }) }; }
function val(r, id, key) { var p = r.data.platforms.filter(function (x) { return x.id === id; })[0]; var m = p.metrics.filter(function (x) { return x.key === key; })[0]; return m ? m.value : undefined; }
var prev = file({ youtube: [['subscribers', 36, 5]] });
var r = B.build(file({ youtube: [['views_last_13_videos', 5480, 2]] }), file({ youtube: [['views_last_13_videos', 3295, 0.5, 'public']] }), prev, NOW, opts);
chk(r.data && val(r, 'youtube', 'views_last_13_videos') === 5480, 'a fresh owner views value wins over a newer public one (public pages lag)');
r = B.build(file({ blogger: [['posts', 11, 9]] }), file({ blogger: [['posts', 17, 0.5, 'public']] }), prev, NOW, opts);
chk(r.data && val(r, 'blogger', 'posts') === 17, 'a newer public count (posts) wins over an older owner count');
r = B.build(file({ blogger: [['posts', 17, 0.2]] }), file({ blogger: [['posts', 11, 3, 'public']] }), prev, NOW, opts);
chk(r.data && val(r, 'blogger', 'posts') === 17, 'an older public count never replaces a newer owner count');
r = B.build(file({ youtube: [['subscribers', 40, 60]] }), file({ youtube: [['subscribers', 38, 0.5, 'public']] }), prev, NOW, opts);
chk(r.data && val(r, 'youtube', 'subscribers') === 38, 'an owner value older than 48 h is replaced by a newer public value');
r = B.build(file({ youtube: [['subscribers', 40, 60]] }), file({ youtube: [['subscribers', 38, 70, 'public']] }), prev, NOW, opts);
chk(r.data && val(r, 'youtube', 'subscribers') === 40, 'an older public value never replaces a newer owner value, even a stale one');
r = B.build(file({ youtube: [['subscribers', 40, 2]] }), file({ tiktok: [['followers', 2, 0.5, 'public']] }), prev, NOW, opts);
chk(r.data && val(r, 'tiktok', 'followers') === 2 && val(r, 'youtube', 'subscribers') === 40, 'a public value fills a platform the owner file does not cover');
r = B.build(file({}), file({ youtube: [['subscribers', 38, 0.5, 'public']], pinterest: [['views_clicks', 3, 0.5, 'public']] }), prev, NOW, opts);
chk(r.errors && r.errors.join().indexOf('may not carry pinterest.views_clicks') >= 0, 'public.json is refused when it carries a metric outside the public list');
r = B.build(file({}), file({ youtube: [['subscribers', 38, 0.5, 'owner']] }), prev, NOW, opts);
chk(r.errors && r.errors.join().indexOf('not marked public') >= 0, 'public.json is refused when a value is not marked public');
r = B.build(file({}), file({ youtube: [['subscribers', 400, 0.5, 'public']] }), prev, NOW, opts);
chk(r.data || r.errors, 'small base numbers do not trigger the jump check');
var big = file({ youtube: [['subscribers', 1000, 5]] });
r = B.build(file({}), file({ youtube: [['subscribers', 9000, 0.5, 'public']] }), big, NOW, opts);
chk(r.errors && r.errors.join().indexOf('jump held') >= 0, 'a 9x jump is held, data.json stays');
r = B.build(file({}), file({ youtube: [['subscribers', 0, 0.5, 'public']] }), prev, NOW, opts);
chk(r.data && val(r, 'youtube', 'subscribers') === 36, 'a public 0 over an old real count (36) keeps 36');
r = B.build(file({ youtube: [['subscribers', 0, 0.5]] }), file({}), prev, NOW, opts);
chk(r.data && val(r, 'youtube', 'subscribers') === 0, 'a real 0 from owner.json is still accepted');
r = B.build(file({}), file({ tiktok: [['followers', 0, 0.5, 'public']] }), prev, NOW, opts);
chk(r.data && val(r, 'tiktok', 'followers') === 0, 'a public 0 with no earlier real count is accepted as it is');
r = B.build(file({}), file({ youtube: [['videos_in_feed', 15, 0.5, 'public']] }), prev, NOW, opts);
chk(r.errors && r.errors.join().indexOf('may not carry youtube.videos_in_feed') >= 0, 'the feed video count (15) is not allowed in public.json, the youtube card shows the owner count');
r = B.build(file({ facebook: [['followers', 32, 30]] }), file({ facebook: [['followers', 33, 0.5, 'public']] }), prev, NOW, opts);
chk(r.data && val(r, 'facebook', 'followers') === 33, 'a newer public facebook followers count wins over a stale owner count');
r = B.build(file({}), file({ facebook: [['reach_7d', 68, 0.5, 'public']] }), prev, NOW, opts);
chk(r.errors && r.errors.join().indexOf('may not carry facebook.reach_7d') >= 0, 'facebook reach stays owner-only, never a public value');
var broken = file({}); broken.platforms[0].metrics.push({ key: 'x', label: 'x', value: 0, state: 'waiting' });
r = B.build(file({}), broken, prev, NOW, opts); chk(r.errors && r.errors.length > 0, 'a file with a waiting value of 0 is refused (never 0)');
r = B.build(file({}), file({}), file({ youtube: [['subscribers', 1, -5]] }), NOW, opts); chk(r.data, 'empty public.json does not wipe anything');
var old = file({}); old.updated_at = iso(0); var nw = file({}); nw.updated_at = iso(3);
r = B.build(nw, file({}), old, NOW, opts); chk(r.errors && r.errors.join().indexOf('backwards') >= 0, 'a file older than the last good data.json is refused');
r = B.build(file({ youtube: [['subscribers', 40, 2]] }), file({ youtube: [['subscribers', 38, 0.5, 'public']] }), prev, NOW, opts);
chk(r.data && V.validate(r.data).length === 0, 'the merged result passes the contract');
chk(r.data && JSON.stringify(r.data).indexOf('"value":0') < 0, 'no zero is invented in the merged result');
['owner.json', 'public.json', 'data.json'].forEach(function (f) { chk(V.validate(JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'))).length === 0, f + ' passes the contract'); });
var wprev = file({ youtube: [['views_last_13_videos', 5480, 5]] });
r = B.build(file({}), file({ youtube: [['views_last_13_videos', 1646, 0.5, 'public']] }), wprev, NOW, opts);
chk(r.data && val(r, 'youtube', 'views_last_13_videos') === 1646, 'a windowed views sum dropping after a publish burst is accepted (old videos leave the window)');
r = B.build(file({}), file({ youtube: [['views_last_13_videos', 20000, 0.5, 'public']] }), wprev, NOW, opts);
chk(r.errors && r.errors.join().indexOf('jump held') >= 0, 'a windowed views sum jumping x3+ is still held');
r = B.build(file({}), file({ youtube: [['subscribers', 1646, 0.5, 'public']] }), file({ youtube: [['subscribers', 5480, 5]] }), NOW, opts);
chk(r.errors && r.errors.join().indexOf('jump held') >= 0, 'a plain count dropping below a third is still held');
var real = B.build(JSON.parse(fs.readFileSync(path.join(root, 'owner.json'), 'utf8')), JSON.parse(fs.readFileSync(path.join(root, 'public.json'), 'utf8')), JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8')), Date.now(), opts);
chk(real.data, 'the shipped owner.json + public.json build cleanly' + (real.errors ? ': ' + real.errors.join('; ') : ''));
var fsrc = fs.readFileSync(path.join(root, 'tools/fetch-public.js'), 'utf8');
if (bad === '7') { fsrc = fsrc.replace('return m[2] ? null : int(Math.round(n));', 'return int(Math.round(n));'); }
if (bad === '10') { fsrc = fsrc.replace('return m[2] ? null : int(m[1]);', 'return int(m[1]);'); }
var fm = { exports: {} }; new Function('module', 'require', 'process', '__dirname', fsrc)(fm, function (q) { return q === './adapt.js' ? {} : require(q); }, { argv: [] }, path.join(root, 'tools'));
var FP = fm.exports;
chk(FP.subsFromPage('<b>36 subscribers</b>') === 36, 'reader: reads "36 subscribers"');
chk(FP.subsFromPage('<b>1.2K subscribers</b>') === null, 'reader: a rounded "1.2K" is not guessed, it stays waiting');
chk(FP.subsFromPage('<html>nothing here</html>') === null, 'reader: no number on the page gives null, never 0');
chk(FP.fbFromPage('<meta name="description" content="Bishoy Nabil. 33 followers \u00b7 54 talking about this.">') === 33, 'reader: reads "33 followers" from the facebook page description');
chk(FP.fbFromPage('<b>1.2K followers</b>') === null, 'reader: a rounded "1.2K followers" is not guessed, it stays waiting');
chk(FP.fbFromPage('<html>nothing here</html>') === null, 'reader: no facebook number on the page gives null, never 0');
var rss = '<feed><entry><title>A &amp; B</title><link rel="alternate" href="https://www.youtube.com/shorts/x"/><published>2026-11-29T10:00:00+00:00</published><media:group><media:community><media:starRating count="3"/><media:statistics views="72"/></media:community></media:group></entry><entry><title>no stats</title><link rel="alternate" href="https://www.youtube.com/shorts/y"/><published>2026-11-29T09:00:00+00:00</published></entry></feed>';
var vv = FP.parseRss(rss); chk(vv.length === 1 && vv[0].views === 72 && vv[0].likes === 3 && vv[0].title === 'A & B', 'reader: RSS entry with views is read, an entry without views is skipped');
var yml = fs.readFileSync(path.join(root, '.github/workflows/refresh.yml'), 'utf8');
if (bad === '6') { yml = yml.replace('git add public.json data.json history.json', 'git add -A'); }
if (bad === '14') { yml = yml.replace('for attempt in 1 2 3; do', 'for attempt in 1 1; do'); }
if (bad === '15') { yml = yml.replace('for t in tests/*-test.js; do', 'for t in tests/contract-test.js tests/refresh-test.js; do'); }
if (bad === '16') { yml = yml.replace('node-version: 22', 'node-version: 20'); }
chk(/git add public\.json data\.json history\.json\n/.test(yml) && !/git add (-A|\.|--all)/.test(yml), 'workflow adds only public.json, data.json and history.json');
chk(!/secrets\./.test(yml) && /permissions:\s*\n\s*contents: write/.test(yml), 'workflow uses no stored secret, only the built-in contents permission');
chk(/node-version: 22/.test(yml), 'the workflow runs Node 22: beforeafter-test needs the global WebSocket, and Node 20 fails the step (run 52475704319)');
chk(/for t in tests\/\*-test\.js; do/.test(yml), 'the test step runs every test file, not a hand-picked few');
chk(/cards-browser-test\.js\|gap-browser-test\.js\|copy-platform-browser-test\.js/.test(yml), 'the three tests that need a real Chrome are named and skipped');
chk(/node "\$t"/.test(yml), 'each test file is actually run');
chk(/for attempt in 1 2 3; do/.test(yml) && /push rejected on attempt/.test(yml), 'workflow retries the push after re-syncing when main moved under it');
chk(/node tools\/build\.js/.test(yml) && yml.indexOf('node tools/build.js') > yml.indexOf('fetch-public'), 'build runs after the public read');
chk(/node tools\/history\.js/.test(yml) && yml.indexOf('node tools/history.js') > yml.indexOf('fetch-public') && yml.indexOf('node tools/history.js') < yml.indexOf('node tools/build.js'), 'history updates between the public read and the build');
var H = require('../tools/history.js');
function histFrom(vals) { var h = { version: 1, days: [] }; vals.forEach(function (x) { h.days.push({ date: x[0], counts: { 'tiktok.followers': x[1] } }); }); return h; }
function pubTk(v) { return file({ tiktok: [['followers', v, 0.5, 'public']] }); }
var hh = H.update(null, pubTk(2).platforms ? { platforms: pubTk(2).platforms } : {}, NOW); // same-day overwrite
hh = H.update(hh, { platforms: [{ id: 'tiktok', metrics: [{ key: 'followers', state: 'ok', value: 5, source: 'public', read_at: iso(0) }] }] }, NOW);
chk(hh.days.length === 1 && hh.days[0].counts['tiktok.followers'] === 5, 'history: one entry per day, later run overwrites the same day');
var hc = { version: 1, days: [] }; for (var ci = 0; ci < 60; ci++) { hc = H.update(hc, { platforms: [{ id: 'tiktok', metrics: [{ key: 'followers', state: 'ok', value: ci, source: 'public', read_at: iso(0) }] }] }, NOW - (60 - ci) * 86400e3); }
chk(hc.days.length === H.MAX_DAYS && hc.days[0].counts['tiktok.followers'] === 15, 'history: capped at ' + H.MAX_DAYS + ' days, oldest dropped');
chk(H.update(null, { platforms: [{ id: 'tiktok', metrics: [{ key: 'followers', state: 'waiting', value: null, source: 'public', read_at: iso(0) }] }] }, NOW).days.length === 0, 'history: a waiting number is never recorded');
var stuck7 = []; for (var di = 8; di >= 1; di--) { stuck7.push([new Date(NOW - di * 86400e3).toISOString().slice(0, 10), 2]); }
r = B.build(file({}), pubTk(2), prev, NOW, Object.assign({}, opts, { history: histFrom(stuck7) }));
var tkp = r.data.platforms.filter(function (x) { return x.id === 'tiktok'; })[0];
chk(tkp.stuck && tkp.stuck.key === 'followers' && tkp.stuck.days >= 7, 'a public count unchanged for 8 recorded days is flagged stuck (' + JSON.stringify(tkp.stuck || null) + ')');
chk(V.validate(r.data).length === 0, 'a result carrying stuck still passes the contract');
r = B.build(file({}), pubTk(2), prev, NOW, Object.assign({}, opts, { history: histFrom(stuck7.slice(0, 6)) }));
chk(!r.data.platforms.filter(function (x) { return x.id === 'tiktok'; })[0].stuck, 'only 6 same-value days: no flag yet');
var moved = stuck7.slice(); moved[moved.length - 1] = [moved[moved.length - 1][0], 3];
r = B.build(file({}), pubTk(2), prev, NOW, Object.assign({}, opts, { history: histFrom(moved) }));
chk(!r.data.platforms.filter(function (x) { return x.id === 'tiktok'; })[0].stuck, 'a different value yesterday breaks the streak');
r = B.build(file({ tiktok: [['followers', 9, 2]] }), file({}), prev, NOW, Object.assign({}, opts, { history: histFrom(stuck7) }));
chk(!r.data.platforms.filter(function (x) { return x.id === 'tiktok'; })[0].stuck, 'an owner-sourced displayed count is never flagged from public history');
r = B.build(file({}), pubTk(2), prev, NOW, Object.assign({}, opts));
chk(!r.data.platforms.filter(function (x) { return x.id === 'tiktok'; })[0].stuck, 'no history file: no flag, never invented');
// best channel of the week: the biggest recorded follower gain flags one platform
var wk = [], wi; for (wi = 4; wi >= 0; wi--) { wk.push([new Date(NOW - wi * 86400e3).toISOString().slice(0, 10), 2 + (4 - wi)]); } // tiktok 2..6 over 5 days: +4
var wkh = histFrom(wk);
var wyv = [40, 41, 42, 44, 45]; wkh.days.forEach(function (d, i) { d.counts['youtube.subscribers'] = wyv[i]; }); // youtube +5 wins
var wkpub = file({ youtube: [['subscribers', 45, 0.5, 'public']], tiktok: [['followers', 6, 0.5, 'public']] });
r = B.build(file({}), wkpub, prev, NOW, Object.assign({}, opts, { history: wkh }));
var yw = r.data.platforms.filter(function (x) { return x.id === 'youtube'; })[0], tw = r.data.platforms.filter(function (x) { return x.id === 'tiktok'; })[0];
chk(yw.best_week && yw.best_week.key === 'subscribers' && yw.best_week.delta === 5 && yw.best_week.days === 4, 'weekly best: the biggest recorded gain flags youtube (+5 in 4 days)');
chk(!tw.best_week, 'weekly best: the smaller gain stays clean');
chk(r.data && V.validate(r.data).length === 0, 'the best-week flag passes the contract');
var flat = histFrom([[wk[0][0], 7], [wk[4][0], 7]]); flat.days.forEach(function (d) { d.counts['youtube.subscribers'] = 45; });
r = B.build(file({}), wkpub, prev, NOW, Object.assign({}, opts, { history: flat }));
chk(!r.data.platforms.some(function (p) { return p.best_week; }), 'weekly best: no growth anywhere shows nothing');
r = B.build(file({}), wkpub, prev, NOW, Object.assign({}, opts, { history: histFrom([[wk[4][0], 6]]) }));
chk(!r.data.platforms.some(function (p) { return p.best_week; }), 'weekly best: one recorded day shows nothing');
r = B.build(file({ youtube: [['subscribers', 45, 0.5]] }), file({ tiktok: [['followers', 6, 0.5, 'public']] }), prev, NOW, Object.assign({}, opts, { history: wkh }));
chk(!r.data.platforms.filter(function (x) { return x.id === 'youtube'; })[0].best_week, 'weekly best: an owner-sourced displayed count is never flagged from public history');
chk(r.data.platforms.filter(function (x) { return x.id === 'tiktok'; })[0].best_week.delta === 4, 'weekly best: the public-sourced platform still wins while the owner one stays clean');
console.log(fails ? 'refresh-test FAIL ' + fails + ' of ' + n : 'refresh-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
