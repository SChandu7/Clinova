/* ==========================================================================
   Clinova admin: sign-in, layout, hash router and the shared widgets every
   admin screen uses. Screens register themselves with Admin.route() from
   workflow.js, journal.js, website.js and system.js.
   ========================================================================== */
(function () {
  'use strict';
  // Never run inside a frame (clickjacking): GitHub Pages cannot send X-Frame-Options.
  if (window.top !== window.self) {
    try { window.top.location.replace(window.self.location.href); } catch (e) { document.documentElement.innerHTML = ''; }
    return;
  }
  var C = window.Clinova, esc = C.esc, icon = C.icon, $ = C.$, $$ = C.$$;
  var KIND = 'admin';
  var me = null, counts = {}, root = null, framed = false;
  var routes = [];

  /* ------------------------------------------------------------ API */
  function A(path, opts) { opts = Object.assign({}, opts || {}); opts.auth = KIND; return C.api('admin/' + path, opts); }
  /** JSON, or multipart when `data` is a FormData (file uploads). */
  function send(path, data, method) {
    if (data instanceof FormData) return C.upload('admin/' + path, data, { auth: KIND, method: method || 'POST' });
    return A(path, { method: method || 'POST', body: data || {} });
  }
  function download(path, name) {
    return C.download('admin/' + path, KIND, name).catch(function (e) { C.toast(e.message, 'error'); });
  }

  /* ------------------------------------------------------------ constants */
  var STATUS = [
    ['submitted', 'Submitted'], ['screening', 'Editorial screening'], ['under_review', 'Under peer review'],
    ['revision_requested', 'Revision requested'], ['revised', 'Revised manuscript received'],
    ['accepted', 'Accepted for publication'], ['rejected', 'Not accepted'], ['published', 'Published'],
    ['withdrawn', 'Withdrawn by author'], ['draft', 'Incomplete (draft)']
  ];
  var STATUS_LABEL = {}; STATUS.forEach(function (s) { STATUS_LABEL[s[0]] = s[1]; });

  /* ------------------------------------------------------------ router */
  function route(pattern, nav, view) {
    var keys = [];
    var re = new RegExp('^' + pattern.replace(/:(\w+)/g, function (_, k) { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ re: re, keys: keys, nav: nav, view: view });
  }
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, '');
    var qi = h.indexOf('?');
    return { path: (qi < 0 ? h : h.slice(0, qi)).replace(/\/+$/, ''), query: new URLSearchParams(qi < 0 ? '' : h.slice(qi + 1)) };
  }
  function qs(query) {
    if (!query) return '';
    var p = new URLSearchParams();
    Object.keys(query).forEach(function (k) { var v = query[k]; if (v !== '' && v != null && v !== false) p.set(k, v); });
    var s = p.toString();
    return s ? '?' + s : '';
  }
  function go(path, query) { location.hash = '#/' + path + qs(query); }
  /** Keep list filters in the address (shareable, survives refresh) without re-rendering. */
  function setQuery(query) {
    var url = '#/' + parseHash().path + qs(query);
    history.replaceState(null, '', url);
    currentHash = location.hash;
  }

  var leaveGuard = null, currentHash = '', renderSeq = 0;
  function setGuard(fn) { leaveGuard = fn; }
  window.addEventListener('beforeunload', function (e) { if (leaveGuard && leaveGuard()) { e.preventDefault(); e.returnValue = ''; } });

  function render() {
    if (!C.auth.get(KIND)) { showLogin(); return; }
    if (leaveGuard && location.hash !== currentHash && leaveGuard()) {
      if (!window.confirm('You have unsaved changes. Leave this page without saving them?')) { history.replaceState(null, '', currentHash || '#/'); return; }
    }
    leaveGuard = null;
    currentHash = location.hash;
    buildFrame();
    var h = parseHash(), match = null, params = {};
    for (var i = 0; i < routes.length; i++) {
      var m = routes[i].re.exec(h.path);
      if (m) { match = routes[i]; routes[i].keys.forEach(function (k, j) { params[k] = decodeURIComponent(m[j + 1]); }); break; }
    }
    setActive(match ? match.nav : '');
    document.body.classList.remove('side-open');
    // A fresh element per screen, so listeners added by the previous screen are dropped with it.
    var old = $('#view'), view = old.cloneNode(false);
    old.parentNode.replaceChild(view, old);
    var seq = ++renderSeq;
    view.innerHTML = loadingHtml();
    window.scrollTo(0, 0);
    if (!match) { view.innerHTML = head('Page not found', 'That admin page does not exist.') + '<a class="btn btn-primary" href="#/">Go to the dashboard</a>'; return; }
    var ctx = { params: params, query: h.query, el: view, alive: function () { return seq === renderSeq; }, reload: render };
    try {
      var p = match.view(ctx);
      if (p && typeof p.catch === 'function') p.catch(function (e) { if (ctx.alive()) failView(view, e); });
    } catch (e) { console.error(e); failView(view, e); }
  }
  function failView(view, e) {
    if (e && e.status === 401) return;
    view.innerHTML = '<div class="panel"><div class="panel-body">' + C.errorState(e, true) + '</div></div>';
    var b = view.querySelector('[data-retry]'); if (b) b.addEventListener('click', render);
  }
  function loadingHtml() {
    return '<div class="ph"><div><div class="skeleton sk-title" style="width:280px"></div><div class="skeleton sk-line" style="width:420px"></div></div></div>' +
      '<div class="panel"><div class="panel-body">' + [1, 2, 3, 4, 5].map(function () { return '<div class="skeleton sk-line" style="margin:14px 0"></div>'; }).join('') + '</div></div>';
  }

  /* ------------------------------------------------------------ frame */
  var NAV = [
    ['Overview', [['dashboard', '#/', 'grid', 'Dashboard']]],
    ['Editorial', [['submissions', '#/submissions', 'inbox', 'Submissions', 'action'], ['authors', '#/authors', 'users', 'Authors'], ['messages', '#/messages', 'message', 'Messages', 'messages']]],
    ['Publishing', [['articles', '#/articles', 'file-text', 'Articles'], ['issues', '#/issues', 'layers', 'Issues'], ['board', '#/board', 'award', 'Editorial board'], ['taxonomy', '#/taxonomy', 'list', 'Types & categories']]],
    ['Website', [['content', '#/content', 'edit', 'Website content'], ['pages', '#/pages', 'book', 'Pages'], ['news', '#/news', 'megaphone', 'Announcements'], ['media', '#/media', 'image', 'Media library']]],
    ['System', [['emails', '#/emails', 'mail', 'Emails'], ['activity', '#/activity', 'history', 'Activity log'], ['analytics', '/track/', 'chart', 'Visitor analytics'], ['settings', '#/settings', 'sliders', 'Settings & security']]]
  ];
  function buildFrame() {
    if (framed && $('#view')) return;
    framed = true;
    var name = (me && me.name) || 'Administrator';
    // A button, not href="#view": the hash is the router's address.
    root.innerHTML = '<button type="button" class="skip-link" data-skip>Skip to content</button><div class="adm">' +
      '<aside class="adm-side" id="adm-side" aria-label="Admin menu">' +
      '<a class="adm-brand" href="#/"><img src="/assets/img/logo.png" alt="" width="40" height="40"><div><strong>Clinova</strong><span>Editorial Office</span></div></a>' +
      '<nav class="adm-nav">' + NAV.map(function (g) {
        return '<h6>' + esc(g[0]) + '</h6>' + g[1].map(function (n) {
          var ext = n[1].charAt(0) === '/';
          return '<a href="' + n[1] + '" data-nav="' + n[0] + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + icon(n[2]) + '<span>' + esc(n[3]) + '</span>' +
            (n[4] ? '<span class="count" data-count="' + n[4] + '" hidden></span>' : '') + (ext ? icon('external', 'xs') : '') + '</a>';
        }).join('');
      }).join('') + '</nav>' +
      '<div class="adm-side-foot">' + icon('shield', 'xs') + ' Every change is recorded in the activity log.</div></aside>' +
      '<div class="adm-body"><header class="adm-top">' +
      '<button class="icon-btn menu-btn" type="button" aria-label="Open menu" aria-controls="adm-side">' + icon('menu') + '</button>' +
      '<form class="adm-search" role="search">' + icon('search') + '<input type="search" name="q" maxlength="200" placeholder="Find a manuscript — ID, title, author or email" aria-label="Find a manuscript"></form>' +
      '<div class="adm-top-right"><a class="btn btn-ghost btn-sm view-site" href="/" target="_blank" rel="noopener">' + icon('external') + '<span>View website</span></a>' +
      '<div style="position:relative"><button class="adm-user" type="button" aria-expanded="false" aria-haspopup="true"><span class="avatar">' + esc(C.initials(name)) + '</span>' +
      '<span class="nm"><strong data-me-name>' + esc(name) + '</strong><span>Administrator</span></span>' + icon('chevron-down', 'xs') + '</button>' +
      '<div class="adm-menu"><a href="#/settings">' + icon('user') + 'Profile & password</a><a href="#/settings">' + icon('lock') + 'Active sessions</a>' +
      '<a href="/track/" target="_blank" rel="noopener">' + icon('chart') + 'Visitor analytics</a><button type="button" data-logout>' + icon('logout') + 'Sign out</button></div></div>' +
      '</div></header><main class="adm-content" id="view" tabindex="-1"></main></div></div>';

    $('[data-skip]', root).addEventListener('click', function () { var v = $('#view'); if (v) v.focus(); });
    $('.menu-btn', root).addEventListener('click', function () { document.body.classList.toggle('side-open'); });
    document.addEventListener('click', function (e) {
      if (document.body.classList.contains('side-open') && !e.target.closest('.adm-side') && !e.target.closest('.menu-btn')) document.body.classList.remove('side-open');
    });
    var userBtn = $('.adm-user', root);
    userBtn.addEventListener('click', function (e) { e.stopPropagation(); userBtn.setAttribute('aria-expanded', userBtn.getAttribute('aria-expanded') === 'true' ? 'false' : 'true'); });
    document.addEventListener('click', function () { userBtn.setAttribute('aria-expanded', 'false'); });
    $('[data-logout]', root).addEventListener('click', logout);
    $('.adm-search', root).addEventListener('submit', function (e) {
      e.preventDefault();
      var q = e.target.elements.q.value.trim();
      go('submissions', { q: q });
    });
    refreshCounts();
  }
  function setActive(nav) {
    $$('.adm-nav a', root).forEach(function (a) {
      var on = a.getAttribute('data-nav') === nav;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  var countTimer = null;
  function refreshCounts() {
    clearTimeout(countTimer);
    A('dashboard/').then(function (d) {
      counts = { action: d.needs_action || 0, messages: (d.counts && d.counts.messages_new) || 0 };
      $$('[data-count]', root).forEach(function (el) {
        var n = counts[el.getAttribute('data-count')] || 0;
        el.textContent = n > 99 ? '99+' : n; el.hidden = !n;
      });
      document.title = (counts.action ? '(' + counts.action + ') ' : '') + 'Editorial Office | Clinova';
    }).catch(function () { /* counts are optional */ });
    countTimer = setTimeout(refreshCounts, 180000);
  }

  /* ------------------------------------------------------------ sign-in */
  function showLogin(note) {
    framed = false; me = null; leaveGuard = null;
    clearTimeout(countTimer);
    root.innerHTML = '<div class="adm-login"><div class="adm-login-card">' +
      '<div class="brand-row"><img src="/assets/img/logo.png" alt="" width="46" height="46"><div><strong>Clinova</strong><span>Editorial Office</span></div></div>' +
      '<h1>Administrator sign in</h1><p class="sub">Manuscripts, publishing and website content.</p>' +
      '<form id="adm-login" novalidate>' + (note ? '<div class="alert alert-info" style="margin-bottom:16px">' + icon('info') + '<div>' + esc(note) + '</div></div>' : '') +
      '<div data-form-alert hidden></div>' +
      '<div class="field"><label for="al-email">Email</label><input id="al-email" name="email" type="email" autocomplete="username" required maxlength="254"></div>' +
      '<div class="field"><label for="al-pw">Password</label><div class="pw-wrap"><input id="al-pw" name="password" type="password" autocomplete="current-password" required maxlength="128">' +
      '<button type="button" class="pw-toggle" aria-label="Show password">Show</button></div></div>' +
      '<label class="check" style="margin-top:14px"><input type="checkbox" name="remember"> <span>Keep me signed in on this device for 7 days</span></label>' +
      '<button class="btn btn-primary btn-block" type="submit" style="margin-top:22px">Sign in</button></form>' +
      '<p class="adm-login-note">' + icon('lock') + '<span>For your security, sessions end after 2 hours without activity and repeated wrong passwords lock sign-in for 15 minutes. Use “keep me signed in” only on your own device.</span></p>' +
      '<p class="small muted" style="margin:14px 0 0;text-align:center"><a href="/">← Back to the journal website</a></p></div></div>';
    var form = $('#adm-login');
    var pw = $('#al-pw'), tg = $('.pw-toggle', form);
    tg.addEventListener('click', function () { var show = pw.type === 'password'; pw.type = show ? 'text' : 'password'; tg.textContent = show ? 'Hide' : 'Show'; tg.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); });
    setTimeout(function () { $('#al-email').focus(); }, 30);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      C.clearErrors(form);
      var v = C.formValues(form);
      if (!v.email || !v.password) { C.showErrors(form, { message: 'Enter your email and password.' }); return; }
      var btn = form.querySelector('[type="submit"]');
      C.busy(btn, function () {
        return C.api('admin/auth/login/', { body: { email: v.email, password: v.password, remember: !!v.remember } }).then(function (d) {
          C.auth.set(KIND, d.token, !!v.remember);
          me = d.admin;
          if (!location.hash || location.hash === '#') location.hash = '#/';
          render();
        }).catch(function (err) { pw.value = ''; C.showErrors(form, err); });
      });
    });
  }
  function logout() {
    A('auth/logout/', { method: 'POST' }).catch(function () { /* token may already be gone */ }).then(function () {
      C.auth.clear(KIND);
      showLogin('You have signed out.');
    });
  }
  document.addEventListener('clinova:signedout', function (e) {
    if (e.detail && e.detail.kind === KIND && framed) showLogin('Your session has ended. Please sign in again.');
  });

  /* ------------------------------------------------------------ small pieces */
  function head(title, sub, actions, crumbs) {
    return '<div class="ph"><div>' + (crumbs ? '<div class="crumbs">' + crumbs + '</div>' : '') + '<h1>' + esc(title) + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' +
      (actions ? '<div class="ph-actions">' + actions + '</div>' : '') + '</div>';
  }
  function badge(status, label) { return '<span class="status st-' + esc(status) + '">' + esc(label || STATUS_LABEL[status] || status) + '</span>'; }
  function onOff(on, yes, no) { return '<span class="status ' + (on ? 'st-on' : 'st-off') + '">' + esc(on ? (yes || 'Visible') : (no || 'Hidden')) + '</span>'; }
  function dt(v) { return v ? '<span title="' + esc(C.fmtDateTime(v)) + '">' + esc(C.fmtDate(v)) + '</span>' : '<span class="muted">—</span>'; }
  function ago(v) { return v ? '<span title="' + esc(C.fmtDateTime(v)) + '">' + esc(C.timeAgo(v)) + '</span>' : '<span class="muted">—</span>'; }
  function empty(title, text, iconName) { return '<div class="big-empty">' + icon(iconName || 'inbox') + '<h3>' + esc(title) + '</h3>' + (text ? '<p>' + esc(text) + '</p>' : '') + '</div>'; }
  function copy(text, label) { C.copyText(text).then(function () { C.toast((label || 'Copied') + '.'); }, function () { C.toast('Could not copy.', 'error'); }); }

  /** "Showing 1–25 of 120" + page buttons. Bind with onPage(). */
  function pager(d) {
    if (!d || !d.count) return '';
    var page = d.page || 1, pages = d.pages || 1, size = d.page_size || d.count;
    var from = (page - 1) * size + 1, to = Math.min(d.count, page * size);
    var nums = [], lo = Math.max(1, page - 2), hi = Math.min(pages, lo + 4); lo = Math.max(1, hi - 4);
    for (var i = lo; i <= hi; i++) nums.push(i);
    return '<div class="list-foot"><span>Showing ' + C.fmtNum(from) + '–' + C.fmtNum(to) + ' of ' + C.fmtNum(d.count) + '</span>' +
      (pages > 1 ? '<nav class="pagination" aria-label="Pages"><button type="button" data-page="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + ' aria-label="Previous page">' + icon('chevron-left', 'xs') + '</button>' +
        nums.map(function (n) { return '<button type="button" data-page="' + n + '"' + (n === page ? ' aria-current="page"' : '') + '>' + n + '</button>'; }).join('') +
        '<button type="button" data-page="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + ' aria-label="Next page">' + icon('chevron-right', 'xs') + '</button></nav>' : '') + '</div>';
  }
  function onPage(el, fn) {
    el.addEventListener('click', function (e) { var b = e.target.closest('[data-page]'); if (b && !b.disabled && el.contains(b)) fn(+b.getAttribute('data-page')); });
  }
  /** Search box that fires after typing stops. */
  function searchBox(value, placeholder) {
    return '<div class="grow">' + icon('search') + '<input type="search" data-q value="' + esc(value || '') + '" placeholder="' + esc(placeholder || 'Search…') + '" maxlength="200" aria-label="Search"></div>';
  }
  function onSearch(el, fn) {
    var input = el.querySelector('[data-q]'); if (!input) return;
    var run = C.debounce(function () { fn(input.value.trim()); }, 350);
    input.addEventListener('input', run);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); fn(input.value.trim()); } });
  }
  function selectHtml(name, options, value, attrs) {
    return '<select name="' + esc(name) + '"' + (attrs || '') + '>' + options.map(function (o) {
      var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(v) + '"' + (String(v) === String(value == null ? '' : value) ? ' selected' : '') + '>' + esc(l) + '</option>';
    }).join('') + '</select>';
  }

  /* ------------------------------------------------------------ side sheet */
  function sheet(opts) {
    var prev = document.activeElement;
    var wrap = document.createElement('div');
    wrap.className = 'sheet-backdrop';
    wrap.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-title" style="--sheet-w:' + (opts.width || 760) + 'px">' +
      '<div class="sheet-head"><h3 id="sh-title">' + esc(opts.title || '') + '</h3><button type="button" class="icon-btn" data-sheet-close aria-label="Close">' + icon('close') + '</button></div>' +
      '<div class="sheet-body">' + (opts.html || '') + '</div>' + (opts.foot ? '<div class="sheet-foot">' + opts.foot + '</div>' : '') + '</div>';
    document.body.appendChild(wrap);
    document.body.style.overflow = 'hidden';
    var dialog = wrap.querySelector('.sheet');
    var api = { el: dialog, body: dialog.querySelector('.sheet-body'), foot: dialog.querySelector('.sheet-foot'), close: close, dirty: false };
    function close(force) {
      if (force !== true && api.dirty && !window.confirm('Discard your unsaved changes?')) return;
      wrap.remove(); document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      if (prev && prev.focus) prev.focus();
      if (opts.onClose) opts.onClose();
    }
    function onKey(e) {
      if (e.key === 'Escape' && !document.querySelector('.modal-backdrop')) close();
    }
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('mousedown', function (e) { if (e.target === wrap) close(); });
    $$('[data-sheet-close]', dialog).forEach(function (b) { b.addEventListener('click', function () { close(); }); });
    dialog.addEventListener('input', function () { api.dirty = true; });
    dialog.addEventListener('change', function () { api.dirty = true; });
    var first = dialog.querySelector('.sheet-body input:not([type="hidden"]):not([type="checkbox"]), .sheet-body select, .sheet-body textarea');
    setTimeout(function () { (first || dialog.querySelector('[data-sheet-close]')).focus(); }, 40);
    if (opts.onOpen) opts.onOpen(api);
    return api;
  }

  /** Ask the admin to type a word before something irreversible. */
  function confirmTyped(opts) {
    return C.confirm({
      title: opts.title, message: opts.message, confirm: opts.confirm || 'Delete permanently', danger: true,
      extraHtml: '<div class="field" style="margin-top:14px"><label for="ct-word">Type <span class="code-pill">' + esc(opts.word) + '</span> to confirm</label><input id="ct-word" autocomplete="off"></div>',
      collect: function (m) { return m.querySelector('#ct-word').value.trim() === opts.word ? true : 'mismatch'; }
    }).then(function (r) {
      if (r === 'mismatch') { C.toast('The confirmation text did not match. Nothing was changed.', 'error'); return false; }
      return r === true;
    });
  }

  /* ------------------------------------------------------------ HTML cleaning (paste) */
  var KEEP = { P: [], BR: [], STRONG: [], B: [], EM: [], I: [], U: [], H2: [], H3: [], H4: [], UL: [], OL: [], LI: [], A: ['href'], BLOCKQUOTE: [],
    TABLE: [], THEAD: [], TBODY: [], TR: [], TH: ['colspan', 'rowspan'], TD: ['colspan', 'rowspan'], SUP: [], SUB: [], IMG: ['src', 'alt'], FIGURE: [], FIGCAPTION: [], HR: [], CODE: [], PRE: [] };
  var DROP = /^(SCRIPT|STYLE|META|LINK|TITLE|HEAD|IFRAME|OBJECT|EMBED|NOSCRIPT|TEMPLATE|SVG|MATH|FORM|INPUT|BUTTON|SELECT|TEXTAREA|XML|O:P)$/;
  function cleanHtml(html) {
    var doc = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html');
    var out = document.createElement('div');
    function walk(src, dest) {
      Array.prototype.forEach.call(src.childNodes, function (n) {
        if (n.nodeType === 3) { dest.appendChild(document.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        var tag = n.tagName.toUpperCase();
        if (DROP.test(tag)) return;
        if (tag === 'H1') tag = 'H2';
        if (tag === 'H5' || tag === 'H6') tag = 'H4';
        if (!KEEP[tag]) { walk(n, dest); if (tag === 'DIV' && dest.lastChild && dest.lastChild.nodeName !== 'BR') dest.appendChild(document.createElement('br')); return; }
        var el = document.createElement(tag);
        KEEP[tag].forEach(function (a) {
          var v = n.getAttribute(a); if (v == null) return;
          if (a === 'href') { v = C.safeUrl(v, ''); if (!v) return; }
          if (a === 'src' && !/^(https:\/\/|\/)/i.test(v)) return;
          el.setAttribute(a, v);
        });
        if (tag === 'A' && /^https?:/i.test(el.getAttribute('href') || '')) el.setAttribute('rel', 'noopener');
        walk(n, el);
        if (tag === 'IMG' && !el.getAttribute('src')) return;
        dest.appendChild(el);
      });
    }
    walk(doc.body.firstChild || doc.body, out);
    return out.innerHTML.replace(/(<br>\s*){3,}/g, '<br><br>');
  }

  /** Editors produce bare text and <div> lines; store proper <p> paragraphs instead. */
  var BLOCK_TAG = /^(P|H2|H3|H4|UL|OL|BLOCKQUOTE|TABLE|FIGURE|HR|PRE|DIV)$/;
  function normalizeBlocks(html) {
    var box = document.createElement('div'), out = document.createElement('div'), para = null;
    box.innerHTML = html || '';
    Array.prototype.slice.call(box.childNodes).forEach(function (n) {
      if (n.nodeType === 1 && BLOCK_TAG.test(n.tagName)) {
        para = null;
        if (n.tagName !== 'DIV') { out.appendChild(n); return; }
        if (n.querySelector('p,h2,h3,h4,ul,ol,blockquote,table,figure,pre,div')) { out.insertAdjacentHTML('beforeend', normalizeBlocks(n.innerHTML)); return; }
        var np = document.createElement('p');
        while (n.firstChild) np.appendChild(n.firstChild);
        if (np.textContent.trim() || np.querySelector('img')) out.appendChild(np);
        return;
      }
      if (!para && ((n.nodeType === 3 && !n.nodeValue.trim()) || (n.nodeType === 1 && n.tagName === 'BR'))) return;
      if (n.nodeType !== 1 && n.nodeType !== 3) return;
      if (!para) { para = document.createElement('p'); out.appendChild(para); }
      para.appendChild(n);
    });
    return out.innerHTML;
  }

  /* ------------------------------------------------------------ rich text editor */
  var RTE_TOOLS = [
    ['bold', '<strong>B</strong>', 'Bold'], ['italic', '<em>I</em>', 'Italic'], ['underline', '<u>U</u>', 'Underline'], ['|'],
    ['h2', 'H2', 'Heading'], ['h3', 'H3', 'Sub-heading'], ['p', '¶', 'Paragraph'], ['|'],
    ['ul', icon('list'), 'Bulleted list'], ['ol', '1.', 'Numbered list'], ['quote', icon('quote'), 'Quote'], ['|'],
    ['link', icon('link'), 'Add link'], ['unlink', '<s>⛓</s>', 'Remove link'], ['image', icon('image'), 'Insert image'], ['|'],
    ['sup', 'x²', 'Superscript'], ['sub', 'x₂', 'Subscript'], ['clear', icon('close'), 'Clear formatting'], ['|'],
    ['source', '&lt;/&gt;', 'Edit HTML source']
  ];
  function rteHtml(html, opts) {
    opts = opts || {};
    return '<div class="rte' + (opts.tall ? ' tall' : '') + '" data-rte>' +
      '<div class="rte-bar" role="toolbar" aria-label="Formatting">' + RTE_TOOLS.map(function (t) {
        return t[0] === '|' ? '<span class="sep" aria-hidden="true"></span>' : '<button type="button" data-cmd="' + t[0] + '" title="' + esc(t[2]) + '" aria-label="' + esc(t[2]) + '">' + t[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="rte-area" contenteditable="true" role="textbox" aria-multiline="true"' + (opts.label ? ' aria-label="' + esc(opts.label) + '"' : '') + ' data-placeholder="' + esc(opts.placeholder || 'Start writing…') + '">' + (html || '') + '</div>' +
      '<textarea class="rte-src" spellcheck="false" aria-label="HTML source"></textarea></div>';
  }
  function initRte(scope) {
    $$('[data-rte]', scope).forEach(function (box) {
      if (box._rte) return;
      var area = box.querySelector('.rte-area'), src = box.querySelector('.rte-src');
      var saved = null;
      function keep() { var s = window.getSelection(); if (s.rangeCount && area.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange(); }
      function restore() { area.focus(); if (saved) { var s = window.getSelection(); s.removeAllRanges(); s.addRange(saved); } }
      function exec(cmd, val) { restore(); document.execCommand(cmd, false, val); area.dispatchEvent(new Event('input', { bubbles: true })); keep(); }
      area.addEventListener('keyup', keep); area.addEventListener('mouseup', keep); area.addEventListener('blur', keep);
      area.addEventListener('focus', function () { try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (x) { /* older browsers */ } });
      area.addEventListener('paste', function (e) {
        var cd = e.clipboardData; if (!cd) return;
        e.preventDefault();
        var html = cd.getData('text/html');
        if (html) document.execCommand('insertHTML', false, cleanHtml(html));
        else document.execCommand('insertText', false, cd.getData('text/plain'));
      });
      area.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) e.preventDefault(); });
      box.querySelector('.rte-bar').addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
      box.querySelector('.rte-bar').addEventListener('click', function (e) {
        var b = e.target.closest('[data-cmd]'); if (!b) return;
        var cmd = b.getAttribute('data-cmd');
        if (cmd === 'source') {
          var on = !box.classList.contains('is-source');
          if (on) { src.value = prettyHtml(area.innerHTML); } else { area.innerHTML = cleanHtml(src.value); }
          box.classList.toggle('is-source', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
          $$('.rte-bar button', box).forEach(function (x) { if (x !== b) x.disabled = on; });
          (on ? src : area).focus();
          return;
        }
        if (cmd === 'h2' || cmd === 'h3' || cmd === 'p') return exec('formatBlock', '<' + cmd + '>');
        if (cmd === 'quote') return exec('formatBlock', '<blockquote>');
        if (cmd === 'ul') return exec('insertUnorderedList');
        if (cmd === 'ol') return exec('insertOrderedList');
        if (cmd === 'sup') return exec('superscript');
        if (cmd === 'sub') return exec('subscript');
        if (cmd === 'unlink') return exec('unlink');
        if (cmd === 'clear') { exec('removeFormat'); return exec('formatBlock', '<p>'); }
        if (cmd === 'link') {
          keep();
          var m = C.modal({ title: 'Add a link', width: 460, html: '<form data-lf><div class="field"><label for="lk-url">Web address</label><input id="lk-url" placeholder="https://… or /page.html" required maxlength="1000"></div>' +
            '<div class="row" style="justify-content:flex-end;margin-top:18px"><button type="button" class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-primary">Add link</button></div></form>' });
          m.el.querySelector('[data-x]').addEventListener('click', m.close);
          m.el.querySelector('[data-lf]').addEventListener('submit', function (ev) {
            ev.preventDefault();
            var url = C.safeUrl(m.el.querySelector('#lk-url').value.trim(), '');
            if (!url || url === '#') { C.toast('Enter a full link starting with https://, mailto: or /', 'error'); return; }
            m.close(); exec('createLink', url);
          });
          return;
        }
        if (cmd === 'image') {
          keep();
          mediaPicker(function (item) { exec('insertHTML', '<img src="' + esc(item.url) + '" alt="' + esc(item.alt || item.title || '') + '">'); });
          return;
        }
        exec(cmd);
      });
      box._rte = {
        get: function () {
          var html = normalizeBlocks(box.classList.contains('is-source') ? cleanHtml(src.value) : area.innerHTML);
          html = html.replace(/^(\s|<br\s*\/?>|<p>\s*(<br\s*\/?>)?\s*<\/p>)+$/i, '').trim();
          return html;
        },
        set: function (html) { area.innerHTML = html || ''; src.value = ''; box.classList.remove('is-source'); }
      };
    });
  }
  function prettyHtml(h) { return String(h || '').replace(/>\s*</g, '>\n<').replace(/\n(<\/(strong|em|u|a|sup|sub|b|i)>)/g, '$1'); }
  function rteValue(box) { return box && box._rte ? box._rte.get() : ''; }

  /* ------------------------------------------------------------ tags editor (Enter to add) */
  function initTags(scope) {
    $$('[data-tags]', scope).forEach(function (box) {
      if (box._list) return;
      var list = [];
      try { list = JSON.parse(box.getAttribute('data-tags') || '[]') || []; } catch (e) { list = []; }
      box._list = list;
      box.innerHTML = '<input type="text" maxlength="300" autocomplete="off" placeholder="Type and press Enter…" aria-label="' + esc(box.getAttribute('aria-label') || 'Add item') + '">';
      var input = box.querySelector('input');
      function draw() {
        $$('.tag-chip', box).forEach(function (n) { n.remove(); });
        input.insertAdjacentHTML('beforebegin', list.map(function (k, i) { return '<span class="tag-chip">' + esc(k) + '<button type="button" data-rm="' + i + '" aria-label="Remove ' + esc(k) + '">' + icon('close') + '</button></span>'; }).join(''));
      }
      function add(v) { v = String(v).replace(/\s+/g, ' ').trim().slice(0, 300); if (v && list.indexOf(v) < 0) list.push(v); }
      function flush() { if (input.value.trim()) { add(input.value); input.value = ''; draw(); box.dispatchEvent(new Event('change', { bubbles: true })); } }
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); flush(); }
        else if (e.key === 'Backspace' && !input.value && list.length) { list.pop(); draw(); box.dispatchEvent(new Event('change', { bubbles: true })); }
      });
      input.addEventListener('paste', function (e) {
        var t = (e.clipboardData || window.clipboardData).getData('text');
        if (/\n/.test(t)) { e.preventDefault(); t.split(/\r?\n/).forEach(add); draw(); box.dispatchEvent(new Event('change', { bubbles: true })); }
      });
      input.addEventListener('blur', flush);
      box.addEventListener('click', function (e) {
        var rm = e.target.closest('[data-rm]');
        if (rm) { list.splice(+rm.getAttribute('data-rm'), 1); draw(); box.dispatchEvent(new Event('change', { bubbles: true })); return; }
        if (e.target === box) input.focus();
      });
      box._flush = flush;
      draw();
    });
  }
  function tagsValue(box) { if (!box) return []; if (box._flush) box._flush(); return (box._list || []).slice(); }

  /* ------------------------------------------------------------ media picker */
  function mediaPicker(onPick, opts) {
    opts = opts || {};
    var page = 1;
    var m = C.modal({
      title: 'Choose an image', width: 920,
      html: '<div class="toolbar"><span class="muted small" style="flex:1">Pick an image from the library or upload a new one (JPG, PNG, WebP, GIF, SVG — up to 10 MB).</span>' +
        '<label class="btn btn-primary btn-sm">' + icon('upload') + 'Upload image<input type="file" accept="image/*" class="sr-only" data-up></label></div>' +
        '<div data-grid></div>'
    });
    var grid = m.el.querySelector('[data-grid]');
    function load() {
      grid.innerHTML = '<div class="media-grid">' + [1, 2, 3, 4, 5, 6].map(function () { return '<div class="skeleton" style="aspect-ratio:4/3"></div>'; }).join('') + '</div>';
      A('media/?kind=image&page_size=48&page=' + page).then(function (d) {
        grid.innerHTML = d.results.length ? '<div class="media-grid">' + d.results.map(function (it) {
          return '<button type="button" class="media-card" data-id="' + it.id + '"><span class="mc-img"><img src="' + esc(it.url) + '" alt="" loading="lazy"></span><span class="mc-meta"><strong>' + esc(it.title || it.name) + '</strong>' +
            (it.width ? it.width + '×' + it.height + ' · ' : '') + esc(C.fmtBytes(it.size)) + '</span></button>';
        }).join('') + '</div>' + pager(d) : empty('No images yet', 'Upload the first one with the button above.', 'image');
        grid._items = d.results;
      }).catch(function (e) { grid.innerHTML = C.errorState(e); });
    }
    grid.addEventListener('click', function (e) {
      var card = e.target.closest('.media-card'); if (!card) return;
      var it = (grid._items || []).filter(function (x) { return String(x.id) === card.getAttribute('data-id'); })[0];
      if (it) { m.close(); onPick(it); }
    });
    onPage(grid, function (p) { page = p; load(); });
    m.el.querySelector('[data-up]').addEventListener('change', function (e) {
      var f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      var fd = new FormData(); fd.append('file', f); fd.append('title', f.name.replace(/\.[^.]+$/, ''));
      C.toast('Uploading ' + f.name + '…', 'info');
      send('media/', fd).then(function (it) { m.close(); onPick(it); }).catch(function (err) { C.toast(err.message, 'error'); });
    });
    load();
    return m;
  }

  /* ------------------------------------------------------------ model forms (tables) */
  /* field: {name,label,type,options,hint,full,required,placeholder,rows,min,max,maxlength,accept} */
  function fieldHtml(f, value, id) {
    id = id || 'f-' + f.name;
    var req = f.required ? ' <span class="req">*</span>' : '';
    var hint = f.hint ? '<span class="hint">' + f.hint + '</span>' : '';
    var cls = 'field' + (f.full ? ' full' : '');
    var v = value == null ? '' : value;
    var attrs = (f.maxlength ? ' maxlength="' + f.maxlength + '"' : '') + (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '') + (f.required ? ' required' : '');
    switch (f.type) {
      case 'bool':
        return '<div class="' + cls + '" data-field="' + f.name + '"><label class="toggle"><input type="checkbox" name="' + f.name + '"' + (v ? ' checked' : '') + '> ' + esc(f.label) + '</label>' + hint + '</div>';
      case 'textarea':
        return '<div class="' + cls + '"><label for="' + id + '">' + esc(f.label) + req + '</label><textarea id="' + id + '" name="' + f.name + '" rows="' + (f.rows || 4) + '"' + attrs + (f.mono ? ' class="mono-area"' : '') + '>' + esc(v) + '</textarea>' + hint + '</div>';
      case 'select':
        return '<div class="' + cls + '"><label for="' + id + '">' + esc(f.label) + req + '</label>' + selectHtml(f.name, f.options || [], v, ' id="' + id + '"') + hint + '</div>';
      case 'html':
        return '<div class="' + cls + ' full" data-field="' + f.name + '"><span class="label">' + esc(f.label) + req + '</span>' + rteHtml(v, { tall: f.tall, label: f.label }) + hint + '</div>';
      case 'image':
        return '<div class="' + cls + '" data-field="' + f.name + '"><span class="label">' + esc(f.label) + '</span><div class="img-field"><span class="preview">' + (f.url ? '<img src="' + esc(f.url) + '" alt="">' : icon('image')) + '</span>' +
          '<div class="controls"><input type="file" name="' + f.name + '" accept="image/jpeg,image/png,image/webp,image/gif">' +
          (f.url ? '<label class="check"><input type="checkbox" name="remove_' + f.name + '"> <span>Remove the current image</span></label>' : '') + '</div></div>' + hint + '</div>';
      case 'file':
        return '<div class="' + cls + '" data-field="' + f.name + '"><label for="' + id + '">' + esc(f.label) + '</label><input type="file" id="' + id + '" name="' + f.name + '"' + (f.accept ? ' accept="' + f.accept + '"' : '') + '>' + hint + '</div>';
      case 'number':
        return '<div class="' + cls + '"><label for="' + id + '">' + esc(f.label) + req + '</label><input id="' + id + '" type="number" name="' + f.name + '" value="' + esc(v) + '"' + (f.min != null ? ' min="' + f.min + '"' : '') + (f.max != null ? ' max="' + f.max + '"' : '') + attrs + '>' + hint + '</div>';
      default:
        return '<div class="' + cls + '"><label for="' + id + '">' + esc(f.label) + req + '</label><input id="' + id + '" type="' + (f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : f.type === 'url' ? 'text' : 'text') + '" name="' + f.name + '" value="' + esc(f.type === 'date' ? String(v).slice(0, 10) : v) + '"' + attrs + (f.type === 'url' ? ' inputmode="url"' : '') + '>' + hint + '</div>';
    }
  }
  function formHtml(fields, values) {
    values = values || {};
    return '<div class="form-grid">' + fields.map(function (f) { return f.section ? '<h4 class="full" style="margin:10px 0 -4px;font-size:.95rem">' + esc(f.section) + '</h4>' : fieldHtml(f, values[f.name]); }).join('') + '</div>';
  }
  /** Read a model form. Returns a FormData when a file was chosen, otherwise a plain object. */
  function readModelForm(form, fields) {
    var data = {}, files = {};
    fields.forEach(function (f) {
      if (f.section) return;
      var el = form.elements[f.name];
      if (f.type === 'bool') { data[f.name] = !!(el && el.checked); return; }
      if (f.type === 'html') { data[f.name] = rteValue(form.querySelector('[data-field="' + f.name + '"] [data-rte]')); return; }
      if (f.type === 'image' || f.type === 'file') {
        if (el && el.files && el.files[0]) files[f.name] = el.files[0];
        var rm = form.elements['remove_' + f.name];
        if (rm && rm.checked) data['remove_' + f.name] = true;
        return;
      }
      if (!el) return;
      data[f.name] = String(el.value == null ? '' : el.value).trim();
    });
    if (!Object.keys(files).length) return data;
    var fd = new FormData();
    Object.keys(data).forEach(function (k) { var v = data[k]; fd.append(k, typeof v === 'object' && v !== null ? JSON.stringify(v) : (typeof v === 'boolean' ? (v ? 'true' : 'false') : v)); });
    Object.keys(files).forEach(function (k) { fd.append(k, files[k]); });
    return fd;
  }

  /* ------------------------------------------------------------ generic table screen */
  /*
    crud({ ctx, nav, title, sub, path, columns:[{label, html(row), cls}], fields(row) -> [...],
           itemName, empty, searchPlaceholder, all (load everything), reorder (path), toolbar(ctx)->html,
           filter(query)->object, beforeSave(data,row), canDelete, afterChange })
  */
  function crud(o) {
    var ctx = o.ctx, q = ctx.query.get('q') || '', page = +(ctx.query.get('page') || 1);
    var state = { rows: [] };
    ctx.el.innerHTML = head(o.title, o.sub, '<button class="btn btn-primary" type="button" data-new>' + icon('plus') + esc(o.newLabel || 'Add ' + o.itemName) + '</button>') +
      (o.intro || '') +
      '<div class="toolbar">' + (o.all ? '' : searchBox(q, o.searchPlaceholder)) + (o.toolbar ? o.toolbar(ctx) : '') + '</div>' +
      '<div class="panel"><div data-list></div></div>';
    var list = ctx.el.querySelector('[data-list]');
    function load() {
      list.innerHTML = '<div class="panel-body">' + C.skeletonList(4) + '</div>';
      var query = Object.assign({}, o.filter ? o.filter(ctx) : {});
      if (o.all) query.all = 1; else { query.page = page; if (q) query.q = q; }
      return A(o.path + qs(query)).then(function (d) {
        if (!ctx.alive()) return;
        state.rows = d.results || [];
        if (!state.rows.length) { list.innerHTML = empty(q ? 'Nothing matches your search' : (o.empty || 'Nothing here yet'), q ? 'Try a different search.' : 'Use “' + (o.newLabel || 'Add ' + o.itemName) + '” to create the first one.', o.emptyIcon); return; }
        list.innerHTML = '<div class="table-scroll"><table class="table"><thead><tr>' + (o.reorder ? '<th class="drag"><span class="sr-only">Order</span></th>' : '') +
          o.columns.map(function (c) { return '<th' + (c.cls ? ' class="' + c.cls + '"' : '') + '>' + esc(c.label) + '</th>'; }).join('') + '<th class="num"><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
          state.rows.map(function (r) {
            return '<tr data-id="' + esc(r.id) + '"' + (o.muted && o.muted(r) ? ' class="is-muted"' : '') + (o.reorder ? ' draggable="true"' : '') + '>' + (o.reorder ? '<td class="drag" title="Drag to reorder">' + icon('more') + '</td>' : '') +
              o.columns.map(function (c) { return '<td' + (c.cls ? ' class="' + c.cls + '"' : '') + '>' + c.html(r) + '</td>'; }).join('') +
              '<td class="num"><div class="row-actions">' + (o.rowActions ? o.rowActions(r) : '') +
              '<button class="icon-btn" type="button" data-edit="' + esc(r.id) + '" aria-label="Edit">' + icon('edit') + '</button>' +
              '<button class="icon-btn danger" type="button" data-del="' + esc(r.id) + '" aria-label="Delete">' + icon('trash') + '</button></div></td></tr>';
          }).join('') + '</tbody></table></div>' + (o.all ? '' : pager(d));
        if (o.reorder) bindReorder(list.querySelector('tbody'), o.reorder);
      }).catch(function (e) { if (ctx.alive()) list.innerHTML = '<div class="panel-body">' + C.errorState(e) + '</div>'; });
    }
    function byId(id) { return state.rows.filter(function (r) { return String(r.id) === String(id); })[0]; }
    function edit(row) {
      var fields = o.fields(row || null);
      var s = sheet({
        title: row ? 'Edit ' + o.itemName : (o.newLabel || 'Add ' + o.itemName), width: o.width || 760,
        html: '<form data-f novalidate><div data-form-alert hidden></div>' + formHtml(fields, row || o.defaults || {}) + '</form>',
        foot: (row && o.viewUrl ? '<a class="btn btn-ghost" href="' + esc(o.viewUrl(row)) + '" target="_blank" rel="noopener">' + icon('external') + 'View on website</a>' : '') +
          '<div class="right"><button type="button" class="btn btn-ghost" data-sheet-close>Cancel</button><button type="button" class="btn btn-primary" data-save>' + icon('check') + (row ? 'Save changes' : 'Create') + '</button></div>'
      });
      var form = s.body.querySelector('[data-f]');
      initRte(form); initTags(form);
      if (o.onForm) o.onForm(form, row);
      function save() {
        C.clearErrors(form);
        var data = readModelForm(form, fields);
        if (o.beforeSave) data = o.beforeSave(data, row, form) || data;
        var btn = s.foot.querySelector('[data-save]');
        C.busy(btn, function () {
          return send(o.path + (row ? row.id + '/' : ''), data, row ? 'PATCH' : 'POST').then(function () {
            s.close(true);
            C.toast(row ? 'Saved.' : o.itemName.charAt(0).toUpperCase() + o.itemName.slice(1) + ' created.');
            if (o.afterChange) o.afterChange();
            load();
          }).catch(function (err) { C.showErrors(form, err); });
        });
      }
      s.foot.querySelector('[data-save]').addEventListener('click', save);
      form.addEventListener('submit', function (e) { e.preventDefault(); save(); });
    }
    ctx.el.querySelector('[data-new]').addEventListener('click', function () { edit(null); });
    list.addEventListener('click', function (e) {
      var ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
      if (ed) { edit(byId(ed.getAttribute('data-edit'))); return; }
      if (del) {
        var row = byId(del.getAttribute('data-del'));
        var label = o.label ? o.label(row) : (row.title || row.name || 'this item');
        var problem = o.canDelete ? o.canDelete(row) : '';
        if (problem) { C.toast(problem, 'error'); return; }
        C.confirm({ title: 'Delete ' + o.itemName + '?', message: '“' + label + '” will be deleted permanently. This cannot be undone.', confirm: 'Delete', danger: true }).then(function (yes) {
          if (!yes) return;
          A(o.path + row.id + '/', { method: 'DELETE' }).then(function () { C.toast('Deleted.'); if (o.afterChange) o.afterChange(); load(); }).catch(function (err) { C.toast(err.message, 'error'); });
        });
        return;
      }
      var tr = e.target.closest('tr[data-id]');
      if (tr && !e.target.closest('a, button, input, .drag')) edit(byId(tr.getAttribute('data-id')));
    });
    if (!o.all) {
      onSearch(ctx.el, function (v) { q = v; page = 1; setQuery({ q: q }); load(); });
      onPage(list, function (p) { page = p; setQuery({ q: q, page: p > 1 ? p : '' }); load(); });
    }
    if (o.onToolbar) o.onToolbar(ctx.el, load);
    return load();
  }
  function bindReorder(tbody, path) {
    var dragging = null;
    tbody.addEventListener('dragstart', function (e) { dragging = e.target.closest('tr'); if (dragging) { dragging.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; } });
    tbody.addEventListener('dragover', function (e) {
      if (!dragging) return; e.preventDefault();
      var tr = e.target.closest('tr'); if (!tr || tr === dragging) return;
      var r = tr.getBoundingClientRect();
      tbody.insertBefore(dragging, (e.clientY - r.top) > r.height / 2 ? tr.nextSibling : tr);
    });
    tbody.addEventListener('dragend', function () {
      if (!dragging) return;
      dragging.classList.remove('dragging'); dragging = null;
      var ids = $$('tr[data-id]', tbody).map(function (t) { return t.getAttribute('data-id'); });
      A(path, { body: { ids: ids } }).then(function () { C.toast('New order saved.'); }).catch(function (err) { C.toast(err.message, 'error'); });
    });
  }

  /* ------------------------------------------------------------ boot */
  /* Deferred scripts run while readyState is already "interactive", so wait for DOMContentLoaded:
     by then workflow.js, journal.js, website.js and system.js have registered their routes. */
  function boot() {
    root = $('#admin-root');
    window.addEventListener('hashchange', render);
    if (!C.auth.get(KIND)) { showLogin(); return; }
    framed = true; // lets the 401 handler swap in the sign-in form
    A('auth/me/').then(function (d) { me = d; framed = false; render(); }).catch(function (e) {
      if (e.status === 401) return;
      framed = false; render();
    });
  }
  if (document.readyState === 'complete') setTimeout(boot, 0); else document.addEventListener('DOMContentLoaded', boot);

  window.Admin = {
    A: A, send: send, download: download, route: route, go: go, setQuery: setQuery, qs: qs, setGuard: setGuard,
    me: function () { return me; }, setMe: function (m) { me = m; var n = $('[data-me-name]'); if (n) n.textContent = m.name; },
    refreshCounts: refreshCounts, STATUS: STATUS, STATUS_LABEL: STATUS_LABEL,
    head: head, badge: badge, onOff: onOff, dt: dt, ago: ago, empty: empty, copy: copy, pager: pager, onPage: onPage,
    searchBox: searchBox, onSearch: onSearch, selectHtml: selectHtml, sheet: sheet, confirmTyped: confirmTyped,
    cleanHtml: cleanHtml, rteHtml: rteHtml, initRte: initRte, rteValue: rteValue, initTags: initTags, tagsValue: tagsValue,
    mediaPicker: mediaPicker, fieldHtml: fieldHtml, formHtml: formHtml, readModelForm: readModelForm, crud: crud
  };
})();
