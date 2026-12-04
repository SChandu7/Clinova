/* Custom pages created in the admin panel: /page.html?slug=<slug> */
(function () {
  'use strict';
  var C = window.Clinova, esc = C.esc;

  function load() {
    var slug = (C.params().get('slug') || '').trim();
    var body = C.$('#page-body'), hero = C.$('#page-hero');
    function missing() {
      hero.innerHTML = '<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a></nav><h1>Page not found</h1><p>The page may have been moved or unpublished.</p>';
      body.innerHTML = '<p><a href="/">Return to the home page</a></p>';
      document.title = 'Page not found | Clinova';
    }
    if (!slug) return missing();
    C.api('pages/' + encodeURIComponent(slug) + '/').then(function (p) {
      hero.innerHTML = '<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span>' + esc(p.title) + '</span></nav>' +
        '<h1>' + esc(p.title) + '</h1>' + (p.excerpt ? '<p>' + esc(p.excerpt) + '</p>' : '');
      body.innerHTML = (p.body_html || '') + (p.updated_at ? '<hr><p class="small muted">Last updated ' + esc(C.fmtDate(p.updated_at, 'long')) + '</p>' : '');
      C.setMeta({ title: p.title, description: p.meta_description || p.excerpt || p.title, canonical: 'https://clinova.org.in/page.html?slug=' + encodeURIComponent(p.slug) });
      C.jumpToHash();
    }).catch(function (e) {
      if (e.status === 404) return missing();
      body.innerHTML = C.errorState(e, true);
      var b = body.querySelector('[data-retry]'); if (b) b.addEventListener('click', load);
    });
  }
  C.ready(load);
})();
