/* اتحرك أكتر من العادة (badge on videos at 2x+ the channel median) and رحلة المشتركين (milestone card), real render in headless Chrome at 390px.
   Run: node tests/hotmiles-test.js   (HM_BAD=1..8 must FAIL; 1 uses 1.5x, 2 needs only 3 videos, 3 allows zero views, 4 needs strictly more than 2x, 5 badges other platforms, 6 shows the card with no history, 7 drops the honesty note, 8 paints the badge red) */
'use strict';
var http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
var root = path.join(__dirname, '..'), bad = process.env.HM_BAD, fails = 0, n = 0, CHROME = process.env.CHROME || 'google-chrome';
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff': 'font/woff', '.png': 'image/png' };
var fixture = null, hist = null;
function readApp(f) {
  var s = fs.readFileSync(path.join(root, f), 'utf8'), before = s;
  if (f === 'app.js' && bad) {
    if (bad === '1') { s = s.replace('HOT_FACTOR = 2', 'HOT_FACTOR = 1.5'); }
    if (bad === '2') { s = s.replace('HOT_MIN_VIDEOS = 5', 'HOT_MIN_VIDEOS = 3'); }
    if (bad === '3') { s = s.replace('n >= HOT_MIN_VIDEOS && vv > 0 &&', 'n >= HOT_MIN_VIDEOS &&'); }
    if (bad === '4') { s = s.replace('vv >= HOT_FACTOR * vmed', 'vv > HOT_FACTOR * vmed'); }
    if (bad === '6') { s = s.replace('if (!histOk(state.hist)) { return null; }\n    var s = window.StatsValidate.milestones', 'var s = window.StatsValidate.milestones(state.hist ? state.hist.days : [], \'youtube.subscribers\') || { current: 0, start: \'2026-12-01\', before: null, reached: [], next: 10, left: 10 }; if (false) {} var s0 = window.StatsValidate.milestones'); }
    if (bad === '7') { s = s.replace("h('p', { class: 'mnote'", "false && h('p', { class: 'mnote'"); }
  }
  if (f === 'style.css' && bad === '8') { s = s.replace('.item .row span.vchip.hot { color: var(--wait);', '.item .row span.vchip.hot { color: #ef4444;'); }
  if (bad === '5' && f === 'app.js') { s = s.replace("function viewMedian(p) {\n    if (p.id !== 'youtube' || !p.items)", "function viewMedian(p) {\n    if (!p.items)"); }
  if (bad && ((f === 'style.css') === (bad === '8')) && (f === 'app.js' || f === 'style.css') && s === before) { throw new Error('mutation ' + bad + ' did not apply'); }
  return s;
}
var srv = http.createServer(function (q, res) {
  var u = q.url.split('?')[0]; if (u === '/') { u = '/index.html'; }
  if (u === '/__w') { res.writeHead(200, { 'content-type': MIME['.html'] }); res.end('<!doctype html><body style="margin:0"><iframe src="/' + decodeURIComponent(q.url.split('?h=')[1] || '') + '" style="border:0;width:390px;height:1800px"></iframe><textarea id="o"></textarea><script>addEventListener("message",function(e){document.getElementById("o").textContent=e.data;});</script></body>'); return; }
  if (u === '/data.json') { res.writeHead(200, { 'content-type': MIME['.json'] }); res.end(fixture); return; }
  if (u === '/history.json') { if (hist === null) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME['.json'] }); res.end(hist); return; }
  var f = u.slice(1), full = path.join(root, f);
  if (!fs.existsSync(full) || f.indexOf('..') >= 0) { res.writeHead(404); res.end(); return; }
  var body = (f === 'app.js' || f === 'style.css') ? readApp(f) : fs.readFileSync(full);
  if (f === 'index.html') { body = String(body).replace('</body>', "<script>setTimeout(function(){var e=document.querySelector('.vchip.hot');document.documentElement.setAttribute('data-hotcolor',e?getComputedStyle(e).color:'');parent.postMessage(document.documentElement.outerHTML,'*');},2500);</script></body>"); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(body);
});
function dump(url) {
  var hi = url.indexOf('#'), w = url.slice(0, url.indexOf('/', 8) + 1) + '__w?h=' + encodeURIComponent(hi < 0 ? '' : url.slice(hi));
  return new Promise(function (ok) {
    cp.execFile(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=500,1800', '--virtual-time-budget=6000', '--user-data-dir=' + require('./tmpdirs').mk('/tmp/hm-'), '--dump-dom', w], { maxBuffer: 20e6, timeout: 60000 }, function (e, out) {
      var m = /<textarea id="o">([\s\S]*?)<\/textarea>/.exec(out || ''); ok(m ? m[1].replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '');
    });
  });
}
function text(dom) { return dom.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').replace(/\u00a0/g, ' '); }
function hotOf(dom) { return (dom.match(/<li class="item">[\s\S]*?<\/li>/g) || []).map(function (li) { return li.indexOf('vchip hot') >= 0 ? 'H' : '-'; }).join(''); }
function mk(views, pid) {
  var d = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8')), now = new Date().toISOString();
  d.updated_at = now; d.platforms.forEach(function (p) { (p.metrics || []).forEach(function (m) { if (m.read_at) { m.read_at = now; } }); if (p.read_at) { p.read_at = now; } });
  d.platforms.forEach(function (p) { if (p.id === (pid || 'youtube')) { p.items = views.map(function (v, i) { return { title: 'v' + i, url: null, date: '2026-12-0' + (1 + (i % 3)) + 'T10:00:00+00:00', kind: 'فيديو', metrics: [{ label: 'مشاهدات', value: v }, { label: 'إعجابات', value: 0 }] }; }); } });
  return JSON.stringify(d);
}
var U;
async function hot(views, pid) { fixture = mk(views, pid); hist = null; var dom = await dump(U + '#/p/' + (pid || 'youtube')); return { dom: dom, h: hotOf(dom) }; }
function H(days) { return JSON.stringify({ version: 1, days: days.map(function (x) { var c = {}; if (x[1] !== null) { c['youtube.subscribers'] = x[1]; } return { date: x[0], counts: c }; }) }); }
(async function () {
  await new Promise(function (r) { srv.listen(0, '127.0.0.1', r); }); U = 'http://127.0.0.1:' + srv.address().port + '/';
  var r = await hot([10, 20, 30, 60, 100]);   /* median 30: 60 is exactly 2x (badge), 100 badge, 30 and below none */
  chk(r.h === '--' + '-HH', 'median 30 of 5: exactly 2x (60) and 100 get the badge, the rest none (got ' + r.h + ')');
  chk(text(r.dom).indexOf('اتحرك أكتر من العادة') >= 0, 'badge wording shows');
  var col = /data-hotcolor="([^"]*)"/.exec(r.dom);
  chk(col && col[1] === 'rgb(251, 191, 36)', 'badge uses the amber token, never red (got ' + (col && col[1]) + ')');
  r = await hot([10, 20, 30, 59, 45]);        /* median 30: nothing reaches 60 */
  chk(r.h === '-----', 'just under 2x gets no badge (got ' + r.h + ')');
  r = await hot([10, 10, 10, 100]);           /* only 4 videos */
  chk(r.h === '----', 'fewer than 5 videos with views: no badge (got ' + r.h + ')');
  r = await hot([0, 0, 0, 0, 0]);
  chk(r.h === '-----', 'all zero views: no badge (got ' + r.h + ')');
  r = await hot([5, 5, 5, 5, 40], 'tiktok');
  chk(r.h === '-----', 'other platforms never show the badge (got ' + r.h + ')');
  /* milestone card */
  fixture = mk([10, 20, 30, 60, 100]);
  hist = H([['2026-11-30', 39], ['2026-12-01', 45], ['2026-12-02', 52], ['2026-12-05', 120]]);
  var dom = await dump(U), t = text(dom);
  chk(t.indexOf('رحلة المشتركين') >= 0 && t.indexOf('دلوقتي 120 مشترك') >= 0 && t.indexOf('باقي 880 على الألف مشترك') >= 0, 'card shows current 120 and 880 left to 1,000');
  chk(t.indexOf('25 مشترك أو أكتر: قبل ما نبدأ نسجّل') >= 0, 'milestone before the first reading is the honest "before we started recording" line');
  chk(/50 مشترك: اتسجّل يوم 2 ديسمبر/.test(t) && /100 مشترك: اتسجّل يوم 5 ديسمبر/.test(t), 'dated milestones show the first day seen (got ' + (/50 مشترك[^.]{0,40}/.exec(t) || [''])[0] + ')');
  chk(t.indexOf('250 مشترك: باقي 130') >= 0, 'the next milestone shows what is left');
  chk(t.indexOf('أول يوم قراءة عامة ظهر فيه الرقم') >= 0, 'the card says the date is the first reading day');
  hist = H([['2026-12-01', null]]); dom = await dump(U);
  chk(dom.indexOf('milescard') < 0, 'history with no usable reading hides the card');
  hist = null; dom = await dump(U);
  chk(dom.indexOf('milescard') < 0, 'missing history hides the card');
  console.log(fails ? 'hotmiles-test FAIL ' + fails + ' of ' + n : 'hotmiles-test PASS ' + n + ' checks'); srv.close(); process.exit(fails ? 1 : 0);
})();
