// Service Worker: App offline, Updates sofort.
// VERSION wird beim Deployment automatisch gesetzt – nicht von Hand ändern.
const VERSION = 'v1';
const SHELL = `shell-${VERSION}`;
const ASSETS = 'assets-v1'; // große, unveränderliche Dateien (KI-Modell, WebAssembly)
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/scout.js', 'js/tracker.js', 'js/editor.js', 'js/store.js', 'js/changelog.js', 'js/config.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== SHELL && k !== ASSETS) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // KI-Anfragen nie cachen
  if (url.pathname.includes('/vendor/') || url.pathname.includes('/models/')) { e.respondWith(cacheFirst(e.request, ASSETS)); return; }
  // App-Hülle: online immer die neueste Version, offline aus dem Cache
  e.respondWith(networkFirst(e.request, SHELL, 3500));
});

async function cacheFirst(req, name) {
  const c = await caches.open(name);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone());
  return res;
}
async function networkFirst(req, name, timeout = 0) {
  const c = await caches.open(name);
  const net = fetch(req, { cache: 'no-cache' }).then((res) => { if (res.ok) c.put(req, res.clone()); return res; });
  try {
    if (!timeout) return await net;
    return await Promise.race([net, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), timeout))]);
  } catch {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { return await net; } catch { return new Response('Offline', { status: 503 }); }
  }
}
