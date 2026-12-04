/* Author portal: sign-in, registration, password reset, submission wizard, tracking and profile.
   Routes (hash): #login #register #forgot #reset=<token> | (signed in) #  #submit  #submissions[/filter]
   #s/<id>  #edit/<id>/<step>  #profile */
(function () {
  'use strict';
  var C = window.Clinova, esc = C.esc, icon = C.icon, $ = C.$, $$ = C.$$;
  var root, me = null, draft = null, notice = '';
  var siteReady = new Promise(function (resolve) { C.onSite(resolve); });

  var STEPS = ['Article type', 'Title & abstract', 'Authors', 'Files', 'Ethics & disclosures', 'Reviewers & note', 'Review & submit'];
  var DECLS = [
    ['original', 'The manuscript is original, has not been published before and is not under consideration by another journal.'],
    ['ethics', 'The work complies with the ethical standards of the authors’ institutions and the Declaration of Helsinki; approvals are stated in the manuscript.'],
    ['consent', 'Informed consent was obtained from all participants where required, and no patient can be identified from the manuscript or images.'],
    ['copyright', 'All authors agree to publication under the journal’s Creative Commons licence if the manuscript is accepted.'],
    ['ai', 'Any use of artificial-intelligence tools is disclosed, and the authors take full responsibility for the content.']
  ];
  var ANSWER = { approved: 'Approved', waived: 'Waived', not_required: 'Not required', obtained: 'Obtained', not_applicable: 'Not applicable', yes: 'Yes', no: 'No' };
  var DOCS = '.doc,.docx,.pdf,.odt,.rtf';
  var IMAGES = '.jpg,.jpeg,.png,.tif,.tiff,.gif,.webp';
  var FILE_GROUPS = [
    { cat: 'cover_letter', label: 'Cover letter / title page', req: true, accept: DOCS, hint: 'Full title; every author with highest degree and affiliation; corresponding author’s address, phone and email; running title.' },
    { cat: 'manuscript', label: 'Main manuscript', req: true, accept: DOCS + ',.tex', hint: 'Title, abstract, keywords, main text and references — without author names or embedded figures.' },
    { cat: 'figure', label: 'Figures', multi: true, accept: IMAGES, hint: 'TIFF or JPEG at 300 DPI or more, one file per figure.' },
    { cat: 'supplementary', label: 'Supplementary files', multi: true, accept: DOCS + ',.xls,.xlsx,.ppt,.pptx,.tex,.csv,.txt,' + IMAGES, hint: 'Additional data, tables or appendices.' },
    { cat: 'guideline', label: 'Reporting checklist', accept: DOCS, hint: 'CONSORT, STROBE, PRISMA, CARE or similar, where applicable.' },
    { cat: 'copyright', label: 'Copyright form', accept: DOCS + ',.jpg,.jpeg,.png', hint: 'Signed form. It can also be sent after acceptance.' },
    { cat: 'disclosure', label: 'Disclosure form', accept: DOCS + ',.jpg,.jpeg,.png', hint: 'ICMJE conflict-of-interest disclosure, if available.' },
    { cat: 'video', label: 'Video', multi: true, accept: '.mp4,.mov,.webm', hint: 'MP4, MOV or WebM, up to 100 MB.' }
  ];
  var RESPONSE_GROUP = { cat: 'response', label: 'Response to reviewers', req: true, accept: DOCS, hint: 'A point-by-point reply to the editor’s and reviewers’ comments.' };

  function A(path, opts) { opts = opts || {}; opts.auth = 'author'; return C.api(path, opts); }
  function vid() { try { return localStorage.getItem('clinova.vid') || ''; } catch (e) { return ''; } }
  function words(t) { return (String(t || '').trim().match(/\S+/g) || []).length; }
  function statusBadge(s) { return '<span class="status st-' + esc(s.status) + '">' + esc(s.status_label || s.status) + '</span>'; }
  function cfg() { return C.section('submission'); }
  function go(h) { if (location.hash.replace(/^#/, '') === h) route(); else location.hash = h; }
  function scrollTop() { window.scrollTo({ top: Math.max(0, root.getBoundingClientRect().top + window.scrollY - 80), behavior: 'smooth' }); }

  /* ================================================================ auth screens */
  function authLayout(title, sub, formHtml, asideTitle) {
    root.innerHTML = '<div class="auth-wrap"><aside class="auth-aside"><span class="eyebrow" style="color:var(--gold-light)">Author portal</span>' +
      '<h1>' + esc(asideTitle || 'Publish your research with Clinova') + '</h1>' +
      '<p>One account lets you submit manuscripts, upload revisions and follow every step of peer review.</p><ul>' +
      '<li>' + icon('check-circle') + '<span><strong>Free to submit and publish</strong> — no fees of any kind.</span></li>' +
      '<li>' + icon('shield') + '<span><strong>Double-blind peer review</strong> by subject experts.</span></li>' +
      '<li>' + icon('activity') + '<span><strong>Live status tracking</strong> with email updates at every decision.</span></li>' +
      '<li>' + icon('unlock') + '<span><strong>Open access</strong> — your work is free to read worldwide.</span></li>' +
      '</ul></aside><div class="auth-card"><h2>' + esc(title) + '</h2><p class="sub">' + sub + '</p>' + formHtml + '</div></div>';
  }
  function pwField(name, label, autocomplete, meter) {
    return '<div class="field"><label for="f-' + name + '">' + esc(label) + '</label><div class="pw-wrap"><input id="f-' + name + '" name="' + name + '" type="password" autocomplete="' + autocomplete + '" required maxlength="128">' +
      '<button class="pw-toggle" type="button" data-pw="f-' + name + '">Show</button></div>' + (meter ? '<div class="pw-meter"><i></i></div><span class="hint">At least 8 characters, mixing letters with numbers or symbols.</span>' : '') + '</div>';
  }
  function bindPw(scope) {
    $$('[data-pw]', scope).forEach(function (b) {
      b.addEventListener('click', function () { var i = document.getElementById(b.getAttribute('data-pw')); var show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide' : 'Show'; });
    });
    $$('.pw-meter', scope).forEach(function (m) {
      var input = m.parentNode.querySelector('input');
      input.addEventListener('input', function () {
        var v = input.value, s = 0;
        if (v.length >= 8) s++; if (v.length >= 12) s++; if (/[a-z]/i.test(v) && /\d/.test(v)) s++; if (/[^a-z0-9]/i.test(v)) s++;
        var bar = m.querySelector('i');
        bar.style.width = (s * 25) + '%';
        bar.style.background = s <= 1 ? 'var(--danger)' : s === 2 ? 'var(--warning)' : 'var(--success)';
      });
    });
  }
  function afterSignIn(data, persist) {
    C.auth.set('author', data.token, persist !== false);
    me = null;
    C.renderShell();
    var next = sessionStorage.getItem('clinova.next') || '';
    sessionStorage.removeItem('clinova.next');
    go(next && ['login', 'register', 'forgot'].indexOf(next) < 0 ? next : '');
  }

  function viewLogin(msg) {
    msg = msg || notice; notice = '';
    authLayout('Sign in', 'New to Clinova? <a href="#register">Create a free account</a>',
      (msg ? '<div class="alert alert-info" style="margin-bottom:16px">' + icon('info') + '<div>' + esc(msg) + '</div></div>' : '') +
      '<form id="login-form" novalidate><div data-form-alert hidden></div>' +
      '<div class="field"><label for="f-email">Email address</label><input id="f-email" name="email" type="email" autocomplete="email" required maxlength="254"></div>' +
      pwField('password', 'Password', 'current-password') +
      '<div class="row between" style="margin:14px 0 20px"><label class="check"><input type="checkbox" name="remember" checked> Keep me signed in</label><a class="small" href="#forgot">Forgot password?</a></div>' +
      '<button class="btn btn-primary btn-block btn-lg" type="submit">Sign in</button></form>' +
      '<p class="auth-switch">Editors and staff: use the <a href="/admin/">admin panel</a>.</p>');
    var f = $('#login-form'); bindPw(f);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = C.formValues(f);
      if (!v.email || !f.elements.password.value) return C.showErrors(f, { message: 'Enter your email and password.' });
      C.busy(f.querySelector('[type=submit]'), function () {
        return C.api('auth/login/', { body: { email: v.email, password: f.elements.password.value, _v: vid() } })
          .then(function (d) { afterSignIn(d, v.remember); }).catch(function (err) { C.showErrors(f, err); });
      });
    });
    $('#f-email').focus();
  }

  function viewRegister() {
    authLayout('Create your author account', 'Already registered? <a href="#login">Sign in</a>',
      '<form id="reg-form" novalidate><div data-form-alert hidden></div><div class="form-grid">' +
      '<div class="field"><label for="f-title">Title</label><select id="f-title" name="title"><option value="">—</option><option>Dr.</option><option>Prof.</option><option>Mr.</option><option>Ms.</option><option>Mrs.</option><option>Mx.</option></select></div>' +
      '<div class="field"><label for="f-first">First name <span class="req">*</span></label><input id="f-first" name="first_name" autocomplete="given-name" required maxlength="100"></div>' +
      '<div class="field full"><label for="f-last">Last name</label><input id="f-last" name="last_name" autocomplete="family-name" maxlength="100"></div>' +
      '<div class="field full"><label for="f-email">Email address <span class="req">*</span></label><input id="f-email" name="email" type="email" autocomplete="email" required maxlength="254"></div>' +
      '<div class="full">' + pwField('password', 'Password *', 'new-password', true) + '</div>' +
      '<div class="field full"><label for="f-inst">Institution</label><input id="f-inst" name="institution" autocomplete="organization" maxlength="300"></div>' +
      '<div class="field full"><label for="f-country">Country</label><input id="f-country" name="country" autocomplete="country-name" maxlength="80"></div>' +
      '</div><label class="check" style="margin:18px 0"><input type="checkbox" name="agree"> <span>I agree to the <a href="/page.html?slug=privacy-policy" target="_blank">privacy policy</a> and to receive emails about my submissions.</span></label>' +
      '<button class="btn btn-primary btn-block btn-lg" type="submit">Create account</button></form>', 'Join the Clinova author community');
    var f = $('#reg-form'); bindPw(f);
    var extra = C.protectForm(f);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = C.formValues(f), pw = f.elements.password.value, bad = {};
      if (!v.first_name) bad.first_name = 'Please enter your first name.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email || '')) bad.email = 'Please enter a valid email address.';
      if (pw.length < 8) bad.password = 'Use at least 8 characters.';
      if (Object.keys(bad).length) return C.showErrors(f, { message: 'Please check the highlighted fields.', fields: bad });
      if (!v.agree) return C.showErrors(f, { message: 'Please accept the privacy policy to create an account.' });
      C.busy(f.querySelector('[type=submit]'), function () {
        return C.api('auth/register/', { body: Object.assign({ title: v.title, first_name: v.first_name, last_name: v.last_name, email: v.email, password: pw, institution: v.institution, country: v.country, _v: vid() }, extra()) })
          .then(function (d) { C.toast('Welcome to Clinova! Your account is ready.'); afterSignIn(d, true); })
          .catch(function (err) { C.showErrors(f, err); });
      });
    });
    $('#f-first').focus();
  }

  function viewForgot() {
    authLayout('Reset your password', 'Remembered it? <a href="#login">Sign in</a>',
      '<form id="forgot-form" novalidate><div data-form-alert hidden></div><p class="small muted" style="margin-top:0">Enter the email address of your account. We will send a link to choose a new password; it is valid for 60 minutes.</p>' +
      '<div class="field"><label for="f-email">Email address</label><input id="f-email" name="email" type="email" autocomplete="email" required maxlength="254"></div>' +
      '<button class="btn btn-primary btn-block btn-lg" style="margin-top:18px" type="submit">Send reset link</button></form>');
    var f = $('#forgot-form');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = f.elements.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return C.showErrors(f, { message: 'Please enter a valid email address.', fields: { email: 'Please enter a valid email address.' } });
      C.busy(f.querySelector('[type=submit]'), function () {
        return C.api('auth/forgot/', { body: { email: email } }).then(function (d) {
          f.innerHTML = '<div class="alert alert-success">' + icon('check-circle') + '<div>' + esc(d.message || 'If an account exists for that email, a reset link is on its way.') + ' Check your spam folder if it does not arrive within a few minutes.</div></div>' +
            '<a class="btn btn-ghost btn-block" style="margin-top:16px" href="#login">Back to sign in</a>';
        }).catch(function (err) { C.showErrors(f, err); });
      });
    });
    $('#f-email').focus();
  }

  function viewReset(token) {
    authLayout('Choose a new password', 'For your security, all other sessions will be signed out.',
      '<form id="reset-form" novalidate><div data-form-alert hidden></div>' + pwField('password', 'New password', 'new-password', true) +
      '<div class="field" style="margin-top:14px"><label for="f-confirm">Repeat new password</label><input id="f-confirm" name="confirm" type="password" autocomplete="new-password" required maxlength="128"></div>' +
      '<button class="btn btn-primary btn-block btn-lg" style="margin-top:18px" type="submit">Save new password</button></form>');
    var f = $('#reset-form'); bindPw(f);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var pw = f.elements.password.value;
      if (pw.length < 8) return C.showErrors(f, { message: 'Use at least 8 characters.', fields: { password: 'Use at least 8 characters.' } });
      if (pw !== f.elements.confirm.value) return C.showErrors(f, { message: 'The two passwords do not match.', fields: { confirm: 'The passwords do not match.' } });
      C.busy(f.querySelector('[type=submit]'), function () {
        return C.api('auth/reset/', { body: { token: token, password: pw } }).then(function (d) {
          C.toast('Your password has been changed.'); afterSignIn(d, true);
        }).catch(function (err) { C.showErrors(f, err); });
      });
    });
  }

  /* ================================================================ signed-in frame */
  function ensureMe(force) {
    if (me && !force) return Promise.resolve(me);
    return A('auth/me/').then(function (d) { me = d; return d; });
  }
  function navLink(hash, ic, label, active, badge) {
    return '<a href="#' + hash + '" class="' + (active === hash ? 'active' : '') + '">' + icon(ic) + esc(label) + (badge ? '<span class="count">' + esc(badge) + '</span>' : '') + '</a>';
  }
  function frame(active, html) {
    var a = me.author, c = me.counts || {};
    root.innerHTML = '<div class="app"><nav class="app-nav" aria-label="Author portal">' +
      '<div class="who"><span class="avatar">' + esc(C.initials(a.full_name || a.first_name)) + '</span><div><strong>' + esc([a.title, a.full_name].filter(Boolean).join(' ')) + '</strong><span>' + esc(a.email) + '</span></div></div>' +
      navLink('', 'grid', 'Overview', active) + navLink('submit', 'plus', 'New submission', active) +
      navLink('submissions', 'file-text', 'My submissions', active, c.revision_requested || '') + navLink('profile', 'user', 'Profile & security', active) +
      '<div class="sep"></div><a href="/guidelines.html">' + icon('book') + 'Author guidelines</a><a href="/contact.html">' + icon('mail') + 'Help & contact</a>' +
      '<button class="navlink" type="button" data-signout>' + icon('logout') + 'Sign out</button></nav>' +
      '<div class="app-main" id="app-main">' + html + '</div></div>';
  }
  function signOut() {
    var t = C.auth.get('author');
    if (t) A('auth/logout/', { method: 'POST' }).catch(function () {});
    C.auth.clear('author'); me = null; draft = null;
    C.renderShell();
    notice = 'You have been signed out.';
    go('login');
  }

  /* ================================================================ overview & lists */
  var ACTIVE = ['submitted', 'screening', 'under_review', 'revised'];
  function subRow(s) {
    var editable = s.status === 'draft' || s.status === 'revision_requested';
    var href = s.status === 'draft' ? '#edit/' + s.submission_id + '/' + Math.min(Math.max(s.step || 1, 1), 7) : '#s/' + s.submission_id;
    return '<tr><td class="mono nowrap">' + esc(s.submission_id) + '</td>' +
      '<td class="t-title"><a href="' + href + '">' + esc(s.title || 'Untitled draft') + '</a><span class="t-sub">' + esc(s.article_type || 'Article type not chosen') + '</span></td>' +
      '<td>' + statusBadge(s) + '</td><td class="nowrap small muted" title="' + esc(C.fmtDateTime(s.updated_at)) + '">' + esc(C.timeAgo(s.updated_at)) + '</td>' +
      '<td class="actions"><a class="btn btn-sm ' + (editable ? 'btn-primary' : 'btn-ghost') + '" href="' + href + '">' +
      (s.status === 'draft' ? 'Continue' : s.status === 'revision_requested' ? 'Respond' : 'View') + '</a></td></tr>';
  }
  function subTable(list) {
    if (!list.length) return '<div class="empty-sm">No submissions here yet.</div>';
    return '<div class="table-scroll"><table class="table"><thead><tr><th>ID</th><th>Title</th><th>Status</th><th>Updated</th><th></th></tr></thead><tbody>' + list.map(subRow).join('') + '</tbody></table></div>';
  }

  function viewOverview() {
    Promise.all([ensureMe(true), A('submissions/')]).then(function (r) {
      var subs = r[1], c = me.counts || {};
      var sum = function (keys) { return keys.reduce(function (n, k) { return n + (c[k] || 0); }, 0); };
      var revisions = subs.filter(function (s) { return s.status === 'revision_requested'; });
      var a = me.author;
      var html = '<div class="app-head"><div><h1>Welcome, ' + esc([a.title, a.first_name].filter(Boolean).join(' ')) + '</h1><p>Manage your manuscripts and follow their progress through peer review.</p></div>' +
        '<a class="btn btn-primary" href="#submit">' + icon('plus') + 'New submission</a></div>' +
        revisions.map(function (s) {
          return '<div class="callout-warn" style="margin-bottom:14px">' + icon('alert') + '<div><strong>Revision requested — ' + esc(s.submission_id) + '</strong><br><span class="small">' + esc(s.title) + '</span><br>' +
            '<a class="btn btn-sm btn-primary" style="margin-top:10px" href="#s/' + esc(s.submission_id) + '">Read the editor’s comments and respond</a></div></div>';
        }).join('') +
        '<div class="kpis">' +
        '<div class="kpi"><div class="kpi-label">Drafts</div><div class="kpi-value">' + (c.draft || 0) + '</div><div class="kpi-sub">Not yet submitted</div></div>' +
        '<div class="kpi maroon"><div class="kpi-label">In progress</div><div class="kpi-value">' + sum(ACTIVE.concat('revision_requested')) + '</div><div class="kpi-sub">With the editorial office</div></div>' +
        '<div class="kpi"><div class="kpi-label">Accepted</div><div class="kpi-value">' + sum(['accepted', 'published']) + '</div><div class="kpi-sub">' + (c.published || 0) + ' published</div></div>' +
        '<div class="kpi"><div class="kpi-label">Total</div><div class="kpi-value">' + subs.length + '</div><div class="kpi-sub">All manuscripts</div></div></div>' +
        '<div class="split-2"><div class="panel"><div class="panel-head"><h2>Recent submissions</h2><a class="small" href="#submissions">View all</a></div><div class="panel-body flush">' +
        (subs.length ? subTable(subs.slice(0, 6)) : '<div class="empty-sm">' + icon('file-text', 'lg') + '<p style="margin:8px 0 14px">You have not started a submission yet.</p><a class="btn btn-primary" href="#submit">' + icon('send') + 'Start your first submission</a></div>') +
        '</div></div><div><div class="panel"><div class="panel-head"><h3>Before you submit</h3></div><div class="panel-body"><ul class="side-list">' +
        '<li><a href="/guidelines.html">Author guidelines</a><small>Manuscript preparation and required documents</small></li>' +
        '<li><a href="/guidelines.html#article-types">Article types</a><small>Word limits and formats</small></li>' +
        '<li><a href="/policies.html">Publication ethics</a><small>Consent, approvals, AI use and conflicts</small></li></ul></div></div>' +
        '<div class="panel"><div class="panel-body"><strong>Need help?</strong><p class="small muted" style="margin:6px 0 12px">Write to the editorial office and quote your manuscript ID.</p><a class="btn btn-ghost btn-sm" href="/contact.html">' + icon('mail') + 'Contact us</a></div></div></div></div>';
      frame('', html);
    }).catch(fatal);
  }

  var FILTERS = [['all', 'All'], ['draft', 'Drafts'], ['active', 'In progress'], ['action', 'Action needed'], ['done', 'Completed']];
  var PICK = {
    all: function () { return true; }, draft: function (s) { return s.status === 'draft'; },
    active: function (s) { return ACTIVE.indexOf(s.status) > -1; }, action: function (s) { return s.status === 'revision_requested'; },
    done: function (s) { return ['accepted', 'published', 'rejected', 'withdrawn'].indexOf(s.status) > -1; }
  };
  function viewList(filter) {
    if (!PICK[filter]) filter = 'all';
    A('submissions/').then(function (subs) {
      frame('submissions', '<div class="app-head"><div><h1>My submissions</h1><p>' + C.plural(subs.length, 'manuscript') + ' in total.</p></div><a class="btn btn-primary" href="#submit">' + icon('plus') + 'New submission</a></div>' +
        '<div class="pill-nav" style="margin-bottom:16px">' + FILTERS.map(function (f) {
          return '<a href="#submissions/' + f[0] + '" class="' + (filter === f[0] ? 'is-active' : '') + '">' + esc(f[1]) + ' (' + subs.filter(PICK[f[0]]).length + ')</a>';
        }).join('') + '</div><div class="panel"><div class="panel-body flush">' + subTable(subs.filter(PICK[filter])) + '</div></div>');
    }).catch(fatal);
  }

  /* ================================================================ new submission */
  function viewNew() {
    Promise.all([A('submissions/'), siteReady]).then(function (r) {
      var drafts = r[0].filter(function (s) { return s.status === 'draft'; });
      var open = cfg().open !== false;
      frame('submit', '<div class="app-head"><div><h1>New submission</h1><p>Seven short steps. Your work is saved as a draft after each one.</p></div></div>' +
        (!open ? '<div class="callout-warn">' + icon('alert') + '<div><strong>Submissions are closed</strong><br>' + esc(cfg().closed_message || 'Please check back soon.') + '</div></div>' :
          '<div class="split-2"><div class="panel"><div class="panel-body"><h2 style="font-size:1.3rem">Start a new manuscript</h2>' +
          '<p class="muted">Have these ready before you begin:</p><ul class="prose" style="font-size:.95rem">' +
          '<li>Cover letter / title page with every author’s details</li><li>Main manuscript without author names (Word preferred)</li>' +
          '<li>Figures (TIFF or JPEG, 300 DPI) and any supplementary files</li><li>Ethics approval and consent details, if applicable</li></ul>' +
          '<button class="btn btn-primary btn-lg" type="button" data-start>' + icon('send') + 'Start submission</button></div></div>' +
          '<div class="panel"><div class="panel-head"><h3>Unfinished drafts</h3></div><div class="panel-body">' +
          (drafts.length ? '<ul class="side-list">' + drafts.map(function (d) {
            return '<li><a href="#edit/' + esc(d.submission_id) + '/' + Math.min(Math.max(d.step || 1, 1), 7) + '">' + esc(d.title || 'Untitled draft') + '</a><small>' + esc(d.submission_id) + ' · saved ' + esc(C.timeAgo(d.updated_at)) + '</small></li>';
          }).join('') + '</ul>' : '<p class="small muted" style="margin:0">No drafts. Start a new submission on the left.</p>') + '</div></div></div>'));
      var b = $('[data-start]');
      if (b) b.addEventListener('click', function () {
        C.busy(b, function () {
          return A('submissions/', { body: { step: 1, _v: vid() } }).then(function (s) { draft = s; go('edit/' + s.submission_id + '/1'); })
            .catch(function (e) { C.toast(e.message, 'error'); });
        });
      });
    }).catch(fatal);
  }

  /* ================================================================ detail */
  var TRACK = [['submitted', 'Submitted'], ['screening', 'Screening'], ['under_review', 'Peer review'], ['decision', 'Decision'], ['published', 'Published']];
  function trackerHtml(s) {
    var idx = { submitted: 0, screening: 1, under_review: 2, revision_requested: 2, revised: 2, accepted: 3, rejected: 3, published: 4 }[s.status];
    if (idx == null) return '';
    return '<div class="tracker" style="--n:5">' + TRACK.map(function (t, i) {
      var label = i === 3 && s.status === 'accepted' ? 'Accepted' : i === 3 && s.status === 'rejected' ? 'Not accepted' : t[1];
      if (i === 2 && s.status === 'revision_requested') label = 'Revision requested';
      var cls = i < idx ? 'done' : i === idx ? (s.status === 'rejected' ? 'current bad' : (s.status === 'published' ? 'done' : 'current')) : '';
      return '<div class="tk ' + cls + '">' + esc(label) + '</div>';
    }).join('') + '</div>';
  }
  var STATUS_LABELS = {
    draft: 'Returned to draft', submitted: 'Submitted', screening: 'Editorial screening started', under_review: 'Sent for peer review',
    revision_requested: 'Revision requested', revised: 'Revised manuscript received', accepted: 'Accepted for publication',
    rejected: 'Decision: not accepted', published: 'Published', withdrawn: 'Withdrawn'
  };
  var EVENT_LABEL = { created: 'Draft started', submitted: 'Manuscript submitted', status: 'Status updated', note: 'Message from the editorial office', file: 'File uploaded', email: 'Email sent' };
  function timelineHtml(events) {
    if (!events.length) return '<div class="empty-sm">No activity yet.</div>';
    return '<ul class="timeline">' + events.slice().reverse().map(function (e) {
      var title = e.kind === 'status' && e.to_status ? STATUS_LABELS[e.to_status] || e.to_status : (EVENT_LABEL[e.kind] || 'Update');
      var ic = e.kind === 'status' || e.kind === 'submitted' ? 'check' : e.kind === 'note' ? 'message' : e.kind === 'file' ? 'upload' : 'clock';
      return '<li class="' + (e.kind === 'status' || e.kind === 'submitted' ? 'is-status' : '') + '"><span class="dot">' + icon(ic) + '</span>' +
        '<div class="what">' + esc(title) + '</div><div class="when">' + esc(C.fmtDateTime(e.created_at)) + '</div>' +
        (e.message ? '<div class="msg">' + esc(e.message) + '</div>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  function fileList(files, canDelete) {
    if (!files.length) return '<div class="empty-sm">No files.</div>';
    return files.map(function (f) {
      return '<div class="file-row" data-file="' + f.id + '"><span class="fi">' + icon('file') + '</span><div class="fn"><strong title="' + esc(f.name) + '">' + esc(f.name) + '</strong><span>' +
        esc(f.category_label) + ' · ' + esc(C.fmtBytes(f.size)) + (f.revision_round ? ' · revision ' + f.revision_round : '') + (f.uploaded_by && f.uploaded_by !== 'author' ? ' · from the editorial office' : '') + '</span></div>' +
        '<button class="icon-btn" type="button" title="Download" aria-label="Download ' + esc(f.name) + '" data-dl="' + f.id + '">' + icon('download') + '</button>' +
        (canDelete && canDelete(f) ? '<button class="icon-btn danger" type="button" title="Remove" aria-label="Remove ' + esc(f.name) + '" data-del="' + f.id + '">' + icon('trash') + '</button>' : '') + '</div>';
    }).join('');
  }
  function bindDownloads(scope, s) {
    scope.addEventListener('click', function (e) {
      var b = e.target.closest('[data-dl]'); if (!b) return;
      var f = s.files.filter(function (x) { return String(x.id) === b.getAttribute('data-dl'); })[0];
      C.busy(b, function () { return C.download('submissions/' + s.submission_id + '/files/' + b.getAttribute('data-dl') + '/download/', 'author', f && f.name).catch(function (err) { C.toast(err.message, 'error'); }); });
    });
  }

  function viewDetail(sid) {
    A('submissions/' + encodeURIComponent(sid) + '/').then(function (s) {
      draft = s;
      var lastReq = s.events.filter(function (e) { return e.to_status === 'revision_requested' && e.message; }).pop();
      var canWithdraw = ['draft', 'published', 'rejected', 'withdrawn'].indexOf(s.status) < 0;
      var html = '<p style="margin:0 0 10px"><a class="small" href="#submissions">← My submissions</a></p>' +
        '<div class="app-head"><div><span class="mono muted">' + esc(s.submission_id) + '</span><h1 style="margin-top:4px">' + esc(s.title || 'Untitled draft') + '</h1>' +
        '<p>' + esc(s.article_type || '') + (s.submitted_at ? ' · submitted ' + esc(C.fmtDate(s.submitted_at, 'long')) : '') + '</p></div><div>' + statusBadge(s) + '</div></div>';
      if (s.status === 'draft') {
        html += '<div class="callout-warn" style="margin-bottom:18px">' + icon('info') + '<div><strong>This submission is not finished yet.</strong> It has not been sent to the editorial office.<div class="row" style="margin-top:10px">' +
          '<a class="btn btn-primary btn-sm" href="#edit/' + esc(s.submission_id) + '/' + Math.min(Math.max(s.step, 1), 7) + '">Continue submission</a><button class="btn btn-ghost btn-sm" type="button" data-delete>Delete draft</button></div></div></div>';
      }
      if (s.status === 'revision_requested') {
        html += '<div class="callout-warn" style="margin-bottom:18px">' + icon('alert') + '<div><strong>The editor has requested a revision.</strong>' +
          (lastReq ? '<div class="msg" style="margin:10px 0;white-space:pre-wrap;background:#fff;border:1px solid #F2DCC1;border-radius:8px;padding:10px 12px">' + esc(lastReq.message) + '</div>' : '') +
          '<a class="btn btn-primary btn-sm" href="#edit/' + esc(s.submission_id) + '/4">Upload revised files and respond</a></div></div>';
      }
      if (s.status !== 'draft' && s.status !== 'withdrawn') html += '<div class="panel" style="margin-bottom:20px"><div class="panel-body">' + trackerHtml(s) + '</div></div>';
      html += '<div class="split-2"><div><div class="panel"><div class="panel-head"><h2>Timeline</h2></div><div class="panel-body">' + timelineHtml(s.events) + '</div></div>' +
        '<div class="panel"><div class="panel-head"><h2>Manuscript details</h2></div><div class="panel-body"><table class="summary-table"><tbody>' +
        row('Article type', s.article_type) + row('Subspecialty', s.subspecialty) + row('Running title', s.running_title) + row('Keywords', s.keywords) +
        row('Authors', s.authors.map(function (a) { return [a.first_name, a.last_name].join(' ').trim() + (a.is_corresponding ? ' (corresponding)' : ''); }).join(', ')) +
        row('Abstract', s.abstract) + '</tbody></table></div></div></div>' +
        '<div><div class="panel" id="files-panel"><div class="panel-head"><h3>Files</h3></div><div class="panel-body">' + fileList(s.files) + '</div></div>' +
        (canWithdraw ? '<div class="panel"><div class="panel-body"><strong>Withdraw manuscript</strong><p class="small muted" style="margin:6px 0 12px">If you no longer wish this manuscript to be considered, you can withdraw it. This cannot be undone.</p><button class="btn btn-ghost btn-sm" type="button" data-withdraw>' + icon('close') + 'Withdraw</button></div></div>' : '') +
        '</div></div>';
      frame('submissions', html);
      bindDownloads($('#files-panel'), s);
      var del = $('[data-delete]');
      if (del) del.addEventListener('click', function () {
        C.confirm({ title: 'Delete this draft?', message: 'The draft and its uploaded files will be deleted permanently.', confirm: 'Delete draft', danger: true }).then(function (yes) {
          if (!yes) return;
          A('submissions/' + s.submission_id + '/', { method: 'DELETE' }).then(function () { C.toast('Draft deleted.'); go('submissions'); }).catch(function (e) { C.toast(e.message, 'error'); });
        });
      });
      var wd = $('[data-withdraw]');
      if (wd) wd.addEventListener('click', function () {
        C.confirm({
          title: 'Withdraw ' + s.submission_id + '?', message: 'The editorial office will be told that you have withdrawn this manuscript. This cannot be undone.', confirm: 'Withdraw manuscript', danger: true,
          extraHtml: '<div class="field" style="margin-top:12px"><label for="wd-reason">Reason (optional)</label><textarea id="wd-reason" rows="3" maxlength="2000"></textarea></div>',
          collect: function (el) { return { reason: el.querySelector('#wd-reason').value }; }
        }).then(function (r) {
          if (!r) return;
          A('submissions/' + s.submission_id + '/withdraw/', { body: { reason: r.reason || '' } }).then(function () { C.toast('Manuscript withdrawn.'); viewDetail(sid); }).catch(function (e) { C.toast(e.message, 'error'); });
        });
      });
    }).catch(function (e) { if (e.status === 404) { frame('submissions', C.emptyState('Submission not found', 'It may have been deleted.', 'file-text')); return; } fatal(e); });
  }
  function row(label, value) { return value ? '<tr><th>' + esc(label) + '</th><td>' + esc(value) + '</td></tr>' : ''; }

  /* ================================================================ wizard */
  function viewWizard(sid, step) {
    var load = draft && draft.submission_id === sid ? Promise.resolve(draft) : A('submissions/' + encodeURIComponent(sid) + '/');
    Promise.all([load, siteReady]).then(function (r) {
      draft = r[0];
      if (!draft.is_author_editable) { go('s/' + sid); return; }
      var revision = draft.status === 'revision_requested';
      if (!step) step = revision ? 4 : Math.min(Math.max(draft.step || 1, 1), 7);
      step = Math.min(Math.max(step, 1), 7);
      frame(revision ? 'submissions' : 'submit',
        '<div class="app-head"><div><span class="mono muted">' + esc(draft.submission_id) + (revision ? ' · revision ' + draft.revision_round : '') + '</span>' +
        '<h1 style="margin-top:4px">' + (revision ? 'Revise your manuscript' : 'Submit a manuscript') + '</h1></div>' +
        '<div class="row"><span class="save-state" id="save-state"></span><a class="btn btn-ghost btn-sm" href="#s/' + esc(draft.submission_id) + '">Save &amp; exit</a></div></div>' +
        '<nav class="stepper" aria-label="Submission steps">' + STEPS.map(function (t, i) {
          var n = i + 1;
          return '<button type="button" data-step="' + n + '"' + (n === step ? ' aria-current="step"' : '') + ' class="' + (n < Math.max(draft.step, step) && n !== step ? 'done' : '') + '"><span>' + esc(t) + '</span></button>';
        }).join('') + '</nav>' +
        '<form class="panel" id="wz" novalidate><div class="panel-head"><h2>' + step + '. ' + esc(STEPS[step - 1]) + '</h2><span class="small muted">Step ' + step + ' of 7</span></div>' +
        '<div data-form-alert hidden style="margin:16px 20px 0"></div><div class="panel-body" id="wz-body"></div><div class="wizard-foot"><div>' + (step > 1 ? '<button class="btn btn-ghost" type="button" data-nav="' + (step - 1) + '">' + icon('arrow-left') + 'Back</button>' : '') + '</div>' +
        '<div class="row">' + (step < 7 ? '<button class="btn btn-ghost" type="button" data-save>Save draft</button><button class="btn btn-primary" type="submit">Save &amp; continue' + icon('arrow-right') + '</button>' : '') + '</div></div></form>');
      var body = $('#wz-body');
      STEP_RENDER[step](body);
      var form = $('#wz');
      form.addEventListener('submit', function (e) { e.preventDefault(); if (step < 7) save(step, step + 1); });
      $$('[data-nav]', root).forEach(function (b) { b.addEventListener('click', function () { save(step, +b.getAttribute('data-nav')); }); });
      $$('.stepper [data-step]', root).forEach(function (b) { b.addEventListener('click', function () { var n = +b.getAttribute('data-step'); if (n !== step) save(step, n); }); });
      var sv = $('[data-save]'); if (sv) sv.addEventListener('click', function () { save(step, null); });
      scrollTop();
    }).catch(function (e) { if (e.status === 404) { frame('submissions', C.emptyState('Submission not found', '', 'file-text')); return; } fatal(e); });
  }

  function setSaveState(text, isError) {
    var el = $('#save-state'); if (!el) return;
    el.innerHTML = (isError ? icon('alert') : icon('check')) + esc(text);
    el.style.color = isError ? 'var(--danger)' : '';
  }

  function save(step, next) {
    var form = $('#wz');
    var data;
    try { data = STEP_COLLECT[step](form); } catch (problem) { C.showErrors(form, problem); return; }
    if (data === null) { if (next) go('edit/' + draft.submission_id + '/' + next); return; }
    data.step = Math.max(draft.step || 1, next || step);
    var btn = form.querySelector('[type=submit]') || form.querySelector('[data-save]');
    setSaveState('Saving…');
    C.busy(btn, function () {
      return A('submissions/' + draft.submission_id + '/', { method: 'PATCH', body: data }).then(function (s) {
        draft = s;
        setSaveState('Saved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        if (next) go('edit/' + draft.submission_id + '/' + next); else C.toast('Draft saved.');
      }).catch(function (err) { setSaveState('Not saved', true); C.showErrors(form, err); });
    });
  }

  /* ---------- step 1 */
  function step1(body) {
    var site = C.site || {}, s = draft;
    var types = (site.article_types || []).filter(function (t) { return t.accepts_submissions !== false; });
    var cats = site.categories || [];
    var subs = cfg().subspecialties || [];
    body.innerHTML = '<div class="q-block"><span class="q">Article type <span class="req-dot">*</span><small>Choose the type that best describes your manuscript. See <a href="/guidelines.html#article-types" target="_blank">article types</a> for word limits.</small></span>' +
      '<div class="choice-grid">' + types.map(function (t) {
        return '<label class="choice"><input type="radio" name="article_type" value="' + esc(t.name) + '"' + (s.article_type === t.name ? ' checked' : '') + '><span>' + esc(t.name) +
          (t.word_limit ? '<small>Up to ' + C.fmtNum(t.word_limit) + ' words</small>' : '') + '</span></label>';
      }).join('') + '</div></div>' +
      '<div class="q-block"><div class="form-grid"><div class="field"><label for="f-sub">Subspecialty <span class="req">*</span></label><select id="f-sub" name="subspecialty"><option value="">Choose…</option>' +
      subs.map(function (x) { return '<option' + (s.subspecialty === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') +
      (s.subspecialty && subs.indexOf(s.subspecialty) < 0 ? '<option selected>' + esc(s.subspecialty) + '</option>' : '') + '</select></div>' +
      (cats.length > 1 ? '<div class="field"><label for="f-cat">Subject area</label><select id="f-cat" name="category_id"><option value="">Choose…</option>' + cats.map(function (c) {
        return '<option value="' + c.id + '"' + (s.category_id === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>';
      }).join('') + '</select></div>' : '') + '</div></div>';
  }
  function collect1(form) {
    var v = C.formValues(form), site = C.site || {};
    var out = { article_type: v.article_type || '', subspecialty: v.subspecialty || '' };
    var cats = site.categories || [];
    if (cats.length > 1) out.category_id = v.category_id ? +v.category_id : null;
    else if (cats.length === 1 && !draft.category_id) out.category_id = cats[0].id;
    return out;
  }

  /* ---------- step 2 */
  var keywords = [];
  function step2(body) {
    var s = draft, c = cfg();
    keywords = String(s.keywords || '').split(/[,;]/).map(function (k) { return k.trim(); }).filter(Boolean);
    var tl = c.title_limit || 250, wl = c.abstract_word_limit || 350, mk = c.max_keywords || 5;
    body.innerHTML = '<div class="field"><label for="f-title">Title <span class="req">*</span></label><textarea id="f-title" name="title" rows="2" maxlength="600" style="min-height:70px">' + esc(s.title) + '</textarea><div class="counter" data-count="title" data-max="' + tl + '"></div></div>' +
      '<div class="field" style="margin-top:16px"><label for="f-rt">Running title</label><input id="f-rt" name="running_title" maxlength="300" value="' + esc(s.running_title) + '"><span class="hint">A short title of at most 45 characters for page headers.</span></div>' +
      '<div class="field" style="margin-top:16px"><label for="f-abs">Abstract <span class="req">*</span></label><textarea id="f-abs" name="abstract" rows="10" maxlength="20000">' + esc(s.abstract) + '</textarea>' +
      '<div class="row between"><span class="hint">Structured abstracts (Background, Methods, Results, Conclusion) are preferred for original research.</span><span class="counter" data-words="abstract" data-max="' + wl + '"></span></div></div>' +
      '<div class="field" style="margin-top:16px"><span class="label">Keywords</span><div class="tags-input" id="kw"></div><span class="hint">Up to ' + mk + '. Press Enter or comma after each keyword.</span></div>';
    var title = $('#f-title'), abs = $('#f-abs');
    function counts() {
      var tc = $('[data-count="title"]'); tc.textContent = title.value.length + ' / ' + tl + ' characters'; tc.classList.toggle('over', title.value.length > tl);
      var wc = $('[data-words="abstract"]'); var n = words(abs.value); wc.textContent = n + ' / ' + wl + ' words'; wc.classList.toggle('over', n > wl);
    }
    title.addEventListener('input', counts); abs.addEventListener('input', counts); counts();
    kwInput = tagsInput($('#kw'), keywords, mk);
  }
  /* Chips are redrawn around one persistent <input>, so focus, blur and clicks on "remove" never race a rebuild.
     Splitting happens on the input event as well as keydown: Android keyboards report key "Unidentified" for commas. */
  function tagsInput(box, list, max) {
    box.innerHTML = '<input type="text" aria-label="Add keyword" maxlength="200" autocomplete="off">';
    var input = box.querySelector('input');
    function draw() {
      C.$$('.tag-chip', box).forEach(function (n) { n.remove(); });
      input.insertAdjacentHTML('beforebegin', list.map(function (k, i) { return '<span class="tag-chip">' + esc(k) + '<button type="button" data-rm="' + i + '" aria-label="Remove ' + esc(k) + '">' + icon('close') + '</button></span>'; }).join(''));
      var full = list.length >= max;
      input.disabled = full; input.placeholder = full ? '' : 'Add keyword…';
    }
    function add(v) {
      v = String(v).replace(/[,;\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (v && list.length < max && list.map(function (x) { return x.toLowerCase(); }).indexOf(v.toLowerCase()) < 0) list.push(v);
    }
    function flush() { if (input.value.trim()) { add(input.value); input.value = ''; draw(); } }
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ',' || e.key === ';') { e.preventDefault(); flush(); }
      else if (e.key === 'Backspace' && !input.value && list.length) { list.pop(); draw(); }
    });
    input.addEventListener('input', function () {
      if (!/[,;\n]/.test(input.value)) return;
      var parts = input.value.split(/[,;\n]/), rest = parts.pop();
      parts.forEach(add); input.value = list.length >= max ? '' : rest.replace(/^\s+/, ''); draw();
    });
    input.addEventListener('blur', flush);
    box.addEventListener('click', function (e) {
      var rm = e.target.closest('[data-rm]');
      if (rm) { list.splice(+rm.getAttribute('data-rm'), 1); draw(); input.focus(); return; }
      if (e.target === box && !input.disabled) input.focus();
    });
    draw();
    return { flush: flush };
  }
  var kwInput = null;
  function collect2(form) {
    if (kwInput) kwInput.flush();
    return { title: form.elements.title.value.trim(), running_title: form.elements.running_title.value.trim(), abstract: form.elements.abstract.value.trim(), keywords: keywords.join(', ') };
  }

  /* ---------- step 3 */
  var authors = [];
  function step3(body) {
    authors = (draft.authors || []).map(function (a) { return Object.assign({}, a); });
    if (!authors.length && me && me.author) {
      var a = me.author;
      authors.push({ first_name: a.first_name, last_name: a.last_name, email: a.email, affiliation: [a.department, a.institution].filter(Boolean).join(', '), orcid: a.orcid || '', is_corresponding: true, is_editorial_member: false });
    }
    body.innerHTML = '<p class="muted" style="margin-top:0">List every author in the order they should appear. Mark one corresponding author, who will receive all correspondence.</p>' +
      '<div id="authors"></div><button class="btn btn-ghost" type="button" data-add-author style="margin-top:14px">' + icon('plus') + 'Add author</button>' +
      '<div class="field" style="margin-top:22px"><label for="f-inst">Main institution where the work was done</label><input id="f-inst" name="institution" maxlength="400" value="' + esc(draft.institution) + '"></div>';
    drawAuthors();
    $('[data-add-author]').addEventListener('click', function () { syncAuthors(); if (authors.length >= 50) return; authors.push({ first_name: '', last_name: '', email: '', affiliation: '', orcid: '', is_corresponding: !authors.length, is_editorial_member: false }); drawAuthors(); var rows = $$('.author-row'); rows[rows.length - 1].querySelector('input').focus(); });
    $('#authors').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      syncAuthors();
      var i = +b.getAttribute('data-i'), act = b.getAttribute('data-act');
      if (act === 'rm') { var wasCorr = authors[i].is_corresponding; authors.splice(i, 1); if (wasCorr && authors[0]) authors[0].is_corresponding = true; }
      if (act === 'up' && i > 0) authors.splice(i - 1, 0, authors.splice(i, 1)[0]);
      if (act === 'down' && i < authors.length - 1) authors.splice(i + 1, 0, authors.splice(i, 1)[0]);
      drawAuthors();
    });
  }
  function drawAuthors() {
    $('#authors').innerHTML = authors.map(function (a, i) {
      var p = 'a' + i + '_';
      return '<div class="author-row" data-i="' + i + '"><div class="ar-head"><strong>Author ' + (i + 1) + (i === 0 ? ' (first author)' : '') + '</strong><div class="row" style="gap:6px">' +
        '<button class="icon-btn" type="button" data-act="up" data-i="' + i + '" aria-label="Move up"' + (i === 0 ? ' disabled' : '') + '>' + icon('chevron-left').replace('class="ic"', 'class="ic" style="transform:rotate(90deg)"') + '</button>' +
        '<button class="icon-btn" type="button" data-act="down" data-i="' + i + '" aria-label="Move down"' + (i === authors.length - 1 ? ' disabled' : '') + '>' + icon('chevron-right').replace('class="ic"', 'class="ic" style="transform:rotate(90deg)"') + '</button>' +
        '<button class="icon-btn danger" type="button" data-act="rm" data-i="' + i + '" aria-label="Remove author"' + (authors.length === 1 ? ' disabled' : '') + '>' + icon('trash') + '</button></div></div>' +
        '<div class="form-grid"><div class="field"><label for="' + p + 'f">First name <span class="req">*</span></label><input id="' + p + 'f" data-k="first_name" maxlength="100" value="' + esc(a.first_name) + '"></div>' +
        '<div class="field"><label for="' + p + 'l">Last name</label><input id="' + p + 'l" data-k="last_name" maxlength="100" value="' + esc(a.last_name) + '"></div>' +
        '<div class="field"><label for="' + p + 'e">Email' + (a.is_corresponding ? ' <span class="req">*</span>' : '') + '</label><input id="' + p + 'e" data-k="email" type="email" maxlength="254" value="' + esc(a.email) + '"></div>' +
        '<div class="field"><label for="' + p + 'o">ORCID iD</label><input id="' + p + 'o" data-k="orcid" maxlength="40" placeholder="0000-0000-0000-0000" value="' + esc(a.orcid) + '"></div>' +
        '<div class="field full"><label for="' + p + 'a">Affiliation</label><input id="' + p + 'a" data-k="affiliation" maxlength="300" placeholder="Department, institution, city, country" value="' + esc(a.affiliation) + '"></div></div>' +
        '<div class="row" style="margin-top:12px;gap:22px"><label class="check"><input type="radio" name="corresponding" value="' + i + '"' + (a.is_corresponding ? ' checked' : '') + '> Corresponding author</label>' +
        '<label class="check"><input type="checkbox" data-k="is_editorial_member"' + (a.is_editorial_member ? ' checked' : '') + '> Member of the Clinova editorial board</label></div></div>';
    }).join('');
    $$('#authors input[name="corresponding"]').forEach(function (r) { r.addEventListener('change', function () { syncAuthors(); drawAuthors(); }); });
  }
  function syncAuthors() {
    var corr = $('#authors input[name="corresponding"]:checked');
    $$('.author-row').forEach(function (row) {
      var i = +row.getAttribute('data-i'), a = authors[i];
      $$('[data-k]', row).forEach(function (el) { a[el.getAttribute('data-k')] = el.type === 'checkbox' ? el.checked : el.value.trim(); });
      a.is_corresponding = corr ? +corr.value === i : false;
    });
  }
  function collect3(form) {
    syncAuthors();
    var rows = authors.filter(function (a) { return a.first_name || a.last_name || a.email || a.affiliation; });
    var bad = rows.filter(function (a) { return !a.first_name; });
    if (bad.length) throw { message: 'Every author needs a first name.' };
    var badEmail = rows.filter(function (a) { return a.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email); });
    if (badEmail.length) throw { message: 'Check the email address of ' + badEmail[0].first_name + '.' };
    var corr = rows.filter(function (a) { return a.is_corresponding; })[0];
    if (rows.length && !corr) throw { message: 'Please choose the corresponding author.' };
    if (corr && !corr.email) throw { message: 'The corresponding author needs an email address.' };
    return {
      authors: rows.map(function (a) { return { first_name: a.first_name, last_name: a.last_name || '', email: a.email || '', affiliation: a.affiliation || '', orcid: a.orcid || '', is_corresponding: !!a.is_corresponding, is_editorial_member: !!a.is_editorial_member }; }),
      num_authors: rows.length || null, institution: form.elements.institution.value.trim()
    };
  }

  /* ---------- step 4: files (saved immediately on upload) */
  function step4(body) {
    var revision = draft.status === 'revision_requested';
    var groups = revision ? [FILE_GROUPS[1], RESPONSE_GROUP].concat(FILE_GROUPS.filter(function (g) { return g.cat !== 'manuscript'; })) : FILE_GROUPS;
    body.innerHTML = (revision ? '<div class="callout-warn" style="margin-bottom:16px">' + icon('info') + '<div>Upload your <strong>revised manuscript</strong> (with changes highlighted) and a <strong>response to reviewers</strong>. Files from earlier rounds stay with the submission.</div></div>' :
      '<p class="muted" style="margin-top:0">Files upload as soon as you choose them. Maximum 25 MB per file (100 MB for video). Required files are marked <span class="req-dot">*</span>.</p>') +
      groups.map(function (g) {
        return '<div class="upload-group" data-group="' + g.cat + '"><div class="ug-head"><div><h4>' + icon('file') + esc(g.label) + (g.req && (!revision || g.cat === 'manuscript' || g.cat === 'response') ? ' <span class="req-dot">*</span>' : '') +
          '</h4><div class="ug-hint">' + esc(g.hint) + '</div></div></div><div class="ug-files"></div>' +
          '<label class="dropzone"><input type="file" class="sr-only" accept="' + g.accept + '"' + (g.multi ? ' multiple' : '') + '>' + icon('upload') + ' <strong>Choose file' + (g.multi ? 's' : '') + '</strong> or drag ' + (g.multi ? 'them' : 'it') + ' here</label></div>';
      }).join('');
    groups.forEach(function (g) { drawGroup(g); bindGroup(g); });
    bindDownloads(body, { submission_id: draft.submission_id, get files() { return draft.files; } });
    body.addEventListener('click', function (e) {
      var d = e.target.closest('[data-del]'); if (!d) return;
      var id = +d.getAttribute('data-del');
      var f = draft.files.filter(function (x) { return x.id === id; })[0];
      C.confirm({ title: 'Remove this file?', message: f ? f.name : '', confirm: 'Remove', danger: true }).then(function (yes) {
        if (!yes) return;
        A('submissions/' + draft.submission_id + '/files/' + id + '/', { method: 'DELETE' }).then(function () {
          draft.files = draft.files.filter(function (x) { return x.id !== id; });
          var g = groups.filter(function (x) { return f && x.cat === f.category; })[0]; if (g) drawGroup(g);
        }).catch(function (err) { C.toast(err.message, 'error'); });
      });
    });
  }
  function drawGroup(g) {
    var box = $('[data-group="' + g.cat + '"] .ug-files'); if (!box) return;
    var files = draft.files.filter(function (f) { return f.category === g.cat; });
    box.innerHTML = files.length ? fileList(files, function (f) { return f.uploaded_by === 'author' && f.revision_round === draft.revision_round; }) : '';
  }
  function bindGroup(g) {
    var wrap = $('[data-group="' + g.cat + '"]'), zone = wrap.querySelector('.dropzone'), input = zone.querySelector('input');
    input.addEventListener('change', function () { uploadFiles(g, input.files); input.value = ''; });
    ['dragenter', 'dragover'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('drag'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove('drag'); }); });
    zone.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files.length) uploadFiles(g, g.multi ? e.dataTransfer.files : [e.dataTransfer.files[0]]); });
  }
  function uploadFiles(g, list) {
    var box = $('[data-group="' + g.cat + '"] .ug-files');
    var allowed = g.accept.split(',');
    Array.prototype.forEach.call(list, function (file) {
      var ext = ('.' + file.name.split('.').pop()).toLowerCase();
      var limit = (g.cat === 'video' ? 100 : 25) * 1048576;
      if (allowed.indexOf(ext) < 0) { C.toast('“' + file.name + '” is not an accepted file type for ' + g.label.toLowerCase() + '.', 'error'); return; }
      if (file.size > limit) { C.toast('“' + file.name + '” is larger than ' + (limit / 1048576) + ' MB.', 'error'); return; }
      var row = document.createElement('div');
      row.className = 'file-row';
      row.innerHTML = '<span class="fi">' + icon('upload') + '</span><div class="fn"><strong>' + esc(file.name) + '</strong><span>Uploading… ' + esc(C.fmtBytes(file.size)) + '</span><div class="progress"><i></i></div></div>';
      box.appendChild(row);
      var bar = row.querySelector('.progress i');
      var fd = new FormData(); fd.append('file', file); fd.append('category', g.cat);
      C.upload('submissions/' + draft.submission_id + '/files/', fd, { auth: 'author', onProgress: function (p) { bar.style.width = Math.round(p * 100) + '%'; } })
        .then(function (f) { draft.files.push(f); row.remove(); drawGroup(g); setSaveState('Uploaded ' + f.name); })
        .catch(function (err) { row.remove(); C.toast(err.message, 'error'); });
    });
  }
  function collect4() { return {}; }

  /* ---------- step 5 */
  function seg(name, value, options) {
    return '<div class="seg" role="radiogroup">' + options.map(function (o) {
      return '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (value === o[0] ? ' checked' : '') + '>' + esc(o[1]) + '</label>';
    }).join('') + '</div>';
  }
  function step5(body) {
    var s = draft;
    body.innerHTML =
      '<div class="q-block"><span class="q">Do any authors have a conflict of interest? <span class="req-dot">*</span><small>Financial or personal relationships that could influence the work.</small></span>' + seg('conflict_of_interest', s.conflict_of_interest, [['no', 'No'], ['yes', 'Yes']]) +
      '<div class="field" data-show="conflict_of_interest=yes" style="margin-top:12px"><label for="f-cd">Describe the conflict</label><textarea id="f-cd" name="conflict_details" rows="3" maxlength="3000">' + esc(s.conflict_details) + '</textarea></div></div>' +
      '<div class="q-block"><div class="field"><label for="f-fs">Funding / financial support</label><input id="f-fs" name="financial_support" maxlength="500" placeholder="For example: None, or the grant and funder" value="' + esc(s.financial_support) + '"></div></div>' +
      '<div class="q-block"><span class="q">Patient consent <span class="req-dot">*</span></span>' + seg('patient_consent', s.patient_consent, [['obtained', 'Obtained'], ['not_applicable', 'Not applicable']]) + '</div>' +
      '<div class="q-block"><span class="q">Ethics committee / IRB approval <span class="req-dot">*</span></span>' + seg('irb_permission', s.irb_permission, [['approved', 'Approved'], ['waived', 'Waived'], ['not_required', 'Not required']]) +
      '<div class="field" data-show="irb_permission=approved|waived" style="margin-top:12px"><label for="f-irb">Committee name and approval number</label><input id="f-irb" name="irb_details" maxlength="500" value="' + esc(s.irb_details) + '"></div></div>' +
      '<div class="q-block"><div class="field"><label for="f-ctr">Clinical trial registration number</label><input id="f-ctr" name="ctr_number" maxlength="120" placeholder="For example CTRI/2026/01/000000 — if applicable" value="' + esc(s.ctr_number) + '"></div></div>' +
      '<div class="q-block"><span class="q">Were artificial-intelligence tools used in the research or writing?</span>' + seg('ai_used', s.ai_used, [['no', 'No'], ['yes', 'Yes']]) +
      '<div class="field" data-show="ai_used=yes" style="margin-top:12px"><label for="f-ai">Which tools, and how?</label><textarea id="f-ai" name="ai_details" rows="3" maxlength="2000">' + esc(s.ai_details) + '</textarea></div></div>' +
      '<div class="q-block"><span class="q">Has this manuscript been posted as a preprint?</span>' + seg('preprint_submitted', s.preprint_submitted, [['no', 'No'], ['yes', 'Yes']]) +
      '<div class="field" data-show="preprint_submitted=yes" style="margin-top:12px"><label for="f-pp">Preprint server and DOI / link</label><input id="f-pp" name="preprint_details" maxlength="500" value="' + esc(s.preprint_details) + '"></div></div>' +
      '<div class="q-block"><div class="form-grid"><div class="field"><label for="f-nf">Number of figures</label><input id="f-nf" name="num_figures" type="number" min="0" max="500" value="' + (s.num_figures == null ? '' : s.num_figures) + '"></div>' +
      '<div class="field"><label for="f-nt">Number of tables</label><input id="f-nt" name="num_tables" type="number" min="0" max="500" value="' + (s.num_tables == null ? '' : s.num_tables) + '"></div></div></div>';
    function toggle() {
      $$('[data-show]', body).forEach(function (el) {
        var rule = el.getAttribute('data-show').split('='), cur = (body.querySelector('input[name="' + rule[0] + '"]:checked') || {}).value;
        el.hidden = rule[1].split('|').indexOf(cur) < 0;
      });
    }
    body.addEventListener('change', toggle); toggle();
  }
  function collect5(form) {
    var v = C.formValues(form);
    var num = function (x) { return x === '' || x == null ? null : Math.max(0, parseInt(x, 10) || 0); };
    return {
      conflict_of_interest: v.conflict_of_interest || '', conflict_details: v.conflict_of_interest === 'yes' ? v.conflict_details || '' : '',
      financial_support: v.financial_support || '', patient_consent: v.patient_consent || '', irb_permission: v.irb_permission || '',
      irb_details: v.irb_details || '', ctr_number: v.ctr_number || '', ai_used: v.ai_used || '', ai_details: v.ai_used === 'yes' ? v.ai_details || '' : '',
      preprint_submitted: v.preprint_submitted || '', preprint_details: v.preprint_submitted === 'yes' ? v.preprint_details || '' : '',
      num_figures: num(v.num_figures), num_tables: num(v.num_tables)
    };
  }

  /* ---------- step 6 */
  var reviewers = [];
  function step6(body) {
    reviewers = (draft.suggested_reviewers || []).map(function (r) { return Object.assign({}, r); });
    var max = cfg().max_reviewers || 3;
    body.innerHTML = '<div class="q-block"><span class="q">Suggested reviewers <small>Optional. Up to ' + max + ' independent experts with no conflict of interest. The editor decides whether to invite them.</small></span><div id="revs"></div>' +
      '<button class="btn btn-ghost btn-sm" type="button" data-add-rev style="margin-top:10px">' + icon('plus') + 'Add reviewer</button></div>' +
      '<div class="q-block"><div class="field"><label for="f-note">Message to the editor</label><textarea id="f-note" name="cover_note" rows="6" maxlength="5000" placeholder="Anything the editor should know: why the work matters, related submissions, opposed reviewers…">' + esc(draft.cover_note) + '</textarea></div></div>';
    function draw() {
      $('#revs').innerHTML = reviewers.map(function (r, i) {
        return '<div class="author-row" data-r="' + i + '"><div class="ar-head"><strong>Reviewer ' + (i + 1) + '</strong><button class="icon-btn danger" type="button" data-rm-rev="' + i + '" aria-label="Remove reviewer">' + icon('trash') + '</button></div>' +
          '<div class="form-grid"><div class="field"><label>Name <span class="req">*</span></label><input data-k="name" maxlength="160" value="' + esc(r.name) + '"></div>' +
          '<div class="field"><label>Email</label><input data-k="email" type="email" maxlength="254" value="' + esc(r.email) + '"></div>' +
          '<div class="field"><label>Institution</label><input data-k="institution" maxlength="300" value="' + esc(r.institution) + '"></div>' +
          '<div class="field"><label>Expertise</label><input data-k="expertise" maxlength="300" value="' + esc(r.expertise) + '"></div></div></div>';
      }).join('');
      $('[data-add-rev]').hidden = reviewers.length >= max;
    }
    function sync() { $$('#revs [data-r]').forEach(function (row) { var r = reviewers[+row.getAttribute('data-r')]; $$('[data-k]', row).forEach(function (el) { r[el.getAttribute('data-k')] = el.value.trim(); }); }); }
    $('[data-add-rev]').addEventListener('click', function () { sync(); reviewers.push({ name: '', email: '', institution: '', expertise: '' }); draw(); });
    $('#revs').addEventListener('click', function (e) { var b = e.target.closest('[data-rm-rev]'); if (!b) return; sync(); reviewers.splice(+b.getAttribute('data-rm-rev'), 1); draw(); });
    body._sync = sync;
    draw();
  }
  function collect6(form) {
    var body = $('#wz-body'); if (body._sync) body._sync();
    var rows = reviewers.filter(function (r) { return r.name || r.email || r.institution; });
    if (rows.some(function (r) { return !r.name; })) throw { message: 'Each suggested reviewer needs a name.' };
    if (rows.some(function (r) { return r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email); })) throw { message: 'Check the reviewer email addresses.' };
    return { suggested_reviewers: rows, cover_note: form.elements.cover_note.value.trim() };
  }

  /* ---------- step 7 */
  function checks() {
    var s = draft, c = cfg(), revision = s.status === 'revision_requested';
    var round = s.files.filter(function (f) { return f.revision_round === s.revision_round; });
    var has = function (cat) { return round.some(function (f) { return f.category === cat; }); };
    var tl = c.title_limit || 250, wl = c.abstract_word_limit || 350;
    var list = [
      [!!s.article_type, 'Article type chosen', 1], [!!s.subspecialty, 'Subspecialty chosen', 1],
      [!!(s.title || '').trim() && s.title.length <= tl, 'Title entered (max ' + tl + ' characters)', 2],
      [words(s.abstract) > 0 && words(s.abstract) <= wl, 'Abstract entered (max ' + wl + ' words)', 2],
      [s.authors.length > 0 && s.authors.some(function (a) { return a.is_corresponding; }), 'Authors added, with a corresponding author', 3]
    ];
    if (revision) list.push([round.some(function (f) { return f.uploaded_by === 'author' && (f.category === 'manuscript' || f.category === 'response'); }), 'Revised manuscript or response uploaded', 4]);
    else { list.push([has('cover_letter'), 'Cover letter / title page uploaded', 4]); list.push([has('manuscript'), 'Main manuscript uploaded', 4]); }
    list.push([!!s.conflict_of_interest, 'Conflict-of-interest question answered', 5], [!!s.patient_consent, 'Patient consent question answered', 5], [!!s.irb_permission, 'Ethics approval question answered', 5]);
    return list;
  }
  function step7(body) {
    var s = draft, revision = s.status === 'revision_requested';
    var list = checks(), ok = list.every(function (x) { return x[0]; });
    var decl = s.declarations || {};
    body.innerHTML = '<div class="split-2"><div>' +
      '<h3 style="margin-top:0">Summary</h3><table class="summary-table"><tbody>' + row('Article type', s.article_type) + row('Subspecialty', s.subspecialty) + row('Title', s.title) +
      row('Running title', s.running_title) + row('Keywords', s.keywords) + row('Authors', s.authors.map(function (a) { return (a.first_name + ' ' + (a.last_name || '')).trim() + (a.is_corresponding ? ' *' : ''); }).join(', ')) +
      row('Files', s.files.filter(function (f) { return f.revision_round === s.revision_round; }).map(function (f) { return f.name; }).join(', ')) +
      row('Conflicts of interest', s.conflict_of_interest === 'yes' ? 'Yes — ' + (s.conflict_details || '') : s.conflict_of_interest === 'no' ? 'None declared' : '') +
      row('Funding', s.financial_support) +
      row('Patient consent', ANSWER[s.patient_consent] || '') +
      row('Ethics approval', (ANSWER[s.irb_permission] || '') + (s.irb_details && s.irb_permission !== 'not_required' ? ' — ' + s.irb_details : '')) +
      row('Clinical trial registration', s.ctr_number) +
      row('AI-assisted tools', s.ai_used === 'yes' ? 'Used — ' + (s.ai_details || '') : s.ai_used === 'no' ? 'Not used' : '') +
      row('Figures / tables', (s.num_figures != null || s.num_tables != null) ? (s.num_figures || 0) + ' figures, ' + (s.num_tables || 0) + ' tables' : '') +
      row('Suggested reviewers', (s.suggested_reviewers || []).map(function (r) { return r.name; }).join(', ')) + '</tbody></table>' +
      '<p class="small" style="margin-top:10px"><a href="#edit/' + esc(s.submission_id) + '/1">Edit details</a></p></div>' +
      '<div><div class="panel" style="box-shadow:none"><div class="panel-head"><h3>Checklist</h3><span class="status ' + (ok ? 'st-published' : 'st-revision_requested') + '">' + (ok ? 'Ready' : 'Incomplete') + '</span></div><div class="panel-body"><ul class="side-list">' +
      list.map(function (x) { return '<li style="display:flex;gap:10px;align-items:flex-start">' + (x[0] ? '<span class="ok-dot">' + icon('check-circle') + '</span>' : '<span class="req-dot">' + icon('alert') + '</span>') + '<span style="flex:1">' + esc(x[1]) + (x[0] ? '' : ' <a class="small" href="#edit/' + esc(s.submission_id) + '/' + x[2] + '">Fix</a>') + '</span></li>'; }).join('') +
      '</ul></div></div></div></div>' +
      (revision ? '<div class="q-block" style="margin-top:18px"><div class="field"><label for="f-msg">Message to the editor about this revision</label><textarea id="f-msg" name="message" rows="4" maxlength="5000" placeholder="Summarise the main changes."></textarea></div></div>' : '') +
      '<div class="q-block" style="margin-top:18px"><span class="q">Author declaration</span><div class="callout" style="background:var(--bg-alt);border:1px solid var(--border);border-radius:8px;padding:14px 18px;font-size:.92rem;max-height:220px;overflow:auto">' + (cfg().declaration_html || '') + '</div>' +
      '<div class="stack" style="margin-top:14px">' + DECLS.map(function (d) { return '<label class="check"><input type="checkbox" data-decl="' + d[0] + '"' + (decl[d[0]] ? ' checked' : '') + '> <span>' + esc(d[1]) + '</span></label>'; }).join('') +
      '<label class="check" style="font-weight:600;color:var(--text)"><input type="checkbox" name="agree_terms"' + (s.agreed_terms_at ? ' checked' : '') + '> <span>On behalf of all authors, I confirm the declaration above and agree to the journal’s policies.</span></label></div></div>' +
      '<div id="submit-problems"></div><div class="row" style="justify-content:flex-end;margin-top:18px"><button class="btn btn-primary btn-lg" type="button" data-final>' + icon('send') + (revision ? 'Submit revision' : 'Submit manuscript') + '</button></div>';
    $('[data-final]').addEventListener('click', finalSubmit);
  }
  function collect7(form) {
    var decl = {};
    $$('[data-decl]', form).forEach(function (c) { decl[c.getAttribute('data-decl')] = c.checked; });
    return { declarations: decl, agree_terms: form.elements.agree_terms.checked };
  }
  function finalSubmit() {
    var form = $('#wz'), btn = $('[data-final]'), box = $('#submit-problems');
    var data = collect7(form);
    var unchecked = Object.keys(data.declarations).filter(function (k) { return !data.declarations[k]; });
    box.innerHTML = '';
    if (unchecked.length || !data.agree_terms) {
      box.innerHTML = '<div class="alert alert-danger" style="margin-top:14px">' + icon('alert') + '<div>Please tick every declaration and the final confirmation.</div></div>';
      return;
    }
    var revision = draft.status === 'revision_requested';
    var msg = form.elements.message ? form.elements.message.value.trim() : '';
    C.busy(btn, function () {
      return A('submissions/' + draft.submission_id + '/', { method: 'PATCH', body: Object.assign(data, { step: 7 }) })
        .then(function (s) { draft = s; return A('submissions/' + draft.submission_id + '/submit/', { body: { message: msg, _v: vid() } }); })
        .then(function (s) { draft = s; return ensureMe(true).catch(function () { return me; }).then(function () { done(s, revision); }); })
        .catch(function (err) {
          var missing = (err.fields && err.fields.missing) || [];
          box.innerHTML = '<div class="alert alert-danger" style="margin-top:14px">' + icon('alert') + '<div>' + esc(err.message) +
            (missing.length ? '<ul class="missing-list">' + missing.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' : '') + '</div></div>';
        });
    });
  }
  function done(s, revision) {
    frame('submissions', '<div class="panel" style="text-align:center"><div class="panel-body" style="padding:48px 24px">' +
      icon('check-circle').replace('class="ic"', 'class="ic" style="width:64px;height:64px;color:var(--success)"') +
      '<h1 style="margin:16px auto 8px;font-size:clamp(1.5rem,2.4vw,2rem);max-width:720px">' + (revision ? 'Revision submitted' : 'Thank you — your manuscript has been submitted') + '</h1>' +
      '<p class="lead-text">Manuscript ID <strong class="mono">' + esc(s.submission_id) + '</strong>. A confirmation email is on its way to you.</p>' +
      '<p class="muted" style="max-width:620px;margin:0 auto 24px">The editorial office will screen your manuscript and send it for double-blind peer review. You will receive an email at every decision, and you can follow progress here at any time.</p>' +
      '<div class="row" style="justify-content:center"><a class="btn btn-primary" href="#s/' + esc(s.submission_id) + '">Track this manuscript</a><a class="btn btn-ghost" href="#">Back to overview</a></div></div></div>');
    /* A refresh should land on the manuscript page, not reopen the wizard. replaceState does not fire hashchange. */
    try { history.replaceState(null, '', '#s/' + encodeURIComponent(s.submission_id)); } catch (e) { /* ignore */ }
    scrollTop();
  }

  var STEP_RENDER = { 1: step1, 2: step2, 3: step3, 4: step4, 5: step5, 6: step6, 7: step7 };
  var STEP_COLLECT = { 1: collect1, 2: collect2, 3: collect3, 4: collect4, 5: collect5, 6: collect6, 7: collect7 };

  /* ================================================================ profile */
  function viewProfile() {
    ensureMe(true).then(function () {
      var a = me.author;
      var f = function (name, label, val, extra) { return '<div class="field' + (extra && extra.full ? ' full' : '') + '"><label for="p-' + name + '">' + esc(label) + '</label><input id="p-' + name + '" name="' + name + '" value="' + esc(val) + '"' + (extra && extra.attrs || '') + '></div>'; };
      frame('profile', '<div class="app-head"><div><h1>Profile &amp; security</h1><p>Your details are used to pre-fill submissions and in emails from the journal.</p></div></div>' +
        '<div class="split-2"><form class="panel" id="profile-form" novalidate><div class="panel-head"><h2>Personal details</h2></div><div class="panel-body"><div data-form-alert hidden></div><div class="form-grid">' +
        '<div class="field"><label for="p-title">Title</label><select id="p-title" name="title">' + ['', 'Dr.', 'Prof.', 'Mr.', 'Ms.', 'Mrs.', 'Mx.'].map(function (t) { return '<option value="' + t + '"' + (a.title === t ? ' selected' : '') + '>' + (t || '—') + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>Email</label><input value="' + esc(a.email) + '" disabled><span class="hint">Contact the editorial office to change your email.</span></div>' +
        f('first_name', 'First name *', a.first_name, { attrs: ' maxlength="100" required autocomplete="given-name"' }) + f('last_name', 'Last name', a.last_name, { attrs: ' maxlength="100" autocomplete="family-name"' }) +
        f('institution', 'Institution', a.institution, { full: 1, attrs: ' maxlength="300" autocomplete="organization"' }) + f('department', 'Department', a.department, { attrs: ' maxlength="200"' }) +
        f('country', 'Country', a.country, { attrs: ' maxlength="80" autocomplete="country-name"' }) + f('phone', 'Phone', a.phone, { attrs: ' maxlength="30" autocomplete="tel"' }) +
        f('orcid', 'ORCID iD', a.orcid, { attrs: ' maxlength="19" placeholder="0000-0000-0000-0000"' }) +
        '<div class="field full"><label for="p-int">Research interests</label><textarea id="p-int" name="interests" rows="3" maxlength="2000">' + esc(a.interests) + '</textarea></div>' +
        '</div></div><div class="panel-foot"><button class="btn btn-primary" type="submit">Save changes</button></div></form>' +
        '<form class="panel" id="pw-form" novalidate><div class="panel-head"><h2>Change password</h2></div><div class="panel-body"><div data-form-alert hidden></div>' +
        pwField('current', 'Current password', 'current-password') + '<div style="margin-top:14px">' + pwField('new', 'New password', 'new-password', true) + '</div>' +
        '<div class="field" style="margin-top:14px"><label for="f-confirm2">Repeat new password</label><input id="f-confirm2" name="confirm" type="password" autocomplete="new-password" maxlength="128"></div>' +
        '<p class="small muted" style="margin:14px 0 0">Changing your password signs you out on all other devices.</p></div><div class="panel-foot"><button class="btn btn-primary" type="submit">Update password</button></div></form></div>' +
        '<p class="small muted" style="margin-top:18px">Member since ' + esc(C.fmtDate(a.created_at, 'long')) + '. To delete your account, <a href="/contact.html">contact the editorial office</a>.</p>');
      var pf = $('#profile-form'), wf = $('#pw-form');
      bindPw(wf);
      pf.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = C.formValues(pf);
        if (!v.first_name) return C.showErrors(pf, { message: 'First name cannot be empty.', fields: { first_name: 'Required.' } });
        C.busy(pf.querySelector('[type=submit]'), function () {
          return A('auth/me/', { method: 'PATCH', body: v }).then(function (d) { me.author = d.author; C.toast('Profile saved.'); viewProfile(); }).catch(function (err) { C.showErrors(pf, err); });
        });
      });
      wf.addEventListener('submit', function (e) {
        e.preventDefault();
        var cur = wf.elements.current.value, nw = wf.elements['new'].value;
        if (nw !== wf.elements.confirm.value) return C.showErrors(wf, { message: 'The new passwords do not match.', fields: { confirm: 'Does not match.' } });
        C.busy(wf.querySelector('[type=submit]'), function () {
          return A('auth/password/', { body: { current: cur, 'new': nw } }).then(function () { wf.reset(); C.toast('Password updated.'); }).catch(function (err) { C.showErrors(wf, err); });
        });
      });
    }).catch(fatal);
  }

  /* ================================================================ router */
  function fatal(e) {
    if (e && e.status === 401) return; // handled by the signed-out event
    root.innerHTML = '<div style="padding:48px 0">' + C.errorState(e, true) + '</div>';
    var b = root.querySelector('[data-retry]'); if (b) b.addEventListener('click', route);
  }
  function route() {
    var h = location.hash.replace(/^#/, '');
    if (h.indexOf('reset=') === 0) { var token = h.slice(6); history.replaceState(null, '', location.pathname + '#reset'); return viewReset(token); }
    if (h === 'reset') { notice = 'Open the link from the password-reset email again, or request a new one.'; return go('forgot'); }
    var parts = h.split('/'), name = parts[0];
    var authed = !!C.auth.get('author');
    if (['login', 'register', 'forgot'].indexOf(name) > -1) {
      if (authed) return go('');
      return name === 'login' ? viewLogin() : name === 'register' ? viewRegister() : viewForgot();
    }
    if (!authed) {
      if (name) sessionStorage.setItem('clinova.next', h);
      return viewLogin(name === 'submit' ? 'Sign in, or create a free account, to submit your manuscript.' : '');
    }
    ensureMe().then(function () {
      if (name === 'submit' || name === 'new') return viewNew();
      if (name === 'submissions') return viewList(parts[1] || 'all');
      if (name === 's' && parts[1]) return viewDetail(decodeURIComponent(parts[1]));
      if (name === 'edit' && parts[1]) return viewWizard(decodeURIComponent(parts[1]), parseInt(parts[2], 10) || 0);
      if (name === 'profile') return viewProfile();
      return viewOverview();
    }).catch(fatal);
  }

  C.ready(function () {
    root = $('#portal');
    root.addEventListener('click', function (e) { if (e.target.closest('[data-signout]')) signOut(); });
    document.addEventListener('clinova:signedout', function (e) {
      if (e.detail && e.detail.kind === 'author') { me = null; draft = null; notice = 'Your session has ended. Please sign in again.'; if (location.hash.replace(/^#/, '')) sessionStorage.setItem('clinova.next', location.hash.slice(1)); go('login'); }
    });
    window.addEventListener('hashchange', route);
    route();
  });
})();
