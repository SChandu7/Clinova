/* About, Publication ethics and Author guidelines: long documents with a sticky table of contents. All text comes from the admin panel. */
(function () {
  'use strict';
  var C = window.Clinova, esc = C.esc, icon = C.icon;
  var page = document.body.getAttribute('data-page');
  var rendered = '';

  function sec(id, title, html) { return { id: id, title: title, html: html }; }

  function aboutSections(site) {
    var ab = C.section('about'), st = C.section('settings'), ix = C.section('indexing'), h = C.section('home');
    var info = [['Full title', st.journal_full_name], ['Abbreviation', st.abbreviation], ['ISSN (Online)', st.issn_online], ['ISSN (Print)', st.issn_print],
      ['Publisher', st.publisher], ['Editor-in-Chief', (site.editor_in_chief && site.editor_in_chief.name) || st.editor_in_chief],
      ['Frequency', st.frequency], ['Format', st.format], ['Language', st.language], ['Launched', st.start_year],
      ['DOI prefix', st.doi_prefix], ['Licence', st.license_name], ['Publication charges', 'None — free to submit and publish']].filter(function (x) { return x[1]; });
    var items = (ix.items || []).filter(function (x) { return x.name; });
    var out = [
      sec('about', 'About the Journal', (ab.about_html || '') + (ab.quote ? '<blockquote class="quote">' + esc(ab.quote) + (ab.quote_author ? '<cite>— ' + esc(ab.quote_author) + '</cite>' : '') + '</blockquote>' : '')),
      sec('journal-information', 'Journal Information', '<dl class="info-grid">' + info.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>'),
      sec('aims', 'Aims & Scope', (ab.aims_html || '') + ((h.scope_items || []).length ? '<div class="scope-grid" style="margin-top:18px">' + h.scope_items.map(function (s) { return '<div class="scope-item">' + esc(s) + '</div>'; }).join('') + '</div>' : '')),
      sec('review', 'Peer Review Process', ab.review_html || '')
    ];
    if (items.length) {
      out.push(sec('indexing', 'Indexing & Abstracting', (ix.intro ? '<p>' + esc(ix.intro) + '</p>' : '') + '<div class="index-grid">' + items.map(function (x) {
        var inner = (x.logo_url ? '<img src="' + esc(C.safeUrl(x.logo_url, '')) + '" alt="" loading="lazy">' : '') + '<strong>' + esc(x.name) + '</strong>' + (x.detail ? '<span>' + esc(x.detail) + '</span>' : '');
        return x.url ? '<a class="index-item" ' + C.linkAttrs(x.url) + '>' + inner + '</a>' : '<div class="index-item">' + inner + '</div>';
      }).join('') + '</div>' + (ix.note ? '<p class="small muted" style="margin-top:14px">' + esc(ix.note) + '</p>' : '')));
    }
    out.push(sec('open-access', 'Open Access Policy', (ab.oa_html || '') + (st.license_url ? '<p><a ' + C.linkAttrs(st.license_url) + '>Read the ' + esc(st.license_name || 'licence') + ' licence terms</a></p>' : '')));
    if (ab.archiving_html) out.push(sec('archiving', 'Archiving', ab.archiving_html));
    if (ab.advertising_html) out.push(sec('advertising', 'Advertising Policy', ab.advertising_html));
    return out;
  }

  function listSections(key, introId, introTitle) {
    var s = C.section(key), used = {}, out = [];
    used[introId] = 1;
    if (s.intro_html) out.push(sec(introId, introTitle, s.intro_html));
    (s.items || []).filter(function (x) { return x.title; }).forEach(function (x) { out.push(sec(C.slugify(x.title, used), x.title, x.body_html || '')); });
    return out;
  }

  function guidelineSections(site) {
    var out = listSections('guidelines', 'overview', 'Overview');
    var sub = C.section('submission');
    var types = (site.article_types || []).filter(function (t) { return t.accepts_submissions !== false; });
    if (types.length) {
      out.push(sec('article-types', 'Article Types', '<p>Clinova publishes the following article types. Choose the one that fits your manuscript when you submit.</p><table><thead><tr><th>Article type</th><th>Description</th><th>Word limit</th></tr></thead><tbody>' +
        types.map(function (t) { return '<tr><td><strong>' + esc(t.name) + '</strong></td><td>' + esc(t.description || '—') + '</td><td class="nowrap">' + (t.word_limit ? C.fmtNum(t.word_limit) + ' words' : '—') + '</td></tr>'; }).join('') + '</tbody></table>'));
    }
    var limits = [];
    if (sub.title_limit) limits.push('<li>Title: up to <strong>' + esc(sub.title_limit) + ' characters</strong></li>');
    if (sub.abstract_word_limit) limits.push('<li>Abstract: up to <strong>' + esc(sub.abstract_word_limit) + ' words</strong></li>');
    if (sub.max_keywords) limits.push('<li>Keywords: up to <strong>' + esc(sub.max_keywords) + '</strong></li>');
    if (sub.max_reviewers) limits.push('<li>Suggested reviewers: up to <strong>' + esc(sub.max_reviewers) + '</strong> (optional)</li>');
    if (limits.length) out.push(sec('limits', 'Submission limits', '<ul>' + limits.join('') + '</ul>'));
    if (sub.declaration_html) out.push(sec('declaration', 'Author Declaration', '<p>When you submit, the corresponding author confirms the following on behalf of all authors:</p><div class="callout">' + sub.declaration_html + '</div>'));
    out.push(sec('fees', 'Fees', '<p><strong>There are no submission fees and no article processing charges.</strong> Publication in Clinova is free for every author, and every article is free to read.</p>'));
    out.push(sec('submit', 'Ready to submit?', '<p>Create a free author account, complete the guided submission form and upload your files. You can save a draft and come back to it at any time.</p>' +
      '<p><a class="btn btn-primary" href="/dashboard.html#submit" style="text-decoration:none">' + icon('send') + 'Submit a manuscript</a> <a class="btn btn-ghost" href="/dashboard.html" style="text-decoration:none">Author portal</a></p>'));
    return out;
  }

  function render(site) {
    var sections, heroTitle = null, heroText = null;
    if (page === 'about') {
      sections = aboutSections(site);
      var ab = C.section('about');
      heroTitle = ab.hero_title; heroText = ab.hero_text;
    } else if (page === 'policies') {
      sections = listSections('policies', 'introduction', 'Introduction');
    } else {
      sections = guidelineSections(site);
    }
    var sig = JSON.stringify(sections) + heroTitle + heroText;
    if (sig === rendered) return;
    var first = !rendered;
    rendered = sig;
    if (heroTitle) C.$('.page-hero h1').textContent = heroTitle;
    if (heroText) C.$('.page-hero p:not(.crumbs)').textContent = heroText;
    C.$('#toc').innerHTML = '<h3>On this page</h3><ol>' + sections.map(function (s) { return '<li><a href="#' + s.id + '">' + esc(s.title) + '</a></li>'; }).join('') + '</ol>';
    C.$('#doc').innerHTML = sections.map(function (s) { return '<section class="doc-section" id="' + s.id + '"><h2>' + esc(s.title) + '</h2>' + s.html + '</section>'; }).join('') ||
      C.emptyState('Content coming soon', '', 'file-text');
    C.scrollSpy(C.$('#toc'));
    if (first) C.jumpToHash();
  }

  C.ready(function () { C.onSite(render); });
})();
