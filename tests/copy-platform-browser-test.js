/* Run: node tests/copy-platform-browser-test.js (Chrome). COPY_BROWSER_BAD=1..4 must each fail. */
'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const root = path.join(__dirname, '..');
const files = {'/style.css': 'text/css', '/validate.js': 'text/javascript', '/app.js': 'text/javascript', '/4-kufi-regular.woff': 'font/woff', '/5-kufi-bold.woff': 'font/woff'};
const initial = fs.readFileSync(path.join(root, 'data.json'), 'utf8');
const refreshed = JSON.parse(initial);
refreshed.platforms.find(p => p.id === 'youtube').metrics.find(m => m.key === 'subscribers').value = 432109;
const history = fs.readFileSync(path.join(root, 'history.json'), 'utf8');
let app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const bad = process.env.COPY_BROWSER_BAD;
if (bad === '1') app = app.replace("var keep = pl && $main.querySelector('.copy-platform');", 'var keep = null;');
if (bad === '2') app = app.replace('var heading = document.createDocumentFragment(), readings = detail(pl.id, heading);', 'return;');
if (bad === '3') app = app.replace("keep && keep.getAttribute('data-platform') === pl.id", 'keep');
if (bad === '4') app = app.replace("$main.textContent = ''; $title.textContent = 'أرقام المهندس'; $back.hidden = true; $main.appendChild(home());", "$title.textContent = 'أرقام المهندس'; $back.hidden = true; $main.appendChild(home());");
function setup(initial, refreshed, history) {
  let reads = 0, release;
  window.fetch = url => url.startsWith('history.json?')
    ? new Promise(resolve => { release = () => resolve(new Response(history)); })
    : Promise.resolve(new Response(reads++ ? refreshed : initial));
  window.releaseHistory = () => release();
  const interval = window.setInterval.bind(window);
  window.setInterval = (fn, ms) => ms === 30000 ? (window.tickReadings = fn) : interval(fn, ms);
  Object.defineProperty(navigator, 'clipboard', {value: {writeText: () => Promise.reject(new Error('clipboard denied'))}});
}
async function probe() {
  const $ = s => document.querySelector(s), pause = () => new Promise(resolve => setTimeout(resolve, 10));
  const base = 'https://bishoynabilanis.github.io/mohandes-stats/#/p/';
  function check(ok, label) { if (!ok) throw new Error(label); }
  async function until(ok, label) { for (let i = 0; i < 30; i++) { if (ok()) return; await pause(); } throw new Error(label); }
  await until(() => $('.drow') && window.releaseHistory && !$('#refresh').classList.contains('spin'), 'initial view drawn');
  const control = $('.copy-platform'), field = $('.copy-platform-field'), btn = $('.copy-platform-btn'), status = $('.copy-platform-status');
  const readings = $('.drow');
  check(field.hidden && status.textContent === '', 'starts with no fallback or status');
  btn.click();
  await until(() => !field.hidden, 'clipboard denial reveals fallback');
  const fallback = status.textContent;
  function selected() { return field.getBoundingClientRect().width > 0 && document.activeElement === field && field.value === base + 'youtube' && field.selectionStart === 0 && field.selectionEnd === field.value.length; }
  check(selected() && fallback.length > 0, 'manual canonical URL selected before history response');
  window.releaseHistory();
  await until(() => $('.drow') !== readings, 'late history response really redraws readings');
  check($('.copy-platform') === control && selected() && status.textContent === fallback, 'late history keeps visible fallback, exact selection, focus and status');
  window.dispatchEvent(new Event('online'));
  await until(() => Array.from(document.querySelectorAll('.drow .v')).some(e => e.textContent === '432,109'), 'data refresh really updates a reading');
  check(selected() && status.textContent === fallback, 'data refresh preserves manual copy');
  navigator.clipboard.writeText = value => value === base + 'youtube' ? Promise.resolve() : Promise.reject(new Error('wrong link'));
  btn.focus(); btn.click();
  await until(() => field.hidden, 'successful copy hides fallback');
  check(status.textContent === 'اللينك اتنسخ.', 'copy success announced');
  const after = $('.drow'); window.tickReadings();
  check($('.drow') !== after, '30-second UI tick really redraws readings');
  check(status.textContent === 'اللينك اتنسخ.' && document.activeElement === btn, 'UI tick preserves success announcement and button focus');
  location.hash = '#/p/facebook';
  await until(() => $('#title').textContent === 'فيسبوك', 'Facebook view drawn');
  check($('.copy-platform') !== control && $('.copy-platform-field').hidden && $('.copy-platform-status').textContent === '', 'different platform starts fresh');
  location.hash = '#/';
  await until(() => $('.card'), 'home view drawn');
  check(!$('.copy-platform'), 'home removes copy control');
  location.hash = '#/p/youtube';
  await until(() => $('.copy-platform'), 'YouTube return drawn');
  check($('.copy-platform') !== control && $('.copy-platform-field').hidden && $('.copy-platform-status').textContent === '', 'returning to platform starts fresh');
}
const start = '<script>(' + setup.toString() + ')(' + [initial, JSON.stringify(refreshed), history].map(s => JSON.stringify(s).replaceAll('<', '\\u003c')).join(',') + ')</script>';
const end = '<script>(' + probe.toString() + ')().then(() => { document.documentElement.dataset.result = "PASS"; }, e => { document.documentElement.dataset.result = "FAIL: " + e.message; });</script>';
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('<script src="app.js">', start + '<script src="app.js">').replace('</body>', end + '</body>');
const server = http.createServer((req, res) => {
  const file = req.url.split('?')[0];
  if (file === '/') { res.writeHead(200, {'content-type': 'text/html; charset=utf-8'}); res.end(html); }
  else if (Object.hasOwn(files, file)) { res.writeHead(200, {'content-type': files[file]}); res.end(file === '/app.js' ? app : fs.readFileSync(path.join(root, file))); }
  else { res.writeHead(404); res.end(); }
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = 'http://127.0.0.1:' + server.address().port + '/?test_query=ignored#/p/youtube';
    const {stdout} = await promisify(execFile)(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--virtual-time-budget=6000', '--user-data-dir=' + require('./tmpdirs').mk('/tmp/copy-'), '--dump-dom', url], {timeout: 25000, maxBuffer: 8e6});
    const result = /<html[^>]*data-result="([^"]*)"/.exec(stdout);
    assert.equal(result && result[1], 'PASS', result ? result[1] : 'No browser result');
    console.log('PASS: real Chrome preserves copy state through delayed history, data refresh and UI tick, and resets it on navigation');
  } finally { server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
