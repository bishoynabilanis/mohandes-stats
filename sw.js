'use strict';
var CACHE = 'ms-shell-v3', SHELL = ['./', 'index.html', 'style.css', 'app.js', 'validate.js', 'manifest.json', '4-kufi-regular.woff', '5-kufi-bold.woff', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(function (c) { return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () { return null; }); })); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var req = e.request; if (req.method !== 'GET') { return; }
  var url = new URL(req.url); if (url.origin !== location.origin) { return; }
  if (url.pathname.slice(-9) === 'data.json') {
    /* numbers: network first, last good copy when offline */
    e.respondWith(fetch(req).then(function (r) { if (r.ok) { var c = r.clone(); caches.open(CACHE).then(function (ca) { ca.put('data.json', c); }); } return r; }).catch(function () { return caches.match('data.json'); }));
    return;
  }
  /* app files: network first, cache copy when offline */
  e.respondWith(fetch(req).then(function (r) { if (r.ok) { var c = r.clone(); caches.open(CACHE).then(function (ca) { ca.put(req, c); }); } return r; }).catch(function () { return caches.match(req, { ignoreSearch: true }); }));
});
