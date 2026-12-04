/* Clinova — visitor analytics dashboard (/track/).
   Private page: opened with the analytics passcode, or directly when an administrator is signed in.
   Everything that comes from visitors (page titles, paths, referrers, search terms) is escaped before display. */
(function () {
  'use strict';
  var C = window.Clinova, esc = C.esc, icon = C.icon, $ = C.$, $$ = C.$$;
  var root, tip;
  var state = { kind: null, preset: '30', from: '', to: '', metric: 'visitors', data: null, live: null, liveTimer: null, views: {} };
  var PRESETS = [['1', 'Today'], ['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['365', '12 months'], ['custom', 'Custom']];
  var METRICS = [['visitors', 'Visitors'], ['pageviews', 'Page views'], ['sessions', 'Visits'], ['downloads', 'PDF downloads']];
  var DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  var UP = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 10V2M2.5 5.5 6 2l3.5 3.5"/></svg>';
  var DOWN = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2v8M2.5 6.5 6 10l3.5-3.5"/></svg>';
  var SEG_COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)'];
  var OTHER_COLOR = '#8C8279';

  /* ------------------------------------------------------------ helpers */
  function num(n) { return C.fmtNum(n || 0); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseDay(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dayLabel(s, long) {
    return parseDay(s).toLocaleDateString('en-GB', long ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
  }
  function dur(sec) {
    sec = Math.round(sec || 0);
    if (sec < 60) return sec + 's';
    if (sec < 3600) return Math.floor(sec / 60) + 'm ' + pad2(sec % 60) + 's';
    return Math.floor(sec / 3600) + 'h ' + pad2(Math.floor(sec % 3600 / 60)) + 'm';
  }
  function share(n, total) { return total ? (n * 100 / total < 1 && n ? '<1' : Math.round(n * 100 / total)) + '%' : '—'; }
  function niceStep(v) {
    if (v <= 1) return 1;
    var mag = Math.pow(10, Math.floor(Math.log10(v))), f = v / mag;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
  }
  function axisNum(v) { return v >= 10000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0).replace(/\.0$/, '') + 'K' : num(v); }
  function tzLabel(tz) { return tz === 'Asia/Kolkata' ? 'India time (IST)' : tz || 'server time'; }
  function safePath(p) { return /^\/(?![\/\\])[^\s]*$/.test(String(p || '')) ? p : ''; }
  var langNames = null;
  try { langNames = new Intl.DisplayNames(['en'], { type: 'language' }); } catch (e) { langNames = null; }
  function langName(code) { try { return (langNames && code && code !== 'Unknown' && langNames.of(code)) || code; } catch (e) { return code; } }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }

  function T(path, opts) { opts = opts || {}; opts.auth = state.kind; return C.api('track/' + path, opts); }
  function authKind() { if (C.auth.get('track')) return 'track'; if (C.auth.get('admin')) return 'admin'; return null; }

  /* ------------------------------------------------------------ tooltip (one, shared) */
  function showTip(html, x, y) {
    tip.innerHTML = html; tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight, vw = window.innerWidth;
    var left = x + 14; if (left + w > vw - 8) left = Math.max(8, x - w - 14);
    var top = y - h - 12; if (top < 8) top = y + 18;
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  }
  function hideTip() { if (tip) tip.hidden = true; }
  function tipRow(value, label, on) { return '<div class="tt-r"><i class="' + (on ? '' : 'off') + '"></i><b>' + value + '</b><span>' + label + '</span></div>'; }

  /* ------------------------------------------------------------ passcode gate */
  function showGate(msg) {
    stopLive(); hideTip();
    document.title = 'Visitor analytics | Clinova';
    root.innerHTML = '<div class="trk-gate"><form class="trk-gate-card" data-gate novalidate>' +
      '<div class="brand"><img src="/assets/img/logo.svg" alt=""><div><strong>Clinova</strong><span>Visitor analytics</span></div></div>' +
      '<h1>Enter the passcode</h1><p>See how readers find and use the journal website. This page is private to the editorial office.</p>' +
      '<div class="field"><label for="trk-pc" class="sr-only">Passcode</label><input id="trk-pc" name="passcode" type="password" autocomplete="off" maxlength="64" required placeholder="Passcode"></div>' +
      '<div class="err" role="alert" data-err>' + esc(msg || '') + '</div>' +
      '<button class="btn btn-primary" type="submit" style="width:100%">' + icon('unlock') + 'Open analytics</button>' +
      '<div class="foot"><a href="/">← Journal website</a><a href="/admin/">Editorial office sign-in</a></div></form></div>';
    var form = $('[data-gate]', root), input = $('#trk-pc', root), errEl = $('[data-err]', root);
    setTimeout(function () { input.focus(); }, 30);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var pc = input.value.trim();
      if (!pc) { errEl.textContent = 'Enter the passcode.'; input.focus(); return; }
      var btn = form.querySelector('button[type=submit]');
      C.busy(btn, function () {
        return C.api('track/auth/', { body: { passcode: pc } }).then(function (d) {
          C.auth.set('track', d.token, false);
          state.kind = 'track';
          start();
        }).catch(function (err) {
          errEl.textContent = err.message || 'Could not sign in.';
          input.value = ''; input.focus();
        });
      });
    });
  }

  /* ------------------------------------------------------------ frame */
  function readHash() {
    var h = new URLSearchParams(location.hash.replace(/^#/, ''));
    var r = h.get('range');
    if (h.get('from') && h.get('to') && /^\d{4}-\d{2}-\d{2}$/.test(h.get('from')) && /^\d{4}-\d{2}-\d{2}$/.test(h.get('to'))) {
      state.preset = 'custom'; state.from = h.get('from'); state.to = h.get('to');
    } else {
      state.preset = PRESETS.some(function (p) { return p[0] === r && r !== 'custom'; }) ? r : '30';
      setPreset(state.preset);
    }
    var m = h.get('metric'); if (METRICS.some(function (x) { return x[0] === m; })) state.metric = m;
  }
  function writeHash() {
    var h = new URLSearchParams();
    if (state.preset === 'custom') { h.set('from', state.from); h.set('to', state.to); } else h.set('range', state.preset);
    if (state.metric !== 'visitors') h.set('metric', state.metric);
    history.replaceState(null, '', '#' + h.toString());
  }
  function setPreset(p) {
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var n = +p || 30;
    state.to = ymd(today);
    state.from = ymd(new Date(today.getTime() - (n - 1) * 86400000));
  }

  function frame() {
    var counted = false;
    try { counted = localStorage.getItem('clinova.notrack') === '1'; } catch (e) { counted = false; }
    root.innerHTML =
      '<header class="trk-head"><div class="trk-head-in">' +
      '<a class="trk-brand" href="/" title="Open the journal website"><img src="/assets/img/logo.svg" alt=""><div><strong>Clinova</strong><span>Visitor analytics</span></div></a>' +
      '<span class="trk-live-pill" data-pill title="Visitors active in the last 5 minutes"><i></i><span>Live</span></span>' +
      '<span class="sp"></span>' +
      '<label class="trk-switch hide-md" title="Your own visits from this browser are left out of the numbers"><input type="checkbox" data-notrack' + (counted ? ' checked' : '') + '> Don’t count my visits</label>' +
      (state.kind === 'admin' ? '<a class="hbtn" href="/admin/">' + icon('grid') + '<span class="lbl">Editorial office</span></a>' :
        '<button class="hbtn" type="button" data-signout>' + icon('logout') + '<span class="lbl">Sign out</span></button>') +
      '</div></header>' +
      '<main class="trk-wrap" id="main">' +
      '<div class="trk-title"><div><h1>Visitor analytics</h1><p>How readers find and use clinova.org.in. Cookie-free and anonymous — no names, email or IP addresses are stored.</p></div><div class="range" data-range></div></div>' +
      '<div class="trk-filters">' +
      '<div class="trk-seg" role="group" aria-label="Date range" data-presets>' + PRESETS.map(function (p) {
        return '<button type="button" data-preset="' + p[0] + '" aria-pressed="' + (state.preset === p[0]) + '">' + p[1] + '</button>';
      }).join('') + '</div>' +
      '<form class="trk-custom" data-custom' + (state.preset === 'custom' ? '' : ' hidden') + '><label>From <input type="date" name="from" required></label><label>to <input type="date" name="to" required></label><button class="btn btn-outline btn-sm" type="submit">Apply</button></form>' +
      '<span class="sp"></span><span class="updated" data-updated></span>' +
      '<button class="btn btn-ghost btn-sm" type="button" data-refresh>' + icon('refresh') + 'Refresh</button>' +
      '<button class="btn btn-outline btn-sm" type="button" data-export>' + icon('download') + 'Export CSV</button>' +
      '</div>' +
      '<div class="trk-main" data-main></div>' +
      '</main>';
    bindFrame();
  }

  function bindFrame() {
    var custom = $('[data-custom]', root);
    custom.elements.from.value = state.from; custom.elements.to.value = state.to;
    custom.elements.from.max = custom.elements.to.max = ymd(new Date());
    $('[data-presets]', root).addEventListener('click', function (e) {
      var b = e.target.closest('[data-preset]'); if (!b) return;
      var p = b.getAttribute('data-preset');
      $$('[data-preset]', root).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      custom.hidden = p !== 'custom';
      if (p === 'custom') { custom.elements.from.value = state.from; custom.elements.to.value = state.to; custom.elements.from.focus(); return; }
      state.preset = p; setPreset(p); writeHash(); load();
    });
    custom.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = custom.elements.from.value, t = custom.elements.to.value;
      if (!f || !t) { C.toast('Choose both dates.', 'error'); return; }
      if (f > t) { var x = f; f = t; t = x; }
      state.preset = 'custom'; state.from = f; state.to = t; writeHash(); load();
    });
    $('[data-refresh]', root).addEventListener('click', function () { load(); refreshLive(); });
    $('[data-export]', root).addEventListener('click', function (e) {
      var btn = e.currentTarget;
      C.busy(btn, function () {
        return T('export/?from=' + state.from + '&to=' + state.to, { raw: true }).then(function (res) {
          if (!res.ok) throw new Error(res.status === 401 ? 'Your session has ended.' : 'The export failed (' + res.status + ').');
          return res.blob();
        }).then(function (blob) {
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob); a.download = 'clinova-visitors-' + state.from + '-to-' + state.to + '.csv';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        }).catch(function (err) { C.toast(err.message, 'error'); });
      });
    });
    var nt = $('[data-notrack]', root);
    if (nt) nt.addEventListener('change', function () {
      try {
        if (nt.checked) localStorage.setItem('clinova.notrack', '1'); else localStorage.removeItem('clinova.notrack');
      } catch (e) { /* storage blocked */ }
      C.toast(nt.checked ? 'Your visits from this browser are no longer counted.' : 'Your visits from this browser are counted again.');
    });
    var so = $('[data-signout]', root);
    if (so) so.addEventListener('click', function () {
      T('logout/', { method: 'POST' }).catch(function () { /* already ended */ }).then(function () {
        C.auth.clear('track'); state.kind = null; state.data = null; showGate('You have signed out.');
      });
    });
  }

  /* ------------------------------------------------------------ data */
  function load() {
    var main = $('[data-main]', root); if (!main) return Promise.resolve();
    if (!state.data) main.innerHTML = '<div class="trk-kpis">' + new Array(9).join('<div class="tile"><div class="skeleton sk-line" style="width:60%"></div><div class="skeleton sk-title" style="width:40%;margin-top:14px"></div></div>') + '</div>';
    document.body.classList.add('is-loading');
    return T('summary/?from=' + state.from + '&to=' + state.to).then(function (d) {
      state.data = d; render();
      var u = $('[data-updated]', root); if (u) u.textContent = 'Updated ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    }).catch(fail).then(function () { document.body.classList.remove('is-loading'); });
  }
  function fail(err) {
    if (err && (err.status === 401 || err.status === 403)) {
      if (state.kind) C.auth.clear(state.kind === 'admin' ? 'track' : state.kind);
      state.kind = null; state.data = null;
      showGate(err.status === 401 ? 'Your session has ended. Enter the passcode again.' : 'This account cannot open analytics.');
      return;
    }
    var main = $('[data-main]', root);
    if (main && !state.data) main.innerHTML = C.errorState(err);
    else C.toast(err.message || 'Could not refresh the numbers.', 'error');
  }

  /* ------------------------------------------------------------ render */
  function render() {
    var d = state.data, t = d.totals || {}, days = d.range.days;
    var main = $('[data-main]', root);
    $('[data-range]', root).innerHTML = '<strong>' + esc(days === 1 ? dayLabel(d.range.from, true) : dayLabel(d.range.from) + ' – ' + dayLabel(d.range.to, true)) + '</strong><br>compared with the previous ' + (days === 1 ? 'day' : days + ' days');
    var tzNote = 'Times in ' + esc(tzLabel(d.timezone)) + '.';
    main.innerHTML =
      (t.pageviews ? '' : '<div class="alert alert-info" style="margin-bottom:18px">' + icon('info') + '<div>No visits were recorded in this period. Choose a longer range, or check back once readers have visited the website.</div></div>') +
      kpis(d) +
      '<div class="trk-row r-2-1">' +
      card('trend', days === 1 ? 'Today, hour by hour' : 'Traffic over time', days === 1 ? 'Page views per hour. ' + tzNote : 'Per day. Hover or use the arrow keys for the numbers.',
        days === 1 ? '' : '<div class="trk-metric" role="group" aria-label="Measure" data-metric>' + METRICS.map(function (m) { return '<button type="button" data-m="' + m[0] + '" aria-pressed="' + (state.metric === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div>', true) +
      '<div class="trk-card" data-live-card><div class="trk-card-h"><div><h2>Right now</h2><p>Refreshes every 20 seconds</p></div></div><div class="trk-card-b" data-live>' + (state.live ? '' : '<div class="skeleton sk-title" style="width:40%"></div><div class="skeleton sk-line"></div>') + '</div></div>' +
      '</div>' +
      '<div class="trk-row r-1-1">' +
      card('hourly', 'Busiest hours', 'Page views by hour of the day. ' + tzNote, '', true) +
      card('heat', 'Week at a glance', 'Page views by weekday and hour. ' + tzNote, '', true) +
      '</div>' +
      '<div class="trk-row">' + card('articles', 'Most read articles', 'Readers and PDF downloads in this period. All-time counts include the previous website.', '') + '</div>' +
      '<div class="trk-row r-3">' + card('pages', 'Most visited pages', 'Page views in this period.', '') + card('sources', 'Where visitors come from', 'The website a visit started from.', '') +
      '<section class="trk-card" aria-labelledby="h-feed"><div class="trk-card-h"><div><h2 id="h-feed">Latest page views</h2><p>The 25 most recent, live.</p></div></div><div class="trk-card-b" data-feed></div></section></div>' +
      '<div class="trk-row r-3">' + card('devices', 'Devices', 'Share of page views.', '') + card('browsers', 'Browsers', 'Share of page views.', '') + card('os', 'Operating systems', 'Share of page views.', '') + '</div>' +
      '<div class="trk-row r-3">' + card('tz', 'Visitor time zones', 'Shows roughly where readers are.', '') + card('langs', 'Browser languages', 'The language set in the visitor’s browser.', '') + card('searches', 'Searches on the website', 'What readers typed in the search box.', '') + '</div>' +
      '<div class="trk-row r-1-1">' + card('funnel', 'From visitor to author', 'How many visitors went on to submit a manuscript.', '') + card('engage', 'Engagement', 'Other actions in this period.', '') + '</div>' +
      allTime(d) +
      '<div class="trk-foot"><span>Bots and crawlers are filtered out. Visits from this page and the editorial office are never counted.</span><span>Range: ' + esc(d.range.from) + ' to ' + esc(d.range.to) + '</span></div>';

    fill('articles', articlesTable(d.top_articles || []));
    fill('pages', mlist((d.top_pages || []).map(function (p) {
      var href = safePath(p.path);
      return { name: p.title || p.path, sub: p.path + ' · ' + C.plural(p.visitors, 'visitor'), count: p.views, href: href };
    }), t.pageviews, 'No page views yet.'));
    fill('sources', sources(d));
    fill('devices', devices(d.devices || []));
    fill('browsers', mlist((d.browsers || []).map(row), t.pageviews));
    fill('os', mlist((d.os || []).map(row), t.pageviews));
    fill('tz', mlist(mergeZones(d.timezones || []), t.pageviews));
    fill('langs', mlist((d.languages || []).map(function (r) { return { name: langName(r.name), sub: r.name !== langName(r.name) ? r.name : '', count: r.count }; }), t.pageviews));
    fill('searches', mlist((d.searches || []).map(row), (d.searches || []).reduce(function (a, r) { return a + r.count; }, 0), 'No searches in this period.'));
    fill('funnel', funnel(d.funnel || []));
    fill('engage', engagement(t));
    drawAll();
    bindCards();
    if (state.live) renderLive(state.live);
  }
  function row(r) { return { name: r.name, count: r.count }; }
  var ZONE_ALIAS = { 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Rangoon': 'Asia/Yangon', 'Europe/Kiev': 'Europe/Kyiv', 'America/Buenos_Aires': 'America/Argentina/Buenos_Aires' };
  function mergeZones(rows) {
    var map = {}, order = [];
    rows.forEach(function (r) {
      var k = ZONE_ALIAS[r.name] || r.name;
      if (!(k in map)) { map[k] = 0; order.push(k); }
      map[k] += r.count;
    });
    return order.map(function (k) { return { name: String(k).replace(/_/g, ' '), count: map[k] }; }).sort(function (a, b) { return b.count - a.count; });
  }

  function card(id, title, sub, tools, tableToggle) {
    return '<section class="trk-card" data-card="' + id + '" aria-labelledby="h-' + id + '"><div class="trk-card-h"><div><h2 id="h-' + id + '">' + esc(title) + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' +
      '<div class="trk-card-tools">' + (tools || '') + (tableToggle ? '<button type="button" class="trk-link" data-view="' + id + '" aria-pressed="' + (state.views[id] === 'table') + '">' + (state.views[id] === 'table' ? 'Show chart' : 'Show table') + '</button>' : '') + '</div></div>' +
      '<div class="trk-card-b" data-body="' + id + '"></div></section>';
  }
  function fill(id, html) { var b = $('[data-body="' + id + '"]', root); if (b) b.innerHTML = html; }

  /* stat tiles: value + delta vs the previous period + sparkline */
  function kpis(d) {
    var t = d.totals || {}, p = d.previous || {}, daily = d.daily || [], days = d.range.days;
    var spec = [
      ['visitors', 'Visitors', 'visitors'], ['pageviews', 'Page views', 'pageviews'], ['article_views', 'Article views', null], ['downloads', 'PDF downloads', 'downloads'],
      ['sessions', 'Visits', 'sessions'], ['avg_session_seconds', 'Average time per visit', null, dur], ['pages_per_session', 'Pages per visit', null, function (v) { return (+v || 0).toFixed(1); }],
      ['bounce_rate', 'Left after one page', null, function (v) { return (+v || 0).toFixed(0) + '<small>%</small>'; }, true]
    ];
    return '<div class="trk-kpis">' + spec.map(function (s) {
      var cur = +t[s[0]] || 0, prev = +p[s[0]] || 0, fmt = s[3] || num, lowerBetter = !!s[4];
      return '<div class="tile"><div class="lab">' + s[1] + '</div><div class="val">' + fmt(cur) + '</div>' +
        (s[2] && days > 2 ? spark(daily.map(function (r) { return r[s[2]] || 0; })) : '') +
        '<div class="delta">' + delta(cur, prev, lowerBetter, s[0] === 'bounce_rate', days) + '</div></div>';
    }).join('') + '</div>';
  }
  function delta(cur, prev, lowerBetter, points, days) {
    var vs = 'vs previous ' + (days === 1 ? 'day' : days + ' days');
    if (!cur && !prev) return '<b class="flat">No change</b> ' + vs;
    if (points) {
      var dp = Math.round((cur - prev) * 10) / 10;
      if (!dp) return '<b class="flat">No change</b> ' + vs;
      var goodP = (dp > 0) !== lowerBetter;
      return '<b class="' + (goodP ? 'good' : 'bad') + '">' + (dp > 0 ? UP : DOWN) + Math.abs(dp) + ' pts</b> ' + vs;
    }
    if (!prev) return '<b class="good">' + UP + 'New</b> none in the previous period';
    var pc = Math.round((cur - prev) * 100 / prev);
    if (!pc) return '<b class="flat">No change</b> ' + vs;
    var good = (pc > 0) !== lowerBetter;
    return '<b class="' + (good ? 'good' : 'bad') + '">' + (pc > 0 ? UP : DOWN) + Math.abs(pc) + '%</b> ' + vs;
  }
  function spark(values) {
    var n = values.length; if (n < 3) return '';
    var size = Math.ceil(n / 30), pts = [];
    for (var i = 0; i < n; i += size) pts.push(values.slice(i, i + size).reduce(function (a, b) { return a + b; }, 0));
    var max = Math.max.apply(null, pts.concat([1])), W = 96, H = 34;
    var xy = pts.map(function (v, i) { return [(i * (W - 6) / (pts.length - 1) + 3).toFixed(1), (H - 4 - v / max * (H - 8)).toFixed(1)]; });
    var last = xy[xy.length - 1];
    return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><polyline points="' + xy.map(function (p) { return p.join(','); }).join(' ') + '" fill="none" stroke="#CFC6BA" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="3.2" fill="#9B2D3B" stroke="#fff" stroke-width="1.5"/></svg>';
  }

  /* ------------------------------------------------------------ charts */
  function drawAll() {
    var d = state.data; if (!d) return;
    hideTip();
    if (d.range.days === 1) drawOrTable('trend', function (el) { columns(el, d.hourly || [], hourTip); }, hourlyTable);
    else drawOrTable('trend', function (el) { line(el, d.daily || [], state.metric); }, dailyTable);
    drawOrTable('hourly', function (el) { columns(el, d.hourly || [], hourTip); }, hourlyTable);
    drawOrTable('heat', function (el) { heatmap(el, d.heatmap || []); }, heatTable);
  }
  function drawOrTable(id, draw, table) {
    var el = $('[data-body="' + id + '"]', root); if (!el) return;
    if (state.views[id] === 'table') { el.innerHTML = '<div class="trk-table-wrap">' + table() + '</div>'; return; }
    el.innerHTML = '<div class="chart"></div>';
    draw(el.firstChild);
  }
  function hourTip(i, v) { return '<div class="tt-h">' + pad2(i) + ':00 – ' + pad2(i) + ':59</div>' + tipRow(num(v), 'page views', true); }

  /** Single-series line with a soft area wash, crosshair + one tooltip listing every measure for that day. */
  function line(el, rows, key) {
    var n = rows.length; if (!n) { el.innerHTML = '<div class="trk-empty">No data for this period.</div>'; return; }
    var W = Math.max(300, el.clientWidth), H = W < 520 ? 220 : 318, P = { l: 44, r: 16, t: 22, b: 28 };
    var iw = W - P.l - P.r, ih = H - P.t - P.b;
    var vals = rows.map(function (r) { return r[key] || 0; });
    var peak = Math.max.apply(null, vals), step = niceStep(Math.max(peak, 4) / 4), max = step * 4;
    var X = function (i) { return P.l + (n === 1 ? iw / 2 : i * iw / (n - 1)); };
    var Y = function (v) { return P.t + ih - v / max * ih; };
    var g = '';
    for (var k = 1; k <= 4; k++) g += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + Y(step * k).toFixed(1) + '" y2="' + Y(step * k).toFixed(1) + '"/>';
    var yl = '';
    for (k = 0; k <= 4; k++) yl += '<text x="' + (P.l - 8) + '" y="' + (Y(step * k) + 4).toFixed(1) + '" text-anchor="end">' + axisNum(step * k) + '</text>';
    var every = Math.max(1, Math.ceil(n / (W < 520 ? 4 : 8))), xl = '';
    for (var i = 0; i < n; i += every) {
      var lbl = n > 120 ? parseDay(rows[i].day).toLocaleDateString('en-GB', { month: 'short' }) : dayLabel(rows[i].day);
      xl += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + (i === 0 ? 'start' : 'middle') + '">' + esc(lbl) + '</text>';
    }
    var pts = vals.map(function (v, i) { return X(i).toFixed(1) + ',' + Y(v).toFixed(1); });
    var path = 'M' + pts.join('L');
    var area = path + 'L' + X(n - 1).toFixed(1) + ',' + Y(0) + 'L' + X(0).toFixed(1) + ',' + Y(0) + 'Z';
    var pi = vals.indexOf(peak);
    var peakLbl = peak ? '<text class="lbl" x="' + Math.min(Math.max(X(pi), P.l + 20), W - P.r - 20).toFixed(1) + '" y="' + (Y(peak) - 9).toFixed(1) + '" text-anchor="middle">' + num(peak) + '</text>' : '';
    var label = METRICS.filter(function (m) { return m[0] === key; })[0][1];
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" tabindex="0" role="img" aria-label="' + esc(label + ' per day from ' + dayLabel(rows[0].day, true) + ' to ' + dayLabel(rows[n - 1].day, true) + '. Highest: ' + num(peak) + '. Use the arrow keys to read each day, or choose Show table.') + '">' +
      '<g class="g-grid">' + g + '</g><line class="g-base" x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + Y(0) + '" y2="' + Y(0) + '"/>' + yl + xl +
      (n > 1 ? '<path class="area" d="' + area + '"/><path class="line" d="' + path + '"/>' : '') +
      (n === 1 ? '<circle class="dot" cx="' + X(0) + '" cy="' + Y(vals[0]) + '" r="5"/>' : '') + peakLbl +
      '<line class="xhair" data-x y1="' + P.t + '" y2="' + Y(0) + '" visibility="hidden"/><circle class="dot" data-d r="5" visibility="hidden"/>' +
      '<rect class="hit" x="' + P.l + '" y="' + P.t + '" width="' + iw + '" height="' + ih + '"/></svg>';
    var svg = el.firstChild, xh = $('[data-x]', svg), dot = $('[data-d]', svg), cur = -1;
    function show(i, cx, cy) {
      cur = i; var r = rows[i];
      xh.setAttribute('x1', X(i)); xh.setAttribute('x2', X(i)); xh.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', X(i)); dot.setAttribute('cy', Y(vals[i])); dot.setAttribute('visibility', 'visible');
      var order = [key].concat(METRICS.map(function (m) { return m[0]; }).filter(function (m) { return m !== key; }));
      var html = '<div class="tt-h">' + esc(dayLabel(r.day, true)) + '</div>' + order.map(function (m) {
        return tipRow(num(r[m]), METRICS.filter(function (x) { return x[0] === m; })[0][1].toLowerCase(), m === key);
      }).join('');
      if (cx == null) { var b = svg.getBoundingClientRect(), s = b.width / W; cx = b.left + X(i) * s; cy = b.top + Y(vals[i]) * s; }
      showTip(html, cx, cy);
    }
    function clear() { xh.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); hideTip(); }
    svg.addEventListener('pointermove', function (e) {
      var b = svg.getBoundingClientRect(), x = (e.clientX - b.left) * W / b.width;
      var i = n === 1 ? 0 : Math.round((x - P.l) / (iw / (n - 1)));
      show(Math.max(0, Math.min(n - 1, i)), e.clientX, e.clientY);
    });
    svg.addEventListener('pointerleave', clear);
    svg.addEventListener('blur', clear);
    svg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        var i = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : Math.max(0, Math.min(n - 1, (cur < 0 ? n - 1 : cur) + (e.key === 'ArrowRight' ? 1 : -1)));
        show(i);
      } else if (e.key === 'Escape') clear();
    });
  }

  /** 24 thin columns, rounded data end, peak labelled; each column is its own hover/focus target. */
  function columns(el, values, tipFn) {
    var W = Math.max(300, el.clientWidth), H = W < 520 ? 190 : 220, P = { l: 36, r: 6, t: 22, b: 24 };
    var iw = W - P.l - P.r, ih = H - P.t - P.b, n = values.length || 24;
    var peak = Math.max.apply(null, values.concat([0])), step = niceStep(Math.max(peak, 4) / 4), max = step * 4;
    var slot = iw / n, bw = Math.max(3, Math.min(24, slot - 2));
    var Y = function (v) { return P.t + ih - v / max * ih; };
    var g = '', yl = '', bars = '', xl = '';
    for (var k = 1; k <= 4; k++) g += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + Y(step * k).toFixed(1) + '" y2="' + Y(step * k).toFixed(1) + '"/>';
    for (k = 0; k <= 4; k += 2) yl += '<text x="' + (P.l - 7) + '" y="' + (Y(step * k) + 4).toFixed(1) + '" text-anchor="end">' + axisNum(step * k) + '</text>';
    var pi = values.indexOf(peak);
    values.forEach(function (v, i) {
      var x = P.l + i * slot + (slot - bw) / 2, h = Math.max(0, ih - (Y(v) - P.t)), y = Y(v), r = Math.min(4, bw / 2, h);
      bars += '<rect class="hit" data-i="' + i + '" x="' + (P.l + i * slot).toFixed(1) + '" y="' + P.t + '" width="' + slot.toFixed(1) + '" height="' + ih + '"/>';
      bars += v ? '<path class="bar" data-b="' + i + '" d="M' + x.toFixed(1) + ',' + (y + h).toFixed(1) + 'V' + (y + r).toFixed(1) + 'Q' + x.toFixed(1) + ',' + y.toFixed(1) + ' ' + (x + r).toFixed(1) + ',' + y.toFixed(1) + 'H' + (x + bw - r).toFixed(1) + 'Q' + (x + bw).toFixed(1) + ',' + y.toFixed(1) + ' ' + (x + bw).toFixed(1) + ',' + (y + r).toFixed(1) + 'V' + (y + h).toFixed(1) + 'Z"/>' : '';
      if (i % 3 === 0) xl += '<text x="' + (P.l + i * slot + slot / 2).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle">' + pad2(i) + '</text>';
    });
    var peakLbl = peak ? '<text class="lbl" x="' + (P.l + pi * slot + slot / 2).toFixed(1) + '" y="' + (Y(peak) - 7).toFixed(1) + '" text-anchor="middle">' + num(peak) + '</text>' : '';
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" tabindex="0" role="img" aria-label="' + esc('Page views by hour. Busiest hour: ' + pad2(pi) + ':00 with ' + num(peak) + '. Use the arrow keys to read each hour, or choose Show table.') + '">' +
      '<g class="g-grid">' + g + '</g><line class="g-base" x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + Y(0) + '" y2="' + Y(0) + '"/>' + yl + xl + bars + peakLbl + '</svg>';
    var svg = el.firstChild, cur = -1;
    function hot(i) { $$('.bar.is-hot', svg).forEach(function (b) { b.classList.remove('is-hot'); }); var b = $('[data-b="' + i + '"]', svg); if (b) b.classList.add('is-hot'); }
    function show(i, cx, cy) {
      cur = i; hot(i);
      if (cx == null) { var bb = svg.getBoundingClientRect(), s = bb.width / W; cx = bb.left + (P.l + i * slot + slot / 2) * s; cy = bb.top + Y(values[i]) * s; }
      showTip(tipFn(i, values[i]), cx, cy);
    }
    svg.addEventListener('pointermove', function (e) { var h = e.target.closest('[data-i]'); if (h) show(+h.getAttribute('data-i'), e.clientX, e.clientY); else { hot(-1); hideTip(); } });
    svg.addEventListener('pointerleave', function () { hot(-1); hideTip(); });
    svg.addEventListener('blur', function () { hot(-1); hideTip(); });
    svg.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') { if (e.key === 'Escape') { hot(-1); hideTip(); } return; }
      e.preventDefault();
      show(Math.max(0, Math.min(n - 1, (cur < 0 ? pi : cur) + (e.key === 'ArrowRight' ? 1 : -1))));
    });
  }

  /** Weekday × hour grid, one hue light→dark in 6 steps, with a scale legend. */
  function heatmap(el, grid) {
    var max = 0;
    grid.forEach(function (r) { r.forEach(function (v) { if (v > max) max = v; }); });
    var html = '<div class="heat" role="img" aria-label="' + esc('Page views by weekday and hour. Choose Show table for the numbers.') + '"><span></span>';
    for (var h = 0; h < 24; h++) html += '<span class="hx">' + (h % 3 === 0 ? pad2(h) : '') + '</span>';
    grid.forEach(function (r, d) {
      html += '<span class="hl">' + DAYS[d].slice(0, 3) + '</span>';
      r.forEach(function (v, h) {
        var bin = v ? Math.max(1, Math.ceil(v / max * 6)) : 0;
        html += '<span class="c" data-d="' + d + '" data-h="' + h + '" style="background:var(--heat-' + bin + ')"></span>';
      });
    });
    html += '</div><div class="heat-scale" aria-hidden="true"><i style="background:var(--heat-0);box-shadow:inset 0 0 0 1px var(--border)"></i><span>None</span><span style="margin-left:10px">Fewer</span>' +
      [1, 2, 3, 4, 5, 6].map(function (b) { return '<i style="background:var(--heat-' + b + ')"></i>'; }).join('') + '<span>More' + (max ? ' (up to ' + num(max) + ')' : '') + '</span></div>';
    el.innerHTML = html;
    var box = el.querySelector('.heat');
    box.addEventListener('pointermove', function (e) {
      var c = e.target.closest('.c'); if (!c) { hideTip(); return; }
      var d = +c.getAttribute('data-d'), hh = +c.getAttribute('data-h');
      showTip('<div class="tt-h">' + DAYS[d] + ', ' + pad2(hh) + ':00 – ' + pad2(hh) + ':59</div>' + tipRow(num(grid[d][hh]), 'page views', true), e.clientX, e.clientY);
    });
    box.addEventListener('pointerleave', hideTip);
  }

  /* table views (the accessible twin of every chart) */
  function dailyTable() {
    return '<table class="trk-table"><thead><tr><th>Day</th>' + METRICS.map(function (m) { return '<th class="num">' + m[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (state.data.daily || []).slice().reverse().map(function (r) {
        return '<tr><td>' + esc(dayLabel(r.day, true)) + '</td>' + METRICS.map(function (m) { return '<td class="num">' + num(r[m[0]]) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';
  }
  function hourlyTable() {
    return '<table class="trk-table"><thead><tr><th>Hour</th><th class="num">Page views</th></tr></thead><tbody>' +
      (state.data.hourly || []).map(function (v, i) { return '<tr><td>' + pad2(i) + ':00 – ' + pad2(i) + ':59</td><td class="num">' + num(v) + '</td></tr>'; }).join('') + '</tbody></table>';
  }
  function heatTable() {
    var hm = state.data.heatmap || [];
    var hours = []; for (var h = 0; h < 24; h++) hours.push(h);
    return '<table class="trk-table"><thead><tr><th>Day</th>' + hours.map(function (x) { return '<th class="num">' + pad2(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      hm.map(function (r, d) { return '<tr><td>' + DAYS[d] + '</td>' + r.map(function (v) { return '<td class="num">' + (v ? num(v) : '·') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }

  /* ------------------------------------------------------------ lists */
  function mlist(rows, total, emptyText) {
    if (!rows.length) return '<div class="trk-empty">' + esc(emptyText || 'Nothing recorded in this period.') + '</div>';
    total = total || rows.reduce(function (a, r) { return a + r.count; }, 0);
    var max = Math.max.apply(null, rows.map(function (r) { return r.count; }).concat([1]));
    return '<ol class="mlist">' + rows.map(function (r) {
      var name = String(r.name || 'Unknown');
      return '<li><div class="nm" title="' + esc(name) + '">' + (r.href ? '<a href="' + esc(r.href) + '" target="_blank" rel="noopener">' + esc(name) + '</a>' : esc(name)) +
        (r.sub ? '<small>' + esc(r.sub) + '</small>' : '') + '</div><div class="nv">' + num(r.count) + '<span>' + share(r.count, total) + '</span></div>' +
        '<div class="mb" aria-hidden="true"><i style="width:' + (r.count / max * 100).toFixed(1) + '%"></i></div></li>';
    }).join('') + '</ol>';
  }
  function sources(d) {
    var refs = d.referrers || [], utm = d.utm_sources || [];
    var total = refs.reduce(function (a, r) { return a + r.count; }, 0);
    var html = mlist(refs.map(function (r) { return { name: r.name, count: r.count }; }), total, 'No visits started in this period.');
    if (utm.length) html += '<h3 style="font:600 .82rem var(--font-sans);margin:16px 0 4px;color:var(--ink-2)">Campaign links (utm_source)</h3>' + mlist(utm.map(row));
    return html + '<p class="trk-note">“Direct / bookmark” includes typed addresses, bookmarks, email apps and many messaging apps.</p>';
  }
  function devices(rows) {
    if (!rows.length) return '<div class="trk-empty">No page views yet.</div>';
    var total = rows.reduce(function (a, r) { return a + r.count; }, 0);
    var parts = rows.slice(0, 3).map(function (r, i) { return { name: cap(r.name), count: r.count, color: SEG_COLORS[i], dark: i === 1 }; });
    var rest = rows.slice(3).reduce(function (a, r) { return a + r.count; }, 0);
    if (rest) parts.push({ name: 'Other', count: rest, color: OTHER_COLOR });
    return '<div class="segbar" role="img" aria-label="' + esc(parts.map(function (p) { return p.name + ' ' + share(p.count, total); }).join(', ')) + '">' + parts.map(function (p) {
      var pct = p.count * 100 / total;
      return p.count ? '<span class="' + (p.dark ? 'dark-text' : '') + '" style="flex:' + p.count + ' 1 0;background:' + p.color + '" title="' + esc(p.name + ': ' + num(p.count) + ' (' + share(p.count, total) + ')') + '">' + (pct >= 12 ? share(p.count, total) : '') + '</span>' : '';
    }).join('') + '</div>' +
      '<ul class="legend">' + parts.map(function (p) { return '<li><i style="background:' + p.color + '"></i>' + esc(p.name) + ' <b>' + num(p.count) + '</b> <em>' + share(p.count, total) + '</em></li>'; }).join('') + '</ul>';
  }
  function funnel(steps) {
    if (!steps.length) return '<div class="trk-empty">No data.</div>';
    var first = steps[0].count || 0;
    return '<ol class="funnel">' + steps.map(function (s, i) {
      var w = first ? Math.max(s.count ? 1 : 0, s.count * 100 / first) : 0;
      return '<li><span>' + esc(s.step) + '</span><div class="fb" aria-hidden="true"><i style="width:' + w.toFixed(1) + '%;background:var(--f-' + (i + 1) + ')"></i></div>' +
        '<div class="fv"><b>' + num(s.count) + '</b>' + (i ? '<span>' + (first ? share(s.count, first) : '—') + ' of visitors</span>' : '<span>in this period</span>') + '</div></li>';
    }).join('') + '</ol><p class="trk-note">Each step counts people, not page views. The author portal is the Dashboard and Submit pages.</p>';
  }
  function engagement(t) {
    var rows = [['New visitors', t.new_visitors], ['Returning visitors', t.returning_visitors], ['Searches', t.searches], ['Citations copied', t.citations_copied],
      ['Articles shared', t.shares], ['Author sign-ins', t.logins], ['New author accounts', t.registrations], ['Contact form messages', t.contact_messages]];
    return '<ul class="trk-kv">' + rows.map(function (r) { return '<li><span>' + r[0] + '</span><b>' + num(r[1]) + '</b></li>'; }).join('') + '</ul>';
  }
  function articlesTable(rows) {
    if (!rows.length) return '<div class="trk-empty">No article was read in this period.</div>';
    return '<div class="trk-table-wrap"><table class="trk-table wide"><thead><tr><th>#</th><th>Article</th><th class="num">Views</th><th class="num">Readers</th><th class="num">Avg. time</th><th class="num">PDF downloads</th><th class="num">All-time views</th><th class="num">All-time PDF</th></tr></thead><tbody>' +
      rows.map(function (a, i) {
        return '<tr><td class="num" style="text-align:left;color:var(--ink-2)">' + (i + 1) + '</td><td class="t"><a href="' + esc(C.articleUrl(a.slug)) + '" target="_blank" rel="noopener">' + esc(a.title) + '</a></td>' +
          '<td class="num">' + num(a.views) + '</td><td class="num">' + num(a.visitors) + '</td><td class="num">' + (a.avg_seconds ? dur(a.avg_seconds) : '—') + '</td><td class="num">' + num(a.downloads) + '</td>' +
          '<td class="num">' + num(a.all_time_views) + '</td><td class="num">' + num(a.all_time_downloads) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function allTime(d) {
    var a = d.all_time || {};
    return '<div class="trk-alltime" aria-label="All time">' +
      '<span>Since <b>' + esc(C.fmtDate(a.since, 'long')) + '</b></span>' +
      '<span><b>' + num(a.visitors) + '</b> visitors</span><span><b>' + num(a.pageviews) + '</b> page views</span>' +
      '<span><b>' + num(a.articles_views) + '</b> article views and <b>' + num(a.articles_downloads) + '</b> PDF downloads (all time, including the previous website)</span>' +
      '<span><b>' + num(a.manuscripts) + '</b> ' + (a.manuscripts === 1 ? 'manuscript' : 'manuscripts') + ' submitted</span></div>';
  }

  function bindCards() {
    var main = $('[data-main]', root);
    var m = $('[data-metric]', main);
    if (m) m.addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]'); if (!b) return;
      state.metric = b.getAttribute('data-m'); writeHash();
      $$('[data-m]', m).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      if (state.views.trend !== 'table') drawOrTable('trend', function (el) { line(el, state.data.daily || [], state.metric); }, dailyTable);
    });
    $$('[data-view]', main).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-view');
        state.views[id] = state.views[id] === 'table' ? 'chart' : 'table';
        b.textContent = state.views[id] === 'table' ? 'Show chart' : 'Show table';
        b.setAttribute('aria-pressed', String(state.views[id] === 'table'));
        drawAll();
      });
    });
  }

  /* ------------------------------------------------------------ live */
  function renderLive(l) {
    var pill = $('[data-pill] span', root);
    if (pill) pill.textContent = l.active_visitors === 1 ? '1 visitor on the site now' : num(l.active_visitors) + ' visitors on the site now';
    var el = $('[data-live]', root); if (!el) return;
    el.innerHTML = '<div class="live-now"><span class="big">' + num(l.active_visitors) + '</span><span class="cap">' + (l.active_visitors === 1 ? 'visitor' : 'visitors') + ' on the website<br>in the last ' + l.window_minutes + ' minutes</span></div>' +
      '<div class="live-today"><div><b>' + num(l.today.visitors) + '</b>visitors today</div><div><b>' + num(l.today.pageviews) + '</b>page views today</div></div>' +
      '<h3 class="live-h">Being read now</h3>' + (l.pages.length ? mlist(l.pages.slice(0, 3).map(function (p) { return { name: p.title || p.path, sub: p.path, count: p.count, href: safePath(p.path) }; })) : '<div class="trk-empty" style="padding:14px 0">Nobody is reading right now.</div>');
    var feedEl = $('[data-feed]', root); if (!feedEl) return;
    feedEl.innerHTML = (l.feed.length ? '<ol class="feed">' + l.feed.map(function (v) {
        var when = new Date(v.at), meta = [cap(v.device), v.browser, v.referrer ? 'from ' + v.referrer : '', v.timezone ? String(v.timezone).replace(/_/g, ' ') : ''].filter(Boolean).join(' · ');
        return '<li><time datetime="' + esc(v.at) + '" title="' + esc(C.fmtDateTime(v.at)) + '">' + esc(Date.now() - when < 86400000 ? when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : C.fmtDate(v.at)) + '</time>' +
          '<div style="min-width:0"><div class="t" title="' + esc(v.path) + '">' + esc(v.title || v.path) + (v.new ? '<span class="new">NEW</span>' : '') + '</div><div class="m">' + esc(meta) + '</div></div></li>';
      }).join('') + '</ol>' : '<div class="trk-empty">No visits yet.</div>');
  }
  function refreshLive() {
    if (!state.kind) return Promise.resolve();
    return T('live/').then(function (l) { state.live = l; renderLive(l); }).catch(function (err) { if (err.status === 401 || err.status === 403) fail(err); });
  }
  function startLive() {
    stopLive(); refreshLive();
    state.liveTimer = setInterval(function () { if (document.visibilityState === 'visible') refreshLive(); }, 20000);
  }
  function stopLive() { if (state.liveTimer) clearInterval(state.liveTimer); state.liveTimer = null; }

  /* ------------------------------------------------------------ boot */
  function start() {
    document.title = 'Visitor analytics | Clinova';
    frame(); load(); startLive();
  }
  function boot() {
    root = $('#trk-root'); tip = $('#trk-tip');
    readHash();
    state.kind = authKind();
    if (!state.kind) { showGate(); return; }
    start();
  }
  var redraw = C.debounce(function () { if (state.data && $('[data-main]', root)) drawAll(); }, 160);
  window.addEventListener('resize', redraw);
  window.addEventListener('scroll', hideTip, { passive: true });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && state.kind && state.liveTimer) refreshLive(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
