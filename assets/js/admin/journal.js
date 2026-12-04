/* Clinova admin — publishing: articles, issues, editorial board, article types & categories. */
(function () {
  'use strict';
  var C = window.Clinova, Ad = window.Admin, esc = C.esc, icon = C.icon, $ = C.$, $$ = C.$$;
  var A = Ad.A;

  function lists() { return Promise.all([A('issues/?all=1'), A('article-types/?all=1'), A('categories/?all=1')]).then(function (r) { return { issues: r[0].results, types: r[1].results, cats: r[2].results }; }); }

  /* =============================================================== articles list */
  Ad.route('articles', 'articles', function (ctx) {
    var st = { q: ctx.query.get('q') || '', page: +(ctx.query.get('page') || 1), state: ctx.query.get('state') || '', issue: ctx.query.get('issue') || '', legacy: ctx.query.get('legacy') || '' };
    return A('issues/?all=1').then(function (iss) {
      if (!ctx.alive()) return;
      ctx.el.innerHTML = Ad.head('Articles', 'Published and hidden articles. Edit text, authors, PDF, dates, DOI and metrics, or add an article that did not come through the portal.',
        '<a class="btn btn-primary" href="#/articles/new">' + icon('plus') + 'New article</a>') +
        '<div class="toolbar">' + Ad.searchBox(st.q, 'Search title, author, DOI or address') +
        Ad.selectHtml('state', [['', 'All articles'], ['published', 'Published'], ['hidden', 'Hidden']], st.state, ' aria-label="Visibility"') +
        Ad.selectHtml('issue', [['', 'All issues']].concat(iss.results.map(function (i) { return [i.id, i.short_label || i.label]; })), st.issue, ' aria-label="Issue"') +
        Ad.selectHtml('legacy', [['', 'All sources'], ['1', 'Imported from old website']], st.legacy, ' aria-label="Source"') + '</div>' +
        '<div class="panel"><div data-list></div></div>';
      var list = $('[data-list]', ctx.el);
      function sync() { Ad.setQuery({ q: st.q, page: st.page > 1 ? st.page : '', state: st.state, issue: st.issue, legacy: st.legacy }); }
      function load() {
        list.innerHTML = '<div class="panel-body">' + C.skeletonList(5) + '</div>';
        return A('articles/' + Ad.qs(st)).then(function (d) {
          if (!ctx.alive()) return;
          if (!d.results.length) { list.innerHTML = Ad.empty(st.q ? 'No articles match' : 'No articles yet', st.q ? 'Try another search.' : 'Publish an accepted manuscript or create an article with “New article”.', 'file-text'); return; }
          list.innerHTML = '<div class="table-scroll"><table class="table"><thead><tr><th>Article</th><th>Type</th><th>Issue</th><th class="nowrap">Published</th><th class="num">Views</th><th class="num">PDF</th><th>Status</th></tr></thead><tbody>' +
            d.results.map(function (a) {
              return '<tr class="clickable' + (a.is_published ? '' : ' is-muted') + '" data-go="' + a.id + '"><td class="t-title"><a href="#/articles/' + a.id + '">' + esc(a.title) + '</a><span class="t-sub">' + esc(a.author_line || a.authors || '') + '</span></td>' +
                '<td>' + esc(a.article_type ? a.article_type.name : '—') + '</td><td class="nowrap">' + esc(a.issue ? a.issue.short_label || a.issue.label : 'Online first') + '</td>' +
                '<td class="nowrap">' + Ad.dt(a.published_on) + '</td><td class="num">' + C.fmtNum(a.views) + '</td><td class="num">' + (a.has_pdf ? C.fmtNum(a.downloads) : '<span class="muted" title="No PDF">—</span>') + '</td>' +
                '<td>' + Ad.onOff(a.is_published, 'Published', 'Hidden') + (a.is_featured ? ' <span class="badge badge-gold">Featured</span>' : '') + (a.is_legacy ? ' <span class="badge">Imported</span>' : '') + '</td></tr>';
            }).join('') + '</tbody></table></div>' + Ad.pager(d);
        }).catch(function (e) { if (ctx.alive()) list.innerHTML = '<div class="panel-body">' + C.errorState(e) + '</div>'; });
      }
      Ad.onSearch(ctx.el, function (v) { st.q = v; st.page = 1; sync(); load(); });
      $$('.toolbar select', ctx.el).forEach(function (s) { s.addEventListener('change', function () { st[s.name] = s.value; st.page = 1; sync(); load(); }); });
      Ad.onPage(list, function (p) { st.page = p; sync(); load(); window.scrollTo(0, 0); });
      list.addEventListener('click', function (e) { var tr = e.target.closest('tr[data-go]'); if (tr && !e.target.closest('a')) Ad.go('articles/' + tr.getAttribute('data-go')); });
      return load();
    });
  });

  /* =============================================================== article editor */
  Ad.route('articles/:id', 'articles', function (ctx) {
    var isNew = ctx.params.id === 'new';
    return Promise.all([lists(), isNew ? Promise.resolve(null) : A('articles/' + encodeURIComponent(ctx.params.id) + '/')]).then(function (r) {
      if (!ctx.alive()) return;
      var L = r[0], a = r[1] || { is_published: false, author_list: [], license: (C.section('settings').license_name || 'CC BY-NC-SA 4.0') };
      var dirty = false;
      Ad.setGuard(function () { return dirty; });
      var opt = function (arr, label) { return [['', '—']].concat(arr.map(function (x) { return [x.id, label(x)]; })); };
      var authors = (a.author_list || []).map(function (x) { return { name: x.name || '', affiliation: x.affiliation || '', email: x.email || '', orcid: x.orcid || '', corresponding: !!x.corresponding }; });

      ctx.el.innerHTML = Ad.head(isNew ? 'New article' : 'Edit article', isNew ? 'Create an article directly — for example a guest editorial or an article from the previous website.' : (a.submission_id ? 'Published from manuscript <a href="#/submissions/' + esc(a.submission_id) + '" class="mono">' + esc(a.submission_id) + '</a>.' : ''),
        '', '<a href="#/articles">Articles</a> / ' + esc(isNew ? 'New' : (a.title || '').slice(0, 60))) +
        '<form data-f novalidate><div class="split-form"><div>' +
        '<div data-form-alert hidden></div>' +
        section('Title & classification', '',
          '<div class="form-grid">' +
          Ad.fieldHtml({ name: 'title', label: 'Title', type: 'textarea', rows: 2, full: true, required: true, maxlength: 2000 }, a.title) +
          Ad.fieldHtml({ name: 'article_type_id', label: 'Article type', type: 'select', options: opt(L.types, function (t) { return t.name; }) }, a.article_type_id) +
          Ad.fieldHtml({ name: 'category_id', label: 'Category', type: 'select', options: opt(L.cats, function (c) { return c.name; }) }, a.category_id) +
          Ad.fieldHtml({ name: 'issue_id', label: 'Issue', type: 'select', options: [['', 'Not in an issue (online first)']].concat(L.issues.map(function (i) { return [i.id, i.label]; })) }, a.issue_id) +
          Ad.fieldHtml({ name: 'slug', label: 'Web address', hint: '/article/<strong>this-part</strong>/ · leave blank to build it from the title', maxlength: 80 }, a.slug) +
          Ad.fieldHtml({ name: 'doi', label: 'DOI', placeholder: '10.xxxxx/clinova.2026.001', maxlength: 150 }, a.doi) +
          Ad.fieldHtml({ name: 'pages', label: 'Pages', placeholder: '1–8', maxlength: 30 }, a.pages) +
          Ad.fieldHtml({ name: 'article_number', label: 'Article number', placeholder: 'e.g. e2026001', maxlength: 30 }, a.article_number) +
          Ad.fieldHtml({ name: 'license', label: 'Licence', maxlength: 120 }, a.license) +
          Ad.fieldHtml({ name: 'meta_description', label: 'Search engine description', full: true, maxlength: 300, hint: 'One or two sentences for Google results. Leave blank to use the abstract.' }, a.meta_description) +
          '</div>') +
        section('Authors', 'In publication order. Tick the corresponding author.',
          '<div data-authors class="list-ed"></div><button type="button" class="btn btn-outline btn-sm" data-add-author style="margin-top:10px">' + icon('plus') + 'Add author</button>' +
          '<div class="form-grid" style="margin-top:16px">' + Ad.fieldHtml({ name: 'author_line', label: 'Author line shown in lists', full: true, maxlength: 5000, hint: 'Leave blank to build it from the names above.' }, a.author_line) + '</div>') +
        section('Abstract & keywords', '',
          '<div class="form-grid">' + Ad.fieldHtml({ name: 'abstract', label: 'Abstract', type: 'textarea', rows: 10, full: true, maxlength: 50000, hint: 'Start sections on a new line with “Background:”, “Methods:”, “Results:”, “Conclusion:” to show a structured abstract.' }, a.abstract) +
          Ad.fieldHtml({ name: 'keywords', label: 'Keywords', full: true, maxlength: 1000, hint: 'Separate with commas or semicolons.' }, a.keywords_text) + '</div>') +
        section('Full text', 'The article body shown on the article page. Headings become the table of contents. Paste from Word — formatting is cleaned automatically.',
          '<div data-field="body_html">' + Ad.rteHtml(a.body_html, { tall: true, label: 'Full text', placeholder: 'Introduction…' }) + '</div>') +
        section('References', 'One reference per line, in order. Links and DOIs become clickable.',
          '<div class="form-grid">' + Ad.fieldHtml({ name: 'references', label: 'References', type: 'textarea', rows: 12, full: true, mono: true, maxlength: 100000 }, a.references) + '</div>') +
        section('Declarations', '',
          '<div class="form-grid">' + Ad.fieldHtml({ name: 'funding', label: 'Funding', type: 'textarea', rows: 2, full: true, maxlength: 5000 }, a.funding) +
          Ad.fieldHtml({ name: 'conflicts', label: 'Conflicts of interest', type: 'textarea', rows: 2, full: true, maxlength: 5000 }, a.conflicts) +
          Ad.fieldHtml({ name: 'acknowledgements', label: 'Acknowledgements', type: 'textarea', rows: 2, full: true, maxlength: 5000 }, a.acknowledgements) + '</div>') +
        section('History', '',
          '<div class="form-grid cols-3">' + Ad.fieldHtml({ name: 'received_on', label: 'Received', type: 'date' }, a.received_on) +
          Ad.fieldHtml({ name: 'revised_on', label: 'Revised', type: 'date' }, a.revised_on) + Ad.fieldHtml({ name: 'accepted_on', label: 'Accepted', type: 'date' }, a.accepted_on) + '</div>') +
        '</div><div class="side">' +
        '<div class="panel"><div class="panel-head"><h3>Publishing</h3>' + (isNew ? '' : Ad.onOff(a.is_published, 'Published', 'Hidden')) + '</div><div class="panel-body"><div class="stack">' +
        '<label class="toggle"><input type="checkbox" name="is_published"' + (a.is_published ? ' checked' : '') + '> Visible on the website</label>' +
        '<label class="toggle"><input type="checkbox" name="is_featured"' + (a.is_featured ? ' checked' : '') + '> Featured on the home page</label>' +
        Ad.fieldHtml({ name: 'published_on', label: 'Publication date', type: 'date' }, a.published_on) + '</div>' +
        '<div class="stack" style="margin-top:18px"><button class="btn btn-primary btn-block" type="submit">' + icon('check') + (isNew ? 'Create article' : 'Save changes') + '</button>' +
        (!isNew && a.is_published ? '<a class="btn btn-ghost btn-block" href="' + esc(C.articleUrl(a.slug)) + '" target="_blank" rel="noopener">' + icon('external') + 'View on website</a>' : '') +
        '</div><p class="small muted" data-state style="margin:12px 0 0;text-align:center">' + (isNew ? '' : 'Last saved ' + esc(C.timeAgo(a.updated_at))) + '</p></div></div>' +
        '<div class="panel"><div class="panel-head"><h3>PDF</h3></div><div class="panel-body">' +
        (a.pdf_url ? '<div class="file-row" style="margin-top:0"><span class="fi">' + icon('file') + '</span><div class="fn"><strong title="' + esc(a.pdf_name || '') + '">Full-text PDF</strong><span>' + C.plural(a.downloads || 0, 'download') + '</span></div><a class="icon-btn" href="' + esc(a.pdf_url) + '" target="_blank" rel="noopener" aria-label="Open PDF">' + icon('external') + '</a></div>' +
          '<label class="check" style="margin-top:10px"><input type="checkbox" name="remove_pdf"> <span>Remove this PDF</span></label>' : '<p class="small muted" style="margin-top:0">No PDF uploaded yet.</p>') +
        '<div class="field" style="margin-top:12px"><label for="ar-pdf">' + (a.pdf_url ? 'Replace with a new PDF' : 'Upload PDF') + '</label><input id="ar-pdf" type="file" name="pdf" accept="application/pdf,.pdf"></div></div></div>' +
        '<div class="panel"><div class="panel-head"><h3>Metrics</h3></div><div class="panel-body"><div class="form-grid cols-3">' +
        Ad.fieldHtml({ name: 'views', label: 'Views', type: 'number', min: 0 }, a.views || 0) + Ad.fieldHtml({ name: 'downloads', label: 'Downloads', type: 'number', min: 0 }, a.downloads || 0) +
        Ad.fieldHtml({ name: 'citations', label: 'Citations', type: 'number', min: 0 }, a.citations || 0) + '</div><p class="small muted" style="margin:10px 0 0">Views and downloads count automatically. Change them only to correct imported numbers.</p></div></div>' +
        (isNew ? '' : '<div class="panel danger-zone"><div class="panel-body"><button type="button" class="btn btn-ghost btn-block" data-delete style="color:var(--danger)">' + icon('trash') + 'Delete article</button></div></div>') +
        '</div></div></form>';

      var form = $('[data-f]', ctx.el), box = $('[data-authors]', ctx.el);
      Ad.initRte(form);
      function drawAuthors() {
        box.innerHTML = authors.length ? authors.map(function (au, i) {
          return '<div class="list-item" data-i="' + i + '"><div class="li-head"><strong>' + (i + 1) + '. ' + esc(au.name || 'New author') + '</strong>' +
            '<button type="button" class="icon-btn" data-mv="-1" aria-label="Move up"' + (i ? '' : ' disabled') + '>' + icon('chevron-down', 'flip') + '</button>' +
            '<button type="button" class="icon-btn" data-mv="1" aria-label="Move down"' + (i < authors.length - 1 ? '' : ' disabled') + '>' + icon('chevron-down') + '</button>' +
            '<button type="button" class="icon-btn danger" data-rm aria-label="Remove author">' + icon('trash') + '</button></div><div class="li-body">' +
            '<div class="field"><label>Full name</label><input data-k="name" value="' + esc(au.name) + '" maxlength="200" placeholder="e.g. Dr. Priya Raman"></div>' +
            '<div class="field"><label>Email</label><input data-k="email" type="email" value="' + esc(au.email) + '" maxlength="254"></div>' +
            '<div class="field full"><label>Affiliation</label><input data-k="affiliation" value="' + esc(au.affiliation) + '" maxlength="500" placeholder="Department, institution, city, country"></div>' +
            '<div class="field"><label>ORCID iD</label><input data-k="orcid" value="' + esc(au.orcid) + '" maxlength="40" placeholder="0000-0000-0000-0000"></div>' +
            '<label class="check" style="align-self:end;padding-bottom:12px"><input type="radio" name="corr" data-k="corresponding"' + (au.corresponding ? ' checked' : '') + '> <span>Corresponding author</span></label></div></div>';
        }).join('') : '<p class="muted small" style="margin:0">No authors listed. Add them in publication order.</p>';
      }
      function readAuthors() {
        authors = $$('.list-item', box).map(function (it) {
          var o = {};
          $$('[data-k]', it).forEach(function (inp) { o[inp.getAttribute('data-k')] = inp.type === 'radio' ? inp.checked : inp.value.trim(); });
          return o;
        });
        return authors;
      }
      box.addEventListener('click', function (e) {
        var it = e.target.closest('.list-item'); if (!it) return;
        var i = +it.getAttribute('data-i'), mv = e.target.closest('[data-mv]');
        if (mv) { readAuthors(); var j = i + +mv.getAttribute('data-mv'); var t = authors[i]; authors[i] = authors[j]; authors[j] = t; drawAuthors(); dirty = true; }
        if (e.target.closest('[data-rm]')) { readAuthors(); authors.splice(i, 1); drawAuthors(); dirty = true; }
      });
      $('[data-add-author]', ctx.el).addEventListener('click', function () {
        readAuthors(); authors.push({ name: '', affiliation: '', email: '', orcid: '', corresponding: !authors.length }); drawAuthors(); dirty = true;
        var last = box.querySelector('.list-item:last-child [data-k="name"]'); if (last) last.focus();
      });
      drawAuthors();
      form.addEventListener('input', function () { dirty = true; $('[data-state]', ctx.el).textContent = 'Unsaved changes'; });
      form.addEventListener('change', function () { dirty = true; });

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        C.clearErrors(form);
        var v = {};
        ['title', 'slug', 'doi', 'pages', 'article_number', 'license', 'meta_description', 'author_line', 'abstract', 'keywords', 'references', 'funding', 'conflicts', 'acknowledgements',
          'received_on', 'revised_on', 'accepted_on', 'published_on', 'article_type_id', 'category_id', 'issue_id', 'views', 'downloads', 'citations'].forEach(function (k) { v[k] = form.elements[k].value.trim(); });
        v.is_published = form.elements.is_published.checked;
        v.is_featured = form.elements.is_featured.checked;
        v.body_html = Ad.rteValue(form.querySelector('[data-field="body_html"] [data-rte]'));
        v.authors = readAuthors().filter(function (x) { return x.name; });
        if (!v.author_line && v.authors.length) v.author_line = v.authors.map(function (x) { return x.name; }).join(', ');
        if (form.elements.remove_pdf && form.elements.remove_pdf.checked) v.remove_pdf = true;
        if (!v.title) { C.showErrors(form, { message: 'The title is required.', fields: { title: ['Enter the article title.'] } }); return; }
        var pdf = form.elements.pdf.files[0], body = v;
        if (pdf) {
          body = new FormData();
          Object.keys(v).forEach(function (k) { var x = v[k]; body.append(k, typeof x === 'object' ? JSON.stringify(x) : typeof x === 'boolean' ? (x ? 'true' : 'false') : x); });
          body.append('pdf', pdf);
        }
        C.busy(form.querySelector('[type="submit"]'), function () {
          return Ad.send(isNew ? 'articles/' : 'articles/' + a.id + '/', body, isNew ? 'POST' : 'PATCH').then(function (saved) {
            dirty = false;
            C.toast(isNew ? 'Article created.' : 'Article saved.');
            if (isNew) { history.replaceState(null, '', '#/articles/' + saved.id); }
            ctx.reload();
          }).catch(function (err) { C.showErrors(form, err); });
        });
      });
      var del = $('[data-delete]', ctx.el);
      if (del) del.addEventListener('click', function () {
        Ad.confirmTyped({ title: 'Delete this article?', message: 'The article page and its PDF are removed from the website permanently. The original manuscript (if any) stays in Submissions.', word: 'DELETE' }).then(function (ok) {
          if (ok) A('articles/' + a.id + '/', { method: 'DELETE' }).then(function () { dirty = false; C.toast('Article deleted.'); Ad.go('articles'); }).catch(function (err) { C.toast(err.message, 'error'); });
        });
      });
    });
  });
  function section(title, sub, body) {
    return '<section class="form-section"><div class="fs-head"><div>' + esc(title) + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div></div><div class="fs-body">' + body + '</div></section>';
  }

  /* =============================================================== issues */
  Ad.route('issues', 'issues', function (ctx) {
    return Ad.crud({
      ctx: ctx, title: 'Issues', itemName: 'issue', newLabel: 'New issue', path: 'issues/',
      sub: 'Volumes and issues. Mark one issue as current — it is shown on the home page and in the “Current Issue” menu.',
      empty: 'No issues yet', emptyIcon: 'layers', searchPlaceholder: 'Search issues',
      defaults: { year: new Date().getFullYear(), is_published: true },
      label: function (r) { return r.label; }, viewUrl: function (r) { return '/issues.html?id=' + r.id; },
      muted: function (r) { return !r.is_published; },
      columns: [
        { label: 'Issue', html: function (r) { return '<div class="cell-flex"><span class="thumb">' + (r.cover_url ? '<img src="' + esc(r.cover_url) + '" alt="">' : icon('layers')) + '</span><div><strong>' + esc(r.short_label || r.label) + '</strong><div class="small muted">' + esc(r.title || '') + '</div></div></div>'; } },
        { label: 'Articles', cls: 'num', html: function (r) { return C.fmtNum(r.article_count || 0); } },
        { label: 'Published', cls: 'nowrap', html: function (r) { return Ad.dt(r.published_on); } },
        { label: 'Status', html: function (r) { return (r.is_current ? '<span class="badge badge-maroon">Current issue</span> ' : '') + Ad.onOff(r.is_published, 'Published', 'Hidden') + (r.is_special ? ' <span class="badge badge-gold">Special</span>' : ''); } }
      ],
      fields: function (r) {
        return [
          { name: 'volume', label: 'Volume', type: 'number', required: true, min: 1 },
          { name: 'number', label: 'Issue number', type: 'number', required: true, min: 1 },
          { name: 'year', label: 'Year', type: 'number', required: true, min: 1990, max: 2100 },
          { name: 'published_on', label: 'Publication date', type: 'date' },
          { name: 'title', label: 'Title (optional)', full: true, maxlength: 300, placeholder: 'e.g. Special issue on cardiovascular medicine' },
          { name: 'description', label: 'Description', type: 'textarea', rows: 3, full: true },
          { name: 'cover_image', label: 'Cover image', type: 'image', url: r && r.cover_url, full: true, hint: 'Portrait image, about 600×800 px.' },
          { name: 'is_current', label: 'Current issue', type: 'bool' },
          { name: 'is_published', label: 'Visible on the website', type: 'bool' },
          { name: 'is_special', label: 'Special issue', type: 'bool' }
        ];
      }
    });
  });

  /* =============================================================== editorial board */
  var GROUPS = [['chief', 'Editor-in-Chief'], ['deputy', 'Deputy / Managing Editor'], ['associate', 'Associate Editors'], ['section', 'Section Editors'], ['board', 'Editorial Board Members'],
    ['advisory', 'Advisory Board'], ['international', 'International Advisory Board'], ['reviewers', 'Reviewer Panel'], ['office', 'Editorial Office']];
  Ad.route('board', 'board', function (ctx) {
    return Ad.crud({
      ctx: ctx, title: 'Editorial board', itemName: 'member', newLabel: 'Add member', path: 'editorial/', all: true, reorder: 'editorial/reorder/',
      sub: 'Editors, board members and reviewers shown on the Editorial Board page. Drag rows to change the order within each group.',
      empty: 'No board members yet', emptyIcon: 'award', defaults: { group: 'board', is_active: true },
      viewUrl: function () { return '/editorial-board.html'; }, label: function (r) { return r.name; },
      muted: function (r) { return !r.is_active; },
      columns: [
        { label: 'Member', html: function (r) { return '<div class="cell-flex"><span class="thumb round">' + (r.photo_url ? '<img src="' + esc(r.photo_url) + '" alt="">' : '<span class="small" style="font-weight:700">' + esc(C.initials(r.name)) + '</span>') + '</span><div><strong>' + esc(r.name) + '</strong><div class="small muted">' + esc([r.designation, r.qualifications].filter(Boolean).join(' · ')) + '</div></div></div>'; } },
        { label: 'Group', html: function (r) { return esc(r.group_label); } },
        { label: 'Affiliation', html: function (r) { return '<span class="small">' + esc(r.affiliation || '—') + (r.country ? '<br><span class="muted">' + esc(r.country) + '</span>' : '') + '</span>'; } },
        { label: 'Email', html: function (r) { return r.email ? esc(r.email) + (r.show_email ? '' : ' <span class="badge" title="Not shown on the website">private</span>') : '<span class="muted">—</span>'; } },
        { label: 'Status', html: function (r) { return Ad.onOff(r.is_active, 'Shown', 'Hidden'); } }
      ],
      fields: function (r) {
        return [
          { name: 'name', label: 'Full name', required: true, maxlength: 160, placeholder: 'Dr. First Last' },
          { name: 'group', label: 'Group', type: 'select', options: GROUPS },
          { name: 'designation', label: 'Designation', maxlength: 160, placeholder: 'e.g. Associate Editor — Cardiology' },
          { name: 'qualifications', label: 'Qualifications', maxlength: 300, placeholder: 'MBBS, MD, DM' },
          { name: 'affiliation', label: 'Affiliation', type: 'textarea', rows: 2, full: true },
          { name: 'country', label: 'Country', maxlength: 80 },
          { name: 'email', label: 'Email', type: 'email', maxlength: 254 },
          { name: 'orcid', label: 'ORCID iD', maxlength: 40, placeholder: '0000-0000-0000-0000' },
          { name: 'profile_url', label: 'Profile link', type: 'url', maxlength: 500, placeholder: 'https://…' },
          { name: 'bio', label: 'Short biography', type: 'textarea', rows: 4, full: true },
          { name: 'photo', label: 'Photo', type: 'image', url: r && r.photo_url, full: true, hint: 'Square photo, at least 300×300 px.' },
          { name: 'show_email', label: 'Show the email on the website', type: 'bool' },
          { name: 'is_active', label: 'Shown on the website', type: 'bool' }
        ];
      }
    });
  });

  /* =============================================================== article types & categories */
  Ad.route('taxonomy', 'taxonomy', function (ctx) {
    var tab = ctx.query.get('tab') === 'categories' ? 'categories' : 'types';
    ctx.el.innerHTML = '<div class="tabs"><a href="#/taxonomy" class="' + (tab === 'types' ? 'is-active' : '') + '">Article types</a><a href="#/taxonomy?tab=categories" class="' + (tab === 'categories' ? 'is-active' : '') + '">Categories</a></div><div data-sub></div>';
    var sub = { el: $('[data-sub]', ctx.el), query: new URLSearchParams(), alive: ctx.alive, reload: ctx.reload };
    if (tab === 'types') return Ad.crud({
      ctx: sub, title: 'Article types', itemName: 'article type', newLabel: 'Add article type', path: 'article-types/', all: true,
      sub: 'The types authors choose from when submitting, with their word limits (shown on the Author Guidelines page).',
      defaults: { accepts_submissions: true, is_active: true }, muted: function (r) { return !r.is_active; },
      columns: [
        { label: 'Type', html: function (r) { return '<strong>' + esc(r.name) + '</strong><div class="small muted" style="max-width:520px">' + esc(r.description || '') + '</div>'; } },
        { label: 'Word limit', html: function (r) { return esc(r.word_limit || '—'); } },
        { label: 'Order', cls: 'num', html: function (r) { return C.fmtNum(r.order); } },
        { label: 'Submissions', html: function (r) { return Ad.onOff(r.accepts_submissions, 'Accepted', 'Closed'); } },
        { label: 'Status', html: function (r) { return Ad.onOff(r.is_active, 'Active', 'Hidden'); } }
      ],
      fields: function () {
        return [
          { name: 'name', label: 'Name', required: true, maxlength: 120 }, { name: 'slug', label: 'Short name', maxlength: 60, hint: 'Leave blank to create it from the name.' },
          { name: 'word_limit', label: 'Word limit', maxlength: 120, placeholder: 'e.g. 3,500 words; 40 references' }, { name: 'order', label: 'Order', type: 'number' },
          { name: 'description', label: 'Description', type: 'textarea', rows: 3, full: true },
          { name: 'accepts_submissions', label: 'Authors can submit this type', type: 'bool' }, { name: 'is_active', label: 'Active', type: 'bool' }
        ];
      }
    });
    return Ad.crud({
      ctx: sub, title: 'Categories', itemName: 'category', newLabel: 'Add category', path: 'categories/', all: true,
      sub: 'Subject categories used to filter articles on the website.',
      defaults: { is_active: true }, muted: function (r) { return !r.is_active; },
      columns: [
        { label: 'Category', html: function (r) { return '<strong>' + esc(r.name) + '</strong><div class="small muted">' + esc(r.description || '') + '</div>'; } },
        { label: 'Short name', html: function (r) { return '<span class="mono small">' + esc(r.slug) + '</span>'; } },
        { label: 'Order', cls: 'num', html: function (r) { return C.fmtNum(r.order); } },
        { label: 'Status', html: function (r) { return Ad.onOff(r.is_active, 'Active', 'Hidden'); } }
      ],
      fields: function () {
        return [
          { name: 'name', label: 'Name', required: true, maxlength: 120 }, { name: 'slug', label: 'Short name', maxlength: 60, hint: 'Leave blank to create it from the name.' },
          { name: 'order', label: 'Order', type: 'number' }, { name: 'description', label: 'Description', type: 'textarea', rows: 3, full: true },
          { name: 'is_active', label: 'Active', type: 'bool' }
        ];
      }
    });
  });
})();
