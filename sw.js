"use strict";
const scope = self.registration.scope;
const prefix = "racion-shell:" + scope + ":";
const cacheName = prefix + "1";
const shell = new URL("index.html", scope).href;
const urls = new Set([
  "index.html", "style.css", "core.js", "app.js", "manifest.webmanifest",
  "icon.svg", "icon-180.png", "icon-192.png", "icon-512.png",
  "oswald-cyrillic-wght-normal.woff2", "oswald-latin-wght-normal.woff2",
  "rubik-cyrillic-wght-normal.woff2", "rubik-latin-wght-normal.woff2"
].map(p => new URL(p, scope).href));

self.addEventListener("install", e => {
  e.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...urls].map(url => new Request(url, {cache:"reload"})))
  ));
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== cacheName)
      .map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", e => {
  const request = e.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== new URL(scope).origin || !url.href.startsWith(scope)) return;
  if (request.mode === "navigate") {
    const path = url.origin + url.pathname;
    if (path === scope || path === shell) {
      e.respondWith(caches.open(cacheName).then(cache =>
        cache.match(shell).then(hit => hit || fetch(request))
      ));
    }
    return;
  }
  if (urls.has(url.href)) {
    e.respondWith(caches.open(cacheName).then(cache =>
      cache.match(request).then(hit => hit || fetch(request))
    ));
  }
});
