/* Contact page */
(function () {
  'use strict';
  var C = window.Clinova, esc = C.esc, icon = C.icon;

  function card(ic, title, body) {
    return '<div class="contact-card"><div class="ci">' + icon(ic) + '</div><div><h3>' + esc(title) + '</h3>' + body + '</div></div>';
  }

  function renderSide() {
    var ct = C.section('contact');
    var cards = [];
    if (ct.editorial_email) cards.push(card('mail', 'Editorial office', '<a href="mailto:' + esc(ct.editorial_email) + '">' + esc(ct.editorial_email) + '</a>'));
    if (ct.submissions_email && ct.submissions_email !== ct.editorial_email) cards.push(card('send', 'Submissions', '<a href="mailto:' + esc(ct.submissions_email) + '">' + esc(ct.submissions_email) + '</a>'));
    if (ct.support_email && ct.support_email !== ct.editorial_email) cards.push(card('info', 'Support', '<a href="mailto:' + esc(ct.support_email) + '">' + esc(ct.support_email) + '</a><p class="small muted" style="margin:4px 0 0">Accounts, sign-in and website help</p>'));
    if (ct.phone) cards.push(card('phone', 'Phone', '<p>' + esc(ct.phone).replace(/\s*\/\s*/g, '<br>') + '</p>'));
    if (ct.address) cards.push(card('map-pin', 'Address', '<p>' + esc(ct.address) + '</p>'));
    if (ct.office_hours) cards.push(card('clock', 'Office hours', '<p>' + esc(ct.office_hours) + '</p>'));
    var socials = (ct.socials || []).filter(function (s) { return s.label && s.url; });
    if (socials.length) cards.push(card('globe', 'Follow us', '<div class="row" style="gap:10px">' + socials.map(function (s) { return '<a ' + C.linkAttrs(s.url) + '>' + esc(s.label) + '</a>'; }).join('') + '</div>'));
    cards.push('<div class="card box-gold"><strong style="display:block;margin-bottom:6px">Already submitted?</strong><p class="small muted" style="margin:0 0 12px">Check the live status of your manuscript and read editor messages in the author portal.</p><a class="btn btn-outline btn-sm" href="/dashboard.html">' + icon('activity') + 'Open author portal</a></div>');
    C.$('#contact-side').innerHTML = '<div class="stack">' + cards.join('') + '</div>';

    var map = String(ct.map_url || '');
    var ok = /^https:\/\/(www\.)?google\.com\/maps\/embed\?/.test(map) || /^https:\/\/maps\.google\.com\/maps\?.*output=embed/.test(map);
    C.$('#map-section').hidden = !ok;
    if (ok) C.$('#map').innerHTML = '<iframe title="Map of the editorial office" src="' + esc(map) + '" style="width:100%;height:380px;border:0;border-radius:var(--radius-lg)" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>';
  }

  C.ready(function () {
    var form = C.$('#contact-form');
    var extra = C.protectForm(form);
    var q = C.params().get('subject');
    if (q) { var sel = form.elements.subject; Array.prototype.forEach.call(sel.options, function (o) { if (o.text === q) sel.value = q; }); }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      C.clearErrors(form);
      var v = C.formValues(form);
      var missing = {};
      if (!v.name) missing.name = 'Please enter your name.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email || '')) missing.email = 'Please enter a valid email address.';
      if (!v.subject) missing.subject = 'Please choose a topic.';
      if ((v.message || '').length < 10) missing.message = 'Please write at least 10 characters.';
      if (Object.keys(missing).length) return C.showErrors(form, { message: 'Please check the highlighted fields.', fields: missing });
      var btn = form.querySelector('button[type="submit"]');
      C.busy(btn, function () {
        return C.api('contact/', { body: Object.assign({ name: v.name, email: v.email, subject: v.subject, message: v.message }, extra()) }).then(function () {
          form.innerHTML = '<div class="center" style="padding:28px 10px">' + icon('check-circle') .replace('class="ic"', 'class="ic" style="width:52px;height:52px;color:var(--success)"') +
            '<h3 style="margin:14px 0 6px">Thank you — your message has been sent</h3><p class="muted" style="margin:0">A confirmation has been sent to ' + esc(v.email) + '. The editorial office usually replies within two working days.</p></div>';
        }).catch(function (err) { C.showErrors(form, err); });
      });
    });
    C.onSite(renderSide);
  });
})();
