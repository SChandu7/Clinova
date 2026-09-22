// ============================================================
//  Clinova – main.js
//  Navigation, search, toasts, article detail, shared utils
// ============================================================

/* ---- Mobile nav ---- */
const mobileToggle = document.getElementById('mobile-menu-toggle');
const mobileClose  = document.getElementById('mobile-menu-close');
const mainNav      = document.getElementById('main-nav');
const navOverlay   = document.getElementById('nav-overlay');

function openNav() {
  mainNav && mainNav.classList.add('is-open');
  navOverlay && navOverlay.classList.add('is-visible');
  document.body.style.overflow = 'hidden';
}
function closeNav() {
  mainNav && mainNav.classList.remove('is-open');
  navOverlay && navOverlay.classList.remove('is-visible');
  document.body.style.overflow = '';
}
mobileToggle && mobileToggle.addEventListener('click', openNav);
mobileClose  && mobileClose.addEventListener('click', closeNav);
navOverlay   && navOverlay.addEventListener('click', closeNav);

/* Show mobile search bar */
const mobileSearchBar = document.querySelector('.mobile-search-bar');
function checkMobileSearchBar() {
  if (mobileSearchBar) {
    mobileSearchBar.style.display = window.innerWidth <= 880 ? 'block' : 'none';
  }
}
window.addEventListener('resize', checkMobileSearchBar);
checkMobileSearchBar();

/* ---- Search ---- */
function handleSearch(e) {
  e.preventDefault();
  const q = e.target.querySelector('input').value.trim();
  if (q) window.location.href = 'articles.html?q=' + encodeURIComponent(q);
}

/* ---- Toast system ---- */
let toastTimer = null;
function showToast(title, msg, type = 'success') {
  const container = document.getElementById('toast-container') ||
    (() => { const d = document.createElement('div'); d.id = 'toast-container'; document.body.appendChild(d); return d; })();
  const old = container.querySelector('.toast');
  old && old.remove();

  const toast = document.createElement('div');
  toast.className = 'toast' + (type === 'error' ? ' is-error' : '');
  toast.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="flex-shrink:0;color:${type==='error'?'var(--danger)':'var(--success)'}">
      ${type==='error'
        ? '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>'
        : '<polyline points="20 6 9 17 4 12"/>'}
    </svg>
    <div><strong>${title}</strong><span>${msg}</span></div>`;
  container.appendChild(toast);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.remove(), 4200);
}
window.showToast = showToast;

/* ---- Footer year ---- */
document.querySelectorAll('#footer-year, #footer-year2').forEach(el => {
  el.textContent = new Date().getFullYear();
});

/* ---- Scope tab filter (homepage) ---- */
document.querySelectorAll('.scope-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.scope-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const cat = tab.dataset.cat;
    filterHomeArticles(cat);
  });
});

function filterHomeArticles(cat) {
  const list = document.getElementById('home-articles-list');
  if (!list) return;
  const cards = list.querySelectorAll('.article-card');
  cards.forEach(card => {
    const show = cat === 'all' || card.dataset.cat === cat;
    card.style.display = show ? '' : 'none';
  });
}

/* ---- Render home articles ---- */
function renderHomeArticles() {
  const list = document.getElementById('home-articles-list');
  if (!list) return;

  fetch('https://api.chandus7.in/api/clinova/articles/')
    .then(r => r.json())
    .then(json => {
      if (!json.success || !json.data.articles.length) {
        list.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:40px 0;">No articles published yet.</p>';
        return;
      }
      list.innerHTML = json.data.articles.slice(0, 5).map(a => buildArticleCard(a, false)).join('');
    })
    .catch(() => {
      list.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:40px 0;">Could not load articles.</p>';
    });
}

/* ---- Build article card (used on homepage and articles page) ---- */
function buildArticleCard(a) {
  const cat      = typeof a.category === 'object' ? a.category?.slug  : (a.category  || 'medical');
  const catLabel = typeof a.category === 'object' ? a.category?.label : (a.categoryLabel || 'Medical');
  const id       = a.article_id || a.id;
  const articleType = a.article_type || a.type || 'Original Article';
  const typeClass   = ({
    'Original Article':        'research',
    'Review Article':          'review',
    'Case Report':             'case',
    'Technical Communication': 'research',
    'Editorial':               'editorial',
    'Conference Abstract':     'editorial',
  })[articleType] || 'research';
  return `
  <div class="article-card" data-cat="${cat}">
    <div class="article-thumb">
      <svg viewBox="0 0 200 150" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="200" height="150" fill="#FAF1F2"/>
        <rect x="30" y="30" width="140" height="8" rx="4" fill="#C9A961" opacity=".4"/>
        <rect x="30" y="48" width="100" height="6" rx="3" fill="#7A1F2B" opacity=".2"/>
        <rect x="30" y="62" width="120" height="4" rx="2" fill="#7A1F2B" opacity=".12"/>
        <rect x="30" y="72" width="110" height="4" rx="2" fill="#7A1F2B" opacity=".12"/>
        <rect x="30" y="82" width="130" height="4" rx="2" fill="#7A1F2B" opacity=".12"/>
      </svg>
    </div>
    <div class="article-content">
      <div class="article-type ${typeClass}">${articleType} · ${catLabel}</div>
      <h3 class="article-title">
        <a href="#" onclick="openArticle('${id}');return false;">${a.title}</a>
      </h3>
      <p class="article-authors">${a.authors}</p>
      <div class="article-meta">
        <span class="article-doi">${a.doi || ''}</span>
        <span class="article-citations"><strong>${a.citations || 0}</strong> citations</span>
      </div>
      <div class="article-links">
        <a href="#" onclick="openArticle('${id}');return false;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          Read Abstract
        </a>
      </div>
    </div>
  </div>`;
}

function openArticle(id) {
  // Try local array first, then fetch from API
  const local = (window.CLINOVA_ARTICLES || []).find(a => a.id === id || a.article_id === id);
  if (local) {
    _showArticleDetail(local);
    return;
  }
  // Fetch from backend
  fetch(`https://api.chandus7.in/api/clinova/articles/${id}/`)
    .then(r => r.json())
    .then(json => {
      if (json.success) _showArticleDetail(json.data);
    })
    .catch(() => showToast('Error', 'Could not load article.', 'error'));
}
window.openArticle = openArticle;

function _showArticleDetail(a) {
  const listView   = document.getElementById('articles-list-view');
  const detailView = document.getElementById('article-detail');
  const pageHero   = document.getElementById('page-hero-articles');

  if (listView && detailView) {
    listView.style.display   = 'none';
    detailView.style.display = 'block';
    if (pageHero) pageHero.style.display = 'none';
    populateArticleDetail(a);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    window.location.href = 'articles.html?id=' + encodeURIComponent(a.article_id || a.id);
  }
}

/* Map short DB codes → human display names for article type */
const ARTICLE_TYPE_LABELS = {
  'original':               'Original Article',
  'original article':       'Original Article',
  'review':                 'Review Article',
  'review article':         'Review Article',
  'case':                   'Case Report',
  'case report':            'Case Report',
  'technical':              'Technical Communication',
  'technical communication':'Technical Communication',
  'editorial':              'Editorial',
  'conference':             'Conference Abstract',
  'conference abstract':    'Conference Abstract',
};
function resolveArticleType(raw) {
  if (!raw) return '—';
  return ARTICLE_TYPE_LABELS[raw.toLowerCase()] || raw;
}

function populateArticleDetail(a) {
  const catLabel   = typeof a.category === 'object' ? a.category?.label : (a.categoryLabel || '—');
  const articleType = resolveArticleType(a.article_type || a.type);

  setText('det-title',    a.title);
  setText('det-authors',  a.authors);
  setText('det-doi',      a.doi || 'Pending assignment');
  setText('det-vol',      a.volume || a.issue || '—');
  setText('det-date',     a.pub_date || a.date || '—');
  setText('det-cat',      catLabel);
  setText('det-abstract', a.abstract);
  setText('det-type',     articleType);
  setText('det-type2',    articleType);
  setText('det-vol2',     a.volume || '—');
  setText('det-year2',    a.pub_year || a.year || '—');
  setText('det-cites',    a.citations != null ? a.citations : 0);
  setText('det-views',    (a.views || 0).toLocaleString());

  const kw = document.getElementById('det-keywords');
  if (kw) {
    const kwList = Array.isArray(a.keywords)
      ? a.keywords
      : (a.keywords || '').split(',').map(k => k.trim()).filter(Boolean);
    kw.innerHTML = kwList.map(k => `<span class="keyword">${k}</span>`).join('');
  }

  const cite = document.getElementById('det-cite-text');
  if (cite) cite.textContent = `${a.authors}. "${a.title}." Clinova Research Journal, ${a.pub_date || ''}. DOI: ${a.doi || 'Pending'}`;

  // Resolve uploaded file URL — try every field name the backend may use,
  // then fall back to the files[] array (manuscript category first, then any file)
  let fileUrl = a.pdf_file || a.file_url || a.manuscript_url || a.fileUrl || null;
  if (!fileUrl && Array.isArray(a.files) && a.files.length) {
    const manuscript = a.files.find(f => f.file_category === 'manuscript') || a.files[0];
    fileUrl = manuscript?.file_url || manuscript?.url || null;
  }

  const pdfFrame  = document.getElementById('det-pdf-frame');
  const pdfBtn    = document.getElementById('det-pdf-btn');
  const doiIsReal = a.doi && !a.doi.startsWith('10.xxxx');

  // Collect every uploaded file — direct field first, then files array
  const allFiles = [];
  const directUrl = a.pdf_file || a.file_url || a.manuscript_url || a.fileUrl || null;
  if (directUrl) allFiles.push({ file_url: directUrl, original_name: 'Document', file_category: 'manuscript' });
  if (Array.isArray(a.files) && a.files.length) {
    a.files.forEach(f => { if (f.file_url || f.url) allFiles.push(f); });
  }

  if (pdfFrame) {
    if (allFiles.length) {
      pdfFrame.innerHTML = buildFileViewerHTML(allFiles);
      const firstUrl = allFiles[0].file_url || allFiles[0].url;
      if (pdfBtn) { pdfBtn.href = firstUrl; pdfBtn.removeAttribute('target'); }
    } else {
      const msg = doiIsReal
        ? 'Full text available via DOI. Contact editorial office for access.'
        : 'Document will appear here once uploaded by the author.';
      pdfFrame.innerHTML = `
        <div class="pdf-fallback">
          <div style="color:var(--text-muted);margin-bottom:16px;">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
          </div>
          <h3 style="color:var(--text-secondary);">Document Preview</h3>
          <p style="color:var(--text-muted);margin-bottom:18px;">${msg}</p>
          ${doiIsReal ? `<a href="https://doi.org/${a.doi}" target="_blank" class="btn btn-primary">View via DOI</a>` : ''}
        </div>`;
      if (pdfBtn && doiIsReal) { pdfBtn.href = `https://doi.org/${a.doi}`; pdfBtn.setAttribute('target', '_blank'); }
    }
  }
}

/* ---- Multi-file viewer: PDF, DOCX, images, other ---- */
function buildFileViewerHTML(files) {
  const IMG_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'];
  const DOC_EXTS = ['pdf', 'doc', 'docx'];

  function ext(f) { return (f.original_name || f.name || '').split('.').pop().toLowerCase(); }

  const docs   = files.filter(f => DOC_EXTS.includes(ext(f)));
  const images = files.filter(f => IMG_EXTS.includes(ext(f)));
  const others = files.filter(f => !DOC_EXTS.includes(ext(f)) && !IMG_EXTS.includes(ext(f)));

  const fileIcon = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`;
  const dlIcon   = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;

  let html = '';

  docs.forEach(f => {
    const url  = f.file_url || f.url;
    const name = f.original_name || f.name || 'Document';
    const e    = ext(f);
    const viewerSrc = e === 'pdf'
      ? url
      : `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`;

    html += `
      <div style="margin-bottom:24px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;background:var(--bg-alt);border:1px solid var(--border);border-radius:var(--radius);margin-bottom:8px;flex-wrap:wrap;">
          <span style="display:flex;align-items:center;gap:8px;font-size:.88rem;font-weight:600;color:var(--text);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${fileIcon}${name}</span>
          <a href="${url}" download="${name}" target="_blank" rel="noopener"
             style="display:inline-flex;align-items:center;gap:5px;padding:5px 12px;border:1px solid var(--border-dark);border-radius:var(--radius);font-size:.78rem;font-weight:600;color:var(--text);text-decoration:none;white-space:nowrap;background:var(--bg);">
            ${dlIcon} Download
          </a>
        </div>
        <iframe src="${viewerSrc}" title="${name}"
          style="width:100%;height:640px;border:1px solid var(--border);border-radius:var(--radius);display:block;"
          allowfullscreen loading="lazy"></iframe>
      </div>`;
  });

  if (images.length) {
    html += `
      <div style="margin-bottom:24px;">
        <p style="font-size:.75rem;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:var(--text-muted);margin-bottom:12px;">Figures &amp; Images</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px;">
          ${images.map(f => {
            const url  = f.file_url || f.url;
            const name = f.original_name || f.name || 'Image';
            return `<div style="border:1px solid var(--border);border-radius:var(--radius);overflow:hidden;background:var(--bg-alt);">
              <a href="${url}" target="_blank" rel="noopener">
                <img src="${url}" alt="${name}" loading="lazy"
                  style="width:100%;display:block;object-fit:contain;max-height:200px;background:#fff;"/>
              </a>
              <div style="padding:6px 10px;font-size:.72rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${name}">${name}</div>
            </div>`;
          }).join('')}
        </div>
      </div>`;
  }

  if (others.length) {
    html += `
      <div style="margin-bottom:16px;">
        <p style="font-size:.75rem;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:var(--text-muted);margin-bottom:10px;">Additional Files</p>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${others.map(f => {
            const url  = f.file_url || f.url;
            const name = f.original_name || f.name || 'File';
            return `<a href="${url}" download="${name}" target="_blank" rel="noopener"
              style="display:inline-flex;align-items:center;gap:8px;padding:10px 14px;background:var(--bg-alt);border:1px solid var(--border);border-radius:var(--radius);font-size:.86rem;color:var(--text);text-decoration:none;">
              ${fileIcon}${name}
            </a>`;
          }).join('')}
        </div>
      </div>`;
  }

  return html || '<p style="color:var(--text-muted);padding:20px 0;text-align:center;">No viewable files attached.</p>';
}

function closeArticleDetail() {
  const listView   = document.getElementById('articles-list-view');
  const detailView = document.getElementById('article-detail');
  const pageHero   = document.getElementById('page-hero-articles');
  if (listView)   listView.style.display   = 'block';
  if (detailView) detailView.style.display = 'none';
  if (pageHero)   pageHero.style.display   = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
window.closeArticleDetail = closeArticleDetail;



function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val || '—';
}

function copyCitation() {
  const el = document.getElementById('det-cite-text');
  if (!el) return;
  navigator.clipboard.writeText(el.textContent)
    .then(() => showToast('Copied!', 'Citation copied to clipboard.', 'success'))
    .catch(() => showToast('Error', 'Could not copy. Please copy manually.', 'error'));
}
window.copyCitation = copyCitation;

/* ---- Handle ?id= or ?q= on page load (articles.html) ---- */
document.addEventListener('DOMContentLoaded', () => {
  renderHomeArticles();

  // Update stats counter
  const statTotal = document.getElementById('stat-total');
  const ctaStat   = document.getElementById('cta-stat1');
fetch('https://api.chandus7.in/api/clinova/stats/')
  .then(r => r.json())
  .then(json => {
    if (json.success) {
      if (statTotal) statTotal.textContent = json.data.total_articles;
      if (ctaStat)   ctaStat.textContent   = json.data.total_articles;
    }
  });

  // Parse URL params for articles.html
  const params = new URLSearchParams(window.location.search);
  const idParam = params.get('id');
  const qParam  = params.get('q');

  if (idParam) {
    // Slight delay so articles.js can render the list first
    setTimeout(() => openArticle(decodeURIComponent(idParam)), 80);
  }
  if (qParam) {
    const searchInput = document.getElementById('article-search');
    if (searchInput) {
      searchInput.value = decodeURIComponent(qParam);
      // Trigger filter
      if (typeof applyFilters === 'function') applyFilters();
    }
  }

  // Auth state - update header link
  updateAuthHeader();
});

/* ---- Auth state ---- */
function getSession() {
  try { return JSON.parse(localStorage.getItem('clinova_session')); } catch { return null; }
}
function updateAuthHeader() {
  const session = getSession();
  const area = document.getElementById('header-auth-area');
  const topbarLink = document.getElementById('topbar-auth-link');
  if (!area) return;
  if (session) {
    const initials = ((session.firstName || '?')[0] + (session.lastName || '?')[0]).toUpperCase();
    area.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;">
        <a href="dashboard.html" style="display:flex;align-items:center;gap:8px;text-decoration:none;color:var(--text);">
          <div style="width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--primary-darker));color:var(--gold-light);display:grid;place-items:center;font-weight:700;font-size:.85rem;border:2px solid var(--gold);">${initials}</div>
          <span style="font-size:.88rem;font-weight:600;color:var(--primary-darker);">${session.firstName}</span>
        </a>
      </div>`;
    if (topbarLink) { topbarLink.textContent = 'My Dashboard'; topbarLink.href = 'dashboard.html'; }
  }
}
window.getSession = getSession;
window.updateAuthHeader = updateAuthHeader;
