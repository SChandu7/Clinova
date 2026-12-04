/* Announcements: list (?page=) or one item (?slug=). */
(function () {
  'use strict';
  var C = window.Clinova, esc = C.esc, icon = C.icon;
  var root;

  function dateBox(d) {
    var dt = d ? new Date(d + 'T00:00:00Z') : null;
    if (!dt || isNaN(dt)) return '<div class="news-date"><strong>—</strong><span></span></div>';
    return '<div class="news-date"><em>' + dt.getUTCFullYear() + '</em><strong>' + dt.getUTCDate() + '</strong><span>' + dt.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }) + '</span></div>';
  }

  function list(page) {
    C.api('news/?page=' + page).then(function (d) {
      if (!d.results.length) { root.innerHTML = '<div class="wrap-read" style="margin:0 auto">' + C.emptyState('No announcements yet', 'News and calls for papers will appear here.', 'megaphone') + '</div>'; return; }
      root.innerHTML = '<div class="layout-main"><div>' + d.results.map(function (n) {
        return '<article class="news-item">' + dateBox(n.published_on) + '<div><div class="row" style="gap:8px"><span class="tag tag-dot">' + esc(n.kind_label) + '</span>' +
          (n.is_pinned ? '<span class="badge badge-gold">' + icon('pin') + 'Pinned</span>' : '') + '</div>' +
          '<h3><a href="/news.html?slug=' + encodeURIComponent(n.slug) + '">' + esc(n.title) + '</a></h3>' + (n.summary ? '<p>' + esc(n.summary) + '</p>' : '') +
          '<a class="link-arrow small" href="/news.html?slug=' + encodeURIComponent(n.slug) + '">Read more ' + icon('arrow-right') + '</a></div></article>';
      }).join('') +
        (d.pages > 1 ? '<nav class="pagination" aria-label="Pages">' +
          (d.page > 1 ? '<a class="btn btn-ghost btn-sm" href="/news.html?page=' + (d.page - 1) + '">' + icon('chevron-left') + 'Newer</a>' : '') +
          (d.page < d.pages ? '<a class="btn btn-ghost btn-sm" href="/news.html?page=' + (d.page + 1) + '">Older' + icon('chevron-right') + '</a>' : '') + '</nav>' : '') +
        '</div>' + side() + '</div>';
    }).catch(fail(function () { list(page); }));
  }

  function side() {
    return '<aside><div class="side-box box-maroon"><div class="side-box-body" style="padding:24px"><h3 style="color:#fff;margin:0 0 8px">Submit your research</h3>' +
      '<p style="font-size:.94rem;margin:0 0 16px">Submission and publication are free. Track every step in the author portal.</p>' +
      '<a class="btn btn-gold btn-block" href="/dashboard.html#submit">' + icon('send') + 'Submit a manuscript</a></div></div>' +
      '<div class="side-box"><div class="side-box-head"><h3>Stay informed</h3></div><div class="side-box-body small muted">Announcements cover new issues, calls for papers, editorial notices and events. ' +
      '<a href="/contact.html">Contact the editorial office</a> with any questions.</div></div></aside>';
  }

  function detail(slug) {
    C.api('news/' + encodeURIComponent(slug) + '/').then(function (n) {
      C.$('#hero').innerHTML = '<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/news.html">Announcements</a><span aria-hidden="true">/</span><span>' + esc(n.kind_label) + '</span></nav>' +
        '<span class="eyebrow">' + esc(n.kind_label) + ' · ' + esc(C.fmtDate(n.published_on, 'long')) + '</span><h1>' + esc(n.title) + '</h1>' + (n.summary ? '<p>' + esc(n.summary) + '</p>' : '');
      C.setMeta({ title: n.title, description: n.summary || n.title });
      root.innerHTML = '<div class="layout-main"><article class="prose">' + (n.body_html || (n.summary ? '<p>' + esc(n.summary) + '</p>' : '')) +
        (n.link_url ? '<p style="margin-top:24px"><a class="btn btn-primary" style="text-decoration:none" ' + C.linkAttrs(n.link_url) + '>' + esc(n.link_label || 'Learn more') + '</a></p>' : '') +
        '<hr><p><a href="/news.html">← All announcements</a></p></article>' + side() + '</div>';
    }).catch(function (e) {
      if (e.status === 404) { root.innerHTML = C.emptyState('Announcement not found', 'It may have been removed.', 'megaphone') + '<div class="center" style="margin-top:18px"><a class="btn btn-primary" href="/news.html">All announcements</a></div>'; return; }
      fail(function () { detail(slug); })(e);
    });
  }

  function fail(retry) {
    return function (e) { root.innerHTML = C.errorState(e, true); var b = root.querySelector('[data-retry]'); if (b) b.addEventListener('click', retry); };
  }

  C.ready(function () {
    root = C.$('#news-root');
    var p = C.params();
    if (p.get('slug')) detail(p.get('slug')); else list(Math.max(1, parseInt(p.get('page'), 10) || 1));
  });
})();
