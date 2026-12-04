/* Card-face age markers: a metric on a home card that is older than a day carries its own age line (stale yellow to 48h, old orange after), a fresh metric carries none. Run: node tests/cardage-test.js   (CARDAGE_BAD=1..2 must FAIL)
   Same real-render approach as render-test.js: the app runs in a 390px iframe in headless Chrome with a fixture data.json; the page HTML is read back after it ran. */
'use strict';
var http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
var root = path.join(__dirname, '..'), bad = process.env.CARDAGE_BAD, fails = 0, n = 0;
var CHROME = process.env.CHROME || 'google-chrome';
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var PROBE = "<script>setTimeout(function(){parent.postMessage(document.documentElement.outerHTML,'*');},2500);</script>";
function readApp(f) {
  var s = fs.readFileSync(path.join(root, f), 'utf8');
  if (f === 'app.js') {
    if (bad === '1') { s = s.replace('if (age > OK_MS) { mel.appendChild', 'if (false) { mel.appendChild'); } /* markers never render */
    if (bad === '2') { s = s.replace('if (age > OK_MS) { mel.appendChild', 'if (true) { mel.appendChild'); } /* markers on fresh numbers too */
  }
  return s;
}
var MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff': 'font/woff', '.png': 'image/png' };
var fixture = null;
var srv = http.createServer(function (q, res) {
  var u = q.url.split('?')[0]; if (u === '/') { u = '/index.html'; }
  if (u === '/__w') { res.writeHead(200, { 'content-type': MIME['.html'] }); res.end('<!doctype html><body style="margin:0"><iframe src="/index.html" style="border:0;width:390px;height:1800px"></iframe><textarea id="o"></textarea><script>addEventListener("message",function(e){document.getElementById("o").textContent=e.data;});</script></body>'); return; }
  if (u === '/data.json') { res.writeHead(200, { 'content-type': MIME['.json'] }); res.end(fixture); return; }
  var f = u.slice(1), full = path.join(root, f);
  if (!fs.existsSync(full) || f.indexOf('..') >= 0) { res.writeHead(404); res.end(); return; }
  var body = (f === 'app.js' || f === 'index.html') ? readApp(f) : fs.readFileSync(full);
  if (f === 'index.html') { body = body.replace('</body>', PROBE + '</body>'); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(body);
});
function dump(url) {
  return new Promise(function (ok) {
    cp.execFile(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=500,1800', '--virtual-time-budget=6000', '--user-data-dir=' + require('./tmpdirs').mk('/tmp/ca-'), '--dump-dom', url], { maxBuffer: 20e6, timeout: 60000 }, function (e, out) {
      var m = /<textarea id="o">([\s\S]*?)<\/textarea>/.exec(out || ''); ok(m ? m[1].replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '');
    });
  });
}
function cardHtml(dom, id) { var i = dom.indexOf('href="#/p/' + id + '"'); if (i < 0) { return ''; } var j = dom.indexOf('</a>', i); return dom.slice(i, j); }
function markers(card) { var m = card.match(/class="a \w+"/g); return m || []; }
(async function () {
  await new Promise(function (r) { srv.listen(0, '127.0.0.1', r); }); var port = srv.address().port, U = 'http://127.0.0.1:' + port + '/__w';
  var d = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8')), now = Date.now(), iso = function (ms) { return new Date(now - ms).toISOString(); };
  d.updated_at = iso(0);
  d.platforms.forEach(function (p) { if (p.read_at) { p.read_at = iso(0); } p.metrics.forEach(function (m) { if (m.read_at) { m.read_at = iso(0); } }); });
  /* youtube: one card-face metric 90 hours old (old tier), the rest fresh. facebook: one 30 hours old (stale tier). tiktok: everything fresh. */
  d.platforms.forEach(function (p) {
    p.metrics.forEach(function (m) {
      if (p.id === 'youtube' && m.key === 'videos') { m.read_at = iso(90 * 3600 * 1000); }
      if (p.id === 'facebook' && m.key === 'reach_7d') { m.read_at = iso(30 * 3600 * 1000); }
    });
  });
  fixture = JSON.stringify(d);
  var dom = await dump(U);
  chk(dom.length > 1000, 'the app rendered');
  var yt = cardHtml(dom, 'youtube'), fb = cardHtml(dom, 'facebook'), tt = cardHtml(dom, 'tiktok');
  var ym = markers(yt), fm = markers(fb), tm = markers(tt);
  chk(ym.length === 1 && ym[0] === 'class="a old"', 'youtube card: exactly one marker, old tier, on the 90-hour number (got ' + JSON.stringify(ym) + ')');
  chk(yt.indexOf('من 4 أيام') >= 0 || yt.indexOf('من ٤ أيام') >= 0, 'youtube card: the marker says the age in words');
  chk(fm.length === 1 && fm[0] === 'class="a stale"', 'facebook card: exactly one marker, stale tier, on the 30-hour number (got ' + JSON.stringify(fm) + ')');
  chk(tm.length === 0, 'tiktok card: all numbers fresh, no marker (got ' + JSON.stringify(tm) + ')');
  srv.close();
  console.log(fails ? 'cardage-test FAIL ' + fails : 'cardage-test PASS ' + n + ' checks');
  process.exit(fails ? 1 : 0);
})().catch(function (e) { console.log('cardage-test FAIL: ' + e.message); process.exit(1); });
