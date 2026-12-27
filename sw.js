// Lets the installed app open offline. Network first, so an update shows up on the next online launch.
// Every file is checked with the server ('no-cache'), or the browser's own 10-minute copies could mix an old file with a new one.
const CACHE = 'synapse-garden-v11';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/main.js', 'js/engine.js', 'js/data.js', 'js/scene.js', 'js/flowers.js', 'js/audio.js', 'js/store.js', 'vendor/three.module.min.js', 'assets/nunito.woff2', 'assets/sketch.woff2', 'assets/icon-180.png', 'assets/icon-192.png', 'assets/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('synapse-garden-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
