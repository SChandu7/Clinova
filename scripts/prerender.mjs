#!/usr/bin/env node
/*
 * Builds the deployable copy of the site.
 *
 *   node scripts/prerender.mjs --out _site [--strict] [--api https://…/api/clinova/v2/] [--version abc1234]
 *
 * 1. Copies the repository into --out (skipping .git, scripts, docs and other non-public folders).
 * 2. Saves the live journal settings to assets/data/site.json, so a first visit paints at once.
 * 3. Writes /article/<slug>/index.html for every published article, with the title, abstract,
 *    canonical link, Open Graph tags, Google Scholar citation_* tags and JSON-LD already in the HTML.
 * 4. Writes sitemap.xml (static pages, CMS pages, news and articles).
 * 5. Replaces ?v=dev in every HTML file with the build version, so browsers fetch fresh CSS/JS.
 *
 * Without --strict an unreachable API is not fatal: the site is still built, article links keep
 * working through the 404 page fallback, and only the extras above are skipped.
 * Node 18+ (uses the built-in fetch). No dependencies.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://clinova.org.in';
const SKIP = new Set(['.git', '.github', '.claude', 'scripts', 'docs', 'node_modules', '_site', 'README.md', 'package.json', 'package-lock.json']);
const STATIC_PAGES = [
  ['/', 'daily', '1.0'], ['/articles.html', 'daily', '0.9'], ['/issues.html', 'weekly', '0.8'],
  ['/about.html', 'monthly', '0.7'], ['/editorial-board.html', 'monthly', '0.7'], ['/guidelines.html', 'monthly', '0.7'],
  ['/policies.html', 'monthly', '0.6'], ['/news.html', 'weekly', '0.6'], ['/contact.html', 'yearly', '0.5'],
];
const SLUG_RE = /^[A-Za-z0-9_-]{1,200}$/;

/* ---------------------------------------------------------------- args */
function args() {
  const out = { out: '', strict: false, api: process.env.CLINOVA_API || 'https://api.chandus7.in/api/clinova/v2/', version: process.env.BUILD_VERSION || '' };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--out') out.out = a[++i];
    else if (a[i] === '--strict') out.strict = true;
    else if (a[i] === '--api') out.api = a[++i];
    else if (a[i] === '--version') out.version = a[++i];
    else throw new Error('Unknown argument: ' + a[i]);
  }
  if (!out.out) throw new Error('--out <folder> is required (the build never writes into the repository itself)');
  out.out = path.resolve(ROOT, out.out);
  if (out.out === ROOT || !out.out.startsWith(ROOT + path.sep)) throw new Error('--out must be a sub-folder of the repository');
  if (!out.api.endsWith('/')) out.api += '/';
  if (!out.version) {
    try { out.version = execSync('git rev-parse --short=10 HEAD', { cwd: ROOT }).toString().trim(); } catch { out.version = Date.now().toString(36); }
  }
  if (!/^[\w.-]{1,40}$/.test(out.version)) throw new Error('Bad --version');
  return out;
}

/* ---------------------------------------------------------------- helpers */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const xml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
const day = (iso) => (iso ? String(iso).slice(0, 10) : '');

async function getJson(api, route, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(api + route, { headers: { Accept: 'application/json', 'User-Agent': 'clinova-site-build' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(route + ' answered HTTP ' + r.status);
      const j = await r.json();
      if (j && j.ok === false) throw new Error(route + ': ' + (j.error && j.error.message || 'error'));
      return j && 'data' in j ? j.data : j;
    } catch (e) { last = e; await new Promise((res) => setTimeout(res, 1500 * (i + 1))); }
  }
  throw last;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); }
  }));
  return out;
}

async function copyTree(src, dst) {
  await fs.mkdir(dst, { recursive: true });
  for (const ent of await fs.readdir(src, { withFileTypes: true })) {
    if (src === ROOT && SKIP.has(ent.name)) continue;
    if (ent.name.startsWith('.') && ent.name !== '.nojekyll' && ent.name !== '.well-known') continue;
    const s = path.join(src, ent.name), d = path.join(dst, ent.name);
    if (ent.isDirectory()) await copyTree(s, d);
    else if (ent.isFile()) await fs.copyFile(s, d);
  }
}

async function walk(dir, ext, acc = []) {
  for (const ent of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) await walk(p, ext, acc); else if (p.endsWith(ext)) acc.push(p);
  }
  return acc;
}

/* ---------------------------------------------------------------- article page */
const TITLE_RE = /^(dr|prof|professor|mr|mrs|ms|mx|sir)\.?\s+/i;
function splitName(full) {
  let n = String(full || '').trim();
  while (TITLE_RE.test(n)) n = n.replace(TITLE_RE, '');
  const parts = n.split(',')[0].trim().split(/\s+/).filter(Boolean);
  const family = parts.length > 1 ? parts.pop() : (parts[0] || '');
  return { family, given: parts.join(' ') };
}
function authorNames(a) {
  if (Array.isArray(a.author_list) && a.author_list.length) return a.author_list.map((x) => x && x.name).filter(Boolean);
  return String(a.authors || '').split(/\s*(?:,|;|\band\b)\s*/).filter(Boolean);
}

function articleHead(a, st) {
  const url = SITE + '/article/' + a.slug + '/';
  const journal = st.journal_full_name || st.journal_name || 'Clinova';
  const desc = clip(a.meta_description || a.abstract || 'Open-access article published in ' + journal + '.', 300);
  const names = authorNames(a);
  const m = (name, content) => (content ? '<meta name="' + name + '" content="' + esc(content) + '">\n' : '');
  const p = (prop, content) => (content ? '<meta property="' + prop + '" content="' + esc(content) + '">\n' : '');
  const pages = String(a.pages || '').split('-');
  let h = '<link rel="canonical" href="' + esc(url) + '">\n';
  h += p('og:title', a.title) + p('og:description', desc) + p('og:url', url);
  if (a.published_on) h += p('article:published_time', day(a.published_on));
  h += m('twitter:card', 'summary') + m('twitter:title', clip(a.title, 200)) + m('twitter:description', desc);
  // Google Scholar (Highwire Press tags)
  h += m('citation_title', a.title);
  for (const n of names) { const s = splitName(n); h += m('citation_author', s.family + (s.given ? ', ' + s.given : '')); }
  h += m('citation_publication_date', day(a.published_on).replace(/-/g, '/'));
  h += m('citation_journal_title', journal) + m('citation_journal_abbrev', st.abbreviation || st.journal_name) + m('citation_issn', st.issn_online);
  h += m('citation_publisher', st.publisher);
  if (a.issue) h += m('citation_volume', a.issue.volume) + m('citation_issue', a.issue.number);
  h += m('citation_firstpage', pages[0]) + m('citation_lastpage', pages[1]) + m('citation_doi', a.doi);
  if (a.keywords && a.keywords.length) h += m('citation_keywords', a.keywords.join('; '));
  if (a.pdf_url && /^https:\/\//.test(a.pdf_url)) h += m('citation_pdf_url', a.pdf_url);
  h += m('citation_abstract_html_url', url) + m('citation_language', 'en');
  // JSON-LD. Not executed, so the page's script-src policy does not apply; "<" is escaped so it cannot close the tag.
  const ld = {
    '@context': 'https://schema.org', '@type': 'ScholarlyArticle', headline: clip(a.title, 300), name: a.title, url,
    description: desc, datePublished: day(a.published_on) || undefined, dateModified: day(a.updated_at) || undefined,
    author: names.map((n) => ({ '@type': 'Person', name: n })), keywords: (a.keywords || []).join(', ') || undefined,
    isAccessibleForFree: true, license: st.license_url || undefined, inLanguage: 'en',
    identifier: a.doi ? { '@type': 'PropertyValue', propertyID: 'DOI', value: a.doi } : undefined,
    publisher: { '@type': 'Organization', name: st.publisher || journal },
    isPartOf: a.issue ? { '@type': 'PublicationIssue', issueNumber: String(a.issue.number), datePublished: day(a.issue.published_on) || undefined,
      isPartOf: { '@type': ['PublicationVolume', 'Periodical'], volumeNumber: String(a.issue.volume), name: journal, issn: st.issn_online || undefined } }
      : { '@type': 'Periodical', name: journal, issn: st.issn_online || undefined },
  };
  h += '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>\n';
  return { html: h, desc, url };
}

function articleBody(a) {
  // Shown until article.js replaces it; also what crawlers and no-JS readers get.
  const names = authorNames(a);
  const abs = String(a.abstract || '').trim();
  return '\n    <section class="article-head"><div class="wrap">' +
    '<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/articles.html">Articles</a></nav>' +
    '<h1 class="article-title">' + esc(a.title) + '</h1>' +
    (names.length ? '<p class="author-line">' + names.map(esc).join(', ') + '</p>' : '') +
    '<div class="article-facts">' + (a.published_on ? '<span>Published ' + esc(day(a.published_on)) + '</span>' : '') +
    (a.doi ? '<span class="doi">DOI: <a href="https://doi.org/' + esc(a.doi) + '">' + esc(a.doi) + '</a></span>' : '') + '</div>' +
    '</div></section>\n    <section class="section-sm"><div class="wrap wrap-read"><h2>Abstract</h2>' +
    (abs ? abs.split(/\n{2,}|\r\n\r\n/).map((x) => '<p>' + esc(x.trim()) + '</p>').join('') : '<p class="muted">No abstract available.</p>') +
    '</div></section>\n  ';
}

function renderArticle(tpl, a, st) {
  const head = articleHead(a, st);
  let html = tpl
    .replace(/<title>[^<]*<\/title>/, '<title>' + esc(clip(a.title, 120)) + ' | ' + esc(st.journal_name || 'Clinova') + '</title>')
    .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(head.desc) + '">')
    .replace('<!--PRERENDER:HEAD-->', head.html.trimEnd());
  const b0 = html.indexOf('<!--PRERENDER:BODY-->'), b1 = html.indexOf('<!--/PRERENDER:BODY-->');
  if (b0 < 0 || b1 < b0) throw new Error('article.html lost its PRERENDER:BODY markers');
  html = html.slice(0, b0) + articleBody(a) + html.slice(b1 + '<!--/PRERENDER:BODY-->'.length);
  if (!html.includes('citation_title') || !html.includes(esc(a.title).slice(0, 20))) throw new Error('Pre-render check failed for ' + a.slug);
  return html;
}

/* ---------------------------------------------------------------- sitemap */
function sitemap(entries) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries.map((e) => '  <url><loc>' + xml(e.loc) + '</loc>' + (e.lastmod ? '<lastmod>' + xml(e.lastmod) + '</lastmod>' : '') +
      (e.changefreq ? '<changefreq>' + e.changefreq + '</changefreq>' : '') + (e.priority ? '<priority>' + e.priority + '</priority>' : '') + '</url>').join('\n') +
    '\n</urlset>\n';
}

/* ---------------------------------------------------------------- main */
async function main() {
  const opt = args();
  const t0 = Date.now();
  await fs.rm(opt.out, { recursive: true, force: true });
  await copyTree(ROOT, opt.out);
  console.log('Copied site to', path.relative(ROOT, opt.out));

  const today = new Date().toISOString().slice(0, 10);
  const map = STATIC_PAGES.map(([p, changefreq, priority]) => ({ loc: SITE + p, changefreq, priority }));
  let articles = 0;

  try {
    const site = await getJson(opt.api, 'site/');
    const st = (site && site.sections && site.sections.settings) || {};
    await fs.mkdir(path.join(opt.out, 'assets/data'), { recursive: true });
    await fs.writeFile(path.join(opt.out, 'assets/data/site.json'), JSON.stringify({ generated_at: new Date().toISOString(), data: site }));
    console.log('Wrote assets/data/site.json');

    const seen = new Set();
    for (const pg of [...((site && site.nav_pages) || []), ...((site && site.footer_pages) || [])]) {
      if (!pg || !SLUG_RE.test(pg.slug || '') || seen.has(pg.slug)) continue;
      seen.add(pg.slug);
      map.push({ loc: SITE + '/page.html?slug=' + pg.slug, lastmod: day(pg.updated_at), changefreq: 'monthly', priority: '0.5' });
    }
    for (const n of (site && site.news) || []) {
      if (n && SLUG_RE.test(n.slug || '')) map.push({ loc: SITE + '/news.html?slug=' + n.slug, lastmod: day(n.published_on), changefreq: 'monthly', priority: '0.4' });
    }

    // every published article (the list endpoint pages at 50)
    const cards = [];
    for (let page = 1, pages = 1; page <= pages && page <= 200; page++) {
      const d = await getJson(opt.api, 'articles/?page_size=50&page=' + page);
      pages = d.pages || 1;
      cards.push(...(d.results || []));
    }
    const tpl = await fs.readFile(path.join(ROOT, 'article.html'), 'utf8');
    const valid = cards.filter((c) => c && SLUG_RE.test(c.slug || ''));
    const done = [];
    await mapLimit(valid, 4, async (c) => {
      const a = await getJson(opt.api, 'articles/' + c.slug + '/');
      const dir = path.join(opt.out, 'article', a.slug);
      if (!SLUG_RE.test(a.slug || '') || !dir.startsWith(path.join(opt.out, 'article') + path.sep)) return;
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, 'index.html'), renderArticle(tpl, a, st));
      done.push({ loc: SITE + '/article/' + a.slug + '/', lastmod: day(a.updated_at || a.published_on), changefreq: 'monthly', priority: '0.8', date: a.published_on || '' });
    });
    done.sort((x, y) => (y.date > x.date ? 1 : y.date < x.date ? -1 : x.loc < y.loc ? -1 : 1));
    map.push(...done.map(({ date, ...e }) => e));
    articles = done.length;
    console.log('Pre-rendered', articles, 'article page(s)');
  } catch (e) {
    if (opt.strict) throw e;
    console.warn('::warning::API not reachable, building without live data:', e.message);
  }

  map[0].lastmod = today;
  await fs.writeFile(path.join(opt.out, 'sitemap.xml'), sitemap(map));
  console.log('Wrote sitemap.xml with', map.length, 'URL(s)');

  let n = 0;
  for (const f of await walk(opt.out, '.html')) {
    const s = await fs.readFile(f, 'utf8');
    const r = s.replace(/\?v=dev\b/g, '?v=' + opt.version);
    if (r !== s) { await fs.writeFile(f, r); n++; }
  }
  console.log('Stamped version', opt.version, 'into', n, 'HTML file(s)');
  console.log('Done in', ((Date.now() - t0) / 1000).toFixed(1) + 's');
}

main().catch((e) => { console.error('::error::' + (e && e.message || e)); process.exit(1); });
