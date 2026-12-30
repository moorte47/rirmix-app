// Recuadros de los entrenos: los tuyos en Inicio y los publicados en Amigos. Comparten portada, cifras y ejercicios.
export function crearTarjetas(x) {
  const { esc, plural } = x;
  // Foto o vídeo de un entreno: { url } si ya se sabe la dirección o { id } si está guardado en este móvil. '' si no hay o no está aquí.
  function medio(m, { mandos = false } = {}) {
    if (!m) return '';
    const url = m.url || x.medios.url(m.id);
    if (url === null) return '';
    const id = m.id && !url ? ` data-medio="${esc(m.id)}"` : '';
    return m.tipo === 'video' ? `<video class="medio"${id}${url ? ` data-src="${esc(url)}"` : ''} muted playsinline preload="none" ${mandos ? 'controls' : 'loop'}></video>` : `<img class="medio"${id}${url ? ` src="${esc(url)}"` : ''} alt="Foto del entreno">`;
  }
  // La animación de un ejercicio, recortada para que la cabeza quede siempre dentro.
  const escena = (id) => `<div class="ent-escena" style="--y:${x.encuadre(id)}">${x.anim(id, false, false)}</div>`;
  const cifras = (l) => `<div class="ent-cifras">${l.filter(Boolean).map(([t, v, oro]) => `<div><span>${t}</span><b${oro ? ' class="oro"' : ''}>${oro ? '🏅 ' : ''}${v}</b></div>`).join('')}</div>`;
  const filaEj = (anim, nombre, series, mejor) => `<div class="ent-ej">${anim}<span><b>${esc(nombre)}</b><small>${plural(series, 'serie', 'series')}${mejor ? ` · mejor ${mejor}` : ''}</small></span></div>`;
  // En las filas pequeñas el vídeo se queda quieto en el primer fotograma: solo se mueve la portada.
  const quieta = (html) => html.replace('<video ', '<video data-quieto ');
  const verMas = (n) => (n > 0 ? `<span class="ent-mas">Ver ${plural(n, 'ejercicio más', 'ejercicios más')} ›</span>` : '');
  return { medio, escena, cifras, filaEj, quieta, verMas };
}
