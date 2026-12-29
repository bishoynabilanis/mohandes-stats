/* Before/after (قبل وبعد) home section from history.json: per-platform first-vs-latest public follower reading with the signed change; a platform with readings on one day only is skipped; with no history.json the section hides and the app still renders. The 360/375/390/1280 layout case drives the page directly (no fixed-width iframe) and proves each width via window.innerWidth. Run: node tests/beforeafter-test.js   (BA_BAD=1..25 must FAIL; 7 removes both wrap guards, 8 removes the under-400px tightening, 9 hides the still-collecting rows, 10 rewords the still-collecting sentence, 11 flips the total-change sum, 12 hides the total line when every platform is flat, 13 sums absolute values, 14 badges the wrong rows, 15 lets the days line overflow into the trend line, 16 picks the smallest daily gain for the daily-jump line, 17 lets the daily-jump date split across lines, 18 lets a back-to-back fall render as a "+-5" gain, 19 flips the card-delta sign, 20 shows the low/high on flat rows too, 21 takes the high from the last reading, 22 takes the low from the last reading, 23 counts rows instead of days in the readings counter, 24 lets the day number and its month split across lines again, 25 drops the separator dot before the low/high, 26 brings back the stranded trailing dot (the dot shows and the low/high wraps off line one under 430px), 27 removes the counter's own-line rule so line two starts with a bare middot, 28 puts the counter breakpoint back at 385px so a full 45-day counter wraps with a leading dot at 386-395px, 29 moves it to 400px, 30 moves it to 440px, 31 ends the narrow-row tightening at 400px again, 32 warns one day early, 33 never warns, 35 lets the age unit split from its number, 34 measures the lateness from the first day instead of the last, 36 takes today in Los Angeles instead of Dubai, 37 takes the absolute day count so a future-dated newest day warns, 38 takes today in a zone far ahead of Dubai, 39 starts the weekly window at the first readings, 40 uses 6 readings, 41 uses 8 readings, 42 uses every reading, 43 sums absolute weekly changes, 44 chips flat rows too, 45 chips the all-time change instead of the weekly one, 46 shows the weekly line from 6 readings, 47 counts duplicate dates as separate days, 48 drops the separator dot before the weekly chip, 49 rewords the row chip as a calendar week, 50 demands 7 distinct dates inside the window so a duplicate reading hides the line, 51 removes the under-701px chip own-line rule so a wrapped chip line starts with a bare middot, 52 counts a lone in-window reading as a change, 53 shows the weekly line with nothing measured)
   Same real-render approach as render-test.js: the app runs in a 390px iframe in headless Chrome with fixture data.json/history.json; the page HTML is read back after it ran. */
'use strict';
var http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
var root = path.join(__dirname, '..'), bad = process.env.BA_BAD, fails = 0, n = 0;
var CHROME = process.env.CHROME || 'google-chrome';
/* This test talks to Chrome over the DevTools protocol with the global WebSocket, which Node only has from 22. The
   refresh workflow pins node-version: 22 for exactly this reason; without the check the whole file fails with six
   «WebSocket is not defined» lines that say nothing about the cause. */
if (typeof WebSocket === 'undefined') { console.log('beforeafter-test needs the global WebSocket (Node 22+); this Node is ' + process.version + '. The refresh workflow pins node-version: 22.'); process.exit(1); }
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var PROBE = "<script>setTimeout(function(){parent.postMessage(document.documentElement.outerHTML,'*');},2500);</script>";
function readApp(f) {
  var s = fs.readFileSync(path.join(root, f), 'utf8');
  if (f === 'app.js') {
    if (bad === '1') { s = s.replace('var ba = beforeAfterEl(d);', 'var ba = null;'); } /* section never renders */
    if (bad === '2') { s = s.replace('delta: pts[pts.length - 1].v - pts[0].v', 'delta: pts[0].v - pts[pts.length - 1].v'); } /* change sign flipped */
    if (bad === '3') { s = s.replace("dir: 'ltr', text: dtxt", "text: dtxt"); } /* sign flips in RTL again */
    if (bad === '4') { s = s.replace(".then(function () { if (state.data) { route(); } });", ";"); } /* race back: late history never renders */
    if (bad === '5') { s = s.replace('if (pts.length < 2) { return null; }', 'if (true) { return null; }'); } /* trend lines never render */
    if (bad === '6') { s = s.replace('H - 3 - (v - mn) / span * (H - 6)', '3 + (v - mn) / span * (H - 6)'); } /* trend line upside down */
    if (bad === '9') { s = s.replace("waits.push({ name: name0, date: pts[0].date }); return;", 'return;'); } /* one-day platforms vanish again */
    if (bad === '10') { s = s.replace('لسه بنجمّع القراءات اليومية - أول قراءة اتسجّلت ', 'لسه بنجمع القراءات - '); } /* the still-collecting sentence is reworded */
    if (bad === '11') { s = s.replace('a2 + r.delta', 'a2 - r.delta'); } /* the total-change sum is wrong */
    if (bad === '12') { s = s.replace('if (rows.length) {', 'if (rows.length && rows.some(function (r2) { return r2.delta !== 0; })) {'); } /* the total line hides when every platform is flat */
    if (bad === '13') { s = s.replace('a2 + r.delta', 'a2 + Math.abs(r.delta)'); } /* losses count as gains in the total */
    if (bad === '14') { s = s.replace('r.delta === maxDelta', 'r.delta !== maxDelta'); } /* the top-mover badge lands on the wrong rows */
    if (bad === '16') { s = s.replace('(!best || jump > best.jump)', '(!best || jump < best.jump)'); } /* the smallest daily gain wins the daily-jump line */
    if (bad === '18') { s = s.replace('jump > 0', 'jump !== 0'); } /* a back-to-back fall renders as a "+-5" gain (Sherif's mutant) */
    if (bad === '19') { s = s.replace('var cd = cpts[cpts.length - 1] - cpts[0];', 'var cd = cpts[0] - cpts[cpts.length - 1];'); } /* the card-delta sign flips */
    if (bad === '20') { s = s.replace('(mn2 !== mx2)', 'true'); } /* flat rows get a redundant low/high */
    if (bad === '21') { s = s.replace('mx2 = Math.max.apply(null, r.pts)', 'mx2 = r.last.v'); } /* the high comes from the last reading, the mid-period peak vanishes (Sherif's survivor) */
    if (bad === '22') { s = s.replace('mn2 = Math.min.apply(null, r.pts)', 'mn2 = r.last.v'); } /* the low comes from the last reading, the mid-period dip vanishes */
    if (bad === '32') { s = s.replace('lateDays > 2', 'lateDays > 1'); } /* the stale warning fires a day early */
    if (bad === '33') { s = s.replace('lateDays > 2', 'lateDays > 1e9'); } /* the stale warning never shows */
    if (bad === '34') { s = s.replace('Date.parse(lastDay)', 'Date.parse(hist.days[0].date)'); } /* lateness measured from the first reading instead of the newest */
    if (bad === '35') { s = s.replace("replace(/ /g, '\\u00A0')", "replace(/ /g, ' ')"); } /* the age unit can split from its number again (360px: the unit alone on line two) */
    if (bad === '36') { s = s.replace("timeZone: 'Asia/Dubai' }).format(new Date()); } catch (e) { todayDubai", "timeZone: 'America/Los_Angeles' }).format(new Date()); } catch (e) { todayDubai"); } /* today is read in Los Angeles: near Dubai midnight the warning fires a day late */
    if (bad === '38') { s = s.replace("timeZone: 'Asia/Dubai' }).format(new Date()); } catch (e) { todayDubai", "timeZone: 'Pacific/Kiritimati' }).format(new Date()); } catch (e) { todayDubai"); } /* today is read in a zone 10 hours ahead of Dubai: the warning fires a day early */
    if (bad === '37') { s = s.replace('Math.round((Date.parse(todayDubai) - Date.parse(lastDay)) / 86400000)', 'Math.abs(Math.round((Date.parse(todayDubai) - Date.parse(lastDay)) / 86400000))'); } /* a future-dated newest day counts as late */
    if (bad === '39') { s = s.replace('hist.days.slice(-7)', 'hist.days.slice(0, 7)'); } /* the weekly window is the first 7 readings */
    if (bad === '40') { s = s.replace('hist.days.slice(-7)', 'hist.days.slice(-6)'); } /* the weekly window is 6 readings */
    if (bad === '41') { s = s.replace('hist.days.slice(-7)', 'hist.days.slice(-8)'); } /* the weekly window is 8 readings */
    if (bad === '42') { s = s.replace('hist.days.slice(-7)', 'hist.days.slice(0)'); } /* the weekly window is every reading */
    if (bad === '43') { s = s.replace('wsum += r3.wdelta;', 'wsum += Math.abs(r3.wdelta);'); } /* a falling platform counts as a gain in the weekly total */
    if (bad === '44') { s = s.replace("r.wdelta !== 0) ? h('span', { class: 'baweekrow' }", "true) ? h('span', { class: 'baweekrow' }"); } /* flat rows get a weekly chip too */
    if (bad === '45') { s = s.replace('wp[wp.length - 1].v - wp[0].v : null', 'r3.delta : null'); } /* the weekly chip shows the all-time change */
    if (bad === '46') { s = s.replace('wn0 >= 7', 'wn0 >= 6'); } /* the weekly line shows from 6 readings */
    if (bad === '47') { s = s.replace('wn0 >= 7', 'hist.days.length >= 7'); } /* duplicate dates count as separate days */
    if (bad === '48') { s = s.replace("h('span', { class: 'basep wsep', text: '·' })", 'null'); } /* the weekly chip loses its separator dot */
    if (bad === '49') { s = s.replace("h('span', { text: 'آخر 7 قراءات: ' }), h('span', { class: 'badelta ' + (r.wdelta > 0 ? 'up' : 'down')", "h('span', { text: 'الأسبوع: ' }), h('span', { class: 'badelta ' + (r.wdelta > 0 ? 'up' : 'down')"); } /* the row chip claims a calendar week */
    if (bad === '50') { s = s.replace('var wwin = wn0 >= 7 ? hist.days.slice(-7) : null', 'var wwin = wn0 >= 7 && new Set(hist.days.slice(-7).map(function (q7) { return q7.date; })).size >= 7 ? hist.days.slice(-7) : null'); } /* a duplicate date inside the last 7 readings hides the line */
    if (bad === '52') { s = s.replace('wp.length >= 2', 'wp.length >= 1'); } /* a single reading inside the window counts as a weekly change */
    if (bad === '53') { s = s.replace('if (wmeasured > 0)', 'if (true)'); } /* the weekly line shows even when no platform was measured */
    if (bad === '23') { s = s.replace('fmt(hist.days.length)', 'fmt(rows.length)'); } /* the readings counter counts platform rows instead of days */
    if (bad === '24') { s = s.replace("return day(iso).replace(' ', '\\u00A0');", 'return day(iso);'); } /* the day number and its month split across lines again: the month drops alone on line two (Saif/Yasser's 360/375 wrap) */
    if (bad === '25') { s = s.replace("h('span', { class: 'basep', text: '·' })", 'null'); } /* the low/high sits on the dates' line with only a space again */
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
  if (f === 'style.css' && (bad === '7' || bad === '8' || bad === '15' || bad === '17' || bad === '26' || bad === '27' || bad === '28' || bad === '29' || bad === '30' || bad === '31' || bad === '51')) {
    body = String(body);
    var beforeCss = body;
    if (bad === '7') { /* Sherif's original bug returns: values may wrap, the name cannot yield its space, the small-screen tightening is gone */
      body = body.replace('@media (max-width: 430px) { .baspark { width: 40px; height: 15px; } .balist li { gap: 4px 6px; padding: 8px 10px; grid-template-columns: 1fr auto auto; } .badelta { min-width: 36px; padding: 0 6px; } .basparrow { grid-row: 2; grid-column: 3; justify-self: start; align-self: center; } .badays { grid-column: 1 / 3; grid-row: 2; } }', '');
      body = body.replace('.bavals { font-weight: 900; direction: ltr; white-space: nowrap; }', '.bavals { font-weight: 900; direction: ltr; }');
      body = body.replace('.baname { font-weight: 700; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }', '.baname { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }');
    }
    if (bad === '15') { body = body.replace('.badays { grid-column: 1 / -1; font-size: 14px; color: var(--mut); display: flex; flex-wrap: wrap; gap: 0 6px; align-items: baseline; }', '.badays { grid-column: 1 / -1; font-size: 14px; color: var(--mut); }'); } /* the days line overflows into the trend line again */
    if (bad === '8') { body = body.replace('@media (max-width: 430px) { .baspark { width: 40px; height: 15px; } .balist li { gap: 4px 6px; padding: 8px 10px; grid-template-columns: 1fr auto auto; } .badelta { min-width: 36px; padding: 0 6px; } .basparrow { grid-row: 2; grid-column: 3; justify-self: start; align-self: center; } .badays { grid-column: 1 / 3; grid-row: 2; } }', ''); } /* the small-screen tightening is gone */
    if (bad === '17') { body = body.replace('.bajday { white-space: nowrap; }', ''); } /* the daily-jump date splits across lines again */
    if (bad === '27') { body = body.replace('@media (max-width: 420px) { .bamdot { display: none; } .bamlast { display: block; } }', ''); } /* the counter's tail keeps its leading middot at the line break (Saif) */
    if (bad === '28') { body = body.replace('@media (max-width: 420px) { .bamdot', '@media (max-width: 385px) { .bamdot'); } /* the counter breakpoint drops back to 385px: a 45-day count with a two-digit day wraps with a leading dot at 386-395px (Saif) */
    if (bad === '29') { body = body.replace('@media (max-width: 420px) { .bamdot', '@media (max-width: 400px) { .bamdot'); } /* the counter breakpoint is 400px: 401-420px keeps the one-line counter with its dot (Sherif's surviving mutant) */
    if (bad === '30') { body = body.replace('@media (max-width: 420px) { .bamdot', '@media (max-width: 440px) { .bamdot'); } /* the counter breakpoint is 440px: 421-440px splits the counter early */
    if (bad === '31') { body = body.replace('@media (max-width: 430px) { .baspark', '@media (max-width: 400px) { .baspark'); } /* the narrow-row tightening stops at 400px again: 401-430px squeezes the platform name to a sliver with 4-digit values */
    if (bad === '26') { body = body.replace('@media (max-width: 430px) { .basep { display: none; } .barange { flex-basis: 100%; } }', ''); } /* the stranded trailing dot returns: the dot shows and the low/high wraps off line one (Yasser/Saif) */
    if (bad === '51') { body = body.replace('@media (max-width: 700px) { .baweekrow { flex-basis: 100%; } .wsep { display: none; } }', ''); } /* at 431-700px a wrapped weekly chip line starts with a bare middot */
    if (body === beforeCss) { res.writeHead(500); res.end('mutation ' + bad + ' did not apply'); return; }
  }
  if (f === 'index.html') { body = body.replace('</body>', PROBE + '</body>'); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(body);
});
var RAWNB = false;
function dumpOnce(url) {
  return new Promise(function (ok) {
    cp.execFile(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=500,1800', '--virtual-time-budget=6000', '--user-data-dir=' + require('./tmpdirs').mk('/tmp/ba-'), '--dump-dom', url], { maxBuffer: 20e6, timeout: 60000 }, function (e, out) {
      var m = /<textarea id="o">([\s\S]*?)<\/textarea>/.exec(out || ''); ok(m ? m[1].replace(/&amp;/g, '&').replace(/&nbsp;/g, RAWNB ? '\u00A0' : ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>') : ''); /* &amp; first: the textarea re-escapes the page's entities, so a real non-breaking space arrives as &amp;nbsp; */
    });
  });
}
/* Same empty-dump retry as bestday-test: a slow headless paint is not a missing section. */
function dump(url) {
  return dumpOnce(url).then(function (s) { return s || dumpOnce(url); });
}
function sec(dom) { var i = dom.indexOf('class="ba"'); if (i < 0) { return ''; } var j = dom.indexOf('</section>', i); return dom.slice(i, j); }
function cardH(dom, id) { var i = dom.indexOf('href="#/p/' + id + '"'); if (i < 0) { return ''; } var j = dom.indexOf('</a>', i); return dom.slice(i, j); }
(async function () {
  await new Promise(function (r) { srv.listen(0, '127.0.0.1', r); }); var port = srv.address().port, U = 'http://127.0.0.1:' + port + '/__w';
  var d = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8')), now = new Date().toISOString();
  d.updated_at = now; d.platforms.forEach(function (p) { if (p.read_at) { p.read_at = now; } p.metrics.forEach(function (m) { if (m.read_at) { m.read_at = now; } }); });
  fixture = JSON.stringify(d);
  /* four back-to-back days: youtube 39 -> 45 (a +6 one-day gain on 1 ديسمبر), tiktok 2 -> 3 (a smaller +1 one-day gain on 2 ديسمبر), instagram on one day only (still collecting), facebook flat */
  hist = JSON.stringify({ version: 1, days: [
    { date: '2026-11-30', counts: { 'youtube.subscribers': 39, 'tiktok.followers': 2, 'facebook.followers': 33 } },
    { date: '2026-12-01', counts: { 'youtube.subscribers': 45, 'facebook.followers': 33, 'instagram.followers': 0, 'tiktok.followers': 2 } },
    { date: '2026-12-02', counts: { 'youtube.subscribers': 45, 'facebook.followers': 33, 'tiktok.followers': 3 } },
    { date: '2026-12-03', counts: { 'youtube.subscribers': 45, 'facebook.followers': 33, 'tiktok.followers': 3 } }
  ] });
  var dom = await dump(U), s = sec(dom);
  chk(s.length > 100, 'the before/after section renders');
  chk(s.indexOf('قبل وبعد') >= 0, 'the section is titled قبل وبعد');
  var mM = /<p class="bameta">[\s\S]*?<\/p>/.exec(s);
  chk(!!mM, 'the section says how many daily readings it holds');
  chk(!!mM && mM[0].indexOf('القراءات اليومية المتسجّلة: 4') >= 0, 'the readings count is the number of days in history (4 in the fixture), not the platform rows (3)');
  chk(!!mM && mM[0].indexOf('آخرها 3 ديسمبر') >= 0, 'the meta line names the latest reading day');
  var seps = s.match(/class="basep"/g) || [], rngs = s.match(/class="barange"/g) || [];
  chk(rngs.length === 2 && seps.length === rngs.length, 'every low/high line is led by a separator dot (ranges: ' + rngs.length + ', separators: ' + seps.length + ')');
  chk(s.indexOf('<span class="basep">·</span><span class="barange">') >= 0, 'the separator dot sits right before the low/high, not somewhere else');
  chk(s.indexOf('39 → 45') >= 0 && s.indexOf('+6') >= 0, 'youtube row shows 39 → 45 with +6');
  chk(s.indexOf('badelta up') >= 0, 'a gain is marked up (green)');
  chk(s.indexOf('2 → 3') >= 0 && s.indexOf('+1') >= 0, 'tiktok row shows 2 → 3 with +1');
  chk(s.indexOf('badelta flat') >= 0, 'a flat platform is marked flat');
  var dchips = s.match(/<span class="badelta[^"]*"[^>]*>[^<]*<\/span>/g) || [];
  chk(dchips.length >= 3 && dchips.every(function (x) { return x.indexOf('dir="ltr"') >= 0; }), 'every change chip carries dir="ltr" so RTL never flips the sign (got ' + dchips.length + ' chips)');
  chk(dchips.length >= 3 && dchips.every(function (x) { var m = />([^<]*)<\/span>$/.exec(x); return m && (/^[+-]\d/.test(m[1]) || m[1] === '0'); }), 'every change text starts with its sign (+ or -), flat shows a bare 0');
  var tM = /<p class="batotal">[\s\S]*?<\/p>/.exec(s);
  chk(!!tM, 'the section opens with a total-change line');
  chk(!!tM && tM[0].indexOf('إجمالي التغيير من أول التسجيل') >= 0, 'the total-change line says what it sums and over what window');
  chk(!!tM && />إجمالي التغيير من أول التسجيل: <\/span><span class="badelta (up|down|flat)" dir="ltr">[+-]?[0-9,]+<\/span>/.test(tM[0]), 'the total-change line keeps its exact words and ltr signed chip structure');
  chk(!!tM && tM[0].indexOf('badelta up') >= 0 && tM[0].indexOf('>+7<') >= 0, 'the total is the sum of the platform changes (+6 youtube +1 tiktok +0 facebook = +7), marked up');
  chk(!!tM && /<span class="badelta[^"]*" dir="ltr">/.test(tM[0]), 'the total chip carries dir="ltr" so RTL never flips its sign');
  var bAll = s.match(/class="babest"/g) || [];
  chk(bAll.length === 1, 'exactly one platform carries the top-mover badge (got ' + bAll.length + ')');
  var liAll = s.match(/<li[ >][\s\S]*?<\/li>/g) || [];
  var yRow = liAll.filter(function (x) { return x.indexOf('يوتيوب') >= 0; })[0] || '';
  chk(yRow.indexOf('babest') >= 0 && yRow.indexOf('الأعلى نموًا') >= 0, 'the top mover (youtube +6, biggest gain) wears the الأعلى نموًا badge');
  var tRow = liAll.filter(function (x) { return x.indexOf('تيك توك') >= 0; })[0] || '';
  chk(tRow !== '' && tRow.indexOf('babest') < 0, 'a smaller gain (tiktok +1) gets no badge');
  var rng = s.match(/class="barange"/g) || [];
  chk(rng.length === 2, 'rows with real movement show their low/high: youtube and tiktok, not flat facebook (got ' + rng.length + ')');
  chk(yRow.indexOf('barange') >= 0 && yRow.indexOf('أقل 39 · أعلى 45') >= 0, 'the youtube row shows أقل 39 · أعلى 45');
  chk(tRow.indexOf('barange') >= 0 && tRow.indexOf('أقل 2 · أعلى 3') >= 0, 'the tiktok row shows أقل 2 · أعلى 3');
  var fRow = liAll.filter(function (x) { return x.indexOf('فيسبوك') >= 0; })[0] || '';
  chk(fRow !== '' && fRow.indexOf('barange') < 0, 'a flat row shows no low/high (its endpoints already say everything)');
  var jM = /<p class="bajump">[\s\S]*?<\/p>/.exec(s);
  chk(!!jM, 'the section names the biggest single-day gain');
  chk(!!jM && jM[0].indexOf('أكبر قفزة يومية: يوتيوب') >= 0, 'the daily-jump line names the platform with the biggest one-day gain (youtube +6, not tiktok\'s smaller +1)');
  chk(!!jM && /<span class="badelta up" dir="ltr">\+6<\/span>/.test(jM[0]), 'the daily-jump amount keeps its ltr signed chip (+6)');
  chk(!!jM && jM[0].indexOf('يوم 1 ديسمبر') >= 0, 'the daily-jump line says which day the gain landed (30 نوفمبر → 1 ديسمبر)');
  chk(!!jM && jM[0].indexOf('class="bajday"') >= 0, 'the daily-jump date is wrapped in the no-split guard');
  var wM = /<li class="bawait">[\s\S]*?<\/li>/.exec(s);
  chk(!!wM, 'a platform with one day of readings gets a still-collecting row instead of vanishing');
  chk(!!wM && wM[0].indexOf('إنستجرام') >= 0, 'the still-collecting row names the platform (instagram in the fixture)');
  chk(!!wM && wM[0].indexOf('لسه بنجمّع القراءات') >= 0, 'the still-collecting row says readings are still being collected');
  chk(!!wM && wM[0].indexOf('لسه بنجمّع القراءات اليومية - أول قراءة اتسجّلت 1 ديسمبر، والتغيير يظهر أول ما يكمل يومين.') >= 0, 'the still-collecting sentence is exact, word for word (Ibrahim: lock the copy)');
  chk(!!wM && wM[0].indexOf('ديسمبر') >= 0, 'the still-collecting row shows when the first reading landed');
  chk(!!wM && wM[0].indexOf('badelta') < 0 && wM[0].indexOf('baspark') < 0, 'the still-collecting row shows no change chip and no trend line (nothing to compare yet)');
  chk(s.indexOf('بنترست') < 0, 'a platform with no readings at all stays out (its card already says the number is waiting)');
  chk(wM && s.indexOf('bawait') > s.lastIndexOf('basparrow'), 'still-collecting rows come after the platforms that have a change');
  var cYt = cardH(dom, 'youtube');
  chk(cYt.indexOf('class="cdelta"') >= 0 && cYt.indexOf('badelta up') >= 0 && cYt.indexOf('>+6<') >= 0 && cYt.indexOf('من أول التسجيل') >= 0, 'the youtube card shows its +6 since the first reading');
  chk(/<span class="badelta up" dir="ltr">\+6<\/span><span> من أول التسجيل<\/span>/.test(cYt), 'the card delta keeps the ltr signed chip before the words');
  var cFb = cardH(dom, 'facebook');
  chk(cFb.indexOf('class="cdelta"') >= 0 && cFb.indexOf('ثابت من أول التسجيل') >= 0 && cFb.indexOf('badelta') < 0, 'a flat card says ثابت من أول التسجيل with no signed chip');
  chk(cardH(dom, 'tiktok').indexOf('>+1<') >= 0, 'the tiktok card shows its +1');
  var cIg = cardH(dom, 'instagram');
  chk(cIg.indexOf('ccollect') >= 0 && cIg.indexOf('لسه بنجمّع قراءات') >= 0 && cIg.indexOf('badelta') < 0 && cIg.indexOf('cspark') < 0, 'a platform with one day of readings gets the honest collecting line, no delta chip and no trend line');
  chk(cardH(dom, 'pinterest').indexOf('cdelta') < 0, 'a platform with no readings at all gets no card delta');
  /* guard: a waiting follower number gets no card delta even when history has readings (nothing to relate the change to) */
  var dW = JSON.parse(fixture); dW.platforms.forEach(function (p) { if (p.id === 'tiktok') { p.metrics.forEach(function (m) { if (m.key === 'followers') { m.state = 'waiting'; m.value = null; delete m.read_at; } }); } });
  fixture = JSON.stringify(dW);
  var domW = await dump(U);
  chk(cardH(domW, 'tiktok').indexOf('cdelta') < 0 && cardH(domW, 'youtube').indexOf('cdelta') >= 0, 'a waiting follower number gets no card delta, a healthy one keeps it');
  var dR = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8')); dR.updated_at = now; dR.platforms.forEach(function (p) { if (p.read_at) { p.read_at = now; } p.metrics.forEach(function (m) { if (m.read_at) { m.read_at = now; } }); }); fixture = JSON.stringify(dR);
  var polys = s.match(/<svg class="baspark[^"]*"[^>]*><polyline points="[^"]*"/g) || [];
  chk(polys.length === 3, 'every shown platform row has its trend line (got ' + polys.length + ')');
  var upM = /<svg class="baspark up"[^>]*><polyline points="([^"]*)"/.exec(s);
  chk(!!upM, 'a rising platform has a trend line marked up');
  if (upM) { var ys = upM[1].split(' ').map(function (p) { return parseFloat(p.split(',')[1]); }); chk(ys.length === 4 && ys[0] > ys[ys.length - 1], 'the rising line goes up on screen (first y ' + ys[0] + ' below last y ' + ys[ys.length - 1] + ')'); }
  var flatM = /<svg class="baspark flat"[^>]*><polyline points="([^"]*)"/.exec(s);
  chk(!!flatM, 'a flat platform has a trend line marked flat');
  if (flatM) { var fy = flatM[1].split(' ').map(function (p) { return parseFloat(p.split(',')[1]); }); chk(fy.every(function (y) { return y === 12; }), 'a flat number draws a level line, not a broken one'); }
  /* the race: history.json 1.5s late in real time - the section must appear once it arrives, not at the next poll */
  var DP2 = 9600 + Math.floor(Math.random() * 300), prof = require('./tmpdirs').mk('/tmp/bac-');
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
    var baThere = false, baRows = 0;
    for (var i5 = 0; i5 < 18 && !(baThere && baRows >= 3); i5++) { await new Promise(function (r) { setTimeout(r, 500); }); baThere = (await ev2("!!document.querySelector('.ba')")) === true; baRows = (await ev2("document.querySelectorAll('.ba .balist li').length")) || 0; } /* real time: data renders first, history lands ~1.5s in */
    kill2();
    chk(baThere === true, 'with history.json 1.5s late the before/after section appears after it arrives (no waiting for the next poll)');
    chk((baRows || 0) >= 3, 'the late-rendered section has its platform rows (got ' + baRows + ')');
  } catch (e) { kill2(); chk(false, 'the delayed-history case ran (' + e.message + ')'); }
  histDelay = 0;
  /* layout: 4-digit values at 360, 375, 390 and desktop - values stay on one line, nothing overflows (Sherif's wrap FAIL) */
  hist = JSON.stringify({ version: 1, days: [
    { date: '2026-11-30', counts: { 'youtube.subscribers': 1234, 'facebook.followers': 33, 'tiktok.followers': 2 } },
    { date: '2026-12-01', counts: { 'youtube.subscribers': 2400, 'facebook.followers': 33, 'tiktok.followers': 2 } },
    { date: '2026-12-03', counts: { 'youtube.subscribers': 5678, 'facebook.followers': 33, 'tiktok.followers': 2 } }
  ] });
  var DP3 = 9800 + Math.floor(Math.random() * 200), prof3 = require('./tmpdirs').mk('/tmp/baw-');
  var chrome3 = cp.spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=' + DP3, '--user-data-dir=' + prof3, 'about:blank'], { stdio: 'ignore', detached: true });
  function kill3() { try { process.kill(-chrome3.pid, 'SIGKILL'); } catch (e0) { /* gone */ } }
  try {
    var tab3 = null; for (var i3 = 0; i3 < 40 && !tab3; i3++) { await new Promise(function (r) { setTimeout(r, 250); }); try { var rr3 = await fetch('http://127.0.0.1:' + DP3 + '/json'); tab3 = (await rr3.json()).filter(function (x) { return x.type === 'page'; })[0]; } catch (e3) { /* not up */ } }
    var ws3 = new WebSocket(tab3.webSocketDebuggerUrl), mid3 = 0, pend3 = {};
    await new Promise(function (r) { ws3.onopen = r; });
    ws3.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend3[d.id]) { pend3[d.id](d); delete pend3[d.id]; } };
    function send3(method, params) { return new Promise(function (res) { var i = ++mid3; pend3[i] = res; ws3.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
    async function ev3(expr) { var r = await send3('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
    await send3('Page.enable');
    await send3('Page.navigate', { url: 'http://127.0.0.1:' + port + '/index.html' });
    var rowsUp = 0; for (var i4 = 0; i4 < 24 && rowsUp < 3; i4++) { await new Promise(function (r) { setTimeout(r, 250); }); rowsUp = (await ev3("document.querySelectorAll('.ba .balist li').length")) || 0; }
    chk(rowsUp >= 3, 'the 4-digit layout case rendered its rows (got ' + rowsUp + ')');
    var widths = [360, 375, 390, 414, 430, 1280];
    for (var wi = 0; wi < widths.length; wi++) {
      var w = widths[wi];
      await send3('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 1, mobile: w < 500 });
      await new Promise(function (r) { setTimeout(r, 400); });
      var mm = await ev3("(function(){var out={iw:window.innerWidth,rows:0,wrap:0,over:0,nameW:1e9,sparkW:1e9,ov:0,hasJump:0,wrappedJump:0};document.querySelectorAll('.ba .balist li').forEach(function(li){var v=li.querySelector('.bavals');if(!v){return;}out.rows++;var lh=parseFloat(getComputedStyle(v).lineHeight)||20;if(v.offsetHeight>lh*1.6){out.wrap++;}var nm=li.querySelector('.baname');if(nm&&nm.offsetWidth<out.nameW){out.nameW=nm.offsetWidth;}var sp=li.querySelector('.basparrow');if(sp&&sp.offsetWidth<out.sparkW){out.sparkW=sp.offsetWidth;}if(li.scrollWidth>li.clientWidth+2){out.over++;}var sp2=li.querySelector('.basparrow svg')||li.querySelector('.basparrow');var dt=li.querySelector('.badates');if(sp2&&dt){var r1=sp2.getBoundingClientRect(),r2=dt.getBoundingClientRect();if(r1.left<r2.right&&r2.left<r1.right&&r1.top<r2.bottom&&r2.top<r1.bottom){out.ov++;}}});var bj=document.querySelector('.ba .bajday');if(bj){out.hasJump=1;var bl=parseFloat(getComputedStyle(bj).lineHeight)||20;if(bj.offsetHeight>bl*1.6){out.wrappedJump=1;}}if(document.documentElement.scrollWidth>window.innerWidth+2){out.over+=100;}var bm=document.querySelector('.ba .bameta');out.metaNb=0;out.metaDot='';out.metaGap=-1;if(bm){if(bm.textContent.indexOf('\\u00A0')>=0){out.metaNb=1;}var bc=bm.querySelector('.bamcount'),bl2=bm.querySelector('.bamlast'),bd2=bm.querySelector('.bamdot');if(bc&&bl2&&bd2){out.metaDot=getComputedStyle(bd2).display;out.metaGap=Math.round(bl2.getBoundingClientRect().top-bc.getBoundingClientRect().top);}}out.sepOk=-1;var br=document.querySelector('.ba .barange');if(br){var bp=br.parentElement.querySelector('.basep'),bd=br.parentElement.querySelector('.badates');if(bp&&bd){var rr3=bd.getBoundingClientRect(),rr4=bp.getBoundingClientRect(),rr5=br.getBoundingClientRect();out.sepOk=(Math.abs(rr3.top-rr4.top)<3&&Math.abs(rr4.top-rr5.top)<3&&rr3.left>rr4.left&&rr4.left>rr5.left)?1:0;out.sepDisplay=getComputedStyle(bp).display;out.rangeTop=Math.round(rr5.top);out.datesTop=Math.round(rr3.top);}}return out;})()");
      chk(mm && mm.iw === w, 'the layout case really renders at ' + w + 'px (window.innerWidth = ' + (mm && mm.iw) + ', no fixed-width iframe)');
      chk(mm && mm.rows >= 3 && mm.wrap === 0, 'at ' + w + 'px with 4-digit values every value stays on one line (wrapped rows: ' + (mm && mm.wrap) + ')');
      chk(mm && mm.over === 0, 'at ' + w + 'px with 4-digit values no row and no page overflows horizontally (overflow count: ' + (mm && mm.over) + ')');
      chk(mm && mm.rows >= 3 && mm.nameW >= 40, 'at ' + w + 'px with 4-digit values the platform name stays readable, not truncated to a letter (narrowest name: ' + (mm && mm.nameW) + 'px)');
      chk(mm && mm.rows >= 3 && mm.sparkW > 0, 'at ' + w + 'px with 4-digit values the trend line stays visible (narrowest: ' + (mm && mm.sparkW) + 'px)');
      chk(mm && mm.ov === 0, 'at ' + w + 'px the days line (badge + dates) never overlaps the trend line (overlapping rows: ' + (mm && mm.ov) + ')');
      chk(mm && mm.hasJump === 1 && mm.wrappedJump === 0, 'at ' + w + 'px the daily-jump line renders and its date never splits across lines (wrapped: ' + (mm && mm.wrappedJump) + ')');
      chk(mm && mm.metaNb === 1, 'at ' + w + 'px the readings counter glues its day number to its month (non-breaking space present)');
      chk(mm && (w < 420 ? (mm.metaDot === 'none' && mm.metaGap > 10) : (mm.metaDot !== 'none' && mm.metaGap < 10)), 'at ' + w + 'px the counter ' + (w < 420 ? 'puts آخرها and its date on their own line with the dot hidden, so line two never starts with a bare middot' : 'stays on one line with its dot') + ' (dot display: ' + (mm && mm.metaDot) + ', line gap: ' + (mm && mm.metaGap) + ')');
      if (w === 1280) { chk(mm && mm.sepOk === 1, 'at 1280px the separator dot sits on one line between the dates and the low/high (sepOk: ' + (mm && mm.sepOk) + ')'); }
      if (w < 430) { chk(mm && mm.sepDisplay === 'none' && mm.rangeTop > mm.datesTop, 'at ' + w + 'px the separator dot hides and the low/high gets its own line, so no line ends with a stranded dot (display: ' + (mm && mm.sepDisplay) + ', range top: ' + (mm && mm.rangeTop) + ' vs dates top: ' + (mm && mm.datesTop) + ')'); }
    }
    kill3();
  } catch (e4) { kill3(); chk(false, 'the 4-digit layout case ran (' + e4.message + ')'); }
  /* worst case for the counter: 45 days (the history cap) ending on a two-digit day. At every width the counter is either one line or its tail sits on its own line with the dot hidden - never a wrapped line led by a bare dot (Saif: 386-395px). */
  var wdays = []; for (var wi2 = 0; wi2 < 45; wi2++) { wdays.push({ date: new Date(Date.UTC(2026, 10, 16 + wi2)).toISOString().slice(0, 10), counts: { 'youtube.subscribers': 39 + wi2, 'facebook.followers': 33, 'tiktok.followers': 2 + (wi2 >> 2) } }); }
  hist = JSON.stringify({ version: 1, days: wdays });
  var DP5 = 9800 + Math.floor(Math.random() * 200), prof5 = require('./tmpdirs').mk('/tmp/baw-');
  var chrome5 = cp.spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=' + DP5, '--user-data-dir=' + prof5, 'about:blank'], { stdio: 'ignore', detached: true });
  function kill5() { try { process.kill(-chrome5.pid, 'SIGKILL'); } catch (e0) { /* gone */ } }
  try {
    var tab5 = null; for (var i6 = 0; i6 < 40 && !tab5; i6++) { await new Promise(function (r) { setTimeout(r, 250); }); try { var rr5 = await fetch('http://127.0.0.1:' + DP5 + '/json'); tab5 = (await rr5.json()).filter(function (x) { return x.type === 'page'; })[0]; } catch (e3) { /* not up */ } }
    var ws5 = new WebSocket(tab5.webSocketDebuggerUrl), mid5 = 0, pend5 = {};
    await new Promise(function (r) { ws5.onopen = r; });
    ws5.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend5[d.id]) { pend5[d.id](d); delete pend5[d.id]; } };
    function send5(method, params) { return new Promise(function (res) { var i = ++mid5; pend5[i] = res; ws5.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
    async function ev5(expr) { var r = await send5('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
    await send5('Page.enable');
    await send5('Page.navigate', { url: 'http://127.0.0.1:' + port + '/index.html' });
    var up5 = 0; for (var i7 = 0; i7 < 24 && !up5; i7++) { await new Promise(function (r) { setTimeout(r, 250); }); up5 = (await ev5("document.querySelector('.ba .bameta .bamlast') ? 1 : 0")) || 0; }
    chk(up5 === 1, 'the 45-day counter case rendered');
    var ws6 = [360, 375, 386, 390, 395, 400, 405, 412, 419, 420, 421, 425, 430, 1280];
    for (var wj = 0; wj < ws6.length; wj++) {
      var w6 = ws6[wj];
      await send5('Emulation.setDeviceMetricsOverride', { width: w6, height: 844, deviceScaleFactor: 1, mobile: w6 < 500 });
      await new Promise(function (r) { setTimeout(r, 400); });
      var m6 = await ev5("(function(){var b=document.querySelector('.ba .bameta');var d=getComputedStyle(b.querySelector('.bamdot')).display;var lh=parseFloat(getComputedStyle(b).lineHeight)||20;var c=b.querySelector('.bamcount').getBoundingClientRect(),l=b.querySelector('.bamlast').getBoundingClientRect();return {iw:window.innerWidth,dot:d,h:b.getBoundingClientRect().height,lh:lh,gap:Math.round(l.top-c.top),lastH:l.height};})()");
      var oneLine = m6 && m6.h < m6.lh * 1.6, ownLine = m6 && m6.dot === 'none' && m6.gap > 10 && m6.lastH < m6.lh * 1.6;
      chk(m6 && m6.iw === w6 && (w6 <= 420 ? ownLine : (oneLine && m6.dot !== 'none')), 'at ' + w6 + 'px with 45 days and a two-digit day the counter tail owns a line with the dot hidden up to 420px and the counter is one line with its dot above 420px, so no width wraps with a leading dot and no width splits early (dot: ' + (m6 && m6.dot) + ', height: ' + (m6 && Math.round(m6.h)) + ', gap: ' + (m6 && m6.gap) + ')');
    }
    kill5();
  } catch (e5) { kill5(); chk(false, 'the 45-day counter case ran (' + e5.message + ')'); }
  /* stale-update warning: shown only when the newest history day is more than 2 days before today (Dubai). Fixtures are built relative to now so the test never ages out. */
  var dubaiToday = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Dubai' }).format(new Date());
  function daysAgo(n) { return new Date(Date.parse(dubaiToday) - n * 86400000).toISOString().slice(0, 10); }
  function staleHist(first, last) { return JSON.stringify({ version: 1, days: [ { date: daysAgo(first), counts: { 'youtube.subscribers': 39, 'facebook.followers': 33, 'tiktok.followers': 2 } }, { date: daysAgo(last), counts: { 'youtube.subscribers': 45, 'facebook.followers': 33, 'tiktok.followers': 3 } } ] }); }
  hist = staleHist(10, 3);
  var sSt = sec(await dump(U)), mSt = /<p class="bastale"[^>]*>[\s\S]*?<\/p>/.exec(sSt);
  chk(!!mSt && mSt[0].indexOf('التحديث اليومي متأخر: آخر قراءة من 3 أيام') >= 0, 'a newest reading 3 days old shows the late-update warning with its age (got: ' + (mSt && mSt[0].replace(/<[^>]*>/g, '|')) + ')');
  chk(!!mSt && mSt[0].indexOf('role="status"') >= 0, 'the warning is a status line so a screen reader hears it');
  RAWNB = true; var rawSt = /<p class="bastale"[^>]*>[\s\S]*?<\/p>/.exec(sec(await dump(U))); RAWNB = false;
  chk(!!rawSt && rawSt[0].indexOf('من\u00A03\u00A0أيام') >= 0, 'the age is glued with non-breaking spaces (من 3 أيام) so at 360px the unit never drops alone to line two');
  hist = staleHist(10, 2);
  chk(sec(await dump(U)).indexOf('bastale') < 0, 'a newest reading 2 days old is still on time, no warning');
  hist = staleHist(20, 0);
  chk(sec(await dump(U)).indexOf('bastale') < 0, 'a newest reading from today with an old first reading shows no warning (lateness is measured from the newest day)');
  hist = staleHist(30, 12);
  var mSt2 = /<p class="bastale"[^>]*>[\s\S]*?<\/p>/.exec(sec(await dump(U)));
  chk(!!mSt2 && mSt2[0].indexOf('آخر قراءة من 12 يوم<') >= 0, 'a 12-day-old newest reading says 12 يوم (plural form for 11+)');
  /* a newest day dated in the future (clock skew, a bad write) is not "late": silent. */
  hist = staleHist(10, -5);
  chk(sec(await dump(U)).indexOf('bastale') < 0, 'a newest reading dated 5 days in the future never shows the late-update warning');
  /* today is Dubai's date, not the browser zone's: a fixed clock near Dubai midnight, newest reading 2026-12-02. 2026-12-04T21:00Z is already Dec 5 in Dubai (3 days late, warn) but still Dec 4 in Los Angeles; 2026-12-04T12:00Z is Dec 4 in Dubai (2 days, silent) but already Dec 5 in Kiritimati. */
  async function clockCase(iso) {
    var DPc = 9800 + Math.floor(Math.random() * 200), profc = require('./tmpdirs').mk('/tmp/baw-');
    var chromec = cp.spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=' + DPc, '--user-data-dir=' + profc, 'about:blank'], { stdio: 'ignore', detached: true });
    function killc() { try { process.kill(-chromec.pid, 'SIGKILL'); } catch (e0) { /* gone */ } }
    try {
      var tabc = null; for (var ic = 0; ic < 40 && !tabc; ic++) { await new Promise(function (r) { setTimeout(r, 250); }); try { var rrc = await fetch('http://127.0.0.1:' + DPc + '/json'); tabc = (await rrc.json()).filter(function (x) { return x.type === 'page'; })[0]; } catch (e3) { /* not up */ } }
      var wsc = new WebSocket(tabc.webSocketDebuggerUrl), midc = 0, pendc = {};
      await new Promise(function (r) { wsc.onopen = r; });
      wsc.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pendc[d.id]) { pendc[d.id](d); delete pendc[d.id]; } };
      var sendc = function (method, params) { return new Promise(function (res) { var i = ++midc; pendc[i] = res; wsc.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); };
      await sendc('Page.enable');
      var shim = "(function(){var R=Date,F=R.parse('" + iso + "');function D(){if(arguments.length===0){return new R(F);}return new (Function.prototype.bind.apply(R,[null].concat([].slice.call(arguments))))();}D.now=function(){return F;};D.parse=R.parse;D.UTC=R.UTC;D.prototype=R.prototype;window.Date=D;})()";
      await sendc('Page.addScriptToEvaluateOnNewDocument', { source: shim });
      await sendc('Page.navigate', { url: 'http://127.0.0.1:' + port + '/index.html' });
      var got = ''; for (var ic2 = 0; ic2 < 24 && !got; ic2++) { await new Promise(function (r) { setTimeout(r, 250); }); var r2 = await sendc('Runtime.evaluate', { expression: "document.querySelector('.ba .bameta') ? (document.querySelector('.ba .bastale') ? document.querySelector('.ba .bastale').textContent : 'none') : ''", returnByValue: true }); got = (r2.result && r2.result.result && r2.result.result.value) || ''; }
      killc(); return got.replace(/\u00A0/g, ' ');
    } catch (ec) { killc(); return 'ERR ' + ec.message; }
  }
  hist = JSON.stringify({ version: 1, days: [ { date: '2026-11-25', counts: { 'youtube.subscribers': 39, 'facebook.followers': 33, 'tiktok.followers': 2 } }, { date: '2026-12-02', counts: { 'youtube.subscribers': 45, 'facebook.followers': 33, 'tiktok.followers': 3 } } ] });
  var cLate = await clockCase('2026-12-04T21:00:00Z'), cOk = await clockCase('2026-12-04T12:00:00Z');
  chk(cLate.indexOf('من 3 أيام') >= 0, 'at 01:00 Dubai time (still the previous day in Los Angeles) a reading from 3 Dubai-days ago warns (got: ' + cLate + ')');
  chk(cOk === 'none', 'at 16:00 Dubai time (already the next day far east) a reading from 2 Dubai-days ago stays silent (got: ' + cOk + ')');
  /* weekly trend: the last 7 readings, only from 7 distinct days. 9 consecutive days where first-7 / last-6 / last-7 / last-8 / all-9 each give a different youtube change (25 / 35 / 36 / 30 / 40) and total (26 / 38 / 39 / 33 / 43). */
  function wDay(i, yt, fb, tt) { var c = { 'youtube.subscribers': yt, 'tiktok.followers': tt, 'pinterest.followers': 1 }; if (fb !== null) { c['facebook.followers'] = fb; } return { date: '2026-11-' + (20 + i), counts: c }; }
  var wy = [100, 110, 104, 105, 120, 125, 125, 130, 140], wf = [null, null, null, 20, 20, 22, 22, 24, 25], wt = [9, 9, 9, 9, 8, 8, 8, 7, 7], wd9 = [];
  for (var wk = 0; wk < 9; wk++) { wd9.push(wDay(wk + 1, wy[wk], wf[wk], wt[wk])); }
  hist = JSON.stringify({ version: 1, days: wd9 });
  var sW = sec(await dump(U)), mW = /<p class="baweek">[\s\S]*?<\/p>/.exec(sW), liY = (sW.match(/<li[ >][\s\S]*?<\/li>/g) || []).filter(function (x) { return x.indexOf('يوتيوب') >= 0; })[0] || '', liF = (sW.match(/<li[ >][\s\S]*?<\/li>/g) || []).filter(function (x) { return x.indexOf('فيسبوك') >= 0; })[0] || '', liT = (sW.match(/<li[ >][\s\S]*?<\/li>/g) || []).filter(function (x) { return x.indexOf('تيك توك') >= 0; })[0] || '', liP = (sW.match(/<li[ >][\s\S]*?<\/li>/g) || []).filter(function (x) { return x.indexOf('بنترست') >= 0; })[0] || '';
  chk(!!mW && mW[0].indexOf('آخر 7 قراءات: ') >= 0, 'with 9 readings the section has a last-7-readings line');
  chk(!!mW && />\+39<\/span>/.test(mW[0]) && mW[0].indexOf('badelta up') >= 0, 'the weekly total is the sum of each platform over its last-7 window (+36 youtube, -2 tiktok, +5 facebook, 0 pinterest = +39), marked up (got: ' + (mW && mW[0].replace(/<[^>]*>/g, '|')) + ')');
  chk(!!mW && /<span class="badelta up" dir="ltr">\+39<\/span>/.test(mW[0]), 'the weekly chip is dir="ltr" so RTL never flips its sign');
  chk(!!mW && mW[0].indexOf('23 نوفمبر - 29 نوفمبر') >= 0, 'the weekly line names the real span of its 7 readings (23 to 29 نوفمبر)');
  chk(/class="baweekrow"[^>]*><span>آخر 7 قراءات: <\/span><span class="badelta up" dir="ltr">\+36</.test(liY), 'youtube wears its weekly +36 named آخر 7 قراءات, the readings it really covers (not the all-time +40)');
  chk(/class="baweekrow"[^>]*><span>آخر 7 قراءات: <\/span><span class="badelta up" dir="ltr">\+5</.test(liF), 'facebook, which only has readings from day 4, wears +5 measured inside the window');
  chk(/class="baweekrow"[^>]*><span>آخر 7 قراءات: <\/span><span class="badelta down" dir="ltr">-2</.test(liT), 'a falling platform wears a weekly -2 with class down and a real minus');
  chk(liP.indexOf('baweekrow') < 0, 'a platform flat all week wears no weekly chip');
  chk(/<span class="badates">[^<]*<\/span><span class="basep wsep">·<\/span><span class="baweekrow">/.test(liY), 'a separator dot leads the weekly chip, like the low/high dot');
  /* six days, or seven readings on only six distinct dates: no weekly line at all */
  hist = JSON.stringify({ version: 1, days: wd9.slice(0, 6) });
  chk(sec(await dump(U)).indexOf('baweek') < 0, 'six readings show no weekly line');
  var wdup = wd9.slice(0, 6); wdup.splice(3, 0, JSON.parse(JSON.stringify(wd9[2])));
  hist = JSON.stringify({ version: 1, days: wdup });
  chk(sec(await dump(U)).indexOf('baweek') < 0, 'seven readings on only six distinct dates show no weekly line');
  /* eight readings on seven distinct dates: the gate counts distinct days over the whole history, and the window keeps its 7 readings even with a repeated date inside (Saif) */
  var wdup2 = wd9.slice(0, 7); wdup2.splice(3, 0, JSON.parse(JSON.stringify(wd9[2])));
  hist = JSON.stringify({ version: 1, days: wdup2 });
  var mD = /<p class="baweek">[\s\S]*?<\/p>/.exec(sec(await dump(U)));
  chk(!!mD && mD[0].indexOf('>+16<') >= 0 && mD[0].indexOf('22 نوفمبر - 27 نوفمبر') >= 0, 'eight readings on seven distinct dates still show the weekly line, windowed by readings (+16 over 22 to 27 نوفمبر) (got: ' + (mD && mD[0].replace(/<[^>]*>/g, '|')) + ')');
  /* a gap: 7 readings spread over 13 days: the label states the real span, and every reading is inside the window */
  var wgap = ['01', '02', '03', '10', '11', '12', '13'].map(function (dd, gi) { return { date: '2026-11-' + dd, counts: { 'youtube.subscribers': 100 + gi * 5, 'facebook.followers': 33, 'tiktok.followers': 2 } }; });
  hist = JSON.stringify({ version: 1, days: wgap });
  var mG = /<p class="baweek">[\s\S]*?<\/p>/.exec(sec(await dump(U)));
  chk(!!mG && mG[0].indexOf('1 نوفمبر - 13 نوفمبر') >= 0 && mG[0].indexOf('>+30<') >= 0, 'seven readings over a 13-day gap are labelled with their real span and all count (+30) (got: ' + (mG && mG[0].replace(/<[^>]*>/g, '|')) + ')');
  /* every platform short inside the window: 9 days, the real history sits on the first 2 days, the last 7 entries hand each platform at most one reading (two collector runs land nothing) - the weekly line stays silent while the section renders (Sherif) */
  hist = JSON.stringify({ version: 1, days: [
    { date: '2026-11-21', counts: { 'youtube.subscribers': 100, 'facebook.followers': 30, 'instagram.followers': 10, 'tiktok.followers': 5, 'pinterest.followers': 1 } },
    { date: '2026-11-22', counts: { 'youtube.subscribers': 104, 'facebook.followers': 31, 'instagram.followers': 10, 'tiktok.followers': 5, 'pinterest.followers': 1 } },
    { date: '2026-11-23', counts: { 'youtube.subscribers': 109 } },
    { date: '2026-11-24', counts: { 'facebook.followers': 33 } },
    { date: '2026-11-25', counts: { 'tiktok.followers': 6 } },
    { date: '2026-11-26', counts: { 'instagram.followers': 12 } },
    { date: '2026-11-27', counts: { 'pinterest.followers': 3 } },
    { date: '2026-11-28', counts: {} },
    { date: '2026-11-29', counts: {} }
  ] });
  var sS = sec(await dump(U));
  chk(sS.indexOf('baweek') < 0 && sS.indexOf('balist') >= 0, 'with every platform under 2 readings inside the last-7 window the weekly line stays silent while the section still renders its rows');
  /* weekly chip layout: at 700px and under the chip owns a line with its dot hidden; above 700px it sits on the dates' line, led by its dot like the low/high (Yasser: no bare middot at a line start) */
  hist = JSON.stringify({ version: 1, days: wd9 });
  var DP7 = 9800 + Math.floor(Math.random() * 200), prof7 = require('./tmpdirs').mk('/tmp/baw-');
  var chrome7 = cp.spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=' + DP7, '--user-data-dir=' + prof7, 'about:blank'], { stdio: 'ignore', detached: true });
  function kill7() { try { process.kill(-chrome7.pid, 'SIGKILL'); } catch (e0) { /* gone */ } }
  try {
    var tab7 = null; for (var i8 = 0; i8 < 40 && !tab7; i8++) { await new Promise(function (r) { setTimeout(r, 250); }); try { var rr7 = await fetch('http://127.0.0.1:' + DP7 + '/json'); tab7 = (await rr7.json()).filter(function (x) { return x.type === 'page'; })[0]; } catch (e8) { /* not up */ } }
    var ws7 = new WebSocket(tab7.webSocketDebuggerUrl), mid7 = 0, pend7 = {};
    await new Promise(function (r) { ws7.onopen = r; });
    ws7.onmessage = function (m) { var d = JSON.parse(m.data); if (d.id && pend7[d.id]) { pend7[d.id](d); delete pend7[d.id]; } };
    function send7(method, params) { return new Promise(function (res) { var i = ++mid7; pend7[i] = res; ws7.send(JSON.stringify({ id: i, method: method, params: params || {} })); }); }
    async function ev7(expr) { var r = await send7('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; }
    await send7('Page.enable');
    await send7('Page.navigate', { url: 'http://127.0.0.1:' + port + '/index.html' });
    var up7 = 0; for (var i9 = 0; i9 < 24 && !up7; i9++) { await new Promise(function (r) { setTimeout(r, 250); }); up7 = (await ev7("document.querySelector('.ba .baweekrow') ? 1 : 0")) || 0; }
    chk(up7 === 1, 'the weekly-chip layout case rendered its chips');
    var ws8 = [360, 700, 701, 1280];
    for (var wq = 0; wq < ws8.length; wq++) {
      var w7 = ws8[wq];
      await send7('Emulation.setDeviceMetricsOverride', { width: w7, height: 844, deviceScaleFactor: 1, mobile: w7 < 500 });
      await new Promise(function (r) { setTimeout(r, 400); });
      var m7 = await ev7("(function(){var li=[].slice.call(document.querySelectorAll('.ba .balist li')).filter(function(x){return x.querySelector('.baweekrow');})[0];if(!li){return {chip:0};}var dt=li.querySelector('.badates').getBoundingClientRect(),ws9=li.querySelector('.wsep'),ch=li.querySelector('.baweekrow').getBoundingClientRect(),wr=ws9?ws9.getBoundingClientRect():null;return {chip:1,iw:window.innerWidth,disp:ws9?getComputedStyle(ws9).display:'missing',sameLine:Math.abs(ch.top-dt.top)<3,orderOk:wr?(dt.left>wr.left&&wr.left>ch.left):false};})()");
      chk(m7 && m7.chip === 1 && m7.iw === w7, 'the weekly-chip layout case really renders at ' + w7 + 'px (innerWidth: ' + (m7 && m7.iw) + ')');
      if (w7 <= 700) { chk(m7 && m7.disp === 'none' && !m7.sameLine, 'at ' + w7 + 'px the weekly chip owns a line with its dot hidden, so no line starts with a bare middot (dot: ' + (m7 && m7.disp) + ', same line as dates: ' + (m7 && m7.sameLine) + ')'); }
      else { chk(m7 && m7.disp !== 'none' && m7.sameLine && m7.orderOk, 'at ' + w7 + 'px the weekly chip sits on the dates line, led by its dot (dot: ' + (m7 && m7.disp) + ', same line: ' + (m7 && m7.sameLine) + ', ordered dates-dot-chip: ' + (m7 && m7.orderOk) + ')'); }
    }
    kill7();
  } catch (e9) { kill7(); chk(false, 'the weekly-chip layout case ran (' + e9.message + ')'); }
  /* mixed movers: one platform up, one down - the total nets them and a falling row shows a real minus */
  hist = JSON.stringify({ version: 1, days: [
    { date: '2026-11-30', counts: { 'youtube.subscribers': 100, 'facebook.followers': 50, 'tiktok.followers': 2 } },
    { date: '2026-12-03', counts: { 'youtube.subscribers': 110, 'facebook.followers': 46, 'tiktok.followers': 2 } }
  ] });
  var dom4 = await dump(U), s4 = sec(dom4);
  var tX = /<p class="batotal">[\s\S]*?<\/p>/.exec(s4);
  chk(!!tX && tX[0].indexOf('badelta up') >= 0 && tX[0].indexOf('>+6<') >= 0, 'with +10 and -4 the total nets to +6 marked up (got: ' + (tX && tX[0].replace(/<[^>]*>/g, '|')) + ')');
  chk(s4.indexOf('المتسجّلة: 2') >= 0 && s4.indexOf('آخرها 3 ديسمبر') >= 0, 'the readings counter follows the fixture window (2 days, last 3 ديسمبر)');
  var fM = /<span class="badelta down" dir="ltr">([^<]*)<\/span>/.exec(s4);
  chk(!!fM && fM[1] === '-4', 'a falling platform shows its loss as -4 with class down and dir="ltr" (got: ' + (fM && fM[1]) + ')');
  chk(!!fM && /^-\d/.test(fM[1] || ''), 'the loss chip starts with its minus sign, same as the gain chips start with + (Saif: sign stays put in RTL)');
  var bMix = s4.match(/class="babest"/g) || [];
  var liMix = (s4.match(/<li[ >][\s\S]*?<\/li>/g) || []).filter(function (x) { return x.indexOf('يوتيوب') >= 0; })[0] || '';
  chk(bMix.length === 1 && liMix.indexOf('babest') >= 0, 'with +10 and -4 only the rising platform wears the badge');
  var cFbX = cardH(dom4, 'facebook');
  chk(cFbX.indexOf('cdelta') >= 0 && cFbX.indexOf('badelta down') >= 0 && cFbX.indexOf('>-4<') >= 0, 'a falling card shows -4 with a down chip (symmetric with the gains)');
  chk(s4.indexOf('bajump') < 0, 'a gain spread over a 3-day gap is not a daily jump, so the daily-jump line stays out (the wording would lie)');
  /* everything down: the total is negative, marked down */
  hist = JSON.stringify({ version: 1, days: [
    { date: '2026-11-30', counts: { 'youtube.subscribers': 110, 'facebook.followers': 46, 'tiktok.followers': 2 } },
    { date: '2026-12-03', counts: { 'youtube.subscribers': 100, 'facebook.followers': 44, 'tiktok.followers': 2 } }
  ] });
  var dom5 = await dump(U), s5 = sec(dom5);
  var tD = /<p class="batotal">[\s\S]*?<\/p>/.exec(s5);
  chk(!!tD && tD[0].indexOf('badelta down') >= 0 && tD[0].indexOf('>-12<') >= 0, 'with -10 and -2 the total is -12 marked down (got: ' + (tD && tD[0].replace(/<[^>]*>/g, '|')) + ')');
  chk(!!tD && /<span class="badelta down" dir="ltr">-\d/.test(tD[0]), 'the negative total chip is dir="ltr" and starts with its minus');
  chk(s5.indexOf('babest') < 0, 'when every platform falls there is no top mover and no badge');
  chk(s5.indexOf('bajump') < 0, 'when every platform falls there is no daily-jump line');
  /* back-to-back falling days, no gain anywhere: no daily-jump line (a fall is never a قفزة) */
  hist = JSON.stringify({ version: 1, days: [
    { date: '2026-11-30', counts: { 'youtube.subscribers': 50, 'facebook.followers': 33, 'tiktok.followers': 2 } },
    { date: '2026-12-01', counts: { 'youtube.subscribers': 45, 'facebook.followers': 33, 'tiktok.followers': 2 } }
  ] });
  var dom6 = await dump(U), s6 = sec(dom6);
  var tB = /<p class="batotal">[\s\S]*?<\/p>/.exec(s6);
  chk(!!tB && tB[0].indexOf('badelta down') >= 0 && tB[0].indexOf('>-5<') >= 0, 'a back-to-back fall nets into the total as -5 marked down');
  chk(s6.indexOf('bajump') < 0, 'a back-to-back fall with no gain anywhere shows no daily-jump line (never "+-5")');
  /* every platform flat: the total line still renders, with a muted 0 (honest "nothing moved"), not hidden */
  hist = JSON.stringify({ version: 1, days: [
    { date: '2026-11-30', counts: { 'youtube.subscribers': 45, 'facebook.followers': 33, 'tiktok.followers': 2 } },
    { date: '2026-12-03', counts: { 'youtube.subscribers': 45, 'facebook.followers': 33, 'tiktok.followers': 2 } }
  ] });
  var dom3 = await dump(U), s3 = sec(dom3);
  var tF = /<p class="batotal">[\s\S]*?<\/p>/.exec(s3);
  chk(!!tF, 'with every platform flat the total-change line still renders');
  chk(!!tF && tF[0].indexOf('badelta flat') >= 0 && tF[0].indexOf('>0<') >= 0, 'the flat total shows a muted 0, not a hidden line');
  chk(!!tF && /<span class="badelta[^"]*" dir="ltr">/.test(tF[0]), 'the flat total chip keeps dir="ltr"');
  chk(s3.indexOf('babest') < 0, 'when every platform is flat there is no top mover and no badge');
  chk(s3.indexOf('bajump') < 0, 'when nothing moves there is no daily-jump line');
  /* mid-period dip: first and last match, but the platform fell and recovered - the delta chip alone would hide it (Sherif's gap) */
  hist = JSON.stringify({ version: 1, days: [
    { date: '2026-11-30', counts: { 'youtube.subscribers': 45, 'facebook.followers': 33, 'tiktok.followers': 2 } },
    { date: '2026-12-01', counts: { 'youtube.subscribers': 39, 'facebook.followers': 33, 'tiktok.followers': 2 } },
    { date: '2026-12-02', counts: { 'youtube.subscribers': 45, 'facebook.followers': 33, 'tiktok.followers': 2 } }
  ] });
  var dom7 = await dump(U), s7 = sec(dom7);
  var yRow7 = (s7.match(/<li[ >][\s\S]*?<\/li>/g) || []).filter(function (x) { return x.indexOf('يوتيوب') >= 0; })[0] || '';
  chk(yRow7.indexOf('badelta flat') >= 0 && yRow7.indexOf('>0<') >= 0, 'the dip row delta honestly says 0 (first and last really match)');
  chk(yRow7.indexOf('barange') >= 0 && yRow7.indexOf('أقل 39 · أعلى 45') >= 0, 'the low/high reveals the dip to 39 that the 0 delta hides');
  /* mid-period peak: 39 to 45 to 41 - the high is not the last reading */
  hist = JSON.stringify({ version: 1, days: [
    { date: '2026-11-30', counts: { 'youtube.subscribers': 39, 'facebook.followers': 33, 'tiktok.followers': 2 } },
    { date: '2026-12-01', counts: { 'youtube.subscribers': 45, 'facebook.followers': 33, 'tiktok.followers': 2 } },
    { date: '2026-12-02', counts: { 'youtube.subscribers': 41, 'facebook.followers': 33, 'tiktok.followers': 2 } }
  ] });
  var dom8 = await dump(U), s8 = sec(dom8);
  var yRow8 = (s8.match(/<li[ >][\s\S]*?<\/li>/g) || []).filter(function (x) { return x.indexOf('يوتيوب') >= 0; })[0] || '';
  chk(yRow8.indexOf('badelta up') >= 0 && yRow8.indexOf('>+2<') >= 0, 'the peak row delta honestly says +2 (39 to 41)');
  chk(yRow8.indexOf('barange') >= 0 && yRow8.indexOf('أقل 39 · أعلى 45') >= 0, 'the low/high keeps the mid-period peak of 45 even though the last reading is 41');
  hist = null; /* no history.json at all: the section hides, the app still renders */
  var dom2 = await dump(U), s2 = sec(dom2);
  chk(dom2.indexOf('مجموع المتابعين') >= 0, 'the app still renders without history.json');
  chk(dom2.indexOf('cdelta') < 0, 'no history: the cards show no delta chips');
  chk(s2.length === 0, 'no before/after section without history.json');
  srv.close();
  console.log(fails ? 'beforeafter-test FAIL ' + fails : 'beforeafter-test PASS ' + n + ' checks');
  process.exit(fails ? 1 : 0);
})().catch(function (e) { console.log('beforeafter-test FAIL: ' + e.message); process.exit(1); });
