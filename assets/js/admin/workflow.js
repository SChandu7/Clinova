/* Clinova admin — editorial workflow: dashboard, submissions, authors, messages. */
(function () {
  'use strict';
  var C = window.Clinova, Ad = window.Admin, esc = C.esc, icon = C.icon, $ = C.$, $$ = C.$$;
  var A = Ad.A;

  /* =============================================================== dashboard */
  Ad.route('', 'dashboard', function (ctx) {
    return A('dashboard/').then(function (d) {
      if (!ctx.alive()) return;
      var c = d.counts || {}, w = d.week || {}, me = Ad.me() || {};
      var h = new Date().getHours();
      var first = String(me.name || '').replace(/^(dr|prof)\.?\s+/i, '').split(/\s+/)[0];
      var kpi = function (label, value, sub, href, maroon) {
        return '<div class="kpi' + (maroon ? ' maroon' : '') + '">' + (href ? '<a class="kpi-link" href="' + href + '" aria-label="' + esc(label) + '"></a>' : '') +
          '<div class="kpi-label">' + esc(label) + '</div><div class="kpi-value">' + C.fmtNum(value) + '</div><div class="kpi-sub">' + sub + '</div></div>';
      };
      var months = d.submissions_per_month || [], max = Math.max.apply(null, months.map(function (m) { return m.count; }).concat([1]));
      var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      var bs = d.by_status || {};
      var pipeline = ['submitted', 'screening', 'under_review', 'revision_requested', 'revised', 'accepted', 'published', 'rejected', 'withdrawn'];
      var alerts = '';
      if (c.emails_failed) alerts += '<div class="callout-warn" style="margin-bottom:16px">' + icon('alert') + '<div><strong>' + C.plural(c.emails_failed, 'email') + ' could not be sent in the last 7 days.</strong> Check the mail settings on the server, then <a href="#/emails?tab=log&status=failed">review the failed emails</a>.</div></div>';
      if (c.legacy) alerts += '<div class="alert alert-info" style="margin-bottom:16px">' + icon('info') + '<div>' + C.plural(c.legacy, 'record') + ' were imported from the previous website (marked “Imported”). Review them in Submissions and Authors, or remove them all from <a href="#/settings">Settings</a>.</div></div>';

      ctx.el.innerHTML = Ad.head((h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + (first ? ', ' + first : ''),
        d.needs_action ? '<strong>' + C.plural(d.needs_action, 'manuscript') + '</strong> waiting for an editorial decision.' : 'No manuscripts are waiting for you. Everything is up to date.',
        '<a class="btn btn-ghost" href="/track/" target="_blank" rel="noopener">' + icon('chart') + 'Visitor analytics</a><a class="btn btn-primary" href="#/submissions?status=action">' + icon('inbox') + 'Open the review queue</a>') +
        alerts +
        '<div class="kpis">' +
        kpi('Needs a decision', d.needs_action, 'Submitted, screening or revised', '#/submissions?status=action', true) +
        kpi('Manuscripts received', c.submissions, C.plural(c.drafts || 0, 'draft') + ' still being written', '#/submissions') +
        kpi('Published articles', c.articles, (c.articles_hidden ? C.fmtNum(c.articles_hidden) + ' hidden' : 'All visible') + ' · ' + C.plural(c.issues || 0, 'issue'), '#/articles') +
        kpi('Registered authors', c.authors, C.fmtNum(c.board || 0) + ' on the editorial board', '#/authors') +
        kpi('Visitors · 7 days', w.visitors, C.fmtNum(w.pageviews) + ' page views', '/track/') +
        kpi('New messages', c.messages_new, 'From the contact form', '#/messages') +
        '</div>' +
        '<div class="dash-grid"><div>' +
        '<div class="panel"><div class="panel-head"><h2>Manuscripts received</h2><span class="small muted">Last 12 months</span></div><div class="panel-body">' +
        '<div class="bars" role="img" aria-label="Manuscripts received per month">' + months.map(function (m) {
          var parts = m.month.split('-');
          return '<div class="b' + (m.count ? '' : ' zero') + '" title="' + esc(MON[+parts[1] - 1] + ' ' + parts[0] + ': ' + m.count) + '"><em>' + (m.count || '') + '</em><i style="height:' + Math.max(2, Math.round(m.count / max * 150)) + 'px"></i><span>' + MON[+parts[1] - 1] + '</span></div>';
        }).join('') + '</div></div></div>' +
        '<div class="panel"><div class="panel-head"><h2>Latest manuscripts</h2><a class="small" href="#/submissions">View all</a></div>' +
        ((d.recent_submissions || []).length ? '<div class="table-scroll"><table class="table"><thead><tr><th>Manuscript</th><th>Author</th><th>Status</th><th class="nowrap">Updated</th></tr></thead><tbody>' +
          d.recent_submissions.map(function (s) {
            return '<tr class="clickable" data-go="submissions/' + esc(s.submission_id) + '"><td class="t-title"><span class="mono small muted">' + esc(s.submission_id) + '</span><a href="#/submissions/' + esc(s.submission_id) + '">' + esc(s.title || 'Untitled manuscript') + '</a></td>' +
              '<td>' + esc(s.author ? s.author.full_name : s.author_line || '—') + '</td><td>' + Ad.badge(s.status, s.status_label) + '</td><td class="nowrap">' + Ad.ago(s.updated_at) + '</td></tr>';
          }).join('') + '</tbody></table></div>' : Ad.empty('No manuscripts yet', 'New submissions from the author portal appear here.')) + '</div>' +
        '<div class="panel"><div class="panel-head"><h2>Most read articles</h2><a class="small" href="#/articles">All articles</a></div>' +
        ((d.top_articles || []).length ? '<div class="table-scroll"><table class="table"><thead><tr><th>Article</th><th class="num">Views</th>' + (d.top_articles[0].downloads != null ? '<th class="num">PDF</th>' : '') + '</tr></thead><tbody>' + d.top_articles.map(function (a) {
          return '<tr><td class="t-title"><a href="' + esc(C.articleUrl(a.slug)) + '" target="_blank" rel="noopener">' + esc(a.title) + '</a></td><td class="num">' + C.fmtNum(a.views || 0) + '</td>' + (a.downloads != null ? '<td class="num">' + C.fmtNum(a.downloads) + '</td>' : '') + '</tr>';
        }).join('') + '</tbody></table></div>' : Ad.empty('No published articles yet', 'Read counts appear once articles are published.')) + '</div>' +
        '</div><div>' +
        '<div class="panel"><div class="panel-head"><h3>Pipeline</h3></div><div class="panel-body" style="padding-top:6px;padding-bottom:6px"><ul class="stat-list">' +
        pipeline.map(function (k) { return '<li><a href="#/submissions?status=' + k + '">' + esc(Ad.STATUS_LABEL[k]) + '</a><strong>' + C.fmtNum(bs[k] || 0) + '</strong></li>'; }).join('') + '</ul></div></div>' +
        '<div class="panel"><div class="panel-head"><h3>Website · last 7 days</h3><a class="small" href="/track/" target="_blank" rel="noopener">Details</a></div><div class="panel-body" style="padding-top:6px;padding-bottom:6px"><ul class="stat-list">' +
        [['Visitors', w.visitors], ['Page views', w.pageviews], ['Article views', w.article_views], ['PDF downloads', w.downloads], ['Searches', w.searches], ['New author accounts', w.registrations], ['Manuscripts submitted', w.submissions_completed]]
          .map(function (r) { return '<li><span>' + r[0] + '</span><strong>' + C.fmtNum(r[1] || 0) + '</strong></li>'; }).join('') + '</ul></div></div>' +
        '<div class="panel"><div class="panel-head"><h3>Messages</h3><a class="small" href="#/messages">Inbox</a></div><div class="panel-body" style="padding-top:4px;padding-bottom:4px">' +
        ((d.recent_messages || []).length ? '<ul class="feed">' + d.recent_messages.map(function (m) {
          return '<li><span class="dot" style="' + (m.status === 'new' ? '' : 'background:var(--border-dark)') + '"></span><div style="min-width:0"><a href="#/messages?open=' + m.id + '"><strong>' + esc(m.name) + '</strong></a><div class="small muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(m.subject) + '</div></div><span class="when">' + esc(C.timeAgo(m.created_at)) + '</span></li>';
        }).join('') + '</ul>' : '<p class="muted small">No messages yet.</p>') + '</div></div>' +
        '<div class="panel"><div class="panel-head"><h3>Recent activity</h3><a class="small" href="#/activity">Full log</a></div><div class="panel-body" style="padding-top:4px;padding-bottom:4px"><ul class="feed">' +
        (d.recent_activity || []).map(function (a) { return '<li><span class="dot"></span><div><strong>' + esc(actionLabel(a.action)) + '</strong> <span class="muted">' + esc(a.target || '') + '</span></div><span class="when">' + esc(C.timeAgo(a.created_at)) + '</span></li>'; }).join('') + '</ul></div></div>' +
        '</div></div>';
      ctx.el.addEventListener('click', function (e) { var tr = e.target.closest('tr[data-go]'); if (tr && !e.target.closest('a')) Ad.go(tr.getAttribute('data-go')); });
    });
  });

  var ACTIONS = {
    'auth.login': 'Signed in', 'auth.logout': 'Signed out', 'auth.failed': 'Failed sign-in', 'auth.password': 'Password changed', 'auth.profile': 'Profile updated',
    'auth.logout_others': 'Signed out other sessions', 'auth.revoke': 'Session ended',
    'submission.status': 'Status changed', 'submission.note': 'Note added', 'submission.edit': 'Manuscript edited', 'submission.publish': 'Article published',
    'submission.file_upload': 'File uploaded', 'submission.file_download': 'File downloaded', 'submission.file_delete': 'File deleted', 'submission.delete': 'Manuscript deleted', 'submission.export': 'Manuscripts exported',
    'article.create': 'Article created', 'article.update': 'Article updated', 'article.delete': 'Article deleted',
    'content.update': 'Website content updated', 'content.restore': 'Website content restored', 'media.upload': 'Image uploaded', 'media.delete': 'Media deleted',
    'author.update': 'Author updated', 'author.delete': 'Author deleted', 'author.reset_link': 'Password reset sent', 'author.temp_password': 'Temporary password set', 'author.export': 'Authors exported',
    'message.reply': 'Message answered', 'message.delete': 'Message deleted', 'email_template.update': 'Email template edited', 'email_template.reset': 'Email template reset',
    'settings.track_passcode': 'Analytics passcode changed', 'legacy.purge': 'Imported records removed', 'editorial.reorder': 'Editorial board reordered'
  };
  function actionLabel(a) {
    if (ACTIONS[a]) return ACTIONS[a];
    var p = String(a || '').split('.');
    return (p[0] || '').replace(/_/g, ' ').replace(/^./, function (x) { return x.toUpperCase(); }) + (p[1] ? ' ' + p[1].replace(/_/g, ' ') : '');
  }
  Ad.actionLabel = actionLabel;

  /* =============================================================== submissions list */
  var SUB_TABS = [
    ['', 'All'], ['action', 'Needs decision'], ['active', 'In progress'], ['under_review', 'Under review'], ['revision_requested', 'Revision requested'],
    ['accepted', 'Accepted'], ['published', 'Published'], ['rejected', 'Not accepted'], ['withdrawn', 'Withdrawn'], ['draft', 'Drafts']
  ];
  Ad.route('submissions', 'submissions', function (ctx) {
    var st = { status: ctx.query.get('status') || '', q: ctx.query.get('q') || '', page: +(ctx.query.get('page') || 1), sort: ctx.query.get('sort') || '', legacy: ctx.query.get('legacy') || '' };
    ctx.el.innerHTML = Ad.head('Submissions', 'Every manuscript received through the author portal. Open one to screen it, send decisions, message the author and publish it.',
      '<button class="btn btn-ghost" type="button" data-export>' + icon('download') + 'Export CSV</button>') +
      '<div class="tabs" role="tablist" data-tabs></div>' +
      '<div class="toolbar">' + Ad.searchBox(st.q, 'Search by ID, title, author, email or keyword') +
      Ad.selectHtml('sort', [['', 'Recently updated'], ['-submitted_at', 'Newest submitted'], ['submitted_at', 'Oldest submitted'], ['title', 'Title A–Z'], ['status', 'Status']], st.sort, ' aria-label="Sort"') +
      Ad.selectHtml('legacy', [['', 'All records'], ['0', 'New website only'], ['1', 'Imported from old website']], st.legacy, ' aria-label="Source"') + '</div>' +
      '<div class="panel"><div data-list></div></div>';
    var list = $('[data-list]', ctx.el), tabs = $('[data-tabs]', ctx.el);
    function sync() { Ad.setQuery({ status: st.status, q: st.q, page: st.page > 1 ? st.page : '', sort: st.sort, legacy: st.legacy }); }
    function drawTabs(by) {
      by = by || {};
      var total = 0; Object.keys(by).forEach(function (k) { if (k !== 'draft') total += by[k]; });
      var n = {
        '': total, action: (by.submitted || 0) + (by.revised || 0) + (by.screening || 0),
        active: ['submitted', 'screening', 'under_review', 'revised', 'accepted'].reduce(function (a, k) { return a + (by[k] || 0); }, 0)
      };
      tabs.innerHTML = SUB_TABS.map(function (t) {
        var count = t[0] in n ? n[t[0]] : by[t[0]] || 0;
        return '<button type="button" role="tab" data-tab="' + t[0] + '" class="' + (st.status === t[0] ? 'is-active' : '') + '" aria-selected="' + (st.status === t[0]) + '">' + esc(t[1]) + (count || st.status === t[0] ? '<span class="n">' + C.fmtNum(count) + '</span>' : '') + '</button>';
      }).join('');
    }
    function load() {
      list.innerHTML = '<div class="panel-body">' + C.skeletonList(5) + '</div>';
      var query = { page: st.page, q: st.q, status: st.status, sort: st.sort, legacy: st.legacy };
      return A('submissions/' + Ad.qs(query)).then(function (d) {
        if (!ctx.alive()) return;
        drawTabs(d.by_status);
        if (!d.results.length) { list.innerHTML = Ad.empty(st.q ? 'No manuscripts match your search' : 'No manuscripts here', st.q ? 'Check the spelling or search by manuscript ID.' : 'Manuscripts with this status will appear here.'); return; }
        list.innerHTML = '<div class="table-scroll"><table class="table"><thead><tr><th>Manuscript</th><th>Corresponding author</th><th>Status</th><th class="num">Files</th><th class="nowrap">Submitted</th><th class="nowrap">Updated</th></tr></thead><tbody>' +
          d.results.map(function (s) {
            var a = s.author || {};
            return '<tr class="clickable" data-go="' + esc(s.submission_id) + '"><td class="t-title"><span class="mono small muted">' + esc(s.submission_id) + (s.revision_round ? ' · R' + s.revision_round : '') + '</span>' +
              (s.priority === 'high' || s.priority === 'urgent' ? ' <span class="pri-' + s.priority + ' small">● ' + esc(s.priority) + '</span>' : '') + (s.is_legacy ? ' <span class="badge">Imported</span>' : '') +
              '<a href="#/submissions/' + esc(s.submission_id) + '">' + esc(s.title || 'Untitled manuscript') + '</a><span class="t-sub">' + esc(s.article_type || '—') + '</span></td>' +
              '<td><strong style="font-weight:600">' + esc(a.full_name || s.author_line || '—') + '</strong><div class="small muted">' + esc(a.email || '') + '</div></td>' +
              '<td>' + Ad.badge(s.status, s.status_label) + '</td><td class="num">' + C.fmtNum(s.file_count || 0) + '</td>' +
              '<td class="nowrap">' + Ad.dt(s.submitted_at) + '</td><td class="nowrap">' + Ad.ago(s.updated_at) + '</td></tr>';
          }).join('') + '</tbody></table></div>' + Ad.pager(d);
      }).catch(function (e) { if (ctx.alive()) list.innerHTML = '<div class="panel-body">' + C.errorState(e) + '</div>'; });
    }
    tabs.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (!b) return; st.status = b.getAttribute('data-tab'); st.page = 1; sync(); load(); });
    Ad.onSearch(ctx.el, function (v) { st.q = v; st.page = 1; sync(); load(); });
    $$('.toolbar select', ctx.el).forEach(function (s) { s.addEventListener('change', function () { st[s.name] = s.value; st.page = 1; sync(); load(); }); });
    Ad.onPage(list, function (p) { st.page = p; sync(); load(); window.scrollTo(0, 0); });
    list.addEventListener('click', function (e) { var tr = e.target.closest('tr[data-go]'); if (tr && !e.target.closest('a')) Ad.go('submissions/' + encodeURIComponent(tr.getAttribute('data-go'))); });
    $('[data-export]', ctx.el).addEventListener('click', function (e) { C.busy(e.currentTarget, function () { return Ad.download('submissions/export/', 'clinova-submissions.csv'); }); });
    drawTabs({});
    return load();
  });

  /* =============================================================== submission detail */
  var NEXT = {
    submitted: [['screening', 'Start screening', 'primary'], ['under_review', 'Send to peer review'], ['rejected', 'Reject', 'danger']],
    screening: [['under_review', 'Send to peer review', 'primary'], ['revision_requested', 'Request changes'], ['rejected', 'Desk reject', 'danger']],
    under_review: [['revision_requested', 'Request revision', 'primary'], ['accepted', 'Accept'], ['rejected', 'Reject', 'danger']],
    revision_requested: [['revised', 'Mark revision as received']],
    revised: [['accepted', 'Accept', 'primary'], ['under_review', 'Send back to reviewers'], ['revision_requested', 'Request another revision'], ['rejected', 'Reject', 'danger']],
    rejected: [['screening', 'Reopen manuscript']],
    withdrawn: [['submitted', 'Reinstate manuscript']],
    draft: [['submitted', 'Mark as submitted']]
  };
  var MSG_HINT = {
    screening: 'Optional. For example: Your manuscript has passed the initial checks and is now with the editorial office.',
    under_review: 'Optional. For example: Your manuscript has been sent to independent reviewers.',
    revision_requested: 'Tell the author exactly what to change. Paste the reviewers’ comments here — the author sees this in their dashboard and email.',
    revised: 'Optional note for the record.',
    accepted: 'Optional. Congratulate the author and mention the next steps (proofs, copyright form).',
    rejected: 'Explain the reasons for the decision. Be specific and courteous — the author receives this by email.',
    submitted: 'Optional.'
  };
  var ANSWER = { yes: 'Yes', no: 'No', obtained: 'Obtained', not_applicable: 'Not applicable', approved: 'Approved', waived: 'Waived', not_required: 'Not required' };
  var FILE_CATS = [['decision', 'Decision attachment'], ['proof', 'Proof / galley'], ['manuscript', 'Main manuscript'], ['cover_letter', 'Cover letter / title page'], ['figure', 'Figure / image'],
    ['supplementary', 'Supplementary file'], ['copyright', 'Copyright form'], ['disclosure', 'Disclosure form'], ['response', 'Response to reviewers'], ['other', 'Other']];

  Ad.route('submissions/:sid', 'submissions', function (ctx) {
    var sid = ctx.params.sid, s = null;
    var base = 'submissions/' + encodeURIComponent(sid) + '/';
    function load() { return A(base).then(function (d) { if (!ctx.alive()) return; s = d; draw(); }); }
    function row(k, v) { return v || v === 0 ? '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>' : ''; }
    function draw() {
      var a = s.author || {};
      var next = NEXT[s.status] || [];
      var decl = s.declarations || {}, dk = Object.keys(decl), dOk = dk.filter(function (k) { return decl[k]; }).length;
      var rounds = {};
      (s.files || []).forEach(function (f) { (rounds[f.revision_round] = rounds[f.revision_round] || []).push(f); });
      var roundKeys = Object.keys(rounds).map(Number).sort(function (x, y) { return y - x; });

      ctx.el.innerHTML = '<div data-sd>' +
        '<div class="ph" style="margin-bottom:14px"><div><div class="crumbs"><a href="#/submissions">Submissions</a> / <span class="mono">' + esc(s.submission_id) + '</span></div></div>' +
        '<div class="ph-actions"><a class="btn btn-ghost btn-sm" href="#/submissions">' + icon('arrow-left') + 'Back to list</a></div></div>' +
        '<div class="sd-head"><div class="row" style="gap:8px">' + Ad.badge(s.status, s.status_label) +
        '<button class="badge" type="button" data-copy="' + esc(s.submission_id) + '" title="Copy manuscript ID" style="border:0;cursor:pointer">' + icon('copy') + '<span class="mono">' + esc(s.submission_id) + '</span></button>' +
        (s.revision_round ? '<span class="badge badge-gold">Revision round ' + s.revision_round + '</span>' : '') +
        (s.priority && s.priority !== 'normal' ? '<span class="badge ' + (s.priority === 'low' ? '' : 'badge-maroon') + '">Priority: ' + esc(s.priority) + '</span>' : '') +
        (s.is_legacy ? '<span class="badge">Imported from old website</span>' : '') +
        (s.article ? '<a class="badge badge-oa" href="#/articles/' + s.article.id + '">' + icon('file-text') + (s.article.is_published ? 'Published article' : 'Article (hidden)') + '</a>' : '') + '</div>' +
        '<h1>' + esc(s.title || 'Untitled manuscript') + '</h1>' +
        '<div class="sd-meta">' +
        '<span>' + icon('user') + (a.id ? '<a href="#/authors/' + esc(a.id) + '">' + esc(a.full_name || a.email) + '</a>' : esc(s.author_line || 'No account')) + (a.email ? ' · <a href="mailto:' + esc(a.email) + '">' + esc(a.email) + '</a>' : '') + '</span>' +
        '<span>' + icon('file-text') + esc(s.article_type || 'Type not set') + (s.subspecialty ? ' · ' + esc(s.subspecialty) : '') + '</span>' +
        '<span>' + icon('calendar') + (s.submitted_at ? 'Submitted ' + esc(C.fmtDate(s.submitted_at, 'long')) : 'Not submitted yet') + '</span>' +
        (s.decided_at ? '<span>' + icon('check-circle') + 'Decided ' + esc(C.fmtDate(s.decided_at, 'long')) + '</span>' : '') +
        '<span>' + icon('clock') + 'Updated ' + esc(C.timeAgo(s.updated_at)) + '</span></div>' +
        '<div class="sd-actions"><div class="sd-decide">' + next.map(function (n) {
          return '<button type="button" class="btn btn-sm ' + (n[2] === 'primary' ? 'btn-primary' : n[2] === 'danger' ? 'btn-danger' : 'btn-outline') + '" data-status="' + n[0] + '">' + esc(n[1]) + '</button>';
        }).join('') +
        (s.status === 'accepted' || s.status === 'published' || s.article ? '<button type="button" class="btn btn-sm ' + (s.status === 'accepted' ? 'btn-primary' : 'btn-outline') + '" data-publish>' + icon('send') + (s.article ? 'Update published article' : 'Publish as article') + '</button>' : '') +
        '</div><div class="sd-tools"><button type="button" class="btn btn-sm btn-ghost" data-status="">' + icon('sliders') + 'Change status…</button>' +
        '<button type="button" class="btn btn-sm btn-ghost" data-compose="author">' + icon('mail') + 'Message author</button>' +
        '<button type="button" class="btn btn-sm btn-ghost" data-edit>' + icon('edit') + 'Edit details</button>' +
        '<button type="button" class="btn btn-sm btn-ghost btn-icon-only" data-delete style="color:var(--danger)" title="Delete this manuscript" aria-label="Delete this manuscript">' + icon('trash') + '</button></div></div></div>' +

        '<div class="sd-grid"><div>' +
        '<div class="panel"><div class="panel-head"><h2>Manuscript</h2></div><div class="panel-body"><dl class="dl">' +
        row('Article type', s.article_type) + row('Subspecialty', s.subspecialty) + row('Category', s.category && s.category.name) + row('Running title', s.running_title) +
        row('Keywords', s.keywords) + row('Institution', s.institution) + row('Authors (count)', s.num_authors) +
        row('Figures / tables', (s.num_figures != null || s.num_tables != null) ? (s.num_figures || 0) + ' figures, ' + (s.num_tables || 0) + ' tables' : '') + '</dl>' +
        '<h4 style="margin:20px 0 8px">Abstract</h4><div class="abstract-box">' + (s.abstract ? esc(s.abstract) : '<span class="muted">No abstract.</span>') + '</div>' +
        (s.cover_note ? '<h4 style="margin:20px 0 8px">Note to the editor</h4><div class="abstract-box">' + esc(s.cover_note) + '</div>' : '') + '</div></div>' +

        '<div class="panel"><div class="panel-head"><h3>Authors</h3><span class="small muted">' + C.plural((s.authors || []).length, 'author') + '</span></div><div class="panel-body flush"><div class="table-scroll"><table class="mini-table"><thead><tr><th>#</th><th>Name</th><th>Email</th><th>Affiliation</th><th>ORCID</th></tr></thead><tbody>' +
        ((s.authors || []).length ? s.authors.map(function (r, i) {
          return '<tr><td>' + (i + 1) + '</td><td><strong>' + esc([r.first_name, r.last_name].join(' ').trim()) + '</strong>' + (r.is_corresponding ? ' <span class="badge badge-maroon">Corresponding</span>' : '') + (r.is_editorial_member ? ' <span class="badge badge-gold">Editorial member</span>' : '') + '</td>' +
            '<td>' + (r.email ? '<a href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a>' : '—') + '</td><td>' + esc(r.affiliation || '—') + '</td><td>' + (r.orcid ? '<a href="https://orcid.org/' + esc(r.orcid) + '" target="_blank" rel="noopener">' + esc(r.orcid) + '</a>' : '—') + '</td></tr>';
        }).join('') : '<tr><td colspan="5" class="muted">' + esc(s.author_line || 'No authors listed.') + '</td></tr>') + '</tbody></table></div></div></div>' +

        '<div class="panel"><div class="panel-head"><h3>Declarations & ethics</h3></div><div class="panel-body"><dl class="dl">' +
        row('Conflict of interest', s.conflict_of_interest === 'yes' ? 'Yes — ' + (s.conflict_details || 'no details given') : ANSWER[s.conflict_of_interest] ? 'None declared' : '') +
        row('Funding', s.financial_support) + row('Patient consent', ANSWER[s.patient_consent]) +
        row('Ethics approval', (ANSWER[s.irb_permission] || '') + (s.irb_details ? ' — ' + s.irb_details : '')) + row('Trial registration', s.ctr_number) +
        row('AI-assisted tools', s.ai_used === 'yes' ? 'Used — ' + (s.ai_details || '') : ANSWER[s.ai_used]) +
        row('Preprint', s.preprint_submitted === 'yes' ? 'Yes — ' + (s.preprint_details || '') : ANSWER[s.preprint_submitted]) +
        row('Author declarations', dk.length ? dOk + ' of ' + dk.length + ' confirmed' : '') +
        row('Terms accepted', s.agreed_terms_at ? C.fmtDateTime(s.agreed_terms_at) : '') + '</dl></div></div>' +

        ((s.suggested_reviewers || []).length ? '<div class="panel"><div class="panel-head"><h3>Suggested reviewers</h3></div><div class="panel-body flush"><div class="table-scroll"><table class="mini-table"><thead><tr><th>Name</th><th>Institution</th><th>Email</th><th>Expertise</th></tr></thead><tbody>' +
          s.suggested_reviewers.map(function (r) { return '<tr><td><strong>' + esc(r.name) + '</strong></td><td>' + esc(r.institution || '—') + '</td><td>' + (r.email ? '<a href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a>' : '—') + '</td><td>' + esc(r.expertise || '—') + '</td></tr>'; }).join('') +
          '</tbody></table></div></div></div>' : '') +
        '</div><div>' +

        '<div class="panel"><div class="panel-head"><h3>Editorial checks</h3></div><div class="panel-body"><form data-checks class="form-grid">' +
        '<div class="field"><label for="ck-pri">Priority</label>' + Ad.selectHtml('priority', [['low', 'Low'], ['normal', 'Normal'], ['high', 'High'], ['urgent', 'Urgent']], s.priority || 'normal', ' id="ck-pri"') + '</div>' +
        '<div class="field"><label for="ck-sim">Similarity score (%)</label><input id="ck-sim" name="similarity_score" type="number" min="0" max="100" step="0.1" value="' + esc(s.similarity_score == null ? '' : s.similarity_score) + '" placeholder="e.g. 12"></div>' +
        '<div class="full row" style="justify-content:flex-end"><button class="btn btn-outline btn-sm" type="submit">' + icon('check') + 'Save checks</button></div></form></div></div>' +

        '<div class="panel" id="files"><div class="panel-head"><h3>Files</h3><span class="small muted">' + C.plural((s.files || []).length, 'file') + '</span></div><div class="panel-body">' +
        (roundKeys.length ? roundKeys.map(function (r) {
          return '<h4 class="small muted" style="margin:6px 0 4px;text-transform:uppercase;letter-spacing:.08em">' + (r ? 'Revision ' + r : 'Original submission') + '</h4>' +
            rounds[r].map(function (f) {
              return '<div class="file-row"><span class="fi">' + icon('file') + '</span><div class="fn"><strong title="' + esc(f.name) + '">' + esc(f.name) + '</strong><span>' + esc(f.category_label) + ' · ' + esc(C.fmtBytes(f.size)) + ' · ' + (f.uploaded_by === 'admin' ? 'editor' : 'author') + ' · ' + esc(C.fmtDate(f.uploaded_at)) + (f.visible_to_author ? '' : ' · <em>hidden from author</em>') + '</span></div>' +
                '<button class="icon-btn" type="button" data-fdl="' + f.id + '" aria-label="Download ' + esc(f.name) + '">' + icon('download') + '</button>' +
                '<button class="icon-btn" type="button" data-fvis="' + f.id + '" aria-label="' + (f.visible_to_author ? 'Hide from author' : 'Show to author') + '" title="' + (f.visible_to_author ? 'Visible to the author — click to hide' : 'Hidden from the author — click to show') + '">' + icon(f.visible_to_author ? 'eye' : 'lock') + '</button>' +
                '<button class="icon-btn danger" type="button" data-fdel="' + f.id + '" aria-label="Delete ' + esc(f.name) + '">' + icon('trash') + '</button></div>';
            }).join('');
        }).join('') : '<p class="muted small" style="margin:0">No files uploaded.</p>') +
        '<form data-fup class="compose" style="margin-top:16px"><strong class="small">Add a file from the editorial office</strong><div class="form-grid" style="margin-top:10px">' +
        '<div class="field"><label for="fu-cat">Type</label>' + Ad.selectHtml('category', FILE_CATS, 'decision', ' id="fu-cat"') + '</div>' +
        '<div class="field"><label for="fu-file">File</label><input id="fu-file" type="file" name="file" required></div>' +
        '<label class="check full"><input type="checkbox" name="visible" checked> <span>The author can see and download this file</span></label></div>' +
        '<div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn btn-primary btn-sm" type="submit">' + icon('upload') + 'Upload</button></div></form></div></div>' +

        '<div class="panel" id="timeline"><div class="panel-head"><h3>Timeline & messages</h3></div><div class="panel-body">' +
        '<form data-note class="compose"><div class="seg" role="radiogroup" style="margin-bottom:10px"><label><input type="radio" name="to" value="author" checked>Message to author</label><label><input type="radio" name="to" value="note">Internal note</label></div>' +
        '<label class="sr-only" for="nt-msg">Message</label><textarea id="nt-msg" name="message" maxlength="20000" placeholder="Write to the author. They see it in their dashboard and receive it by email."></textarea>' +
        '<div class="row"><span class="small muted" data-note-hint>The author will be emailed.</span><button class="btn btn-primary btn-sm" type="submit">' + icon('send') + 'Send</button></div></form>' +
        '<ul class="timeline" style="margin-top:20px">' + (s.events || []).map(function (e) {
          var what = e.kind === 'status' ? 'Status: ' + (Ad.STATUS_LABEL[e.to_status] || e.to_status) : e.kind === 'message' ? 'Message to author' : e.kind === 'note' ? 'Internal note' : e.kind === 'file' ? 'File' : e.kind === 'edit' ? 'Edited' : e.kind === 'created' ? 'Draft started' : e.kind === 'submitted' ? 'Manuscript submitted' : e.kind;
          return '<li class="' + (e.kind === 'status' || e.kind === 'submitted' ? 'is-status' : '') + (e.visible_to_author ? '' : ' is-internal') + '"><span class="dot">' + icon(e.kind === 'message' ? 'mail' : e.kind === 'note' ? 'edit' : e.kind === 'file' ? 'file' : 'check') + '</span>' +
            '<div class="what">' + esc(what) + '</div><div class="when">' + esc(C.fmtDateTime(e.created_at)) + ' · ' + esc(e.actor === 'admin' ? 'Editorial office' : e.actor === 'author' ? 'Author' : e.actor || 'System') + '</div>' +
            (e.message ? '<div class="msg" style="white-space:pre-wrap">' + esc(e.message) + '</div>' : '') + '</li>';
        }).join('') + '</ul></div></div>' +

        ((s.emails || []).length ? '<div class="panel"><div class="panel-head"><h3>Emails sent</h3></div><div class="panel-body" style="padding-top:4px;padding-bottom:4px"><ul class="feed">' +
          s.emails.map(function (m) { return '<li>' + Ad.badge(m.status, m.status) + '<div style="min-width:0"><strong class="small">' + esc(m.subject) + '</strong><div class="small muted">' + esc(m.to) + (m.error ? ' — ' + esc(m.error) : '') + '</div></div><span class="when">' + esc(C.timeAgo(m.created_at)) + '</span></li>'; }).join('') +
          '</ul></div></div>' : '') +
        '</div></div></div>';
      bind();
    }

    function bind() {
      var el = $('[data-sd]', ctx.el);  // replaced on every redraw, so its listeners never pile up
      $$('[data-status]', el).forEach(function (b) { b.addEventListener('click', function () { statusDialog(b.getAttribute('data-status')); }); });
      var pub = $('[data-publish]', el); if (pub) pub.addEventListener('click', publishSheet);
      $('[data-edit]', el).addEventListener('click', editSheet);
      $('[data-copy]', el).addEventListener('click', function () { Ad.copy(s.submission_id, 'Manuscript ID copied'); });
      $('[data-compose]', el).addEventListener('click', function () { var t = $('#nt-msg'); t.scrollIntoView({ block: 'center' }); t.focus(); });
      $('[data-delete]', el).addEventListener('click', function () {
        Ad.confirmTyped({ title: 'Delete this manuscript permanently?', message: 'The manuscript, all of its files, its timeline and messages will be erased. The author will no longer see it. This cannot be undone.', word: s.submission_id }).then(function (ok) {
          if (!ok) return;
          A(base + '?confirm=1', { method: 'DELETE' }).then(function () { C.toast('Manuscript deleted.'); Ad.refreshCounts(); Ad.go('submissions'); }).catch(function (e) { C.toast(e.message, 'error'); });
        });
      });
      $('[data-checks]', el).addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target, btn = f.querySelector('button');
        C.busy(btn, function () {
          return A(base, { method: 'PATCH', body: { priority: f.elements.priority.value, similarity_score: f.elements.similarity_score.value } }).then(function (d) { s = d; C.toast('Checks saved.'); draw(); }).catch(function (err) { C.toast(err.message, 'error'); });
        });
      });
      el.addEventListener('click', fileClick);
      $('[data-fup]', el).addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target, file = f.elements.file.files[0];
        if (!file) { C.toast('Choose a file first.', 'error'); return; }
        var fd = new FormData(); fd.append('file', file); fd.append('category', f.elements.category.value); fd.append('visible_to_author', f.elements.visible.checked ? 'true' : 'false');
        C.busy(f.querySelector('button'), function () { return Ad.send(base + 'files/', fd).then(function () { C.toast('File uploaded.'); return load(); }).catch(function (err) { C.toast(err.message, 'error'); }); });
      });
      var note = $('[data-note]', el), hint = $('[data-note-hint]', el);
      note.addEventListener('change', function () {
        var toAuthor = note.elements.to.value === 'author';
        hint.textContent = toAuthor ? 'The author will be emailed.' : 'Only the editorial office can see internal notes.';
        note.elements.message.placeholder = toAuthor ? 'Write to the author. They see it in their dashboard and receive it by email.' : 'A private note for the editorial office (reviewer names, plagiarism report, reminders…).';
      });
      note.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = note.elements.message.value.trim();
        if (!msg) { C.toast('Write a message first.', 'error'); return; }
        var toAuthor = note.elements.to.value === 'author';
        C.busy(note.querySelector('button'), function () {
          return A(base + 'notes/', { body: { message: msg, to_author: toAuthor, email: true } }).then(function (d) { s = d; C.toast(toAuthor ? 'Message sent to the author.' : 'Note saved.'); draw(); }).catch(function (err) { C.toast(err.message, 'error'); });
        });
      });
    }
    function fileClick(e) {
      var dl = e.target.closest('[data-fdl]'), vis = e.target.closest('[data-fvis]'), del = e.target.closest('[data-fdel]');
      var id = (dl || vis || del) ? +(dl || vis || del).getAttribute(dl ? 'data-fdl' : vis ? 'data-fvis' : 'data-fdel') : null;
      if (id == null) return;
      var f = s.files.filter(function (x) { return x.id === id; })[0]; if (!f) return;
      if (dl) Ad.download(base + 'files/' + id + '/', f.name);
      if (vis) A(base + 'files/' + id + '/', { method: 'PATCH', body: { visible_to_author: !f.visible_to_author } }).then(function () { C.toast(f.visible_to_author ? 'Hidden from the author.' : 'Now visible to the author.'); load(); }).catch(function (err) { C.toast(err.message, 'error'); });
      if (del) C.confirm({ title: 'Delete this file?', message: '“' + f.name + '” will be deleted permanently.', confirm: 'Delete file', danger: true }).then(function (yes) {
        if (yes) A(base + 'files/' + id + '/', { method: 'DELETE' }).then(function () { C.toast('File deleted.'); load(); }).catch(function (err) { C.toast(err.message, 'error'); });
      });
    }

    function statusDialog(preset) {
      var options = Ad.STATUS.filter(function (x) { return x[0] !== 'published'; });
      var m = C.modal({
        title: preset ? (Ad.STATUS_LABEL[preset] || 'Change status') : 'Change status', width: 620,
        html: '<form data-sf novalidate><div class="field"><label for="sf-st">New status</label>' + Ad.selectHtml('status', options, preset || s.status, ' id="sf-st"') + '</div>' +
          '<div class="field" style="margin-top:14px"><label for="sf-msg">Message to the author</label><textarea id="sf-msg" name="message" rows="7" maxlength="20000"></textarea><span class="hint" data-hint></span></div>' +
          '<div class="stack" style="margin-top:14px"><label class="check"><input type="checkbox" name="notify" checked> <span>Email the author about this decision</span></label>' +
          '<label class="check"><input type="checkbox" name="visible" checked> <span>Show the message in the author’s dashboard</span></label></div>' +
          '<div class="row" style="justify-content:flex-end;margin-top:20px"><button type="button" class="btn btn-ghost" data-x>Cancel</button><button class="btn btn-primary" type="submit">' + icon('check') + 'Confirm</button></div></form>'
      });
      var f = m.el.querySelector('[data-sf]'), hint = m.el.querySelector('[data-hint]');
      function upd() { var v = f.elements.status.value; hint.textContent = MSG_HINT[v] || ''; f.querySelector('[type="submit"]').className = 'btn ' + (v === 'rejected' ? 'btn-danger' : 'btn-primary'); }
      f.elements.status.addEventListener('change', upd); upd();
      if (preset) setTimeout(function () { f.elements.message.focus(); }, 50);
      m.el.querySelector('[data-x]').addEventListener('click', m.close);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = f.elements.status.value, msg = f.elements.message.value.trim();
        if ((v === 'revision_requested' || v === 'rejected') && !msg && !window.confirm('Send this decision without any explanation to the author?')) return;
        C.busy(f.querySelector('[type="submit"]'), function () {
          return A(base + 'status/', { body: { status: v, message: msg, notify: f.elements.notify.checked, visible: f.elements.visible.checked } }).then(function (d) {
            m.close(); s = d;
            C.toast('Status changed to “' + (Ad.STATUS_LABEL[v] || v) + '”.' + (d.email_status === 'failed' ? ' The email could not be sent.' : d.email_status ? ' The author has been emailed.' : ''), d.email_status === 'failed' ? 'error' : undefined);
            Ad.refreshCounts(); draw();
          }).catch(function (err) { C.toast(err.message, 'error'); });
        });
      });
    }

    function editSheet() {
      var fields = [
        { name: 'title', label: 'Title', type: 'textarea', rows: 2, full: true, maxlength: 600 },
        { name: 'running_title', label: 'Running title', maxlength: 300 },
        { name: 'article_type', label: 'Article type', maxlength: 120 },
        { name: 'subspecialty', label: 'Subspecialty', maxlength: 120 },
        { name: 'keywords', label: 'Keywords', hint: 'Separate with commas.', maxlength: 500 },
        { name: 'abstract', label: 'Abstract', type: 'textarea', rows: 10, full: true, maxlength: 20000 },
        { name: 'institution', label: 'Institution', full: true, maxlength: 400 },
        { name: 'cover_note', label: 'Note to the editor', type: 'textarea', rows: 3, full: true, maxlength: 5000 }
      ];
      var sh = Ad.sheet({
        title: 'Edit manuscript details',
        html: '<p class="muted small" style="margin-top:0">Corrections made here are kept in the internal timeline. The author is not notified.</p><form data-f novalidate><div data-form-alert hidden></div>' + Ad.formHtml(fields, s) + '</form>',
        foot: '<div class="right"><button type="button" class="btn btn-ghost" data-sheet-close>Cancel</button><button type="button" class="btn btn-primary" data-save>' + icon('check') + 'Save changes</button></div>'
      });
      var form = sh.body.querySelector('[data-f]');
      sh.foot.querySelector('[data-save]').addEventListener('click', function (e) {
        C.busy(e.currentTarget, function () {
          return A(base, { method: 'PATCH', body: Ad.readModelForm(form, fields) }).then(function (d) { sh.close(true); s = d; C.toast('Manuscript updated.'); draw(); }).catch(function (err) { C.showErrors(form, err); });
        });
      });
    }

    function publishSheet() {
      Promise.all([A('issues/?all=1'), A('article-types/?all=1'), A('categories/?all=1'), s.article ? A('articles/' + s.article.id + '/') : Promise.resolve(null)]).then(function (r) {
        var issues = r[0].results, types = r[1].results, cats = r[2].results, art = r[3];
        var pdfs = (s.files || []).filter(function (f) { return /\.pdf$/i.test(f.name); });
        var rank = function (f) { return (f.category === 'proof' ? 2000 : f.category === 'manuscript' ? 1000 : 0) + (f.revision_round || 0) * 10; };
        var bestPdf = pdfs.slice().sort(function (a, b) { return rank(b) - rank(a); })[0];
        var titleSlug = String(s.title || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/)
          .filter(function (w, i) { return i === 0 || ['a', 'an', 'the', 'of', 'in', 'and', 'for', 'on', 'to', 'with', 'as', 'at', 'by'].indexOf(w) < 0; })
          .reduce(function (acc, w) { return (acc + '-' + w).length > 70 ? acc : acc ? acc + '-' + w : w; }, '');
        var typeMatch = types.filter(function (t) { return t.name.toLowerCase() === String(s.article_type || '').toLowerCase(); })[0];
        var today = new Date().toISOString().slice(0, 10);
        var fields = [
          { name: 'issue_id', label: 'Issue', type: 'select', options: [['', 'Not in an issue yet (online first)']].concat(issues.map(function (i) { return [i.id, i.label + (i.is_current ? ' — current' : '')]; })) },
          { name: 'article_type_id', label: 'Article type', type: 'select', options: [['', '—']].concat(types.map(function (t) { return [t.id, t.name]; })) },
          { name: 'category_id', label: 'Category', type: 'select', options: [['', '—']].concat(cats.map(function (c) { return [c.id, c.name]; })) },
          { name: 'slug', label: 'Web address', hint: 'clinova.org.in/article/<strong>this-part</strong>/ — letters, numbers and dashes.', maxlength: 80 },
          { name: 'doi', label: 'DOI', placeholder: '10.xxxxx/clinova.2026.001', maxlength: 150 },
          { name: 'pages', label: 'Pages', placeholder: 'e.g. 1–8', maxlength: 30 },
          { name: 'accepted_on', label: 'Accepted on', type: 'date' },
          { name: 'published_on', label: 'Published on', type: 'date' }
        ];
        var vals = {
          issue_id: art ? art.issue_id : (issues.filter(function (i) { return i.is_current; })[0] || {}).id,
          article_type_id: art ? art.article_type_id : typeMatch && typeMatch.id, category_id: art ? art.category_id : s.category_id,
          slug: art ? art.slug : titleSlug || String(s.submission_id).toLowerCase(), doi: art ? art.doi : '', pages: art ? art.pages : '',
          accepted_on: art && art.accepted_on ? art.accepted_on : (s.decided_at || today).slice(0, 10), published_on: art && art.published_on ? art.published_on : today
        };
        var sh = Ad.sheet({
          title: art ? 'Update the published article' : 'Publish as an article', width: 820,
          html: '<form data-f novalidate><div data-form-alert hidden></div>' +
            '<div class="alert alert-info" style="margin-bottom:18px">' + icon('info') + '<div>The title, abstract, keywords, authors, funding and conflicts are copied from the manuscript. After publishing you can add the full text, references and figures in the <strong>article editor</strong>.</div></div>' +
            Ad.formHtml(fields, vals) +
            '<h4 style="margin:22px 0 10px">Article PDF</h4><div class="stack">' +
            (pdfs.length ? '<div class="pdf-opt"><label class="check"><input type="radio" name="pdf_src" value="file" checked> <span>Use a PDF from this submission</span></label>' + Ad.selectHtml('pdf_file_id', pdfs.map(function (f) { return [f.id, f.name + ' — ' + (f.category_label || f.category || 'file') + (f.revision_round ? ', revision ' + f.revision_round : '')]; }), bestPdf.id, ' aria-label="PDF from this submission"') + '</div>' : '') +
            '<div class="pdf-opt"><label class="check"><input type="radio" name="pdf_src" value="upload"' + (pdfs.length ? '' : ' checked') + '> <span>Upload the final typeset PDF</span></label><input type="file" name="pdf" accept="application/pdf,.pdf" aria-label="Final typeset PDF"></div>' +
            '<label class="check"><input type="radio" name="pdf_src" value="none"> <span>' + (art && art.has_pdf ? 'Keep the current PDF' : 'No PDF yet') + '</span></label></div>' +
            '<h4 style="margin:22px 0 10px">Publishing</h4><div class="stack">' +
            '<label class="toggle"><input type="checkbox" name="is_published" checked> Visible on the website now</label>' +
            '<label class="toggle"><input type="checkbox" name="notify" ' + (s.status === 'published' ? '' : 'checked') + '> Email the author that the article is published</label></div>' +
            '<div class="field" style="margin-top:14px"><label for="pb-msg">Message to the author (optional)</label><textarea id="pb-msg" name="message" rows="3" maxlength="5000"></textarea></div></form>',
          foot: (art ? '<a class="btn btn-ghost" href="#/articles/' + art.id + '">' + icon('edit') + 'Open article editor</a>' : '') +
            '<div class="right"><button type="button" class="btn btn-ghost" data-sheet-close>Cancel</button><button type="button" class="btn btn-primary" data-save>' + icon('send') + (art ? 'Update article' : 'Publish article') + '</button></div>'
        });
        var form = sh.body.querySelector('[data-f]');
        Array.prototype.forEach.call(form.querySelectorAll('.pdf-opt'), function (o) {
          var ctl = o.querySelector('select, input[type=file]'), radio = o.querySelector('input[type=radio]');
          ctl.addEventListener('change', function () { radio.checked = true; });
        });
        sh.foot.querySelector('[data-save]').addEventListener('click', function (e) {
          C.clearErrors(form);
          var data = Ad.readModelForm(form, fields);
          data.is_published = form.elements.is_published.checked;
          data.notify = form.elements.notify.checked;
          data.message = form.elements.message.value.trim();
          var src = (form.querySelector('[name="pdf_src"]:checked') || {}).value;
          var body = data;
          if (src === 'file') data.pdf_file_id = form.elements.pdf_file_id.value;
          if (src === 'upload') {
            var file = form.elements.pdf.files[0];
            if (!file) { C.showErrors(form, { message: 'Choose the PDF to upload, or pick another option.' }); return; }
            body = new FormData();
            Object.keys(data).forEach(function (k) { body.append(k, typeof data[k] === 'boolean' ? (data[k] ? 'true' : 'false') : data[k]); });
            body.append('pdf', file);
          }
          C.busy(e.currentTarget, function () {
            return Ad.send(base + 'publish/', body).then(function (d) {
              sh.close(true); s = d.submission;
              C.toast(data.is_published ? 'Article published.' : 'Article saved (hidden).');
              Ad.refreshCounts(); draw();
              C.confirm({ title: data.is_published ? 'The article is live' : 'Article saved', message: 'Add the full text, references and figures in the article editor so readers can read it on the website.', confirm: 'Open article editor' })
                .then(function (yes) { if (yes) Ad.go('articles/' + d.article.id); });
            }).catch(function (err) { C.showErrors(form, err); });
          });
        });
      }).catch(function (e) { C.toast(e.message, 'error'); });
    }

    return load();
  });

  /* =============================================================== authors */
  Ad.route('authors', 'authors', function (ctx) {
    var st = { q: ctx.query.get('q') || '', page: +(ctx.query.get('page') || 1), active: ctx.query.get('active') || '', legacy: ctx.query.get('legacy') || '' };
    ctx.el.innerHTML = Ad.head('Authors', 'Everyone with an author account. Open an author to correct their profile, help them sign in or disable the account.',
      '<button class="btn btn-ghost" type="button" data-export>' + icon('download') + 'Export CSV</button>') +
      '<div class="toolbar">' + Ad.searchBox(st.q, 'Search by name, email or institution') +
      Ad.selectHtml('active', [['', 'All accounts'], ['1', 'Active'], ['0', 'Disabled']], st.active, ' aria-label="Account state"') +
      Ad.selectHtml('legacy', [['', 'All sources'], ['0', 'Registered on new website'], ['1', 'Imported from old website']], st.legacy, ' aria-label="Source"') + '</div>' +
      '<div class="panel"><div data-list></div></div>';
    var list = $('[data-list]', ctx.el);
    function sync() { Ad.setQuery({ q: st.q, page: st.page > 1 ? st.page : '', active: st.active, legacy: st.legacy }); }
    function load() {
      list.innerHTML = '<div class="panel-body">' + C.skeletonList(5) + '</div>';
      return A('authors/' + Ad.qs(st)).then(function (d) {
        if (!ctx.alive()) return;
        if (!d.results.length) { list.innerHTML = Ad.empty(st.q ? 'No authors match your search' : 'No authors yet', st.q ? 'Try another name or email.' : 'Authors appear here when they register.', 'users'); return; }
        list.innerHTML = '<div class="table-scroll"><table class="table"><thead><tr><th>Author</th><th>Email</th><th>Country</th><th class="num">Manuscripts</th><th class="nowrap">Registered</th><th class="nowrap">Last sign-in</th><th>Account</th></tr></thead><tbody>' +
          d.results.map(function (a) {
            return '<tr class="clickable' + (a.is_active ? '' : ' is-muted') + '" data-go="' + esc(a.id) + '"><td><div class="cell-flex"><span class="avatar" style="width:36px;height:36px;font-size:.78rem">' + esc(C.initials(a.full_name || a.email)) + '</span><div style="min-width:0"><a href="#/authors/' + esc(a.id) + '"><strong>' + esc(a.full_name || '—') + '</strong></a><div class="small muted">' + esc(a.institution || '') + '</div></div></div></td>' +
              '<td>' + esc(a.email) + '</td><td>' + esc(a.country || '—') + '</td><td class="num">' + C.fmtNum(a.submission_count || 0) + '</td><td class="nowrap">' + Ad.dt(a.created_at) + '</td><td class="nowrap">' + Ad.ago(a.last_login_at) + '</td>' +
              '<td>' + Ad.onOff(a.is_active, 'Active', 'Disabled') + (a.is_legacy ? ' <span class="badge">Imported</span>' : '') + '</td></tr>';
          }).join('') + '</tbody></table></div>' + Ad.pager(d);
      }).catch(function (e) { if (ctx.alive()) list.innerHTML = '<div class="panel-body">' + C.errorState(e) + '</div>'; });
    }
    Ad.onSearch(ctx.el, function (v) { st.q = v; st.page = 1; sync(); load(); });
    $$('.toolbar select', ctx.el).forEach(function (s) { s.addEventListener('change', function () { st[s.name] = s.value; st.page = 1; sync(); load(); }); });
    Ad.onPage(list, function (p) { st.page = p; sync(); load(); window.scrollTo(0, 0); });
    list.addEventListener('click', function (e) { var tr = e.target.closest('tr[data-go]'); if (tr && !e.target.closest('a')) Ad.go('authors/' + tr.getAttribute('data-go')); });
    $('[data-export]', ctx.el).addEventListener('click', function (e) { C.busy(e.currentTarget, function () { return Ad.download('authors/export/', 'clinova-authors.csv'); }); });
    return load();
  });

  Ad.route('authors/:id', 'authors', function (ctx) {
    var base = 'authors/' + encodeURIComponent(ctx.params.id) + '/', a = null;
    var fields = [
      { name: 'title', label: 'Title', type: 'select', options: [['', '—'], ['Dr.', 'Dr.'], ['Prof.', 'Prof.'], ['Mr.', 'Mr.'], ['Ms.', 'Ms.'], ['Mrs.', 'Mrs.']] },
      { name: 'email', label: 'Email (sign-in)', type: 'email', required: true, maxlength: 254 },
      { name: 'first_name', label: 'First name', required: true, maxlength: 100 },
      { name: 'last_name', label: 'Last name', maxlength: 100 },
      { name: 'institution', label: 'Institution', maxlength: 300 },
      { name: 'department', label: 'Department', maxlength: 200 },
      { name: 'country', label: 'Country', maxlength: 80 },
      { name: 'phone', label: 'Phone', maxlength: 30 },
      { name: 'orcid', label: 'ORCID iD', placeholder: '0000-0000-0000-0000', maxlength: 40 },
      { name: 'interests', label: 'Research interests', type: 'textarea', rows: 3, full: true },
      { name: 'admin_note', label: 'Private note (only the editorial office sees this)', type: 'textarea', rows: 3, full: true }
    ];
    function load() { return A(base).then(function (d) { if (!ctx.alive()) return; a = d; draw(); }); }
    function draw() {
      ctx.el.innerHTML = '<div data-ad>' + Ad.head(a.full_name || a.email, esc(a.email) + (a.institution ? ' · ' + esc(a.institution) : ''),
        '<button class="btn btn-ghost" type="button" data-reset>' + icon('mail') + 'Send password reset link</button><button class="btn btn-ghost" type="button" data-temp>' + icon('key') + 'Set temporary password</button>',
        '<a href="#/authors">Authors</a> / ' + esc(a.full_name || a.email)) +
        '<div class="split-form"><div><form data-f novalidate class="form-section"><h2>Profile</h2><div class="fs-body"><div data-form-alert hidden></div>' + Ad.formHtml(fields, a) +
        '<div class="row" style="justify-content:flex-end;margin-top:18px"><button class="btn btn-primary" type="submit">' + icon('check') + 'Save profile</button></div></div></form>' +
        '<div class="panel"><div class="panel-head"><h3>Manuscripts</h3><span class="small muted">' + C.plural(a.submissions.length, 'manuscript') + '</span></div>' +
        (a.submissions.length ? '<div class="table-scroll"><table class="table"><tbody>' + a.submissions.map(function (s) {
          return '<tr class="clickable" data-go="' + esc(s.submission_id) + '"><td class="t-title"><span class="mono small muted">' + esc(s.submission_id) + '</span><a href="#/submissions/' + esc(s.submission_id) + '">' + esc(s.title || 'Untitled manuscript') + '</a></td><td>' + Ad.badge(s.status, s.status_label) + '</td><td class="nowrap">' + Ad.ago(s.updated_at) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="panel-body"><p class="muted small" style="margin:0">No manuscripts yet.</p></div>') + '</div></div>' +
        '<div class="side"><div class="panel"><div class="panel-head"><h3>Account</h3>' + Ad.onOff(a.is_active, 'Active', 'Disabled') + '</div><div class="panel-body"><ul class="stat-list">' +
        '<li><span>Registered</span><strong>' + esc(C.fmtDate(a.created_at, 'long')) + '</strong></li><li><span>Last sign-in</span><strong>' + esc(a.last_login_at ? C.timeAgo(a.last_login_at) : 'Never') + '</strong></li>' +
        '<li><span>Signed-in devices</span><strong>' + C.fmtNum(a.sessions || 0) + '</strong></li><li><span>Source</span><strong>' + (a.is_legacy ? 'Imported' : 'New website') + '</strong></li></ul>' +
        '<div class="stack" style="margin-top:16px"><button class="btn btn-outline btn-block" type="button" data-toggle>' + icon(a.is_active ? 'lock' : 'unlock') + (a.is_active ? 'Disable account' : 'Enable account') + '</button>' +
        '<button class="btn btn-ghost btn-block" type="button" data-del style="color:var(--danger)">' + icon('trash') + 'Delete account</button></div>' +
        '<p class="small muted" style="margin:12px 0 0">Disabling signs the author out everywhere and blocks sign-in. Deleting keeps their manuscripts but removes the account.</p></div></div></div></div></div>';
      var root = $('[data-ad]', ctx.el);
      var form = $('[data-f]', root);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        C.busy(form.querySelector('[type="submit"]'), function () {
          return A(base, { method: 'PATCH', body: Ad.readModelForm(form, fields) }).then(function () { C.toast('Profile saved.'); return load(); }).catch(function (err) { C.showErrors(form, err); });
        });
      });
      root.addEventListener('click', function (e) { var tr = e.target.closest('tr[data-go]'); if (tr && !e.target.closest('a')) Ad.go('submissions/' + encodeURIComponent(tr.getAttribute('data-go'))); });
      $('[data-reset]', root).addEventListener('click', function (e) {
        var b = e.currentTarget;
        C.confirm({ title: 'Send a password reset link?', message: 'An email with a link valid for 24 hours will be sent to ' + a.email + '.', confirm: 'Send link' }).then(function (yes) {
          if (yes) C.busy(b, function () { return A(base + 'reset-password/', { body: { mode: 'link' } }).then(function (d) { C.toast(d.email_status === 'failed' ? 'The email could not be sent. Try a temporary password instead.' : 'Reset link sent to ' + a.email + '.', d.email_status === 'failed' ? 'error' : undefined); }).catch(function (err) { C.toast(err.message, 'error'); }); });
        });
      });
      $('[data-temp]', ctx.el).addEventListener('click', function () {
        C.confirm({ title: 'Set a temporary password?', message: 'The author’s current password stops working and they are signed out everywhere. You will see the new password once — give it to the author privately and ask them to change it.', confirm: 'Create temporary password', danger: true }).then(function (yes) {
          if (!yes) return;
          A(base + 'reset-password/', { body: { mode: 'temporary' } }).then(function (d) {
            var m = C.modal({ title: 'Temporary password', width: 480, html: '<p style="margin-top:0">Share this with ' + esc(a.full_name || a.email) + ' privately. It is shown only once.</p><p><span class="code-pill" style="font-size:1.1rem;padding:8px 12px;display:inline-block;user-select:all">' + esc(d.temporary_password) + '</span></p><div class="row" style="justify-content:flex-end;margin-top:18px"><button class="btn btn-ghost" data-c>' + icon('copy') + 'Copy</button><button class="btn btn-primary" data-x>Done</button></div>' });
            m.el.querySelector('[data-c]').addEventListener('click', function () { Ad.copy(d.temporary_password, 'Password copied'); });
            m.el.querySelector('[data-x]').addEventListener('click', m.close);
          }).catch(function (err) { C.toast(err.message, 'error'); });
        });
      });
      $('[data-toggle]', ctx.el).addEventListener('click', function (e) {
        var b = e.currentTarget;
        C.busy(b, function () { return A(base, { method: 'PATCH', body: { is_active: !a.is_active } }).then(function () { C.toast(a.is_active ? 'Account disabled.' : 'Account enabled.'); return load(); }).catch(function (err) { C.toast(err.message, 'error'); }); });
      });
      $('[data-del]', ctx.el).addEventListener('click', function () {
        Ad.confirmTyped({ title: 'Delete this author account?', message: 'The account and sign-in are removed permanently. Their ' + C.plural(a.submissions.length, 'manuscript') + ' stay in Submissions without an account.', word: 'DELETE' }).then(function (ok) {
          if (ok) A(base, { method: 'DELETE' }).then(function () { C.toast('Author deleted.'); Ad.go('authors'); }).catch(function (err) { C.toast(err.message, 'error'); });
        });
      });
    }
    return load();
  });

  /* =============================================================== messages */
  var MSG_TABS = [['', 'Inbox'], ['new', 'New'], ['read', 'Read'], ['replied', 'Replied'], ['archived', 'Archived'], ['spam', 'Spam']];
  Ad.route('messages', 'messages', function (ctx) {
    var st = { status: ctx.query.get('status') || '', q: ctx.query.get('q') || '', page: +(ctx.query.get('page') || 1) };
    var openId = ctx.query.get('open');
    var rows = [];
    ctx.el.innerHTML = Ad.head('Messages', 'Questions sent through the website’s contact form. Reply by email directly from here.') +
      '<div class="tabs" data-tabs></div><div class="toolbar">' + Ad.searchBox(st.q, 'Search name, email, subject or message') + '</div><div class="panel"><div data-list></div></div>';
    var list = $('[data-list]', ctx.el), tabs = $('[data-tabs]', ctx.el);
    function sync() { Ad.setQuery({ status: st.status, q: st.q, page: st.page > 1 ? st.page : '' }); }
    function load() {
      list.innerHTML = '<div class="panel-body">' + C.skeletonList(4) + '</div>';
      return A('messages/' + Ad.qs(st)).then(function (d) {
        if (!ctx.alive()) return;
        var by = d.by_status || {};
        tabs.innerHTML = MSG_TABS.map(function (t) {
          var n = t[0] ? by[t[0]] || 0 : (by['new'] || 0) + (by.read || 0) + (by.replied || 0);
          return '<button type="button" data-tab="' + t[0] + '" class="' + (st.status === t[0] ? 'is-active' : '') + '">' + t[1] + '<span class="n">' + C.fmtNum(n) + '</span></button>';
        }).join('');
        rows = d.results;
        if (!rows.length) { list.innerHTML = Ad.empty('No messages', st.q ? 'Nothing matches your search.' : 'Messages from the contact page appear here.', 'message'); return; }
        list.innerHTML = '<div class="table-scroll"><table class="table"><thead><tr><th>From</th><th>Subject</th><th>Status</th><th class="nowrap">Received</th></tr></thead><tbody>' +
          rows.map(function (m) {
            return '<tr class="clickable" data-open="' + m.id + '"' + (m.status === 'new' ? ' style="font-weight:600"' : '') + '><td><strong>' + esc(m.name) + '</strong><div class="small muted">' + esc(m.email) + '</div></td>' +
              '<td class="t-title"><span style="display:block">' + esc(m.subject) + '</span><span class="t-sub" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:520px;font-weight:400">' + esc(m.message) + '</span></td>' +
              '<td>' + Ad.badge(m.status, m.status.charAt(0).toUpperCase() + m.status.slice(1)) + '</td><td class="nowrap">' + Ad.ago(m.created_at) + '</td></tr>';
          }).join('') + '</tbody></table></div>' + Ad.pager(d);
        if (openId) { var m0 = rows.filter(function (x) { return String(x.id) === String(openId); })[0]; openId = null; if (m0) open(m0); }
      }).catch(function (e) { if (ctx.alive()) list.innerHTML = '<div class="panel-body">' + C.errorState(e) + '</div>'; });
    }
    function setStatus(m, status) { return A('messages/' + m.id + '/', { method: 'PATCH', body: { status: status } }); }
    function open(m) {
      if (m.status === 'new') { setStatus(m, 'read').then(function () { Ad.refreshCounts(); load(); }); }
      var sh = Ad.sheet({
        title: m.subject, width: 720,
        html: '<div class="panel" style="margin-bottom:18px"><div class="panel-body"><div class="row" style="justify-content:space-between"><div><strong>' + esc(m.name) + '</strong> · <a href="mailto:' + esc(m.email) + '">' + esc(m.email) + '</a></div><span class="small muted">' + esc(C.fmtDateTime(m.created_at)) + '</span></div>' +
          '<div style="white-space:pre-wrap;margin-top:14px;line-height:1.65">' + esc(m.message) + '</div></div></div>' +
          '<form data-reply class="form-section"><h2>Reply by email</h2><div class="fs-body"><div class="field"><label for="rp-sub">Subject</label><input id="rp-sub" name="subject" maxlength="200" value="' + esc('Re: ' + m.subject) + '"></div>' +
          '<div class="field" style="margin-top:12px"><label for="rp-body">Message</label><textarea id="rp-body" name="body" rows="8" maxlength="20000">' + esc('Dear ' + m.name + ',\n\n\n\nWith best regards,\nEditorial Office, Clinova') + '</textarea></div>' +
          '<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-primary" type="submit">' + icon('send') + 'Send reply</button></div></div></form>' +
          '<div class="field"><label for="rp-note">Private notes</label><textarea id="rp-note" rows="4" maxlength="5000">' + esc(m.admin_note || '') + '</textarea><span class="hint">Replies you send are added here automatically.</span></div>',
        foot: '<div class="row"><button type="button" class="btn btn-ghost btn-sm" data-st="archived">' + icon('archive') + 'Archive</button><button type="button" class="btn btn-ghost btn-sm" data-st="spam">' + icon('alert') + 'Spam</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-delm style="color:var(--danger)">' + icon('trash') + 'Delete</button></div>' +
          '<div class="right"><button type="button" class="btn btn-outline" data-savenote>Save notes</button><button type="button" class="btn btn-ghost" data-sheet-close>Close</button></div>'
      });
      var body = sh.body.querySelector('#rp-body');
      setTimeout(function () { body.focus(); body.setSelectionRange(('Dear ' + m.name + ',\n\n').length, ('Dear ' + m.name + ',\n\n').length); }, 60);
      sh.body.querySelector('[data-reply]').addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target;
        C.busy(f.querySelector('button'), function () {
          return A('messages/' + m.id + '/reply/', { body: { subject: f.elements.subject.value, body: f.elements.body.value } }).then(function (d) {
            sh.close(true);
            C.toast(d.email_status === 'failed' ? 'The reply could not be sent. Check the email log.' : 'Reply sent to ' + m.email + '.', d.email_status === 'failed' ? 'error' : undefined);
            Ad.refreshCounts(); load();
          }).catch(function (err) { C.toast(err.message, 'error'); });
        });
      });
      sh.foot.querySelector('[data-savenote]').addEventListener('click', function (e) {
        C.busy(e.currentTarget, function () { return A('messages/' + m.id + '/', { method: 'PATCH', body: { admin_note: sh.body.querySelector('#rp-note').value } }).then(function () { sh.dirty = false; C.toast('Notes saved.'); load(); }).catch(function (err) { C.toast(err.message, 'error'); }); });
      });
      $$('[data-st]', sh.foot).forEach(function (b) {
        b.addEventListener('click', function () { setStatus(m, b.getAttribute('data-st')).then(function () { sh.close(true); C.toast(b.getAttribute('data-st') === 'spam' ? 'Marked as spam.' : 'Archived.'); Ad.refreshCounts(); load(); }).catch(function (err) { C.toast(err.message, 'error'); }); });
      });
      sh.foot.querySelector('[data-delm]').addEventListener('click', function () {
        C.confirm({ title: 'Delete this message?', message: 'It will be removed permanently.', confirm: 'Delete', danger: true }).then(function (yes) {
          if (yes) A('messages/' + m.id + '/', { method: 'DELETE' }).then(function () { sh.close(true); C.toast('Message deleted.'); Ad.refreshCounts(); load(); }).catch(function (err) { C.toast(err.message, 'error'); });
        });
      });
    }
    tabs.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (!b) return; st.status = b.getAttribute('data-tab'); st.page = 1; sync(); load(); });
    Ad.onSearch(ctx.el, function (v) { st.q = v; st.page = 1; sync(); load(); });
    Ad.onPage(list, function (p) { st.page = p; sync(); load(); });
    list.addEventListener('click', function (e) { var tr = e.target.closest('tr[data-open]'); if (!tr) return; var m = rows.filter(function (x) { return String(x.id) === tr.getAttribute('data-open'); })[0]; if (m) open(m); });
    return load();
  });
})();
