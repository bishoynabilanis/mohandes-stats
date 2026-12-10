/* Card trend line (idea: شكل الأرقام على وش الكارت): every main platform card with two or more daily public readings
   shows a small trend line from history.json next to its delta; one reading shows the honest "لسه بنجمّع قراءات"
   line instead; no readings shows nothing. Real render: the app runs in a 390px iframe in headless Chrome with
   fixture data.json/history.json; the page HTML is read back after it ran (same approach as beforeafter-test.js).
   Run: node tests/cardspark-test.js   (CSPARK_BAD=1..4 must FAIL: 1 the trend block never renders, 2 the
   one-reading waiting line is gone, 3 the line color claims every trend is rising, 4 the line is one point) */
'use strict';
var http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
var root = path.join(__dirname, '..'), bad = process.env.CSPARK_BAD, fails = 0, n = 0;
var CHROME = process.env.CHROME || 'google-chrome';
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var PROBE = "<script>setTimeout(function(){parent.postMessage(document.documentElement.outerHTML,'*');},2500);</script>";
function readApp(f) {
  var s = fs.readFileSync(path.join(root, f), 'utf8');
  if (f === 'app.js') {
    if (bad === '1') { s = s.replace('if (cpts.length >= 2) {', 'if (false) {'); }
    if (bad === '2') { s = s.replace("else if (cpts.length === 1) {", "else if (false) {"); }
    if (bad === '3') { s = s.replace("var dc2 = cd > 0 ? 'up' : (cd < 0 ? 'down' : 'flat');", "var dc2 = 'up';"); }
    if (bad === '4') { s = s.replace('sparkEl(cpts.slice(-30), dc2)', 'sparkEl([cpts[cpts.length - 1]], dc2)'); }
  }
  return s;
}
var MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff': 'font/woff', '.png': 'image/png' };
var fixture = null, hist = null;
var srv = http.createServer(function (q, res) {
  var u = q.url.split('?')[0]; if (u === '/') { u = '/index.html'; }
  if (u === '/__w') { res.writeHead(200, { 'content-type': MIME['.html'] }); res.end('<!doctype html><body style="margin:0"><iframe src="/index.html" style="border:0;width:390px;height:1800px"></iframe><textarea id="o"></textarea><script>addEventListener("message",function(e){document.getElementById("o").textContent=e.data;});</script></body>'); return; }
  if (u === '/data.json') { res.writeHead(200, { 'content-type': MIME['.json'] }); res.end(fixture); return; }
  if (u === '/history.json') { if (hist === null) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME['.json'] }); res.end(hist); return; }
  var f = u.slice(1), full = path.join(root, f);
  if (!fs.existsSync(full) || f.indexOf('..') >= 0) { res.writeHead(404); res.end(); return; }
  var body = (f === 'app.js' || f === 'index.html') ? readApp(f) : fs.readFileSync(full);
  if (f === 'index.html') { body = String(body).replace('</body>', PROBE + '</body>'); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  res.end(body);
});
function shoot(url, cb) {
  cp.execFile(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=500,1800', '--virtual-time-budget=6000', '--user-data-dir=' + require('./tmpdirs').mk('/tmp/cs-'), '--dump-dom', url], { maxBuffer: 20e6, timeout: 60000 }, function (e, out) {
    if (e) { cb(''); return; }
    var m = /<textarea id="o">([\s\S]*?)<\/textarea>/.exec(out || '');
    cb(m ? m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"') : '');
  });
}
function iso(h) { return new Date(Date.now() - h * 3600e3).toISOString(); }
function dataJson() {
  return JSON.stringify({ version: 1, updated_at: iso(1), platforms: [
    { id: 'youtube', name: 'يوتيوب', state: 'ok', read_at: iso(1), metrics: [{ key: 'subscribers', label: 'مشتركين', value: 48, state: 'ok', source: 'public', read_at: iso(1) }], items: [] },
    { id: 'facebook', name: 'فيسبوك', state: 'ok', read_at: iso(1), metrics: [{ key: 'followers', label: 'متابعين', value: 33, state: 'ok', source: 'public', read_at: iso(1) }], items: [] }
  ] });
}
function histJson(ys) {
  var days = [], d0 = Date.parse('2026-11-28T00:00:00Z');
  for (var i = 0; i < ys.length; i++) { days.push({ date: new Date(d0 + i * 86400000).toISOString().slice(0, 10), counts: { 'youtube.subscribers': ys[i], 'facebook.followers': 30 + i } }); }
  return JSON.stringify({ version: 1, days: days });
}
var PORT;
srv.listen(0, '127.0.0.1', function () {
  PORT = srv.address().port;
  fixture = dataJson();
  /* Case A: 11 rising readings - the youtube card shows a trend line with an up class and the delta line */
  hist = histJson([40, 41, 41, 42, 43, 44, 44, 45, 46, 47, 48]);
  shoot('http://127.0.0.1:' + PORT + '/__w', function (htmlA) {
    chk(/class="cspark"><svg class="baspark up"/.test(htmlA) && /cspark"><svg class="baspark up"[^>]*><polyline/.test(htmlA), 'A: the card shows a rising multi-point trend line with 11 readings');
    chk(htmlA.indexOf('+8') >= 0 && htmlA.indexOf('من أول التسجيل') >= 0, 'A: the delta line still reads +8 من أول التسجيل');
    /* Case B: one reading - the honest collecting line, no trend line */
    hist = histJson([48]);
    shoot('http://127.0.0.1:' + PORT + '/__w', function (htmlB) {
      chk(htmlB.indexOf('لسه بنجمّع قراءات') >= 0, 'B: one reading shows the honest collecting line');
      chk(htmlB.indexOf('cspark') < 0, 'B: one reading draws no trend line');
      /* Case C: no history.json - no delta block at all, the card still renders */
      hist = null;
      shoot('http://127.0.0.1:' + PORT + '/__w', function (htmlC) {
        chk(htmlC.indexOf('cspark') < 0 && htmlC.indexOf('من أول التسجيل') < 0 && htmlC.indexOf('لسه بنجمّع قراءات') < 0, 'C: no history.json, no delta block, no invented trend');
        chk(htmlC.indexOf('يوتيوب') >= 0, 'C: the card itself still renders');
        /* Case D: falling readings - the line carries the falling class and the negative delta, never an up claim */
        hist = histJson([48, 47, 47, 46, 45]);
        shoot('http://127.0.0.1:' + PORT + '/__w', function (htmlD) {
          chk(/class="cspark"><svg class="baspark down"/.test(htmlD), 'D: a falling card trend carries the falling class, never the rising one');
          chk(/class="badelta down"[^>]*>-3</.test(htmlD), 'D: the card delta reads -3 with the falling class');
          srv.close();
          require('./tmpdirs').sweep();
          console.log(fails === 0 ? 'cardspark-test PASS (' + n + ' checks)' : 'cardspark-test FAILED (' + fails + '/' + n + ')');
          process.exit(fails === 0 ? 0 : 1);
        });
      });
    });
  });
});
