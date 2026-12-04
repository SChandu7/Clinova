/* Home page */
(function () {
  'use strict';
  var C = window.Clinova, esc = C.esc, icon = C.icon;
  var FEATURE_ICONS = ['flask', 'zap', 'shield', 'unlock', 'globe', 'award', 'users', 'book'];
  var sort = 'newest';

  function renderHero(site) {
    var h = C.section('home'), st = C.section('settings');
    var points = (h.hero_points || []).map(function (p) { return '<li>' + icon('check-circle') + '<span>' + esc(p) + '</span></li>'; }).join('');
    C.$('#hero-main').innerHTML =
      (h.hero_eyebrow ? '<span class="eyebrow">' + esc(h.hero_eyebrow) + '</span>' : '') +
      '<h1 class="hero-title">' + esc(h.hero_title || st.journal_name || 'Clinova') + '</h1>' +
      (h.hero_subtitle ? '<p class="hero-sub">' + esc(h.hero_subtitle) + '</p>' : '') +
      (h.hero_text ? '<p class="hero-text">' + esc(h.hero_text) + '</p>' : '') +
      (points ? '<ul class="hero-points">' + points + '</ul>' : '') +
      '<div class="row">' +
      (h.cta_primary_label ? '<a class="btn btn-primary btn-lg" ' + C.linkAttrs(h.cta_primary_url || '/dashboard.html#submit') + '>' + icon('send') + esc(h.cta_primary_label) + '</a>' : '') +
      (h.cta_secondary_label ? '<a class="btn btn-outline btn-lg" ' + C.linkAttrs(h.cta_secondary_url || '/articles.html') + '>' + esc(h.cta_secondary_label) + '</a>' : '') +
      '</div>';

    var facts = [
      ['Abbreviation', st.abbreviation],
      ['ISSN (Online)', st.issn_online], ['ISSN (Print)', st.issn_print], ['Publisher', st.publisher],
      ['Editor-in-Chief', (site.editor_in_chief && site.editor_in_chief.name) || st.editor_in_chief],
      ['Frequency', st.frequency], ['Format', st.format], ['Since', st.start_year],
      ['Licence', st.license_name], ['Publication fee', 'None']
    ].filter(function (f) { return f[1]; });
    C.$('#hero-cover').innerHTML = C.journalCover({ cls: 'jcover-lg' });
    var factsHtml = '<div class="facts-head"><h2 id="facts-title">Journal at a Glance</h2><span class="badge badge-gold">' + icon('unlock') + 'Open Access</span></div>' +
      '<dl>' + facts.map(function (f) { return '<div class="fact"><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('') + '</dl>' +
      '<div class="facts-foot">' + icon('award') + '<span>No submission fees and no article processing charges — publication is free for every author.</span></div>';
    C.$('#facts').innerHTML = factsHtml;
    C.$('#hero-facts').innerHTML = factsHtml.replace('id="facts-title"', '');
  }

  function renderStats(site) {
    var el = C.$('#stats');
    var stats = (site.stats || []).filter(function (s) { return s.label; });
    el.hidden = !stats.length;
    el.innerHTML = '<div class="wrap" style="--n:' + Math.min(stats.length, 6) + '">' + stats.map(function (s) {
      return '<div class="stat"><div class="stat-value">' + esc(s.value) + '</div><div class="stat-label">' + esc(s.label) + '</div></div>';
    }).join('') + '</div>';
  }

  function renderSide(site) {
    var h = C.section('home'), st = C.section('settings'), sub = C.section('submission');
    var issue = site.current_issue;
    var html = '';
    if (issue) {
      html += '<div class="side-box"><div class="side-box-head"><h3>Current Issue</h3><a class="small" href="/issues.html">All issues</a></div>' +
        '<div class="side-box-body"><a href="/issues.html?id=' + issue.id + '" style="display:grid;grid-template-columns:110px 1fr;gap:16px;align-items:center;color:inherit;text-decoration:none">' +
        C.issueCover(issue, st.journal_name, true) + '<div><strong style="font-family:var(--font-serif);font-size:1.1rem;color:var(--text)">' + esc(issue.label) + '</strong>' +
        (issue.title ? '<div class="small muted" style="margin-top:4px">' + esc(issue.title) + '</div>' : '') +
        (issue.published_on ? '<div class="xsmall muted" style="margin-top:6px">Published ' + esc(C.fmtDate(issue.published_on, 'month')) + '</div>' : '') +
        '<span class="link-arrow" style="margin-top:10px">Table of contents ' + icon('arrow-right') + '</span></div></a></div></div>';
    }
    var open = sub.open !== false;
    html += '<div class="side-box box-maroon card" style="padding:0"><div class="side-box-body" style="padding:24px">' +
      '<span class="tag" style="color:var(--gold-light)">' + icon('megaphone') + (open ? 'Call for Papers' : 'Submissions') + '</span>' +
      '<h3 style="color:#fff;margin:10px 0 8px;font-size:1.3rem">' + esc(open ? (h.submit_title || 'We are accepting manuscripts') : 'Submissions are paused') + '</h3>' +
      '<p style="margin:0 0 18px;font-size:.94rem">' + esc(open ? (h.submit_text || '') : (sub.closed_message || '')) + '</p>' +
      (open ? '<a class="btn btn-gold btn-block" href="/dashboard.html#submit">' + icon('send') + 'Submit Manuscript</a>' : '') +
      '<a class="btn btn-light btn-block" style="margin-top:10px" href="/guidelines.html">Author Guidelines</a></div></div>';

    if ((site.news || []).length) {
      html += '<div class="side-box"><div class="side-box-head"><h3>Announcements</h3><a class="small" href="/news.html">View all</a></div><div class="side-box-body"><ul class="side-list">' +
        site.news.slice(0, 3).map(function (n) {
          return '<li><a href="/news.html?slug=' + encodeURIComponent(n.slug) + '">' + esc(n.title) + '</a><small>' + esc(n.kind_label) + ' · ' + esc(C.fmtDate(n.published_on)) + '</small></li>';
        }).join('') + '</ul></div></div>';
    }
    var eic = site.editor_in_chief;
    if (eic) {
      html += '<div class="side-box"><div class="side-box-head"><h3>Editor-in-Chief</h3></div><div class="side-box-body" style="display:flex;gap:14px;align-items:center">' +
        '<div class="member-photo" style="width:64px;height:64px;font-size:1.2rem;flex:none">' + (eic.photo_url ? '<img src="' + esc(eic.photo_url) + '" alt="" loading="lazy">' : esc(C.initials(eic.name))) + '</div>' +
        '<div><strong style="display:block">' + esc(eic.name) + '</strong><span class="small muted">' + esc(eic.qualifications || eic.designation || '') + '</span>' +
        (eic.affiliation ? '<div class="xsmall muted">' + esc(eic.affiliation) + '</div>' : '') +
        '<a class="small" href="/editorial-board.html" style="display:inline-block;margin-top:6px">Editorial board →</a></div></div></div>';
    }
    C.$('#home-side-more').innerHTML = html;
  }

  function renderSections() {
    var h = C.section('home'), ix = C.section('indexing');
    var hl = (h.highlights || []).filter(function (x) { return x.title; });
    C.$('#highlights-section').hidden = !hl.length;
    C.$('#highlights').innerHTML = hl.map(function (x, i) {
      return '<div class="feature"><div class="feature-icon">' + icon(FEATURE_ICONS[i % FEATURE_ICONS.length]) + '</div><h3>' + esc(x.title) + '</h3><p>' + esc(x.text) + '</p></div>';
    }).join('');

    var scope = h.scope_items || [];
    C.$('#scope-section').hidden = !scope.length;
    C.$('#scope-title').textContent = h.scope_title || 'Scope of Coverage';
    C.$('#scope-text').textContent = h.scope_text || '';
    C.$('#scope').innerHTML = scope.map(function (s) { return '<div class="scope-item">' + esc(s) + '</div>'; }).join('');

    var steps = (h.steps || []).filter(function (s) { return s.title; });
    C.$('#steps-section').hidden = !steps.length;
    C.$('#steps-title').textContent = h.steps_title || 'How to Submit';
    var stepsEl = C.$('#steps');
    stepsEl.style.setProperty('--n', Math.min(Math.max(steps.length, 1), 5));
    stepsEl.innerHTML = steps.map(function (s) { return '<div class="step"><h3>' + esc(s.title) + '</h3><p>' + esc(s.text) + '</p></div>'; }).join('');

    var items = (ix.items || []).filter(function (x) { return x.name; });
    C.$('#indexing-section').hidden = !items.length;
    C.$('#indexing-intro').textContent = ix.intro || '';
    C.$('#indexing').innerHTML = items.map(function (x) {
      var inner = (x.logo_url ? '<img src="' + esc(C.safeUrl(x.logo_url, '')) + '" alt="" loading="lazy">' : '') + '<strong>' + esc(x.name) + '</strong>' + (x.detail ? '<span>' + esc(x.detail) + '</span>' : '');
      return x.url ? '<a class="index-item" ' + C.linkAttrs(x.url) + '>' + inner + '</a>' : '<div class="index-item">' + inner + '</div>';
    }).join('');

    C.$('#cta-title').textContent = h.community_title || 'Join the Clinova Research Community';
    C.$('#cta-text').textContent = h.community_text || '';
  }

  function loadArticles() {
    var list = C.$('#home-articles');
    list.innerHTML = C.skeletonList(4);
    C.api('articles/?page_size=6&sort=' + sort).then(function (d) {
      if (!d.results.length) {
        list.innerHTML = C.emptyState('The first articles are on their way', 'Clinova is accepting manuscripts now. Published articles will appear here.', 'book') +
          '<div class="center" style="margin-top:18px"><a class="btn btn-primary" href="/dashboard.html#submit">' + icon('send') + 'Submit your research</a></div>';
        return;
      }
      list.innerHTML = d.results.map(function (a) { return C.articleItem(a); }).join('');
    }).catch(function (e) {
      list.innerHTML = C.errorState(e, true);
      var b = list.querySelector('[data-retry]'); if (b) b.addEventListener('click', loadArticles);
    });
  }

  C.ready(function () {
    C.$$('.tabs [data-sort]').forEach(function (b) {
      b.addEventListener('click', function () {
        C.$$('.tabs [data-sort]').forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
        sort = b.getAttribute('data-sort'); loadArticles();
      });
    });
    loadArticles();
    C.onSite(function (site) { renderHero(site); renderStats(site); renderSide(site); renderSections(); });
  });
})();
