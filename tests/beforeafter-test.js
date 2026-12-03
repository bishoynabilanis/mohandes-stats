/* Before/after (قبل وبعد) home section from history.json: per-platform first-vs-latest public follower reading with the signed change; a platform with readings on one day only is skipped; with no history.json the section hides and the app still renders. Run: node tests/beforeafter-test.js   (BA_BAD=1..4 must FAIL)
   Same real-render approach as render-test.js: the app runs in a 390px iframe in headless Chrome with fixture data.json/history.json; the page HTML is read back after it ran. */
'use strict';
var http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
var root = path.join(__dirname, '..'), bad = process.env.BA_BAD, fails = 0, n = 0;
var CHROME = process.env.CHROME || 'google-chrome';
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var PROBE = "<script>setTimeout(function(){parent.postMessage(document.documentElement.outerHTML,'*');},2500);</script>";
function readApp(f) {
  var s = fs.readFileSync(path.join(root, f), 'utf8');
  if (f === 'app.js') {
    if (bad === '1') { s = s.replace('var ba = beforeAfterEl(d);', 'var ba = null;'); } /* section never renders */
    if (bad === '2') { s = s.replace('delta: pts[pts.length - 1].v - pts[0].v', 'delta: pts[0].v - pts[pts.length - 1].v'); } /* change sign flipped */
    if (bad === '3') { s = s.replace("dir: 'ltr', text: dtxt", "text: dtxt"); } /* sign flips in RTL again */
    if (bad === '4') { s = s.replace(".then(function () { if (state.data) { route(); } });", ";"); } /* race back: late history never renders */
  }
  return s;
}
var MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff': 'font/woff', '.png': 'image/png' };
var fixture = null, hist = null, histDelay = 0;
var srv = http.createServer(function (q, res) {
  var u = q.url.split('?')[0]; if (u === '/') { u = '/index.html'; }
  if (u === '/__w') { res.writeHead(200, { 'content-type': MIME['.html'] }); res.end('<!doctype html><body style="margin:0"><iframe src="/index.html" style="border:0;width:390px;height:1800px"></iframe><textarea id="o"></textarea><script>addEventListener("message",function(e){document.getElementById("o").textContent=e.data;});</script></body>'); return; }
  if (u === '/data.json') { res.writeHead(200, { 'content-type': MIME['.json'] }); res.end(fixture); return; }
  if (u === '/history.json') { if (hist === null) { res.writeHead(404); res.end(); return; } if (histDelay) { setTimeout(function () { res.writeHead(200, { 'content-type': MIME['.json'] }); res.end(hist); }, histDelay); return; } res.writeHead(200, { 'content-type': MIME['.json'] }); res.end(hist); return; }
  var f = u.slice(1), full = path.join(root, f);
  if (!fs.existsSync(full) || f.indexOf('..') >= 0) { res.writeHead(404); res.end(); return; }
  var body = (f === 'app.js' || f === 'index.html') ? readApp(f) : fs.readFileSync(full);
  if (f === 'index.html') { body = body.replace('</body>', PROBE + '</body>'); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(body);
});
function dump(url) {
  return new Promise(function (ok) {
    cp.execFile(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=500,1800', '--virtual-time-budget=6000', '--user-data-dir=' + fs.mkdtempSync('/tmp/ba-'), '--dump-dom', url], { maxBuffer: 20e6, timeout: 60000 }, function (e, out) {
      var m = /<textarea id="o">([\s\S]*?)<\/textarea>/.exec(out || ''); ok(m ? m[1].replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '');
    });
  });
}
function sec(dom) { var i = dom.indexOf('class="ba"'); if (i < 0) { return ''; } var j = dom.indexOf('</section>', i); return dom.slice(i, j); }
(async function () {
  await new Promise(function (r) { srv.listen(0, '127.0.0.1', r); }); var port = srv.address().port, U = 'http://127.0.0.1:' + port + '/__w';
  var d = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8')), now = new Date().toISOString();
  d.updated_at = now; d.platforms.forEach(function (p) { if (p.read_at) { p.read_at = now; } p.metrics.forEach(function (m) { if (m.read_at) { m.read_at = now; } }); });
  fixture = JSON.stringify(d);
  /* youtube 39 -> 45 over four days, tiktok 2 -> 3 (a gain of one), instagram on one day only (skipped), facebook flat */
  hist = JSON.stringify({ version: 1, days: [
    { date: '2026-11-30', counts: { 'youtube.subscribers': 39, 'tiktok.followers': 2, 'facebook.followers': 33 } },
    { date: '2026-12-01', counts: { 'youtube.subscribers': 45, 'facebook.followers': 33, 'instagram.followers': 0, 'tiktok.followers': 2 } },
    { date: '2026-12-03', counts: { 'youtube.subscribers': 45, 'facebook.followers': 33, 'tiktok.followers': 3 } }
  ] });
  var dom = await dump(U), s = sec(dom);
  chk(s.length > 100, 'the before/after section renders');
  chk(s.indexOf('قبل وبعد') >= 0, 'the section is titled قبل وبعد');
  chk(s.indexOf('39 → 45') >= 0 && s.indexOf('+6') >= 0, 'youtube row shows 39 → 45 with +6');
  chk(s.indexOf('badelta up') >= 0, 'a gain is marked up (green)');
  chk(s.indexOf('2 → 3') >= 0 && s.indexOf('+1') >= 0, 'tiktok row shows 2 → 3 with +1');
  chk(s.indexOf('badelta flat') >= 0, 'a flat platform is marked flat');
  var dchips = s.match(/<span class="badelta[^"]*"[^>]*>[^<]*<\/span>/g) || [];
  chk(dchips.length >= 3 && dchips.every(function (x) { return x.indexOf('dir="ltr"') >= 0; }), 'every change chip carries dir="ltr" so RTL never flips the sign (got ' + dchips.length + ' chips)');
  chk(dchips.length >= 3 && dchips.every(function (x) { var m = />([^<]*)<\/span>$/.exec(x); return m && (/^[+-]\d/.test(m[1]) || m[1] === '0'); }), 'every change text starts with its sign (+ or -), flat shows a bare 0');
  chk(s.indexOf('إنستجرام') < 0, 'instagram (one reading only) is skipped');
  /* the race: history.json 1.5s late in real time - the section must appear once it arrives, not at the next poll */
  var DP2 = 9600 + Math.floor(Math.random() * 300), prof = fs.mkdtempSync('/tmp/bac-');
  var chrome2 = cp.spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=' + DP2, '--user-data-dir=' + prof, 'about:blank'], { stdio: 'ignore', detached: true });
  function kill2() { try { process.kill(-chrome2.pid, 'SIGKILL'); } catch (e0) { /* gone */ } }
  try {
    var tab = null; for (var i = 0; i < 40 && !tab; i++) { await new Promise(function (r) { setTimeout(r, 250); }); try { var rr = await fetch('http://127.0.0.1:' + DP2 + '/json'); tab = (await rr.json()).filter(function (x) { return x.type === 'page'; })[0]; } catch (e) { /* not up */ } }
    var ws = new WebSocket(tab.webSocketDebuggerUrl), mid = 0, pend = {};
    await new Promise(function (r) { ws.onopen = r; });
    ws.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
    function send2(method, params) { return new Promise(function (res) { var i = ++mid; pend[i] = res; ws.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
    async function ev2(expr) { var r = await send2('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
    await send2('Page.enable');
    await send2('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    histDelay = 1500;
    await send2('Page.navigate', { url: 'http://127.0.0.1:' + port + '/index.html' });
    await new Promise(function (r) { setTimeout(r, 4000); }); /* real time: data renders first, history lands ~1.5s in */
    var baThere = await ev2("!!document.querySelector('.ba')");
    var baRows = await ev2("document.querySelectorAll('.ba .balist li').length");
    kill2();
    chk(baThere === true, 'with history.json 1.5s late the before/after section appears after it arrives (no waiting for the next poll)');
    chk((baRows || 0) >= 3, 'the late-rendered section has its platform rows (got ' + baRows + ')');
  } catch (e) { kill2(); chk(false, 'the delayed-history case ran (' + e.message + ')'); }
  histDelay = 0;
  hist = null; /* no history.json at all: the section hides, the app still renders */
  var dom2 = await dump(U), s2 = sec(dom2);
  chk(dom2.indexOf('مجموع المتابعين') >= 0, 'the app still renders without history.json');
  chk(s2.length === 0, 'no before/after section without history.json');
  srv.close();
  console.log(fails ? 'beforeafter-test FAIL ' + fails : 'beforeafter-test PASS ' + n + ' checks');
  process.exit(fails ? 1 : 0);
})().catch(function (e) { console.log('beforeafter-test FAIL: ' + e.message); process.exit(1); });
