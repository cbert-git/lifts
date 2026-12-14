// Network first, so a change shows up on the next load. The cache is the fallback when the
// network fails or takes longer than 2 seconds (e.g. at the gym).
// Bump VERSION after changing any file; Settings shows it.
const VERSION = 'v46';
// Caches are shared by every site on this origin (e.g. other GitHub Pages repos), so ours are
// prefixed and only ours are ever deleted.
const SHELL = `lifts-${VERSION}`;
// Exercise drawings are kept separately: not downloaded at install (so the first load stays
// small), cached the first time each is shown, and kept across versions.
const DRAWINGS = 'lifts-drawings-v1';
const TIMEOUT_MS = 2000;
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'store.js', 'chart.js', 'pager.js', 'ranks.js', 'badges.js', 'rankup.js', 'theme.js', 'icons.js', 'drawings.js', 'presets.js', 'wheel.js', 'goals.js', 'goalup.js', 'prup.js', 'levelup.mp3', 'strength-standards.json', 'percentiles.js', 'percentiles.json',
  'manifest.webmanifest', 'fonts/PlusJakartaSans-Variable.ttf', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

// Fetch every file fresh (skipping the browser's HTTP cache). If any fails, the install fails
// and the previous version keeps working.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(cache => Promise.all(FILES.map(f =>
    fetch(new Request(f, { cache: 'reload' })).then(res => {
      if (!res.ok) throw new Error(`${f}: ${res.status}`);
      return cache.put(f, res);
    }))))
    .then(() => self.skipWaiting()));
});

// Remove older caches and take over open pages. On an upgrade (an older cache existed),
// reload open pages once so they show the new files. Saved data (localStorage) is untouched.
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k.startsWith('lifts-') && k !== SHELL && k !== DRAWINGS);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    if (old.length) {
      for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
    }
  })());
});

self.addEventListener('message', e => {
  if (e.data?.type === 'version') e.ports[0]?.postMessage(VERSION);
  // After the app has loaded, the page asks for the drawings to be kept for offline use: yours
  // first, then (with `all`) every other one. Only missing files are fetched, so an interrupted
  // download carries on next time the app opens.
  if (e.data?.type === 'warm-drawings' && Array.isArray(e.data.urls)) {
    warming ||= warmDrawings(e.data.urls, e.data.all === true).finally(() => { warming = null; });
    e.waitUntil(warming);
  }
});

let warming = null;
async function warmDrawings(first, all) {
  const cache = await caches.open(DRAWINGS);
  const base = new URL('assets/drawings/', self.location.href);
  const ok = u => u.origin === self.location.origin && u.pathname.startsWith(base.pathname) && u.pathname.endsWith('.png');
  let urls = first.map(u => new URL(u, self.location.href)).filter(ok).map(u => u.href);
  if (all) {
    try {
      const names = await fetch(new URL('files.json', base)).then(r => (r.ok ? r.json() : []));
      if (Array.isArray(names)) urls.push(...names.filter(n => /^[a-z0-9-]+$/.test(n)).map(n => new URL(`${n}.png`, base).href));
    } catch { /* offline: just the ones listed */ }
  }
  urls = [...new Set(urls)];
  let offline = false, i = 0;
  // Four at a time; stop quietly if the network goes away.
  const worker = async () => {
    while (!offline && i < urls.length) {
      const href = urls[i++];
      if (await cache.match(href)) continue;
      try { const res = await fetch(href); if (res.ok) await cache.put(href, res); } catch { offline = true; }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

// A drawing: the kept copy if there is one, otherwise the network (then kept).
async function drawing(req) {
  const cache = await caches.open(DRAWINGS), url = new URL(req.url);
  url.search = '';
  const hit = await cache.match(url.href);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) await cache.put(url.href, res.clone());
  return res;
}

// Cached copy of a request (query ignored); a page load falls back to the app shell.
async function fromCache(req) {
  const cache = await caches.open(SHELL);
  return (await cache.match(req, { ignoreSearch: true }))
    || (req.mode === 'navigate' ? cache.match('./') : undefined);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (new URL(req.url).pathname.includes('/assets/drawings/')) { e.respondWith(drawing(req)); return; }
  // The browser asks for the tab icon again on every page switch (each one changes the URL's #).
  // Answer from the cache; a new icon arrives with a new VERSION like every other file.
  if (/\/icon(-\d+)?\.(svg|png)$/.test(new URL(req.url).pathname)) {
    e.respondWith(fromCache(req).then(hit => hit || fetch(req)));
    return;
  }

  // Network request; a good answer also refreshes the cache for offline use.
  const network = fetch(req).then(async res => {
    if (res.status === 200) {
      const url = new URL(req.url);
      url.search = '';
      const cache = await caches.open(SHELL);
      await cache.put(url.href, res.clone());
    }
    return res;
  });
  e.waitUntil(network.catch(() => {}));   // let a slow answer finish updating the cache

  e.respondWith(new Promise(resolve => {
    let done = false;
    const finish = r => { if (!done && r) { done = true; resolve(r); } };
    const useCache = () => fromCache(req).then(hit => {
      if (hit) finish(hit);
      else network.then(finish, () => finish(Response.error()));   // nothing cached: wait for the network
    });
    const timer = setTimeout(useCache, TIMEOUT_MS);
    network.then(res => { clearTimeout(timer); finish(res); }, () => { clearTimeout(timer); useCache(); });
  }));
});
