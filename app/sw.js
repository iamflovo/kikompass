// Service Worker: macht die App offline startfähig und auf dem Home-Bildschirm schnell.
// __VERSION__ wird beim Build ersetzt, damit neue Versionen den alten Cache ablösen.
const CACHE = 'ki-kompass-__VERSION__';
const SHELL = ['./','index.html','radar.js','radar-data.js','begriffe.js','zones.js','labs.js','plus.js','artikel.js','llms.js','bildcheck.js','linkedin.js','skills.js','prompts.js','bot.js','flovo-bot.png','radar.css','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('ki-kompass-') && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

// Erst frisch laden. Bei schwachem Netz nicht ewig warten: nach kurzer Zeit die gespeicherte Fassung zeigen
// und im Hintergrund weiterladen, damit die App beim nächsten Öffnen aktuell ist.
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  const key = request.mode === 'navigate' ? 'index.html' : stripQuery(request.url);
  const netz = fetch(request).then(response => {
    if (response.ok) cache.put(key, response.clone()).catch(() => {});
    return response;
  });
  const gespeichert = await cache.match(key);
  if (!gespeichert) { try { return await netz; } catch { return Response.error(); } }
  const warten = /\.json$/.test(key) ? 6000 : 3500;
  const zeit = new Promise(resolve => setTimeout(() => resolve(null), warten));
  try {
    const schnell = await Promise.race([netz, zeit]);
    if (schnell?.ok) return schnell; // Serverfehler (z. B. während eines Deploys): lieber die gespeicherte Fassung
  } catch {}
  netz.catch(() => {});
  return gespeichert;
}

function stripQuery(value) {
  const url = new URL(value);
  url.search = '';
  return url.href;
}

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  // Audio nicht über den Service Worker: iPhones brauchen dafür Teilabrufe (Range), sonst bleibt der Player stumm
  if (/\.mp3$/.test(new URL(request.url).pathname) || request.headers.has('range')) return;
  // Seiten, Skripte und Feed-Daten: immer erst frisch laden, offline aus dem Cache.
  event.respondWith(networkFirst(request));
});
