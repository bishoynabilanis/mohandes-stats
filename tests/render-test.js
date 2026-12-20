/* Real-render test in headless Chrome at 390px. Run: node tests/render-test.js   (RENDER_BAD=1..8 and 10..16 must FAIL; 9 is unused)
   The app runs inside an iframe of exactly 390px, because headless Chrome never makes a window narrower than 500px; the test asserts the width the page really saw.
   Serves the app from a small local server with a fixture data.json per case, then reads the page after it ran. */
'use strict';
var http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
var root = path.join(__dirname, '..'), bad = process.env.RENDER_BAD, fails = 0, n = 0;
var CHROME = process.env.CHROME || 'google-chrome';
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var PROBE = "<script>setTimeout(function(){var r={over:document.documentElement.scrollWidth>window.innerWidth,small:[],tap:[],cut:[],w:window.innerWidth};" +
  "document.querySelectorAll('main *, header *, .strip *').forEach(function(e){if(!e.children.length&&e.textContent.trim()){var f=parseFloat(getComputedStyle(e).fontSize);if(f<13.99){r.small.push(e.className+':'+f);}}});" +
  "document.querySelectorAll('a,button').forEach(function(e){var b=e.getBoundingClientRect();if(b.width&&(b.height<43.5||b.width<43.5)){r.tap.push((e.className||e.tagName)+':'+Math.round(b.width)+'x'+Math.round(b.height));}});" +
  "document.querySelectorAll('.met,.chip,.pill,.mono,.drow,.item span').forEach(function(e){if(e.scrollWidth>e.clientWidth+1){r.cut.push(e.className+':'+e.textContent.slice(0,20));}});" +
  "document.documentElement.setAttribute('data-probe',JSON.stringify(r));parent.postMessage(document.documentElement.outerHTML,'*');},2500);</script>";
function readApp(f) {
  var s = fs.readFileSync(path.join(root, f), 'utf8');
  if (f === 'app.js') {
    if (bad === '7') { s = s.replace("'views_last_13_videos', 'videos']", "'views_last_13_videos', 'videos_in_feed']"); }
    if (bad === '11') { s = s.replace('lv.days >= NUDGE_DAYS', 'lv.days >= 0'); }
    if (bad === '12') { s = s.replace("style: '--accent:' + ACCENT[p.id] });", "style: '--accent:' + ACCENT[p.id], 'aria-label': p.name });").replace("h('span', { class: 'mono', 'aria-hidden': 'true', text: MONO[p.id] })", "h('span', { class: 'mono', text: MONO[p.id] })"); }
    if (bad === '1') { s = s.replace("return h('div', { class: (cls || 'v') + ' w', text: 'مستني الرقم' });", "return h('div', { class: (cls || 'v') + ' w', text: '0' });"); }
    if (bad === '4') { s = s.replace("OLD_MS = 24 * 3600 * 1000", "OLD_MS = 1e15"); }
    if (bad === '13') { s = s.replace("if (w > STALE_MS)", "if (w > 1e15)").replace("if (w > OK_MS)", "if (w > 1e15)").replace("age <= OK_MS ? 'ok' : (age <= STALE_MS ? 'stale' : 'old')", "'ok'"); }
    if (bad === '14') { s = s.split("if (p.stuck)").join("if (false && p.stuck)"); }
    if (bad === '15') { s = s.split("if (p.best_week)").join("if (false && p.best_week)"); }
    if (bad === '16') { s = s.replace("if (p.state !== 'waiting' && waitH.length) {", "if (false && waitH.length) {").replace("if (p.state !== 'waiting' && offH.length) {", "if (false && offH.length) {"); } /* the card never names the hidden waiting numbers */
    if (bad === '10') { s = s.replace("if (!m || m.state !== 'ok') { return null; }\n    var g = window.StatsValidate.nextGoal(m.value);", "if (!m) { return null; }\n    var g = window.StatsValidate.nextGoal(Number(m.value));"); }
  }
  if (f === 'style.css') {
    if (bad === '2') { s = s.replace(".back, .refresh { min-height: 44px; min-width: 44px;", ".back, .refresh { min-height: 30px; min-width: 30px;"); }
    if (bad === '3') { s = s.replace(".met .l { font-size: 14px;", ".met .l { font-size: 11px;"); }
  }
  return s;
}
var MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff': 'font/woff', '.png': 'image/png' };
var fixture = null;
var srv = http.createServer(function (q, res) {
  var u = q.url.split('?')[0]; if (u === '/') { u = '/index.html'; }
  if (u === '/__w') { res.writeHead(200, { 'content-type': MIME['.html'] }); res.end('<!doctype html><body style="margin:0"><iframe src="/' + decodeURIComponent(q.url.split('?h=')[1] || '') + '" style="border:0;width:' + (bad === '6' ? 500 : 390) + 'px;height:1800px"></iframe><textarea id="o"></textarea><script>addEventListener("message",function(e){document.getElementById("o").textContent=e.data;});</script></body>'); return; }
  if (u === '/data.json') { res.writeHead(200, { 'content-type': MIME['.json'] }); res.end(fixture); return; }
  var f = u.slice(1), full = path.join(root, f);
  if (!fs.existsSync(full) || f.indexOf('..') >= 0) { res.writeHead(404); res.end(); return; }
  var body = (f === 'app.js' || f === 'style.css' || f === 'index.html') ? readApp(f) : fs.readFileSync(full);
  if (f === 'index.html') { body = body.replace('</body>', PROBE + '</body>'); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(body);
});
function dump(url) {
  var hi = url.indexOf('#'), w = url.slice(0, url.indexOf('/', 8) + 1) + '__w?h=' + encodeURIComponent(hi < 0 ? '' : url.slice(hi));
  return new Promise(function (ok) {
    cp.execFile(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=500,1800', '--virtual-time-budget=6000', '--user-data-dir=' + require('./tmpdirs').mk('/tmp/rt-'), '--dump-dom', w], { maxBuffer: 20e6, timeout: 60000 }, function (e, out) {
      var m = /<textarea id="o">([\s\S]*?)<\/textarea>/.exec(out || ''); ok(m ? m[1].replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '');
    });
  });
}
function base() { var d = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8')); /* the real data.json carries per-platform flags (stuck, best_week) that a case sets for itself: clear them so a live number never decides a fixture */ d.platforms.forEach(function (p) { delete p.stuck; delete p.best_week; }); if (bad === '8') { d.platforms.forEach(function (p) { if (p.id === 'blogger') { p.notes = ['مجموع مشاهدات المقالات 266 أقل من إجمالي المدونة 291.']; } }); } var now = new Date().toISOString(); d.updated_at = now; d.platforms.forEach(function (p) { if (p.read_at) { p.read_at = now; } p.metrics.forEach(function (m) { if (m.read_at) { m.read_at = now; } }); }); return d; }
function probe(dom) { var m = /data-probe="([^"]*)"/.exec(dom); if (!m) { return null; } return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')); }
function text(dom) { return dom.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' '); }
function cardHtml(dom, id) { var i = dom.indexOf('href="#/p/' + id + '"'); if (i < 0) { return ''; } var j = dom.indexOf('</a>', i); return dom.slice(i, j); }
(async function () {
  await new Promise(function (r) { srv.listen(0, '127.0.0.1', r); }); var port = srv.address().port, U = 'http://127.0.0.1:' + port + '/';
  // 1. normal
  fixture = JSON.stringify(base()); var dom = await dump(U), t = text(dom), pr = probe(dom);
  chk(pr !== null, 'page ran and the probe reported');
  chk(!!pr && pr.w === 390, 'the page really ran at 390px wide' + (pr ? ' (saw ' + pr.w + ')' : ''));
  if (pr) { chk(!pr.over, 'no sideways scroll at 390px'); chk(pr.small.length === 0, 'all text is 14px or bigger: ' + pr.small.slice(0, 3)); chk(pr.tap.length === 0, 'all buttons and cards are at least 44px: ' + pr.tap.slice(0, 3)); chk(pr.cut.length === 0, 'no cut-off text: ' + pr.cut.slice(0, 3)); }
  chk(/اتحدّثت دلوقتي/.test(t), 'strip says it was just updated');
  chk(['youtube', 'facebook', 'instagram', 'tiktok', 'pinterest', 'blogger', 'site', 'trendradar_youtube'].every(function (id) { return cardHtml(dom, id).length > 50; }), 'eight platform cards');
  chk(!/<a class="card"[^>]*aria-label/.test(dom), 'platform cards have no aria-label: the accessible name is the visible content, no mismatch');
  chk((dom.match(/class="mono" aria-hidden="true"/g) || []).length === 8, 'all eight monograms are aria-hidden (decorative)');
  var fbK = { youtube: 'subscribers', facebook: 'followers', instagram: 'followers', tiktok: 'followers', pinterest: 'followers' }, sum = 0, ytv = null;
  base().platforms.forEach(function (p) { var k = fbK[p.id]; if (!k) { return; } var m = p.metrics.filter(function (x) { return x.key === k; })[0]; if (m && m.state === 'ok') { sum += m.value; if (p.id === 'youtube') { ytv = m.value; } } });
  var vmod = { exports: {} }; new Function('module', 'self', fs.readFileSync(path.join(root, 'validate.js'), 'utf8'))(vmod, undefined);
  chk(/مجموع المتابعين على المنصات \(نفس الشخص ممكن يتحسب أكتر من مرة\)/.test(t) && new RegExp('>\\s*' + sum + '\\s*<').test(dom), 'headline total equals the sum of the fixture follower numbers (' + sum + ')');
  chk(/class="chip ok"/.test(cardHtml(dom, 'youtube')), 'youtube card has the ok chip with its text');
  var goal = vmod.exports.nextGoal(ytv);
  chk(new RegExp('الرقم الجاي[\\s\\S]*?<b>' + goal.next + '<\\/b>[\\s\\S]*?باقي ' + goal.left).test(cardHtml(dom, 'youtube')) && new RegExp('role="progressbar"[^>]*aria-valuenow="' + goal.pct + '"').test(cardHtml(dom, 'youtube')), 'youtube card shows the next number for its fixture count (' + ytv + '): ' + goal.next + ', ' + goal.left + ' to go, bar at ' + goal.pct + '%');
  chk(/الرقم الجاي[\s\S]*?<b>10<\/b>[\s\S]*?باقي 10/.test(cardHtml(dom, 'instagram')), 'a real 0 followers shows next 10, 10 to go');
  chk(!/الرقم الجاي/.test(cardHtml(dom, 'site')) && !/الرقم الجاي/.test(cardHtml(dom, 'blogger')), 'platforms without a follower count get no goal bar');
  chk(/>\s*19\s*</.test(cardHtml(dom, 'youtube')) && !/>\s*15\s*</.test(cardHtml(dom, 'youtube')), 'youtube card shows 19 videos (owner count), not the feed number 15');
  chk(/مش متاح لسه/.test(cardHtml(dom, 'site')) && /مش متاح/.test(cardHtml(dom, 'site')), 'site card says not available');
  chk(/ناقص، في أرقام مستنية/.test(cardHtml(dom, 'pinterest')), 'pinterest card says some numbers are waiting');
  chk(/class="cwait">مستني: مشاهدات الشهر<\/p>/.test(cardHtml(dom, 'blogger')), 'blogger card names the waiting number its face does not show (views_month)');
  chk(!/cwait/.test(cardHtml(dom, 'pinterest')), 'pinterest card adds no name line: its waiting number is already on the face');
  chk(!/cwait/.test(cardHtml(dom, 'site')), 'site card adds no name line: its unavailable number is already on the face');
  chk((dom.match(/class="cwait"/g) || []).length === 1, 'exactly one card names a hidden waiting number (got ' + ((dom.match(/class="cwait"/g) || []).length) + ')');
  // 1e. a hidden unavailable number is named too, next to the waiting one
  d = base(); d.platforms.forEach(function (p) { if (p.id === 'blogger') { p.metrics.forEach(function (m) { if (m.key === 'comments') { m.state = 'unavailable'; m.value = null; delete m.read_at; } }); } });
  fixture = JSON.stringify(d); dom = await dump(U);
  chk(/class="cwait">مش متاح لسه: تعليقات<\/p>/.test(cardHtml(dom, 'blogger')), 'a hidden unavailable number is named (blogger comments)');
  chk(/class="cwait">مستني: مشاهدات الشهر<\/p>/.test(cardHtml(dom, 'blogger')), 'the hidden waiting number stays named alongside');
  // 1b. last-video card: normal state. Item dates are set relative to now, so this case never depends on the real data.json dates.
  d = base(); d.platforms.forEach(function (p) { if (p.id === 'youtube') { var k = 0; (p.items || []).forEach(function (it) { if (it.date) { it.date = new Date(Date.now() - (1 + k++) * 86400000).toISOString(); } }); } });
  fixture = JSON.stringify(d); dom = await dump(U); t = text(dom);
  chk(/class="lastvid"/.test(dom) && /آخر فيديو على يوتيوب/.test(t) && /نزل امبارح/.test(t), 'last-video card shows the newest dated video, 1 day old');
  chk(!/nudge/.test(dom) && !/وقت فيديو جديد/.test(t), 'a recent video is not a nudge');
  // 1c. last-video card: 10-day-old video turns into the nudge (headline and icon change too, not only colour)
  d = base(); d.platforms.forEach(function (p) { if (p.id === 'youtube') { (p.items || []).forEach(function (it) { if (it.date) { it.date = new Date(Date.now() - 10 * 86400000).toISOString(); } }); } });
  fixture = JSON.stringify(d); dom = await dump(U); t = text(dom);
  chk(/class="lastvid nudge"/.test(dom) && /وقت فيديو جديد؟/.test(t) && !/آخر فيديو على يوتيوب/.test(t), 'a 10-day-old video shows the nudge headline');
  // 1d. last-video card: no dated videos, no card at all
  d = base(); d.platforms.forEach(function (p) { if (p.id === 'youtube') { (p.items || []).forEach(function (it) { delete it.date; }); } });
  fixture = JSON.stringify(d); dom = await dump(U); t = text(dom);
  chk(!/lastvid/.test(dom) && !/آخر فيديو على يوتيوب/.test(t), 'no dated videos: the card stays hidden');
  // 2. real zero stays zero, waiting never shows 0
  var d = base(); d.platforms.forEach(function (p) { if (p.id === 'youtube') { p.state = 'waiting'; delete p.read_at; p.metrics.forEach(function (m) { m.state = 'waiting'; m.value = null; delete m.read_at; }); } });
  fixture = JSON.stringify(d); dom = await dump(U); var yt = cardHtml(dom, 'youtube'), ig = cardHtml(dom, 'instagram');
  chk(/مستني الرقم/.test(yt) && !/class="v( w| u)?">0</.test(yt), 'waiting youtube numbers show the waiting text and no 0');
  chk(!/الرقم الجاي/.test(yt) && !/progressbar/.test(yt), 'waiting youtube has no goal bar (never a bar at 0)');
  chk(/class="v">0</.test(ig) && /class="chip ok"/.test(ig), 'a real 0 from instagram still shows 0');
  chk(!/cwait/.test(yt), 'a fully waiting platform gets no name line (every cell already says مستني الرقم)');
  // 3. old data
  d = base(); var old = new Date(Date.now() - 3 * 86400000).toISOString(); d.updated_at = old; d.platforms.forEach(function (p) { if (p.read_at) { p.read_at = old; } p.metrics.forEach(function (m) { if (m.read_at) { m.read_at = old; } }); });
  fixture = JSON.stringify(d); dom = await dump(U); t = text(dom);
  chk(/الأرقام قديمة/.test(t) && /رقم قديم/.test(cardHtml(dom, 'youtube')), 'three-day-old data says old, in the strip and on the cards');
  // 4. broken file and nothing saved
  fixture = JSON.stringify({ version: 2 }); dom = await dump(U); t = text(dom);
  chk(/مقدرتش أجيب الأرقام|مفيش أرقام/.test(t) && !/مجموع المتابعين/.test(t), 'a broken data file shows a plain message, not numbers');
  // 5. detail page
  fixture = JSON.stringify(base()); dom = await dump(U + '#/p/blogger'); t = text(dom);
  chk((dom.match(/class="days"[\s\S]*?<\/ul>/) || [''])[0].split('<li').length - 1 === 7, 'blogger shows 7 day bars');
  chk(/حسب إحصائيات بلوجر: 480 من 493/.test(t) && /مش مؤكد إنهم قرّاء/.test(t) && !/زيارات شكلها آلي/.test(t) && /469/.test(t) && !/266/.test(t) && !/291/.test(t), 'blogger notes: Blogger says 480 of 493 views are US/search, readers not confirmed, the 17 articles sum to 469 of 493, no stale 266 or 291');
  chk(/الغلاية/.test(t), 'blogger lists posts with Arabic names');
  pr = probe(dom); chk(pr && !pr.over && pr.tap.length === 0 && pr.small.length === 0 && pr.cut.length === 0, 'blogger detail passes the size checks ' + (pr ? JSON.stringify(pr).slice(0, 200) : 'no probe'));
  dom = await dump(U + '#/p/youtube'); t = text(dom); pr = probe(dom);
  chk(/ساعات المشاهدة \(٧ أيام\)/.test(t) && /مشتركين جداد/.test(t) && /مشاهدات آخر ٤٨ ساعة/.test(t) && /تقريبي، من ستوديو/.test(t) && /مشاهدات ٧ أيام \(تقريبي، من ستوديو\)/.test(t), 'youtube detail shows the studio numbers and says which are approximate');
  chk(pr && !pr.over && pr.tap.length === 0 && pr.small.length === 0 && pr.cut.length === 0, 'youtube detail passes the size checks ' + (pr ? JSON.stringify(pr).slice(0, 200) : 'no probe'));
  chk(/>\s*19\s*</.test(dom), 'youtube detail shows 19 videos');
  dom = await dump(U + '#/p/facebook'); t = text(dom);
  chk(/إعجابات الصفحة/.test(t) && /منشورات \(الإجمالي\)/.test(t) && /مشاهدات \(٧ أيام\)/.test(t), 'facebook detail shows page likes, total posts and 7-day media views');
  dom = await dump(U + '#/p/instagram'); t = text(dom);
  chk(/منشور متعدد الصور/.test(t) && /افتح على المنصة/.test(t) && /instagram\.com\/p\/DgVdPW4EjYj\//.test(dom), 'instagram detail lists both posts with their links');
  dom = await dump(U + (bad === '5' ? '#/p/trend-radar' : '#/p/trendradar_youtube')); t = text(dom); pr = probe(dom);
  chk(/مش متطابقين/.test(t) && /399/.test(t) && /مشاهدات ٢٨ يوم/.test(t), 'trend radar detail shows both numbers and the mismatch note');
  chk(pr && !pr.over && pr.tap.length === 0 && pr.small.length === 0 && pr.cut.length === 0, 'trend radar detail passes the size checks');
  // 6. freshness chip: a 2-hour public number must not hide a 40-hour owner number (amber tier)
  d = base(); var t2h = new Date(Date.now() - 2 * 3600000).toISOString(), t40h = new Date(Date.now() - 40 * 3600000).toISOString();
  d.platforms.forEach(function (p) { if (p.id === 'facebook') { p.metrics.forEach(function (m) { m.read_at = m.key === 'followers' ? t2h : t40h; }); } });
  fixture = JSON.stringify(d); dom = await dump(U); t = text(dom);
  var fb = cardHtml(dom, 'facebook');
  chk(/class="chip stale"/.test(fb) && /أقدم من يوم/.test(fb) && !/class="chip old"/.test(fb), 'facebook card turns amber on a 40-hour owner number even with a 2-hour public one');
  chk(/class="chip ok"/.test(cardHtml(dom, 'youtube')), 'an all-fresh youtube card stays green');
  dom = await dump(U + '#/p/facebook');
  chk(/متابعين[\s\S]{0,200}class="chip mage ok">من ساعتين/.test(dom), 'facebook detail: the 2-hour followers number carries a green "من ساعتين" chip');
  chk((dom.match(/class="chip mage stale">من يومين/g) || []).length >= 5, 'facebook detail: the 40-hour owner numbers each carry an amber "من يومين" chip');
  pr = probe(dom); chk(pr && !pr.over && pr.tap.length === 0 && pr.small.length === 0 && pr.cut.length === 0, 'facebook detail with age chips passes the size checks ' + (pr ? JSON.stringify(pr).slice(0, 200) : 'no probe'));
  // 7. past the 48-hour build rule the same mix turns red
  d = base(); var t50h = new Date(Date.now() - 50 * 3600000).toISOString();
  d.platforms.forEach(function (p) { if (p.id === 'facebook') { p.metrics.forEach(function (m) { m.read_at = m.key === 'followers' ? t2h : t50h; }); } });
  fixture = JSON.stringify(d); dom = await dump(U); t = text(dom);
  fb = cardHtml(dom, 'facebook');
  chk(/class="chip old"/.test(fb) && /رقم قديم/.test(fb), 'facebook card turns red once the oldest number passes 48 hours');
  dom = await dump(U + '#/p/facebook');
  chk((dom.match(/class="chip mage old">/g) || []).length >= 5, 'facebook detail: the 50-hour owner numbers each carry a red age chip');
  // 8. stuck-number nudge: a platform carrying p.stuck shows the line on card and detail, others stay clean
  d = base(); d.platforms.forEach(function (p) { if (p.id === 'tiktok') { p.stuck = { key: 'followers', days: 9 }; } });
  fixture = JSON.stringify(d); dom = await dump(U); t = text(dom);
  var tk = cardHtml(dom, 'tiktok');
  chk(/class="stuck"/.test(tk) && /الرقم ده واقف من 9 أيام/.test(tk), 'tiktok card shows the stuck nudge with its days');
  chk(!/واقف/.test(cardHtml(dom, 'youtube')) && !/واقف/.test(cardHtml(dom, 'facebook')), 'platforms without the flag show no nudge');
  dom = await dump(U + '#/p/tiktok'); t = text(dom);
  chk(/class="stuck"/.test(dom) && /الرقم ده واقف من 9 أيام/.test(t), 'tiktok detail shows the stuck nudge too');
  pr = probe(dom); chk(pr && !pr.over && pr.tap.length === 0 && pr.small.length === 0 && pr.cut.length === 0, 'tiktok detail with the nudge passes the size checks ' + (pr ? JSON.stringify(pr).slice(0, 200) : 'no probe'));
  d = base(); d.platforms.forEach(function (p) { if (p.id === 'tiktok') { p.stuck = { key: 'followers', days: 7 }; } });
  fixture = JSON.stringify(d); dom = await dump(U); t = text(dom);
  chk(/الرقم ده واقف من 7 أيام/.test(cardHtml(dom, 'tiktok')), 'a 7-day streak reads "واقف من 7 أيام"');
  // 9. best channel of the week: a platform carrying p.best_week shows the gain line on card and detail
  d = base(); d.platforms.forEach(function (p) { if (p.id === 'youtube') { p.best_week = { key: 'subscribers', delta: 5, days: 4 }; } });
  fixture = JSON.stringify(d); dom = await dump(U); t = text(dom);
  var yb = cardHtml(dom, 'youtube');
  chk(/class="bestweek"/.test(yb) && /أحسن قناة الفترة دي: كسبت \+5 مشتركين في 4 أيام/.test(yb), 'youtube card shows the best-week line with its gain');
  chk(!/bestweek/.test(cardHtml(dom, 'tiktok')), 'platforms without the flag show no best-week line');
  dom = await dump(U + '#/p/youtube');
  chk(/class="bestweek"/.test(dom) && /كسبت \+5 مشتركين في 4 أيام/.test(dom), 'youtube detail shows the best-week line too');
  pr = probe(dom); chk(pr && !pr.over && pr.tap.length === 0 && pr.small.length === 0 && pr.cut.length === 0, 'youtube detail with the best-week line passes the size checks ' + (pr ? JSON.stringify(pr).slice(0, 200) : 'no probe'));
  srv.close();
  console.log(fails ? 'render-test FAIL ' + fails + ' of ' + n : 'render-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
})();
