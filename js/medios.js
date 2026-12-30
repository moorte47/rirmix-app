// Fotos y vídeos cortos de tus entrenos. Se quedan en este móvil, en una base aparte: la memoria de la app
// solo apunta { id, tipo } en el entreno, para que guardar una serie siga siendo inmediato.
export const SEGUNDOS_VIDEO = 15;
const MEGAS_VIDEO = 60;

export function crearMedios({ alLlegar, alFaltar }) {
  let base;
  const urls = new Map(); // id -> dirección para <img> y <video>; null si el archivo no está en este móvil
  const abrir = () => (base ||= new Promise((ok, mal) => {
    const p = indexedDB.open('rirmix-medios', 1);
    p.onupgradeneeded = () => p.result.createObjectStore('medios');
    p.onsuccess = () => ok(p.result); p.onerror = p.onblocked = () => mal(p.error);
  }).catch((e) => { base = null; throw e; }));
  const pedir = async (modo, hacer) => {
    const db = await abrir();
    return new Promise((ok, mal) => {
      const tx = db.transaction('medios', modo), r = hacer(tx.objectStore('medios'));
      tx.oncomplete = () => ok(r.result); tx.onerror = tx.onabort = () => mal(tx.error);
    });
  };
  const soltar = (id) => { if (urls.get(id)) URL.revokeObjectURL(urls.get(id)); urls.delete(id); };
  async function traer(id) {
    urls.set(id, undefined);
    const b = await pedir('readonly', (s) => s.get(id)).catch(() => null);
    if (urls.get(id)) return;
    urls.set(id, b ? URL.createObjectURL(b) : null);
    if (b) alLlegar(id, urls.get(id)); else alFaltar();
  }
  return {
    // La dirección si ya está lista, null si no está en este móvil y undefined mientras se busca.
    url(id) { if (!urls.has(id)) traer(id); return urls.get(id); },
    async guardar(blob) {
      const id = `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
      await pedir('readwrite', (s) => s.put(blob, id)); urls.set(id, URL.createObjectURL(blob)); return id;
    },
    borrar(id) { soltar(id); return pedir('readwrite', (s) => s.delete(id)).catch(() => {}); },
    // Al abrir la app: quita los archivos de entrenos que ya no existen.
    async limpiar(usados) { for (const id of await pedir('readonly', (s) => s.getAllKeys()).catch(() => [])) if (!usados.has(id)) await this.borrar(id); },
    vaciar: () => pedir('readwrite', (s) => s.clear()).catch(() => {}),
  };
}

const cargada = (el, evento, archivo) => new Promise((ok, mal) => { el[evento] = () => ok(el); el.onerror = () => mal(new Error('no_se_lee')); el.src = URL.createObjectURL(archivo); });
// Deja la foto en un tamaño razonable y comprueba el vídeo. Si algo no vale, lanza un error con el aviso para la persona.
export async function prepararMedio(archivo) {
  const no = (titulo, texto) => Object.assign(new Error(titulo), { titulo, texto });
  if (archivo.type.startsWith('video/')) {
    const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.playsInline = true;
    try { await cargada(v, 'onloadedmetadata', archivo); } catch { throw no('No he podido leer ese vídeo', 'Prueba con otro.'); } finally { URL.revokeObjectURL(v.src); }
    if (v.duration > SEGUNDOS_VIDEO + .9) throw no('Ese vídeo es demasiado largo', `Puede durar hasta ${SEGUNDOS_VIDEO} segundos. Recórtalo en la galería y vuelve a elegirlo.`);
    if (archivo.size > MEGAS_VIDEO * 1e6) throw no('Ese vídeo pesa demasiado', 'Grábalo con menos calidad o recórtalo un poco.');
    return { blob: archivo, tipo: 'video' };
  }
  const img = new Image();
  try { await cargada(img, 'onload', archivo); } catch { throw no('No he podido leer esa foto', 'Prueba con otra.'); }
  const r = Math.min(1, 1440 / Math.max(img.width, img.height)), c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * r), height: Math.round(img.height * r) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', .84));
  if (!blob) throw no('No he podido leer esa foto', 'Prueba con otra.');
  return { blob, tipo: 'foto' };
}
