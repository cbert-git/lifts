// Caches the app files so it works offline. Bump VERSION after changing any file.
const VERSION = 'v8';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'store.js', 'chart.js', 'ranks.js', 'badges.js', 'rankup.js', 'strength-standards.json',
  'manifest.webmanifest', 'fonts/PlusJakartaSans-Variable.ttf', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
