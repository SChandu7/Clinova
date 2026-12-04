/* Clinova admin — system: email templates & log, activity log, settings & security. */
(function () {
  'use strict';
  var C = window.Clinova, Ad = window.Admin, esc = C.esc, icon = C.icon, $ = C.$, $$ = C.$$;
  var A = Ad.A;

  /* =============================================================== emails */
  Ad.route('emails', 'emails', function (ctx) {
    var tab = ctx.query.get('tab') === 'log' ? 'log' : 'templates';
    ctx.el.innerHTML = Ad.head('Emails', 'The wording of every automatic email, and a record of each email the journal has sent.') +
      '<div class="tabs"><a href="#/emails" class="' + (tab === 'templates' ? 'is-active' : '') + '">Templates</a><a href="#/emails?tab=log" class="' + (tab === 'log' ? 'is-active' : '') + '">Sent emails</a></div><div data-body></div>';
    var body = $('[data-body]', ctx.el);
    return tab === 'log' ? emailLog(ctx, body) : templates(ctx, body);
  });

  function templates(ctx, body) {
    return A('email-templates/').then(function (d) {
      if (!ctx.alive()) return;
      var tpl = d.templates, ph = d.placeholders || [];
      body.innerHTML = '<div class="panel"><div class="table-scroll"><table class="table"><thead><tr><th>Email</th><th>Subject</th><th>Status</th><th class="nowrap">Edited</th></tr></thead><tbody>' +
        tpl.map(function (t) {
          return '<tr class="clickable" data-key="' + esc(t.key) + '"><td class="t-title"><strong>' + esc(t.name) + '</strong><span class="t-sub">' + esc(t.description || '') + '</span></td><td>' + esc(t.subject) + '</td><td>' + Ad.onOff(t.is_active, 'Sending', 'Off') + '</td><td class="nowrap">' + Ad.ago(t.updated_at) + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
      body.addEventListener('click', function (e) {
        var tr = e.target.closest('tr[data-key]'); if (!tr) return;
        var t = tpl.filter(function (x) { return x.key === tr.getAttribute('data-key'); })[0];
        if (t) edit(t);
      });
      function edit(t) {
        var me = Ad.me() || {};
        var sh = Ad.sheet({
          title: t.name, width: 860,
          html: '<p class="muted small" style="margin-top:0">' + esc(t.description || '') + '</p><form data-f novalidate><div data-form-alert hidden></div>' +
            '<div class="field"><label for="et-sub">Subject</label><input id="et-sub" name="subject" maxlength="250" value="' + esc(t.subject) + '"></div>' +
            '<div class="field" style="margin-top:14px"><label for="et-body">Message</label><textarea id="et-body" name="body" rows="16" class="mono-area" maxlength="20000">' + esc(t.body) + '</textarea>' +
            '<span class="hint">Plain text. Words in {curly_brackets} are replaced for each email — click one to insert it where the cursor is.</span></div>' +
            '<div class="ph-chips" style="margin-top:10px">' + ph.map(function (p) { var t = '{' + String(p).replace(/^\{+|\}+$/g, '') + '}'; return '<button type="button" data-ph="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>' +
            '<label class="toggle" style="margin-top:18px"><input type="checkbox" name="is_active"' + (t.is_active ? ' checked' : '') + '> Send this email</label>' +
            '<div class="compose" style="margin-top:18px"><strong class="small">Send a test</strong><div class="row" style="margin-top:8px;flex-wrap:nowrap"><input type="email" name="to" value="' + esc(me.email || '') + '" maxlength="254" style="flex:1;height:38px;border:1px solid var(--border-dark);border-radius:8px;padding:0 10px" aria-label="Test recipient">' +
            '<button type="button" class="btn btn-outline btn-sm" data-test>' + icon('send') + 'Send test</button></div><span class="hint small">Sends the saved version with sample details. Save first if you changed something.</span></div></form>',
          foot: '<button type="button" class="btn btn-ghost" data-reset>' + icon('refresh') + 'Restore original wording</button><div class="right"><button type="button" class="btn btn-ghost" data-sheet-close>Cancel</button><button type="button" class="btn btn-primary" data-save>' + icon('check') + 'Save</button></div>'
        });
        var f = sh.body.querySelector('[data-f]'), area = f.elements.body;
        sh.body.addEventListener('click', function (e) {
          var b = e.target.closest('[data-ph]'); if (!b) return;
          var v = b.getAttribute('data-ph'), s = area.selectionStart, en = area.selectionEnd;
          area.value = area.value.slice(0, s) + v + area.value.slice(en); area.focus(); area.selectionStart = area.selectionEnd = s + v.length; sh.dirty = true;
        });
        sh.foot.querySelector('[data-save]').addEventListener('click', function (e) {
          C.busy(e.currentTarget, function () {
            return A('email-templates/' + encodeURIComponent(t.key) + '/', { method: 'PUT', body: { subject: f.elements.subject.value, body: area.value, is_active: f.elements.is_active.checked } })
              .then(function () { sh.close(true); C.toast('Email template saved.'); ctx.reload(); }).catch(function (err) { C.showErrors(f, err); });
          });
        });
        sh.foot.querySelector('[data-reset]').addEventListener('click', function () {
          C.confirm({ title: 'Restore the original wording?', message: 'Your edits to this email will be replaced by the default text.', confirm: 'Restore' }).then(function (yes) {
            if (yes) A('email-templates/' + encodeURIComponent(t.key) + '/', { method: 'POST' }).then(function () { sh.close(true); C.toast('Original wording restored.'); ctx.reload(); }).catch(function (err) { C.toast(err.message, 'error'); });
          });
        });
        sh.body.querySelector('[data-test]').addEventListener('click', function (e) {
          var to = f.elements.to.value.trim();
          C.busy(e.currentTarget, function () {
            return A('email-templates/' + encodeURIComponent(t.key) + '/test/', { body: { to: to } }).then(function (r) {
              C.toast(r.status === 'sent' ? 'Test email sent to ' + to + '.' : 'The test was not sent (' + r.status + (r.error ? ': ' + r.error : '') + ').', r.status === 'sent' ? undefined : 'error');
            }).catch(function (err) { C.toast(err.message, 'error'); });
          });
        });
      }
    });
  }

  function emailLog(ctx, body) {
    var st = { status: ctx.query.get('status') || '', page: +(ctx.query.get('page') || 1) };
    body.innerHTML = '<div class="toolbar">' + Ad.selectHtml('status', [['', 'All emails'], ['sent', 'Sent'], ['failed', 'Failed'], ['queued', 'Queued'], ['skipped', 'Skipped (template off)']], st.status, ' aria-label="Status"') + '</div><div class="panel"><div data-list></div></div>';
    var list = $('[data-list]', body);
    function load() {
      list.innerHTML = '<div class="panel-body">' + C.skeletonList(5) + '</div>';
      return A('email-log/' + Ad.qs(st)).then(function (d) {
        if (!ctx.alive()) return;
        list.innerHTML = d.results.length ? '<div class="table-scroll"><table class="table"><thead><tr><th>To</th><th>Subject</th><th>Template</th><th>Status</th><th class="nowrap">When</th></tr></thead><tbody>' +
          d.results.map(function (m) {
            return '<tr><td>' + esc(m.to) + '</td><td class="t-title">' + esc(m.subject) + (m.error ? '<span class="t-sub" style="color:var(--danger)">' + esc(m.error) + '</span>' : '') + '</td><td><span class="mono small">' + esc(m.template || '—') + '</span></td><td>' + Ad.badge(m.status, m.status) + '</td><td class="nowrap">' + Ad.ago(m.created_at) + '</td></tr>';
          }).join('') + '</tbody></table></div>' + Ad.pager(d) : Ad.empty('No emails', 'Emails the journal sends appear here.', 'mail');
      }).catch(function (e) { if (ctx.alive()) list.innerHTML = '<div class="panel-body">' + C.errorState(e) + '</div>'; });
    }
    $('select', body).addEventListener('change', function (e) { st.status = e.target.value; st.page = 1; Ad.setQuery({ tab: 'log', status: st.status }); load(); });
    Ad.onPage(list, function (p) { st.page = p; Ad.setQuery({ tab: 'log', status: st.status, page: p > 1 ? p : '' }); load(); });
    return load();
  }

  /* =============================================================== activity */
  Ad.route('activity', 'activity', function (ctx) {
    var st = { q: ctx.query.get('q') || '', page: +(ctx.query.get('page') || 1) };
    ctx.el.innerHTML = Ad.head('Activity log', 'Every sign-in and every change made in the admin panel, with the time and network address. Kept for security and audit.') +
      '<div class="toolbar">' + Ad.searchBox(st.q, 'Search actions, manuscript IDs, emails…') + '</div><div class="panel"><div data-list></div></div>';
    var list = $('[data-list]', ctx.el);
    function load() {
      list.innerHTML = '<div class="panel-body">' + C.skeletonList(6) + '</div>';
      return A('activity/' + Ad.qs(st)).then(function (d) {
        if (!ctx.alive()) return;
        list.innerHTML = d.results.length ? '<div class="table-scroll"><table class="table"><thead><tr><th class="nowrap">When</th><th>Action</th><th>Item</th><th>Details</th><th>By</th><th>IP address</th></tr></thead><tbody>' +
          d.results.map(function (a) {
            var bad = a.action === 'auth.failed';
            return '<tr><td class="nowrap"><span title="' + esc(C.fmtDateTime(a.created_at)) + '">' + esc(C.fmtDateTime(a.created_at)) + '</span></td><td><strong' + (bad ? ' style="color:var(--danger)"' : '') + '>' + esc(Ad.actionLabel(a.action)) + '</strong><div class="mono small muted">' + esc(a.action) + '</div></td>' +
              '<td class="small">' + esc(a.target || '—') + '</td><td class="small" style="max-width:360px">' + esc(a.detail || '') + '</td><td class="small">' + esc(a.actor || '—') + '</td><td class="mono small">' + esc(a.ip || '—') + '</td></tr>';
          }).join('') + '</tbody></table></div>' + Ad.pager(d) : Ad.empty('Nothing recorded', st.q ? 'Nothing matches your search.' : 'Actions appear here as they happen.', 'history');
      }).catch(function (e) { if (ctx.alive()) list.innerHTML = '<div class="panel-body">' + C.errorState(e) + '</div>'; });
    }
    Ad.onSearch(ctx.el, function (v) { st.q = v; st.page = 1; Ad.setQuery({ q: v }); load(); });
    Ad.onPage(list, function (p) { st.page = p; Ad.setQuery({ q: st.q, page: p > 1 ? p : '' }); load(); window.scrollTo(0, 0); });
    return load();
  });

  /* =============================================================== settings & security */
  Ad.route('settings', 'settings', function (ctx) {
    return Promise.all([A('auth/me/'), A('sessions/'), A('legacy/')]).then(function (r) {
      if (!ctx.alive()) return;
      var me = r[0], sessions = r[1], legacy = r[2];
      var legacyTotal = (legacy.authors || 0) + (legacy.submissions || 0) + (legacy.articles || 0);
      ctx.el.innerHTML = Ad.head('Settings & security', 'Your administrator account, signed-in devices, the analytics passcode and data tools.') +
        '<div class="split-2" style="align-items:start"><div>' +
        '<form class="form-section" data-profile novalidate><h2>Administrator profile</h2><div class="fs-body"><div data-form-alert hidden></div><div class="form-grid">' +
        Ad.fieldHtml({ name: 'name', label: 'Name', maxlength: 120, required: true }, me.name) + Ad.fieldHtml({ name: 'email', label: 'Sign-in email', type: 'email', maxlength: 254, required: true, hint: 'New-manuscript alerts are sent here.' }, me.email) +
        '</div><div class="row" style="justify-content:space-between;margin-top:16px"><span class="small muted">Last sign-in ' + esc(me.last_login_at ? C.fmtDateTime(me.last_login_at) : '—') + '</span><button class="btn btn-primary" type="submit">' + icon('check') + 'Save profile</button></div></div></form>' +

        '<form class="form-section" data-pw novalidate><h2>Change password</h2><div class="fs-body"><div data-form-alert hidden></div><div class="form-grid">' +
        '<div class="field full"><label for="pw-cur">Current password</label><input id="pw-cur" name="current" type="password" autocomplete="current-password" maxlength="128"></div>' +
        '<div class="field"><label for="pw-new">New password</label><input id="pw-new" name="new" type="password" autocomplete="new-password" minlength="10" maxlength="128"><span class="hint">At least 10 characters. A short sentence is easy to remember and hard to guess.</span></div>' +
        '<div class="field"><label for="pw-rep">Repeat new password</label><input id="pw-rep" name="repeat" type="password" autocomplete="new-password" maxlength="128"></div></div>' +
        '<div class="row" style="justify-content:space-between;margin-top:16px"><span class="small muted">' + (me.password_changed_at ? 'Last changed ' + esc(C.timeAgo(me.password_changed_at)) + '. ' : '') + 'Other devices are signed out when you change it.</span><button class="btn btn-primary" type="submit">' + icon('lock') + 'Change password</button></div></div></form>' +

        '<div class="panel"><div class="panel-head"><h3>Signed-in devices</h3><button class="btn btn-ghost btn-sm" type="button" data-others>' + icon('logout') + 'Sign out all other devices</button></div><div class="table-scroll"><table class="table"><thead><tr><th>Device</th><th>Access</th><th>IP address</th><th class="nowrap">Last active</th><th></th></tr></thead><tbody>' +
        sessions.map(function (s) {
          return '<tr><td class="small" style="max-width:320px">' + esc(device(s.user_agent)) + (s.current ? ' <span class="badge badge-maroon">This device</span>' : '') + '</td><td>' + (s.kind === 'track' ? 'Analytics only' : 'Administrator') + '</td><td class="mono small">' + esc(s.ip || '—') + '</td><td class="nowrap">' + Ad.ago(s.last_seen_at) + '</td>' +
            '<td class="num">' + (s.current ? '' : '<button class="btn btn-ghost btn-sm" type="button" data-revoke="' + s.id + '">Sign out</button>') + '</td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '</div><div>' +

        '<form class="form-section" data-track novalidate><h2>Visitor analytics passcode</h2><div class="fs-body"><p class="small muted" style="margin-top:0">The analytics dashboard at <a href="/track/" target="_blank" rel="noopener">clinova.org.in/track/</a> asks for this passcode. Changing it signs out everyone using the old one. Longer passcodes are safer.</p>' +
        '<div data-form-alert hidden></div><div class="form-grid"><div class="field"><label for="tp-new">New passcode</label><input id="tp-new" name="passcode" type="password" autocomplete="new-password" minlength="4" maxlength="32"></div>' +
        '<div class="field"><label for="tp-rep">Repeat passcode</label><input id="tp-rep" name="repeat" type="password" autocomplete="new-password" maxlength="32"></div></div>' +
        '<div class="row" style="justify-content:space-between;flex-wrap:nowrap;gap:10px;margin-top:16px"><a class="btn btn-ghost btn-sm" href="/track/" target="_blank" rel="noopener">' + icon('chart') + 'Open analytics</a><button class="btn btn-primary" type="submit">' + icon('key') + 'Change passcode</button></div></div></form>' +

        '<div class="panel"><div class="panel-head"><h3>Export data</h3></div><div class="panel-body"><p class="small muted" style="margin-top:0">Spreadsheets (CSV, opens in Excel) for your records. They contain personal data — store them safely.</p>' +
        '<div class="row"><button class="btn btn-outline btn-sm" type="button" data-exp="submissions">' + icon('download') + 'Manuscripts</button><button class="btn btn-outline btn-sm" type="button" data-exp="authors">' + icon('download') + 'Authors</button></div></div></div>' +

        '<div class="panel danger-zone"><div class="panel-head"><h3>Records imported from the old website</h3></div><div class="panel-body">' +
        (legacyTotal ? '<p class="small" style="margin-top:0">These were copied from the previous website so nothing was lost. Review them, then remove them when you no longer need them.</p><ul class="stat-list"><li><span>Author accounts</span><strong>' + C.fmtNum(legacy.authors) + '</strong></li><li><span>Manuscripts (with their files)</span><strong>' + C.fmtNum(legacy.submissions) + '</strong></li><li><span>Articles</span><strong>' + C.fmtNum(legacy.articles) + '</strong></li></ul>' +
          '<button class="btn btn-danger btn-sm" type="button" data-purge style="margin-top:14px">' + icon('trash') + 'Delete all imported records</button>' : '<p class="small muted" style="margin:0">No imported records remain.</p>') + '</div></div>' +

        '<div class="panel"><div class="panel-head"><h3>Security</h3></div><div class="panel-body"><ul class="small" style="margin:0;padding-left:18px;line-height:1.8">' +
        '<li>Admin sessions end after 2 hours without activity (7 days with “keep me signed in”).</li><li>Five wrong passwords lock sign-in for 15 minutes.</li>' +
        '<li>Every change is recorded in the <a href="#/activity">activity log</a>.</li><li>Uploaded files are checked by their content, not just their name.</li><li>Text from editors is cleaned before it is shown on the website.</li></ul></div></div>' +
        '</div></div>';

      var root = ctx.el;
      var pf = $('[data-profile]', root);
      pf.addEventListener('submit', function (e) {
        e.preventDefault();
        C.busy(pf.querySelector('[type="submit"]'), function () {
          return A('auth/me/', { method: 'PATCH', body: { name: pf.elements.name.value.trim(), email: pf.elements.email.value.trim() } }).then(function (d) { Ad.setMe(Object.assign({}, me, d)); C.toast('Profile saved.'); }).catch(function (err) { C.showErrors(pf, err); });
        });
      });
      var pw = $('[data-pw]', root);
      pw.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = C.formValues(pw);
        if (v.new !== v.repeat) { C.showErrors(pw, { message: 'The new passwords do not match.', fields: { repeat: ['Type the same password twice.'] } }); return; }
        if (String(v.new).length < 10) { C.showErrors(pw, { message: 'Use at least 10 characters.', fields: { new: ['Too short.'] } }); return; }
        C.busy(pw.querySelector('[type="submit"]'), function () {
          return A('auth/password/', { body: { current: v.current, new: v.new } }).then(function () { pw.reset(); C.toast('Password changed. Other devices have been signed out.'); ctx.reload(); }).catch(function (err) { C.showErrors(pw, err); });
        });
      });
      root.addEventListener('click', function (e) {
        var rv = e.target.closest('[data-revoke]');
        if (rv) A('sessions/' + rv.getAttribute('data-revoke') + '/', { method: 'DELETE' }).then(function () { C.toast('Device signed out.'); ctx.reload(); }).catch(function (err) { C.toast(err.message, 'error'); });
        var ex = e.target.closest('[data-exp]');
        if (ex) { var k = ex.getAttribute('data-exp'); C.busy(ex, function () { return Ad.download(k + '/export/', 'clinova-' + k + '.csv'); }); }
      });
      $('[data-others]', root).addEventListener('click', function (e) {
        C.busy(e.currentTarget, function () { return A('sessions/', { method: 'POST' }).then(function (d) { C.toast(C.plural(d.revoked, 'other session') + ' signed out.'); ctx.reload(); }).catch(function (err) { C.toast(err.message, 'error'); }); });
      });
      var tf = $('[data-track]', root);
      tf.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = C.formValues(tf);
        if (v.passcode.length < 4) { C.showErrors(tf, { message: 'Use at least 4 characters.', fields: { passcode: ['Too short.'] } }); return; }
        if (v.passcode !== v.repeat) { C.showErrors(tf, { message: 'The passcodes do not match.', fields: { repeat: ['Type the same passcode twice.'] } }); return; }
        C.busy(tf.querySelector('[type="submit"]'), function () {
          return A('settings/track-passcode/', { body: { passcode: v.passcode } }).then(function () { tf.reset(); C.clearErrors(tf); C.toast('Analytics passcode changed.'); }).catch(function (err) { C.showErrors(tf, err); });
        });
      });
      var purge = $('[data-purge]', root);
      if (purge) purge.addEventListener('click', function () {
        Ad.confirmTyped({ title: 'Delete all imported records?', message: 'This permanently removes ' + C.plural(legacyTotal, 'record') + ' copied from the old website, including their uploaded files. Records created on the new website are not touched. This cannot be undone.', word: 'DELETE LEGACY' }).then(function (ok) {
          if (!ok) return;
          A('legacy/', { body: { confirm: 'DELETE LEGACY' } }).then(function (d) { C.toast('Removed ' + C.fmtNum((d.articles || 0) + (d.submissions || 0) + (d.authors || 0)) + ' imported records.'); Ad.refreshCounts(); ctx.reload(); }).catch(function (err) { C.toast(err.message, 'error'); });
        });
      });
    });
  });

  function device(ua) {
    ua = String(ua || '');
    if (!ua) return 'Unknown device';
    var b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
    var o = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone / iPad' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Unknown system';
    return b + ' on ' + o;
  }
})();
