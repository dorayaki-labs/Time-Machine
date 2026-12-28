// The service worker: shows offline.html when a page cannot be reached, in the
// installed app and in the browser alike. It keeps nothing else. The site
// itself always comes from the network, so nobody gets stuck on an old version.
// Changed offline.html or one of the files below? Raise the number.
const CACHE = 'tm-offline-1';
const PAGE = new URL('offline.html', self.registration.scope).href;
const FILES = ['assets/doraemon-eating.webp', 'assets/logo/tm-mark-128.png', 'fonts/SpaceGrotesk-600-latin.woff2']
  .map((path) => new URL(path, self.registration.scope).href);

/** A plain copy: hosts may redirect offline.html, and a redirected answer may
 *  not be used for a page. */
async function keep(cache, url) {
  const response = await fetch(url, { cache: 'reload' });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  await cache.put(url, new Response(await response.blob(), { headers: { 'content-type': response.headers.get('content-type') } }));
}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => Promise.all([PAGE, ...FILES].map((url) => keep(cache, url))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('tm-offline-') && name !== CACHE) await caches.delete(name);
    // Pages do not have to wait for this worker to start.
    await self.registration.navigationPreload?.enable();
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try { return (await event.preloadResponse) ?? await fetch(request); } catch {
        return (await caches.match(PAGE)) ?? Response.error();
      }
    })());
  } else if (FILES.includes(request.url)) {
    event.respondWith(fetch(request).catch(async () => (await caches.match(request.url)) ?? Response.error()));
  }
});
