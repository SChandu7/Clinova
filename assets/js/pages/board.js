/* Editorial board */
(function () {
  'use strict';
  var C = window.Clinova, esc = C.esc, icon = C.icon;

  function member(m, lead) {
    var links = [];
    if (m.email) links.push('<a href="mailto:' + esc(m.email) + '">' + icon('mail', 'xs') + ' Email</a>');
    if (/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(m.orcid || '')) links.push('<a class="orcid-link" href="https://orcid.org/' + esc(m.orcid) + '" target="_blank" rel="noopener noreferrer">' + icon('orcid', 'xs') + ' ORCID</a>');
    if (m.profile_url) links.push('<a ' + C.linkAttrs(m.profile_url) + '>' + icon('external', 'xs') + ' Profile</a>');
    var place = [m.affiliation, m.country].filter(Boolean).join(', ');
    return '<article class="member' + (lead ? ' member-lead' : '') + '">' +
      '<div class="member-photo">' + (m.photo_url ? '<img src="' + esc(m.photo_url) + '" alt="Photo of ' + esc(m.name) + '" loading="lazy">' : esc(C.initials(m.name))) + '</div>' +
      '<div><h3>' + esc(m.name) + '</h3>' + (m.designation ? '<div class="role">' + esc(m.designation) + '</div>' : '') +
      (m.qualifications ? '<div class="quals">' + esc(m.qualifications) + '</div>' : '') +
      (place ? '<p class="aff">' + icon('building', 'xs') + ' ' + esc(place) + '</p>' : '') +
      (m.bio ? '<p class="small" style="margin:10px 0 0;color:var(--text-secondary)">' + esc(m.bio) + '</p>' : '') +
      (links.length ? '<div class="links">' + links.join('') + '</div>' : '') + '</div></article>';
  }

  function load() {
    var root = C.$('#board-root');
    C.api('editorial-board/').then(function (groups) {
      if (!groups.length) { root.innerHTML = C.emptyState('The editorial board is being finalised', 'Member details will be published here shortly.', 'users'); return; }
      root.innerHTML = groups.map(function (g) {
        var lead = g.group === 'chief';
        return '<section style="margin-bottom:44px"><div class="section-head" style="margin-bottom:20px"><div><span class="eyebrow">' + esc(C.plural(g.members.length, 'member')) + '</span><h2>' + esc(g.label) + '</h2></div></div>' +
          '<div class="grid ' + (lead ? '' : 'grid-2') + '">' + g.members.map(function (m) { return member(m, lead); }).join('') + '</div></section>';
      }).join('') +
        '<section class="card box-gold" style="display:flex;gap:20px;align-items:center;justify-content:space-between;flex-wrap:wrap">' +
        '<div><h2 style="font-size:1.35rem;margin:0 0 6px">Join our reviewer community</h2><p class="muted" style="margin:0">Clinicians and researchers interested in reviewing for Clinova are welcome to write to the editorial office.</p></div>' +
        '<a class="btn btn-primary" href="/contact.html">' + icon('mail') + 'Contact the editorial office</a></section>';
    }).catch(function (e) {
      root.innerHTML = C.errorState(e, true);
      var b = root.querySelector('[data-retry]'); if (b) b.addEventListener('click', load);
    });
  }
  C.ready(load);
})();
