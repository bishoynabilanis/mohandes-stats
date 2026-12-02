/* Checks data.json against the contract (version 1). Works in the browser and in node. Returns a list of plain-text problems; empty list = valid. */
(function (root) {
  'use strict';
  var IDS = ['youtube', 'facebook', 'instagram', 'pinterest', 'tiktok', 'blogger', 'site', 'trendradar_youtube'];
  var STATES = ['ok', 'waiting', 'unavailable'];
  function isTime(s) { return typeof s === 'string' && !isNaN(Date.parse(s)); }
  function validate(d) {
    var e = [];
    if (!d || typeof d !== 'object') { return ['not an object']; }
    if (d.version !== 1) { e.push('version must be 1'); }
    if (!isTime(d.updated_at)) { e.push('updated_at must be a time'); }
    if (!Array.isArray(d.platforms)) { e.push('platforms must be a list'); return e; }
    var seen = {};
    d.platforms.forEach(function (p, i) {
      var w = 'platform ' + i + ' (' + (p && p.id) + '): ';
      if (!p || IDS.indexOf(p.id) < 0) { e.push(w + 'unknown platform id'); return; }
      if (seen[p.id]) { e.push(w + 'duplicate'); } seen[p.id] = 1;
      if (typeof p.name !== 'string' || !p.name) { e.push(w + 'name missing'); }
      if (!Array.isArray(p.metrics)) { e.push(w + 'metrics must be a list'); return; }
      p.metrics.forEach(function (m, j) {
        var x = w + 'metric ' + j + ' (' + (m && m.key) + '): ';
        if (!m || typeof m.key !== 'string' || typeof m.label !== 'string') { e.push(x + 'key/label missing'); return; }
        if (STATES.indexOf(m.state) < 0) { e.push(x + 'bad state'); return; }
        if (m.state === 'ok') {
          if (typeof m.value !== 'number' || !isFinite(m.value) || m.value < 0) { e.push(x + 'ok needs a real number'); }
          if (!isTime(m.read_at)) { e.push(x + 'ok needs read_at'); }
        } else if (m.value !== null) { e.push(x + 'waiting or unavailable must have value null (never 0)'); }
      });
      if (p.series !== undefined) {
        if (!Array.isArray(p.series)) { e.push(w + 'series must be a list'); } else { p.series.forEach(function (x, k) { if (!x || typeof x.date !== 'string' || typeof x.value !== 'number' || !isFinite(x.value) || x.value < 0) { e.push(w + 'series ' + k + ' needs a date and a real number'); } }); }
      }
      if (p.notes !== undefined && (!Array.isArray(p.notes) || p.notes.some(function (t) { return typeof t !== 'string'; }))) { e.push(w + 'notes must be a list of text'); }
      if (p.stuck !== undefined && (!p.stuck || typeof p.stuck.key !== 'string' || typeof p.stuck.days !== 'number' || !isFinite(p.stuck.days) || p.stuck.days < 0 || Math.floor(p.stuck.days) !== p.stuck.days)) { e.push(w + 'stuck needs a key and whole days'); }
      (p.items || []).forEach(function (it, k) {
        var y = w + 'item ' + k + ': ';
        if (!it || typeof it.title !== 'string' || !it.title) { e.push(y + 'title missing'); return; }
        if (it.url != null && !/^https:\/\//.test(it.url)) { e.push(y + 'url must be https or null'); }
        if (it.date != null && !isTime(it.date)) { e.push(y + 'date must be a time or null'); }
        (it.metrics || []).forEach(function (m) { if (typeof m.label !== 'string' || (m.value !== null && (typeof m.value !== 'number' || !isFinite(m.value)))) { e.push(y + 'bad item metric'); } });
      });
    });
    return e;
  }
  /* Next round number for a real count: the smallest milestone above it. Plain gap and progress inside the current step, no estimates.
     Anything that is not a whole number of zero or more (null, waiting, text) has no goal. */
  var MILES = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];
  function nextGoal(v) {
    if (typeof v !== 'number' || !isFinite(v) || v < 0 || Math.floor(v) !== v) { return null; }
    var prev = 0, i;
    for (i = 0; i < MILES.length; i++) {
      if (MILES[i] > v) { return { prev: prev, next: MILES[i], left: MILES[i] - v, pct: Math.round((v - prev) / (MILES[i] - prev) * 100) }; }
      prev = MILES[i];
    }
    return null;
  }
  /* آخر فيديو كان امتى: the newest item that has a usable date, with whole days since it. Items with no date or a bad one are ignored;
     nothing dated at all = null, so the card stays hidden. A date in the future counts as today (0 days), never negative. */
  function lastVideo(items, now) {
    if (!Array.isArray(items)) { return null; }
    var best = null, bt = -1;
    items.forEach(function (it) {
      if (!it || typeof it.title !== 'string' || !it.title || !isTime(it.date)) { return; }
      var t = Date.parse(it.date);
      if (t > bt) { bt = t; best = it; }
    });
    if (!best) { return null; }
    return { title: best.title, date: best.date, days: Math.max(0, Math.floor((now - bt) / 86400000)) };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { validate: validate, IDS: IDS, nextGoal: nextGoal, lastVideo: lastVideo }; } else { root.StatsValidate = { validate: validate, IDS: IDS, nextGoal: nextGoal, lastVideo: lastVideo }; }
})(typeof self !== 'undefined' ? self : this);
