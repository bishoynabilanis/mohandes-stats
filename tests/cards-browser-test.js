/* الكارتين الجداد (شكل الزيادة اليومية + الفيديوهات على المحور الزمني) في كروم بعرض 390.
   الصفحة بتشتغل جوه iframe بعرض 390 بالظبط، والاختبار بيتأكد: الكارتين بيظهروا بالأرقام الحقيقية،
   الأعمدة/المستطيلات على قد البيانات، مفيش سكرول أفقي ولا عنصر طالع بره الشاشة، ومفيش خط أصغر من 14،
   وفي أول التسجيل الكارتين بيقولوا "لسه بدري" بدل ما يرسموا شكل من يومين.
   Run: node tests/cards-browser-test.js   (CARDS_BAD=1..4 must each FAIL) */
'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const root = path.join(__dirname, '..');
const files = {'/style.css': 'text/css', '/validate.js': 'text/javascript', '/app.js': 'text/javascript', '/4-kufi-regular.woff': 'font/woff', '/5-kufi-bold.woff': 'font/woff'};
const WIDTH = 390;
let app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const bad = process.env.CARDS_BAD;
/* كل وضع "باد" لازم يلاقي السطر اللي بيستهدفه، وإلا الاختبار نفسه يفشل بدل ما يعدّي PASS من غير ما يختبر حاجة. */
function mustReplace(src, from, to, label) {
  if (src.indexOf(from) < 0) { throw new Error('CARDS_BAD=' + label + ' did not change app.js: the line it targets moved (' + from.slice(0, 60) + ')'); }
  return src.split(from).join(to);
}
const HISTO_LINE = 'var hse = histoEl(); if (hse) { frag.appendChild(hse); }';
const TL_LINE = 'var tle = timelineEl(d); if (tle) { frag.appendChild(tle); }';
[HISTO_LINE, TL_LINE].forEach(l => { if (app.indexOf(l) < 0) { throw new Error('the line the browser test depends on moved: ' + l); } });
if (bad === '1') app = mustReplace(app, HISTO_LINE, '', '1');
if (bad === '2') app = mustReplace(app, TL_LINE, '', '2');
if (bad === '3') app = mustReplace(app, "if (r.waiting) {\n      sec.appendChild(h('p', { class: 'histowait'", "if (false) {\n      sec.appendChild(h('p', { class: 'histowait'", '3');
/* 4: the old bug — the full ISO publish timestamp concatenated onto a date-only string, so the range renders blank. */
if (bad === '4') app = mustReplace(app, "function dayOf(v) { return dayNb(String(v).slice(0, 10) + 'T12:00:00+04:00'); }", "function dayOf(v) { return dayNb(v + 'T12:00:00+04:00'); }", '4');

/* فيديوهات يوتيوب بأيام نشر حقيقية: كل واحد ليه قراءتين على الأقل في أول أسبوع. */
const V1 = 'https://www.youtube.com/shorts/aaaaaaaaaaa', V2 = 'https://www.youtube.com/shorts/bbbbbbbbbbb', V3 = 'https://www.youtube.com/shorts/ccccccccccc';
function baseData() {
  const d = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8'));
  const yt = d.platforms.find(p => p.id === 'youtube');
  yt.metrics.find(m => m.key === 'subscribers').value = 48;
  yt.metrics.find(m => m.key === 'subscribers').read_at = new Date().toISOString();
  yt.items = [
    {title: 'فيديو أول', url: V1, date: '2026-12-05T10:00:00+00:00', kind: 'فيديو', metrics: [{label: 'مشاهدات', value: 190}]},
    {title: 'فيديو تاني', url: V2, date: '2026-12-07T10:00:00+00:00', kind: 'فيديو', metrics: [{label: 'مشاهدات', value: 53}]},
    {title: 'فيديو تالت', url: V3, date: '2026-12-09T10:00:00+00:00', kind: 'فيديو', metrics: [{label: 'مشاهدات', value: 46}]}
  ];
  return d;
}
/* 16 يوم متسجلين على يومين ورا بعض: الزيادة اليومية معروفة (الأغلب +1، ويومين +2)، والفيديوهات بتزيد في أول أسبوع بس. */
const DATES = Array.from({length: 16}, (_, i) => '2026-12-' + String(i + 1).padStart(2, '0'));
const SUBS = [40, 41, 42, 43, 45, 46, 47, 48, 49, 51, 52, 53, 54, 55, 56, 57];
function fullHist() {
  return JSON.stringify({version: 1, days: DATES.map((date, i) => {
    const e = {date, counts: {'youtube.subscribers': SUBS[i]}};
    const vids = {};
    /* كل فيديو بيتقرا مرتين جوه أول أسبوع من نشره: الأول +90، التاني +8، التالت +7. */
    if (i === 4) { vids[V1] = {t: 'فيديو أول', v: 100}; }
    if (i === 5) { vids[V1] = {t: 'فيديو أول', v: 190}; }
    if (i === 6) { vids[V2] = {t: 'فيديو تاني', v: 45}; }
    if (i === 7) { vids[V2] = {t: 'فيديو تاني', v: 53}; }
    if (i === 8) { vids[V3] = {t: 'فيديو تالت', v: 39}; }
    if (i === 9) { vids[V3] = {t: 'فيديو تالت', v: 46}; }
    if (Object.keys(vids).length) { e.videos = vids; }
    return e;
  })});
}
/* خمس أيام بس: الكارتين لسه بدري. */
function earlyHist() {
  return JSON.stringify({version: 1, days: DATES.slice(0, 5).map((date, i) => ({date, counts: {'youtube.subscribers': 40 + i}, videos: i < 2 ? {[V1]: {t: 'فيديو أول', v: 10 + i}} : {}}))});
}
function setup(dataJson, histJson) {
  window.fetch = url => Promise.resolve(new Response(url.startsWith('history.json?') ? histJson : dataJson));
}
async function probe(kind) {
  const one = s => document.querySelector(s), all = s => Array.from(document.querySelectorAll(s));
  const pause = () => new Promise(r => setTimeout(r, 20));
  function check(ok, label) { if (!ok) throw new Error(label); }
  async function until(ok, label) { for (let i = 0; i < 80; i++) { if (ok()) return; await pause(); } throw new Error(label); }
  check(window.innerWidth === 390, 'the page really ran at 390px (saw ' + window.innerWidth + ')');
  await until(() => one('.card'), 'home view drawn');
  const histo = one('.histocard'), tl = one('.tlcard');
  if (kind === 'nodates') {
    check(!tl, 'the timeline hides when no video has a publish date');
    await until(() => histo, 'histogram card still drawn without video dates');
    check(all('.histobars li').length === 4, 'the histogram is unaffected by the missing video dates');
    return 'PASS';
  }
  else { await until(() => tl, 'timeline card drawn'); }
  if (kind === 'early') {
    await until(() => histo, 'histogram card drawn');
    check(!histo.querySelector('.histobars'), 'the histogram draws no bars before 14 recorded days');
    check(/لسه بنجمّع الأيام/.test(histo.textContent) && /يوم/.test(histo.textContent), 'the histogram says it is still collecting, with the real count');
    check(!tl.querySelector('.tlsvg'), 'the timeline draws no chart before 3 measured videos');
    check(/لسه بدري/.test(tl.textContent) && /اتقاس/.test(tl.textContent), 'the timeline says it is early with the real count');
    [histo, tl].forEach(c => { check(c.scrollWidth <= c.clientWidth + 1, 'the waiting card does not scroll sideways'); });
    return 'PASS';
  }
  await until(() => histo, 'histogram card drawn');
  /* شكل الزيادة اليومية: 4 خانات، 13 يوم +1 و2 يوم +2، والوسيط +1، والأيام المتسجلة 15 (الزيادة بين 16 يوم). */
  const bars = all('.histobars li');
  check(bars.length === 4, 'the histogram draws four buckets (saw ' + bars.length + ')');
  const nums = bars.map(b => b.querySelector('.histon').textContent);
  check(nums.join(',') === '13,2,0,0', 'the bucket counts are the real daily gains (saw ' + nums.join(',') + ')');
  const labs = bars.map(b => b.querySelector('.histolab').textContent);
  check(labs[0] === '0-1' && labs[1] === '2-3' && labs[2] === '4-6' && labs[3] === '7+', 'the buckets are labelled by gain (saw ' + labs.join(',') + ')');
  const meta = histo.querySelector('.histometa').textContent;
  check(/الوسيط/.test(meta) && /15 يوم متسجّل/.test(meta), 'the histogram names the median and the 15 recorded days (saw ' + meta.slice(0, 60) + ')');
  const fills = all('.histofill').map(f => f.getBoundingClientRect().height);
  check(fills[0] > fills[1] && fills[1] > 0 && fills[2] === 0 && fills[3] === 0, 'bar heights follow the counts (saw ' + fills.map(Math.round).join(',') + ')');
  /* الفيديوهات على المحور: 3 نقط، الأعلى 90، والأعلى مكتوب تحت أعمدة الرسم. */
  const rects = all('.tlsvg rect');
  check(rects.length === 3, 'the timeline draws one bar per measured video (saw ' + rects.length + ')');
  const hs = rects.map(r => r.getBoundingClientRect().height);
  check(hs[0] > hs[1] && hs[1] > hs[2], 'the bars are ordered by the views each video gained (saw ' + hs.map(Math.round).join(',') + ')');
  check(/الأعلى/.test(tl.textContent) && /90/.test(tl.textContent), 'the top video is named with its real views');
  check(!/بيانات ناقصة/.test(tl.textContent), 'no missing-data note when every video has two in-week readings');
  check(/3 فيديو/.test(tl.querySelector('.tlmeta').textContent), 'the card counts the three videos');
  /* المدى لازم يطلع بتواريخ حقيقية: نقاط المحور بتيجي بتوقيت نشر كامل (ISO)، ولو اتقصّش غلط السطر بيطلع فاضي. */
  const metaTxt = tl.querySelector('.tlmeta').textContent;
  const range = (metaTxt.match(/المدى:[^·]*/) || [''])[0];
  check(/\d/.test(range) && /ديسمبر/.test(range), 'the range line shows the real publish dates (saw "' + range.trim() + '")');
  check(!/المدى:\s*[-–]/.test(range), 'the range line is not blank');
  const aria = tl.querySelector('.tlsvg').getAttribute('aria-label');
  check(/فيديو من .*\d.* لـ.*\d/.test(aria), 'the chart label carries both dates (saw "' + aria.slice(0, 60) + '")');
  const href = tl.querySelector('.tltitle').getAttribute('href');
  check(href === 'https://www.youtube.com/shorts/aaaaaaaaaaa', 'the top video links to the real video (saw ' + href + ')');
  /* 390px: مفيش سكرول أفقي جوه الكارتين، مفيش عنصر طالع بره الشاشة، ومفيش خط أصغر من 14. */
  [histo, tl].forEach(card => {
    check(card.scrollWidth <= card.clientWidth + 1, 'the card does not scroll sideways: ' + card.className);
    all('.' + card.className.split(' ')[0] + ' *').forEach(e => {
      const b = e.getBoundingClientRect();
      if (b.width) { check(b.left >= -1 && b.right <= window.innerWidth + 1, 'element stays on screen: ' + (e.getAttribute('class') || e.tagName)); }
      if (!e.children.length && e.textContent.trim() && e.namespaceURI !== 'http://www.w3.org/2000/svg') { check(parseFloat(getComputedStyle(e).fontSize) >= 14, 'text is at least 14px: ' + (e.getAttribute('class') || e.tagName)); }
    });
  });
  return 'PASS';
}
function innerHtml(kind, dataJson, histJson) {
  const start = '<script>(' + setup.toString() + ')(' + [dataJson, histJson].map(s => JSON.stringify(s).replaceAll('<', '\\u003c')).join(',') + ')</script>';
  const end = '<script>(' + probe.toString() + ')(' + JSON.stringify(kind) + ').then(r => parent.postMessage(r, "*"), e => parent.postMessage("FAIL: " + e.message, "*"));</script>';
  return fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('<script src="app.js">', start + '<script src="app.js">').replace('</body>', end + '</body>');
}
function outerHtml(kind) {
  return '<!doctype html><html><body style="margin:0;background:#222">' +
    '<iframe src="/app.html?case=' + encodeURIComponent(kind) + '" style="border:0;width:' + WIDTH + 'px;height:2400px;display:block"></iframe>' +
    '<textarea id="o"></textarea><script>addEventListener("message", function (e) { document.getElementById("o").textContent = String(e.data); });</script></body></html>';
}
async function run(kind, data, hist) {
  const inner = innerHtml(kind, data, hist);
  const server = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    if (u === '/') { res.writeHead(200, {'content-type': 'text/html; charset=utf-8'}); res.end(outerHtml(kind)); }
    else if (u === '/app.html') { res.writeHead(200, {'content-type': 'text/html; charset=utf-8'}); res.end(inner); }
    else if (Object.hasOwn(files, u)) { res.writeHead(200, {'content-type': files[u]}); res.end(u === '/app.js' ? app : fs.readFileSync(path.join(root, u))); }
    else { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    const {stdout} = await promisify(execFile)(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--virtual-time-budget=8000', '--window-size=500,2400', '--user-data-dir=' + require('./tmpdirs').mk('/tmp/cards-'), '--dump-dom', url], {timeout: 30000, maxBuffer: 8e6});
    const m = /<textarea id="o">([^<]*)<\/textarea>/.exec(stdout);
    const result = m ? m[1] : '';
    assert.equal(result, 'PASS', kind + ': ' + (result || 'no result from the page'));
    console.log('PASS (' + kind + ')');
  } finally { server.close(); }
}
(async () => {
  await run('full', JSON.stringify(baseData()), fullHist());
  await run('early', JSON.stringify(baseData()), earlyHist());
  const nodates = baseData();
  nodates.platforms.find(p => p.id === 'youtube').items.forEach(it => { delete it.date; });
  await run('nodates', JSON.stringify(nodates), fullHist());
  console.log('cards-browser-test PASS 3 cases');
})().catch(e => { console.error(e.message || e); process.exitCode = 1; });
