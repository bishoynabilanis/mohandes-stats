/* Run: node tests/copy-platform-test.js. COPY_BAD=1..4 each breaks a different promise. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const app = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
let src = app.slice(0, app.indexOf('  /* ---------- data ---------- */')) +
  'globalThis.test = {platformLink, copyPlatformEl, detail, home, state}; })();';
const bad = process.env.COPY_BAD;
if (bad === '1') src = src.replace("'https://bishoynabilanis.github.io/mohandes-stats/#/p/' + id", 'location.href');
if (bad === '2') src = src.replace('Object.prototype.hasOwnProperty.call(ACCENT, id)', 'true');
if (bad === '3') src = src.replace('field.hidden = false', 'field.hidden = true');
if (bad === '4') src = src.replace("status.textContent = 'اللينك اتنسخ.'", "status.textContent = ''");
class Element {
  constructor(tag) { this.tag = tag; this.attrs = {}; this.children = []; this.events = {}; this.textContent = ''; }
  setAttribute(k, v) { this.attrs[k] = v; if (k === 'hidden') this.hidden = true; }
  appendChild(e) { this.children.push(e); }
  addEventListener(k, fn) { this.events[k] = fn; }
  focus() { this.focused = true; }
  select() { this.selected = true; }
}
const ctx = { document: {getElementById: () => null, createElement: t => new Element(t), createDocumentFragment: () => new Element('fragment')}, navigator: {}, location: {href: 'https://example.invalid/private?owner=secret#/p/youtube?token=private'} };
vm.createContext(ctx); vm.runInContext(src, ctx);
const C = ctx.test;
const base = 'https://bishoynabilanis.github.io/mohandes-stats/#/p/';
async function check() {
  const ids = ['youtube', 'facebook', 'instagram', 'tiktok', 'pinterest', 'blogger', 'site', 'trendradar_youtube'];
  for (const id of ids) assert.equal(C.platformLink(id), base + id, 'canonical platform route only');
  for (const id of ['unknown', '__proto__', 'constructor', 'youtube?private=1', '../youtube']) assert.equal(C.copyPlatformEl(id), null, 'never builds an unrecognized or unsafe link');
  const [btn, hint, status, field] = C.copyPlatformEl('youtube').children;
  assert.match(hint.textContent, /مش لقطة ثابتة/);
  assert.equal(btn.attrs.type, 'button');
  assert.equal(btn.attrs['aria-describedby'], hint.attrs.id);
  assert.equal(status.attrs.role, 'status');
  assert.equal(field.attrs.readonly, '');
  const copied = [];
  ctx.navigator.clipboard = {writeText: s => { copied.push(s); return Promise.resolve(); }};
  btn.events.click(); await Promise.resolve();
  assert.deepEqual(copied, [base + 'youtube'], 'clipboard receives only the existing public deep link');
  assert.equal(status.textContent, 'اللينك اتنسخ.', 'announces only successful copy');
  assert.equal(field.hidden, true);
  ctx.navigator.clipboard = {writeText: () => Promise.reject(new Error('denied'))};
  btn.events.click(); await Promise.resolve();
  assert.equal(field.hidden, false, 'manual fallback becomes visible on rejection');
  assert.equal(field.value, base + 'youtube');
  assert.ok(field.focused && field.selected);
  delete ctx.navigator.clipboard;
  const [fallback, , failed, manual] = C.copyPlatformEl('facebook').children;
  fallback.events.click();
  assert.equal(manual.value, base + 'facebook');
  assert.equal(manual.hidden, false);
  assert.notEqual(failed.textContent, 'اللينك اتنسخ.');
  console.log('PASS: platform routes, private-URL exclusion, clipboard success and accessible manual fallback');
}
check().catch(e => { console.error(e); process.exitCode = 1; });
