/* Article page: full text, citation export, sharing, metrics. Works on /article/<slug>/ and /article.html?id=<slug>. */
(function () {
  'use strict';
  var C = window.Clinova, esc = C.esc, icon = C.icon;
  var SITE = 'https://clinova.org.in';
  var art = null;

  function slugFromUrl() {
    var m = /^\/article\/([\w-]+)\/?$/.exec(location.pathname);
    if (m) return m[1];
    return (C.params().get('id') || C.params().get('slug') || '').trim();
  }
  function canonical(a) { return SITE + '/article/' + encodeURIComponent(a.slug) + '/'; }

  /* ---------- names & citations ---------- */
  var TITLE_RE = /^(dr|prof|professor|mr|mrs|ms|mx|sir)\.?\s+/i;
  function splitName(full) {
    var n = String(full || '').trim();
    while (TITLE_RE.test(n)) n = n.replace(TITLE_RE, '');
    n = n.split(',')[0].trim();
    var parts = n.split(/\s+/).filter(Boolean);
    var family = parts.length > 1 ? parts.pop() : (parts[0] || '');
    var given = parts.join(' ');
    var initials = given.split(/[\s-]+/).filter(Boolean).map(function (g) { return g[0].toUpperCase(); });
    return { family: family, given: given, initials: initials };
  }
  function authorNames(a) {
    if (a.author_list && a.author_list.length) return a.author_list.map(function (x) { return x.name; }).filter(Boolean);
    return String(a.authors || '').split(/\s*(?:,|;|\band\b)\s*/).filter(Boolean);
  }
  function citeData(a) {
    var st = C.section('settings');
    return {
      names: authorNames(a).map(splitName), year: a.published_on ? a.published_on.slice(0, 4) : 'n.d.',
      title: String(a.title || '').replace(/[.\s]+$/, ''), journal: st.journal_full_name || st.journal_name || 'Clinova',
      abbr: st.abbreviation || st.journal_name || 'Clinova', vol: a.issue ? a.issue.volume : '', no: a.issue ? a.issue.number : '',
      pages: a.pages || a.article_number || '', doi: a.doi || '', url: canonical(a), issn: st.issn_online || '',
      publisher: st.publisher || '', keywords: a.keywords || [], abstract: a.abstract || '', date: a.published_on || ''
    };
  }
  function link(d) { return d.doi ? 'https://doi.org/' + d.doi : d.url; }
  function volIssue(d, fmt) { if (!d.vol) return ''; return fmt === 'van' ? d.vol + (d.no ? '(' + d.no + ')' : '') : d.vol + (d.no ? '(' + d.no + ')' : ''); }
  var FORMATS = {
    apa: { label: 'APA 7th', build: function (d) {
      var n = d.names.map(function (x) { return x.family + (x.initials.length ? ', ' + x.initials.join('. ') + '.' : ''); });
      var au = n.length <= 1 ? (n[0] || '') : n.length <= 20 ? n.slice(0, -1).join(', ') + ', & ' + n[n.length - 1] : n.slice(0, 19).join(', ') + ', … ' + n[n.length - 1];
      return au + ' (' + d.year + '). ' + d.title + '. ' + d.journal + (d.vol ? ', ' + volIssue(d) : '') + (d.pages ? ', ' + d.pages.replace('-', '–') : '') + '. ' + link(d);
    } },
    vancouver: { label: 'Vancouver / ICMJE', build: function (d) {
      var n = d.names.map(function (x) { return x.family + (x.initials.length ? ' ' + x.initials.join('') : ''); });
      var au = n.length > 6 ? n.slice(0, 6).join(', ') + ', et al' : n.join(', ');
      return au + '. ' + d.title + '. ' + d.abbr + '. ' + d.year + (d.vol ? ';' + volIssue(d, 'van') : '') + (d.pages ? ':' + d.pages : '') + '.' + (d.doi ? ' doi:' + d.doi : ' Available from: ' + d.url);
    } },
    mla: { label: 'MLA 9th', build: function (d) {
      var f = d.names[0], au = '';
      if (f) {
        au = f.family + (f.given ? ', ' + f.given : '');
        if (d.names.length === 2) au += ', and ' + (d.names[1].given ? d.names[1].given + ' ' : '') + d.names[1].family;
        else if (d.names.length > 2) au += ', et al';
        au += '. ';
      }
      return au + '“' + d.title + '.” ' + d.journal + (d.vol ? ', vol. ' + d.vol : '') + (d.no ? ', no. ' + d.no : '') + ', ' + d.year + (d.pages ? ', pp. ' + d.pages : '') + '. ' + link(d) + '.';
    } },
    harvard: { label: 'Harvard', build: function (d) {
      var n = d.names.map(function (x) { return x.family + (x.initials.length ? ', ' + x.initials.join('.') + '.' : ''); });
      var au = n.length <= 1 ? (n[0] || '') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
      return au + ' (' + d.year + ') ‘' + d.title + '’, ' + d.journal + (d.vol ? ', ' + volIssue(d) : '') + (d.pages ? ', pp. ' + d.pages.replace('-', '–') : '') + '. ' + (d.doi ? 'doi:' + d.doi : 'Available at: ' + d.url) + '.';
    } },
    bibtex: { label: 'BibTeX', file: 'bib', build: function (d) {
      var key = ((d.names[0] && d.names[0].family) || 'clinova').toLowerCase().replace(/[^a-z]/g, '') + d.year;
      var f = [['title', '{' + d.title + '}'], ['author', d.names.map(function (x) { return x.family + (x.given ? ', ' + x.given : ''); }).join(' and ')],
        ['journal', d.journal], ['year', d.year], ['volume', d.vol], ['number', d.no], ['pages', String(d.pages).replace('-', '--')],
        ['doi', d.doi], ['url', d.url], ['issn', d.issn], ['publisher', d.publisher]].filter(function (x) { return x[1]; });
      return '@article{' + key + ',\n' + f.map(function (x) { return '  ' + x[0] + ' = {' + x[1] + '}'; }).join(',\n') + '\n}';
    } },
    ris: { label: 'RIS (EndNote, Zotero, Mendeley)', file: 'ris', build: function (d) {
      var L = ['TY  - JOUR', 'TI  - ' + d.title];
      d.names.forEach(function (x) { L.push('AU  - ' + x.family + (x.given ? ', ' + x.given : '')); });
      L.push('JO  - ' + d.journal, 'J2  - ' + d.abbr, 'PY  - ' + d.year);
      if (d.date) L.push('DA  - ' + d.date.replace(/-/g, '/'));
      if (d.vol) L.push('VL  - ' + d.vol);
      if (d.no) L.push('IS  - ' + d.no);
      var pg = String(d.pages).split('-');
      if (pg[0]) L.push('SP  - ' + pg[0]);
      if (pg[1]) L.push('EP  - ' + pg[1]);
      if (d.doi) L.push('DO  - ' + d.doi);
      if (d.issn) L.push('SN  - ' + d.issn);
      if (d.publisher) L.push('PB  - ' + d.publisher);
      d.keywords.forEach(function (k) { L.push('KW  - ' + k); });
      L.push('UR  - ' + d.url, 'ER  - ');
      return L.join('\r\n');
    } }
  };

  function saveFile(name, text, type) {
    var url = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
  }

  function openCite() {
    var d = citeData(art);
    var keys = Object.keys(FORMATS);
    var m = C.modal({
      title: 'Cite this article', width: 720,
      html: '<div class="pill-nav" role="tablist" style="margin-bottom:14px">' + keys.map(function (k, i) {
        return '<button type="button" role="tab" data-fmt="' + k + '" aria-pressed="' + (i === 0) + '">' + esc(FORMATS[k].label) + '</button>';
      }).join('') + '</div><div class="cite-box" id="cite-text"></div>' +
        '<div class="row" style="margin-top:16px;justify-content:flex-end"><button class="btn btn-ghost btn-sm" type="button" data-dl="ris">' + icon('download') + '.ris</button>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-dl="bibtex">' + icon('download') + '.bib</button>' +
        '<button class="btn btn-primary btn-sm" type="button" data-copy>' + icon('copy') + 'Copy citation</button></div>'
    });
    var current = keys[0];
    function show(k) {
      current = k;
      m.el.querySelector('#cite-text').textContent = FORMATS[k].build(d);
      C.$$('[data-fmt]', m.el).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-fmt') === k ? 'true' : 'false'); });
    }
    show(current);
    m.el.addEventListener('click', function (e) {
      var f = e.target.closest('[data-fmt]'); if (f) show(f.getAttribute('data-fmt'));
      var dl = e.target.closest('[data-dl]');
      if (dl) { var k = dl.getAttribute('data-dl'); saveFile(art.slug + '.' + FORMATS[k].file, FORMATS[k].build(d), k === 'ris' ? 'application/x-research-info-systems' : 'application/x-bibtex'); C.track('cite', k, art.slug); }
      if (e.target.closest('[data-copy]')) {
        C.copyText(FORMATS[current].build(d)).then(function () { C.toast('Citation copied to the clipboard.'); C.track('cite', current, art.slug); })
          .catch(function () { C.toast('Select the text and copy it manually.', 'error'); });
      }
    });
  }

  function openShare() {
    var url = canonical(art), t = art.title;
    var e = encodeURIComponent;
    var nets = [
      ['email', 'Email', 'mailto:?subject=' + e(t) + '&body=' + e(t + '\n\n' + url)],
      ['linkedin', 'LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + e(url)],
      ['x', 'X (Twitter)', 'https://twitter.com/intent/tweet?url=' + e(url) + '&text=' + e(t.slice(0, 200))],
      ['facebook', 'Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + e(url)],
      ['whatsapp', 'WhatsApp', 'https://wa.me/?text=' + e(t + ' ' + url)]
    ];
    var m = C.modal({
      title: 'Share this article', width: 560,
      html: '<label class="field"><span class="label">Article link</span><div class="row" style="flex-wrap:nowrap"><input class="input" readonly value="' + esc(url) + '" id="share-url"><button class="btn btn-primary" type="button" data-copy>' + icon('copy') + 'Copy</button></div></label>' +
        '<div class="pill-nav" style="margin-top:18px">' + nets.map(function (n) { return '<a href="' + esc(n[2]) + '" target="_blank" rel="noopener noreferrer" data-net="' + n[0] + '">' + esc(n[1]) + '</a>'; }).join('') + '</div>'
    });
    m.el.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-copy]')) C.copyText(url).then(function () { C.toast('Link copied.'); C.track('share', 'copy', art.slug); });
      var n = ev.target.closest('[data-net]'); if (n) C.track('share', n.getAttribute('data-net'), art.slug);
    });
    if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-ghost btn-block'; b.style.marginTop = '14px'; b.textContent = 'More sharing options…';
      b.addEventListener('click', function () { navigator.share({ title: t, url: url }).then(function () { C.track('share', 'native', art.slug); }).catch(function () {}); });
      m.body.appendChild(b);
    }
  }

  /* ---------- rendering ---------- */
  var LABELS = 'Background|Introduction|Objectives?|Aims?|Purpose|Methods?|Materials and methods|Design|Setting|Participants|Interventions?|Results?|Findings|Conclusions?|Case presentation|Case report|Discussion|Clinical significance|Interpretation|Trial registration';
  function abstractHtml(text) {
    var t = String(text || '').trim();
    if (!t) return '<p class="muted">No abstract available.</p>';
    var re = new RegExp('(^|\\s)(' + LABELS + ')\\s*:\\s*', 'gi');
    if (!re.test(t)) return t.split(/\n{2,}|\r\n\r\n/).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
    var parts = t.split(new RegExp('(?:^|\\s)(' + LABELS + ')\\s*:\\s*', 'i'));
    var out = parts[0].trim() ? '<p>' + esc(parts[0].trim()) + '</p>' : '';
    for (var i = 1; i < parts.length; i += 2) out += '<p><strong>' + esc(parts[i]) + ':</strong> ' + esc((parts[i + 1] || '').trim()) + '</p>';
    return out;
  }
  function linkify(escaped) {
    return escaped
      .replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;)]/g, function (u) { return '<a href="' + u + '" target="_blank" rel="noopener noreferrer nofollow">' + u + '</a>'; })
      .replace(/(^|[\s(])doi:\s*(10\.\d{4,9}\/[^\s<]+[^\s<.,;)])/gi, function (m0, pre, doi) { return pre + '<a href="https://doi.org/' + doi + '" target="_blank" rel="noopener noreferrer nofollow">doi:' + doi + '</a>'; });
  }
  function referencesHtml(text) {
    var lines = String(text || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) return '';
    return '<ol class="references">' + lines.map(function (l) { return '<li>' + linkify(esc(l.replace(/^(\[\d+\]|\d+[.)])\s*/, ''))) + '</li>'; }).join('') + '</ol>';
  }
  function slugify(s, used) {
    var base = String(s).toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'section';
    var id = base, n = 2;
    while (used[id]) id = base + '-' + n++;
    used[id] = 1; return id;
  }

  function render(a) {
    art = a;
    var st = C.section('settings');
    var d = citeData(a);
    // authors & affiliations
    var affs = [], authorsHtml = '', corr = null;
    if (a.author_list && a.author_list.length) {
      authorsHtml = a.author_list.map(function (x) {
        var aff = String(x.affiliation || '').trim(), sup = '';
        if (aff) { var i = affs.indexOf(aff); if (i < 0) { affs.push(aff); i = affs.length - 1; } sup = '<sup>' + (i + 1) + '</sup>'; }
        if (x.corresponding && !corr) corr = x;
        var orcid = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(x.orcid || '') ? ' <a class="orcid-link" href="https://orcid.org/' + esc(x.orcid) + '" target="_blank" rel="noopener noreferrer" title="ORCID ' + esc(x.orcid) + '" aria-label="ORCID profile of ' + esc(x.name) + '">' + icon('orcid', 'xs') + '</a>' : '';
        return '<span class="au">' + esc(x.name) + sup + (x.corresponding ? '<sup class="corr" title="Corresponding author">*</sup>' : '') + orcid + '</span>';
      }).join(', ');
    } else authorsHtml = esc(a.authors);

    var issueCrumb = a.issue ? '<a href="/issues.html?id=' + a.issue.id + '">' + esc(a.issue.short_label || a.issue.label) + '</a><span aria-hidden="true">/</span>' : '';
    var pdf = a.has_pdf ? C.downloadUrl(a.slug) : '';
    var head = '<section class="article-head"><div class="wrap">' +
      '<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/articles.html">Articles</a><span aria-hidden="true">/</span>' + issueCrumb + '<span aria-current="page">' + esc(a.article_number ? 'Article ' + a.article_number : 'This article') + '</span></nav>' +
      '<div class="row" style="gap:10px"><span class="tag tag-dot">' + esc(C.typeName(a)) + '</span><span class="badge badge-oa">' + icon('unlock') + 'Open Access</span>' +
      (a.category ? '<span class="badge">' + esc(a.category.name) + '</span>' : '') + '</div>' +
      '<h1 class="article-title">' + esc(a.title) + '</h1>' +
      '<p class="author-line">' + authorsHtml + '</p>' +
      (affs.length ? '<ol class="affils">' + affs.map(function (x, i) { return '<li><sup>' + (i + 1) + '</sup> ' + esc(x) + '</li>'; }).join('') + '</ol>' : '') +
      (corr ? '<p class="small muted" style="margin:8px 0 0">* Corresponding author: ' + esc(corr.name) + (corr.email ? ' · <a href="mailto:' + esc(corr.email) + '">' + esc(corr.email) + '</a>' : '') + '</p>' : '') +
      '<div class="article-facts">' +
      (a.published_on ? '<span>' + icon('calendar') + 'Published ' + esc(C.fmtDate(a.published_on, 'long')) + '</span>' : '') +
      (a.issue ? '<span>' + icon('layers') + esc(st.journal_name || 'Clinova') + ' ' + esc(a.issue.short_label || a.issue.label) + (a.pages ? ', pp. ' + esc(a.pages) : '') + '</span>' : (a.pages ? '<span>pp. ' + esc(a.pages) + '</span>' : '')) +
      (a.doi ? '<span class="doi">' + icon('link') + 'DOI: <a href="https://doi.org/' + esc(a.doi) + '" target="_blank" rel="noopener noreferrer">' + esc(a.doi) + '</a></span>' : '') +
      (a.article_number ? '<span>' + icon('hash') + 'Article ' + esc(a.article_number) + '</span>' : '') +
      '</div>' +
      '<div class="action-bar">' +
      (pdf ? '<a class="btn btn-primary" href="' + esc(pdf) + '" target="_blank" rel="noopener">' + icon('download') + 'Download PDF</a>' : '') +
      '<button class="btn btn-outline" type="button" data-act="cite">' + icon('quote') + 'Cite</button>' +
      '<button class="btn btn-outline" type="button" data-act="share">' + icon('share') + 'Share</button>' +
      (a.doi ? '<button class="btn btn-ghost" type="button" data-act="doi">' + icon('copy') + 'Copy DOI</button>' : '') +
      '<button class="btn btn-ghost" type="button" data-act="print">' + icon('printer') + 'Print</button>' +
      '</div></div></section>';

    // body
    var used = {}, toc = [['abstract', 'Abstract']];
    var body = '<section id="abstract" class="doc-section"><h2>Abstract</h2>' + abstractHtml(a.abstract) +
      (a.keywords && a.keywords.length ? '<div style="margin-top:18px"><strong class="small" style="display:block;margin-bottom:8px;color:var(--text)">Keywords</strong><div class="kw-list">' +
        a.keywords.map(function (k) { return '<a class="chip" href="/articles.html?q=' + encodeURIComponent(k) + '">' + esc(k) + '</a>'; }).join('') + '</div></div>' : '') + '</section>';
    used.abstract = 1;
    if (a.body_html && a.body_html.trim()) {
      var tmp = document.createElement('div');
      tmp.innerHTML = a.body_html; // sanitised by the server when the editor saved it
      C.$$('h2', tmp).forEach(function (h) { var id = slugify(h.textContent, used); h.id = id; toc.push([id, h.textContent.trim()]); });
      C.$$('table', tmp).forEach(function (t) { if (!t.parentElement.classList.contains('table-wrap')) { var w = document.createElement('div'); w.className = 'table-wrap'; t.parentNode.insertBefore(w, t); w.appendChild(t); } });
      body += '<section class="doc-section" id="full-text">' + tmp.innerHTML + '</section>';
    } else if (pdf) {
      body += '<section class="doc-section" id="full-text"><div class="alert alert-info">' + icon('file-text') + '<div>The full text of this article is available in the PDF. <a href="' + esc(pdf) + '" target="_blank" rel="noopener">Download the PDF</a>.</div></div></section>';
    }
    var decl = [['Funding', a.funding], ['Conflicts of interest', a.conflicts], ['Acknowledgements', a.acknowledgements]].filter(function (x) { return x[1] && x[1].trim(); });
    if (decl.length) {
      toc.push(['declarations', 'Declarations']);
      body += '<section id="declarations" class="doc-section"><h2>Declarations</h2>' + decl.map(function (x) { return '<h3>' + esc(x[0]) + '</h3><p>' + esc(x[1]) + '</p>'; }).join('') + '</section>';
    }
    var refs = referencesHtml(a.references);
    if (refs) { toc.push(['references', 'References']); body += '<section id="references" class="doc-section"><h2>References</h2>' + refs + '</section>'; }
    var dates = [['Received', a.received_on], ['Revised', a.revised_on], ['Accepted', a.accepted_on], ['Published', a.published_on]].filter(function (x) { return x[1]; });
    toc.push(['article-info', 'Article information']);
    body += '<section id="article-info" class="doc-section"><h2>Article information</h2><table class="info-table"><tbody>' +
      dates.map(function (x) { return '<tr><th scope="row">' + x[0] + '</th><td>' + esc(C.fmtDate(x[1], 'long')) + '</td></tr>'; }).join('') +
      (a.issue ? '<tr><th scope="row">Issue</th><td><a href="/issues.html?id=' + a.issue.id + '">' + esc(a.issue.label) + '</a></td></tr>' : '') +
      (a.doi ? '<tr><th scope="row">DOI</th><td class="doi"><a href="https://doi.org/' + esc(a.doi) + '" target="_blank" rel="noopener noreferrer">https://doi.org/' + esc(a.doi) + '</a></td></tr>' : '') +
      '<tr><th scope="row">Licence</th><td>' + (st.license_url ? '<a ' + C.linkAttrs(st.license_url) + '>' + esc(a.license || st.license_name || '') + '</a>' : esc(a.license || st.license_name || '')) + '</td></tr>' +
      (st.issn_online ? '<tr><th scope="row">ISSN (Online)</th><td>' + esc(st.issn_online) + '</td></tr>' : '') +
      '</tbody></table>' +
      '<h3>How to cite</h3><div class="cite-box" id="cite-inline">' + esc(FORMATS.vancouver.build(d)) + '</div>' +
      '<div class="row" style="margin-top:10px"><button class="btn btn-ghost btn-sm" type="button" data-act="copy-cite">' + icon('copy') + 'Copy</button><button class="btn btn-ghost btn-sm" type="button" data-act="cite">More formats</button></div></section>';

    // right column
    var related = (a.related || []).length ? '<div class="side-box"><div class="side-box-head"><h3>Related articles</h3></div><div class="side-box-body"><ul class="side-list">' +
      a.related.map(function (r) { return '<li><a href="' + C.articleUrl(r.slug) + '">' + esc(r.title) + '</a><small>' + esc(r.authors || '') + (r.published_on ? ' · ' + esc(C.fmtDate(r.published_on)) : '') + '</small></li>'; }).join('') + '</ul></div></div>' : '';
    var right = '<aside class="doc-aside-right">' +
      '<div class="side-box"><div class="side-box-head"><h3>Article metrics</h3></div><div class="side-box-body"><div class="metric-row">' +
      '<div><strong>' + C.fmtNum(a.views) + '</strong><span>Views</span></div><div><strong>' + C.fmtNum(a.downloads) + '</strong><span>Downloads</span></div><div><strong>' + C.fmtNum(a.citations) + '</strong><span>Citations</span></div>' +
      '</div></div></div>' +
      (pdf ? '<div class="side-box"><div class="side-box-body"><a class="btn btn-primary btn-block" href="' + esc(pdf) + '" target="_blank" rel="noopener">' + icon('download') + 'Download PDF</a>' +
        '<button class="btn btn-ghost btn-block" style="margin-top:10px" type="button" data-act="cite">' + icon('quote') + 'Export citation</button></div></div>' : '') +
      '<div class="side-box"><div class="side-box-body"><div class="cc">' + icon('cc') + '<div><strong style="color:var(--text)">Open Access</strong><br>This article is distributed under the ' +
      (st.license_url ? '<a ' + C.linkAttrs(st.license_url) + '>' + esc(a.license || st.license_name) + '</a>' : esc(a.license || st.license_name || 'stated')) + ' licence.</div></div></div></div>' +
      related + '</aside>';

    var tocHtml = '<aside class="doc-aside-left"><nav class="toc sticky" aria-label="On this page"><h3>On this page</h3><ol>' +
      toc.map(function (t) { return '<li><a href="#' + t[0] + '">' + esc(t[1]) + '</a></li>'; }).join('') + '</ol></nav></aside>';

    C.$('#article-root').innerHTML = head + '<section class="section-sm"><div class="wrap layout-doc">' + tocHtml +
      '<article class="prose" id="article-body">' + body + '</article>' + right + '</div></section>';

    C.setMeta({ title: a.title, description: a.meta_description || String(a.abstract || '').slice(0, 250), canonical: canonical(a) });
    scholarMeta(a, d);
    spy();
  }

  function scholarMeta(a, d) {
    if (document.querySelector('meta[name="citation_title"]')) return; // pre-rendered page already has them
    var add = function (n, v) { if (!v) return; var m = document.createElement('meta'); m.name = n; m.content = v; document.head.appendChild(m); };
    add('citation_title', a.title);
    d.names.forEach(function (x) { add('citation_author', x.family + (x.given ? ', ' + x.given : '')); });
    add('citation_publication_date', (a.published_on || '').replace(/-/g, '/'));
    add('citation_journal_title', d.journal); add('citation_journal_abbrev', d.abbr); add('citation_issn', d.issn);
    add('citation_volume', d.vol); add('citation_issue', d.no); add('citation_doi', d.doi); add('citation_publisher', d.publisher);
    var pg = String(a.pages || '').split('-'); add('citation_firstpage', pg[0]); add('citation_lastpage', pg[1]);
    if (a.pdf_url) add('citation_pdf_url', a.pdf_url);
    add('citation_abstract_html_url', canonical(a));
  }

  function spy() {
    var links = C.$$('.toc a');
    if (!links.length || !('IntersectionObserver' in window)) return;
    var map = {};
    links.forEach(function (l) { map[l.getAttribute('href').slice(1)] = l; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { links.forEach(function (l) { l.classList.remove('active'); }); var l = map[en.target.id]; if (l) l.classList.add('active'); }
      });
    }, { rootMargin: '-90px 0px -65% 0px' });
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }

  function notFound() {
    document.title = 'Article not found | Clinova';
    C.$('#article-root').innerHTML = '<section class="section"><div class="wrap wrap-read">' +
      C.emptyState('Article not found', 'The article may have moved, or the link is incomplete.', 'search') +
      '<div class="center" style="margin-top:20px"><a class="btn btn-primary" href="/articles.html">Browse all articles</a></div></div></section>';
  }

  function load() {
    var slug = slugFromUrl();
    if (!slug) { notFound(); C.pageview(); return; }
    C.api('articles/' + encodeURIComponent(slug) + '/').then(function (a) {
      render(a);
      C.pageview({ article: a.slug, title: a.title });
      C.onSite(function () { if (art) render(art); });
    }).catch(function (e) {
      if (e.status === 404) { notFound(); C.pageview(); return; }
      C.$('#article-root').innerHTML = '<section class="section"><div class="wrap wrap-read">' + C.errorState(e, true) + '</div></section>';
      var b = C.$('[data-retry]'); if (b) b.addEventListener('click', load);
    });
  }

  C.ready(function () {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b || !art) return;
      var act = b.getAttribute('data-act');
      if (act === 'cite') openCite();
      if (act === 'share') openShare();
      if (act === 'print') window.print();
      if (act === 'doi') C.copyText(art.doi).then(function () { C.toast('DOI copied.'); C.track('copy_doi', art.doi, art.slug); });
      if (act === 'copy-cite') C.copyText(C.$('#cite-inline').textContent).then(function () { C.toast('Citation copied.'); C.track('cite', 'vancouver', art.slug); });
    });
    load();
  });
})();
