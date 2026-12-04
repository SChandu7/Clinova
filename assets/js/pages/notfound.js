/* 404: GitHub Pages serves this for unknown paths. Article links that are not pre-rendered yet are forwarded. */
(function () {
  'use strict';
  var m = /^\/article\/([\w-]+)\/?$/.exec(location.pathname);
  if (m) { location.replace('/article.html?id=' + encodeURIComponent(m[1]) + location.hash); return; }
  var legacy = { '/index': '/', '/home': '/', '/about': '/about.html', '/articles': '/articles.html', '/dashboard': '/dashboard.html', '/contact': '/contact.html' };
  var target = legacy[location.pathname.replace(/\/$/, '').toLowerCase()];
  if (target) { location.replace(target + location.search + location.hash); return; }
  window.Clinova && window.Clinova.ready(function () { window.Clinova.pageview({ title: 'Not found: ' + location.pathname }); });
})();
