/* ==========================================================================
   Clinova core: API client, site shell (header/footer), helpers, analytics.
   Loaded on every public page. No dependencies.
   ========================================================================== */
(function () {
  'use strict';

  var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var API = String(window.CLINOVA_API || (LOCAL ? location.origin + '/api/clinova/v2' : 'https://api.chandus7.in/api/clinova/v2')).replace(/\/$/, '');

  /* ---------------------------------------------------------------- utils */
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(v) { return v == null ? '' : String(v).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }

  function safeUrl(u, fallback) {
    fallback = fallback === undefined ? '#' : fallback;
    u = String(u == null ? '' : u).trim();
    if (!u) return fallback;
    if (/^[\x00-\x20]*(javascript|data|vbscript|file):/i.test(u)) return fallback;
    if (/^(https?:\/\/|mailto:|tel:)/i.test(u)) return u;
    if (u.indexOf('//') === 0) return fallback;
    if (/^[/#?]/.test(u) || /^[\w.-]+(\.html)?([?#].*)?$/i.test(u)) return u;
    return fallback;
  }
  function isExternal(u) { return /^https?:\/\//i.test(u) && u.indexOf(location.origin) !== 0; }
  function linkAttrs(u) {
    var href = safeUrl(u);
    return 'href="' + esc(href) + '"' + (isExternal(href) ? ' target="_blank" rel="noopener noreferrer"' : '');
  }

  function isDateOnly(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); }
  function toDate(v) { if (!v) return null; var d = isDateOnly(v) ? new Date(v + 'T00:00:00Z') : new Date(v); return isNaN(d) ? null : d; }
  function fmtDate(v, style) {
    var d = toDate(v); if (!d) return '';
    var o = style === 'long' ? { day: 'numeric', month: 'long', year: 'numeric' } :
      style === 'month' ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' };
    if (isDateOnly(v)) o.timeZone = 'UTC';
    return d.toLocaleDateString('en-GB', o);
  }
  function fmtDateTime(v) {
    var d = toDate(v); if (!d) return '';
    return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function timeAgo(v) {
    var d = toDate(v); if (!d) return '';
    var s = Math.round((Date.now() - d.getTime()) / 1000);
    if (s < 45) return 'just now';
    var units = [[60, 'minute'], [3600, 'hour'], [86400, 'day'], [604800, 'week'], [2629800, 'month'], [31557600, 'year']];
    for (var i = units.length - 1; i >= 0; i--) {
      if (s >= units[i][0]) { var n = Math.floor(s / units[i][0]); return n + ' ' + units[i][1] + (n > 1 ? 's' : '') + ' ago'; }
    }
    return '1 minute ago';
  }
  var NF = new Intl.NumberFormat('en-US');
  function fmtNum(n) { return n == null || n === '' ? '—' : NF.format(Number(n) || 0); }
  function fmtBytes(b) {
    b = Number(b) || 0;
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(b < 10240 ? 1 : 0) + ' KB';
    return (b / 1048576).toFixed(1) + ' MB';
  }
  function plural(n, one, many) { return fmtNum(n) + ' ' + (Number(n) === 1 ? one : (many || one + 's')); }
  function initials(name) {
    var parts = String(name || '').replace(/^(dr|prof|mr|mrs|ms|mx)\.?\s+/i, '').replace(/[^\p{L}\s'-]/gu, ' ').trim().split(/\s+/);
    return ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }
  function debounce(fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function params() { return new URLSearchParams(location.search); }
  function setParams(obj, replace) {
    var p = params();
    Object.keys(obj).forEach(function (k) { var v = obj[k]; if (v === '' || v == null || v === false) p.delete(k); else p.set(k, v); });
    var url = location.pathname + (p.toString() ? '?' + p.toString() : '') + location.hash;
    history[replace ? 'replaceState' : 'pushState'](null, '', url);
  }
  function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? resolve() : reject(new Error('copy')); } catch (e) { reject(e); }
      ta.remove();
    });
  }

  /* ---------------------------------------------------------------- icons */
  var ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'arrow-left': '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-right': '<path d="m9 6 6 6-6 6"/>',
    'chevron-left': '<path d="m15 6-6 6 6 6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    quote: '<path d="M10 11H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 2.5-1.5 4-4 5"/><path d="M19 11h-4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 2.5-1.5 4-4 5"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    'map-pin': '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
    'file-text': '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h6"/>',
    users: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1"/><path d="M16 4a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v1"/>',
    book: '<path d="M4 19V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 8 5-3 5 3-1.5-8"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    unlock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.7-1.5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    home: '<path d="m3 11 9-7 9 7"/><path d="M5 10v10h14V10"/>',
    logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6H3v-6z"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    megaphone: '<path d="M3 10v4h4l8 5V5L7 10z"/><path d="M19 9a4 4 0 0 1 0 6"/>',
    send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7 15h10"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    activity: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
    cc: '<circle cx="12" cy="12" r="9"/><path d="M10.5 10a2.2 2.2 0 1 0 0 4M16.5 10a2.2 2.2 0 1 0 0 4"/>',
    hash: '<path d="M5 9h14M5 15h14M10 3 8 21M16 3l-2 18"/>',
    printer: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
    orcid: '<circle cx="12" cy="12" r="9"/><path d="M9 10v6M9 7.5v.5M12.5 10v6h1.5a3 3 0 0 0 0-6z"/>',
    cap: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c2 2 10 2 12 0v-5M22 9v6"/>',
    building: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5M12 8v4l3 2"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
    'more': '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    message: '<path d="M4 5h16v11H9l-5 4z"/>',
    pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v8"/>'
  };
  function icon(name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>';
  }

  /* ---------------------------------------------------------------- tokens */
  var auth = {
    key: function (kind) { return 'clinova.' + kind; },
    get: function (kind) {
      try { return sessionStorage.getItem(this.key(kind)) || localStorage.getItem(this.key(kind)) || ''; } catch (e) { return ''; }
    },
    set: function (kind, token, persist) {
      this.clear(kind);
      try { (persist ? localStorage : sessionStorage).setItem(this.key(kind), token); } catch (e) { /* storage blocked */ }
    },
    clear: function (kind) {
      try { sessionStorage.removeItem(this.key(kind)); localStorage.removeItem(this.key(kind)); } catch (e) { /* ignore */ }
    }
  };

  /* ---------------------------------------------------------------- API */
  function ApiError(message, status, fields) {
    var e = new Error(message); e.name = 'ApiError'; e.status = status || 0; e.fields = fields || {}; return e;
  }
  function apiUrl(path) { return API + '/' + String(path).replace(/^\//, ''); }

  function handleUnauthorized(kind, status) {
    if (status === 401 && kind) {
      auth.clear(kind);
      document.dispatchEvent(new CustomEvent('clinova:signedout', { detail: { kind: kind } }));
    }
  }

  function api(path, opts) {
    opts = opts || {};
    var headers = { Accept: 'application/json' };
    var body = opts.body;
    if (body != null && !(body instanceof FormData)) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
    var token = opts.auth ? auth.get(opts.auth) : '';
    if (token) headers.Authorization = 'Bearer ' + token;
    return fetch(apiUrl(path), {
      method: opts.method || (body != null ? 'POST' : 'GET'), headers: headers, body: body, signal: opts.signal,
      credentials: 'omit', cache: 'no-store', referrerPolicy: 'strict-origin-when-cross-origin'
    }).catch(function (e) {
      if (e && e.name === 'AbortError') throw e;
      throw ApiError('Could not reach the journal server. Please check your connection and try again.', 0);
    }).then(function (res) {
      if (opts.raw) return res;
      return res.text().then(function (text) {
        var json = null;
        try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
        if (res.ok && (!json || json.ok !== false)) return json ? json.data : null;
        handleUnauthorized(opts.auth, res.status);
        var msg = (json && json.error) || (res.status === 413 ? 'The file is too large.' :
          res.status === 429 ? 'Too many requests. Please wait a moment and try again.' :
            res.status >= 500 ? 'The server had a problem. Please try again in a minute.' : 'Request failed (' + res.status + ').');
        throw ApiError(msg, res.status, json && json.fields);
      });
    });
  }

  /** Upload a FormData with progress (fetch cannot report upload progress). */
  function upload(path, form, opts) {
    opts = opts || {};
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open(opts.method || 'POST', apiUrl(path));
      xhr.setRequestHeader('Accept', 'application/json');
      var token = opts.auth ? auth.get(opts.auth) : '';
      if (token) xhr.setRequestHeader('Authorization', 'Bearer ' + token);
      if (opts.onProgress) xhr.upload.onprogress = function (e) { if (e.lengthComputable) opts.onProgress(e.loaded / e.total); };
      xhr.onload = function () {
        var json = null;
        try { json = JSON.parse(xhr.responseText); } catch (e) { json = null; }
        if (xhr.status >= 200 && xhr.status < 300 && (!json || json.ok !== false)) return resolve(json ? json.data : null);
        handleUnauthorized(opts.auth, xhr.status);
        reject(ApiError((json && json.error) || (xhr.status === 413 ? 'The file is too large for the server.' : 'Upload failed (' + xhr.status + ').'), xhr.status, json && json.fields));
      };
      xhr.onerror = function () { reject(ApiError('Upload failed: the connection was interrupted.', 0)); };
      xhr.send(form);
    });
  }

  /** Download a protected file (needs the Authorization header, so a plain link will not do). */
  function download(path, kind, fallbackName) {
    return api(path, { auth: kind, raw: true }).then(function (res) {
      if (!res.ok) {
        handleUnauthorized(kind, res.status);
        return res.json().catch(function () { return {}; }).then(function (j) { throw ApiError(j.error || 'Download failed (' + res.status + ').', res.status); });
      }
      var name = fallbackName || 'download';
      var cd = res.headers.get('Content-Disposition') || '';
      var m = /filename\*=UTF-8''([^;]+)/i.exec(cd) || /filename="?([^";]+)"?/i.exec(cd);
      if (m) { try { name = decodeURIComponent(m[1]); } catch (e) { name = m[1]; } }
      return res.blob().then(function (blob) {
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      });
    });
  }

  /* ---------------------------------------------------------------- site data */
  var SITE_KEY = 'clinova.site.v1';
  var FALLBACK = {
    sections: {
      settings: { journal_name: 'Clinova', journal_full_name: 'Clinova Journal of Clinical & Health Sciences', tagline: 'Journal of Clinical & Health Sciences', publisher: 'Clinova Research Society', issn_online: '' },
      contact: {}, announcement: { enabled: false }, footer: { copyright: '© {year} Clinova Research Society.' }, home: {}, about: {}, seo: {}
    },
    stats: [], numbers: {}, categories: [], article_types: [], current_issue: null, nav_pages: [], footer_pages: [], news: [], editor_in_chief: null
  };
  var site = null;
  var siteListeners = [];
  var siteSig = '';

  function signature(d) { try { var c = Object.assign({}, d); delete c.generated_at; return JSON.stringify(c); } catch (e) { return String(Math.random()); } }
  function setSite(d) {
    if (!d || !d.sections) return;
    var sig = signature(d);
    if (sig === siteSig) return;
    siteSig = sig; site = d;
    renderShell(d);
    siteListeners.forEach(function (fn) { try { fn(d); } catch (e) { console.error(e); } });
  }
  function onSite(fn) { siteListeners.push(fn); if (site) { try { fn(site); } catch (e) { console.error(e); } } }
  function readCache() {
    try { var c = JSON.parse(localStorage.getItem(SITE_KEY) || 'null'); if (c && c.data && Date.now() - c.at < 14 * 864e5) return c.data; } catch (e) { /* ignore */ }
    return null;
  }
  function loadSite() {
    var cached = readCache();
    var got = false;
    if (cached) { setSite(cached); got = true; }
    var fresh = api('site/').then(function (d) {
      try { localStorage.setItem(SITE_KEY, JSON.stringify({ at: Date.now(), data: d })); } catch (e) { /* ignore */ }
      got = true; setSite(d);
    });
    if (!cached) {
      // First visit: the snapshot published with the site paints at once; the live copy replaces it.
      fetch('/assets/data/site.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (snap) { if (snap && !got) setSite(snap.data || snap); }).catch(function () { /* ignore */ });
    }
    fresh.catch(function () {
      setTimeout(function () { if (!site) setSite(FALLBACK); }, 1500);
    });
  }
  function S(key) { return (site && site.sections && site.sections[key]) || {}; }

  /* ---------------------------------------------------------------- shell */
  var NAV = [
    { label: 'Home', href: '/', pages: ['home'] },
    {
      label: 'About', pages: ['about'], children: [
        ['About the Journal', '/about.html#about', 'Mission, publisher and ownership'],
        ['Aims & Scope', '/about.html#aims', 'Specialties and article types we publish'],
        ['Peer Review Process', '/about.html#review', 'Double-blind review, step by step'],
        ['Indexing & Abstracting', '/about.html#indexing', 'Where Clinova articles are listed'],
        ['Open Access Policy', '/about.html#open-access', 'Free to read, free to publish'],
        ['Editorial Board', '/editorial-board.html', 'Editors and reviewers']
      ]
    },
    {
      label: 'Articles', pages: ['articles', 'article', 'issues'], children: [
        ['Latest Articles', '/articles.html', 'Newest published research'],
        ['Most Read', '/articles.html?sort=views', 'Articles readers open most'],
        ['Current Issue', '/issues.html?current=1', 'Table of contents'],
        ['All Issues & Archive', '/issues.html', 'Every volume and issue']
      ]
    },
    { label: 'Editorial Board', href: '/editorial-board.html', pages: ['board'] },
    {
      label: 'For Authors', pages: ['guidelines', 'policies', 'portal'], children: [
        ['Author Guidelines', '/guidelines.html', 'Preparing your manuscript'],
        ['Article Types', '/guidelines.html#article-types', 'Word limits and requirements'],
        ['Publication Ethics', '/policies.html', 'COPE-aligned editorial policies'],
        ['Submit a Manuscript', '/dashboard.html#submit', 'Free submission, no charges'],
        ['Author Portal', '/dashboard.html', 'Track your submissions']
      ]
    },
    { label: 'Announcements', href: '/news.html', pages: ['news'] },
    { label: 'Contact', href: '/contact.html', pages: ['contact'] }
  ];

  function logoUrl() { return safeUrl(S('settings').logo_url, '') || '/assets/img/logo.png'; }
  function signedIn() { return !!auth.get('author'); }

  function brandHtml(cls) {
    var st = S('settings');
    return '<a class="brand ' + (cls || '') + '" href="/" aria-label="' + esc(st.journal_name || 'Clinova') + ' home">' +
      '<span class="brand-mark"><img src="' + esc(logoUrl()) + '" alt="" width="54" height="54"></span>' +
      '<span class="brand-text"><span class="brand-name">' + esc(st.journal_name || 'Clinova') + '</span>' +
      '<span class="brand-tagline">' + esc(st.tagline || '') + '</span></span></a>';
  }

  function navItems(d) {
    var items = NAV.slice();
    (d.nav_pages || []).forEach(function (p) {
      items.splice(items.length - 1, 0, { label: p.title, href: '/page.html?slug=' + encodeURIComponent(p.slug), pages: ['page:' + p.slug] });
    });
    return items;
  }
  function currentPage() {
    var p = document.body.getAttribute('data-page') || '';
    if (p === 'page') p = 'page:' + (params().get('slug') || '');
    return p;
  }

  function renderShell(d) {
    var head = $('#site-header'), foot = $('#site-footer');
    var st = S('settings'), ct = S('contact'), an = S('announcement'), ft = S('footer');
    var page = currentPage();
    var items = navItems(d);
    var name = st.journal_name || 'Clinova';

    if (head) {
      var announce = '';
      if (an.enabled && an.text) {
        announce = '<div class="announce" role="region" aria-label="Announcement"><div class="wrap"><span class="spark" aria-hidden="true">✦</span><span>' + esc(an.text) + '</span>' +
          (an.link_url ? '<a ' + linkAttrs(an.link_url) + '>' + esc(an.link_label || 'Learn more') + ' →</a>' : '') + '</div></div>';
      }
      var issn = [st.issn_online ? 'ISSN ' + st.issn_online + ' (Online)' : '', st.issn_print ? 'ISSN ' + st.issn_print + ' (Print)' : ''].filter(Boolean).join(' · ');
      var util = '<div class="utility"><div class="wrap"><span>' + esc(st.publisher ? 'Published by ' + st.publisher : '') + (issn ? ' · ' + esc(issn) : '') + ' · <strong style="color:var(--gold-darker)">Open Access</strong></span>' +
        '<nav aria-label="Account">' +
        (signedIn() ? '<a href="/dashboard.html">' + icon('user', 'xs') + ' My author dashboard</a>' : '<a href="/dashboard.html#login">Author sign in</a><a href="/dashboard.html#register">Register</a>') +
        '<a href="/contact.html">Contact</a></nav></div></div>';
      var mast = '<div class="masthead"><div class="wrap">' + brandHtml() +
        '<form class="masthead-search" role="search" action="/articles.html" method="get">' +
        '<label class="sr-only" for="hdr-q">Search articles</label>' +
        '<input id="hdr-q" name="q" type="search" placeholder="Search articles, authors, keywords, DOI…" autocomplete="off" maxlength="200">' +
        '<button type="submit" aria-label="Search">' + icon('search') + '</button></form>' +
        '<div class="masthead-cta"><a class="btn btn-ghost" href="/dashboard.html">' + icon('activity') + 'Track Manuscript</a>' +
        '<a class="btn btn-primary" href="/dashboard.html#submit">' + icon('send') + 'Submit Manuscript</a></div></div></div>';

      var nav = '<nav class="navbar" aria-label="Main"><div class="wrap">' +
        '<a class="nav-brand-mini" href="/">' + esc(name) + '</a><ul class="nav-list">' +
        items.map(function (it, i) {
          var active = it.pages && it.pages.indexOf(page) > -1;
          if (!it.children) return '<li><a class="nav-link' + (active ? ' active' : '') + '" href="' + esc(it.href) + '"' + (active ? ' aria-current="page"' : '') + '>' + esc(it.label) + '</a></li>';
          return '<li class="has-dropdown"><button class="nav-link' + (active ? ' active' : '') + '" type="button" aria-expanded="false" aria-controls="dd-' + i + '">' + esc(it.label) + icon('chevron-down') + '</button>' +
            '<ul class="dropdown" id="dd-' + i + '">' + it.children.map(function (c) {
              return '<li><a href="' + esc(c[1]) + '">' + esc(c[0]) + (c[2] ? '<small>' + esc(c[2]) + '</small>' : '') + '</a></li>';
            }).join('') + '</ul></li>';
        }).join('') + '</ul>' +
        '<div class="navbar-right"><a class="btn btn-gold btn-submit" href="/dashboard.html#submit">Submit</a></div>' +
        '<button class="nav-toggle" type="button" aria-label="Open menu" aria-controls="drawer" aria-expanded="false">' + icon('menu') + '</button>' +
        '</div></nav>';

      var drawer = '<div class="drawer-backdrop" data-close-drawer></div><aside class="drawer" id="drawer" aria-label="Menu" aria-hidden="true">' +
        '<div class="drawer-head">' + brandHtml('brand-sm') + '<button type="button" data-close-drawer aria-label="Close menu">' + icon('close') + '</button></div>' +
        '<form class="masthead-search" style="display:block;margin:14px 18px 4px;max-width:none" role="search" action="/articles.html" method="get"><label class="sr-only" for="drw-q">Search articles</label>' +
        '<input id="drw-q" name="q" type="search" placeholder="Search articles…" maxlength="200"><button type="submit" aria-label="Search">' + icon('search') + '</button></form>' +
        '<nav>' + items.map(function (it) {
          if (!it.children) return '<a class="drawer-link" href="' + esc(it.href) + '">' + esc(it.label) + '</a>';
          return '<details><summary>' + esc(it.label) + icon('chevron-down') + '</summary>' + it.children.map(function (c) {
            return '<a href="' + esc(c[1]) + '">' + esc(c[0]) + '</a>';
          }).join('') + '</details>';
        }).join('') + '</nav>' +
        '<div class="drawer-actions"><a class="btn btn-primary" href="/dashboard.html#submit">Submit Manuscript</a>' +
        '<a class="btn btn-ghost" href="/dashboard.html">' + (signedIn() ? 'My Dashboard' : 'Author Sign In') + '</a></div></aside>';

      head.innerHTML = '<a class="skip-link" href="#main">Skip to content</a>' + announce + util + mast + nav + drawer;
      var q = params().get('q');
      if (q && document.body.getAttribute('data-page') === 'articles') { var hq = $('#hdr-q'); if (hq) hq.value = q; }
      bindNav(head);
    }

    if (foot) {
      var year = new Date().getFullYear();
      var footerLinks = (ft.links || []).filter(function (l) { return l && l.label && l.url; });
      var pages = d.footer_pages || [];
      var socials = (ct.socials || []).filter(function (s) { return s && s.label && s.url; });
      foot.innerHTML = '<footer class="site-footer"><div class="wrap footer-top">' +
        '<div class="footer-brand">' + brandHtml() + '<p>' + esc(ft.about_text || '') + '</p>' +
        (st.issn_online ? '<span class="issn">ISSN ' + esc(st.issn_online) + ' (Online)</span> ' : '') +
        (st.issn_print ? '<span class="issn">ISSN ' + esc(st.issn_print) + ' (Print)</span>' : '') +
        (socials.length ? '<div class="socials" style="margin-top:16px">' + socials.map(function (s) { return '<a ' + linkAttrs(s.url) + '>' + esc(s.label) + '</a>'; }).join('') + '</div>' : '') +
        '</div>' +
        '<div><h4>Journal</h4><ul>' +
        [['About the Journal', '/about.html'], ['Aims & Scope', '/about.html#aims'], ['Editorial Board', '/editorial-board.html'], ['Current Issue', '/issues.html?current=1'],
        ['Archive', '/issues.html'], ['Announcements', '/news.html']].map(function (l) { return '<li><a href="' + l[1] + '">' + esc(l[0]) + '</a></li>'; }).join('') +
        '</ul></div>' +
        '<div><h4>For Authors</h4><ul>' +
        [['Author Guidelines', '/guidelines.html'], ['Publication Ethics', '/policies.html'], ['Peer Review Process', '/about.html#review'], ['Submit a Manuscript', '/dashboard.html#submit'], ['Author Portal', '/dashboard.html']]
          .map(function (l) { return '<li><a href="' + l[1] + '">' + esc(l[0]) + '</a></li>'; }).join('') +
        footerLinks.map(function (l) { return '<li><a ' + linkAttrs(l.url) + '>' + esc(l.label) + '</a></li>'; }).join('') +
        '</ul></div>' +
        '<div><h4>Contact</h4><ul class="footer-contact">' +
        (ct.editorial_email ? '<li>' + icon('mail') + '<a href="mailto:' + esc(ct.editorial_email) + '">' + esc(ct.editorial_email) + '</a></li>' : '') +
        (ct.submissions_email && ct.submissions_email !== ct.editorial_email ? '<li>' + icon('send') + '<a href="mailto:' + esc(ct.submissions_email) + '">' + esc(ct.submissions_email) + '</a></li>' : '') +
        (ct.support_email && ct.support_email !== ct.editorial_email ? '<li>' + icon('mail') + '<a href="mailto:' + esc(ct.support_email) + '">' + esc(ct.support_email) + '</a></li>' : '') +
        (ct.phone ? '<li>' + icon('phone') + '<span>' + esc(ct.phone) + '</span></li>' : '') +
        (ct.address ? '<li>' + icon('map-pin') + '<span>' + esc(ct.address) + '</span></li>' : '') +
        (ct.office_hours ? '<li>' + icon('clock') + '<span>' + esc(ct.office_hours) + '</span></li>' : '') +
        '</ul></div></div>' +
        '<div class="footer-bottom"><div class="wrap"><span>' + esc(String(ft.copyright || '').replace('{year}', year)) + '</span><nav aria-label="Footer">' +
        pages.map(function (p) { return '<a href="/page.html?slug=' + encodeURIComponent(p.slug) + '">' + esc(p.title) + '</a>'; }).join('') +
        (st.license_url ? '<a ' + linkAttrs(st.license_url) + '>' + esc(st.license_name || 'Licence') + '</a>' : '') +
        '<a href="/contact.html">Contact</a></nav></div></div></footer>';
    }

    if (st.favicon_url) {
      var fav = document.querySelector('link[rel="icon"][type="image/svg+xml"]') || document.querySelector('link[rel="icon"]');
      if (fav) fav.href = safeUrl(st.favicon_url, fav.href);
    }
    pageHeroCover();
  }

  /* Inner pages: the journal cover sits at the right of the page banner. */
  function pageHeroCover() {
    var hero = $('.page-hero');
    if (!hero || document.body.getAttribute('data-cover') === 'off') return;
    var layer = $('.ph-cover-layer', hero);
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'wrap ph-cover-layer';
      layer.setAttribute('aria-hidden', 'true');
      hero.appendChild(layer);
      hero.classList.add('with-cover');
    }
    layer.innerHTML = '<a class="ph-cover" href="/about.html" tabindex="-1">' + journalCover({ cls: 'jcover-sm' }) + '</a>';
  }

  function bindNav(root) {
    var buttons = $$('.has-dropdown > .nav-link', root);
    function closeAll(except) { buttons.forEach(function (b) { if (b !== except) b.setAttribute('aria-expanded', 'false'); }); }
    buttons.forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = b.getAttribute('aria-expanded') === 'true';
        closeAll(b); b.setAttribute('aria-expanded', open ? 'false' : 'true');
      });
    });
    document.addEventListener('click', function () { closeAll(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeAll(); closeDrawer(); } });

    var toggle = $('.nav-toggle', root), drawer = $('#drawer', root);
    function openDrawer() {
      document.body.classList.add('drawer-open'); drawer.setAttribute('aria-hidden', 'false'); toggle.setAttribute('aria-expanded', 'true');
      var first = drawer.querySelector('button, a, input'); if (first) first.focus();
    }
    function closeDrawer() {
      if (!document.body.classList.contains('drawer-open')) return;
      document.body.classList.remove('drawer-open'); drawer.setAttribute('aria-hidden', 'true'); toggle.setAttribute('aria-expanded', 'false'); toggle.focus();
    }
    if (toggle) toggle.addEventListener('click', openDrawer);
    $$('[data-close-drawer]', root).forEach(function (el) { el.addEventListener('click', closeDrawer); });
    $$('#drawer a', root).forEach(function (a) { a.addEventListener('click', function () { document.body.classList.remove('drawer-open'); }); });
  }

  /* ---------------------------------------------------------------- feedback */
  function toast(message, type, title) {
    var stack = $('.toast-stack');
    if (!stack) { stack = document.createElement('div'); stack.className = 'toast-stack'; stack.setAttribute('aria-live', 'polite'); document.body.appendChild(stack); }
    var el = document.createElement('div');
    el.className = 'toast' + (type === 'error' ? ' is-error' : type === 'info' ? ' is-info' : '');
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = icon(type === 'error' ? 'alert' : type === 'info' ? 'info' : 'check-circle') + '<div>' + (title ? '<strong>' + esc(title) + '</strong>' : '') + esc(message) + '</div>';
    stack.appendChild(el);
    setTimeout(function () { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 320); }, type === 'error' ? 7000 : 4200);
  }

  function modal(opts) {
    var prev = document.activeElement;
    var wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = '<div class="modal' + (opts.className ? ' ' + opts.className : '') + '" role="dialog" aria-modal="true" aria-labelledby="mdl-title"' + (opts.width ? ' style="width:min(' + opts.width + 'px,100%)"' : '') + '>' +
      '<div class="modal-head"><h3 id="mdl-title">' + esc(opts.title || '') + '</h3><button type="button" aria-label="Close">' + icon('close') + '</button></div>' +
      '<div class="modal-body">' + (opts.html || '') + '</div></div>';
    document.body.appendChild(wrap);
    document.body.style.overflow = 'hidden';
    var dialog = wrap.querySelector('.modal');
    function close() {
      wrap.remove(); document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      if (prev && prev.focus) prev.focus();
      if (opts.onClose) opts.onClose();
    }
    function onKey(e) {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') {
        var f = $$('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])', dialog);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    }
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('mousedown', function (e) { if (e.target === wrap && opts.dismissable !== false) close(); });
    wrap.querySelector('.modal-head button').addEventListener('click', close);
    var focusTarget = dialog.querySelector('[autofocus]') || dialog.querySelector('input, select, textarea, button');
    if (focusTarget) setTimeout(function () { focusTarget.focus(); }, 30);
    var api_ = { el: dialog, body: dialog.querySelector('.modal-body'), close: close };
    if (opts.onOpen) opts.onOpen(api_);
    return api_;
  }

  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      var done = false;
      var m = modal({
        title: opts.title || 'Are you sure?', width: 480,
        html: '<p style="margin-top:0">' + esc(opts.message || '') + '</p>' + (opts.extraHtml || '') +
          '<div class="row" style="justify-content:flex-end;margin-top:20px"><button type="button" class="btn btn-ghost" data-no>Cancel</button>' +
          '<button type="button" class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-yes>' + esc(opts.confirm || 'Confirm') + '</button></div>',
        onClose: function () { if (!done) resolve(false); }
      });
      m.el.querySelector('[data-no]').addEventListener('click', function () { m.close(); });
      m.el.querySelector('[data-yes]').addEventListener('click', function () { done = true; var extra = m.el; resolve(opts.collect ? opts.collect(extra) : true); m.close(); });
    });
  }

  /* ---------------------------------------------------------------- forms */
  function formValues(form) {
    var out = {};
    new FormData(form).forEach(function (v, k) {
      if (typeof v !== 'string') return;
      if (Object.prototype.hasOwnProperty.call(out, k)) { out[k] = [].concat(out[k], v.trim()); } else out[k] = v.trim();
    });
    $$('input[type="checkbox"][name]', form).forEach(function (c) { if (!c.value || c.value === 'on') out[c.name] = c.checked; });
    return out;
  }
  function clearErrors(form) {
    $$('.field.has-error', form).forEach(function (f) { f.classList.remove('has-error'); });
    $$('.field .error', form).forEach(function (e) { e.remove(); });
    var box = $('[data-form-alert]', form); if (box) { box.hidden = true; box.innerHTML = ''; }
  }
  function showErrors(form, err) {
    clearErrors(form);
    var fields = (err && err.fields) || {};
    var first = null;
    Object.keys(fields).forEach(function (name) {
      var input = form.elements[name];
      if (input && input.length && !input.tagName) input = input[0];
      var f = input && input.closest ? input.closest('.field') : null;
      if (!f) return;
      var msg = Array.isArray(fields[name]) ? fields[name][0] : (typeof fields[name] === 'string' ? fields[name] : '');
      if (msg && typeof msg === 'object') msg = '';
      f.classList.add('has-error');
      if (msg) { var e = document.createElement('div'); e.className = 'error'; e.textContent = msg; f.appendChild(e); }
      if (!first) first = input;
    });
    var box = $('[data-form-alert]', form);
    if (box) { box.hidden = false; box.className = 'alert alert-danger'; box.innerHTML = icon('alert') + '<div>' + esc((err && err.message) || 'Something went wrong.') + '</div>'; }
    else toast((err && err.message) || 'Something went wrong.', 'error');
    if (first && first.focus) first.focus();
  }
  function busy(btn, fn) {
    if (btn) { btn.classList.add('is-loading'); btn.disabled = true; }
    return Promise.resolve().then(fn).finally(function () { if (btn) { btn.classList.remove('is-loading'); btn.disabled = false; } });
  }
  /** Honeypot + time-on-form for public forms. Call once when the form is shown. */
  function protectForm(form) {
    var started = Date.now();
    if (!form.querySelector('input[name="website"]')) {
      var hp = document.createElement('div');
      hp.className = 'hp-field'; hp.setAttribute('aria-hidden', 'true');
      hp.innerHTML = '<label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label>';
      form.appendChild(hp);
    }
    return function extra() { return { website: (form.querySelector('input[name="website"]') || {}).value || '', t: Date.now() - started }; };
  }

  /* ---------------------------------------------------------------- analytics */
  var CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  function rid(n) {
    var a = new Uint8Array(n || 20), out = '';
    (window.crypto || window.msCrypto).getRandomValues(a);
    for (var i = 0; i < a.length; i++) out += CHARS[a[i] % 62];
    return out;
  }
  var SESSION_IDLE = 30 * 60 * 1000;
  function ids(touch) {
    var v, s, n = false, ss = false;
    try {
      v = localStorage.getItem('clinova.vid');
      if (!v || !/^[A-Za-z0-9]{20}$/.test(v)) { v = rid(20); localStorage.setItem('clinova.vid', v); n = true; }
      var sess = JSON.parse(localStorage.getItem('clinova.sess') || 'null');
      if (!sess || !/^[A-Za-z0-9]{20}$/.test(sess.id || '') || Date.now() - sess.at > SESSION_IDLE) { sess = { id: rid(20), at: Date.now() }; ss = true; }
      if (touch !== false) { sess.at = Date.now(); localStorage.setItem('clinova.sess', JSON.stringify(sess)); }
      s = sess.id;
    } catch (e) { v = v || rid(20); s = rid(20); n = true; ss = true; }
    return { v: v, s: s, n: n, ss: ss };
  }
  function trackingOn() {
    if (document.body && document.body.getAttribute('data-track') === 'off') return false;
    if (navigator.webdriver) return false;
    try { if (localStorage.getItem('clinova.notrack') === '1') return false; } catch (e) { /* ignore */ }
    return true;
  }
  function beacon(payload) {
    var body = JSON.stringify(payload);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(apiUrl('t/'), new Blob([body], { type: 'text/plain' }))) return;
    } catch (e) { /* fall through */ }
    fetch(apiUrl('t/'), { method: 'POST', body: body, keepalive: true, headers: { 'Content-Type': 'text/plain' }, credentials: 'omit' }).catch(function () { /* ignore */ });
  }
  var visit = { id: null, k: null, sec: 0, sent: 0, lastActive: Date.now(), timer: null, article: '' };
  function trackPath() {
    var p = params(), keep = new URLSearchParams();
    ['id', 'slug', 'current'].forEach(function (k) { if (p.get(k)) keep.set(k, p.get(k)); });
    return (location.pathname + (keep.toString() ? '?' + keep.toString() : '')).slice(0, 300);
  }
  function pageview(extra) {
    extra = extra || {};
    if (!trackingOn()) return;
    var i = ids(), p = params();
    visit.article = extra.article || '';
    var payload = {
      type: 'pv', v: i.v, s: i.s, n: i.n ? 1 : 0, ss: i.ss ? 1 : 0, p: trackPath(),
      pt: document.body.getAttribute('data-page') || '', ti: String(extra.title || document.title || '').slice(0, 200), a: visit.article,
      r: document.referrer || '', u: { source: p.get('utm_source') || '', medium: p.get('utm_medium') || '', campaign: p.get('utm_campaign') || '' },
      tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || ''), lang: navigator.language || '', sw: (window.screen && screen.width) || 0
    };
    fetch(apiUrl('t/'), { method: 'POST', body: JSON.stringify(payload), keepalive: true, headers: { 'Content-Type': 'text/plain' }, credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.data && j.data.id) { visit.id = j.data.id; visit.k = j.data.k; startEngagement(); } })
      .catch(function () { /* analytics must never break the page */ });
  }
  function ping() {
    if (!visit.id || visit.sec <= visit.sent) return;
    visit.sent = visit.sec;
    beacon({ type: 'ping', id: visit.id, k: visit.k, sec: visit.sec });
  }
  function startEngagement() {
    if (visit.timer) return;
    var mark = function () { visit.lastActive = Date.now(); };
    ['scroll', 'mousemove', 'keydown', 'touchstart', 'click'].forEach(function (ev) { window.addEventListener(ev, mark, { passive: true }); });
    visit.timer = setInterval(function () {
      if (document.visibilityState === 'visible' && Date.now() - visit.lastActive < 60000) visit.sec++;
      if (visit.sec > 0 && visit.sec % 45 === 0) ping();
    }, 1000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') ping(); });
    window.addEventListener('pagehide', ping);
  }
  function track(kind, label, article) {
    if (!trackingOn()) return;
    var i = ids();
    beacon({ type: 'ev', v: i.v, s: i.s, k: kind, l: String(label || '').slice(0, 200), a: article || visit.article || '', p: trackPath() });
  }
  function downloadUrl(slug) {
    var i = trackingOn() ? ids(false) : { v: '', s: '' };
    return apiUrl('articles/' + encodeURIComponent(slug) + '/download/') + '?v=' + encodeURIComponent(i.v) + '&s=' + encodeURIComponent(i.s);
  }
  function bindOutbound() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (/^https?:\/\//i.test(href) && a.host !== location.host && a.host.indexOf('api.chandus7.in') === -1) track('outbound', a.host);
    });
  }

  /* ---------------------------------------------------------------- shared UI pieces */
  function articleUrl(slug) { return '/article/' + encodeURIComponent(slug) + '/'; }
  function typeName(a) { return (a.article_type && a.article_type.name) || 'Article'; }
  function articleItem(a, opts) {
    opts = opts || {};
    var issue = a.issue ? '<span class="xsmall muted">' + esc(a.issue.short_label || a.issue.label) + '</span>' : '';
    return '<article class="article-item">' +
      '<div><div class="meta-top"><span class="tag tag-dot">' + esc(typeName(a)) + '</span>' +
      '<span class="badge badge-oa">' + icon('unlock') + 'Open Access</span>' + issue + '</div>' +
      '<h3><a href="' + articleUrl(a.slug) + '">' + esc(a.title) + '</a></h3>' +
      (a.authors ? '<p class="article-authors">' + esc(a.authors) + '</p>' : '') +
      (opts.abstract !== false && a.abstract ? '<p class="article-abstract">' + esc(a.abstract) + '</p>' : '') +
      '<div class="article-meta">' +
      (a.published_on ? '<span>' + icon('calendar') + 'Published ' + esc(fmtDate(a.published_on)) + '</span>' : '') +
      (a.pages ? '<span>pp. ' + esc(a.pages) + '</span>' : '') +
      (a.doi ? '<span class="doi">DOI: <a href="https://doi.org/' + esc(a.doi) + '" target="_blank" rel="noopener noreferrer">' + esc(a.doi) + '</a></span>' : '') +
      '<span>' + icon('eye') + plural(a.views, 'view') + '</span>' +
      (a.has_pdf ? '<span>' + icon('download') + plural(a.downloads, 'download') + '</span>' : '') +
      '</div></div>' +
      '<div class="article-actions"><a class="btn btn-sm btn-outline" href="' + articleUrl(a.slug) + '">' + icon('file-text') + 'Full text</a>' +
      (a.has_pdf ? '<a class="btn btn-sm btn-primary" href="' + esc(downloadUrl(a.slug)) + '" target="_blank" rel="noopener">' + icon('download') + 'PDF</a>' : '') +
      '</div></article>';
  }
  /* Journal cover: the admin's uploaded cover image, or one drawn from the journal settings. */
  function journalCover(opts) {
    opts = opts || {};
    var st = S('settings'), cls = 'jcover' + (opts.cls ? ' ' + opts.cls : '');
    var name = st.journal_name || 'Clinova', full = st.tagline || 'Journal of Clinical & Health Sciences';
    var eic = (site && site.editor_in_chief && site.editor_in_chief.name) || st.editor_in_chief || '';
    var issue = site && site.current_issue;
    var label = 'Cover of ' + name + ', ' + full;
    var custom = safeUrl(st.cover_url, '');
    if (custom) return '<figure class="' + cls + ' jcover-img"><img src="' + esc(custom) + '" alt="' + esc(label) + '" loading="lazy"></figure>';
    var ecg = '<svg class="jc-ecg" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 34 H150 l8 -10 l7 10 h10 l7 -30 l9 52 l8 -34 l6 12 h12 l6 -6 l6 6 H400" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>';
    return '<figure class="' + cls + '" role="img" aria-label="' + esc(label) + '"><div class="jc-page">' +
      '<div class="jc-top"><span>www.clinova.org.in</span><span>' + (st.issn_online ? 'Online ISSN: ' + esc(st.issn_online) : 'Open Access') +
        (st.issn_print ? '<br>Print ISSN: ' + esc(st.issn_print) : '') + '</span></div>' +
      '<div class="jc-title"><strong>' + esc(name) + '</strong><span>' + esc(full) + '</span>' +
        (st.publisher ? '<small>Official publication of ' + esc(st.publisher) + '</small>' : '') + '</div>' +
      '<div class="jc-art">' + ecg + '<span class="jc-logo"><img src="' + esc(logoUrl()) + '" alt=""></span></div>' +
      (issue ? '<div class="jc-issue">' + esc(issue.short_label || issue.label) + '</div>' : '') +
      '<div class="jc-foot"><div class="jc-tags"><span>Open Access</span><span>Peer Reviewed</span><span>Free to Publish</span></div>' +
        (eic ? '<div class="jc-eic"><small>Editor-in-Chief</small><b>' + esc(eic) + '</b></div>' : '') + '</div>' +
      '</div></figure>';
  }

  function issueCover(issue, journal, small) {
    if (!issue) return '';
    return '<div class="issue-cover' + (small ? ' sm' : '') + '">' + (issue.cover_url ? '<img src="' + esc(issue.cover_url) + '" alt="Cover of ' + esc(issue.label) + '" loading="lazy">' :
      '<div class="ic-top">' + esc(journal || 'Clinova') + '<small>' + esc((S('settings').tagline) || '') + '</small></div>' +
      '<div class="ic-bottom"><strong>Volume ' + esc(issue.volume) + ' · Issue ' + esc(issue.number) + '</strong>' + esc(issue.year) + (issue.is_special ? ' · Special Issue' : '') + '</div>') + '</div>';
  }
  function skeletonList(n) {
    var out = '';
    for (var i = 0; i < (n || 4); i++) out += '<div class="article-item"><div><div class="skeleton sk-line" style="width:30%"></div><div class="skeleton sk-title"></div><div class="skeleton sk-line" style="width:55%"></div><div class="skeleton sk-line"></div><div class="skeleton sk-line" style="width:70%"></div></div></div>';
    return out;
  }
  function emptyState(title, text, iconName) {
    return '<div class="empty">' + icon(iconName || 'file-text') + '<h3>' + esc(title) + '</h3>' + (text ? '<p style="margin:0">' + esc(text) + '</p>' : '') + '</div>';
  }
  function errorState(err, retry) {
    return '<div class="empty">' + icon('alert') + '<h3>Could not load this content</h3><p>' + esc((err && err.message) || 'Please try again.') + '</p>' +
      (retry ? '<button class="btn btn-outline btn-sm" type="button" data-retry>' + icon('refresh') + 'Try again</button>' : '') + '</div>';
  }

  /** Update <title>, description and canonical for pages built from API data. */
  function setMeta(m) {
    var name = S('settings').journal_name || 'Clinova';
    if (m.title) document.title = m.title + ' | ' + name;
    function meta(sel, attr, val) {
      if (!val) return;
      var el = document.head.querySelector(sel);
      if (!el) { el = document.createElement('meta'); var parts = /\[(\w+)="([^"]+)"\]/.exec(sel); el.setAttribute(parts[1], parts[2]); document.head.appendChild(el); }
      el.setAttribute(attr, val);
    }
    meta('meta[name="description"]', 'content', m.description && String(m.description).slice(0, 300));
    meta('meta[property="og:title"]', 'content', m.title);
    meta('meta[property="og:description"]', 'content', m.description && String(m.description).slice(0, 300));
    if (m.canonical) {
      var link = document.head.querySelector('link[rel="canonical"]');
      if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
      link.href = m.canonical;
    }
  }

  /** Highlight the TOC link of the section in view. */
  function scrollSpy(tocRoot) {
    var links = $$('a[href^="#"]', tocRoot);
    if (!links.length || !('IntersectionObserver' in window)) return;
    var map = {};
    links.forEach(function (l) { map[decodeURIComponent(l.getAttribute('href').slice(1))] = l; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (l) { l.classList.remove('active'); });
        var l = map[en.target.id]; if (l) l.classList.add('active');
      });
    }, { rootMargin: '-90px 0px -65% 0px' });
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }
  function slugify(text, used) {
    var base = String(text || '').toLowerCase().replace(/&[a-z]+;/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'section';
    used = used || {};
    var id = base, n = 2;
    while (used[id]) id = base + '-' + n++;
    used[id] = 1; return id;
  }
  /** Content is rendered after load, so the browser's own jump to #hash missed it. */
  function jumpToHash() {
    if (!location.hash) return;
    var el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (el) setTimeout(function () { el.scrollIntoView(); }, 30);
  }

  /* ---------------------------------------------------------------- boot */
  window.Clinova = {
    API: API, LOCAL: LOCAL, api: api, upload: upload, download: download, apiUrl: apiUrl, auth: auth, ApiError: ApiError,
    esc: esc, safeUrl: safeUrl, linkAttrs: linkAttrs, isExternal: isExternal, icon: icon,
    fmtDate: fmtDate, fmtDateTime: fmtDateTime, timeAgo: timeAgo, fmtNum: fmtNum, fmtBytes: fmtBytes, plural: plural, initials: initials,
    debounce: debounce, $: $, $$: $$, params: params, setParams: setParams, ready: ready, copyText: copyText,
    toast: toast, modal: modal, confirm: confirmDialog,
    formValues: formValues, showErrors: showErrors, clearErrors: clearErrors, busy: busy, protectForm: protectForm,
    onSite: onSite, section: S, get site() { return site; }, renderShell: function () { if (site) renderShell(site); },
    track: track, pageview: pageview, downloadUrl: downloadUrl, rid: rid,
    articleUrl: articleUrl, articleItem: articleItem, issueCover: issueCover, journalCover: journalCover, skeletonList: skeletonList,
    emptyState: emptyState, errorState: errorState, setMeta: setMeta, typeName: typeName,
    scrollSpy: scrollSpy, slugify: slugify, jumpToHash: jumpToHash
  };

  ready(function () {
    if (document.body.getAttribute('data-shell') !== 'off') loadSite();
    if (document.body.getAttribute('data-pv') !== 'manual') pageview();
    bindOutbound();
    document.addEventListener('clinova:signedout', function () { if (site) renderShell(site); });
  });
})();
