/* العنوان اتغيّر؟ + الملف سليم؟ في كروم بعرض 390.
   الصفحة بتشتغل جوه iframe بعرض 390 بالظبط، والاختبار بيتأكد: كارت العنوان بيعرض التغيير الحقيقي بعنوانه القديم
   وتاريخي القراءتين، كارت الملف بيسّمّي اليوم المتكرر، والحالة النضيفة بتقول «مفيش تغيير» و«الملف سليم»، ومفيش
   سكرول أفقي ولا خط أصغر من 14 ولا عنصر طالع بره الشاشة.
   Run: node tests/titlehealth-browser-test.js   (TH_BAD=1..7 must each FAIL) */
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
let css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
const bad = process.env.TH_BAD;
function mustReplace(src, from, to, label) {
  if (src.indexOf(from) < 0) { throw new Error('TH_BAD=' + label + ' did not change app.js: the line it targets moved (' + from.slice(0, 60) + ')'); }
  return src.split(from).join(to);
}
const TC_LINE = "var tce = titleChangeEl(); if (tce) { frag.appendChild(tce); }";
const HL_LINE = "var hle = healthEl(); if (hle) { frag.appendChild(hle); }";
[TC_LINE, HL_LINE].forEach(l => { if (app.indexOf(l) < 0) { throw new Error('the line the browser test depends on moved: ' + l); } });
if (bad === '1') app = mustReplace(app, TC_LINE, '', '1');
if (bad === '2') app = mustReplace(app, HL_LINE, '', '2');
if (bad === '3') app = mustReplace(app, "li.appendChild(h('span', { class: 'tcold', dir: 'auto', text: 'كان: «' + v.from.title + '»' }));", '', '3');
if (bad === '4') app = mustReplace(app, "target: '_blank', dir: 'auto', text: v.to.title", "target: '_blank', dir: 'auto', text: v.from.title", '4');
if (bad === '5') app = mustReplace(app, "state.histState = okh ? 'ok' : 'bad';", "state.histState = okh ? 'ok' : 'error';", '5');
if (bad === '6') css += '\n.tccard .tcurl,.tccard .tcold{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n';
if (bad === '7') app = mustReplace(app, "(r.videos === 0 ? 'مفيش قراءات فيديو' : plural(r.videos, 'قراءة فيديو واحدة', 'قراءتين فيديو', 'قراءات فيديو', 'قراءة فيديو'))", "plural(r.videos, 'قراءة فيديو واحدة', 'قراءتين فيديو', 'قراءات فيديو', 'قراءة فيديو')", '7');

const V1 = 'https://www.youtube.com/shorts/aaaaaaaaaaa', V2 = 'https://www.youtube.com/shorts/bbbbbbbbbbb';
const T_OLD = 'الشفاط شغال بس مش بيسحب؟ اعرف السبب وطريقة التنضيف في البيت';
const T_NEW = 'الشفاط شغال بس مش بيسحب؟ اعرف السبب وطريقة الإصلاح من غير صنايعي';
function baseData() {
  const d = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8'));
  const yt = d.platforms.find(p => p.id === 'youtube');
  yt.metrics.find(m => m.key === 'subscribers').value = 48;
  yt.metrics.find(m => m.key === 'subscribers').read_at = new Date().toISOString();
  yt.items = [
    {title: T_NEW, url: V1, date: '2026-12-01T10:00:00+00:00', kind: 'فيديو', metrics: [{label: 'مشاهدات', value: 190}]},
    {title: 'تركيب اللمبة', url: V2, date: '2026-12-02T10:00:00+00:00', kind: 'فيديو', metrics: [{label: 'مشاهدات', value: 53}]}
  ];
  return d;
}
const DATES = Array.from({length: 8}, (_, i) => '2026-12-' + String(i + 1).padStart(2, '0'));
/* يوم ٣ اتكرر في الملف، وفيديو ١ اتغيّر عنوانه بين يوم ٢ ويوم ٤. */
function changedHist() {
  const days = DATES.map((date, i) => ({date, counts: {'youtube.subscribers': 40 + i}, videos: {[V1]: {t: i < 3 ? T_OLD : T_NEW, v: 10 + i}, [V2]: {t: 'تركيب اللمبة', v: 5 + i}}}));
  days.push({date: '2026-12-03', counts: {'youtube.subscribers': 42}, videos: {}});
  return JSON.stringify({version: 1, days});
}
function cleanHist() {
  return JSON.stringify({version: 1, days: DATES.map((date, i) => ({date, counts: {'youtube.subscribers': 40 + i}, videos: {[V1]: {t: 'نفس العنوان', v: 10 + i}}}))});
}
function setup(dataJson, histJson) {
  window.fetch = url => Promise.resolve(new Response(url.startsWith('history.json?') ? histJson : dataJson));
}
async function probe(kind) {
  const V1 = 'https://www.youtube.com/shorts/aaaaaaaaaaa';
  const T_OLD = 'الشفاط شغال بس مش بيسحب؟ اعرف السبب وطريقة التنضيف في البيت';
  const T_NEW = 'الشفاط شغال بس مش بيسحب؟ اعرف السبب وطريقة الإصلاح من غير صنايعي';
  const one = s => document.querySelector(s), all = s => Array.from(document.querySelectorAll(s));
  const pause = () => new Promise(r => setTimeout(r, 20));
  function check(ok, label) { if (!ok) throw new Error(label); }
  async function until(ok, label) { for (let i = 0; i < 80; i++) { if (ok()) return; await pause(); } throw new Error(label); }
  check(window.innerWidth === 390, 'the page really ran at 390px (saw ' + window.innerWidth + ')');
  await until(() => one('.card'), 'home view drawn');
  if (kind === 'bad') {
    /* ملف وصل بس شكله مش مطابق: الكارت لازم يظهر ويقول كده، مش يختفي. */
    await until(() => one('.hlcard'), 'the health card is drawn for a malformed file');
    const badHl = one('.hlcard');
    check(/مش مطابق للشكل المتوقع/.test(badHl.textContent), 'a malformed file is named, not hidden (saw ' + badHl.textContent.slice(0, 80) + ')');
    check(!/مش قادرين نقرا/.test(badHl.textContent), 'a delivered-but-malformed file is not reported as unreadable');
    check(!one('.tccard'), 'the title card stays away when the readings cannot be read');
    check(badHl.scrollWidth <= badHl.clientWidth + 1, 'the health card does not scroll sideways');
    return 'PASS';
  }
  await until(() => one('.tccard') && one('.hlcard'), 'both cards drawn');
  const tc = one('.tccard'), hl = one('.hlcard');
  if (kind === 'empty') {
    check(/مفيش قراءات فيديو/.test(hl.textContent), 'no per-video readings is said in words, not «0 قراءات فيديو» (saw ' + hl.textContent.slice(0, 120) + ')');
    check(!/0 قراءات/.test(hl.textContent), 'a zero count is never printed as a plural');
    check(/الملف سليم/.test(hl.textContent), 'a file with no video readings is still a clean file');
    return 'PASS';
  }
  if (kind === 'changed') {
    const items = all('.tcitem');
    check(items.length === 1, 'one real title change is listed (saw ' + items.length + ')');
    check(items[0].querySelector('.tcurl').getAttribute('href') === V1, 'the row links to the real video');
    const newEl = items[0].querySelector('.tcurl'), oldEl = items[0].querySelector('.tcold');
    check(newEl.textContent.trim() === T_NEW, 'the whole new title is in the link (saw "' + newEl.textContent.trim() + '")');
    check(oldEl.textContent.indexOf(T_OLD) >= 0, 'the whole old title is in the row (saw "' + oldEl.textContent.trim() + '")');
    [newEl, oldEl].forEach(e => {
      check(e.scrollWidth <= e.clientWidth + 1, 'the title is not cut off sideways: ' + e.className + ' (' + e.scrollWidth + ' > ' + e.clientWidth + ')');
      check(e.scrollHeight <= e.clientHeight + 1, 'the title is not cut off vertically: ' + e.className + ' (' + e.scrollHeight + ' > ' + e.clientHeight + ')');
    });
    check(/ديسمبر/.test(items[0].querySelector('.tcwhen').textContent), 'both reading dates are named');
    check(/ملاحظة من سجلاتنا/.test(tc.textContent), 'the card says the change is an observation, not a cause');
    check(!/سبب/.test(tc.querySelector('.tcnote').textContent.replace('مش دليل إنه سبب حاجة في المشاهدات', '')), 'the card note makes no claim that the change caused anything');
    const hlTxt = hl.textContent;
    check(/مشكل/.test(hlTxt), 'the health card counts the problems (saw ' + hlTxt.slice(0, 60) + ')');
    check(/يوم متكرر/.test(hlTxt), 'the health card names the repeated day');
    check(all('.hlitem').length >= 1, 'the health card lists the failing row');
  } else {
    check(!all('.tcitem').length, 'no title rows when nothing changed');
    check(/مفيش عنوان اتغيّر/.test(tc.textContent), 'the title card says nothing changed (saw ' + tc.textContent.slice(0, 80) + ')');
    check(/فيديو واحد عنده قراءتين بعنوان/.test(tc.textContent), 'one comparable video is written as one, not «1 فيديو» (saw ' + tc.textContent.slice(0, 120) + ')');
    check(/الملف سليم/.test(hl.textContent), 'the health card says the file is clean (saw ' + hl.textContent.slice(0, 80) + ')');
    check(/8 قراءات فيديو/.test(hl.textContent), 'eight per-video readings use the 3-10 plural (saw ' + hl.textContent.slice(0, 120) + ')');
    check(!all('.hlitem').length, 'no problem rows in a clean file');
  }
  [tc, hl].forEach(card => {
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
    '<iframe src="/app.html?case=' + encodeURIComponent(kind) + '" style="border:0;width:' + WIDTH + 'px;height:2600px;display:block"></iframe>' +
    '<textarea id="o"></textarea><script>addEventListener("message", function (e) { document.getElementById("o").textContent = String(e.data); });</script></body></html>';
}
async function run(kind, data, hist) {
  const inner = innerHtml(kind, data, hist);
  const server = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    if (u === '/') { res.writeHead(200, {'content-type': 'text/html; charset=utf-8'}); res.end(outerHtml(kind)); }
    else if (u === '/app.html') { res.writeHead(200, {'content-type': 'text/html; charset=utf-8'}); res.end(inner); }
    else if (Object.hasOwn(files, u)) { res.writeHead(200, {'content-type': files[u]}); res.end(u === '/app.js' ? app : (u === '/style.css' ? css : fs.readFileSync(path.join(root, u)))); }
    else { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    const {stdout} = await promisify(execFile)(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--virtual-time-budget=8000', '--window-size=500,2600', '--user-data-dir=' + require('./tmpdirs').mk('/tmp/th-'), '--dump-dom', url], {timeout: 30000, maxBuffer: 8e6});
    const m = /<textarea id="o">([^<]*)<\/textarea>/.exec(stdout);
    const result = m ? m[1] : '';
    assert.equal(result, 'PASS', kind + ': ' + (result || 'no result from the page'));
    console.log('PASS (' + kind + ')');
  } finally { server.close(); }
}
(async () => {
  await run('changed', JSON.stringify(baseData()), changedHist());
  await run('clean', JSON.stringify(baseData()), cleanHist());
  await run('bad', JSON.stringify(baseData()), JSON.stringify({version: 1, days: 'nope'}));
  await run('empty', JSON.stringify(baseData()), JSON.stringify({version: 1, days: DATES.map((date, i) => ({date, counts: {'youtube.subscribers': 40 + i}}))}));
  console.log('titlehealth-browser-test PASS 4 cases');
})().catch(e => { console.error(e.message || e); process.exitCode = 1; });
