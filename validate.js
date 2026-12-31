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
  /* رحلة المشتركين: when each follower milestone was FIRST seen in the daily public reads (history.json). A milestone already
     passed on the very first reading has no known date: it is reported as "before" (one number, the highest), never given a made-up day.
     Dates are the first day a reading showed the number, not the exact moment. Needs at least one valid reading, else null. */
  function milestones(days, key) {
    if (!Array.isArray(days)) { return null; }
    var pts = [];
    days.forEach(function (d) {
      if (!d || typeof d.date !== 'string' || !d.counts) { return; }
      var v = d.counts[key];
      if (typeof v === 'number' && isFinite(v) && v >= 0 && Math.floor(v) === v) { pts.push({ date: d.date, v: v }); }
    });
    if (!pts.length) { return null; }
    pts.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    var cur = pts[pts.length - 1].v, before = null, reached = [], i, j;
    for (i = 0; i < MILES.length; i++) {
      var m = MILES[i]; if (m > cur) { break; }
      var at = -1; for (j = 0; j < pts.length; j++) { if (pts[j].v >= m) { at = j; break; } }
      if (at === 0) { before = m; } else { reached.push({ m: m, date: pts[at].date }); }
    }
    var g = nextGoal(cur);
    return { current: cur, start: pts[0].date, before: before, reached: reached, next: g ? g.next : null, left: g ? g.left : null };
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

  /* سلسلة النشر: consecutive Dubai calendar days with at least one dated item on any platform, plus the longest
     run inside the visible window. An item dated in the future is skipped: it would create a phantom publish day.
     No dated items at all = null, so the card stays hidden.
     Observed window (the honesty rule): a day counts as observed only when it is on/after the oldest dated item
     of EVERY platform holding a full dated page. PAGE mirrors the YouTube fetch page in tools/fetch-public.js
     (slice(0, 15)). A platform with a full dated page can hide older publishes that scrolled off, so its oldest
     item is the edge of what we can see. A shorter dated list holds everything that platform ever gave us - it is
     complete, not truncated - so it does not limit the window, and a platform with undated items says nothing
     about days at all. windowStart is the latest of those edges. A run whose first day sits at or before
     windowStart broke on a day we cannot observe, so it is a floor, never an exact count: capped / bestCapped
     are true and the card says "على الأقل". With no full dated page anywhere there is no truncation and every
     run is exact. */
  function streak(platforms, now) {
    if (!Array.isArray(platforms)) { return null; }
    var fmt;
    try { fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dubai', year: 'numeric', month: '2-digit', day: '2-digit' }); } catch (e) { return null; }
    function dday(t) { return fmt.format(new Date(t)); }
    function dayBefore(d) { return dday(Date.parse(d + 'T00:00:00Z') - 86400000); }
    var PAGE = 15;
    var days = {}, oldest = null, latest = null, windowStart = null;
    platforms.forEach(function (p) {
      var items = (p && p.items) || [], dated = 0, pOldest = null;
      items.forEach(function (it) {
        if (!it || !isTime(it.date)) { return; }
        var t = Date.parse(it.date);
        if (t > now) { return; }
        var d = dday(t);
        days[d] = 1; dated++;
        if (pOldest === null || d < pOldest) { pOldest = d; }
        if (oldest === null || d < oldest) { oldest = d; }
        if (latest === null || d > latest) { latest = d; }
      });
      if (items.length >= PAGE && dated === items.length && pOldest !== null && (windowStart === null || pOldest > windowStart)) { windowStart = pOldest; }
    });
    if (oldest === null) { return null; }
    var today = dday(now), start = null;
    if (days[today]) { start = today; } else if (days[dayBefore(today)]) { start = dayBefore(today); }
    var current = 0, capped = false;
    if (start) {
      var d1 = start, firstDay = start;
      while (days[d1]) { current++; firstDay = d1; d1 = dayBefore(d1); }
      capped = windowStart !== null && firstDay <= windowStart;
    }
    var sorted = Object.keys(days).sort(), best = 0, bestCapped = false, run = 1, runStart = sorted[0], bestStart = sorted[0];
    for (var i = 1; i < sorted.length; i++) {
      if (dayBefore(sorted[i]) === sorted[i - 1]) { run++; } else { if (run > best) { best = run; bestStart = runStart; } run = 1; runStart = sorted[i]; }
    }
    if (run > best) { best = run; bestStart = runStart; }
    bestCapped = windowStart !== null && bestStart <= windowStart;
    return { current: current, best: best, capped: capped, bestCapped: bestCapped, oldest: oldest, latest: latest };
  }
  /* توصل إمتى؟: a rough ETA for the next subscriber milestone from the daily public reads (history.json). The pace is the
     average daily gain over real day spans, computed twice: over the last 7 readings and over the last 3; the slower pace gives
     the later date and the faster one the earlier, so the chip shows an honest range instead of one confident day. A single
     pace shows one date. Needs at least 3 valid readings, else null. A flat or falling run is not a date: it returns flat,
     never a negative or made-up day. Past the top milestone there is no goal and no ETA. */
  function etaGoal(days, key) {
    if (!Array.isArray(days)) { return null; }
    var pts = [];
    days.forEach(function (d) {
      if (!d || typeof d.date !== 'string' || !d.counts) { return; }
      var v = d.counts[key];
      if (typeof v === 'number' && isFinite(v) && v >= 0 && Math.floor(v) === v && !isNaN(Date.parse(d.date))) { pts.push({ date: d.date, v: v, t: Date.parse(d.date) }); }
    });
    if (pts.length < 3) { return null; }
    pts.sort(function (a, b) { return a.t - b.t; });
    var cur = pts[pts.length - 1].v, g = nextGoal(cur);
    if (!g) { return null; }
    function pace(k) {
      var p = pts.slice(-(k + 1)), span = (p[p.length - 1].t - p[0].t) / 86400000;
      return span > 0 ? (p[p.length - 1].v - p[0].v) / span : null;
    }
    var a = pace(Math.min(7, pts.length - 1)), b = pace(Math.min(3, pts.length - 1));
    /* A long window that rose while the short window stalled or fell is not a moving number: no estimate until it moves again. */
    if (a === null || a <= 0 || b === null || b <= 0) { return { flat: true, next: g.next, left: g.left }; }
    var rates = [a, b];
    var slow = Math.min.apply(null, rates), fast = Math.max.apply(null, rates);
    var last = pts[pts.length - 1].t;
    function iso(t) { return new Date(t).toISOString().slice(0, 10); }
    return { flat: false, next: g.next, left: g.left, early: iso(last + Math.ceil(g.left / fast) * 86400000), late: iso(last + Math.ceil(g.left / slow) * 86400000) };
  }
  /* الفيديو اللي لسه شغّال: old videos (published a week or more before the latest snapshot) that still gained views
     between the daily per-video snapshots in history.json. A video needs a reading on an earlier day than the latest;
     the gain is latest minus its earliest reading inside the window (the snapshots of the last 7 days up to the latest,
     falling back to the last two snapshots - the card names the real span, never "الأسبوع" for a shorter one).
     A drop (a platform recount) or a flat video is not a gain and never shows. A video whose publish date is unknown
     or younger than a week is not provably old and never qualifies. Snapshots on fewer than two days, or fewer than
     MIN_VIDEOS videos with two readings, return the waiting shape so the card says honestly that recording just started.
     No YouTube items at all = null, the card hides. */
  var LT_OLD_MS = 7 * 86400000, LT_MIN_VIDEOS = 3, LT_TOP = 5;
  function longtail(days, items) {
    if (!Array.isArray(items)) { return null; }
    var pub = {}, hasAny = false;
    items.forEach(function (it) {
      if (!it || typeof it.url !== 'string') { return; }
      hasAny = true;
      if (isTime(it.date)) { pub[it.url] = Date.parse(it.date); }
    });
    if (!hasAny) { return null; }
    var snaps = [];
    (Array.isArray(days) ? days : []).forEach(function (d) {
      if (d && typeof d.date === 'string' && !isNaN(Date.parse(d.date)) && d.videos && typeof d.videos === 'object') { snaps.push(d); }
    });
    snaps.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    if (snaps.length < 2) { return { waiting: true, days: snaps.length }; }
    var latest = snaps[snaps.length - 1], lt = Date.parse(latest.date);
    var winStart = lt - 7 * 86400000, win = snaps.filter(function (d) { return Date.parse(d.date) >= winStart; });
    if (win.length < 2) { win = snaps.slice(-2); }
    var base = win[0], rows = [], twoReadings = 0;
    Object.keys(latest.videos).forEach(function (url) {
      var cur = latest.videos[url];
      if (!cur || typeof cur.v !== 'number' || !isFinite(cur.v)) { return; }
      var first = null;
      win.forEach(function (d) { var r = d.videos[url]; if (!first && r && typeof r.v === 'number' && isFinite(r.v)) { first = { date: d.date, v: r.v }; } });
      if (!first || first.date === latest.date) { return; }
      twoReadings++;
      var gain = cur.v - first.v;
      if (gain <= 0) { return; }
      var pt = pub[url];
      if (typeof pt !== 'number' || lt - pt < LT_OLD_MS) { return; }
      rows.push({ url: url, title: typeof cur.t === 'string' ? cur.t : '', gain: gain, from: first.date, to: latest.date });
    });
    if (twoReadings < LT_MIN_VIDEOS) { return { waiting: true, days: snaps.length }; }
    rows.sort(function (a, b) { return b.gain - a.gain; });
    var spanDays = Math.max(1, Math.round((lt - Date.parse(base.date)) / 86400000));
    return { waiting: false, videos: rows.slice(0, LT_TOP), spanDays: spanDays, from: base.date, to: latest.date, measured: twoReadings };
  }

  /* الفرق بين المنصتين: أكبر منصتين عندهما رقم متابعين مقروء فعلاً (المستني مش صفر ومش داخل المقارنة)،
     والفرق بينهما من آخر قراءة لكل واحدة. حكم الاتجاه (الفرق بيقرب/بيزيد/ثابت) بيتحسب بس لما الاتنين
     عندهم قراءتين جوه آخر ٧ قراءات يومية والقراءة الحالية لكل واحدة طازجة (٢٦ ساعة). أي نقص = مفيش حكم،
     والسبب بيرجع للنص (why) بدل التخمين. أقل من منصتين مقروءتين = null، فالكارت بيتخبّى. */
  var GAP_KEYS = { youtube: 'subscribers', facebook: 'followers', instagram: 'followers', tiktok: 'followers', pinterest: 'followers' };
  var GAP_FRESH_MS = 26 * 3600 * 1000, GAP_WINDOW = 7;
  function gap(days, platforms, now) {
    if (!Array.isArray(platforms)) { return null; }
    var t = (typeof now === 'number' && isFinite(now)) ? now : Date.now(), rows = [];
    platforms.forEach(function (p) {
      var k = p && GAP_KEYS[p.id]; if (!k || !Array.isArray(p.metrics)) { return; }
      var m = null; p.metrics.forEach(function (x) { if (x && x.key === k) { m = x; } });
      if (!m || m.state !== 'ok' || typeof m.value !== 'number' || !isFinite(m.value) || m.value < 0 || !isTime(m.read_at)) { return; }
      var age = t - Date.parse(m.read_at);
      rows.push({ id: p.id, name: typeof p.name === 'string' && p.name ? p.name : p.id, key: k, hist: p.id + '.' + k, value: m.value, read_at: m.read_at, age: age, fresh: age >= 0 && age <= GAP_FRESH_MS });
    });
    if (rows.length < 2) { return null; }
    /* ترتيب ثابت: الأعلى الأول، والتعادل بترتيب المنصات في الملف - مش عشوائي كل رسمة. */
    var ord = rows.map(function (r, i) { return i; });
    ord.sort(function (i, j) { return (rows[j].value - rows[i].value) || (i - j); });
    var a = rows[ord[0]], b = rows[ord[1]];
    /* نافذة آخر ٧ قراءات يومية (نفس نافذة قبل وبعد): قراءة أقدم من كده مش من "الأسبوع ده". */
    var byDate = {}, dates = [];
    (Array.isArray(days) ? days : []).forEach(function (d) {
      if (!d || typeof d.date !== 'string' || isNaN(Date.parse(d.date)) || !d.counts || typeof d.counts !== 'object' || byDate[d.date]) { return; }
      byDate[d.date] = d; dates.push(d.date);
    });
    dates.sort();
    var win = dates.slice(-GAP_WINDOW);
    function delta7(key) {
      var pts = [];
      win.forEach(function (dt) { var v = byDate[dt].counts[key]; if (typeof v === 'number' && isFinite(v)) { pts.push({ date: dt, v: v }); } });
      if (pts.length < 2 || pts[0].date === pts[pts.length - 1].date) { return null; }
      return { delta: pts[pts.length - 1].v - pts[0].v, from: pts[0].date, to: pts[pts.length - 1].date, readings: pts.length };
    }
    function side(r) {
      var d7 = delta7(r.hist);
      return { id: r.id, name: r.name, key: r.key, value: r.value, read_at: r.read_at, age: r.age, fresh: r.fresh, delta: d7 ? d7.delta : null, delta_from: d7 ? d7.from : null, delta_to: d7 ? d7.to : null, readings: d7 ? d7.readings : 0 };
    }
    var sa = side(a), sb = side(b), why = null, trend = 'unknown';
    if (sa.delta === null || sb.delta === null) { why = 'readings'; }
    else if (!sa.fresh || !sb.fresh) { why = 'stale'; }
    else { var diff = sa.delta - sb.delta; trend = diff > 0 ? 'opening' : (diff < 0 ? 'closing' : 'flat'); }
    return { a: sa, b: sb, gap: sa.value - sb.value, trend: trend, why: why, from: win.length ? win[0] : null, to: win.length ? win[win.length - 1] : null };
  }
  /* الزيادة اليومية شكلها إيه؟ The day-to-day subscriber gains, bucketed, so a single total cannot hide whether a normal day
     is 0-1 or 5-6. A gain counts only between readings on back-to-back days: the same gain spread over a gap is not a daily
     gain. A drop is not a gain and never enters a bucket (the counter-drop card explains those). Under HISTO_MIN_DAYS
     measured days there is no shape to show: waiting with the real count, never a made-up distribution. */
  var HISTO_MIN_DAYS = 14, HISTO_BUCKETS = [[0, 1], [2, 3], [4, 6], [7, null]];
  function gainBuckets(days, key) {
    if (!Array.isArray(days) || typeof key !== 'string') { return null; }
    var pts = [];
    days.forEach(function (d) {
      if (d && typeof d.date === 'string' && !isNaN(Date.parse(d.date)) && d.counts && typeof d.counts[key] === 'number' && isFinite(d.counts[key])) { pts.push({ date: d.date, v: d.counts[key] }); }
    });
    pts.sort(function (a, b) { return Date.parse(a.date) - Date.parse(b.date); });
    var gains = [], drops = 0;
    for (var i = 1; i < pts.length; i++) {
      if (Date.parse(pts[i].date) - Date.parse(pts[i - 1].date) !== 86400000) { continue; }
      var g = pts[i].v - pts[i - 1].v;
      if (g < 0) { drops++; continue; }
      gains.push({ date: pts[i].date, g: g });
    }
    if (gains.length < HISTO_MIN_DAYS) { return { waiting: true, days: gains.length, drops: drops }; }
    var buckets = HISTO_BUCKETS.map(function (b) { return { from: b[0], to: b[1], count: 0 }; });
    gains.forEach(function (x) { for (var k = 0; k < buckets.length; k++) { if (x.g >= buckets[k].from && (buckets[k].to === null || x.g <= buckets[k].to)) { buckets[k].count++; break; } } });
    var vals = gains.map(function (x) { return x.g; }).sort(function (a, b) { return a - b; });
    var mid = Math.floor(vals.length / 2), median = vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
    return { waiting: false, days: gains.length, drops: drops, buckets: buckets, median: median, max: vals[vals.length - 1], from: gains[0].date, to: gains[gains.length - 1].date };
  }
  /* الفيديوهات على المحور الزمني: each video's publish day against the views it collected inside its first week of recorded
     readings. Only readings inside [publish, publish+7d] count, and a video needs two of them at least a day apart; anything
     less is "بيانات ناقصة", never a zero. Under TIMELINE_MIN videos with real coverage the card waits with the real counts. */
  var TIMELINE_MIN = 3;
  function videoTimeline(days, items) {
    if (!Array.isArray(items)) { return null; }
    var snaps = [];
    (Array.isArray(days) ? days : []).forEach(function (d) {
      if (d && typeof d.date === 'string' && !isNaN(Date.parse(d.date)) && d.videos && typeof d.videos === 'object') { snaps.push(d); }
    });
    snaps.sort(function (a, b) { return Date.parse(a.date) - Date.parse(b.date); });
    var dated = items.filter(function (it) { return it && typeof it.url === 'string' && isTime(it.date); });
    if (!dated.length) { return null; }
    var pts = [], missing = 0;
    dated.forEach(function (it) {
      /* The week starts at the publish DAY, not the publish instant: a daily reading stamped 00:00 must still be inside it. */
      var pubDay = it.date.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(pubDay)) { missing++; return; }
      var pub = Date.parse(pubDay + 'T00:00:00Z'), end = pub + 7 * 86400000, seen = [];
      snaps.forEach(function (d) {
        var r = d.videos[it.url]; if (!r || typeof r.v !== 'number' || !isFinite(r.v)) { return; }
        var t = Date.parse(d.date); if (t < pub || t > end) { return; }
        seen.push({ date: d.date, v: r.v });
      });
      if (seen.length < 2 || Date.parse(seen[seen.length - 1].date) - Date.parse(seen[0].date) < 86400000) { missing++; return; }
      var gain = seen[seen.length - 1].v - seen[0].v;
      if (gain < 0) { missing++; return; }
      pts.push({ url: it.url, title: typeof it.title === 'string' ? it.title : '', date: it.date, views: gain, readings: seen.length });
    });
    if (pts.length < TIMELINE_MIN) { return { waiting: true, measured: pts.length, missing: missing, days: snaps.length }; }
    pts.sort(function (a, b) { return Date.parse(a.date) - Date.parse(b.date); });
    var maxViews = pts.reduce(function (m, x) { return Math.max(m, x.views); }, 0);
    return { waiting: false, points: pts, missing: missing, maxViews: maxViews, from: pts[0].date, to: pts[pts.length - 1].date };
  }

  /* نفس اليوم من الأسبوع اللي فات: the headline number of each platform against its reading on the same weekday
     seven days earlier. Only an exact 7-day pair counts: an 8- or 9-day gap is not "last week", and a weekday with
     no reading is reported as missing, never as a zero. The comparison day is the newest day that carries a
     headline reading at all, and a platform with no reading on that day is left out of the comparison. */
  var WD_KEYS = { youtube: 'subscribers', facebook: 'followers', instagram: 'followers', tiktok: 'followers', pinterest: 'followers' };
  function weekday(days, platforms) {
    if (!Array.isArray(platforms)) { return null; }
    var byDate = {}, dates = [];
    (Array.isArray(days) ? days : []).forEach(function (d) {
      if (!d || typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date) || !d.counts || typeof d.counts !== 'object' || byDate[d.date]) { return; }
      byDate[d.date] = d.counts; dates.push(d.date);
    });
    if (!dates.length) { return null; }
    dates.sort();
    var cands = platforms.filter(function (p) { return p && WD_KEYS[p.id]; });
    if (!cands.length) { return null; }
    function val(dt, key) {
      var c = byDate[dt]; if (!c) { return null; }
      var v = c[key];
      return (typeof v === 'number' && isFinite(v)) ? v : null;
    }
    var day0 = null;
    for (var i = dates.length - 1; i >= 0 && day0 === null; i--) {
      for (var j = 0; j < cands.length; j++) {
        if (val(dates[i], cands[j].id + '.' + WD_KEYS[cands[j].id]) !== null) { day0 = dates[i]; break; }
      }
    }
    if (day0 === null) { return null; }
    /* نفس اليوم بالظبط: التاريخ بيتزح سبع أيام، مش "أقرب قراءة" - فرق ٨ أو ٩ أيام مش أسبوع. */
    var day1 = new Date(Date.parse(day0 + 'T00:00:00Z') - 7 * 86400000).toISOString().slice(0, 10);
    var rows = [], missing = [];
    cands.forEach(function (p) {
      var k = WD_KEYS[p.id], key = p.id + '.' + k;
      var name = (typeof p.name === 'string' && p.name) ? p.name : p.id;
      var a = val(day0, key);
      if (a === null) { return; }
      var b = val(day1, key);
      if (b === null) { missing.push({ id: p.id, name: name, key: k }); return; }
      rows.push({ id: p.id, name: name, key: k, today: { date: day0, v: a }, last: { date: day1, v: b }, delta: a - b });
    });
    if (!rows.length) { return { waiting: true, today: day0, target: day1, missing: missing }; }
    return { waiting: false, today: day0, target: day1, rows: rows, missing: missing };
  }
  /* فيديوهات مالهاش قراءة: which videos in the channel list have no saved per-video reading at all. A missing
     reading is a gap in our own records, never a fact about the video, so the numbers stay neutral and the text
     says «مفيش قراءة» only. */
  function unreadVideos(days, items) {
    if (!Array.isArray(items)) { return null; }
    var vids = items.filter(function (it) { return it && typeof it.url === 'string' && it.url; });
    if (!vids.length) { return null; }
    var snaps = [];
    (Array.isArray(days) ? days : []).forEach(function (d) {
      if (d && typeof d.date === 'string' && !isNaN(Date.parse(d.date)) && d.videos && typeof d.videos === 'object') { snaps.push(d); }
    });
    var rows = [];
    vids.forEach(function (it) {
      var reads = 0;
      snaps.forEach(function (d) { var r = d.videos[it.url]; if (r && typeof r.v === 'number' && isFinite(r.v)) { reads++; } });
      if (reads === 0) { rows.push({ url: it.url, title: typeof it.title === 'string' ? it.title : '', date: isTime(it.date) ? it.date : null }); }
    });
    return { total: vids.length, unread: rows, measured: vids.length - rows.length, readings: snaps.length };
  }
  /* الفيديو اللي اختفى من القايمة: a video that was in the public catalogue and is now gone. The public channel list
     is a fixed window (the reader keeps the latest 15), so an upload pushes the oldest video out and that is NOT a
     disappearance. The rule is therefore: absent from the latest two readings, present in an earlier one, AND the
     catalogue itself shrank between the reading where it was last seen and the latest one (more videos left than
     joined). Anything a new upload can explain stays out, and the wording never says a video was deleted. */
  function vanish(days) {
    var snaps = [];
    (Array.isArray(days) ? days : []).forEach(function (d) {
      if (d && typeof d.date === 'string' && !isNaN(Date.parse(d.date)) && d.videos && typeof d.videos === 'object') { snaps.push(d); }
    });
    snaps.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    var uniq = [];
    snaps.forEach(function (d) { if (!uniq.length || uniq[uniq.length - 1].date !== d.date) { uniq.push(d); } });
    if (uniq.length < 2) { return { waiting: true, days: uniq.length }; }
    var latest = uniq[uniq.length - 1], prev = uniq[uniq.length - 2], earlier = uniq.slice(0, uniq.length - 2);
    var latestKeys = Object.keys(latest.videos), latestCount = latestKeys.length, seen = {}, measured = 0;
    earlier.forEach(function (d) {
      Object.keys(d.videos).forEach(function (url) {
        var r = d.videos[url];
        if (!r || typeof r.v !== 'number' || !isFinite(r.v)) { return; }
        measured++;
        if (latest.videos[url] || prev.videos[url]) { return; }
        if (!seen[url] || seen[url].date < d.date) { seen[url] = { date: d.date, t: typeof r.t === 'string' ? r.t : '', snap: d }; }
      });
    });
    var rows = [], shrink = null;
    Object.keys(seen).forEach(function (url) {
      var was = seen[url].snap, wasKeys = Object.keys(was.videos), joined = 0, left = 0;
      latestKeys.forEach(function (u) { if (!was.videos[u]) { joined++; } });
      wasKeys.forEach(function (u) { if (!latest.videos[u]) { left++; } });
      /* الفيديو الجديد اللي زقّ القديم مش اختفاء: لازم اللي خرج يبقى أكتر من اللي دخل. */
      if (!(left > joined)) { return; }
      if (latestCount >= wasKeys.length) { return; }
      shrink = { from: wasKeys.length, to: latestCount, since: was.date };
      rows.push({ url: url, title: seen[url].t, lastSeen: was.date, missed: [prev.date, latest.date] });
    });
    rows.sort(function (a, b) { return a.lastSeen < b.lastSeen ? 1 : (a.lastSeen > b.lastSeen ? -1 : 0); });
    return { waiting: false, rows: rows, shrink: shrink, cap: latestCount, compared: [prev.date, latest.date], from: uniq[0].date, to: latest.date, readings: uniq.length, measured: measured };
  }

  /* الأسبوع ده في سطر: the same numbers the cards already show, put in one line the owner can paste somewhere.
     Every number in it carries its reading date, and the window is named by its two real dates, so a pasted line
     can never read like a live figure. A gap shorter than a week is called by its real length, not «أسبوع». */
  function weekLine(days, items) {
    var snaps = [];
    (Array.isArray(days) ? days : []).forEach(function (d) {
      if (d && typeof d.date === 'string' && !isNaN(Date.parse(d.date))) { snaps.push(d); }
    });
    snaps.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    var uniq = [];
    snaps.forEach(function (d) { if (!uniq.length || uniq[uniq.length - 1].date !== d.date) { uniq.push(d); } });
    if (uniq.length < 2) { return { waiting: true, days: uniq.length }; }
    var latest = uniq[uniq.length - 1], lt = Date.parse(latest.date), weekAgo = lt - 7 * 86400000, base = null;
    uniq.forEach(function (d) { var t = Date.parse(d.date); if (t <= weekAgo && (!base || t > Date.parse(base.date))) { base = d; } });
    if (!base) { base = uniq[0]; }
    var spanDays = Math.round((lt - Date.parse(base.date)) / 86400000);
    if (spanDays < 1) { return { waiting: true, days: uniq.length }; }
    var subs = null, a = base.counts && base.counts['youtube.subscribers'], b = latest.counts && latest.counts['youtube.subscribers'];
    if (typeof a === 'number' && isFinite(a) && typeof b === 'number' && isFinite(b)) { subs = { from: { date: base.date, v: a }, to: { date: latest.date, v: b }, delta: b - a }; }
    var views = null;
    if (base.videos && typeof base.videos === 'object' && latest.videos && typeof latest.videos === 'object') {
      var sum = 0, n = 0;
      Object.keys(latest.videos).forEach(function (url) {
        var cur = latest.videos[url], was = base.videos[url];
        if (!cur || typeof cur.v !== 'number' || !isFinite(cur.v)) { return; }
        if (!was || typeof was.v !== 'number' || !isFinite(was.v)) { return; }
        sum += cur.v - was.v; n++;
      });
      if (n > 0) { views = { delta: sum, videos: n }; }
    }
    var newest = null;
    (Array.isArray(items) ? items : []).forEach(function (it) {
      if (!it || typeof it.url !== 'string' || !isTime(it.date)) { return; }
      if (!newest || Date.parse(it.date) > Date.parse(newest.date)) { newest = { title: typeof it.title === 'string' ? it.title : '', date: it.date }; }
    });
    if (!subs && !views && !newest) { return { waiting: true, days: uniq.length }; }
    return { waiting: false, subs: subs, views: views, newest: newest, spanDays: spanDays, from: base.date, to: latest.date };
  }

  /* المنصة دي أحسن من الأسبوع اللي فات؟: the newest reading of one platform metric next to the reading a real week
     earlier. Fewer than 14 history points waits. The earlier side must be 6 or 7 days back: an 8-9 day gap is not
     "last week" and returns missingWeek instead of a delta. A missing reading is never read as zero. */
  function weekOverWeek(days, key) {
    var pts = [];
    (days || []).forEach(function (d) {
      if (!d || typeof d.date !== 'string') { return; }
      var v = d.counts ? d.counts[key] : undefined;
      if (typeof v === 'number' && isFinite(v)) { pts.push({ date: d.date, v: v }); }
    });
    if (pts.length < 14) { return { waiting: true, points: pts.length }; }
    var last = pts[pts.length - 1], lt = Date.parse(last.date + 'T12:00:00+04:00');
    var pick = null, pickAge = 0, six = null;
    for (var i = pts.length - 2; i >= 0; i--) {
      var age = Math.round((lt - Date.parse(pts[i].date + 'T12:00:00+04:00')) / 86400000);
      if (age === 7) { pick = pts[i]; pickAge = 7; break; }
      if (age === 6 && !six) { six = pts[i]; }
    }
    if (!pick && six) { pick = six; pickAge = 6; }
    if (!pick) { return { waiting: false, missingWeek: true, last: last, points: pts.length }; }
    return { waiting: false, missingWeek: false, last: last, prev: pick, days: pickAge, delta: last.v - pick.v };
  }

  /* صفحة الفيديو الواحدة: every stored reading of one video, the gain between consecutive readings, and its share
     of the channel's last-7-days view gains. A video with no saved reading waits; one reading shows itself with no
     gain rather than a zero gain. The share only counts videos read on both sides of the week, and a zero total has
     no share at all. */
  function videoDetail(days, url) {
    var rows = [], title = '';
    (days || []).forEach(function (d) {
      if (!d || typeof d.date !== 'string' || !d.videos) { return; }
      var v = d.videos[url];
      if (!v || typeof v.v !== 'number' || !isFinite(v.v)) { return; }
      if (v.t) { title = v.t; }
      rows.push({ date: d.date, v: v.v });
    });
    if (!rows.length) { return { waiting: true, title: '', readings: [], gains: [], share: null }; }
    var gains = [];
    for (var i = 1; i < rows.length; i++) { gains.push({ from: rows[i - 1].date, to: rows[i].date, delta: rows[i].v - rows[i - 1].v }); }
    var last = rows[rows.length - 1], lt = Date.parse(last.date + 'T12:00:00+04:00');
    var snaps = (days || []).filter(function (d) { return d && typeof d.date === 'string' && d.videos; });
    var latest = snaps.length ? snaps[snaps.length - 1] : null;
    var mine = null, total = 0, comparable = 0;
    if (latest && latest.date === last.date) {
      var startT = lt - 7 * 86400000, base = null;
      for (var j = snaps.length - 1; j >= 0; j--) {
        if (Date.parse(snaps[j].date + 'T12:00:00+04:00') <= startT) { base = snaps[j]; break; }
      }
      if (base) {
        Object.keys(latest.videos).forEach(function (u) {
          var nw = latest.videos[u], was = base.videos[u];
          if (!nw || !was || typeof nw.v !== 'number' || typeof was.v !== 'number') { return; }
          var g = nw.v - was.v;
          if (g <= 0) { return; }
          total += g; comparable += 1;
          if (u === url) { mine = g; }
        });
      }
    }
    return { waiting: false, title: title, readings: rows, gains: gains, share: (total > 0 && mine !== null) ? { mine: mine, total: total, comparable: comparable } : null };
  }

  /* العنوان اتغيّر؟ A video's title changing between two stored readings. The per-video snapshots keep the title as
     the platform showed it that day, so a change is an observation about our own records: it never claims the change
     caused anything. A missing or empty title on either side is not a change, and only that video's own consecutive
     titled readings are compared. */
  function titleChanges(days) {
    var snaps = [];
    (Array.isArray(days) ? days : []).forEach(function (d) {
      if (d && typeof d.date === 'string' && !isNaN(Date.parse(d.date)) && d.videos && typeof d.videos === 'object') { snaps.push(d); }
    });
    snaps.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    var uniq = [];
    snaps.forEach(function (d) { if (!uniq.length || uniq[uniq.length - 1].date !== d.date) { uniq.push(d); } });
    if (uniq.length < 2) { return { waiting: true, days: uniq.length }; }
    var last = {}, reads = {}, rows = [], comparable = 0;
    uniq.forEach(function (d) {
      Object.keys(d.videos).forEach(function (url) {
        var r = d.videos[url];
        if (!r || typeof r.v !== 'number' || !isFinite(r.v)) { return; }
        var t = typeof r.t === 'string' ? r.t.trim() : '';
        if (!t) { return; }
        reads[url] = (reads[url] || 0) + 1;
        if (reads[url] === 2) { comparable += 1; }
        var was = last[url];
        if (was && was.title !== t) { rows.push({ url: url, from: was, to: { date: d.date, title: t } }); }
        last[url] = { date: d.date, title: t };
      });
    });
    rows.sort(function (a, b) { return a.to.date < b.to.date ? 1 : (a.to.date > b.to.date ? -1 : 0); });
    return { waiting: false, rows: rows, changed: rows.length, readings: uniq.length, videos: Object.keys(last).length, comparable: comparable, from: uniq[0].date, to: uniq[uniq.length - 1].date };
  }

  /* الملف سليم؟ A read-only pass over the stored readings, so an odd number on a card can be checked against the data
     behind it. It names the row it is unhappy with, counts what it read, and never edits or invents anything. Any
     date after today in Dubai is called out as a future date. */
  function historyHealth(days) {
    var rows = [], seen = {}, prevDate = null, count = 0, vids = 0, nowDubai;
    nowDubai = new Date(Date.now() + 4 * 3600 * 1000).toISOString().slice(0, 10);
    if (!Array.isArray(days)) { return { ok: false, rows: [{ kind: 'file', date: '', detail: 'القراءات مش قايمة' }], days: 0, videos: 0 }; }
    days.forEach(function (d, i) {
      count += 1;
      if (!d || typeof d !== 'object') { rows.push({ kind: 'day', date: '', detail: 'قراءة رقم ' + (i + 1) + ' مش كائن' }); return; }
      var date = typeof d.date === 'string' ? d.date : '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) {
        rows.push({ kind: 'date', date: date, detail: 'تاريخ مش مفهوم في قراءة رقم ' + (i + 1) });
      } else {
        if (seen[date]) { rows.push({ kind: 'dup', date: date, detail: 'نفس اليوم متكرر أكتر من مرة' }); }
        seen[date] = 1;
        if (prevDate && date < prevDate) { rows.push({ kind: 'order', date: date, detail: 'اليوم ده جاي قبل اللي قبله في الترتيب' }); }
        if (date > nowDubai) { rows.push({ kind: 'future', date: date, detail: 'تاريخ في المستقبل' }); }
        prevDate = date;
      }
      if (!d.counts || typeof d.counts !== 'object' || Array.isArray(d.counts)) { rows.push({ kind: 'counts', date: date, detail: 'مفيش أرقام منصات في القراءة دي' }); }
      if (d.videos !== undefined) {
        if (!d.videos || typeof d.videos !== 'object' || Array.isArray(d.videos)) { rows.push({ kind: 'videos', date: date, detail: 'قراءات الفيديوهات مش كائن' }); }
        else {
          Object.keys(d.videos).forEach(function (u) {
            var r = d.videos[u];
            if (!r || typeof r.v !== 'number' || !isFinite(r.v) || r.v < 0) { rows.push({ kind: 'video', date: date, detail: 'قراءة فيديو من غير رقم: ' + u }); }
            else { vids += 1; }
          });
        }
      }
    });
    return { ok: rows.length === 0, rows: rows, days: count, videos: vids };
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { validate: validate, IDS: IDS, nextGoal: nextGoal, lastVideo: lastVideo, streak: streak, milestones: milestones, etaGoal: etaGoal, longtail: longtail, gap: gap, gainBuckets: gainBuckets, videoTimeline: videoTimeline, weekday: weekday, unreadVideos: unreadVideos, vanish: vanish, weekLine: weekLine, weekOverWeek: weekOverWeek, videoDetail: videoDetail, titleChanges: titleChanges, historyHealth: historyHealth }; } else { root.StatsValidate = { validate: validate, IDS: IDS, nextGoal: nextGoal, lastVideo: lastVideo, streak: streak, milestones: milestones, etaGoal: etaGoal, longtail: longtail, gap: gap, gainBuckets: gainBuckets, videoTimeline: videoTimeline, weekday: weekday, unreadVideos: unreadVideos, vanish: vanish, weekLine: weekLine, weekOverWeek: weekOverWeek, videoDetail: videoDetail, titleChanges: titleChanges, historyHealth: historyHealth }; }
})(typeof self !== 'undefined' ? self : this);
