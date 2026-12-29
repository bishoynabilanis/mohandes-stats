/* Best weekday to post (أحسن يوم للنشر) on the YouTube detail page: the weekday (Dubai time) whose videos have the highest MEDIAN views, compared only when every day that has videos has at least 2 and there are at least 2 such days; otherwise "لسه بدري". Other platforms never show it. Run: node tests/bestday-test.js   (BD_BAD=1..17 must FAIL; 1 uses the mean, 2 the max, 3 lets one-video days compare, 4 demands 3 videos a day, 5 reads weekdays in UTC, 6 picks the lowest day, 7 drops tied days after the first, 8 compares a single day, 9 rounds the median down, 10 counts days instead of videos, 11 shows it on every platform, 12 never says لسه بدري, 13 takes the upper middle value as the median of an even count, 14 counts every listed item instead of the compared ones, 15 lets undated items in, 16 lets view-less or null-views items in, 17 takes the middle of the list as listed instead of sorting; text views cannot reach the app because validate.js rejects them) */
'use strict';
var http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
var root = path.join(__dirname, '..'), bad = process.env.BD_BAD, fails = 0, n = 0, CHROME = process.env.CHROME || 'google-chrome';
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff': 'font/woff', '.png': 'image/png' };
var fixture = null;
function readApp(f) {
  var s = fs.readFileSync(path.join(root, f), 'utf8');
  if (f === 'app.js' && bad) {
    var before = s;
    if (bad === '1') { s = s.replace('var md = median(by[k]);', 'var md = by[k].reduce(function (a, b) { return a + b; }, 0) / by[k].length;'); }
    if (bad === '2') { s = s.replace('var md = median(by[k]);', 'var md = Math.max.apply(null, by[k]);'); }
    if (bad === '3') { s = s.replace('by[k].length >= 2; });', 'by[k].length >= 1; });'); }
    if (bad === '4') { s = s.replace('by[k].length >= 2; });', 'by[k].length >= 3; });'); }
    if (bad === '5') { s = s.replace("{ weekday: 'short', timeZone: 'Asia/Dubai' }", "{ weekday: 'short', timeZone: 'UTC' }"); }
    if (bad === '6') { s = s.replace('if (md > top)', 'if (top < 0 || md < top)'); }
    if (bad === '7') { s = s.replace('else if (md === top) { win.push(k); }', ''); }
    if (bad === '8') { s = s.replace('days.length >= 2 &&', 'days.length >= 1 &&'); }
    if (bad === '9') { s = s.replace('Math.round(top)', 'Math.floor(top)'); }
    if (bad === '10') { s = s.replace("'بنقارن ' + total +", "'بنقارن ' + days.length +"); }
    if (bad === '11') { s = s.replace("p.id !== 'youtube' ||", ''); }
    if (bad === '12') { s = s.replace("if (!ready) { return h(", "if (!ready) { return null; } if (false) { return h("); }
    if (bad === '14') { s = s.replace("' فيديو (اللي", "' فيديو (اللي").replace("'بنقارن ' + total +", "'بنقارن ' + p.items.length +"); }
    if (bad === '15') { s = s.replace('!isFinite(t) || mv === null', 'mv === null'); }
    if (bad === '16') { s = s.replace('!isFinite(t) || mv === null', '!isFinite(t)'); }
    if (bad === '17') { s = s.replace('var b = a.slice().sort(function (x, y) { return x - y; }), m', 'var b = a.slice(), m'); }
    if (bad === '13') { s = s.replace('(b[m - 1] + b[m]) / 2', 'b[m]'); }
    if (s === before) { throw new Error('mutation ' + bad + ' did not apply'); }
  }
  return s;
}
var srv = http.createServer(function (q, res) {
  var u = q.url.split('?')[0]; if (u === '/') { u = '/index.html'; }
  if (u === '/__w') { res.writeHead(200, { 'content-type': MIME['.html'] }); res.end('<!doctype html><body style="margin:0"><iframe src="/' + decodeURIComponent(q.url.split('?h=')[1] || '') + '" style="border:0;width:390px;height:1800px"></iframe><textarea id="o"></textarea><script>addEventListener("message",function(e){document.getElementById("o").textContent=e.data;});</script></body>'); return; }
  if (u === '/data.json') { res.writeHead(200, { 'content-type': MIME['.json'] }); res.end(fixture); return; }
  var f = u.slice(1), full = path.join(root, f);
  if (!fs.existsSync(full) || f.indexOf('..') >= 0) { res.writeHead(404); res.end(); return; }
  var body = f === 'app.js' ? readApp(f) : fs.readFileSync(full);
  if (f === 'index.html') { body = String(body).replace('</body>', "<script>setTimeout(function(){parent.postMessage(document.documentElement.outerHTML,'*');},2500);</script></body>"); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(body);
});
function dumpOnce(url) {
  var hi = url.indexOf('#'), w = url.slice(0, url.indexOf('/', 8) + 1) + '__w?h=' + encodeURIComponent(hi < 0 ? '' : url.slice(hi));
  return new Promise(function (ok) {
    cp.execFile(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=500,1800', '--virtual-time-budget=6000', '--user-data-dir=' + require('./tmpdirs').mk('/tmp/bd-'), '--dump-dom', w], { maxBuffer: 20e6, timeout: 60000 }, function (e, out) {
      var m = /<textarea id="o">([\s\S]*?)<\/textarea>/.exec(out || ''); ok(m ? m[1].replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '');
    });
  });
}
/* A headless Chrome that is slow to paint hands back an empty textarea, which reads as "the page has no
   best-day line" and fails an assertion that is really about the line's text (run 52500897496: bestday-test
   reported an empty got for a page that renders it). Retry the same page once; a page that is genuinely
   empty still comes back empty, so the assertion stays as strict as it was. */
function dump(url) {
  return dumpOnce(url).then(function (s) { return s || dumpOnce(url); });
}
function text(dom) { return dom.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').replace(/\u00a0/g, ' '); }
function bd(dom) { var m = /<p class="bestday[^"]*">[\s\S]*?<\/p>/.exec(dom); return m ? m[0] : ''; }
/* items: [[ISO utc date, views], ...] on the youtube platform; fresh read stamps keep the page in its normal state */
function mk(items, pid) {
  var d = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8')), now = new Date().toISOString();
  d.updated_at = now; d.platforms.forEach(function (p) { (p.metrics || []).forEach(function (m) { if (m.read_at) { m.read_at = now; } }); if (p.read_at) { p.read_at = now; } });
  d.platforms.forEach(function (p) { if (p.id === (pid || 'youtube')) { p.items = items.map(function (x, i) { if (x.raw) { return x.raw; } return { title: 'v' + i, url: null, date: x[0], kind: 'فيديو', metrics: [{ label: 'مشاهدات', value: x[1] }, { label: 'إعجابات', value: 0 }] }; }); } });
  return JSON.stringify(d);
}
var MON = '2026-11-30T10:00:00+00:00', TUE = '2026-12-01T10:00:00+00:00', WED = '2026-12-02T10:00:00+00:00', MON_LATE = '2026-11-29T21:00:00+00:00' /* Sunday in UTC, Monday 01:00 in Dubai */;
(async function () {
  await new Promise(function (r) { srv.listen(0, '127.0.0.1', r); }); var port = srv.address().port, U = 'http://127.0.0.1:' + port + '/';
  /* A: Monday [50,60,60] (one Dubai-Monday video is UTC Sunday), Tuesday [5,5,300], Wednesday [80,90]. Medians 60 / 5 / 85: Wednesday wins; the mean (103 Tuesday) and the max (300 Tuesday) pick Tuesday, the lowest median is Tuesday. 8 videos. */
  fixture = mk([[MON, 50], [MON, 60], [MON_LATE, 60], [TUE, 5], [TUE, 5], [TUE, 300], [WED, 80], [WED, 90]]);
  var dom = await dump(U + '#/p/youtube'), b = bd(dom), t = text(b);
  chk(/class="bestday"/.test(b), 'with 3 weekdays of 2+ videos the best-day line shows');
  chk(t.indexOf('الأربع') >= 0 && t.indexOf('التلات') < 0 && t.indexOf('الاتنين') < 0, 'the best day is Wednesday, the highest median, not Tuesday (mean and max) (got: ' + t + ')');
  chk(t.indexOf('وسيط 85 مشاهدة للفيديو') >= 0, 'it states the median 85 per video (got: ' + t + ')');
  chk(t.indexOf('بنقارن 8 فيديو (اللي ليها تاريخ ومشاهدات)') >= 0 && t.indexOf(' من 8 فيديو') < 0, 'the count is worded as the videos compared (8), never as the winning day\'s count (got: ' + t + ')');
  chk(/<b>[^<]*أحسن يوم للنشر/.test(b), 'the line is titled أحسن يوم للنشر');
  /* A2: the same 8 plus three items that must not count: undated, no views metric, views null. N stays 8 and the winner stays Wednesday. */
  var junk = [{ raw: { title: 'u', url: null, date: null, kind: 'فيديو', metrics: [{ label: 'مشاهدات', value: 999 }] } }, { raw: { title: 'nv', url: null, date: TUE, kind: 'فيديو', metrics: [{ label: 'إعجابات', value: 3 }] } }, { raw: { title: 'nl', url: null, date: WED, kind: 'فيديو', metrics: [{ label: 'مشاهدات', value: null }] } }];
  fixture = mk([[MON, 50], [MON, 60], [MON_LATE, 60], [TUE, 5], [TUE, 5], [TUE, 300], [WED, 80], [WED, 90]].concat(junk));
  t = text(bd(await dump(U + '#/p/youtube')));
  chk(t.indexOf('بنقارن 8 فيديو') >= 0 && t.indexOf('الأربع') >= 0 && t.indexOf('وسيط 85 مشاهدة للفيديو') >= 0, 'undated, view-less and null-views items are left out: still 8 videos compared and Wednesday at 85 (got: ' + t + ')');
  /* B: a tie: Monday [40,60] and Tuesday [30,70] both median 50, Wednesday [10,10] */
  fixture = mk([[MON, 40], [MON, 60], [TUE, 30], [TUE, 70], [WED, 10], [WED, 10]]);
  t = text(bd(await dump(U + '#/p/youtube')));
  chk(t.indexOf('الاتنين و التلات') >= 0 && t.indexOf('الأربع') < 0 && t.indexOf('وسيط 50') >= 0, 'tied best days are both named (got: ' + t + ')');
  /* C: Wednesday has one huge video but only one: the line says لسه بدري and names no day */
  fixture = mk([[MON, 90], [MON, 95], [TUE, 10], [TUE, 10], [WED, 500]]);
  b = bd(await dump(U + '#/p/youtube')); t = text(b);
  chk(/bdwait/.test(b) && t.indexOf('لسه بدري') >= 0 && t.indexOf('الأربع') < 0 && t.indexOf('وسيط') < 0, 'a day with a single video blocks the comparison: لسه بدري and no day named (got: ' + t + ')');
  chk(t.indexOf('محتاجين فيديوهين على الأقل في كل يوم') >= 0, 'the wait line says what is needed');
  /* D: three videos on one weekday only: nothing to compare against */
  fixture = mk([[MON, 90], [MON, 95], [MON, 99]]);
  b = bd(await dump(U + '#/p/youtube')); t = text(b);
  chk(/bdwait/.test(b) && t.indexOf('لسه بدري') >= 0 && t.indexOf('الاتنين') < 0, 'one weekday alone is لسه بدري, never a winner (got: ' + t + ')');
  /* E: even count: Monday [41,42] median 41.5 shows 42, Tuesday [1,1] */
  fixture = mk([[MON, 41], [MON, 42], [TUE, 1], [TUE, 1]]);
  t = text(bd(await dump(U + '#/p/youtube')));
  chk(t.indexOf('الاتنين') >= 0 && t.indexOf('وسيط 42 مشاهدة للفيديو') >= 0 && t.indexOf('بنقارن 4 فيديو') >= 0, 'an even count uses the middle pair (41.5 shown as 42) (got: ' + t + ')');
  /* F: Monday [1,100], Tuesday [60,60]: the median of Monday is 50.5, Tuesday 60 wins; the upper middle value (100) would crown Monday */
  fixture = mk([[MON, 1], [MON, 100], [TUE, 60], [TUE, 60]]);
  t = text(bd(await dump(U + '#/p/youtube')));
  chk(t.indexOf('التلات') >= 0 && t.indexOf('الاتنين') < 0 && t.indexOf('وسيط 60') >= 0, 'an even count averages its two middle videos (Tuesday 60 beats Monday 50.5) (got: ' + t + ')');
  /* I: videos listed out of order: Monday [300,5,60] has median 60 (the unsorted middle would be 5), Tuesday [50,50] median 50: Monday wins */
  fixture = mk([[MON, 300], [MON, 5], [MON, 60], [TUE, 50], [TUE, 50]]);
  t = text(bd(await dump(U + '#/p/youtube')));
  chk(t.indexOf('الاتنين') >= 0 && t.indexOf('وسيط 60 مشاهدة للفيديو') >= 0, 'the median sorts first: Monday [300,5,60] is 60 and beats Tuesday 50 (got: ' + t + ')');
  /* J: text views never reach the app: validate.js rejects the data, so no best-day line renders */
  fixture = mk([[MON, 50], [MON, '60'], [TUE, 5], [TUE, 5]]);
  dom = await dump(U + '#/p/youtube');
  chk(bd(dom) === '', 'views given as text are rejected upstream and no best-day line renders');
  /* G: no dated videos at all: no line, and the page still renders */
  fixture = mk([]);
  dom = await dump(U + '#/p/youtube');
  chk(bd(dom) === '' && dom.indexOf('chead') >= 0, 'with no videos there is no best-day line and the detail page still renders');
  /* H: other platforms and the home page never show it (a facebook fixture with the same dated, viewed items must stay silent) */
  fixture = mk([[MON, 50], [MON, 60], [TUE, 5], [TUE, 5]], 'facebook');
  dom = await dump(U + '#/p/facebook'); chk(bd(dom) === '' && dom.indexOf('chead') >= 0, 'the facebook detail page has no best-day line');
  dom = await dump(U); chk(bd(dom) === '', 'the home page has no best-day line');
  srv.close();
  console.log(fails ? 'bestday-test FAIL ' + fails + ' of ' + n : 'bestday-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
})();
