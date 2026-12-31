/* أرقام المهندس: dashboard. Reads data.json (contract version 1), shows plain-language cards. Unknown numbers are never shown as 0. */
(function () {
  'use strict';
  var LAST_KEY = 'ms-last-data', POLL_MS = 60000, OLD_MS = 24 * 3600 * 1000, NUDGE_DAYS = 7, OK_MS = 26 * 3600 * 1000, STALE_MS = 48 * 3600 * 1000;
  var ACCENT = { youtube: '#ff4d4d', facebook: '#4c8dff', instagram: '#e1569b', tiktok: '#22d3ee', pinterest: '#f4511e', blogger: '#fb923c', site: '#a78bfa', trendradar_youtube: '#34d399' };
  var MONO = { youtube: 'YT', facebook: 'FB', instagram: 'IG', tiktok: 'TT', pinterest: 'PI', blogger: 'BL', site: 'WEB', trendradar_youtube: 'TR' };
  var HEAD = { youtube: ['subscribers', 'views_last_13_videos', 'videos'], facebook: ['followers', 'reach_7d', 'engagement_7d'], instagram: ['followers', 'media', 'post_reach'], tiktok: ['followers', 'videos', 'likes_total'], pinterest: ['followers', 'pins', 'monthly_views'], blogger: ['views_all_time', 'views_today', 'posts'], site: ['visits'], trendradar_youtube: ['subscribers', 'videos', 'lifetime_views_per_video_sum'] };
  var FOLLOW = { youtube: 'subscribers', facebook: 'followers', instagram: 'followers', tiktok: 'followers', pinterest: 'followers' };
  var ITEMS_TITLE = { youtube: 'آخر الفيديوهات', facebook: 'أعلى المنشورات', instagram: 'المنشورات', pinterest: 'الدبابيس', blogger: 'المشاهدات لكل مقال', trendradar_youtube: 'آخر الفيديوهات' };
  var SOURCE_TXT = { public: 'من صفحة عامة', api: 'من واجهة المنصة الرسمية', login: 'محتاج دخول صاحب الحساب', owner: 'من إحصائيات الحساب نفسه', none: 'مفيش قياس لسه' };
  var ICON = {
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 12.5l2.8 2.8L16 9.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    wait: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    off: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 12h8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    old: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    net: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9a14 14 0 0 1 18 0M6 12.5a9 9 0 0 1 12 0M9 16a4.5 4.5 0 0 1 6 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    go: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M10 8.5l6 3.5-6 3.5z" fill="currentColor"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 18h5M10.5 21h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 3a6 6 0 0 1 3.5 10.9c-.6.5-1 1.1-1 2.1h-5c0-1-.4-1.6-1-2.1A6 6 0 0 1 12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10h18M8 3v4M16 3v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M9 15l2 2 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  var state = { data: null, hist: null, histState: 'loading', from: 'none', error: '', loading: false };
  var $main = document.getElementById('main'), $strip = document.getElementById('strip'), $title = document.getElementById('title'), $back = document.getElementById('back'), $refresh = document.getElementById('refresh');

  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) { Object.keys(attrs).forEach(function (k) { if (k === 'html') { e.innerHTML = attrs[k]; } else if (k === 'text') { e.textContent = attrs[k]; } else { e.setAttribute(k, attrs[k]); } }); }
    (kids || []).forEach(function (c) { if (c) { e.appendChild(c); } });
    return e;
  }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }
  function plural(n, one, two, few, many) { if (n === 1) { return one; } if (n === 2) { return two; } if (n <= 10) { return n + ' ' + few; } return n + ' ' + many; }
  var UNIT_WORDS = { subscribers: ['مشترك', 'مشتركين', 'مشتركين', 'مشترك'], followers: ['متابع', 'متابعين', 'متابعين', 'متابع'] };
  function ago(iso, now) {
    var s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
    if (s < 60) { return 'دلوقتي'; }
    var m = Math.round(s / 60); if (m < 60) { return 'من ' + plural(m, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة'); }
    var hh = Math.round(m / 60); if (hh < 24) { return 'من ' + plural(hh, 'ساعة', 'ساعتين', 'ساعات', 'ساعة'); }
    var d = Math.round(hh / 24); return 'من ' + plural(d, 'يوم', 'يومين', 'أيام', 'يوم');
  }
  function day(iso) { try { return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', timeZone: 'Asia/Dubai' }).format(new Date(iso)); } catch (e) { return ''; } }
  function dayNb(iso) { return day(iso).replace(' ', '\u00A0'); }
  /* تاريخ من أي شكل: نقاط المحور الزمني بتيجي بتوقيت النشر الكامل (ISO)، وdayNb محتاج يوم بس. */
  function dayOf(v) { return dayNb(String(v).slice(0, 10) + 'T12:00:00+04:00'); } /* رقم اليوم والشهر كلمة واحدة عند الالتفاف: السطر ميخلّيش الشهر لوحده (Saif/Yasser) */
  /* لون الكارت بيتحدد بأقدم رقم ظاهر عليه، مش بأحدث قراءة: رقم اتقري من ساعة ما يخبّيش رقم عنده يومين.
     نفس حدود البناء: الرقم العام بيتقري كل ساعة (أخضر لحد ٢٦ ساعة)، رقم صاحب الحساب طازج لحد ٤٨ ساعة (أصفر)، بعدها أحمر. */
  function worstAge(p, now) {
    var w = null;
    p.metrics.forEach(function (m) { if (m.state === 'ok' && m.read_at) { var a = now - Date.parse(m.read_at); if (w === null || a > w) { w = a; } } });
    return w;
  }
  function tier(age) { return age <= OK_MS ? 'ok' : (age <= STALE_MS ? 'stale' : 'old'); }
  function chipFor(p, now) {
    var w = worstAge(p, now);
    if (w !== null && p.state !== 'waiting' && p.state !== 'unavailable') {
      if (w > STALE_MS) { return ['old', 'رقم قديم', ICON.old]; }
      if (w > OK_MS) { return ['stale', 'أقدم من يوم', ICON.old]; }
    }
    if (p.state === 'ok') { return ['ok', 'محدّث', ICON.ok]; }
    if (p.state === 'partial') { return ['partial', 'ناقص، في أرقام مستنية', ICON.wait]; }
    if (p.state === 'unavailable') { return ['unavailable', 'مش متاح لسه', ICON.off]; }
    return ['waiting', 'مستني الرقم', ICON.wait];
  }
  function chipEl(c) { var e = h('span', { class: 'chip ' + c[0], html: c[2] }); e.appendChild(h('span', { text: c[1] })); return e; }
  function valEl(m, cls) {
    if (m.state === 'ok') { return h('div', { class: cls || 'v', text: fmt(m.value) }); }
    if (m.state === 'unavailable') { return h('div', { class: (cls || 'v') + ' u', text: 'مش متاح' }); }
    return h('div', { class: (cls || 'v') + ' w', text: 'مستني الرقم' });
  }
  /* الرقم الجاي: only for a follower count that is a real number (state ok). Waiting or unavailable gets no bar, never a bar at 0. */
  function goalEl(p) {
    var k = FOLLOW[p.id], m = k ? metricByKey(p, k) : null;
    if (!m || m.state !== 'ok') { return null; }
    var g = window.StatsValidate.nextGoal(m.value);
    if (!g) { return null; }
    var label = 'الرقم الجاي: ' + fmt(g.next) + ' ' + m.label + '، باقي ' + fmt(g.left);
    var bar = h('div', { class: 'gtrack', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(g.pct), 'aria-label': label }, [h('span', { class: 'gfill', style: 'width:' + g.pct + '%' })]);
    return h('div', { class: 'goal' }, [h('div', { class: 'gtxt' }, [h('span', { text: 'الرقم الجاي ' }), h('b', { text: fmt(g.next) }), h('span', { class: 'gleft', text: 'باقي ' + fmt(g.left) })]), bar]);
  }
  function metricByKey(p, k) { for (var i = 0; i < p.metrics.length; i++) { if (p.metrics[i].key === k) { return p.metrics[i]; } } return null; }
  /* آخر فيديو كان امتى: small card on home for the main YouTube channel. Hidden completely when no video has a usable date.
     After NUDGE_DAYS it turns into a nudge: the headline and the icon change too, not only the colour. */
  function lastVidEl(d, now) {
    var p = null;
    d.platforms.forEach(function (x) { if (x.id === 'youtube') { p = x; } });
    var lv = p && window.StatsValidate.lastVideo ? window.StatsValidate.lastVideo(p.items, now) : null;
    if (!lv) { return null; }
    var nudge = lv.days >= NUDGE_DAYS;
    var when = lv.days === 0 ? 'نزل النهارده' : lv.days === 1 ? 'نزل امبارح' : 'نزل من ' + (lv.days === 2 ? 'يومين' : lv.days + ' ' + (lv.days <= 10 ? 'أيام' : 'يوم'));
    var tx = h('div', { class: 'lvtx' }, [
      h('h2', { text: nudge ? 'وقت فيديو جديد؟' : 'آخر فيديو على يوتيوب' }),
      h('p', { class: 'lvt', text: '«' + lv.title + '»' }),
      h('p', { class: 'lvw', text: when + ' · ' + day(lv.date) })
    ]);
    return h('section', { class: 'lastvid' + (nudge ? ' nudge' : '') }, [h('span', { class: 'lvic', html: nudge ? ICON.bulb : ICON.play }), tx]);
  }


  /* سلسلة النشر: small home card under the latest-video card. All counting lives in StatsValidate.streak; here
     we only phrase it. A run reaching the oldest visible day gets "على الأقل" - the items hold only the newest
     handful per platform, so a longer claim would be invented. A broken streak shows as a quiet amber state with
     the real last publish day; it is measured, never guessed. Nothing dated anywhere = no card. */
  function streakEl(d, now) {
    var s = window.StatsValidate.streak(d.platforms, now);
    if (!s) { return null; }
    var gap = s.current === 0;
    var n;
    if (gap) {
      n = 'آخر يوم فيه نشر: ' + day(s.latest + 'T12:00:00+04:00');
    } else {
      n = 'بتنشر كل يوم من ' + plural(s.current, 'يوم واحد', 'يومين', 'أيام', 'يوم') + (s.capped ? ' على الأقل' : '');
    }
    var b = 'أطول سلسلة في الفترة دي: ' + plural(s.best, 'يوم واحد', 'يومين', 'أيام', 'يوم') + (s.bestCapped ? ' على الأقل' : '');
    if (s.capped || s.bestCapped) { b += ' - «على الأقل» لأن الحسبة من أحدث المنشورات المتسجّلة بس'; }
    return h('section', { class: 'streakcard' + (gap ? ' gap' : '') }, [
      h('span', { class: 'stic', html: ICON.cal }),
      h('div', { class: 'sttx' }, [
        h('h2', { text: 'سلسلة النشر' }),
        h('p', { class: 'stn', text: n }),
        h('p', { class: 'stb', text: b }),
        h('p', { class: 'stb', text: 'بيعدّ النشر على كل المنصات اللي التطبيق بيتابعها، مش منصة واحدة بس.' })
      ])
    ]);
  }

  /* رحلة المشتركين: milestone timeline for YouTube subscribers from history.json (public reads only). Each reached milestone shows the first day a reading showed it;
     milestones passed before the first reading are one honest line, never a made-up date. Hidden when there is no usable reading. */
  function milesEl() {
    if (!histOk(state.hist)) { return null; }
    var s = window.StatsValidate.milestones(state.hist.days, 'youtube.subscribers');
    if (!s) { return null; }
    /* توصل إمتى؟: ETA chip under the milestone list. All the maths lives in StatsValidate.etaGoal; here we only phrase it.
       Under 3 readings the chip says so instead of vanishing, a flat run says there is no estimate yet, and a real pace shows
       a range between the faster and the slower recent window - never one confident day. */
    var eta = window.StatsValidate.etaGoal ? window.StatsValidate.etaGoal(state.hist.days, 'youtube.subscribers') : null;
    var etaEl = null;
    if (eta === null) { etaEl = h('p', { class: 'meta' }, [h('b', { text: 'توصل إمتى؟ ' }), h('span', { text: 'لسه بدري نقدّر: محتاجين ٣ قراءات يومية على الأقل.' })]); }
    else if (eta.flat) { etaEl = h('p', { class: 'meta' }, [h('b', { text: 'توصل إمتى؟ ' }), h('span', { text: 'مفيش زيادة في القراءات الأخيرة، مفيش تقدير لسه. التقدير بيظهر أول ما الرقم يزيد.' })]); }
    else {
      var when = eta.early === eta.late ? 'حوالي يوم ' + dayNb(eta.early + 'T12:00:00+04:00') : 'بين ' + dayNb(eta.early + 'T12:00:00+04:00') + ' و ' + dayNb(eta.late + 'T12:00:00+04:00');
      etaEl = h('p', { class: 'meta' }, [h('b', { text: 'توصل إمتى؟ ' }), h('span', { text: fmt(eta.next) + ' مشترك ' + when + '. ' }), h('span', { class: 'mnote', text: 'تقدير من سرعة آخر القراءات اليومية العامة، مش وعد.' })]);
    }
    var ul = h('ul', { class: 'mlist' });
    if (s.before !== null) { ul.appendChild(h('li', { class: 'done' }, [h('span', { class: 'mdot', 'aria-hidden': 'true', text: '✓' }), h('span', { text: fmt(s.before) + ' مشترك أو أكتر: قبل ما نبدأ نسجّل (من ' + day(s.start + 'T12:00:00+04:00') + ')' })])); }
    s.reached.forEach(function (r) { ul.appendChild(h('li', { class: 'done' }, [h('span', { class: 'mdot', 'aria-hidden': 'true', text: '✓' }), h('span', { text: fmt(r.m) + ' مشترك: اتسجّل يوم ' + dayNb(r.date + 'T12:00:00+04:00') })])); });
    if (s.next !== null) { ul.appendChild(h('li', { class: 'todo' }, [h('span', { class: 'mdot', 'aria-hidden': 'true', text: '○' }), h('span', { text: fmt(s.next) + ' مشترك: باقي ' + fmt(s.left) })])); }
    var big = 1000;
    var head = s.current >= big ? 'عدّيت الألف مشترك' : 'باقي ' + fmt(big - s.current) + ' على الألف مشترك';
    return h('section', { class: 'milescard', 'aria-labelledby': 'mh' }, [
      h('h2', { id: 'mh', text: 'رحلة المشتركين' }),
      h('p', { class: 'mhead', text: 'دلوقتي ' + fmt(s.current) + ' مشترك على يوتيوب، ' + head }),
      ul,
      etaEl,
      h('p', { class: 'mnote', text: 'التاريخ هو أول يوم قراءة عامة ظهر فيه الرقم، مش اللحظة بالظبط.' })
    ]);
  }

  /* قبل وبعد: the daily public reads in history.json, first against latest, per platform. A platform needs readings on two different days to say anything; with no usable history the section hides completely. The numbers come only from history.json (public reads), never from the owner-side data.json. */
  function histOk(hj) { return hj && hj.version === 1 && Array.isArray(hj.days) && hj.days.every(function (d) { return d && typeof d.date === 'string' && d.counts && typeof d.counts === 'object'; }); }
  /* خط الترند: صورة مصغّرة من نفس نقط التاريخ (أقدم نقطة شمال، أحدث نقطة يمين). خط مستوي معناه الرقم ثابت بجد، مش إن الرسمة مكسورة. */
  function sparkEl(pts, dc) {
    if (pts.length < 2) { return null; }
    var W = 64, H = 24, mn = Math.min.apply(null, pts), mx = Math.max.apply(null, pts), span = mx - mn, xy = [];
    pts.forEach(function (v, i) {
      var x = Math.round((1 + i / (pts.length - 1) * (W - 2)) * 10) / 10;
      var y = span === 0 ? H / 2 : Math.round((H - 3 - (v - mn) / span * (H - 6)) * 10) / 10;
      xy.push(x + ',' + y);
    });
    return '<svg class="baspark ' + dc + '" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true"><polyline points="' + xy.join(' ') + '"/></svg>';
  }
  function beforeAfterEl(d) {
    var hist = state.hist; if (!histOk(hist) || hist.days.length < 2) { return null; }
    var keys = ['youtube.subscribers', 'facebook.followers', 'instagram.followers', 'tiktok.followers', 'pinterest.followers'], rows = [], waits = [], best = null;
    keys.forEach(function (k) {
      var pts = [];
      hist.days.forEach(function (dd) { var v = dd.counts[k]; if (typeof v === 'number' && isFinite(v)) { pts.push({ date: dd.date, v: v }); } });
      var pid = k.split('.')[0], mk = k.split('.')[1], p = null;
      d.platforms.forEach(function (x) { if (x.id === pid) { p = x; } });
      var name0 = p ? p.name : pid;
      /* أكبر قفزة يومية: a gain counts only between readings on back-to-back days - the same gain spread over a gap is not "يومية", so it never qualifies. */
      for (var bi = 1; bi < pts.length; bi++) { var gap = Date.parse(pts[bi].date) - Date.parse(pts[bi - 1].date), jump = pts[bi].v - pts[bi - 1].v; if (gap === 86400000 && jump > 0 && (!best || jump > best.jump)) { best = { name: name0, jump: jump, date: pts[bi].date }; } }
      if (!pts.length) { return; } /* no public reading ever: the main card already says the number is waiting */
      if (pts.length < 2 || pts[0].date === pts[pts.length - 1].date) { waits.push({ name: name0, date: pts[0].date }); return; } /* one day only: say so instead of vanishing */
      var m = p ? metricByKey(p, mk) : null;
      rows.push({ name: name0, label: m ? m.label : '', pts: pts.map(function (x) { return x.v; }), dpts: pts, first: pts[0], last: pts[pts.length - 1], delta: pts[pts.length - 1].v - pts[0].v });
    });
    if (!rows.length && !waits.length) { return null; }
    var sec = h('section', { class: 'ba' });
    sec.appendChild(h('h2', { text: 'قبل وبعد' }));
    sec.appendChild(h('p', { class: 'banote', text: 'التغيّر في المتابعين من قراءات الصفحات العامة اليومية، من أول يوم اتسجّل لحد آخر يوم.' }));
    /* عدّاد القراءات: بيطلع كل يوم مع القراءة الجديدة، وآخر قراءة بتفضح لو التحديث اليومي وقف. */
    sec.appendChild(h('p', { class: 'bameta' }, [h('span', { class: 'bamcount', text: 'القراءات اليومية المتسجّلة: ' + fmt(hist.days.length) + ' ' }), h('span', { class: 'bamlast' }, [h('span', { class: 'bamdot', text: '· ' }), h('span', { text: 'آخرها ' + dayNb(hist.days[hist.days.length - 1].date + 'T12:00:00+04:00') })])])); /* النص التاني بياخد سطر لوحده تحت 420px، والنقطة بتتخبّى معاه (Saif) */
    /* العمر ملزوق (من 4 أيام): الوحدة ماتنزلش لوحدها في سطر تاني. تنبيه التحديث اليومي: لو آخر قراءة في history.json أقدم من يومين، بيظهر سطر كهرماني. لو طازجة مفيش حاجة تتضاف. */
    var lastDay = hist.days[hist.days.length - 1].date, todayDubai = '';
    try { todayDubai = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Dubai' }).format(new Date()); } catch (e) { todayDubai = ''; }
    var lateDays = todayDubai ? Math.round((Date.parse(todayDubai) - Date.parse(lastDay)) / 86400000) : 0;
    if (lateDays > 2) { sec.appendChild(h('p', { class: 'bastale', role: 'status', text: 'التحديث اليومي متأخر: آخر قراءة ' + ('من ' + plural(lateDays, 'يوم', 'يومين', 'أيام', 'يوم')).replace(/ /g, '\u00A0') })); }
    if (rows.length) {
      var total = rows.reduce(function (a2, r) { return a2 + r.delta; }, 0);
      var tc = total > 0 ? 'up' : (total < 0 ? 'down' : 'flat'), ttxt = total > 0 ? '+' + fmt(total) : fmt(total);
      sec.appendChild(h('p', { class: 'batotal' }, [
        h('span', { text: 'إجمالي التغيير من أول التسجيل: ' }),
        h('span', { class: 'badelta ' + tc, dir: 'ltr', text: ttxt })
      ]));
    }
    /* آخر أسبوع: آخر 7 قراءات يومية (مش 7 أيام تقويم - لو فيه فجوة التسمية بتقول المدى الحقيقي). بيظهر من 7 أيام مسجّلة وطالع، وكل منصة محسوبة من قراءاتها جوه النافذة بس. */
    var wdates = {}, wn0 = 0; hist.days.forEach(function (dd2) { if (!wdates[dd2.date]) { wdates[dd2.date] = 1; wn0++; } });
    var wwin = wn0 >= 7 ? hist.days.slice(-7) : null, wsum = 0, wmeasured = 0;
    if (wwin) {
      var wstart = wwin[0].date;
      rows.forEach(function (r3) {
        var wp = r3.dpts.filter(function (x3) { return x3.date >= wstart; });
        r3.wdelta = wp.length >= 2 ? wp[wp.length - 1].v - wp[0].v : null;
        if (r3.wdelta !== null) { wsum += r3.wdelta; wmeasured++; }
      });
      if (wmeasured > 0) {
        var wc = wsum > 0 ? 'up' : (wsum < 0 ? 'down' : 'flat'), wtxt = wsum > 0 ? '+' + fmt(wsum) : fmt(wsum);
        sec.appendChild(h('p', { class: 'baweek' }, [
          h('span', { text: 'آخر 7 قراءات: ' }),
          h('span', { class: 'badelta ' + wc, dir: 'ltr', text: wtxt }),
          h('span', { class: 'baweekdates', text: ' ' + dayNb(wwin[0].date + 'T12:00:00+04:00') + ' - ' + dayNb(wwin[wwin.length - 1].date + 'T12:00:00+04:00') })
        ]));
      }
    }
    if (best) { sec.appendChild(h('p', { class: 'bajump' }, [h('span', { text: 'أكبر قفزة يومية: ' + best.name + ' ' }), h('span', { class: 'badelta up', dir: 'ltr', text: '+' + fmt(best.jump) }), h('span', { class: 'bajday', text: ' يوم ' + dayNb(best.date + 'T12:00:00+04:00') })])); }
    var ul = h('ul', { class: 'balist' });
    var maxDelta = rows.reduce(function (m2, r) { return Math.max(m2, r.delta); }, 0);
    rows.forEach(function (r) {
      var dc = r.delta > 0 ? 'up' : (r.delta < 0 ? 'down' : 'flat');
      var dtxt = r.delta > 0 ? '+' + fmt(r.delta) : fmt(r.delta);
      /* أقل/أعلى قراءة: أول وآخر قراءة لوحدهم بيخبّوا هبوط أو قمة في النص (Sherif) - ومنصة ثابتة ماتقولش حاجة. */
      var mn2 = Math.min.apply(null, r.pts), mx2 = Math.max.apply(null, r.pts);
      ul.appendChild(h('li', null, [
        h('span', { class: 'baname', text: r.name }),
        h('span', { class: 'bavals', dir: 'ltr', text: fmt(r.first.v) + ' → ' + fmt(r.last.v) }),
        h('span', { class: 'badelta ' + dc, dir: 'ltr', text: dtxt }),
        h('span', { class: 'basparrow', html: sparkEl(r.pts, dc) || '' }),
        h('span', { class: 'badays' }, [
          r.delta === maxDelta && maxDelta > 0 ? h('span', { class: 'babest', text: 'الأعلى نموًا' }) : null,
          h('span', { class: 'badates', text: dayNb(r.first.date + 'T12:00:00+04:00') + ' - ' + dayNb(r.last.date + 'T12:00:00+04:00') }),
          (typeof r.wdelta === 'number' && r.wdelta !== 0) ? h('span', { class: 'basep wsep', text: '·' }) : null,
          (typeof r.wdelta === 'number' && r.wdelta !== 0) ? h('span', { class: 'baweekrow' }, [h('span', { text: 'آخر 7 قراءات: ' }), h('span', { class: 'badelta ' + (r.wdelta > 0 ? 'up' : 'down'), dir: 'ltr', text: r.wdelta > 0 ? '+' + fmt(r.wdelta) : fmt(r.wdelta) })]) : null,
          (mn2 !== mx2) ? h('span', { class: 'basep', text: '·' }) : null,
          (mn2 !== mx2) ? h('span', { class: 'barange', text: 'أقل ' + fmt(mn2) + ' · أعلى ' + fmt(mx2) }) : null
        ])
      ]));
    });
    waits.forEach(function (w0) {
      ul.appendChild(h('li', { class: 'bawait' }, [
        h('span', { class: 'baname', text: w0.name }),
        h('span', { class: 'bawaitmsg', text: 'لسه بنجمّع القراءات اليومية - أول قراءة اتسجّلت ' + dayNb(w0.date + 'T12:00:00+04:00') + '، والتغيير يظهر أول ما يكمل يومين.' })
      ]));
    });
    sec.appendChild(ul);
    return sec;
  }

  /* الفيديو اللي لسه شغّال: home card after قبل وبعد. All counting lives in StatsValidate.longtail; here only the
     rendering. Recording just started = an honest waiting line with the real number of recorded days, never invented
     numbers. No YouTube items at all = the card hides completely. */
  function vword(n2) { return n2 === 1 ? 'مشاهدة' : (n2 === 2 ? 'مشاهدتين' : (n2 <= 10 ? 'مشاهدات' : 'مشاهدة')); }
  function longtailEl(d) {
    var yt = null;
    d.platforms.forEach(function (x) { if (x.id === 'youtube') { yt = x; } });
    if (!yt) { return null; }
    var r = window.StatsValidate.longtail(state.hist && state.hist.days, yt.items || []);
    if (!r) { return null; }
    var sec = h('section', { class: 'ltcard', 'aria-labelledby': 'lth' });
    sec.appendChild(h('h2', { id: 'lth', text: 'الفيديو اللي لسه شغّال' }));
    if (r.waiting) {
      sec.appendChild(h('p', { class: 'ltnote', text: 'فيديوهات عدّى عليها أسبوع أو أكتر ولسه بتكسب مشاهدات - من القراءات اليومية للصفحة العامة.' }));
      sec.appendChild(h('p', { class: 'ltwait', text: 'لسه بنجمّع القراءات اليومية للفيديوهات' + (r.days ? ' (اتسجّل ' + plural(r.days, 'يوم واحد', 'يومين', 'أيام', 'يوم') + ')' : '') + '. أول مقارنة تظهر بعد يومين من التسجيل، ولما يبقى فيه 3 فيديوهات على الأقل ليها قراءتين.' }));
      return sec;
    }
    sec.appendChild(h('p', { class: 'ltnote', text: 'فيديوهات عدّى عليها أسبوع أو أكتر ولسه بتكسب مشاهدات - المدى المتسجّل: ' + plural(r.spanDays, 'يوم واحد', 'يومين', 'أيام', 'يوم') + ' (' + dayOf(r.from) + ' - ' + dayOf(r.to) + ').' }));
    if (!r.videos.length) {
      sec.appendChild(h('p', { class: 'ltwait', text: 'مفيش فيديو قديم كسب مشاهدات في المدى ده. أول ما حاجة تتحرك هتظهر هنا.' }));
      return sec;
    }
    var ul = h('ul', { class: 'ltlist' });
    r.videos.forEach(function (v) {
      ul.appendChild(h('li', null, [
        h('a', { class: 'lttitle', href: v.url, rel: 'noopener', target: '_blank', dir: 'auto', text: v.title }),
        h('span', { class: 'ltgain' }, [h('span', { class: 'badelta up', dir: 'ltr', text: '+' + fmt(v.gain) }), h('span', { text: ' ' + vword(v.gain) + ' جديدة' })])
      ]));
    });
    sec.appendChild(ul);
    return sec;
  }

  /* الزيادة اليومية شكلها إيه؟: the shape of the day-to-day subscriber gains (validate.js gainBuckets owns every rule).
     A single total hides whether a normal day is 0-1 or 5-6; this shows the distribution, the median, and how many days the
     counter went down (those are not gains and stay out of the bars). Under 14 measured days it says so instead of drawing. */
  function histoEl() {
    var hist = state.hist; if (!histOk(hist)) { return null; }
    var r = window.StatsValidate.gainBuckets(hist.days, 'youtube.subscribers');
    if (!r) { return null; }
    var sec = h('section', { class: 'histocard', 'aria-labelledby': 'histoh' });
    sec.appendChild(h('h2', { id: 'histoh', text: 'الزيادة اليومية شكلها إيه؟' }));
    sec.appendChild(h('p', { class: 'histonote', text: 'زيادة مشتركين يوتيوب في اليوم، من القراءات اليومية. اليوم اللي قبله مفيش قراءة مش بيتحسب - الزيادة موزّعة على فجوة مش زيادة يومية.' }));
    if (r.waiting) {
      sec.appendChild(h('p', { class: 'histowait', text: 'لسه بنجمّع الأيام' + (r.days ? ' (اتسجّل ' + plural(r.days, 'يوم واحد', 'يومين', 'أيام', 'يوم') + ')' : '') + '. الشكل يظهر بعد 14 يوم متسجّل على يومين ورا بعض.' }));
      return sec;
    }
    var maxCount = r.buckets.reduce(function (m, b) { return Math.max(m, b.count); }, 0);
    var bars = h('ul', { class: 'histobars' });
    r.buckets.forEach(function (b) {
      var pct = maxCount ? Math.round(b.count / maxCount * 100) : 0;
      bars.appendChild(h('li', null, [
        h('span', { class: 'histon', dir: 'ltr', text: fmt(b.count) }),
        h('span', { class: 'histotrack' }, [h('span', { class: 'histofill', style: 'height:' + Math.max(b.count ? 4 : 0, pct) + '%' })]),
        h('span', { class: 'histolab', dir: 'ltr', text: b.to === null ? b.from + '+' : b.from + '-' + b.to })
      ]));
    });
    sec.appendChild(bars);
    sec.appendChild(h('p', { class: 'histometa' }, [
      h('span', { text: 'الوسيط: ' }),
      h('span', { class: 'badelta up', dir: 'ltr', text: fmt(r.median) }),
      h('span', { text: ' في اليوم · أعلى يوم ' }),
      h('span', { class: 'badelta up', dir: 'ltr', text: '+' + fmt(r.max) }),
      h('span', { text: ' · ' + plural(r.days, 'يوم متسجّل', 'يومين متسجلين', 'أيام متسجلة', 'يوم متسجّل') + ' من ' + dayOf(r.from) + ' لـ' + dayOf(r.to) })
    ]));
    if (r.drops) { sec.appendChild(h('p', { class: 'histodrop', text: 'وفيه ' + plural(r.drops, 'يوم واحد', 'يومين', 'أيام', 'يوم') + ' نزل فيه الرقم - مش داخل الشكل.' })); }
    return sec;
  }

  /* الفيديوهات على المحور الزمني: publish day against the views each video collected inside its first recorded week
     (validate.js videoTimeline owns the window and the refusals). Videos without two readings a day apart are counted as
     "بيانات ناقصة", never drawn at zero; under 3 measured videos the card waits with the real numbers. */
  function timelineEl(d) {
    var yt = null;
    d.platforms.forEach(function (x) { if (x.id === 'youtube') { yt = x; } });
    if (!yt) { return null; }
    var r = window.StatsValidate.videoTimeline(state.hist && state.hist.days, yt.items || []);
    if (!r) { return null; }
    var sec = h('section', { class: 'tlcard', 'aria-labelledby': 'tlh' });
    sec.appendChild(h('h2', { id: 'tlh', text: 'الفيديوهات على المحور الزمني' }));
    if (r.waiting) {
      sec.appendChild(h('p', { class: 'tlnote', text: 'كل فيديو على يوم نشره، وارتفاعه المشاهدات اللي جمعها في أول أسبوع من القراءات.' }));
      sec.appendChild(h('p', { class: 'tlwait', text: 'لسه بدري: اتقاس ' + fmt(r.measured) + ' فيديو' + (r.missing ? ' و' + fmt(r.missing) + ' مالهمش قراءات كفاية' : '') + '. الرسم يظهر من 3 فيديوهات مقاسة.' }));
      return sec;
    }
    var W = 300, H = 96, PAD = 6, t0 = Date.parse(r.from), t1 = Date.parse(r.to), span = Math.max(1, t1 - t0);
    var bw = Math.max(6, Math.min(22, Math.floor((W - PAD * 2) / Math.max(1, r.points.length * 1.6))));
    var rects = '', labels = '';
    r.points.forEach(function (x, i) {
      var cx = PAD + Math.round((Date.parse(x.date) - t0) / span * (W - PAD * 2));
      var bh = r.maxViews ? Math.max(2, Math.round(x.views / r.maxViews * (H - 26))) : 2;
      var bx = Math.min(Math.max(PAD, cx - Math.round(bw / 2)), W - PAD - bw);
      rects += '<rect x="' + bx + '" y="' + (H - 18 - bh) + '" width="' + bw + '" height="' + bh + '" rx="2"/>';
      if (i === 0 || i === r.points.length - 1 || x.views === r.maxViews) { labels += '<text x="' + (bx + bw / 2) + '" y="' + (H - 5) + '" text-anchor="middle">' + (x.views === r.maxViews ? fmt(x.views) : '') + '</text>'; }
    });
    var svg = '<svg class="tlsvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + r.points.length + ' فيديو من ' + dayOf(r.from) + ' لـ' + dayOf(r.to) + '، أعلاها ' + fmt(r.maxViews) + ' مشاهدة في أول أسبوع">' + rects + labels + '<line x1="' + PAD + '" y1="' + (H - 18) + '" x2="' + (W - PAD) + '" y2="' + (H - 18) + '"/></svg>';
    sec.appendChild(h('div', { class: 'tlwrap', html: svg }));
    var best = r.points.reduce(function (m, x) { return (!m || x.views > m.views) ? x : m; }, null);
    if (best) {
      sec.appendChild(h('p', { class: 'tltop' }, [
        h('span', { text: 'الأعلى: ' }),
        h('a', { class: 'tltitle', href: best.url, rel: 'noopener', target: '_blank', dir: 'auto', text: best.title || 'فيديو' }),
        h('span', { class: 'badelta up', dir: 'ltr', text: ' ' + fmt(best.views) }),
        h('span', { text: ' ' + vword(best.views) + ' في أول أسبوع' })
      ]));
    }
    sec.appendChild(h('p', { class: 'tlmeta' }, [h('span', { text: 'المدى: ' + dayOf(r.from) + ' - ' + dayOf(r.to) + ' · ' + plural(r.points.length, 'فيديو واحد', 'فيديوهين', 'فيديوهات', 'فيديو') }), r.missing ? h('span', { class: 'tlmiss', text: ' · ' + fmt(r.missing) + ' بيانات ناقصة (أقل من قراءتين في أول أسبوع)' }) : null]));
    return sec;
  }

  /* ---------- strip ---------- */
  function renderStrip() {
    $strip.textContent = '';
    var d = state.data, now = Date.now();
    if (!d) { return; }
    var old = now - Date.parse(d.updated_at) > OLD_MS;
    var when = ago(d.updated_at, now);
    if (old) { $strip.appendChild(h('span', { class: 'pill old', html: ICON.old }, [h('span', { text: 'آخر تحديث ' + when + '، الأرقام قديمة' })])); }
    else { $strip.appendChild(h('span', { class: 'pill live', html: ICON.ok }, [h('span', { text: 'اتحدّثت ' + when })])); }
    if (state.from === 'saved' || !navigator.onLine) { $strip.appendChild(h('span', { class: 'pill offline', html: ICON.net }, [h('span', { text: 'أوفلاين: بعرض آخر أرقام محفوظة' })])); }
    if (d.sample === true) { $strip.appendChild(h('span', { class: 'pill sample', html: ICON.wait }, [h('span', { text: 'أرقام تجريبية مش حقيقية' })])); }
  }

  /* الفرق بين المنصتين: مين قدام وكام الفرق وهل بيقرب. الحساب كله في StatsValidate.gap؛ هنا الرسم بس.
     منصة من غير قراءة مش بتظهر خالص (مش صفر)، والجانب اللي قراءته أقدم من يوم بياخد وقته بلون تحذير
     ومفيش حكم على الاتجاه لحد قراءة جديدة. */
  function gapDeltaTxt(n2) { return (n2 > 0 ? '+' : '') + fmt(n2); }
  function gapEl(d) {
    var r = window.StatsValidate.gap ? window.StatsValidate.gap(state.hist && state.hist.days, d.platforms, Date.now()) : null;
    if (!r) { return null; }
    var now = Date.now(), sec = h('section', { class: 'gap', 'aria-labelledby': 'gaph' });
    sec.appendChild(h('h2', { id: 'gaph', text: 'الفرق بين المنصتين' }));
    sec.appendChild(h('p', { class: 'gapnote', text: 'أكبر منصتين عندهم رقم مقروء، والفرق بينهم من آخر قراءة لكل واحدة.' }));
    function sideEl(s) {
      var uw = UNIT_WORDS[s.key] || UNIT_WORDS.followers;
      var box = h('div', { class: 'gside' });
      box.appendChild(h('span', { class: 'gname', text: s.name }));
      box.appendChild(h('span', { class: 'gnum', dir: 'ltr', text: fmt(s.value) }));
      box.appendChild(h('span', { class: 'gunit', text: uw[0] }));
      box.appendChild(h('span', { class: 'gwhen' + (s.fresh ? '' : ' old') }, [h('span', { text: 'اتقرا ' }), h('span', { class: 'gtime', text: ago(s.read_at, now) })]));
      if (!s.fresh) { box.appendChild(h('span', { class: 'gstale', text: 'أقدم من يوم' })); }
      return box;
    }
    var mid = h('span', { class: 'gapmid' }, [h('span', { class: 'gv', text: r.gap === 0 ? 'متعادلين' : 'الفرق' })]);
    if (r.gap !== 0) { mid.appendChild(h('span', { class: 'gnum2', dir: 'ltr', text: fmt(r.gap) })); }
    sec.appendChild(h('div', { class: 'gaprow' }, [sideEl(r.a), mid, sideEl(r.b)]));
    var line = h('p', { class: 'gaptrend' });
    function txt(t) { line.appendChild(h('span', { text: t })); }
    function dlt(n2) { line.appendChild(h('span', { class: 'badelta ' + (n2 > 0 ? 'up' : (n2 < 0 ? 'down' : 'flat')), dir: 'ltr', text: gapDeltaTxt(n2) })); }
    /* النص بيطابق الحساب: النافذة آخر ٧ أيام مسجّلة في history.json، مش "آخر ٧ قراءات" ولا أسبوع تقويمي.
       واللي كسب صفر بيتكتب "ما كسبش" بدل "+0". */
    function gain(nm, d) { if (d === 0) { txt(' و' + nm + ' ما كسبش'); } else { txt(' و' + nm + ' كسب '); dlt(d); } }
    if (r.trend === 'closing') { txt('الفرق بيقرب: ' + r.a.name + ' كسب '); dlt(r.a.delta); gain(r.b.name, r.b.delta); txt(' في آخر ٧ أيام مسجلة.'); }
    else if (r.trend === 'opening') { txt('الفرق بيزيد: ' + r.a.name + ' كسب '); dlt(r.a.delta); gain(r.b.name, r.b.delta); txt(' في آخر ٧ أيام مسجلة.'); }
    else if (r.trend === 'flat') {
      if (r.a.delta === 0) { txt('الفرق ثابت: مفيش منصة كسبت في آخر ٧ أيام مسجلة.'); }
      else { txt('الفرق ثابت: الاتنين كسبوا '); dlt(r.a.delta); txt(' في آخر ٧ أيام مسجلة.'); }
    }
    else {
      var miss = [];
      if (r.a.delta === null) { miss.push(r.a.name); }
      if (r.b.delta === null) { miss.push(r.b.name); }
      line.className = 'gaptrend warn';
      if (r.why === 'stale') {
        var stale = [];
        if (!r.a.fresh) { stale.push(r.a.name); }
        if (!r.b.fresh) { stale.push(r.b.name); }
        txt('الفرق مش مقارنة نضيفة: رقم ' + stale.join(' و') + ' أقدم من يوم، ومفيش حكم على الاتجاه لحد قراءة جديدة.');
      } else if (miss.length) {
        txt('مفيش قراءتين لـ' + miss.join(' و') + ' في آخر ٧ أيام مسجلة، فمش بنقول الفرق بيقرب ولا بيزيد.');
      } else {
        txt('لسه بنجمّع قراءات كفاية للحكم على الفرق.');
      }
    }
    sec.appendChild(line);
    return sec;
  }

  /* نفس اليوم من الأسبوع اللي فات: the headline number against its reading on the same weekday last week.
     All matching lives in StatsValidate.weekday; here we only phrase it. The two dates are always named, a
     platform with no reading that day is named as missing (never 0), and the difference carries its own sign. */
  function weekdayEl(d) {
    var r = window.StatsValidate.weekday ? window.StatsValidate.weekday(state.hist && state.hist.days, d.platforms) : null;
    if (!r) { return null; }
    var sec = h('section', { class: 'wday', 'aria-labelledby': 'wdayh' });
    sec.appendChild(h('h2', { id: 'wdayh', text: 'نفس اليوم من الأسبوع اللي فات' }));
    if (r.waiting) {
      sec.appendChild(h('p', { class: 'wdnote', text: 'مفيش قراءة لنفس اليوم (' + dayOf(r.target) + ') في أي منصة، فمفيش مقارنة. القراءة الناقصة مش صفر.' }));
      return sec;
    }
    sec.appendChild(h('p', { class: 'wdnote', text: 'بنقارن قراءة ' + dayOf(r.today) + ' بقراءة ' + dayOf(r.target) + '، نفس اليوم من الأسبوع اللي فات بالظبط (٧ أيام).' }));
    var ul = h('ul', { class: 'wdlist' });
    r.rows.forEach(function (row) {
      var li = h('li', { class: 'wdrow' });
      li.appendChild(h('span', { class: 'wdname', text: row.name }));
      li.appendChild(h('span', { class: 'wdnow', dir: 'ltr', text: fmt(row.today.v) }));
      li.appendChild(h('span', { class: 'wdprev' }, [h('span', { text: 'كان ' }), h('span', { dir: 'ltr', text: fmt(row.last.v) })]));
      li.appendChild(h('span', { class: 'badelta ' + (row.delta > 0 ? 'up' : (row.delta < 0 ? 'down' : 'flat')), dir: 'ltr', text: (row.delta > 0 ? '+' : '') + fmt(row.delta) }));
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    if (r.missing.length) {
      sec.appendChild(h('p', { class: 'wdmiss', text: 'مفيش قراءة لنفس اليوم في: ' + r.missing.map(function (m) { return m.name; }).join('، ') + '. مش بنحسبها صفر.' }));
    }
    return sec;
  }
  /* فيديوهات مالهاش قراءة: which videos have no saved per-video reading at all. The count and the wording are
     the whole point: a missing reading is a gap in our own records, not a fact about the video. */
  function unreadEl(d) {
    var yt = null;
    d.platforms.forEach(function (x) { if (x.id === 'youtube') { yt = x; } });
    var r = window.StatsValidate.unreadVideos ? window.StatsValidate.unreadVideos(state.hist && state.hist.days, (yt && yt.items) || []) : null;
    if (!r) { return null; }
    var sec = h('section', { class: 'unread', 'aria-labelledby': 'unreadh' });
    sec.appendChild(h('h2', { id: 'unreadh', text: 'فيديوهات مالهاش قراءة' }));
    sec.appendChild(h('p', { class: 'unote', text: fmt(r.unread.length) + ' من ' + fmt(r.total) + ' فيديو مالهاش قراءة محفوظة. ده نقص في سجلاتنا، مش حكم على الفيديو.' }));
    if (!r.unread.length) { sec.appendChild(h('p', { class: 'uok', text: 'كل الفيديوهات ليها قراءة محفوظة.' })); return sec; }
    var ul = h('ul', { class: 'ulist' });
    r.unread.forEach(function (v) {
      var li = h('li', { class: 'uitem' });
      li.appendChild(h('span', { class: 'utitle', text: v.title || v.url, dir: 'auto' }));
      li.appendChild(h('span', { class: 'udate', text: v.date ? 'نشر ' + dayOf(v.date) : 'من غير تاريخ نشر' }));
      li.appendChild(h('span', { class: 'unone', text: 'مفيش قراءة' }));
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    return sec;
  }

  /* الأسبوع ده في سطر: نفس أرقام الكروت في سطر واحد قابل للنسخ. كل رقم فيه واخد تاريخ قراءته،
     والمدة بتتسمى بتاريخيها الحقيقيين — سطر اتنسخ وعاش بره الصفحة ماينفعش يبان رقم لحظي. */
  function weekLineEl(d) {
    var hist = state.hist; if (!histOk(hist)) { return null; }
    var yt = null;
    d.platforms.forEach(function (x) { if (x.id === 'youtube') { yt = x; } });
    var r = window.StatsValidate.weekLine ? window.StatsValidate.weekLine(hist.days, (yt && yt.items) || []) : null;
    if (!r) { return null; }
    var sec = h('section', { class: 'wlcard', 'aria-labelledby': 'wlh' });
    sec.appendChild(h('h2', { id: 'wlh', text: 'الأسبوع ده في سطر' }));
    if (r.waiting) {
      sec.appendChild(h('p', { class: 'wlnote', text: 'سطر واحد فيه المشتركين والمشاهدات وآخر فيديو، جاهز للنسخ.' }));
      sec.appendChild(h('p', { class: 'wlwait', text: 'لسه بدري: محتاج قراءتين بينهم يوم على الأقل' + (r.days ? ' (اتسجّل ' + plural(r.days, 'يوم واحد', 'يومين', 'أيام', 'يوم') + ')' : '') + '.' }));
      return sec;
    }
    var span = r.spanDays === 7 ? 'الأسبوع ده' : 'آخر ' + plural(r.spanDays, 'يوم', 'يومين', 'أيام', 'يوم');
    var parts = [];
    if (r.subs) {
      parts.push(r.subs.delta === 0 ? ('المشتركين زي ما هم ' + fmt(r.subs.to.v)) : ('المشتركين ' + (r.subs.delta > 0 ? '+' : '−') + fmt(Math.abs(r.subs.delta)) + ' (' + fmt(r.subs.from.v) + ' ← ' + fmt(r.subs.to.v) + ')'));
    }
    if (r.views) {
      parts.push(r.views.delta === 0 ? ('مشاهدات من غير زيادة على ' + fmt(r.views.videos) + ' فيديو') : ('مشاهدات +' + fmt(r.views.delta) + ' على ' + fmt(r.views.videos) + ' فيديو كانوا موجودين في الطرفين'));
    }
    if (r.newest) { parts.push('آخر فيديو: «' + r.newest.title + '» نزل ' + dayOf(r.newest.date)); }
    var line = span + ' (من ' + dayOf(r.from) + ' لـ ' + dayOf(r.to) + '): ' + parts.join(' · ') + ' — الأرقام من قراءة ' + dayOf(r.to) + '.';
    sec.appendChild(h('p', { class: 'wlnote', text: 'نفس أرقام الكروت في سطر واحد، بتواريخ قراءتها. ' + (r.spanDays === 7 ? '' : 'المدة أقل من أسبوع، فالسطر بيقول طولها الحقيقي.') }));
    var p = h('p', { class: 'wlline', dir: 'auto', text: line });
    sec.appendChild(p);
    var btn = h('button', { class: 'wlcopy', type: 'button', text: 'انسخ السطر' });
    var st = h('p', { class: 'wlstatus', role: 'status', 'aria-live': 'polite' });
    btn.addEventListener('click', function () {
      function done() { st.textContent = 'اتنسخ'; }
      function fail() { st.textContent = 'مقدرناش ننسخ — حدّد السطر وانسخه بإيدك.'; }
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(line).then(done, fail); return; }
      try {
        var ta = document.createElement('textarea'); ta.value = line; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta);
        ta.select(); document.execCommand('copy'); document.body.removeChild(ta); done();
      } catch (e) { fail(); }
    });
    sec.appendChild(btn);
    sec.appendChild(st);
    return sec;
  }

  /* الفيديو اللي اختفى من القايمة: قايمة القناة العامة اتقارنت في آخر قراءتين. الشرط صارم — مش ظاهر
     في القراءتين ورا بعض، وكان موجود قبلهم — والكلام «مش ظاهر»، مش إن الفيديو اتحذف. */
  function vanishEl() {
    var hist = state.hist; if (!histOk(hist)) { return null; }
    var r = window.StatsValidate.vanish ? window.StatsValidate.vanish(hist.days) : null;
    if (!r) { return null; }
    var sec = h('section', { class: 'vncard', 'aria-labelledby': 'vnh' });
    sec.appendChild(h('h2', { id: 'vnh', text: 'الفيديو اللي اختفى من القايمة' }));
    if (r.waiting) {
      sec.appendChild(h('p', { class: 'vnnote', text: 'بنقارن قايمة فيديوهات القناة بين آخر قراءتين. القايمة العامة آخر فيديوهات القناة بعدد ثابت، فالفيديو القديم بيخرج منها لما ينزل جديد — وده مش اختفاء.' }));
      sec.appendChild(h('p', { class: 'vnwait', text: 'لسه بدري: محتاج قراءتين مختلفتين' + (r.days ? ' (اتسجّل ' + plural(r.days, 'يوم واحد', 'يومين', 'أيام', 'يوم') + ')' : '') + '.' }));
      return sec;
    }
    var cmp = 'قارنّا قراءة ' + dayOf(r.compared[0]) + ' بقراءة ' + dayOf(r.compared[1]) + ' (القايمة فيها ' + fmt(r.cap) + ' فيديو).';
    sec.appendChild(h('p', { class: 'vnnote', text: cmp + ' الفيديو يدخل هنا لو كان في القايمة قبل كده، ومش ظاهر في القراءتين، وعدد الفيديوهات في القايمة قل فعلاً. ده نقص في سجلاتنا، مش دليل إن الفيديو اتشال.' }));
    if (!r.rows.length) { sec.appendChild(h('p', { class: 'vnok', text: 'مفيش فيديو اختفى من القايمة بين القراءتين دول.' })); return sec; }
    if (r.shrink) { sec.appendChild(h('p', { class: 'vnmiss', text: 'عدد الفيديوهات في القايمة قل من ' + fmt(r.shrink.from) + ' لـ ' + fmt(r.shrink.to) + ' من قراءة ' + dayOf(r.shrink.since) + '.' })); }
    var ul = h('ul', { class: 'vnlist' });
    r.rows.forEach(function (v) {
      var li = h('li', { class: 'vnitem' });
      li.appendChild(h('a', { class: 'vntitle', href: v.url, rel: 'noopener', target: '_blank', dir: 'auto', text: v.title || v.url }));
      li.appendChild(h('span', { class: 'vnseen', text: 'آخر ظهور: ' + dayOf(v.lastSeen) }));
      li.appendChild(h('span', { class: 'vnmiss', text: 'مش ظاهر في: ' + dayOf(v.missed[0]) + ' و' + dayOf(v.missed[1]) }));
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    return sec;
  }

  /* العنوان اتغيّر؟ كل قراءة محفوظة بتخزّن عنوان الفيديو زي ما المنصة كتبته يومها، فالتغيير بين قراءتين متتاليتين
     ملاحظة من سجلاتنا: بنقول «اتغيّر»، ومش بنقول إنه سبب أي حاجة في الأرقام. العنوان الناقص أو الفاضي مش تغيير. */
  function titleChangeEl() {
    var hist = state.hist; if (!histOk(hist)) { return null; }
    var r = window.StatsValidate.titleChanges ? window.StatsValidate.titleChanges(hist.days) : null;
    if (!r) { return null; }
    var sec = h('section', { class: 'tccard', 'aria-labelledby': 'tch' });
    sec.appendChild(h('h2', { id: 'tch', text: 'العنوان اتغيّر؟' }));
    if (r.waiting) {
      sec.appendChild(h('p', { class: 'tcnote', text: 'بنقارن عنوان كل فيديو زي ما اتقرا في كل قراءة محفوظة، عشان أي قفزة في الأرقام يبقى ليها سبب ظاهر من غير ما تفتكر تعلّمه بنفسك.' }));
      sec.appendChild(h('p', { class: 'tcwait', text: 'لسه بدري: محتاج قراءتين مختلفتين' + (r.days ? ' (اتسجّل ' + plural(r.days, 'يوم واحد', 'يومين', 'أيام', 'يوم') + ')' : '') + '.' }));
      return sec;
    }
    sec.appendChild(h('p', { class: 'tcnote', text: 'المقارنة على القراءات المحفوظة من ' + dayOf(r.from) + ' لـ ' + dayOf(r.to) + '، والعنوان هنا ملاحظة من سجلاتنا — مش دليل إنه سبب حاجة في المشاهدات.' }));
    if (!r.rows.length) {
      var clean = r.comparable ? ('مفيش عنوان اتغيّر بين القراءتين (' + plural(r.comparable, 'فيديو واحد عنده', 'فيديوهين عندهم', 'فيديوهات عندهم', 'فيديو عندهم') + ' قراءتين بعنوان).') : 'مفيش فيديو عنده قراءتين بعنوان لسه، فمفيش مقارنة.';
      sec.appendChild(h('p', { class: 'tcok', text: clean }));
      return sec;
    }
    var ul = h('ul', { class: 'tclist' });
    r.rows.slice(0, 10).forEach(function (v) {
      var li = h('li', { class: 'tcitem' });
      li.appendChild(h('a', { class: 'tcurl', href: v.url, rel: 'noopener', target: '_blank', dir: 'auto', text: v.to.title }));
      li.appendChild(h('span', { class: 'tcwhen', text: 'اتغيّر من قراءة ' + dayOf(v.from.date) + ' لقراءة ' + dayOf(v.to.date) }));
      li.appendChild(h('span', { class: 'tcold', dir: 'auto', text: 'كان: «' + v.from.title + '»' }));
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    if (r.rows.length > 10) { sec.appendChild(h('p', { class: 'tcmore', text: 'و' + fmt(r.rows.length - 10) + ' تغيير تاني في السجل.' })); }
    return sec;
  }

  /* الملف سليم؟ فحص قراءة فقط على القراءات المحفوظة: أي رقم غريب على كارت يبقى فيه إجابة سريعة هل المشكلة في
     البيانات ولا في الرقم نفسه. بيسّمّي الصف الغلط ومبيعدّلش أي حاجة. */
  var HEALTH_LABEL = { file: 'الملف', day: 'قراءة', date: 'تاريخ', dup: 'يوم متكرر', order: 'ترتيب', future: 'مستقبل', counts: 'أرقام المنصات', videos: 'قراءات الفيديوهات', video: 'قراءة فيديو' };
  function healthEl() {
    var hist = state.hist;
    if (!hist && state.histState === 'loading') { return null; }
    var sec = h('section', { class: 'hlcard', 'aria-labelledby': 'hlh' });
    sec.appendChild(h('h2', { id: 'hlh', text: 'الملف سليم؟' }));
    sec.appendChild(h('p', { class: 'hlnote', text: 'فحص لملف القراءات نفسه (history.json): التواريخ والترتيب وقراءات كل فيديو. القراءة بس — مفيش أي تعديل.' }));
    if (state.histState === 'error' || (!hist && state.histState !== 'bad')) { sec.appendChild(h('p', { class: 'hlbad', text: 'مش قادرين نقرا ملف القراءات، فالكروت اللي بتعتمد عليه مش ظاهرة. الأرقام فوق شغالة عادي.' })); return sec; }
    if (!hist || !histOk(hist)) { sec.appendChild(h('p', { class: 'hlbad', text: 'ملف القراءات مش مطابق للشكل المتوقع، فمقدرناش نفحصه.' })); return sec; }
    var r = window.StatsValidate.historyHealth ? window.StatsValidate.historyHealth(hist.days) : null;
    if (!r) { return null; }
    if (r.ok) {
      sec.appendChild(h('p', { class: 'hlok', text: 'الملف سليم: ' + plural(r.days, 'قراءة واحدة', 'قراءتين', 'قراءات', 'قراءة') + ' و' + (r.videos === 0 ? 'مفيش قراءات فيديو' : plural(r.videos, 'قراءة فيديو واحدة', 'قراءتين فيديو', 'قراءات فيديو', 'قراءة فيديو')) + '، مفيش تواريخ مكررة ولا ترتيب مقلوب.' }));
      return sec;
    }
    sec.appendChild(h('p', { class: 'hlbad', text: plural(r.rows.length, 'مشكلة واحدة', 'مشكلتين', 'مشاكل', 'مشكلة') + ' في ' + plural(r.days, 'قراءة واحدة', 'قراءتين', 'قراءات', 'قراءة') + ' — التفاصيل تحت.' }));
    var ul = h('ul', { class: 'hllist' });
    r.rows.slice(0, 8).forEach(function (row) {
      var li = h('li', { class: 'hlitem' });
      li.appendChild(h('span', { class: 'hlkind', text: HEALTH_LABEL[row.kind] || row.kind }));
      if (row.date) { li.appendChild(h('span', { class: 'hlwhen', text: dayOf(row.date) })); }
      li.appendChild(h('span', { class: 'hldetail', dir: 'auto', text: row.detail }));
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    if (r.rows.length > 8) { sec.appendChild(h('p', { class: 'hlmore', text: 'و' + fmt(r.rows.length - 8) + ' مشكلة تانية في الملف.' })); }
    return sec;
  }

  /* المنصة دي أحسن من الأسبوع اللي فات؟ الحساب كله في StatsValidate.weekOverWeek؛ هنا الرسم بس. أقل من ١٤ نقطة
     تاريخ مبيظهرش حاجة خالص، والقراءة اللي فاتت لازم تكون أسبوع حقيقي (٦ أو ٧ أيام) وإلا بنقول مش كفاية قراءات
     بدل ما نسمي فرق ٨-٩ أيام "الأسبوع اللي فات". */
  function wowEl(p) {
    var k = FOLLOW[p.id];
    if (!k || !state.hist || !state.hist.days) { return null; }
    var r = window.StatsValidate.weekOverWeek(state.hist.days, p.id + '.' + k);
    if (!r || r.waiting) { return null; }
    var el = h('p', { class: 'wow' });
    if (r.missingWeek) { el.appendChild(h('span', { class: 'wowdate', text: 'مش كفاية قراءات لمقارنة الأسبوع' })); return el; }
    var txt = r.delta > 0 ? ('أحسن من الأسبوع اللي فات بـ +' + fmt(r.delta)) : (r.delta < 0 ? ('أقل من الأسبوع اللي فات بـ ' + fmt(Math.abs(r.delta))) : 'زي الأسبوع اللي فات');
    el.appendChild(h('span', { class: 'wowtxt ' + (r.delta > 0 ? 'up' : (r.delta < 0 ? 'down' : 'flat')), text: txt }));
    el.appendChild(h('span', { class: 'wowdate', text: ' (' + dayOf(r.prev.date) + ' ← ' + dayOf(r.last.date) + ')' }));
    return el;
  }

  /* صفحة الفيديو الواحدة: كل فيديو في آخر قراءة بيتفتح على قراءاته المحفوظة، وفرق كل قراءة عن اللي قبلها، ونصيبه من
     زيادة الأسبوع. الحساب في StatsValidate.videoDetail؛ هنا الرسم بس. القراءة المحفوظة مش لحظية وبنقولها. */
  function videoViews(v) {
    var ms = (v && v.metrics) || [];
    for (var i = 0; i < ms.length; i++) { if (ms[i] && ms[i].label === 'مشاهدات' && typeof ms[i].value === 'number') { return ms[i].value; } }
    return null;
  }
  function videosEl(d) {
    if (!state.hist || !state.hist.days) { return null; }
    var yt = null;
    d.platforms.forEach(function (x) { if (x.id === 'youtube') { yt = x; } });
    var items = (yt && yt.items) || [];
    if (!items.length) { return null; }
    var sec = h('section', { class: 'vids', 'aria-labelledby': 'vidsh' });
    sec.appendChild(h('h2', { id: 'vidsh', text: 'فيديوهات القناة' }));
    sec.appendChild(h('p', { class: 'vnote', text: 'دوس على أي فيديو تشوف كل قراءة محفوظة له وفرقها، ونصيبه من زيادة الأسبوع. دي قراءات محفوظة، مش أرقام لحظية.' }));
    items.forEach(function (v) {
      var url = v.url || v.u;
      if (!url) { return; }
      var r = window.StatsValidate.videoDetail(state.hist.days, url);
      var det = h('details', { class: 'vrow' });
      var vv = videoViews(v);
      det.appendChild(h('summary', null, [h('span', { class: 'vt', text: v.title || v.t || url }), h('span', { class: 'vn', dir: 'ltr', text: vv === null ? '' : fmt(vv) })]));
      if (!r || r.waiting) {
        det.appendChild(h('p', { class: 'vempty', text: 'مفيش قراءات محفوظة للفيديو ده لسه.' }));
      } else {
        var ul = h('ul', { class: 'vreads' });
        r.readings.forEach(function (rd, i) {
          var g = null;
          for (var j = 0; j < r.gains.length; j++) { if (r.gains[j].to === rd.date) { g = r.gains[j].delta; } }
          var row = h('li', null, [h('span', { text: dayOf(rd.date) + ': ' + fmt(rd.v) })]);
          if (i > 0 && g !== null) { row.appendChild(h('span', { class: 'vg ' + (g > 0 ? 'up' : (g < 0 ? 'down' : 'flat')), dir: 'ltr', text: (g > 0 ? '+' : '') + fmt(g) })); }
          ul.appendChild(row);
        });
        det.appendChild(ul);
        if (r.share) {
          det.appendChild(h('p', { class: 'vshare', text: 'نصيبه من زيادة الأسبوع: ' + fmt(r.share.mine) + ' من ' + fmt(r.share.total) + ' على ' + fmt(r.share.comparable) + ' فيديو اتقروا في الطرفين.' }));
        } else {
          det.appendChild(h('p', { class: 'vempty', text: 'مفيش قراءة قبل أسبوع، فمفيش نصيب محسوب.' }));
        }
      }
      sec.appendChild(det);
    });
    return sec;
  }

  /* ---------- home ---------- */
  function home() {
    var d = state.data, now = Date.now(), frag = document.createDocumentFragment();
    var rows = [], missing = 0;
    d.platforms.forEach(function (p) {
      var k = FOLLOW[p.id]; if (!k) { return; }
      var m = metricByKey(p, k);
      if (m && m.state === 'ok') { rows.push({ p: p, v: m.value }); } else { missing++; }
    });
    var total = rows.reduce(function (a, r) { return a + r.v; }, 0), max = Math.max.apply(null, rows.map(function (r) { return r.v; }).concat([1]));
    var hero = h('section', { class: 'hero', 'aria-labelledby': 'hh' });
    hero.appendChild(h('h2', { id: 'hh', text: 'مجموع المتابعين على المنصات (نفس الشخص ممكن يتحسب أكتر من مرة)' }));
    hero.appendChild(h('div', { class: 'big', text: fmt(total) }));
    hero.appendChild(h('p', { text: 'من ' + rows.length + ' منصات مقروءة' + (missing ? ' ومنصة مستنية رقمها' : '') + '. الموقع والمدونة ليهم أرقام تانية، وقناة تريند رادار منفصلة.' }));
    var ul = h('ul', { class: 'bars' });
    rows.forEach(function (r) {
      var li = h('li', null, [h('span', { text: r.p.name }), h('span', { class: 'track' }, [h('span', { class: 'fill', style: 'width:' + Math.max(1, Math.round(r.v / max * 100)) + '%' })]), h('span', { class: 'n', text: fmt(r.v) })]);
      ul.appendChild(li);
    });
    hero.appendChild(ul);
    frag.appendChild(hero);
    var gpe = gapEl(d); if (gpe) { frag.appendChild(gpe); }
    var lve = lastVidEl(d, now); if (lve) { frag.appendChild(lve); }
    var ste = streakEl(d, now); if (ste) { frag.appendChild(ste); }
    var mce = milesEl(); if (mce) { frag.appendChild(mce); }
    frag.appendChild(h('h2', { class: 'sec', text: 'المنصات' }));
    var grid = h('div', { class: 'grid' });
    d.platforms.forEach(function (p) {
      /* No aria-label here: the card's accessible name is its visible content, so the two never mismatch. The monogram is decorative. */
      var c = chipFor(p, now), a = h('a', { class: 'card', href: '#/p/' + p.id, style: '--accent:' + ACCENT[p.id] });
      a.appendChild(h('div', { class: 'chead' }, [h('span', { class: 'mono', 'aria-hidden': 'true', text: MONO[p.id] }), h('h3', { text: p.name }), chipEl(c)]));
      var mets = h('div', { class: 'mets' });
      (HEAD[p.id] || []).forEach(function (k) {
        var m = metricByKey(p, k); if (!m) { return; }
        var mel = h('div', { class: 'met' }, [valEl(m), h('div', { class: 'l', text: m.label })]);
        /* الكارت بيقول "رقم قديم" من غير ما يوضّح أنهي رقم: كل رقم على وش الكارت أقدم من يوم بياخد سنه تحته بنفس لون الحدود (أصفر لحد يومين، برتقالي بعدها). الرقم الطازج مبياخدش حاجة عشان الوش يفضل نضيف. */
        if (m.state === 'ok' && m.read_at) { var age = now - Date.parse(m.read_at); if (age > OK_MS) { mel.appendChild(h('div', { class: 'a ' + tier(age), text: ago(m.read_at, now) })); } }
        mets.appendChild(mel);
      });
      a.appendChild(mets);
      /* دلتا الكارت من قراءات history.json العامة اليومية (نفس أرقام قبل وبعد): التطور يظهر على أول الشاشة. رقم المتابعين المستني مياخدش دلتا - مفيش رقم يربطها بيه. */
      var fk = FOLLOW[p.id], fm0 = fk ? metricByKey(p, fk) : null;
      if (fm0 && fm0.state === 'ok' && histOk(state.hist)) {
        var hk = p.id + '.' + fk, cpts = [];
        state.hist.days.forEach(function (dd) { var v = dd.counts[hk]; if (typeof v === 'number' && isFinite(v)) { cpts.push(v); } });
        /* خط الترند على وش الكارت (آخر 30 قراءة من نفس نقط قبل وبعد): التطور يتشاف بعين من غير فتح التفاصيل.
           قراءة واحدة بس: نص صادق "لسه بنجمّع قراءات" بدل خط من نقطة واحدة. صفر قراءة: مفيش سطر أصلاً - الرقم المستني بيشرح نفسه. */
        if (cpts.length >= 2) {
          var cd = cpts[cpts.length - 1] - cpts[0];
          var dc2 = cd > 0 ? 'up' : (cd < 0 ? 'down' : 'flat');
          var cp = h('p', { class: 'cdelta' });
          cp.appendChild(h('span', { class: 'cspark', html: sparkEl(cpts.slice(-30), dc2) || '' }));
          if (cd === 0) { cp.appendChild(h('span', { text: 'ثابت من أول التسجيل' })); }
          else { cp.appendChild(h('span', { class: 'badelta ' + dc2, dir: 'ltr', text: (cd > 0 ? '+' : '') + fmt(cd) })); cp.appendChild(h('span', { text: ' من أول التسجيل' })); }
          a.appendChild(cp);
        } else if (cpts.length === 1) {
          a.appendChild(h('p', { class: 'cdelta ccollect', text: 'لسه بنجمّع قراءات - التطور يظهر من تاني يوم.' }));
        }
      }
      /* الكارت بيقول "ناقص، في أرقام مستنية" من غير ما يسمّي الناقص لما الرقم المستني مش ظاهر على وش الكارت: سمّيه. منصة كلها مستنية ماتسمّيش (كل خلية بتقول مستني الرقم). */
      var waitH = p.metrics.filter(function (m) { return m.state === 'waiting' && (HEAD[p.id] || []).indexOf(m.key) < 0; });
      var offH = p.metrics.filter(function (m) { return m.state === 'unavailable' && (HEAD[p.id] || []).indexOf(m.key) < 0; });
      if (p.state !== 'waiting' && waitH.length) { a.appendChild(h('p', { class: 'cwait', text: 'مستني: ' + waitH.map(function (m) { return m.label; }).join('، ') })); }
      if (p.state !== 'waiting' && offH.length) { a.appendChild(h('p', { class: 'cwait', text: 'مش متاح لسه: ' + offH.map(function (m) { return m.label; }).join('، ') })); }
      var gl = goalEl(p); if (gl) { a.appendChild(gl); }
      if (p.read_at) { a.appendChild(h('p', { class: 'when', text: 'اتقرا ' + ago(p.read_at, now) })); }
      var woe = wowEl(p); if (woe) { a.appendChild(woe); }
      if (p.stuck) { a.appendChild(h('p', { class: 'stuck', html: ICON.wait }, [h('span', { text: 'الرقم ده واقف من ' + plural(p.stuck.days, 'يوم', 'يومين', 'أيام', 'يوم') })])); }
      if (p.best_week) { var bw = p.best_week, uw = UNIT_WORDS[bw.key] || UNIT_WORDS.followers; a.appendChild(h('p', { class: 'bestweek', html: ICON.ok }, [h('span', { text: 'أحسن قناة ' + (bw.days >= 7 ? 'الأسبوع ده' : 'الفترة دي') + ': كسبت +' + (bw.delta === 1 ? '1 ' + uw[0] : plural(bw.delta, uw[0], uw[1], uw[2], uw[3])) + ' في ' + plural(bw.days, 'يوم', 'يومين', 'أيام', 'يوم') })])); }
      a.appendChild(h('div', { class: 'go', html: '<span>التفاصيل</span>' + ICON.go }));
      grid.appendChild(a);
    });
    frag.appendChild(grid);
    var ba = beforeAfterEl(d); if (ba) { frag.appendChild(ba); }
    var lte = longtailEl(d); if (lte) { frag.appendChild(lte); }
    var hse = histoEl(); if (hse) { frag.appendChild(hse); }
    var tle = timelineEl(d); if (tle) { frag.appendChild(tle); }
    var wde = weekdayEl(d); if (wde) { frag.appendChild(wde); }
    var une = unreadEl(d); if (une) { frag.appendChild(une); }
    var wle = weekLineEl(d); if (wle) { frag.appendChild(wle); }
    var vne = vanishEl(); if (vne) { frag.appendChild(vne); }
    var vde = videosEl(d); if (vde) { frag.appendChild(vde); }
    var tce = titleChangeEl(); if (tce) { frag.appendChild(tce); }
    var hle = healthEl(); if (hle) { frag.appendChild(hle); }
    var about = h('section', { class: 'about' });
    about.appendChild(h('h2', { text: 'عن الأرقام' }));
    var li = h('ul');
    ['كل رقم جاي من المنصة نفسها، وبيتكتب جنبه وقت ما اتقرا.', '"مستني الرقم" معناه إن الرقم محتاج دخول صاحب الحساب أو لسه ماتقراش. مش صفر.', 'الصفر بيظهر بس لما المنصة نفسها تقول صفر.'].forEach(function (t) { li.appendChild(h('li', { text: t })); });
    about.appendChild(li);
    frag.appendChild(about);
    return frag;
  }

  /* ---------- platform detail ---------- */
  function platformLink(id) {
    return Object.prototype.hasOwnProperty.call(ACCENT, id) ? 'https://bishoynabilanis.github.io/mohandes-stats/#/p/' + id : '';
  }
  function copyPlatformEl(id) {
    var link = platformLink(id);
    if (!link) { return null; }
    var btn = h('button', { type: 'button', class: 'copy-platform-btn', text: 'انسخ لينك المنصة', 'aria-describedby': 'copy-platform-note' });
    var note = h('span', { id: 'copy-platform-note', class: 'copy-platform-note', text: 'بيفتح أحدث الأرقام المتاحة، مش لقطة ثابتة.' });
    var status = h('p', { class: 'copy-platform-status', role: 'status' });
    var field = h('input', { class: 'copy-platform-field', type: 'text', readonly: '', hidden: '', dir: 'ltr', 'aria-label': 'لينك المنصة للنسخ اليدوي' });
    function manual() {
      status.textContent = 'النسخ التلقائي مش متاح. انسخ اللينك من هنا.';
      field.value = link; field.hidden = false; field.focus(); field.select();
    }
    btn.addEventListener('click', function () {
      try {
        if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') { manual(); return; }
        navigator.clipboard.writeText(link).then(function () {
          field.hidden = true; status.textContent = 'اللينك اتنسخ.';
        }, manual);
      } catch (e) { manual(); }
    });
    return h('div', { class: 'copy-platform', 'data-platform': id }, [btn, note, status, field]);
  }
  function detail(id, heading) {
    var d = state.data, now = Date.now(), p = null;
    d.platforms.forEach(function (x) { if (x.id === id) { p = x; } });
    var frag = document.createDocumentFragment();
    if (!p) { frag.appendChild(h('div', { class: 'err' }, [h('p', { text: 'المنصة دي مش موجودة.' })])); return frag; }
    var c = chipFor(p, now);
    var top = h('div', { class: 'chead', style: '--accent:' + ACCENT[p.id] }, [h('span', { class: 'mono', text: MONO[p.id] }), h('h2', { class: 'sec', style: 'margin:0;flex:1', text: p.name }), chipEl(c)]);
    (heading || frag).appendChild(top);
    if (p.read_at) { (heading || frag).appendChild(h('p', { class: 'when', text: 'اتقرا ' + ago(p.read_at, now) })); }
    if (!heading) { var copy = copyPlatformEl(p.id); if (copy) { frag.appendChild(copy); } }
    if (p.stuck) { frag.appendChild(h('p', { class: 'stuck', html: ICON.wait }, [h('span', { text: 'الرقم ده واقف من ' + plural(p.stuck.days, 'يوم', 'يومين', 'أيام', 'يوم') })])); }
    if (p.best_week) { var bw = p.best_week, uw = UNIT_WORDS[bw.key] || UNIT_WORDS.followers; frag.appendChild(h('p', { class: 'bestweek', html: ICON.ok }, [h('span', { text: 'أحسن قناة ' + (bw.days >= 7 ? 'الأسبوع ده' : 'الفترة دي') + ': كسبت +' + (bw.delta === 1 ? '1 ' + uw[0] : plural(bw.delta, uw[0], uw[1], uw[2], uw[3])) + ' في ' + plural(bw.days, 'يوم', 'يومين', 'أيام', 'يوم') })])); }
    var gd = goalEl(p); if (gd) { frag.appendChild(gd); }
    var bd = bestDayEl(p); if (bd) { frag.appendChild(bd); }
    frag.appendChild(h('h3', { class: 'sec', text: 'الأرقام' }));
    var seenSrc = {};
    p.metrics.forEach(function (m) {
      var left = h('div', null, [h('span', { class: 'l', text: m.label })]);
      var sub = [];
      if (m.note) { sub.push(m.note); }
      if (m.state !== 'ok' && m.source === 'login') { sub.push(SOURCE_TXT.login); } else if (m.state === 'unavailable') { sub.push(SOURCE_TXT.none); } else if (m.state === 'ok' && m.source && !seenSrc[m.source]) { seenSrc[m.source] = 1; sub.push(SOURCE_TXT[m.source] || ''); }
      sub.forEach(function (t) { if (t) { left.appendChild(h('span', { class: 'n', text: t })); } });
      if (m.state === 'ok' && m.read_at) { left.appendChild(h('span', { class: 'chip mage ' + tier(now - Date.parse(m.read_at)), text: ago(m.read_at, now) })); }
      frag.appendChild(h('div', { class: 'drow' }, [left, valEl(m, 'v')]));
    });
    (p.notes || []).forEach(function (t) { frag.appendChild(h('p', { class: 'note', text: t })); });
    if (p.series && p.series.length) {
      frag.appendChild(h('h3', { class: 'sec', text: p.series_label || 'يوم بيوم' }));
      var mx = Math.max.apply(null, p.series.map(function (x) { return x.value; }).concat([1])), bars = h('ul', { class: 'days' });
      p.series.forEach(function (x) {
        bars.appendChild(h('li', null, [h('span', { class: 'dv', text: fmt(x.value) }), h('span', { class: 'db' }, [h('span', { style: 'height:' + Math.max(3, Math.round(x.value / mx * 100)) + '%' })]), h('span', { class: 'dd', text: day(x.date + 'T12:00:00+04:00') })]));
      });
      frag.appendChild(bars);
    }
    if (p.items && p.items.length) {
      frag.appendChild(h('h3', { class: 'sec', text: ITEMS_TITLE[p.id] || 'آخر المنشورات' }));
      var vmed = viewMedian(p), vn = viewCount(p), ul = h('ul', { class: 'list' });
      p.items.forEach(function (it) {
        var li = h('li', { class: 'item' });
        li.appendChild(h('h4', { text: it.title, dir: 'auto' }));
        li.appendChild(h('div', { class: 'meta', text: (it.kind || '') + (it.date ? ' · ' + day(it.date) : '') }));
        var row = h('div', { class: 'row' });
        (it.metrics || []).forEach(function (m) { var s = h('span', { text: m.label }); s.appendChild(m.value === null ? h('b', { text: 'مستني' }) : h('b', { text: fmt(m.value) })); row.appendChild(s); });
        var vv = vmed === null ? null : itemViews(it);
        if (vv !== null && vv !== vmed) { row.appendChild(h('span', { class: 'vchip ' + (vv > vmed ? 'up' : 'dn'), text: vv > vmed ? 'فوق المتوسط' : 'تحت المتوسط' })); }
        if (isHot(vv, vmed, vn)) { row.appendChild(h('span', { class: 'vchip hot', text: 'اتحرك أكتر من العادة' })); }
        li.appendChild(row);
        if (it.url) { li.appendChild(h('a', { class: 'open', href: it.url, rel: 'noopener', target: '_blank', text: 'افتح على المنصة' })); }
        ul.appendChild(li);
      });
      if (vmed !== null) { frag.appendChild(h('p', { class: 'note vnote', text: 'المتوسط هنا هو الوسيط: نص الفيديوهات فوقه ونصها تحته. الوسيط ' + fmt(vmed) + ' مشاهدة.' })); }
      frag.appendChild(ul);
    }
    return frag;
  }

  /* أحسن يوم للنشر (يوتيوب بس): اليوم اللي أعلى وسيط مشاهدات لفيديوهاته، باليوم بتوقيت دبي. بيقارن بس لما كل يوم فيه فيديوهين على الأقل ومعاه يوم تاني على الأقل، غير كده "لسه بدري". الوسيط مش المتوسط: فيديو واحد كبير ميغيّرش النتيجة. */
  var BD_NAMES = { Sun: 'الأحد', Mon: 'الاتنين', Tue: 'التلات', Wed: 'الأربع', Thu: 'الخميس', Fri: 'الجمعة', Sat: 'السبت' };
  function median(a) { var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  function bestDayEl(p) {
    if (p.id !== 'youtube' || !p.items) { return null; }
    var by = {}, total = 0, fm = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Asia/Dubai' });
    p.items.forEach(function (it) {
      var t = it.date ? Date.parse(it.date) : NaN, mv = null;
      (it.metrics || []).forEach(function (m) { if (m.label === 'مشاهدات' && typeof m.value === 'number' && isFinite(m.value)) { mv = m.value; } });
      if (!isFinite(t) || mv === null) { return; }
      var wd = fm.format(new Date(t)); (by[wd] = by[wd] || []).push(mv); total++;
    });
    var days = Object.keys(by); if (!days.length) { return null; }
    var ready = days.length >= 2 && days.every(function (k) { return by[k].length >= 2; });
    if (!ready) { return h('p', { class: 'bestday bdwait' }, [h('b', { text: 'أحسن يوم للنشر: ' }), h('span', { text: 'لسه بدري. محتاجين فيديوهين على الأقل في كل يوم عشان نقارن.' })]); }
    var top = -1, win = [];
    days.forEach(function (k) { var md = median(by[k]); if (md > top) { top = md; win = [k]; } else if (md === top) { win.push(k); } });
    return h('p', { class: 'bestday' }, [h('b', { text: 'أحسن يوم للنشر: ' }), h('span', { class: 'bdname', text: win.map(function (k) { return BD_NAMES[k]; }).join(' و ') }), h('span', { class: 'bdnote' }, [h('span', { class: 'bdl', text: 'وسيط ' + fmt(Math.round(top)) + ' مشاهدة للفيديو' }), h('span', { class: 'bdl', text: 'بنقارن ' + total + ' فيديو (اللي ليها تاريخ ومشاهدات)' }), h('span', { class: 'bdl', text: 'الفيديو الأقدم ليه وقت أطول يجمع مشاهدات.' })])]);
  }
  /* فوق/تحت المتوسط (يوتيوب بس): مشاهدات كل فيديو مقابل وسيط مشاهدات فيديوهات القناة الظاهرة. من 3 فيديوهات بمشاهدات وطالع، ومن غير حكم على الفيديو اللي على الوسيط بالظبط. شريحة أخضر/رمادي، مفيش أحمر. */
  function itemViews(it) { var v = null; (it.metrics || []).forEach(function (m) { if (m.label === 'مشاهدات' && typeof m.value === 'number' && isFinite(m.value)) { v = m.value; } }); return v; }
  function viewMedian(p) {
    if (p.id !== 'youtube' || !p.items) { return null; }
    var a = []; p.items.forEach(function (it) { var v = itemViews(it); if (v !== null) { a.push(v); } });
    if (a.length < 3) { return null; }
    a.sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  /* اتحرك أكتر من العادة: a video with at least double the channel median. Needs 5+ videos with views (fewer and one video sets the bar), and real views above zero. */
  var HOT_MIN_VIDEOS = 5, HOT_FACTOR = 2;
  function viewCount(p) { var n = 0; (p.items || []).forEach(function (it) { if (itemViews(it) !== null) { n++; } }); return n; }
  function isHot(vv, vmed, n) { return vv !== null && vmed !== null && n >= HOT_MIN_VIDEOS && vv > 0 && vv >= HOT_FACTOR * vmed; }
  function route() {
    var hash = location.hash || '#/', m = /^#\/p\/([a-z_]+)$/.exec(hash);
    if (!state.data) {
      $main.textContent = '';
      $title.textContent = 'أرقام المهندس'; $back.hidden = true;
      $main.appendChild(h('div', { class: 'err' }, [h('p', { text: state.loading ? 'بجيب الأرقام...' : (state.error || 'مفيش أرقام محفوظة لسه. اتأكد من النت وجرّب تاني.') })]));
      renderStrip(); return;
    }
    if (m) {
      var pl = null; state.data.platforms.forEach(function (x) { if (x.id === m[1]) { pl = x; } });
      $title.textContent = pl ? pl.name : 'أرقام المهندس'; $back.hidden = false;
      var keep = pl && $main.querySelector('.copy-platform');
      if (keep && keep.getAttribute('data-platform') === pl.id) {
        // Leave the control attached: moving it through a fragment loses focus and selection.
        var heading = document.createDocumentFragment(), readings = detail(pl.id, heading);
        while (keep.previousSibling) { $main.removeChild(keep.previousSibling); }
        while (keep.nextSibling) { $main.removeChild(keep.nextSibling); }
        $main.insertBefore(heading, keep); $main.appendChild(readings);
      } else { $main.textContent = ''; $main.appendChild(detail(m[1])); }
    } else { $main.textContent = ''; $title.textContent = 'أرقام المهندس'; $back.hidden = true; $main.appendChild(home()); }
    if (state.error) { $main.insertBefore(h('div', { class: 'err', role: 'alert', style: 'margin-bottom:12px' }, [h('p', { text: state.error })]), $main.firstChild); }
    renderStrip();
  }

  /* ---------- data ---------- */
  function accept(d, from) {
    var errs = window.StatsValidate.validate(d);
    if (errs.length) { return false; }
    state.data = d; state.from = from; return true;
  }
  function saved() { try { return JSON.parse(localStorage.getItem(LAST_KEY)); } catch (e) { return null; } }
  function loadHist() {
    fetch('history.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) { throw new Error('http'); } return r.json(); }).then(function (hj) { var okh = histOk(hj); state.hist = okh ? hj : null; state.histState = okh ? 'ok' : 'bad'; }).catch(function () { state.hist = null; state.histState = 'error'; }).then(function () { if (state.data) { route(); } }); /* السباق: لو التاريخ وصل بعد أول رسمة (نت بطيء أو رسمة من المحفوظ) القسم يتساب من غير إعادة رسم */
  }
  function load() {
    if (state.loading) { return; }
    state.loading = true; $refresh.classList.add('spin');
    loadHist();
    var url = 'data.json?t=' + Date.now();
    fetch(url, { cache: 'no-store' }).then(function (r) { if (!r.ok) { throw new Error('http'); } return r.json(); }).then(function (d) {
      if (accept(d, 'live')) { state.error = ''; try { localStorage.setItem(LAST_KEY, JSON.stringify(d)); } catch (e) { /* storage full or blocked */ } }
      else { throw new Error('bad'); }
    }).catch(function (e) {
      var s = saved();
      if (s && accept(s, 'saved')) { state.error = e && e.message === 'bad' ? 'ملف الأرقام الجديد فيه مشكلة، فبعرض آخر أرقام سليمة.' : ''; }
      else if (!state.data) { state.error = 'مقدرتش أجيب الأرقام ومفيش نسخة محفوظة.'; }
    }).then(function () { state.loading = false; $refresh.classList.remove('spin'); route(); });
  }
  $refresh.addEventListener('click', load);
  $back.addEventListener('click', function () { if (history.length > 1) { history.back(); } else { location.hash = '#/'; } });
  window.addEventListener('hashchange', function () { route(); window.scrollTo(0, 0); $main.focus({ preventScroll: true }); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { load(); } });
  window.addEventListener('online', load); window.addEventListener('offline', renderStrip);
  setInterval(function () { if (!document.hidden) { load(); } }, POLL_MS);
  setInterval(function () { if (state.data && !document.hidden) { route(); } }, 30000);
  var s0 = saved(); if (s0) { accept(s0, 'saved'); }
  state.from = state.data ? 'saved' : 'none'; route(); load();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) { navigator.serviceWorker.register('sw.js').catch(function () { /* app still works without it */ }); }
})();
