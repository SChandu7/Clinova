/* Articles: search, filters and pagination, all kept in the URL so results can be shared. */
(function () {
  'use strict';
  var C = window.Clinova, esc = C.esc, icon = C.icon;
  var KEYS = ['q', 'type', 'year', 'category', 'issue', 'sort', 'page'];
  var facets = null;
  var ctrl = null;

  function state() {
    var p = C.params(), s = {};
    KEYS.forEach(function (k) { s[k] = (p.get(k) || '').trim(); });
    s.page = Math.max(1, parseInt(s.page, 10) || 1);
    s.sort = s.sort || 'newest';
    return s;
  }

  function query(s) {
    var p = new URLSearchParams({ page_size: '10', page: String(s.page), sort: s.sort });
    ['q', 'type', 'year', 'category', 'issue'].forEach(function (k) { if (s[k]) p.set(k, s[k]); });
    if (!facets) p.set('facets', '1');
    return 'articles/?' + p.toString();
  }

  function option(group, value, label, count, checked) {
    return '<label class="filter-option"><span><input type="radio" name="' + group + '" value="' + esc(value) + '"' + (checked ? ' checked' : '') + '>' + esc(label) + '</span>' +
      (count != null ? '<span class="count">' + C.fmtNum(count) + '</span>' : '') + '</label>';
  }

  function renderFilters(s) {
    if (!facets) return;
    var html = '';
    var types = facets.types || [];
    if (types.length) {
      html += '<div class="filter-group"><h4>Article type</h4>' + option('type', '', 'All types', null, !s.type) +
        types.map(function (t) { return option('type', t.article_type__slug, t.article_type__name, t.n, s.type === t.article_type__slug); }).join('') + '</div>';
    }
    var years = facets.years || [];
    if (years.length) {
      html += '<div class="filter-group"><h4>Year</h4>' + option('year', '', 'All years', null, !s.year) +
        years.map(function (y) { return option('year', String(y.y), String(y.y), y.n, s.year === String(y.y)); }).join('') + '</div>';
    }
    var cats = facets.categories || [];
    if (cats.length > 1) {
      html += '<div class="filter-group"><h4>Subject</h4>' + option('category', '', 'All subjects', null, !s.category) +
        cats.map(function (c) { return option('category', c.category__slug, c.category__name, c.n, s.category === c.category__slug); }).join('') + '</div>';
    }
    html += '<div class="filter-group"><a class="btn btn-ghost btn-sm btn-block" href="/issues.html">' + icon('layers') + 'Browse by issue</a></div>';
    C.$('#filters').innerHTML = html;
  }

  function nameFor(kind, value) {
    if (!facets) return value;
    if (kind === 'type') { var t = (facets.types || []).filter(function (x) { return x.article_type__slug === value; })[0]; return t ? t.article_type__name : value; }
    if (kind === 'category') { var c = (facets.categories || []).filter(function (x) { return x.category__slug === value; })[0]; return c ? c.category__name : value; }
    return value;
  }

  function renderActive(s) {
    var chips = [];
    if (s.q) chips.push(['q', '“' + s.q + '”']);
    if (s.type) chips.push(['type', nameFor('type', s.type)]);
    if (s.year) chips.push(['year', s.year]);
    if (s.category) chips.push(['category', nameFor('category', s.category)]);
    if (s.issue) chips.push(['issue', 'Selected issue']);
    var el = C.$('#active-filters');
    el.hidden = !chips.length;
    el.innerHTML = chips.map(function (c) {
      return '<button type="button" class="chip" data-clear="' + c[0] + '" aria-label="Remove filter ' + esc(c[1]) + '">' + esc(c[1]) + icon('close', 'xs') + '</button>';
    }).join('') + (chips.length > 1 ? '<button type="button" class="chip" data-clear="all">Clear all</button>' : '');
  }

  function renderPager(d) {
    var el = C.$('#pager');
    if (d.pages <= 1) { el.innerHTML = ''; return; }
    var cur = d.page, last = d.pages, nums = [];
    for (var i = 1; i <= last; i++) {
      if (i === 1 || i === last || Math.abs(i - cur) <= 1) nums.push(i);
      else if (nums[nums.length - 1] !== '…') nums.push('…');
    }
    el.innerHTML = '<button type="button" data-page="' + (cur - 1) + '"' + (cur <= 1 ? ' disabled' : '') + ' aria-label="Previous page">' + icon('chevron-left') + '</button>' +
      nums.map(function (n) {
        return n === '…' ? '<button type="button" disabled>…</button>' :
          '<button type="button" data-page="' + n + '"' + (n === cur ? ' aria-current="page"' : '') + '>' + n + '</button>';
      }).join('') +
      '<button type="button" data-page="' + (cur + 1) + '"' + (cur >= last ? ' disabled' : '') + ' aria-label="Next page">' + icon('chevron-right') + '</button>';
  }

  function load(scroll) {
    var s = state();
    C.$('#q').value = s.q;
    C.$('#sort').value = s.sort;
    renderActive(s);
    var list = C.$('#results');
    list.innerHTML = C.skeletonList(5);
    if (ctrl) ctrl.abort();
    ctrl = new AbortController();
    C.api(query(s), { signal: ctrl.signal }).then(function (d) {
      if (d.facets) { facets = d.facets; renderActive(s); }
      renderFilters(s);
      C.$('#result-count').textContent = C.plural(d.count, 'article');
      C.$('#result-scope').textContent = d.count && d.pages > 1 ? '· page ' + d.page + ' of ' + d.pages : '';
      if (!d.results.length) {
        var filtered = s.q || s.type || s.year || s.category || s.issue;
        list.innerHTML = filtered ?
          C.emptyState('No articles match your search', 'Try different words, or remove a filter.', 'search') :
          C.emptyState('No articles published yet', 'Clinova is accepting manuscripts. Published articles will appear here.', 'book');
      } else {
        list.innerHTML = d.results.map(function (a) { return C.articleItem(a); }).join('');
      }
      renderPager(d);
      if (scroll) C.$('.results-bar').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function (e) {
      if (e.name === 'AbortError') return;
      list.innerHTML = C.errorState(e, true);
      var b = list.querySelector('[data-retry]'); if (b) b.addEventListener('click', function () { load(); });
    });
  }

  function update(changes, scroll) {
    if (!('page' in changes)) changes.page = '';
    C.setParams(changes);
    load(scroll);
  }

  C.ready(function () {
    C.$('#search-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var q = C.$('#q').value.trim();
      if (q) C.track('search', q.toLowerCase());
      update({ q: q });
    });
    C.$('#sort').addEventListener('change', function () { update({ sort: this.value === 'newest' ? '' : this.value }); });
    C.$('#filters').addEventListener('change', function (e) {
      if (e.target.name) { var ch = {}; ch[e.target.name] = e.target.value; update(ch); C.track('filter', e.target.name + ':' + (e.target.value || 'all')); }
    });
    C.$('#active-filters').addEventListener('click', function (e) {
      var b = e.target.closest('[data-clear]'); if (!b) return;
      var k = b.getAttribute('data-clear');
      update(k === 'all' ? { q: '', type: '', year: '', category: '', issue: '' } : (function () { var o = {}; o[k] = ''; return o; })());
    });
    C.$('#pager').addEventListener('click', function (e) {
      var b = e.target.closest('[data-page]'); if (!b || b.disabled) return;
      update({ page: b.getAttribute('data-page') === '1' ? '' : b.getAttribute('data-page') }, true);
    });
    var toggle = C.$('.filters-toggle');
    toggle.addEventListener('click', function () {
      var open = C.$('#filters').classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    window.addEventListener('popstate', function () { load(); });
    var q = state().q;
    if (q) C.track('search', q.toLowerCase());
    load();
  });
})();
