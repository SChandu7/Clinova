/* Issues: archive (no params), one issue's table of contents (?id=), or the current issue (?current=1). */
(function () {
  'use strict';
  var C = window.Clinova, esc = C.esc, icon = C.icon;
  var root;

  function journal() { return C.section('settings').journal_name || 'Clinova'; }

  function card(i) {
    var kind = i.is_current ? 'Current issue' : (i.is_special ? 'Special issue' : 'Regular issue');
    return '<a class="issue-card" href="/issues.html?id=' + i.id + '">' + C.issueCover(i, journal(), true) +
      '<div><span class="tag' + (i.is_current ? ' tag-dot' : '') + '">' + kind + '</span>' +
      '<h3 style="margin:8px 0 4px;font-size:1.12rem;color:var(--text)">' + esc(i.short_label || i.label) + '</h3>' +
      (i.title ? '<p class="small muted" style="margin:0 0 6px">' + esc(i.title) + '</p>' : '') +
      '<div class="xsmall muted">' + C.plural(i.article_count || 0, 'article') + (i.published_on ? ' · ' + esc(C.fmtDate(i.published_on, 'month')) : '') + '</div></div></a>';
  }

  function archive() {
    C.api('issues/').then(function (list) {
      if (!list.length) {
        root.innerHTML = C.emptyState('No issues published yet', 'The first issue will appear here as soon as it is published.', 'layers') +
          '<div class="center" style="margin-top:18px"><a class="btn btn-primary" href="/articles.html">Browse articles</a></div>';
        return;
      }
      var by = {}, years = [];
      list.forEach(function (i) { if (!by[i.year]) { by[i.year] = []; years.push(i.year); } by[i.year].push(i); });
      years.sort(function (a, b) { return b - a; });
      root.innerHTML = '<div class="row between" style="margin-bottom:22px"><p class="muted" style="margin:0">' + C.plural(list.length, 'issue') + ' published</p>' +
        '<a class="btn btn-ghost btn-sm" href="/articles.html">' + icon('search') + 'Search all articles</a></div>' +
        years.map(function (y) {
          return '<section style="margin-bottom:36px"><h2 style="font-size:1.4rem;padding-bottom:10px;border-bottom:2px solid var(--text)">' + esc(y) +
            '</h2><div class="grid grid-3">' + by[y].map(card).join('') + '</div></section>';
        }).join('');
    }).catch(fail(archive));
  }

  function toc(id) {
    C.api('issues/' + encodeURIComponent(id) + '/').then(function (d) {
      var i = d.issue;
      C.$('#hero').innerHTML = '<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/issues.html">Issues</a><span aria-hidden="true">/</span><span>' + esc(i.short_label) + '</span></nav>' +
        '<span class="eyebrow">' + (i.is_current ? 'Current issue' : i.is_special ? 'Special issue' : 'Issue') + '</span>' +
        '<h1>' + esc(i.short_label) + '</h1>' + (i.title ? '<p>' + esc(i.title) + '</p>' : '');
      C.setMeta({ title: i.label, description: 'Table of contents of ' + journal() + ' ' + i.label + '.' });
      var groups = [], byType = {};
      d.articles.forEach(function (a) {
        var t = C.typeName(a);
        if (!byType[t]) { byType[t] = []; groups.push(t); }
        byType[t].push(a);
      });
      var list = d.articles.length ? groups.map(function (t) {
        return '<h3 style="margin:28px 0 0;font:700 .78rem/1 var(--font-sans);letter-spacing:.14em;text-transform:uppercase;color:var(--gold-darker)">' + esc(t) + '</h3>' +
          '<div class="article-list">' + byType[t].map(function (a) { return C.articleItem(a); }).join('') + '</div>';
      }).join('') : C.emptyState('No articles in this issue yet', 'Articles are added as they are published.', 'file-text');
      var facts = [['Volume', i.volume], ['Issue', i.number], ['Year', i.year], ['Published', i.published_on ? C.fmtDate(i.published_on, 'long') : ''], ['Articles', d.articles.length]]
        .filter(function (f) { return f[1] !== '' && f[1] != null; });
      root.innerHTML = '<div class="layout-main"><div><div class="results-bar"><strong>Table of contents</strong><span class="small muted">' + C.plural(d.articles.length, 'article') + '</span></div>' +
        (i.description ? '<p class="lead-text" style="margin:18px 0 0">' + esc(i.description) + '</p>' : '') + list + '</div>' +
        '<aside><div class="side-box"><div class="side-box-body">' + C.issueCover(i, journal()) +
        '<dl class="kv" style="margin-top:18px">' + facts.map(function (f) { return '<dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd>'; }).join('') + '</dl>' +
        '<a class="btn btn-ghost btn-block" style="margin-top:18px" href="/issues.html">' + icon('archive') + 'All issues</a></div></div></aside></div>';
    }).catch(function (e) {
      if (e.status === 404) { root.innerHTML = C.emptyState('Issue not found', 'It may not be published yet.', 'layers') + '<div class="center" style="margin-top:18px"><a class="btn btn-primary" href="/issues.html">All issues</a></div>'; return; }
      fail(function () { toc(id); })(e);
    });
  }

  function fail(retry) {
    return function (e) {
      root.innerHTML = C.errorState(e, true);
      var b = root.querySelector('[data-retry]'); if (b) b.addEventListener('click', retry);
    };
  }

  C.ready(function () {
    root = C.$('#issues-root');
    var p = C.params();
    if (p.get('id')) return toc(p.get('id'));
    if (p.get('current')) {
      return C.api('issues/').then(function (list) {
        var cur = list.filter(function (i) { return i.is_current; })[0] || list[0];
        if (cur) { C.setParams({ current: '', id: cur.id }, true); toc(cur.id); } else archive();
      }).catch(fail(function () { location.reload(); }));
    }
    archive();
  });
})();
