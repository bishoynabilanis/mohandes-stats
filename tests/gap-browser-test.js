/* الفرق بين المنصتين: رسم حقيقي في كروم.
   الصفحة بتشتغل جوه iframe بعرض 390 بالظبط (كروم مابيعملش نافذة أضيق من 500px، فالاختبار بيأكد العرض اللي الصفحة شافته فعلاً)،
   وبعدين بيتأكد: مفيش سكرول أفقي جوه الكارت، الخط 14 على الأقل، الجانبين ووقت قراءة كل واحد، الكارت بيتخبّى لما يبقى
   فيه منصة واحدة مقروءة، والقراءة القديمة مابتطلعش حكم "بيقرب/بيزيد".
   Run: node tests/gap-browser-test.js   (GAP_BROWSER_BAD=1..2 must each FAIL) */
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
const bad = process.env.GAP_BROWSER_BAD;
/* كل وضع "باد" لازم يلاقي السطر اللي بيستهدفه، وإلا الاختبار نفسه يفشل بدل ما يعدّي PASS من غير ما يختبر حاجة. */
function mustReplace(src, from, to, label) {
  if (src.indexOf(from) < 0) { throw new Error('GAP_BROWSER_BAD=' + label + ' did not change app.js: the line it targets moved (' + from.slice(0, 60) + ')'); }
  return src.split(from).join(to);
}
const STALE_LINE = "if (r.why === 'stale') {";
const WHEN_LINE = "box.appendChild(h('span', { class: 'gwhen' + (s.fresh ? '' : ' old') }, [h('span', { text: 'اتقرا ' }), h('span', { class: 'gtime', text: ago(s.read_at, now) })]));";
/* حتى في التشغيل العادي: لو السطور دي اتحركت، الاختبار يوقف بدل ما يبقى اختبار على كود تاني. */
[STALE_LINE, WHEN_LINE].forEach(l => { if (app.indexOf(l) < 0) { throw new Error('the line the browser test depends on moved: ' + l.slice(0, 60)); } });
if (bad === '1') app = mustReplace(app, STALE_LINE, 'if (false) {', '1');
if (bad === '2') app = mustReplace(app, WHEN_LINE, '', '2');
const NOW = new Date().toISOString();
function baseData() {
  const d = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8'));
  const get = id => d.platforms.find(p => p.id === id);
  const yt = get('youtube'), fb = get('facebook'), ig = get('instagram'), tt = get('tiktok'), pi = get('pinterest');
  yt.metrics.find(m => m.key === 'subscribers').value = 48;
  yt.metrics.find(m => m.key === 'subscribers').read_at = NOW;
  fb.metrics.find(m => m.key === 'followers').value = 34;
  fb.metrics.find(m => m.key === 'followers').read_at = NOW;
  ig.metrics.forEach(m => { m.state = 'waiting'; m.value = null; m.read_at = null; });
  tt.metrics.find(m => m.key === 'followers').value = 2;
  tt.metrics.find(m => m.key === 'followers').read_at = NOW;
  pi.metrics.find(m => m.key === 'followers').value = 1;
  pi.metrics.find(m => m.key === 'followers').read_at = NOW;
  return d;
}
const DATES = ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
const history = JSON.stringify({version: 1, days: DATES.map((d, i) => ({date: d, counts: {'youtube.subscribers': i === DATES.length - 1 ? 48 : 40, 'facebook.followers': i === DATES.length - 1 ? 34 : 32}}))});
function setup(dataJson, histJson) {
  window.fetch = url => Promise.resolve(new Response(url.startsWith('history.json?') ? histJson : dataJson));
}
async function probe(kind) {
  const one = s => document.querySelector(s), all = s => Array.from(document.querySelectorAll(s));
  const pause = () => new Promise(r => setTimeout(r, 20));
  function check(ok, label) { if (!ok) throw new Error(label); }
  async function until(ok, label) { for (let i = 0; i < 60; i++) { if (ok()) return; await pause(); } throw new Error(label); }
  /* العرض اللي الصفحة اشتغلت بيه فعلاً: كروم مابيعملش نافذة أضيق من 500px، فالـ iframe هو اللي بيعمل 390. */
  check(window.innerWidth === 390, 'the page really ran at 390px (saw ' + window.innerWidth + ')');
  await until(() => one('.card'), 'home view drawn');
  const gap = one('.gap');
  if (kind === 'single') { check(!gap, 'the card hides when only one platform has a reading'); return 'PASS'; }
  await until(() => gap, 'comparison card drawn');
  const sides = all('.gside');
  check(sides.length === 2, 'exactly two sides are shown');
  check(sides[0].querySelector('.gname').textContent === 'يوتيوب', 'the leading platform comes first');
  check(sides[0].querySelector('.gnum').textContent === '48', 'the leading number is real');
  check(sides[1].querySelector('.gname').textContent === 'فيسبوك', 'the second platform follows');
  check(sides[1].querySelector('.gnum').textContent === '34', 'the second number is real');
  check(!sides.some(s => s.querySelector('.gname').textContent === 'إنستجرام'), 'a waiting platform never appears as a side');
  check(gap.querySelector('.gapmid .gnum2') && gap.querySelector('.gapmid .gnum2').textContent === '14', 'the gap is the real difference');
  sides.forEach(s => { const w = s.querySelector('.gwhen'); check(w && /اتقرا/.test(w.textContent) && w.textContent.trim().length > 6, 'each side says when it was read'); });
  const trend = gap.querySelector('.gaptrend');
  check(trend && trend.textContent.trim().length > 0, 'the trend line is written');
  if (kind === 'full') {
    check(/الفرق بيزيد/.test(trend.textContent), 'fresh readings with a bigger gain on the leader say the gap is opening');
    check(/في آخر ٧ أيام مسجلة/.test(trend.textContent), 'the window is named as the 7 recorded days, like the code really does');
    check(!trend.classList.contains('warn'), 'a decided trend is not a warning');
    check(!/أقدم من يوم/.test(gap.textContent), 'no stale warning when both readings are fresh');
  } else if (kind === 'stale') {
    check(trend.classList.contains('warn'), 'an old reading turns the trend line into a warning');
    check(/أقدم من يوم/.test(trend.textContent), 'the warning names the old reading');
    check(!/بيقرب/.test(trend.textContent) && !/بيزيد/.test(trend.textContent), 'an old reading never produces a closing or opening claim');
    check(one('.gside .gwhen.old') && one('.gside .gstale'), 'the old side is marked under its own number');
  }
  /* 390px: مفيش سكرول أفقي جوه الكارت ولا عنصر طالع بره الشاشة، ومفيش خط أصغر من 14. */
  check(gap.scrollWidth <= gap.clientWidth + 1, 'the card does not scroll sideways');
  all('.gap *').forEach(e => {
    const b = e.getBoundingClientRect();
    if (b.width) { check(b.left >= -1 && b.right <= window.innerWidth + 1, 'element inside the card stays on screen: ' + (e.className || e.tagName)); }
    if (!e.children.length && e.textContent.trim()) { check(parseFloat(getComputedStyle(e).fontSize) >= 14, 'text is at least 14px: ' + (e.className || e.tagName)); }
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
    '<iframe src="/app.html?case=' + encodeURIComponent(kind) + '" style="border:0;width:' + WIDTH + 'px;height:1800px;display:block"></iframe>' +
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
    const {stdout} = await promisify(execFile)(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--virtual-time-budget=8000', '--window-size=500,1800', '--user-data-dir=' + require('./tmpdirs').mk('/tmp/gap-'), '--dump-dom', url], {timeout: 25000, maxBuffer: 8e6});
    const m = /<textarea id="o">([^<]*)<\/textarea>/.exec(stdout);
    const result = m ? m[1] : '';
    assert.equal(result, 'PASS', kind + ': ' + (result || 'no result from the page'));
    console.log('PASS (' + kind + ')');
  } finally { server.close(); }
}
(async () => {
  await run('full', JSON.stringify(baseData()), history);
  const single = baseData();
  ['facebook', 'instagram', 'tiktok', 'pinterest'].forEach(id => {
    const p = single.platforms.find(x => x.id === id);
    p.metrics.forEach(m => { if (m.key === 'followers') { m.state = 'waiting'; m.value = null; m.read_at = null; } });
  });
  await run('single', JSON.stringify(single), history);
  const stale = baseData();
  stale.platforms.find(p => p.id === 'facebook').metrics.find(m => m.key === 'followers').read_at = new Date(Date.now() - 40 * 3600 * 1000).toISOString();
  await run('stale', JSON.stringify(stale), history);
  console.log('gap-browser-test PASS 3 cases');
})().catch(e => { console.error(e.message || e); process.exitCode = 1; });
