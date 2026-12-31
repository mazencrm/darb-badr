const CACHE = 'darb-badr-v101';
// everything the game needs to boot and drive with no network at all
const SHELL = [
  './', './index.html', './styles.css', './bundle.js',
  './manifest.webmanifest', './favicon.png', './icon-192.png', './icon-512.png',
  './car.glb', './traffic.glb', './world.json', './sky.hdr', './rapier.wasm',
  './audio/engine-loop.ogg', './audio/ambience.ogg',
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // cache one by one: a single miss must not abort the whole install
    await Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// cache-first so the game opens instantly and works offline; the copy is
// refreshed in the background whenever the network is there
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then(res => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    if (res) return res;
    if (req.mode === 'navigate') {
      return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
    }
    return new Response('{"offline":true}', { status: 504, headers: { 'content-type': 'application/json' } });
  })());
});
