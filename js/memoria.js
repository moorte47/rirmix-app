// Memoria del móvil. Se guarda en dos sitios: localStorage (al instante, pero caben unos 5 MB) e IndexedDB (cabe mucho más).
// Al abrir se usa la copia más nueva que esté bien. Así no se pierde nada si una se llena o se estropea.

function abrirBase(clave) {
  return new Promise((ok, mal) => {
    const p = indexedDB.open(clave, 1);
    p.onupgradeneeded = () => p.result.createObjectStore('memoria');
    p.onsuccess = () => ok(p.result); p.onerror = p.onblocked = () => mal(p.error);
  });
}
const plazo = (promesa, ms) => Promise.race([promesa, new Promise((ok) => setTimeout(ok, ms))]);

export function crearMemoria(clave) {
  let base, numero = 0, sinSitio = false, parada = false, pendiente = null, escribiendo = null;
  const conBase = async (modo, hacer) => {
    const db = await (base ||= abrirBase(clave).catch((e) => { base = null; throw e; }));
    return new Promise((ok, mal) => {
      const tx = db.transaction('memoria', modo), pet = hacer(tx.objectStore('memoria'));
      tx.oncomplete = () => ok(pet.result); tx.onerror = tx.onabort = () => mal(tx.error);
    });
  };
  // Si llegan varios cambios seguidos, solo se escribe el último.
  function escribirBase(dato) {
    pendiente = dato;
    return escribiendo ||= (async () => {
      let bien = false;
      while (pendiente) { const d = pendiente; pendiente = null; bien = await conBase('readwrite', (s) => s.put(d, 'estado')).then(() => true, () => false); }
      return bien;
    })().finally(() => { escribiendo = null; });
  }
  return {
    parada: () => parada,
    parar() { parada = true; pendiente = null; },
    async leer() {
      const texto = localStorage.getItem(clave); let a = null;
      try { a = JSON.parse(texto); if (!Array.isArray(a?.historial)) a = null; } catch { /* estropeada */ }
      const b = await plazo(conBase('readonly', (s) => s.get('estado')).catch(() => null), a ? 1500 : 8000);
      if (b && (!a || b.numero > (a._n || 0))) { try { a = JSON.parse(b.texto); } catch { /* se usa la otra */ } }
      // Ninguna se puede leer: se aparta lo que había, por si se puede rescatar a mano.
      if (!a && texto) try { localStorage.setItem(`${clave}-rota`, texto); } catch { /* no cabe */ }
      if (!a) return {};
      const { _n, ...estado } = a; numero = Math.max(_n || 0, b?.numero || 0); return estado;
    },
    // Devuelve si se ha guardado en alguno de los dos sitios.
    async guardar(estado) {
      if (parada) return false;
      const n = ++numero, texto = JSON.stringify({ ...estado, _n: n }); let bien = false;
      if (!sinSitio) try { localStorage.setItem(clave, texto); bien = true; } catch { sinSitio = true; }
      const enBase = escribirBase({ numero: n, texto });
      if (bien) return true;
      if (!await enBase) { sinSitio = false; return false; }
      // Ya está en la base: se quita la copia vieja para dejar sitio al entreno en curso.
      if (!parada) localStorage.removeItem(clave);
      return true;
    },
    async borrar() { parada = true; pendiente = null; await escribiendo; localStorage.removeItem(clave); await conBase('readwrite', (s) => s.delete('estado')).catch(() => {}); },
  };
}

// La última ventana que se abre se queda con la app; a la anterior se le avisa. Sin esta función en el navegador, no hace nada.
export function ventanaUnica(nombre, alPerderla) {
  navigator.locks?.request(nombre, { steal: true }, () => new Promise(() => {})).catch((e) => { if (e.name === 'AbortError') alPerderla(); });
}
