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
  // Un ejercicio de un entreno ya hecho: su animación en pequeño y cada serie en su casilla. Al tocar una serie se explica debajo.
  // «abrir» son los atributos del botón del nombre. Las series llegan como { peso, reps, rir }.
  function hecho({ id, nombre, animacion, series, mejor, abrir }) {
    const modo = x.modoReg(id), n = (v) => String(v).replace('.', ',');
    const nota = (s) => { const p = Number(s.peso) || 0, r = Number(s.reps) || 0, rir = s.rir == null || s.rir === '' ? null : Number(s.rir);
      return [rir == null ? 'Sin RIR apuntado' : rir <= 0 ? 'Al fallo' : `A ${plural(rir, 'rep', 'reps').replace('.', ',')} del fallo`, modo === 'peso' && p * r ? `${x.miles(p * r)} kg movidos` : ''].filter(Boolean).join(' · '); };
    const marca = (s) => { const p = Number(s.peso) || 0, u = modo === 'tiempo' ? ' s' : ' reps';
      return p ? `<b>${modo === 'asistido' ? '−' : modo === 'peso' ? '' : '+'}${x.kg(p)} kg</b><span>× ${n(s.reps)}${modo === 'tiempo' ? ' s' : ''}</span>` : `<b>${n(s.reps)}</b><span>${u.trim()}</span>`; };
    const k0 = Math.max(0, series.indexOf(mejor));
    return `<section class="ejh">${animacion ? `<div class="ejh-anim">${animacion}</div>` : ''}<div class="ejh-in">
      ${abrir ? `<button class="ejh-nom" ${abrir}>${esc(nombre)}&nbsp;<i aria-hidden="true">›</i></button>` : `<h3 class="ejh-nom">${esc(nombre)}</h3>`}
      <div class="ejh-series">${series.map((s, k) => { const z = x.zonaRIR(s.rir)?.clase || ''; return `<button class="ejh-s${k === k0 ? ' elegida' : ''}" aria-pressed="${k === k0}" data-accion="ver-serie" data-nota="${esc(nota(s, k))}">${marca(s)}${s.rir == null || s.rir === '' ? '' : `<em class="rir-celda ${z}">R${n(s.rir)}</em>`}</button>`; }).join('')}</div>
      <p class="ejh-nota" aria-live="polite">${series.length ? esc(nota(series[k0], k0)) : ''}</p></div></section>`;
  }
  return { hecho, medio, escena, cifras, filaEj, quieta, verMas };
}
