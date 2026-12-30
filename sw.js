// Guarda los archivos para que la app abra sin conexión.
// Sube el número de versión cuando cambies archivos para que los móviles se actualicen.
const CACHE = 'rirmix-v87';
// Las animaciones van aparte y no se borran al actualizar la app: se bajan al ver un ejercicio o
// poco a poco con la app abierta (guardarAnimaciones en app.js) y luego funcionan sin conexión. Así no van dentro del paquete de la tienda.
const CACHE_ANIM = 'rirmix-animaciones';
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/styles.css', 'css/hierro.css', 'css/amigos.css', 'js/app.js', 'js/hierro.js', 'js/cuerpo.js', 'js/analisis.js', 'js/remix.js', 'js/social.js', 'js/dialogo.js', 'js/medios.js', 'js/tarjetas.js', 'js/social-ejemplo.js', 'js/qr.js', 'js/importar.js', 'js/memoria.js', 'js/vendor/idiomorph.esm.js',
  'datos/config.json', 'datos/catalogo.json', 'datos/rutinas.json', 'datos/textos.json', 'datos/alias.json', 'datos/encuadre.json', 'animaciones/versiones.json',
  'iconos/logo.svg', 'fuentes/bebas-neue.woff2', 'fuentes/archivo.woff2', 'fuentes/archivo-ancha.woff2', 'iconos/icon-192.png', 'iconos/icon-512.png'
];

// Solo se guardan en el móvil los archivos públicos de la app. Las respuestas del servidor (entrenos, perfil) no
// pasan por aquí: se quedarían guardadas al cerrar sesión.
const PUBLICOS = new Set(ARCHIVOS.map((a) => new URL(a, self.registration.scope).href));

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

// Cada vídeo se guarda con su URL completa, con la versión (?v=hash) que pone la app.
// Los vídeos ya leídos se quedan en memoria (los últimos 24, unos 5 MB) para no leer el archivo
// entero de la caché en cada trozo que pide el reproductor.
const memoria = new Map();
const MAX_MEMORIA = 24;
// Si un vídeo se está bajando, las demás peticiones esperan a esa descarga en vez de repetirla.
const enCamino = new Map();

async function datosVideo(url) {
  if (memoria.has(url)) { const d = memoria.get(url); memoria.delete(url); memoria.set(url, d); return d; }
  if (!enCamino.has(url)) {
    enCamino.set(url, (async () => {
      const cache = await caches.open(CACHE_ANIM);
      let resp = await cache.match(url);
      if (!resp) {
        const ruta = new URL(url).pathname;
        const bajar = fetch(url).then(async (red) => {
          if (red.status !== 200) return { error: red };
          await cache.put(url, red.clone());
          // Borra las versiones viejas del mismo vídeo (misma ruta, otro ?v=).
          for (const k of await cache.keys()) if (k.url !== url && new URL(k.url).pathname === ruta) cache.delete(k);
          for (const k of memoria.keys()) if (k !== url && new URL(k).pathname === ruta) memoria.delete(k);
          return { red };
        });
        // Si hay una versión anterior guardada, se usa cuando no hay conexión o la red se queda colgada.
        const vieja = await cache.match(url, { ignoreSearch: true });
        const nueva = await (vieja ? Promise.race([bajar.catch(() => null), new Promise((ok) => setTimeout(ok, ESPERA_RED))]) : bajar);
        if (nueva?.error && !vieja) return nueva;
        if (!nueva?.red) return { buf: await vieja.arrayBuffer(), tipo: vieja.headers.get('Content-Type') || 'video/mp4' };
        resp = nueva.red;
      }
      const d = { buf: await resp.arrayBuffer(), tipo: resp.headers.get('Content-Type') || 'video/mp4' };
      memoria.set(url, d);
      while (memoria.size > MAX_MEMORIA) memoria.delete(memoria.keys().next().value);
      return d;
    })().finally(() => enCamino.delete(url)));
  }
  return enCamino.get(url);
}

// Los móviles piden los vídeos a trozos (cabecera Range) y Safari solo los reproduce si se le
// contesta con ese trozo (206).
async function animacion(req) {
  const d = await datosVideo(req.url.split('#')[0]);
  if (d.error) return d.error.clone();
  const total = d.buf.byteLength;
  const rango = req.headers.get('range');
  if (!rango) return new Response(d.buf, { status: 200, headers: { 'Content-Type': d.tipo, 'Content-Length': String(total), 'Accept-Ranges': 'bytes' } });
  const m = /bytes=(\d*)-(\d*)/.exec(rango) || [];
  let ini = m[1] ? Number(m[1]) : 0;
  let fin = m[2] ? Number(m[2]) : total - 1;
  if (!m[1] && m[2]) { ini = Math.max(0, total - Number(m[2])); fin = total - 1; }
  fin = Math.min(fin, total - 1);
  if (ini > fin) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
  return new Response(d.buf.slice(ini, fin + 1), {
    status: 206,
    headers: { 'Content-Type': d.tipo, 'Content-Range': `bytes ${ini}-${fin}/${total}`, 'Content-Length': String(fin - ini + 1), 'Accept-Ranges': 'bytes' }
  });
}

// Lo demás: primero la red (para ver siempre lo último) y, si no hay conexión, lo guardado.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || e.request.headers.has('Authorization')) return;
  if (/\.(mp4|webm)(\?|$)/i.test(new URL(e.request.url).pathname)) {
    e.respondWith(animacion(e.request).catch(() => fetch(e.request)));
    return;
  }
  if (e.request.mode === 'navigate' || PUBLICOS.has(e.request.url)) e.respondWith(primeroRed(e.request));
});

// Con muy mala cobertura (típico en el gimnasio) la red no falla: se queda colgada. Si en 3 segundos no ha
// contestado, se abre lo guardado, y durante un rato no se vuelve a esperar por cada archivo.
const ESPERA_RED = 3000;
let redLentaHasta = 0;
function primeroRed(req) {
  const guardado = async () => (await caches.match(req)) || (req.mode === 'navigate' ? caches.match('./') : undefined);
  const red = fetch(req)
      .then((resp) => {
        // Solo se guardan respuestas completas (una 206 no se puede guardar).
        if (resp.status === 200 && PUBLICOS.has(req.url)) {
          const copia = resp.clone();
          caches.open(CACHE).then((c) => c.put(req, copia)).catch(() => {});
        }
        redLentaHasta = 0;
        return resp;
      });
  const lenta = new Promise((ok) => setTimeout(ok, Date.now() < redLentaHasta ? 0 : ESPERA_RED)).then(async () => {
    const g = await guardado();
    if (!g) return red;
    redLentaHasta = Date.now() + 15000;
    return g;
  });
  return Promise.race([red, lenta]).catch(async () => (await guardado()) || Response.error());
}
