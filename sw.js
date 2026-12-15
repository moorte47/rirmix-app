// Guarda los archivos para que la app abra sin conexión.
// Sube el número de versión cuando cambies archivos para que los móviles se actualicen.
const CACHE = 'rirmix-v19';
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/styles.css', 'js/app.js', 'js/cuerpo.js',
  'datos/config.json', 'datos/catalogo.json', 'datos/rutinas.json', 'datos/textos.json',
  'iconos/logo.svg', 'fuentes/bebas-neue.woff2', 'iconos/icon-192.png', 'iconos/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Primero la red (para ver siempre lo último) y, si no hay conexión, lo guardado.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((resp) => {
        const copia = resp.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copia));
        return resp;
      })
      .catch(() => caches.match(e.request))
  );
});
