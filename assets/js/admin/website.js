/* Clinova admin — website: content sections (form built from the server's schema), pages, announcements, media. */
(function () {
  'use strict';
  var C = window.Clinova, Ad = window.Admin, esc = C.esc, icon = C.icon, $ = C.$, $$ = C.$$;
  var A = Ad.A;

  var WHERE = {
    settings: '/', contact: '/contact.html', announcement: '/', home: '/', stats: '/', about: '/about.html', indexing: '/about.html#indexing',
    policies: '/policies.html', guidelines: '/guidelines.html', submission: '/guidelines.html', footer: '/', seo: '/'
  };

  /* ------------------------------------------------------------ schema-driven fields */
  var WIDE = { textarea: 1, richtext: 1, tags: 1, list: 1, image: 1 };
  function cfField(f, value, uid) {
    var id = 'cf-' + uid + '-' + f.key;
    var cls = 'field' + (WIDE[f.type] ? ' full' : '');
    var help = f.help ? '<span class="hint">' + esc(f.help) + '</span>' : '';
    var open = '<div class="' + cls + '" data-field="' + esc(f.key) + '" data-type="' + esc(f.type) + '">';
    var v = value == null ? '' : value;
    switch (f.type) {
      case 'toggle':
        return open + '<label class="toggle"><input type="checkbox"' + (v ? ' checked' : '') + '> ' + esc(f.label) + '</label>' + help + '</div>';
      case 'textarea':
        return open + '<label for="' + id + '">' + esc(f.label) + '</label><textarea id="' + id + '" rows="4" maxlength="5000">' + esc(v) + '</textarea>' + help + '</div>';
      case 'richtext':
        return open + '<span class="label">' + esc(f.label) + '</span>' + Ad.rteHtml(v, { label: f.label }) + help + '</div>';
      case 'number':
        return open + '<label for="' + id + '">' + esc(f.label) + '</label><input id="' + id + '" type="number" value="' + esc(v) + '">' + help + '</div>';
      case 'select':
        return open + '<label for="' + id + '">' + esc(f.label) + '</label>' + Ad.selectHtml(f.key, f.options || [], v, ' id="' + id + '"') + help + '</div>';
      case 'tags':
        return open + '<span class="label">' + esc(f.label) + '</span><div class="tags-input" data-tags="' + esc(JSON.stringify(Array.isArray(v) ? v : [])) + '" aria-label="' + esc(f.label) + '"></div>' +
          '<span class="hint">' + (f.help ? esc(f.help) + ' ' : '') + 'Press Enter after each item. Paste a list with one item per line.</span></div>';
      case 'image':
        return open + '<span class="label">' + esc(f.label) + '</span><div class="img-field"><span class="preview">' + (v ? '<img src="' + esc(v) + '" alt="">' : icon('image')) + '</span>' +
          '<div class="controls"><input type="text" value="' + esc(v) + '" placeholder="https://… or choose from the library" aria-label="' + esc(f.label) + ' address" data-img-url>' +
          '<div class="row" style="gap:8px"><button type="button" class="btn btn-outline btn-sm" data-pick>' + icon('image') + 'Choose or upload</button><button type="button" class="btn btn-ghost btn-sm" data-clear-img>Remove</button></div></div></div>' + help + '</div>';
      case 'list':
        return open + '<div class="label-row"><span class="label">' + esc(f.label) + '</span><span class="small muted" data-count></span></div><div class="list-ed" data-list-key="' + esc(f.key) + '">' +
          (Array.isArray(v) ? v : []).map(function (item, i) { return listItem(f, item, uid + '-' + f.key + '-' + i); }).join('') +
          '<button type="button" class="btn btn-outline btn-sm add" data-add-item>' + icon('plus') + 'Add item</button></div>' + help + '</div>';
      default:
        return open + '<label for="' + id + '">' + esc(f.label) + '</label><input id="' + id + '" type="' + (f.type === 'email' ? 'email' : 'text') + '" value="' + esc(v) + '" maxlength="' + (f.type === 'url' ? 1000 : 5000) + '"' + (f.type === 'url' ? ' inputmode="url" placeholder="https://… or /page.html"' : '') + '>' + help + '</div>';
    }
  }
  var uidN = 0;
  function listItem(f, item, uid) {
    item = item || {};
    var first = f.item[0] ? item[f.item[0].key] : '';
    return '<div class="list-item"><div class="li-head"><strong data-li-title>' + esc(first || 'New item') + '</strong>' +
      '<button type="button" class="icon-btn" data-li="up" aria-label="Move up">' + icon('chevron-down', 'flip') + '</button>' +
      '<button type="button" class="icon-btn" data-li="down" aria-label="Move down">' + icon('chevron-down') + '</button>' +
      '<button type="button" class="icon-btn" data-li="toggle" aria-label="Collapse or expand">' + icon('more') + '</button>' +
      '<button type="button" class="icon-btn danger" data-li="remove" aria-label="Remove item">' + icon('trash') + '</button></div>' +
      '<div class="li-body">' + f.item.map(function (sf) { return cfField(sf, item[sf.key], uid + '-' + (++uidN)); }).join('') + '</div></div>';
  }
  function bindFields(scope, fields) {
    Ad.initRte(scope); Ad.initTags(scope);
    scope.addEventListener('click', function (e) {
      var pick = e.target.closest('[data-pick]'), clr = e.target.closest('[data-clear-img]'), add = e.target.closest('[data-add-item]'), li = e.target.closest('[data-li]');
      if (pick || clr) {
        var wrap = (pick || clr).closest('.img-field'), input = wrap.querySelector('[data-img-url]');
        var setImg = function (url) { input.value = url; wrap.querySelector('.preview').innerHTML = url ? '<img src="' + esc(url) + '" alt="">' : icon('image'); input.dispatchEvent(new Event('input', { bubbles: true })); };
        if (clr) setImg(''); else Ad.mediaPicker(function (it) { setImg(it.url); });
        return;
      }
      if (add) {
        var ed = add.closest('.list-ed'), f = findList(fields, ed);
        if (!f) return;
        add.insertAdjacentHTML('beforebegin', listItem(f, {}, 'n' + (++uidN)));
        var item = add.previousElementSibling;
        Ad.initRte(item); Ad.initTags(item);
        var inp = item.querySelector('input, textarea'); if (inp) inp.focus();
        scope.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      if (li) {
        var it = li.closest('.list-item'), act = li.getAttribute('data-li');
        if (act === 'toggle') it.classList.toggle('collapsed');
        if (act === 'up' && it.previousElementSibling && it.previousElementSibling.classList.contains('list-item')) it.parentNode.insertBefore(it, it.previousElementSibling);
        if (act === 'down' && it.nextElementSibling && it.nextElementSibling.classList.contains('list-item')) it.parentNode.insertBefore(it.nextElementSibling, it);
        if (act === 'remove') {
          if (!window.confirm('Remove this item?')) return;
          it.remove();
        }
        scope.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    scope.addEventListener('input', function (e) {
      var img = e.target.closest('[data-img-url]');
      if (img) { var p = img.closest('.img-field').querySelector('.preview'); var u = C.safeUrl(img.value.trim(), ''); p.innerHTML = u && u !== '#' ? '<img src="' + esc(u) + '" alt="">' : icon('image'); }
      var item = e.target.closest('.list-item');
      if (item) { var first = item.querySelector('.li-body > .field input, .li-body > .field textarea'); var t = item.querySelector('[data-li-title]'); if (first && t && e.target === first) t.textContent = first.value || 'New item'; }
    });
    // Long lists start collapsed so the page stays readable.
    $$('.list-ed', scope).forEach(function (ed) { var items = $$(':scope > .list-item', ed); if (items.length > 4) items.forEach(function (i) { i.classList.add('collapsed'); }); });
  }
  function findList(fields, ed) {
    var key = ed.getAttribute('data-list-key');
    // top-level lists only (the schema has no nested lists)
    return fields.filter(function (f) { return f.key === key && f.type === 'list'; })[0];
  }
  function readFields(grid, fields) {
    var out = {};
    fields.forEach(function (f) {
      var wrap = grid.querySelector(':scope > [data-field="' + f.key + '"]'); if (!wrap) return;
      switch (f.type) {
        case 'toggle': out[f.key] = wrap.querySelector('input').checked; break;
        case 'richtext': out[f.key] = Ad.rteValue(wrap.querySelector('[data-rte]')); break;
        case 'tags': out[f.key] = Ad.tagsValue(wrap.querySelector('[data-tags]')); break;
        case 'number': var n = wrap.querySelector('input').value; out[f.key] = n === '' ? null : parseInt(n, 10); break;
        case 'image': out[f.key] = wrap.querySelector('[data-img-url]').value.trim(); break;
        case 'select': out[f.key] = wrap.querySelector('select').value; break;
        case 'list':
          out[f.key] = $$(':scope > .list-ed > .list-item', wrap).map(function (it) { return readFields(it.querySelector('.li-body'), f.item); });
          break;
        default: out[f.key] = (wrap.querySelector('input, textarea') || {}).value.trim();
      }
    });
    return out;
  }

  /* =============================================================== content index */
  Ad.route('content', 'content', function (ctx) {
    return A('content/').then(function (list) {
      if (!ctx.alive()) return;
      var groups = {};
      list.forEach(function (s) { (groups[s.group] = groups[s.group] || []).push(s); });
      ctx.el.innerHTML = Ad.head('Website content', 'Every text block on the public website — the journal identity, home page, About page, policies, guidelines, footer and more. Changes go live within a minute and every version is kept so you can restore it.') +
        Object.keys(groups).map(function (g) {
          return '<div class="sec-group"><h2>' + esc(g) + '</h2><div class="sec-cards">' + groups[g].map(function (s) {
            return '<a class="sec-card" href="#/content/' + esc(s.key) + '"><strong>' + esc(s.label) + '</strong><p>' + esc(s.help || '') + '</p><span class="meta">' + (s.version ? 'Version ' + s.version + ' · edited ' + esc(C.timeAgo(s.updated_at)) : 'Original text — not edited yet') + '</span></a>';
          }).join('') + '</div></div>';
        }).join('') +
        '<div class="sec-group"><h2>More</h2><div class="sec-cards">' +
        '<a class="sec-card" href="#/pages"><strong>Custom pages</strong><p>Extra pages such as Privacy Policy or Contact for Reviewers, shown in the menu or footer.</p></a>' +
        '<a class="sec-card" href="#/news"><strong>Announcements</strong><p>News, calls for papers and notices on the Announcements page and home page.</p></a>' +
        '<a class="sec-card" href="#/board"><strong>Editorial board</strong><p>Editors and reviewers with photos and affiliations.</p></a>' +
        '<a class="sec-card" href="#/emails"><strong>Email wording</strong><p>The emails authors receive at each step.</p></a></div></div>';
    });
  });

  /* =============================================================== content editor */
  Ad.route('content/:key', 'content', function (ctx) {
    var key = ctx.params.key, sec = null, dirty = false;
    Ad.setGuard(function () { return dirty; });
    function load() { return A('content/' + encodeURIComponent(key) + '/').then(function (d) { if (!ctx.alive()) return; sec = d; draw(); }); }
    function draw() {
      dirty = false;
      ctx.el.innerHTML = '<div data-ce>' + Ad.head(sec.label, esc(sec.help || ''),
        '<button class="btn btn-ghost" type="button" data-history>' + icon('history') + 'History</button>' +
        (WHERE[key] ? '<a class="btn btn-ghost" href="' + WHERE[key] + '" target="_blank" rel="noopener">' + icon('external') + 'View on website</a>' : ''),
        '<a href="#/content">Website content</a> / ' + esc(sec.label)) +
        '<form data-f novalidate><div data-form-alert hidden></div><div class="form-section"><div class="fs-body"><div class="form-grid" data-grid>' +
        sec.fields.map(function (f) { return cfField(f, sec.data[f.key], 'r'); }).join('') + '</div></div></div>' +
        '<div class="sticky-save"><span class="state" data-state>' + (sec.version ? 'Version ' + sec.version + ' · saved ' + esc(C.timeAgo(sec.updated_at)) + (sec.note ? ' · “' + esc(sec.note) + '”' : '') : 'Showing the original text') + '</span>' +
        '<div class="row"><input type="text" name="note" maxlength="200" placeholder="What changed? (optional, for the history)" style="height:40px;border:1px solid var(--border-dark);border-radius:8px;padding:0 12px;min-width:260px">' +
        '<button class="btn btn-primary" type="submit">' + icon('check') + 'Publish changes</button></div></div></form></div>';
      var root = $('[data-ce]', ctx.el), form = $('[data-f]', root), grid = $('[data-grid]', root), state = $('[data-state]', root);
      bindFields(grid, sec.fields);
      var mark = function () { if (!dirty) { dirty = true; state.textContent = 'Unsaved changes'; state.classList.add('dirty'); } };
      form.addEventListener('input', mark); form.addEventListener('change', mark);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var data = readFields(grid, sec.fields);
        C.busy(form.querySelector('[type="submit"]'), function () {
          return A('content/' + encodeURIComponent(key) + '/', { method: 'PUT', body: { data: data, note: form.elements.note.value.trim() } }).then(function (d) {
            sec = d; dirty = false;
            try { localStorage.removeItem('clinova.site.v1'); } catch (x) { /* ignore */ }
            C.toast('Published. The website shows the new text within a minute.');
            draw();
          }).catch(function (err) { C.showErrors(form, err); });
        });
      });
      $('[data-history]', root).addEventListener('click', showHistory);
    }
    function showHistory() {
      var sh = Ad.sheet({ title: 'History — ' + sec.label, width: 640, html: C.skeletonList(3), foot: '<div class="right"><button type="button" class="btn btn-ghost" data-sheet-close>Close</button></div>' });
      A('content/' + encodeURIComponent(key) + '/revisions/').then(function (revs) {
        var current = '<li><span class="dot"></span><div style="flex:1;min-width:0"><strong>Version ' + (sec.version || 1) + '</strong> <span class="badge st-on">Live now</span> <span class="muted small">' + esc(C.fmtDateTime(sec.updated_at)) + '</span>' + (sec.note ? '<div class="small">' + esc(sec.note) + '</div>' : '') + '</div></li>';
        sh.body.innerHTML = '<p class="muted small" style="margin-top:0">Restoring an older version saves the current one first, so nothing is lost.</p>' +
          (revs.length ? '<div class="panel"><ul class="feed" style="padding:4px 18px">' + current + revs.map(function (r) {
            return '<li><span class="dot"></span><div style="flex:1;min-width:0"><strong>Version ' + r.version + '</strong> <span class="muted small">' + esc(C.fmtDateTime(r.created_at)) + '</span>' + (r.note ? '<div class="small">' + esc(r.note) + '</div>' : '') + '</div>' +
              '<button type="button" class="btn btn-outline btn-sm" data-restore="' + r.id + '" data-v="' + r.version + '">Restore</button></li>';
          }).join('') + '</ul></div>' : Ad.empty('No earlier versions', 'Each time you publish changes, the previous text is kept here.', 'history'));
        sh.body.addEventListener('click', function (e) {
          var b = e.target.closest('[data-restore]'); if (!b) return;
          C.confirm({ title: 'Restore version ' + b.getAttribute('data-v') + '?', message: 'The website will show this older text again. The current text is kept in the history.', confirm: 'Restore' }).then(function (yes) {
            if (!yes) return;
            A('content/' + encodeURIComponent(key) + '/revisions/' + b.getAttribute('data-restore') + '/restore/', { method: 'POST' }).then(function (d) {
              sh.close(true); sec = d; C.toast('Version restored.'); draw();
            }).catch(function (err) { C.toast(err.message, 'error'); });
          });
        });
      }).catch(function (e) { sh.body.innerHTML = e.status === 404 ? Ad.empty('No history yet', 'This section has not been edited.', 'history') : C.errorState(e); });
    }
    return load();
  });

  /* =============================================================== pages */
  Ad.route('pages', 'pages', function (ctx) {
    return Ad.crud({
      ctx: ctx, title: 'Pages', itemName: 'page', newLabel: 'New page', path: 'pages/', width: 960,
      sub: 'Extra pages at clinova.org.in/page.html?slug=… — for example a privacy policy, reviewer guidelines or a conference page. Choose whether each appears in the main menu or the footer.',
      empty: 'No custom pages yet', emptyIcon: 'book', defaults: { is_published: true, show_in_footer: true },
      viewUrl: function (r) { return '/page.html?slug=' + encodeURIComponent(r.slug); }, muted: function (r) { return !r.is_published; },
      columns: [
        { label: 'Page', html: function (r) { return '<strong>' + esc(r.title) + '</strong><div class="small muted mono">/page.html?slug=' + esc(r.slug) + '</div>'; } },
        { label: 'Shown in', html: function (r) { return [r.show_in_nav ? 'Main menu' : '', r.show_in_footer ? 'Footer' : ''].filter(Boolean).join(' · ') || '<span class="muted">Link only</span>'; } },
        { label: 'Updated', cls: 'nowrap', html: function (r) { return Ad.ago(r.updated_at); } },
        { label: 'Status', html: function (r) { return Ad.onOff(r.is_published, 'Published', 'Draft'); } }
      ],
      fields: function () {
        return [
          { name: 'title', label: 'Title', required: true, maxlength: 300 },
          { name: 'slug', label: 'Address', maxlength: 80, hint: 'Leave blank to create it from the title.' },
          { name: 'excerpt', label: 'Short introduction', full: true, maxlength: 300 },
          { name: 'body_html', label: 'Page text', type: 'html', tall: true },
          { name: 'meta_description', label: 'Search engine description', full: true, maxlength: 300 },
          { name: 'order', label: 'Order in menus', type: 'number' },
          { name: 'show_in_nav', label: 'Show in the main menu', type: 'bool' },
          { name: 'show_in_footer', label: 'Show in the footer', type: 'bool' },
          { name: 'is_published', label: 'Published', type: 'bool' }
        ];
      }
    });
  });

  /* =============================================================== announcements */
  var KINDS = [['news', 'News'], ['call', 'Call for papers'], ['notice', 'Notice'], ['event', 'Event']];
  Ad.route('news', 'news', function (ctx) {
    return Ad.crud({
      ctx: ctx, title: 'Announcements', itemName: 'announcement', newLabel: 'New announcement', path: 'news/', width: 900,
      sub: 'News, calls for papers, notices and events. Pinned items stay at the top of the Announcements page and appear on the home page.',
      empty: 'No announcements yet', emptyIcon: 'megaphone', defaults: { kind: 'news', is_published: true, published_on: new Date().toISOString().slice(0, 10) },
      viewUrl: function (r) { return '/news.html?slug=' + encodeURIComponent(r.slug); }, muted: function (r) { return !r.is_published; },
      columns: [
        { label: 'Announcement', html: function (r) { return '<strong>' + esc(r.title) + '</strong>' + (r.is_pinned ? ' <span class="badge badge-gold">' + icon('pin') + 'Pinned</span>' : '') + '<div class="small muted" style="max-width:560px">' + esc(r.summary || '') + '</div>'; } },
        { label: 'Kind', html: function (r) { return esc(r.kind_label); } },
        { label: 'Date', cls: 'nowrap', html: function (r) { return Ad.dt(r.published_on); } },
        { label: 'Status', html: function (r) { return Ad.onOff(r.is_published, 'Published', 'Draft'); } }
      ],
      fields: function () {
        return [
          { name: 'title', label: 'Title', required: true, full: true, maxlength: 300 },
          { name: 'kind', label: 'Kind', type: 'select', options: KINDS },
          { name: 'published_on', label: 'Date', type: 'date' },
          { name: 'summary', label: 'Summary', full: true, maxlength: 300, hint: 'One sentence shown in lists and on the home page.' },
          { name: 'body_html', label: 'Full text', type: 'html' },
          { name: 'link_url', label: 'Button link', type: 'url', maxlength: 1000, placeholder: 'https://… or /dashboard.html#submit' },
          { name: 'link_label', label: 'Button text', maxlength: 120, placeholder: 'e.g. Submit your paper' },
          { name: 'slug', label: 'Address', maxlength: 110, hint: 'Leave blank to create it from the title.' },
          { name: 'is_pinned', label: 'Pin to the top', type: 'bool' },
          { name: 'is_published', label: 'Published', type: 'bool' }
        ];
      }
    });
  });

  /* =============================================================== media library */
  Ad.route('media', 'media', function (ctx) {
    var st = { kind: ctx.query.get('kind') || '', page: +(ctx.query.get('page') || 1) }, items = [];
    ctx.el.innerHTML = Ad.head('Media library', 'Images and documents used on the website — logos, issue covers, figures in articles and pages. Uploaded files are checked and served from the journal server.',
      '<label class="btn btn-primary">' + icon('upload') + 'Upload files<input type="file" class="sr-only" multiple accept="image/*,.pdf,.doc,.docx" data-up></label>') +
      '<div class="toolbar">' + Ad.selectHtml('kind', [['', 'All files'], ['image', 'Images'], ['pdf', 'PDF documents'], ['doc', 'Word documents']], st.kind, ' aria-label="File type"') + '<span class="small muted" data-progress></span></div>' +
      '<div data-list></div>';
    var list = $('[data-list]', ctx.el);
    function load() {
      list.innerHTML = '<div class="media-grid">' + [1, 2, 3, 4, 5, 6, 7, 8].map(function () { return '<div class="skeleton" style="aspect-ratio:4/3"></div>'; }).join('') + '</div>';
      return A('media/' + Ad.qs(st)).then(function (d) {
        if (!ctx.alive()) return;
        items = d.results;
        list.innerHTML = items.length ? '<div class="media-grid">' + items.map(function (it) {
          return '<button type="button" class="media-card" data-id="' + it.id + '"><span class="mc-img">' + (it.kind === 'image' ? '<img src="' + esc(it.url) + '" alt="" loading="lazy">' : icon('file-text')) + '</span>' +
            '<span class="mc-meta"><strong>' + esc(it.title || it.name) + '</strong>' + (it.width ? it.width + '×' + it.height + ' · ' : esc(it.kind.toUpperCase()) + ' · ') + esc(C.fmtBytes(it.size)) + '</span></button>';
        }).join('') + '</div><div class="panel" style="margin-top:16px">' + Ad.pager(d) + '</div>' : '<div class="panel">' + Ad.empty('No files yet', 'Upload logos, cover images and figures with “Upload files”.', 'image') + '</div>';
      }).catch(function (e) { if (ctx.alive()) list.innerHTML = '<div class="panel"><div class="panel-body">' + C.errorState(e) + '</div></div>'; });
    }
    function open(it) {
      var sh = Ad.sheet({
        title: it.title || it.name, width: 640,
        html: '<div style="background:var(--bg-alt);border:1px solid var(--border);border-radius:var(--radius);padding:12px;text-align:center;margin-bottom:18px">' +
          (it.kind === 'image' ? '<img src="' + esc(it.url) + '" alt="" style="max-height:340px;margin:auto">' : icon('file-text', 'xl')) + '</div>' +
          '<div class="field"><label for="md-url">Address (use it in links and pages)</label><div class="row" style="flex-wrap:nowrap"><input id="md-url" value="' + esc(it.url) + '" readonly style="flex:1"><button type="button" class="btn btn-outline btn-sm" data-copy>' + icon('copy') + 'Copy</button></div></div>' +
          '<form data-f class="form-grid" style="margin-top:16px"><div class="field full"><label for="md-t">Title</label><input id="md-t" name="title" maxlength="200" value="' + esc(it.title) + '"></div>' +
          (it.kind === 'image' ? '<div class="field full"><label for="md-a">Alternative text</label><input id="md-a" name="alt" maxlength="250" value="' + esc(it.alt) + '"><span class="hint">Describes the image for screen readers and search engines.</span></div>' : '') + '</form>' +
          '<p class="small muted" style="margin-top:14px">' + esc(it.name) + ' · ' + esc(C.fmtBytes(it.size)) + (it.width ? ' · ' + it.width + '×' + it.height + ' px' : '') + ' · uploaded ' + esc(C.fmtDate(it.created_at, 'long')) + '</p>',
        foot: '<button type="button" class="btn btn-ghost" data-del style="color:var(--danger)">' + icon('trash') + 'Delete</button><div class="right"><a class="btn btn-ghost" href="' + esc(it.url) + '" target="_blank" rel="noopener">' + icon('external') + 'Open</a><button type="button" class="btn btn-primary" data-save>' + icon('check') + 'Save</button></div>'
      });
      sh.body.querySelector('[data-copy]').addEventListener('click', function () { Ad.copy(it.url, 'Address copied'); });
      sh.foot.querySelector('[data-save]').addEventListener('click', function (e) {
        var f = sh.body.querySelector('[data-f]');
        C.busy(e.currentTarget, function () { return A('media/' + it.id + '/', { method: 'PATCH', body: { title: f.elements.title.value, alt: f.elements.alt ? f.elements.alt.value : '' } }).then(function () { sh.close(true); C.toast('Saved.'); load(); }).catch(function (err) { C.toast(err.message, 'error'); }); });
      });
      sh.foot.querySelector('[data-del]').addEventListener('click', function () {
        C.confirm({ title: 'Delete this file?', message: 'Pages, articles or settings that use this address will show a broken image or link. This cannot be undone.', confirm: 'Delete', danger: true }).then(function (yes) {
          if (yes) A('media/' + it.id + '/', { method: 'DELETE' }).then(function () { sh.close(true); C.toast('File deleted.'); load(); }).catch(function (err) { C.toast(err.message, 'error'); });
        });
      });
    }
    list.addEventListener('click', function (e) {
      var card = e.target.closest('.media-card'); if (!card) return;
      var it = items.filter(function (x) { return String(x.id) === card.getAttribute('data-id'); })[0]; if (it) open(it);
    });
    Ad.onPage(list, function (p) { st.page = p; Ad.setQuery({ kind: st.kind, page: p > 1 ? p : '' }); load(); });
    $('.toolbar select', ctx.el).addEventListener('change', function (e) { st.kind = e.target.value; st.page = 1; Ad.setQuery({ kind: st.kind }); load(); });
    $('[data-up]', ctx.el).addEventListener('change', function (e) {
      var files = Array.prototype.slice.call(e.target.files); e.target.value = '';
      var prog = $('[data-progress]', ctx.el), done = 0, failed = 0;
      if (!files.length) return;
      prog.textContent = 'Uploading ' + files.length + '…';
      files.reduce(function (p, f) {
        return p.then(function () {
          var fd = new FormData(); fd.append('file', f); fd.append('title', f.name.replace(/\.[^.]+$/, ''));
          return Ad.send('media/', fd).then(function () { done++; }, function (err) { failed++; C.toast(f.name + ': ' + err.message, 'error'); }).then(function () { prog.textContent = 'Uploaded ' + done + ' of ' + files.length; });
        });
      }, Promise.resolve()).then(function () { prog.textContent = ''; if (done) C.toast(C.plural(done, 'file') + ' uploaded.'); st.page = 1; load(); });
    });
    return load();
  });
})();
