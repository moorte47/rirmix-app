// Guarda los archivos para que la app abra sin conexión.
// Sube el número de versión cuando cambies archivos para que los móviles se actualicen.
const CACHE = 'rirmix-v41';
// Las animaciones van aparte y no se borran al actualizar la app: se bajan la primera vez que
// abres un ejercicio y luego funcionan sin conexión. Así no van dentro del paquete de la tienda.
const CACHE_ANIM = 'rirmix-animaciones';
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/styles.css', 'js/app.js', 'js/cuerpo.js', 'js/analisis.js',
  'datos/config.json', 'datos/catalogo.json', 'datos/rutinas.json', 'datos/textos.json',
  'iconos/logo.svg', 'fuentes/bebas-neue.woff2', 'iconos/icon-192.png', 'iconos/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE && k !== CACHE_ANIM).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Responde a un vídeo guardado. Los móviles piden los vídeos a trozos (cabecera Range)
// y Safari solo los reproduce si se le contesta con ese trozo (206).
async function respuestaVideo(req, completa) {
  const rango = req.headers.get('range');
  if (!rango) return completa;
  const datos = await completa.arrayBuffer();
  const total = datos.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(rango) || [];
  let ini = m[1] ? Number(m[1]) : 0;
  let fin = m[2] ? Number(m[2]) : total - 1;
  if (!m[1] && m[2]) { ini = Math.max(0, total - Number(m[2])); fin = total - 1; }
  fin = Math.min(fin, total - 1);
  if (ini > fin) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
  return new Response(datos.slice(ini, fin + 1), {
    status: 206,
    headers: {
      'Content-Type': completa.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': `bytes ${ini}-${fin}/${total}`,
      'Content-Length': String(fin - ini + 1),
      'Accept-Ranges': 'bytes'
    }
  });
}

// Animaciones: lo guardado primero; si no está, se baja entera una vez y se guarda.
async function animacion(req) {
  const cache = await caches.open(CACHE_ANIM);
  const url = req.url.split('#')[0];
  let completa = await cache.match(url);
  if (!completa) {
    const resp = await fetch(url);
    if (resp.status !== 200) return resp;
    await cache.put(url, resp.clone());
    completa = resp;
  }
  return respuestaVideo(req, completa.clone());
}

// Lo demás: primero la red (para ver siempre lo último) y, si no hay conexión, lo guardado.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (/\.(mp4|webm)(\?|$)/i.test(new URL(e.request.url).pathname)) {
    e.respondWith(animacion(e.request).catch(() => fetch(e.request)));
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then((resp) => {
        // Solo se guardan respuestas completas (una 206 no se puede guardar).
        if (resp.status === 200 && resp.type !== 'opaque') {
          const copia = resp.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copia));
        }
        return resp;
      })
      .catch(() => caches.match(e.request))
  );
});
