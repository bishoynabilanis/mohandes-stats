/* Keeps history.json: one entry per UTC day with the public follower counts, for the stuck-number nudge.
   Only real public reads are recorded (never a null, never a 0-over-old guess - public.json already guards that).
   Same day runs overwrite the same entry; the file keeps the last MAX_DAYS days.
   Run: node tools/history.js   (needs Node 18+) */
'use strict';
var fs = require('fs'), path = require('path');
var KEYS = ['youtube.subscribers', 'facebook.followers', 'instagram.followers', 'tiktok.followers', 'pinterest.followers'];
var MAX_DAYS = 45;
function countsFrom(pub) {
  var out = {};
  (pub.platforms || []).forEach(function (p) {
    (p.metrics || []).forEach(function (m) {
      if (KEYS.indexOf(p.id + '.' + m.key) >= 0 && m.state === 'ok' && typeof m.value === 'number' && isFinite(m.value)) { out[p.id + '.' + m.key] = m.value; }
    });
  });
  return out;
}
function update(hist, pub, now) {
  var date = new Date(now).toISOString().slice(0, 10);
  var h = hist && Array.isArray(hist.days) ? JSON.parse(JSON.stringify(hist)) : { version: 1, days: [] };
  var counts = countsFrom(pub);
  if (Object.keys(counts).length === 0) { return h; } /* nothing readable this run: no entry, a waiting number is never recorded */
  var e = null;
  h.days.forEach(function (d) { if (d.date === date) { e = d; } });
  if (!e) { e = { date: date, counts: {} }; h.days.push(e); }
  Object.keys(counts).forEach(function (k) { e.counts[k] = counts[k]; });
  h.days.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  while (h.days.length > MAX_DAYS) { h.days.shift(); }
  return h;
}
module.exports = { update: update, countsFrom: countsFrom, KEYS: KEYS, MAX_DAYS: MAX_DAYS };
if (require.main === module) {
  var root = path.join(__dirname, '..'), hp = path.join(root, 'history.json');
  var hist = null; try { hist = JSON.parse(fs.readFileSync(hp, 'utf8')); } catch (e) { /* first run */ }
  var pub = JSON.parse(fs.readFileSync(path.join(root, 'public.json'), 'utf8'));
  var out = JSON.stringify(update(hist, pub, Date.now()), null, 1) + '\n';
  if (out !== (function () { try { return fs.readFileSync(hp, 'utf8'); } catch (e) { return ''; } })()) { fs.writeFileSync(hp, out); console.log('history.json updated'); } else { console.log('no change'); }
}
