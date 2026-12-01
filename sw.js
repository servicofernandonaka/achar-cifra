// Service worker: permite instalar o app e abrir mais rápido.
// Estratégia "rede primeiro": sempre tenta a versão mais nova; sem internet, usa a cópia guardada.
// As chamadas ao servidor (/api/) nunca são guardadas.
const CACHE = 'achar-cifra-v1';
const BASE = ['/', '/index.html', '/manifest.webmanifest', '/lib/wav.js', '/lib/cifra.js', '/lib/acordes.js', '/lib/lrc.js', '/lib/analise-worker.js', '/icones/icone-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('/')))
  );
});
