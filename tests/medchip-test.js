/* Above/below the median chip (فوق/تحت المتوسط) per video on the YouTube detail page: each video's views against the MEDIAN views of the channel's listed videos (3+ videos with views needed). Above is green, below is grey (never red), exactly on the median gets no chip. A note says the average here is the median and states it. Other platforms never show chips. Run: node tests/medchip-test.js   (MC_BAD=1..15 must FAIL; 1 uses the mean, 2 the upper middle value for an even count, 3 chips the video exactly on the median, 4 flips above and below, 5 needs only 2 videos, 6 counts videos without views as zero, 7 chips every platform, 8 paints below-median red, 9 drops the explaining note, 10 takes the middle of the list as listed instead of sorting, 11 needs 4 videos, 12 limits the YouTube-only check to a different excluded platform (any other platform with videos shows chips), 13 floors an even-count median, 14 rounds the median in the on-the-median compare, 15 rounds the median in the note) */
'use strict';
var http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
var root = path.join(__dirname, '..'), bad = process.env.MC_BAD, fails = 0, n = 0, CHROME = process.env.CHROME || 'google-chrome';
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff': 'font/woff', '.png': 'image/png' };
var fixture = null;
function readApp(f) {
  var s = fs.readFileSync(path.join(root, f), 'utf8'), before = s;
  if (f === 'app.js' && bad) {
    if (bad === '1') { s = s.replace('a.sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;', 'return a.reduce(function (x, y) { return x + y; }, 0) / a.length;'); }
    if (bad === '2') { s = s.replace('a[m] : (a[m - 1] + a[m]) / 2;', 'a[m] : a[m];'); }
    if (bad === '3') { s = s.replace('vv !== vmed)', 'true)'); s = s.replace("vv > vmed ? 'up' : 'dn'", "vv >= vmed ? 'up' : 'dn'"); }
    if (bad === '4') { s = s.replace("'vchip ' + (vv > vmed ? 'up' : 'dn'), text: vv > vmed ? 'فوق المتوسط' : 'تحت المتوسط'", "'vchip ' + (vv < vmed ? 'up' : 'dn'), text: vv < vmed ? 'فوق المتوسط' : 'تحت المتوسط'"); }
    if (bad === '5') { s = s.replace('if (a.length < 3)', 'if (a.length < 2)'); }
    if (bad === '6') { s = s.replace('if (v !== null) { a.push(v); } });', 'a.push(v === null ? 0 : v); });'); }
    if (bad === '7') { s = s.replace("function viewMedian(p) {\n    if (p.id !== 'youtube' || !p.items)", "function viewMedian(p) {\n    if (!p.items)"); }
    if (bad === '10') { s = s.replace('a.sort(function (x, y) { return x - y; }); var m = a.length >> 1;', 'var m = a.length >> 1;'); }
    if (bad === '11') { s = s.replace('if (a.length < 3)', 'if (a.length < 4)'); }
    if (bad === '12') { s = s.replace("function viewMedian(p) {\n    if (p.id !== 'youtube' ||", "function viewMedian(p) {\n    if (p.id === 'tiktok' ||"); }
    if (bad === '13') { s = s.replace('(a[m - 1] + a[m]) / 2;', 'Math.floor((a[m - 1] + a[m]) / 2);'); }
    if (bad === '14') { s = s.replace('vv !== vmed)', 'vv !== Math.round(vmed))'); }
    if (bad === '15') { s = s.replace('fmt(vmed)', 'fmt(Math.round(vmed))'); }
    if (bad === '9') { s = s.replace("if (vmed !== null) { frag.appendChild(h('p', { class: 'note vnote'", "if (false) { frag.appendChild(h('p', { class: 'note vnote'"); }
  }
  if (f === 'style.css' && bad === '8') { s = s.replace('.item .row span.vchip.dn { color: var(--mut); }', '.item .row span.vchip.dn { color: #ef4444; }'); }
  if (bad && ((f === 'style.css') === (bad === '8')) && s === before) { throw new Error('mutation ' + bad + ' did not apply'); }
  return s;
}
var srv = http.createServer(function (q, res) {
  var u = q.url.split('?')[0]; if (u === '/') { u = '/index.html'; }
  if (u === '/__w') { res.writeHead(200, { 'content-type': MIME['.html'] }); res.end('<!doctype html><body style="margin:0"><iframe src="/' + decodeURIComponent(q.url.split('?h=')[1] || '') + '" style="border:0;width:390px;height:1800px"></iframe><textarea id="o"></textarea><script>addEventListener("message",function(e){document.getElementById("o").textContent=e.data;});</script></body>'); return; }
  if (u === '/data.json') { res.writeHead(200, { 'content-type': MIME['.json'] }); res.end(fixture); return; }
  var f = u.slice(1), full = path.join(root, f);
  if (!fs.existsSync(full) || f.indexOf('..') >= 0) { res.writeHead(404); res.end(); return; }
  var body = (f === 'app.js' || f === 'style.css') ? readApp(f) : fs.readFileSync(full);
  if (f === 'index.html') { body = String(body).replace('</body>', "<script>setTimeout(function(){var c={};['up','dn'].forEach(function(k){var e=document.querySelector('.vchip.'+k);c[k]=e?getComputedStyle(e).color:'';});document.documentElement.setAttribute('data-chipcolors',JSON.stringify(c));parent.postMessage(document.documentElement.outerHTML,'*');},2500);</script></body>"); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(body);
});
function dump(url) {
  var hi = url.indexOf('#'), w = url.slice(0, url.indexOf('/', 8) + 1) + '__w?h=' + encodeURIComponent(hi < 0 ? '' : url.slice(hi));
  return new Promise(function (ok) {
    cp.execFile(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=500,1800', '--virtual-time-budget=6000', '--user-data-dir=' + require('./tmpdirs').mk('/tmp/mc-'), '--dump-dom', w], { maxBuffer: 20e6, timeout: 60000 }, function (e, out) {
      var m = /<textarea id="o">([\s\S]*?)<\/textarea>/.exec(out || ''); ok(m ? m[1].replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '');
    });
  });
}
function text(dom) { return dom.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').replace(/\u00a0/g, ' '); }
function items(dom) { return (dom.match(/<li class="item">[\s\S]*?<\/li>/g) || []); }
function chipOf(li) { var m = /class="vchip (up|dn)">([^<]*)</.exec(li); return m ? m[1] + ':' + m[2] : ''; }
function mk(views, pid) {
  var d = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8')), now = new Date().toISOString();
  d.updated_at = now; d.platforms.forEach(function (p) { (p.metrics || []).forEach(function (m) { if (m.read_at) { m.read_at = now; } }); if (p.read_at) { p.read_at = now; } });
  d.platforms.forEach(function (p) { if (p.id === (pid || 'youtube')) { p.items = views.map(function (v, i) { return { title: 'v' + i, url: null, date: '2026-12-0' + (1 + (i % 3)) + 'T10:00:00+00:00', kind: 'فيديو', metrics: [{ label: 'مشاهدات', value: v }, { label: 'إعجابات', value: 0 }] }; }); } });
  return JSON.stringify(d);
}
async function run(views, pid) { fixture = mk(views, pid); var dom = await dump(U + '#/p/' + (pid || 'youtube')); return { dom: dom, li: items(dom).map(chipOf), t: text(dom) }; }
var U;
(async function () {
  await new Promise(function (r) { srv.listen(0, '127.0.0.1', r); }); U = 'http://127.0.0.1:' + srv.address().port + '/';
  /* A: [10,20,30,40,1000] median 30 mean 220: 10 and 20 below, 30 exactly on it (no chip), 40 and 1000 above. The mean would put 40 below. */
  var r = await run([10, 20, 30, 40, 1000]);
  chk(r.li.join('|') === 'dn:تحت المتوسط|dn:تحت المتوسط||up:فوق المتوسط|up:فوق المتوسط', 'median 30 of [10,20,30,40,1000]: two below, the one on it silent, two above, in order (got: ' + r.li.join('|') + ')');
  chk(r.t.indexOf('المتوسط هنا هو الوسيط') >= 0 && r.t.indexOf('الوسيط 30 مشاهدة') >= 0, 'a note says the average is the median and states it (30) (got: ' + (/المتوسط هنا[^.]*\.[^.]*\./.exec(r.t) || [''])[0] + ')');
  var cc = /data-chipcolors="([^"]*)"/.exec(r.dom), col = cc ? JSON.parse(cc[1].replace(/&quot;/g, '"')) : {};
  chk(col.up === 'rgb(52, 211, 153)' && col.dn === 'rgb(169, 184, 208)', 'above is the green token and below is the grey token, never red (got up ' + col.up + ', below ' + col.dn + ')');
  /* B: even count [10,20,30,40] median 25: 30 is above (the upper middle value 30 would leave it silent) */
  r = await run([10, 20, 30, 40]);
  chk(r.li.join('|') === 'dn:تحت المتوسط|dn:تحت المتوسط|up:فوق المتوسط|up:فوق المتوسط' && r.t.indexOf('الوسيط 25 مشاهدة') >= 0, 'even count: median 25 splits [10,20] below and [30,40] above (got: ' + r.li.join('|') + ')');
  /* B2: listed out of order [40,1000,10,20,30]: median 30 (the unsorted middle would be 10): 10 and 20 below, 40 and 1000 above, 30 silent */
  r = await run([40, 1000, 10, 20, 30]);
  chk(r.li.join('|') === 'up:فوق المتوسط|up:فوق المتوسط|dn:تحت المتوسط|dn:تحت المتوسط|' && r.t.indexOf('الوسيط 30 مشاهدة') >= 0, 'the median sorts first for out-of-order videos (got: ' + r.li.join('|') + ')');
  /* B3: text views never reach the app (validate.js rejects them): no chips render */
  fixture = mk([10, '20', 30, 40]); var rx = await dump(U + '#/p/youtube');
  chk(rx.indexOf('class="vchip') < 0, 'views given as text are rejected upstream and no chip renders');
  /* G: exactly 3 videos is enough (4 would be too many); a half median: [62,63] even count gives 62.5, 63 is above it, 62 below, note says 62.5 */
  r = await run([10, 20, 30]);
  chk(r.li.join('|') === 'dn:تحت المتوسط||up:فوق المتوسط' && r.t.indexOf('الوسيط 20 مشاهدة') >= 0, 'exactly 3 videos get chips and the note (got: ' + r.li.join('|') + ')');
  r = await run([62, 63, 10, 500]);
  chk(r.li.join('|') === 'dn:تحت المتوسط|up:فوق المتوسط|dn:تحت المتوسط|up:فوق المتوسط' && r.t.indexOf('الوسيط 62.5 مشاهدة') >= 0, 'even count with a half median 62.5: 62 below, 63 above, note says 62.5 (got: ' + r.li.join('|') + ' / ' + (/الوسيط [^ ]* مشاهدة/.exec(r.t) || [''])[0] + ')');
  r = await run([62, 63, 64, 61]);
  chk(r.t.indexOf('الوسيط 62.5 مشاهدة') >= 0 && r.li.join('|') === 'dn:تحت المتوسط|up:فوق المتوسط|up:فوق المتوسط|dn:تحت المتوسط', 'half median 62.5 over [61,62,63,64]: note keeps the .5 (got: ' + r.li.join('|') + ')');
  /* C: two videos are too few: no chips and no note */
  r = await run([10, 500]);
  chk(r.li.every(function (x) { return x === ''; }) && r.t.indexOf('المتوسط هنا') < 0, 'with 2 videos there are no chips and no note (got: ' + r.li.join('|') + ')');
  /* D: a video without views is ignored in the median and gets no chip: [10, null, 20, 30, 40] has median 25 over 4 */
  r = await run([10, null, 20, 30, 40]);
  chk(r.li.join('|') === 'dn:تحت المتوسط||dn:تحت المتوسط|up:فوق المتوسط|up:فوق المتوسط' && r.t.indexOf('الوسيط 25 مشاهدة') >= 0, 'a video with no views is skipped, not counted as zero (got: ' + r.li.join('|') + ')');
  /* E: all equal: nothing is above or below */
  r = await run([50, 50, 50, 50]);
  chk(r.li.every(function (x) { return x === ''; }), 'videos all on the median get no chip (got: ' + r.li.join('|') + ')');
  /* F: facebook posts with the same viewed items stay silent, and the home page too */
  r = await run([10, 20, 30, 40, 1000], 'facebook');
  chk(r.li.every(function (x) { return x === ''; }) && r.t.indexOf('المتوسط هنا') < 0, 'the facebook detail page has no median chips or note');
  for (var pi = 0, ids = ['pinterest', 'blogger', 'trendradar_youtube']; pi < ids.length; pi++) {
    r = await run([10, 20, 30, 40, 1000], ids[pi]);
    chk(r.li.length >= 5 && r.li.every(function (x) { return x === ''; }) && r.t.indexOf('المتوسط هنا') < 0, ids[pi] + ' detail page with 5 videos has no chip and no note (got: ' + r.li.join('|') + ')');
  }
  fixture = mk([10, 20, 30, 40, 1000]); var home = await dump(U); chk(home.indexOf('class="vchip') < 0, 'the home page has no median chips');
  srv.close();
  console.log(fails ? 'medchip-test FAIL ' + fails + ' of ' + n : 'medchip-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
})();
