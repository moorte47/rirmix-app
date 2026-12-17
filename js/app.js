// RIRMix: esqueleto de la app (versión 0.1)
// El contenido (ejercicios, rutinas, textos) y las opciones están en la carpeta datos/.
// Este archivo solo sabe cómo mostrarlos.

import { svgCuerpo, svgCalor, zonasRutina, zonasEjercicio, gruposRutina } from './cuerpo.js';

const CLAVE = 'rirmix-estado';
const CLAVE_ENTRENO = 'rirmix-entreno-en-curso'; // el entreno sin terminar, aparte para escribirlo en cada toque
let config, catalogo, rutinas, textos;
let estado;
let pestanaActual = 'inicio';
let entreno = null; // entreno en curso
let temporizador = { fin: 0, id: null };

// ---------- Utilidades ----------
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hoy = () => new Date().toISOString().slice(0, 10);
const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0; // acepta 22,5 y 22.5
const uid = () => Math.random().toString(36).slice(2, 10);
const ejercicio = (id) => catalogo.ejercicios.find((e) => e.id === id);

function cargarEstado() {
  try { estado = JSON.parse(localStorage.getItem(CLAVE)); } catch { estado = null; }
  estado = Object.assign({ perfil: null, pro: false, sinLimites: false, rutinasLibres: [], historial: [] }, estado || {});
}
function guardar() { localStorage.setItem(CLAVE, JSON.stringify(estado)); }
// Guarda el entreno en curso (y el descanso) en cada cambio, para no perderlo si se cierra la app.
function guardarEntreno() {
  try {
    if (entreno) localStorage.setItem(CLAVE_ENTRENO, JSON.stringify({ ...entreno, descansoFin: temporizador.fin }));
    else localStorage.removeItem(CLAVE_ENTRENO);
  } catch { /* sin espacio: seguimos con el entreno en memoria */ }
}
function recuperarEntreno() {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE_ENTRENO));
    if (!g || !Array.isArray(g.ejercicios)) return false;
    const { descansoFin, ...resto } = g;
    entreno = resto;
    if (descansoFin > Date.now()) iniciarDescanso((descansoFin - Date.now()) / 1000);
    return true;
  } catch { localStorage.removeItem(CLAVE_ENTRENO); return false; }
}
function acabarEntreno() {
  entreno = null; clearInterval(temporizador.id); temporizador.fin = 0; guardarEntreno();
}

// ---------- Plan Gratis / Pro ----------
// La app solo mira si la cuenta es Pro, venga de donde venga el pago.
const limitesActivos = () => config.planes.limitesActivados && !estado.sinLimites;
const plan = () => (estado.pro || !limitesActivos() ? config.planes.pro : config.planes.gratis);
const puedeCrearRutinaLibre = () => plan().rutinasLibresMax == null || estado.rutinasLibres.length < plan().rutinasLibresMax;
const diaGuiadaPermitido = (d) => plan().diasGuiadaPermitidos.includes(d);

// ---------- Animaciones ----------
// Busca config.animaciones.carpeta + ID + '.' + formato (vídeo mp4/webm o imagen svg/png/gif).
// Si el ejercicio trae «animacion» en el catálogo, usa ese archivo. Si aún no existe, se ve el cuerpo con sus músculos en rojo.
// Para pasar a un pack de pago basta con cambiar la carpeta y el formato en datos/config.json.
const FALTA = "this.parentNode.classList.add('sin-anim');this.remove()";
function anim(id, grande = false, tocable = true) {
  const op = config.animaciones || { carpeta: 'animaciones/', formato: 'svg' };
  const archivo = ejercicio(id)?.animacion || `${id}.${op.formato}`;
  const src = esc(/^https?:|\//.test(archivo) ? archivo : op.carpeta + archivo);
  const medio = /\.(mp4|webm)$/i.test(archivo)
    ? `<video src="${src}" autoplay loop muted playsinline preload="metadata" onerror="${FALTA}"></video>`
    : `<img src="${src}" alt="" loading="lazy" onerror="${FALTA}">`;
  // Por debajo, el cuerpo con los músculos del ejercicio: se ve si todavía no hay animación.
  const ej = ejercicio(id);
  const cuerpo = `<div class="anim-cuerpo">${ej ? svgCuerpo(zonasRutina([ej]), ej.nombre) : ''}</div>`;
  // Cualquier animación, grande o pequeña, se toca para verla a pantalla completa.
  return grande
    ? `<div class="anim grande" data-accion="ver-anim" data-id="${esc(id)}" role="button" aria-label="Ver la animación a pantalla completa">${cuerpo}${medio}<span class="falta-txt">Animación en camino</span><span class="ampliar" aria-hidden="true">${ico('ampliar')}</span></div>`
    : tocable
      ? `<div class="anim tocable-anim" data-accion="ver-anim" data-id="${esc(id)}" role="button" aria-label="Ver la animación en grande">${cuerpo}${medio}<span class="ampliar mini-ampliar" aria-hidden="true">${ico('ampliar')}</span></div>`
      : `<div class="anim">${cuerpo}${medio}</div>`;
}

// ---------- Iconos de la barra ----------
const ICONOS = {
  casa: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  brujula: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  persona: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>',
  pesa: '<path d="M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12"/>',
  r: '<path d="M7 20V4h6a4 4 0 0 1 0 8H7m6 0l5 8"/>',
  // Iconos de línea para botones (sustituyen a los emojis, que cambian en cada móvil).
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
  grafica: '<path d="M4 20V4M4 20h16"/><path d="M7 15l4-4 3 3 5-6"/>',
  reloj: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  nota: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  lupa: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  candado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  estrella: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6-4.5-4.2 6.1-.7z"/>',
  cambiar: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  mover: '<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>',
  ampliar: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
  cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
  compartir: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  diana: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  fuego: '<path d="M12 21c-4 0-7-2.7-7-6.5C5 10 9 8 9 4c3 1.5 5 4 5 6.5 1-.5 1.6-1.6 1.8-2.8C18 9.5 19 12 19 14.5 19 18.3 16 21 12 21z"/>',
};
// Icono de línea en línea con el texto.
const ico = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[n] || ''}</svg>`;
function pintarBarra() {
  $('#barra').innerHTML = config.pestanas.map((p) => `
    <button data-tab="${p.id}" class="${p.id === pestanaActual ? 'activo' : ''}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONOS[p.icono] || ''}</svg>
      ${esc(p.titulo)}
    </button>`).join('');
}
$('#barra').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (b) { pestanaActual = b.dataset.tab; pintar(); window.scrollTo(0, 0); }
});

function pintar() {
  pintarBarra();
  const vistas = { inicio: vistaInicio, libre: vistaLibre, guiada: vistaGuiada, perfil: vistaPerfil };
  // En Rutinas y RIRMix las tarjetas ocupan todo el alto hasta la barra de abajo.
  $('#pantalla').classList.toggle('lleno', pestanaActual === 'libre' || pestanaActual === 'guiada');
  $('#pantalla').innerHTML = (entreno ? `<button class="banner-entreno" data-accion="continuar-entreno">
      <span class="punto"></span><span class="crece">Entreno en curso<br><b>${esc(entreno.nombre)}</b></span><span>Continuar ›</span></button>` : '')
    + (vistas[pestanaActual] || vistaInicio)();
}

// ---------- Capa a pantalla completa ----------
function abrirCapa(html) { const c = $('#capa'); const nueva = c.hidden; c.innerHTML = `<div${nueva ? ' class="entra"' : ''}>${html}</div>`; c.hidden = false; c.scrollTop = 0; }
function cerrarCapa() { $('#capa').hidden = true; $('#capa').innerHTML = ''; pintar(); }
const cabecera = (titulo, accion = 'cerrar', textoBoton = '✕') =>
  `<div class="cabecera-capa"><button class="icono-btn" data-accion="${accion}" aria-label="Cerrar">${textoBoton}</button><h1>${esc(titulo)}</h1></div>`;

// ---------- Bienvenida ----------
let pasoBienvenida = 0;
let respuestas = {};
function vistaBienvenida() {
  const preguntas = config.preguntasBienvenida;
  if (pasoBienvenida === 0) {
    return `<div style="text-align:center;padding-top:40px">
      <img src="iconos/logo.svg" alt="" width="96" height="96" style="border-radius:22px">
      <h1>${esc(textos.bienvenidaTitulo)}</h1>
      <div class="tarjeta" style="text-align:left"><h3>¿Qué es el RIR?</h3><p>${esc(textos.bienvenidaRIR)}</p></div>
      <p class="tenue">Te haremos ${preguntas.length} preguntas rápidas para adaptar la app.</p>
      <button class="principal ancho" data-accion="bienvenida-siguiente">Empezar</button></div>`;
  }
  const p = preguntas[pasoBienvenida - 1];
  if (p.tipo === 'cuenta') {
    return `<p class="tenue">Paso ${pasoBienvenida} de ${preguntas.length}</p><h1>${esc(p.texto)}</h1>
      ${camposCuenta(respuestas)}
      <p id="error" class="tenue" style="color:var(--ambar)"></p>
      <button class="principal ancho" data-accion="bienvenida-cuenta">Siguiente</button>
      <p class="tenue" style="margin-top:10px">${esc(textos.cuentaLocal)}</p>`;
  }
  const control = p.tipo === 'opciones'
    ? p.opciones.map((o) => `<button class="ancho" style="margin-bottom:8px;${respuestas[p.id] === o ? 'background:var(--coral)' : ''}" data-accion="bienvenida-opcion" data-valor="${esc(o)}">${esc(o)}</button>`).join('')
    : `<div class="fila"><input id="resp" type="number" inputmode="numeric" min="${p.min}" max="${p.max}" value="${esc(respuestas[p.id] ?? '')}"><span class="tenue">${esc(p.unidad || '')}</span></div>
       <button class="principal ancho" style="margin-top:14px" data-accion="bienvenida-numero">Siguiente</button>`;
  return `<p class="tenue">Pregunta ${pasoBienvenida} de ${preguntas.length}</p><h1>${esc(p.texto)}</h1>${control}
    <p id="error" class="tenue" style="color:var(--ambar)"></p>
    ${pasoBienvenida > 1 ? '<button class="mini" data-accion="bienvenida-atras">Atrás</button>' : ''}`;
}
// Nombre, usuario y correo: en la bienvenida y al editar el perfil.
function camposCuenta(v) {
  return `<label class="campo">Tu nombre<input id="c-nombre" autocomplete="name" maxlength="40" value="${esc(v.nombre ?? '')}" placeholder="Marcos García"></label>
    <label class="campo">Nombre de usuario<div class="con-arroba"><span>@</span><input id="c-usuario" autocomplete="username" autocapitalize="none" maxlength="20" value="${esc(v.usuario ?? '')}" placeholder="marcos.fit"></div></label>
    <label class="campo">Correo electrónico<input id="c-correo" type="email" inputmode="email" autocomplete="email" autocapitalize="none" maxlength="80" value="${esc(v.correo ?? '')}" placeholder="tu@correo.com"></label>`;
}
function leerCuenta() {
  const nombre = $('#c-nombre').value.trim();
  const usuario = $('#c-usuario').value.trim().replace(/^@/, '').toLowerCase();
  const correo = $('#c-correo').value.trim().toLowerCase();
  if (nombre.length < 2) return { error: 'Escribe tu nombre.' };
  if (!/^[a-z0-9._]{3,20}$/.test(usuario)) return { error: 'El usuario debe tener de 3 a 20 letras, números, puntos o guiones bajos, sin espacios.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) return { error: 'Revisa el correo electrónico.' };
  return { nombre, usuario, correo };
}
function avanzarBienvenida() {
  pasoBienvenida++;
  if (pasoBienvenida > config.preguntasBienvenida.length) {
    estado.perfil = { ...respuestas, creado: hoy() };
    guardar(); cerrarCapa();
  } else abrirCapa(vistaBienvenida());
}

// ---------- Inicio ----------
// Fila de la semana (L-D) con un punto rojo en los días entrenados, y la racha de semanas cumpliendo el objetivo.
// «Hoy toca»: la rutina que hace más que no haces (o una que nunca has hecho), lista para empezar.
function hoyToca() {
  if (entreno) return ''; // ya sale el aviso de «Entreno en curso» arriba
  const rutinas = (estado.rutinasLibres || []).filter((r) => r.ejercicios.length);
  if (!rutinas.length) return '';
  const ultima = (r) => [...estado.historial].reverse().find((h) => h.nombre === r.nombre)?.fecha || '';
  const r = [...rutinas].sort((a, b) => ultima(a).localeCompare(ultima(b)))[0];
  const f = ultima(r), dias = f ? Math.round((Date.parse(hoy()) - Date.parse(f)) / 864e5) : null;
  const hace = dias == null ? 'nunca la has hecho' : dias === 0 ? 'la hiciste hoy' : dias === 1 ? 'última vez ayer' : `última vez hace ${dias} días`;
  return `<div class="tarjeta hoy-toca"><p class="hoy-pre">Hoy toca</p><div class="fila"><div class="crece"><h2>${esc(r.nombre)}</h2>
    <p class="tenue">${plural(r.ejercicios.length, 'ejercicio', 'ejercicios')} · ${hace}</p></div>
    <button class="principal" data-accion="empezar-libre" data-id="${r.id}">Comenzar</button></div></div>`;
}
// Semanas seguidas cumpliendo el objetivo (la actual cuenta si ya está cumplida).
function rachaSemanas() {
  const objetivo = Number(estado.perfil?.diasSemana) || 0;
  if (!objetivo) return 0;
  const porSemana = {};
  for (const h of estado.historial) { const l = lunesDe(h.fecha); (porSemana[l] = porSemana[l] || new Set()).add(h.fecha); }
  const cumple = (l) => (porSemana[l]?.size || 0) >= objetivo;
  const lunes = lunesDe(hoy()), d = new Date(`${lunes}T12:00`);
  if (!cumple(lunes)) d.setDate(d.getDate() - 7); // la semana actual aún no ha terminado
  let racha = 0;
  while (cumple(d.toISOString().slice(0, 10))) { racha++; d.setDate(d.getDate() - 7); }
  return racha;
}
// ---------- Logros ----------
// «1 ejercicio», «3 ejercicios»
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const LOGROS = [
  { id: 'e1', nombre: 'Primer entreno', txt: 'Has empezado. Lo más difícil.', ok: (st) => st.entrenos >= 1 },
  { id: 'e10', nombre: '10 entrenos', txt: 'Ya es un hábito.', ok: (st) => st.entrenos >= 10 },
  { id: 'e25', nombre: '25 entrenos', txt: 'Constancia de verdad.', ok: (st) => st.entrenos >= 25 },
  { id: 'e50', nombre: '50 entrenos', txt: 'Medio centenar.', ok: (st) => st.entrenos >= 50 },
  { id: 'e100', nombre: '100 entrenos', txt: 'Leyenda RIRMix.', ok: (st) => st.entrenos >= 100 },
  { id: 'fallo', nombre: 'Al fallo', txt: 'Tu primera serie con RIR 0.', ok: (st) => st.alFallo },
  { id: 'record', nombre: 'Primer récord', txt: 'Has superado tu mejor marca.', ok: (st) => st.records },
  { id: 'r2', nombre: 'Racha de 2 semanas', txt: 'Dos semanas cumpliendo tu objetivo.', ok: (st) => st.racha >= 2 },
  { id: 'r4', nombre: 'Racha de 4 semanas', txt: 'Un mes sin fallar.', ok: (st) => st.racha >= 4 },
  { id: 'r8', nombre: 'Racha de 8 semanas', txt: 'Dos meses imparable.', ok: (st) => st.racha >= 8 },
  { id: 'ef100', nombre: '100 series efectivas', txt: '100 series cerca del fallo.', ok: (st) => st.efectivas >= 100 },
  { id: 'ef500', nombre: '500 series efectivas', txt: 'Trabajo que se nota.', ok: (st) => st.efectivas >= 500 },
];
function estadoLogros() {
  const todas = estado.historial.flatMap((h) => h.ejercicios.flatMap((e) => e.series));
  return { entrenos: estado.historial.length, alFallo: todas.some((x) => !vacio(x.rir) && num(x.rir) === 0),
    records: !!estado.huboRecord, racha: rachaSemanas(), efectivas: nEfectivas(todas) };
}
// Marca los logros nuevos y los devuelve.
function logrosNuevos() {
  const st = estadoLogros(), hechos = estado.logros || {};
  const nuevos = LOGROS.filter((l) => !hechos[l.id] && l.ok(st));
  if (nuevos.length) { estado.logros = { ...hechos, ...Object.fromEntries(nuevos.map((l) => [l.id, hoy()])) }; guardar(); }
  return nuevos;
}
function semanaInicio() {
  const lunes = lunesDe(hoy()), dias = new Set(estado.historial.map((h) => h.fecha));
  const fila = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((letra, k) => {
    const d = new Date(`${lunes}T12:00`); d.setDate(d.getDate() + k);
    const f = d.toISOString().slice(0, 10);
    return `<div class="dia${dias.has(f) ? ' hecho' : ''}${f === hoy() ? ' hoy' : ''}"><span>${letra}</span><b>${d.getDate()}</b><i></i></div>`;
  }).join('');
  const objetivo = Number(estado.perfil?.diasSemana) || 0;
  const racha = rachaSemanas();
  const hechos = [...dias].filter((f) => f >= lunes).length;
  return `<div class="tarjeta semana-inicio">
    <div class="fila"><h3 class="crece">Esta semana</h3>${objetivo ? `<span class="tenue">${hechos} de ${objetivo}</span>` : ''}</div>
    <div class="semana-dias">${fila}</div>
    ${racha ? `<p class="racha">${ico('fuego')} ${racha === 1 ? '1 semana' : `${racha} semanas`} cumpliendo tu objetivo</p>` : ''}
  </div>`;
}
function vistaInicio() {
  const ultimos = [...estado.historial].reverse().slice(0, 5);
  const ejerciciosHechos = [...new Set(estado.historial.flatMap((h) => h.ejercicios.map((e) => e.id)))];
  return `<h1>Hola${estado.perfil?.nombre ? `, ${esc(estado.perfil.nombre.split(' ')[0])}` : ''}</h1>
    ${hoyToca()}
    ${semanaInicio()}
    <div class="tarjeta"><h3>Tu plan: ${estado.pro ? 'REMIX' : 'Gratis'}</h3>
      <p class="tenue">${plural(estado.historial.length, 'entreno registrado', 'entrenos registrados')}.</p>
      <div class="fila"><button class="principal crece" data-accion="ir" data-tab="guiada">RIRMix</button>
      <button class="crece" data-accion="ir" data-tab="libre">Rutinas</button></div></div>
    <h2>Últimos entrenos</h2>
    ${ultimos.length ? ultimos.map((h) => `<div class="tarjeta entreno-inicio"><h3>${esc(h.nombre)}</h3>
      <p class="tenue">${fechaCorta(h.fecha)} · ${plural(h.ejercicios.length, 'ejercicio', 'ejercicios')}${h.duracionMin ? ` · ${h.duracionMin} min` : ''} · ${plural(nEfectivas(h.ejercicios.flatMap((e) => e.series)), 'serie efectiva', 'series efectivas')}</p>
      ${huellaRIR(h.ejercicios.flatMap((e) => e.series))}</div>`).join('')
      : `<div class="vacio">${esc(textos.inicioSinEntrenos)}</div>`}
    ${ejerciciosHechos.length ? `<h2>Tu progresión</h2>${ejerciciosHechos.map((id) => {
      const e = ejercicio(id); return e ? `<div class="tarjeta fila" data-accion="progresion" data-id="${id}" style="cursor:pointer">${anim(id)}<div class="crece"><h3>${esc(e.nombre)}</h3><p class="tenue">Récords, gráfica e historial</p></div><span>›</span></div>` : '';
    }).join('')}` : ''}`;
}

// ---------- Tarjetas verticales de rutina ----------
// Nombre arriba, el cuerpo con los músculos que trabaja en rojo y el botón abajo.
// Los músculos los calcula la app sola a partir de los ejercicios.
// «Hace 2 días · 50 min · 6 series efectivas», de la última vez que hiciste esa rutina.
function lineaUltimaRutina(nombre) {
  const h = [...estado.historial].reverse().find((x) => x.nombre === nombre);
  if (!h) return '';
  const dias = Math.round((new Date(`${hoy()}T12:00`) - new Date(`${h.fecha}T12:00`)) / 864e5);
  const cuando = dias === 0 ? 'Hoy' : dias === 1 ? 'Ayer' : `Hace ${dias} días`;
  return [cuando, h.duracionMin ? `${h.duracionMin} min` : '', plural(nEfectivas(h.ejercicios.flatMap((e) => e.series)), 'serie efectiva', 'series efectivas')].filter(Boolean).join(' · ');
}
function tarjetaRutina({ nombre, ids, sub, boton, tocar = '' }) {
  const ejercicios = ids.map(ejercicio).filter(Boolean);
  const grupos = gruposRutina(ejercicios);
  const ultima = lineaUltimaRutina(nombre);
  return `<div class="rutina-card${tocar ? ' tocable' : ''}" ${tocar}>
    <div class="rc-cabeza"><h3 class="titulo-aura">${esc(nombre)}</h3><p class="tenue">${esc(sub)}</p>${ultima ? `<p class="rc-ultima">${esc(ultima)}</p>` : ''}</div>
    <div class="rc-cuerpo">${svgCuerpo(zonasRutina(ejercicios), grupos.join(', '))}</div>
    <p class="rc-grupos">${grupos.length ? grupos.map(esc).join(' · ') : 'Sin ejercicios todavía'}</p>
    ${boton}</div>`;
}
const tarjetaPremium = (texto) => `<div class="rutina-card premium">
    <div class="candado-grande" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></div>
    <h3>Plan REMIX</h3><p class="tenue">${esc(texto)}</p>
    <button class="rc-boton" data-accion="ver-planes">Cámbiate al plan REMIX</button></div>`;
const carrusel = (tarjetas) => `<div class="carrusel">${tarjetas.join('')}</div>`;

// ---------- Rutinas (las que crea el usuario) ----------
let editandoRutinas = false;
function vistaLibre() {
  const max = plan().rutinasLibresMax;
  const n = estado.rutinasLibres.length;
  const tarjetas = estado.rutinasLibres.map((r) => tarjetaRutina({
    nombre: r.nombre, ids: r.ejercicios,
    // Tocar la tarjeta (fuera de «Comenzar») abre la rutina para editarla.
    tocar: `data-accion="editar-libre" data-id="${r.id}" role="button" aria-label="Editar ${esc(r.nombre)}"`,
    sub: `${r.ejercicios.length} ${r.ejercicios.length === 1 ? 'ejercicio' : 'ejercicios'}`,
    boton: editandoRutinas || !r.ejercicios.length
      ? `<button class="rc-boton" data-accion="editar-libre" data-id="${r.id}">${r.ejercicios.length ? 'Editar' : 'Añadir ejercicios'}</button>`
      : `<button class="rc-boton principal" data-accion="empezar-libre" data-id="${r.id}">Comenzar</button>`,
  }));
  if (!n) tarjetas.push(`<button class="rutina-card nueva" data-accion="nueva-libre"><span class="mas">＋</span><h3>Crea tu primera rutina</h3><p class="tenue">Elige ejercicios del catálogo y la app te marca los músculos que trabajas.</p></button>`);
  if (!puedeCrearRutinaLibre()) tarjetas.push(tarjetaPremium(textos.proDescripcion));
  return `<div class="cabeza-pestana"><h1>Rutinas</h1>
      ${max != null ? `<span class="contador">${limitesActivos() && !estado.pro ? ico('candado') + ' ' : ''}${n}/${max} rutinas</span>` : ''}
      ${estado.pro ? '' : '<button class="mini boton-plan" data-accion="ver-planes">Cámbiate al plan REMIX</button>'}</div>
    ${carrusel(tarjetas)}
    <div class="fila botones-rutina">
      <button class="crece${puedeCrearRutinaLibre() ? ' principal' : ' candado'}" data-accion="nueva-libre">＋ Rutina</button>
      ${n ? `<button class="crece" data-accion="modo-editar">${editandoRutinas ? 'Listo' : 'Editar'}</button>` : ''}</div>
    ${editandoRutinas ? '<p class="tenue" style="text-align:center">Toca «Editar» en la rutina que quieras cambiar.</p>' : ''}`;
}

let menuAbierto = null;
function vistaEditorLibre(r) {
  return `${cabecera('Editar rutina', 'cerrar-editor')}
    <input id="nombre-rutina" value="${esc(r.nombre)}" aria-label="Nombre de la rutina" style="margin-bottom:12px">
    <div id="lista-ejercicios">
    ${r.ejercicios.map((id, i) => {
      const e = ejercicio(id);
      return `<div class="tarjeta" data-indice="${i}"><div class="fila">
        <span class="asa" data-asa="${i}" aria-label="Arrastrar">≡</span>${anim(id)}
        <div class="crece"><h3>${esc(e?.nombre || id)}</h3><p class="tenue">${esc(e?.principal || '')}</p></div>
        <button class="icono-btn" data-accion="menu-ej" data-i="${i}" aria-label="Opciones">⋮</button></div>
        ${menuAbierto === i ? `<div class="menu">
          <button data-accion="mover" data-i="${i}" data-d="-1">↑ Subir</button>
          <button data-accion="mover" data-i="${i}" data-d="1">↓ Bajar</button>
          <button data-accion="reemplazar" data-i="${i}">${ico('cambiar')} Reemplazar</button>
          <button data-accion="quitar" data-i="${i}" style="color:var(--ambar)">✕ Eliminar</button></div>` : ''}
      </div>`;
    }).join('') || '<div class="vacio">Añade tu primer ejercicio.</div>'}
    </div>
    <button class="ancho" data-accion="anadir-ej">＋ Añadir ejercicio</button>
    <button class="ancho" style="margin-top:20px;color:var(--ambar);background:transparent" data-accion="borrar-libre">Borrar rutina</button>`;
}
let rutinaEditando = null;
function abrirEditor(r) { rutinaEditando = r; abrirCapa(vistaEditorLibre(r)); activarArrastre(); }
function refrescarEditor() { abrirEditor(rutinaEditando); }

// Reordenar arrastrando el asa (≡), como una cola de reproducción: la tarjeta se mueve mientras arrastras.
// lista: el array que se reordena; alSoltar: qué hacer después (guardar y repintar).
function activarArrastre(lista = rutinaEditando?.ejercicios, alSoltar = () => { guardar(); refrescarEditor(); }) {
  const cont = $('#lista-ejercicios');
  if (!cont || !lista) return;
  cont.querySelectorAll('[data-asa]').forEach((asa) => {
    asa.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      const tarjeta = asa.closest('[data-indice]');
      tarjeta.classList.add('arrastrando');
      navigator.vibrate?.(15);
      const mover = (m) => {
        const otras = [...cont.querySelectorAll('[data-indice]')].filter((t) => t !== tarjeta);
        const antes = otras.find((t) => { const r = t.getBoundingClientRect(); return m.clientY < r.top + r.height / 2; });
        if (antes) { if (tarjeta.nextElementSibling !== antes) cont.insertBefore(tarjeta, antes); }
        else if (cont.lastElementChild !== tarjeta) cont.appendChild(tarjeta);
      };
      const soltar = () => {
        document.removeEventListener('pointermove', mover);
        document.removeEventListener('pointerup', soltar);
        document.removeEventListener('pointercancel', soltar);
        const orden = [...cont.querySelectorAll('[data-indice]')].map((t) => Number(t.dataset.indice));
        const copia = orden.map((k) => lista[k]);
        lista.splice(0, lista.length, ...copia);
        alSoltar();
      };
      document.addEventListener('pointermove', mover);
      document.addEventListener('pointerup', soltar);
      document.addEventListener('pointercancel', soltar);
    });
  });
}

// Reordenar los ejercicios del entreno en curso, en pantalla completa.
function vistaReordenarEntreno() {
  return `${cabecera('Reordenar ejercicios', 'fin-reordenar', '‹')}
    <p class="tenue">Mantén pulsadas las tres rayas (≡) y arrastra para cambiar el orden.</p>
    <div id="lista-ejercicios">
    ${entreno.ejercicios.map((e, i) => {
      const ej = ejercicio(e.id), hechas = e.series.filter((x) => x.hecha).length;
      return `<div class="tarjeta fila reordenar" data-indice="${i}">${anim(e.id)}
        <div class="crece"><h3>${esc(ej?.nombre || e.id)}</h3><p class="tenue">${hechas}/${e.series.length} series hechas</p></div>
        <span class="asa" data-asa="${i}" aria-label="Arrastrar">≡</span></div>`;
    }).join('')}
    </div>
    <button class="principal ancho" data-accion="fin-reordenar">Listo</button>`;
}
function abrirReordenarEntreno() {
  abrirCapa(vistaReordenarEntreno());
  activarArrastre(entreno.ejercicios, () => { guardarEntreno(); abrirReordenarEntreno(); });
}

// ---------- Catálogo (selector) ----------
let alElegir = null;
let filtro = { texto: '', musculo: '', material: '' };
let catalogoActual = null; // { titulo, ids, paso }
// directo: tocar un ejercicio lo elige sin pasar por su ficha (por ejemplo, en Estadísticas).
function abrirCatalogo(titulo, ids, callback, paso = null, directo = false) {
  alElegir = callback;
  filtro = { texto: '', musculo: '', material: '' };
  catalogoActual = { titulo, ids, paso, directo };
  abrirCapa(vistaCatalogo(titulo, ids));
}
const musculos = (e) => `<span class="chip coral">${esc(e.principal)}</span>${(e.secundarios || []).map((s) => `<span class="chip linea">${esc(s)}</span>`).join('')}`;

// Búsqueda sin importar tildes ni mayúsculas («biceps» encuentra «Bíceps»).
const normal = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const tarjetaEjercicio = (e) => `<div class="tarjeta ejercicio" data-accion="${catalogoActual?.directo ? 'elegir' : 'ficha'}" data-id="${e.id}"><div class="fila">${anim(e.id)}
  <div class="crece"><h3>${esc(e.nombre)}</h3><p class="tenue" style="margin:0 0 4px">${esc(e.material)}</p>${musculos(e)}</div><span class="flecha">›</span></div></div>`;
function vistaCatalogo(titulo, ids) {
  const genero = estado.perfil?.genero === 'Mujer' ? 'mujer' : 'hombre';
  let lista = catalogo.ejercicios.filter((e) => (ids ? ids.includes(e.id) : e.genero.includes(genero)));
  const grupos = catalogo.grupos || [...new Set(lista.map((e) => e.musculo))];
  const materiales = [...new Set(lista.map((e) => e.material))].sort((a, b) => a.localeCompare(b, 'es'));
  const t = normal(filtro.texto);
  lista = lista.filter((e) => (!t || normal(`${e.nombre} ${e.musculo} ${e.principal} ${e.material}`).includes(t))
    && (!filtro.musculo || e.musculo === filtro.musculo) && (!filtro.material || e.material === filtro.material));
  // Agrupados por músculo, en el orden del catálogo.
  const porGrupo = grupos.map((g) => [g, lista.filter((e) => e.musculo === g)]).filter(([, l]) => l.length);
  const resultados = ids ? lista.map(tarjetaEjercicio).join('')
    : porGrupo.map(([g, l]) => `<h2 class="grupo">${esc(g)} <span class="tenue">${l.length}</span></h2>${l.map(tarjetaEjercicio).join('')}`).join('');
  return `${cabecera(titulo, 'volver-catalogo')}
    ${ids ? '' : `<input id="buscar" type="search" placeholder="Buscar entre ${catalogo.ejercicios.length} ejercicios" value="${esc(filtro.texto)}" style="margin-bottom:8px">
    <div class="fila" style="margin-bottom:4px">
      <select id="f-musculo" aria-label="Músculo"><option value="">Músculo: todos</option>${grupos.map((m) => `<option ${m === filtro.musculo ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
      <select id="f-material" aria-label="Material"><option value="">Material: todo</option>${materiales.map((m) => `<option ${m === filtro.material ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div>
    <p class="tenue">${lista.length} ejercicios</p>`}
    <div id="resultados">${catalogoActual?.paso ? `<div class="tarjeta"><h3>${esc(catalogoActual.paso.enfoque)}</h3>${catalogoActual.paso.porque ? `<p class="tenue"><b>${esc(textos.porqueTitulo)}:</b> ${esc(catalogoActual.paso.porque)}</p>` : ''}<p class="tenue">Puedes elegir entre estos ejercicios, que trabajan lo mismo.</p></div>` : ''}
    ${resultados || '<div class="vacio">No hay ejercicios con esos filtros.</div>'}</div>`;
}
let volverDelCatalogo = null;

// ---------- RIRMix: mi plan (rutinas guiadas) ----------
let generoGuiada = null;
let diasGuiada = 3;
let planAbierto = false;
function vistaGuiada() {
  const g = generoGuiada || (estado.perfil?.genero === 'Mujer' && config.rutinaGuiada.mostrarPestanaMujer ? 'mujer' : 'hombre');
  const r = rutinas.guiadas.find((x) => x.genero === 'hombre' && x.dias === diasGuiada);
  const selector = planAbierto ? `<div class="tarjeta panel-plan">
      ${config.rutinaGuiada.mostrarPestanaMujer ? `<div class="segmentos"><button class="${g === 'hombre' ? 'activo' : ''}" data-accion="genero-guiada" data-g="hombre">Hombre</button>
        <button class="${g === 'mujer' ? 'activo' : ''}" data-accion="genero-guiada" data-g="mujer">Mujer</button></div>` : ''}
      <p class="tenue">¿Cuántos días por semana vas a entrenar?</p>
      <div class="segmentos">${config.rutinaGuiada.diasDisponibles.map((d) => `<button class="${d === diasGuiada ? 'activo' : ''} ${diaGuiadaPermitido(d) ? '' : 'candado'}" data-accion="dias-guiada" data-d="${d}">${diaGuiadaPermitido(d) ? '' : ico('candado') + ' '}${d} días</button>`).join('')}</div></div>` : '';
  const cabeza = `<div class="cabeza-pestana"><div class="crece"><h1>Mi plan</h1>
      <p class="tenue">${diasGuiada} días por semana${r?.nombre && g === 'hombre' ? ` · ${esc(r.nombre)}` : ''}</p></div>
      <button class="mini" data-accion="cambiar-plan-guiado">${planAbierto ? 'Listo' : 'Cambiar plan'}</button></div>${selector}`;
  let cuerpo;
  if (g === 'mujer') {
    cuerpo = `<div class="vacio">🚧 ${esc(config.rutinaGuiada.textoMujer)}</div>`;
  } else if (!diaGuiadaPermitido(diasGuiada)) {
    cuerpo = carrusel([tarjetaPremium(`Las rutinas de ${diasGuiada} días son del plan REMIX.`)]);
  } else if (!r || !r.sesiones.length) {
    cuerpo = '<div class="vacio">Esta rutina está pendiente de escribir.</div>';
  } else {
    cuerpo = (r.descripcion ? `<p class="tenue">${esc(r.descripcion)}</p>` : '') + carrusel(r.sesiones.map((s) => tarjetaRutina({
      nombre: s.nombre, ids: s.pasos.map((p) => p.opciones[0]),
      sub: s.pasos.length ? `${s.pasos.length} ejercicios` : 'Pendiente de escribir',
      boton: s.pasos.length ? `<button class="rc-boton principal" data-accion="empezar-guiada" data-r="${r.id}" data-s="${s.id}">Comenzar</button>` : '',
    })));
  }
  return cabeza + cuerpo;
}

// ---------- Entreno ----------
// Series de la última vez que hiciste este ejercicio, en cualquier rutina (va por ejercicio, no por rutina).
function ultimaSesion(id) {
  for (let i = estado.historial.length - 1; i >= 0; i--) {
    const e = estado.historial[i].ejercicios.find((x) => x.id === id);
    if (e && e.series.length) return { fecha: estado.historial[i].fecha, series: e.series };
  }
  return null;
}
const ultimaVez = (id) => ultimaSesion(id)?.series || [];
// Descanso de cada ejercicio: el que elegiste tú (se recuerda para la próxima vez), o el de la rutina, o el normal.
const descansoDe = (e) => estado.descansos?.[e.id] ?? e.descanso ?? config.descansoPorDefectoSegundos;
const mmss = (seg) => `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`;
const OPCIONES_DESCANSO = [0, 30, 45, 60, 90, 120, 150, 180, 240, 300];
function abrirHoja(html) {
  cerrarHoja();
  const h = document.createElement('div');
  h.id = 'hoja';
  h.innerHTML = `<div class="rueda-hoja">${html}</div>`;
  h.addEventListener('click', (ev) => { if (ev.target === h) cerrarHoja(); });
  document.body.appendChild(h);
}
function pintarConScroll() { const y = window.scrollY; pintar(); window.scrollTo(0, y); }
function cerrarHoja() { $('#hoja')?.remove(); }
const vacio = (v) => v === '' || v == null;
// Lo de la última vez sale en gris en cada serie (serie 1 con la serie 1, etc.). Si escribes, lo sustituyes;
// si marcas ✓ sin escribir nada, se usa lo de la última vez.
function antDeSerie(antes, j) {
  const a = antes[j] || antes[antes.length - 1];
  return a ? { peso: a.peso ?? '', reps: a.reps ?? '', rir: a.rir ?? '' } : null;
}
function nuevoEjercicioEntreno(id, extra = {}) {
  const antes = ultimaVez(id);
  const n = extra.series || antes.length || 3;
  return { ...extra, id, series: Array.from({ length: n }, (_, j) => ({ peso: '', reps: '', rir: '', hecha: false, ant: antDeSerie(antes, j) })) };
}
// Sugerencia de peso para hoy, explicada con el RIR de la última vez.
const redondeo = (kgs) => Math.round(kgs * 4) / 4;
function rangoReps(e) {
  const m = String(e.repeticiones || '').match(/(\d+)\D+(\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : (e.repeticiones ? [num(e.repeticiones), num(e.repeticiones)] : config.sugerencia.rangoReps);
}
function sugerencia(e) {
  const antes = ultimaVez(e.id).filter((x) => num(x.peso) > 0 && num(x.reps) > 0);
  if (!antes.length) return null;
  const cfg = config.sugerencia, [lo, hi] = rangoReps(e);
  const objetivo = !vacio(e.rir) ? num(e.rir) : cfg.rirObjetivo;
  const top = antes.reduce((m, x) => (num(x.peso) > num(m.peso) ? x : m), antes[0]);
  const peso = num(top.peso), reps = num(top.reps);
  const conRIR = antes.filter((x) => !vacio(x.rir));
  const rirMedio = conRIR.length ? conRIR.reduce((n, x) => n + num(x.rir), 0) / conRIR.length : null;
  const salto = peso <= cfg.pesoLigeroHasta ? cfg.subirKgLigero : cfg.subirKg;
  const antesTxt = `La última vez: ${kg(peso)} × ${reps}${rirMedio != null ? ` con RIR ${kg(rirMedio)}` : ''}.`;
  const rango = lo === hi ? `${lo}` : `${lo}-${hi}`;
  let nuevo = peso, porque;
  if (reps >= hi && (rirMedio == null || rirMedio >= objetivo - 1)) { nuevo = peso + salto; porque = 'Llegaste arriba del rango: toca subir.'; }
  else if (rirMedio != null && rirMedio >= objetivo + 1 && reps >= lo) { nuevo = peso + salto; porque = 'Te sobraban repeticiones.'; }
  else if (rirMedio != null && rirMedio < objetivo - 1) porque = 'Fuiste muy al límite: repite el peso.';
  else if (reps < lo) porque = 'Te quedaste corto de reps: repite el peso.';
  else porque = 'Mismo peso: busca una rep más.';
  return { peso: redondeo(nuevo), texto: `Hoy: ${kg(redondeo(nuevo))} kg × ${rango} · RIR ${objetivo}`, porque: `${antesTxt} ${porque}` };
}

// Si en una serie hecha llegas a las repeticiones del aviso, propone subir peso el próximo día.
function avisoSubirPeso(e) {
  const regla = config.avisoSubirPeso;
  if (!regla) return '';
  const s = e.series.filter((x) => x.hecha && num(x.reps) >= regla.repsDesde && num(x.peso) > 0)
    .sort((a, b) => num(b.peso) - num(a.peso))[0];
  if (!s) return '';
  const kg = String(regla.subirKg).replace('.', ',');
  const texto = textos.avisoSubirPeso.replace('{reps}', s.reps).replace('{peso}', String(s.peso).replace('.', ',')).replace('{kg}', kg);
  return `<div class="aviso-peso">💪 ${esc(texto)}</div>`;
}
function empezarEntreno(nombre, ejercicios) {
  if (entreno && !confirm(`Tienes «${entreno.nombre}» sin terminar. ¿Descartarlo y empezar otro?`)) { abrirEntreno(); return; }
  entreno = { nombre, inicio: Date.now(), ejercicios };
  guardarEntreno();
  abrirEntreno();
}
function abrirEntreno() { abrirCapa(vistaEntreno()); ajustarNotas(); pintarDescanso(); }
function vistaEntreno() {
  return `${cabecera(entreno.nombre, 'minimizar-entreno', '⌄')}
    <div class="resumen-entreno">${resumenEntreno()}</div>
    <p class="tenue guardado">✓ Se guarda solo. ${esc(textos.rirPregunta)}</p>
    ${entreno.ejercicios.map((e, i) => {
      const ej = ejercicio(e.id), sug = sugerencia(e);
      return `<div class="tarjeta tarjeta-ej-entreno">
        <button class="icono-btn menu-entreno" data-accion="menu-entreno" data-i="${i}" aria-label="Opciones del ejercicio">⋮</button>
        ${e.enfoque ? `<span class="chip coral">${esc(e.enfoque)}</span>` : ''}
        <div class="fila" style="margin-top:6px">
          <div class="anim-toque">${anim(e.id)}</div>
          <div class="crece"><h3 class="ej-rojo" data-accion="abrir-ej-entreno" data-id="${e.id}" role="button">${esc(ej?.nombre || e.id)}</h3>
          ${e.repeticiones && !sug ? `<p class="tenue objetivo-ej">Objetivo: ${esc(e.repeticiones)} reps · RIR ${esc(e.rir)}</p>` : ''}
          </div></div>
        ${sug ? `<div class="sug"><div class="crece"><b>${esc(sug.texto)}</b><small>${esc(sug.porque)}</small></div>
          <button data-accion="aplicar-sug" data-i="${i}" data-peso="${sug.peso}">Aplicar</button></div>` : ''}
        <div class="fila ej-extras">
          <button class="chip-descanso" data-accion="descanso-ej" data-i="${i}">${ico('reloj')} Descanso ${mmss(descansoDe(e))}</button>
        </div>
        <label class="nota-caja">${ico('nota')}<textarea class="nota-ej" data-nota="${e.id}" rows="1" maxlength="200" placeholder="Añade una nota (sale siempre en este ejercicio)">${esc(estado.notasEj?.[e.id] || '')}</textarea></label>
        ${e.explicacion ? `<p style="margin-top:8px">${esc(e.explicacion)}</p>` : ''}
        ${e.porque ? `<p class="tenue"><b>${esc(textos.porqueTitulo)}:</b> ${esc(e.porque)}</p>` : ''}
        ${e.opciones && e.opciones.length > 1 ? `<button class="mini" data-accion="cambiar-guiado" data-i="${i}">${ico('cambiar')} Cambiar ejercicio</button>` : ''}
        <table class="series"><tr><th>Serie</th><th>Kg</th><th>Reps</th><th>RIR</th><th></th></tr>
        ${e.series.map((s, j) => `<tr class="${s.hecha ? 'hecha' : ''}${s.calentamiento ? ' calentamiento' : ''}${zonaRIR(s.rir) ? ` rir-${zonaRIR(s.rir).clase}` : ''}"><td>${s.calentamiento ? 'C' : j + 1 - e.series.slice(0, j).filter((x) => x.calentamiento).length}</td>
          <td><input inputmode="decimal" data-campo="peso" data-i="${i}" data-j="${j}" value="${esc(s.peso)}" placeholder="${vacio(s.ant?.peso) ? '' : esc(kg(num(s.ant.peso)))}" aria-label="Kg"></td>
          <td><input inputmode="numeric" data-campo="reps" data-rueda readonly data-i="${i}" data-j="${j}" value="${esc(s.reps)}" placeholder="${esc(s.ant?.reps ?? '')}" aria-label="Repeticiones"></td>
          <td><input inputmode="numeric" data-campo="rir" data-rueda readonly data-i="${i}" data-j="${j}" value="${esc(s.rir)}" placeholder="${!vacio(s.ant?.rir) ? esc(s.ant.rir) : !vacio(e.rir) ? esc(e.rir) : ''}" aria-label="RIR"></td>
          <td><button class="check${s.hecha && s.record ? ' record' : ''}" data-accion="serie-hecha" data-i="${i}" data-j="${j}" aria-label="${s.record ? `Récord: ${esc(s.record.tipo)}` : 'Serie hecha'}">${s.hecha && s.record ? MEDALLA : '✓'}</button></td></tr>`).join('')}
        </table>
        ${avisoSubirPeso(e)}
        <button class="mini" style="margin-top:6px" data-accion="anadir-serie" data-i="${i}">＋ Serie</button>
      </div>`;
    }).join('')}
    <button class="principal ancho" data-accion="terminar-entreno">Terminar entreno</button>
    <button class="ancho peligro" style="margin-top:10px" data-accion="descartar-entreno">Descartar entreno</button>
    <div id="zona-descanso"></div><div style="height:80px"></div>`;
}
// Arriba del entreno: duración (corre sola), volumen (kg × reps de las series hechas) y series hechas.
function resumenEntreno() {
  const hechas = entreno.ejercicios.flatMap((e) => e.series.filter((x) => x.hecha && !x.calentamiento));
  const volumen = hechas.reduce((n, x) => n + num(x.peso) * num(x.reps), 0);
  const seg = Math.max(0, Math.floor((Date.now() - entreno.inicio) / 1000));
  const h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), ss = String(seg % 60).padStart(2, '0');
  const dur = h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
  return `<div><span>Duración</span><b id="duracion-entreno">${dur}</b></div>
    <div><span>Volumen</span><b>${kg(volumen).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} kg</b></div>
    <div><span>Series</span><b>${hechas.length}</b></div>
    <div class="prog-entreno" aria-label="Ejercicios terminados"><i style="width:${Math.round(100 * entreno.ejercicios.filter((e) => e.series.length && e.series.every((x) => x.hecha)).length / Math.max(1, entreno.ejercicios.length))}%"></i></div>`;
}
setInterval(() => {
  const z = $('.resumen-entreno');
  if (z && entreno && !$('#capa').hidden) z.innerHTML = resumenEntreno();
}, 1000);
function pintarDescanso() {
  const zona = $('#zona-descanso');
  const resto = Math.max(0, Math.round((temporizador.fin - Date.now()) / 1000));
  if (!temporizador.fin || resto <= 0) {
    if (temporizador.fin && !temporizador.saltado && navigator.vibrate) navigator.vibrate([200, 100, 200]);
    temporizador.saltado = false;
    if (temporizador.fin) { temporizador.fin = 0; guardarEntreno(); }
    if (zona) zona.innerHTML = '';
    clearInterval(temporizador.id); return;
  }
  if (!zona) return;
  const mm = String(Math.floor(resto / 60)).padStart(1, '0');
  const ss = String(resto % 60).padStart(2, '0');
  // Anillo rojo que se vacía mientras descansas.
  const total = Math.max(temporizador.total || 0, resto), R = 26, L = 2 * Math.PI * R;
  zona.innerHTML = `<div class="descanso">
    <div class="anillo"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${R}" class="anillo-fondo"/>
      <circle cx="32" cy="32" r="${R}" class="anillo-lleno" stroke-dasharray="${L.toFixed(1)}" stroke-dashoffset="${(L * (1 - resto / total)).toFixed(1)}"/></svg>
      <span class="tiempo">${mm}:${ss}</span></div>
    <span class="crece descanso-txt">Descanso</span>
    <button class="mini" data-accion="descanso-mas">+15 s</button><button class="mini" data-accion="descanso-fin">Saltar</button></div>`;
}
function iniciarDescanso(seg = config.descansoPorDefectoSegundos) {
  clearInterval(temporizador.id);
  temporizador.fin = Date.now() + seg * 1000;
  temporizador.total = seg;
  pintarDescanso();
  temporizador.id = setInterval(pintarDescanso, 1000);
  guardarEntreno();
}
function ajustarNotas() { document.querySelectorAll('.nota-ej').forEach((t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; }); }
function refrescarEntreno() { guardarEntreno(); const y = $('#capa').scrollTop; abrirCapa(vistaEntreno()); ajustarNotas(); $('#capa').scrollTop = y; pintarDescanso(); }

// ---------- Récords ----------
// Mejores marcas de un ejercicio en el historial (sin contar el entreno en curso).
function mejoresMarcas(id, historial = estado.historial) {
  const m = { peso: 0, rm: 0, vol: 0 };
  for (const h of historial) for (const e of h.ejercicios) if (e.id === id) for (const x of e.series) {
    const peso = num(x.peso), reps = num(x.reps);
    if (!(peso > 0 && reps > 0)) continue;
    m.peso = Math.max(m.peso, peso); m.rm = Math.max(m.rm, unoRM(peso, reps, x.rir)); m.vol = Math.max(m.vol, peso * reps);
  }
  return m;
}
// ¿Esta serie supera alguna marca anterior? Solo cuenta si ya habías hecho el ejercicio antes.
function esRecord(id, serie, antes = mejoresMarcas(id)) {
  const peso = num(serie.peso), reps = num(serie.reps);
  if (!(peso > 0 && reps > 0) || !(antes.peso > 0)) return null;
  if (peso > antes.peso) return { tipo: 'Mayor peso', valor: `${kg(peso)} kg` };
  if (unoRM(peso, reps, serie.rir) > antes.rm + 0.05) return { tipo: 'Mejor 1RM estimado', valor: `${kg(unoRM(peso, reps, serie.rir))} kg` };
  if (peso * reps > antes.vol) return { tipo: 'Mejor serie', valor: `${kg(peso)} kg × ${reps}` };
  return null;
}
function recordsDelEntreno(ejercicios) {
  const lista = [];
  for (const e of ejercicios) {
    const antes = mejoresMarcas(e.id);
    let mejor = null;
    for (const x of e.series) { const r = esRecord(e.id, x, antes); if (r && (!mejor || r.tipo === 'Mayor peso')) mejor = r; }
    if (mejor) lista.push({ id: e.id, nombre: ejercicio(e.id)?.nombre || e.id, ...mejor });
  }
  return lista;
}

// ---------- Fin de entreno ----------
let finEntreno = null;
function datosFin(h) {
  const series = h.ejercicios.reduce((n, e) => n + e.series.length, 0);
  const volumen = h.ejercicios.reduce((n, e) => n + e.series.reduce((k, x) => k + num(x.peso) * num(x.reps), 0), 0);
  const seg = h.duracionSeg ?? (h.duracionMin || 0) * 60;
  const dur = seg >= 3600 ? `${Math.floor(seg / 3600)} h ${Math.floor((seg % 3600) / 60)} min` : `${Math.max(1, Math.round(seg / 60))} min`;
  return { series, volumen: `${miles(volumen)} kg`, dur, zonas: zonasRutina(h.ejercicios.map((e) => ejercicio(e.id)).filter(Boolean)) };
}
const miles = (v) => kg(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
function vistaFinEntreno() {
  const { h, records } = finEntreno, d = datosFin(h);
  return `<div class="fin-entreno">
    <p class="fin-pre">Entreno completado</p>
    <h1 class="titulo-aura fin-titulo">${esc(h.nombre)}</h1>
    <p class="tenue">${fechaCorta(h.fecha)} · ${plural(h.ejercicios.length, 'ejercicio', 'ejercicios')}</p>
    <div class="fin-cifras">
      <div><b>${d.dur}</b><span>Duración</span></div>
      <div><b>${d.volumen}</b><span>Volumen</span></div>
      <div><b>${d.series}</b><span>Series</span></div>
    </div>
    ${tarjetaHuellaFin()}
    <div class="fin-cuerpo">${svgCuerpo(d.zonas, 'Músculos trabajados')}</div>
    ${finEntreno.logros?.length ? `<h3 class="titulo-rojo">Logro desbloqueado</h3>${finEntreno.logros.map((l) => `<div class="fila logro nuevo">${ico('estrella')}<div class="crece"><b>${esc(l.nombre)}</b><p class="tenue">${esc(l.txt)}</p></div></div>`).join('')}` : ''}
    ${records.length ? `<h3 class="titulo-rojo">Récords de hoy</h3>
      ${records.map((r) => `<div class="fila fin-record">${MEDALLA}<div class="crece"><b>${esc(r.nombre)}</b><p class="tenue">${esc(r.tipo)}: ${esc(r.valor)}</p></div></div>`).join('')}` : ''}
    <button class="principal ancho" data-accion="compartir-entreno">${ico('compartir')} Compartir en Instagram</button>
    <button class="ancho" style="margin-top:10px" data-accion="cerrar-fin">Volver al inicio</button>
  </div>`;
}

const volumenDe = (h) => h.ejercicios.reduce((n, e) => n + e.series.reduce((k, x) => k + num(x.peso) * num(x.reps), 0), 0);
function tarjetaHuellaFin() {
  const { h, anterior } = finEntreno;
  const series = h.ejercicios.flatMap((e) => e.series), conRIR = series.filter((x) => !vacio(x.rir));
  const rirMedio = conRIR.length ? conRIR.reduce((n, x) => n + num(x.rir), 0) / conRIR.length : null;
  const va = anterior ? volumenDe(anterior) : 0, vh = volumenDe(h);
  const cambio = va ? Math.round(((vh - va) / va) * 100) : null;
  const val = h.valoracion;
  return `<div class="tarjeta huella-fin">
    <div class="fila"><b class="crece">Huella del entreno</b>${cambio != null ? `<span class="${cambio >= 0 ? 'sube' : 'baja'}">${cambio >= 0 ? '+' : ''}${cambio} % volumen</span>` : ''}</div>
    ${huellaRIR(series, true)}
    <p class="tenue">${nEfectivas(series)} de ${series.length} series efectivas${rirMedio != null ? ` · RIR medio ${kg(rirMedio)}` : ''}${anterior ? ` · frente al ${fechaCorta(anterior.fecha)}` : ''}</p>
    <p class="valorar-txt">¿Qué tal la sesión?</p>
    <div class="fila valorar">${['Fácil', 'Bien', 'Dura'].map((v) => `<button class="crece${val === v ? ' principal' : ''}" data-accion="valorar" data-v="${v}">${v}</button>`).join('')}</div>
  </div>`;
}

// Imagen de historia (1080×1920) para compartir.
async function imagenEntreno() {
  const { h, records } = finEntreno, d = datosFin(h);
  await document.fonts.load('100px "Bebas Neue"').catch(() => {});
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const g = c.getContext('2d');
  const fondo = g.createLinearGradient(0, 0, 0, 1920);
  fondo.addColorStop(0, '#1a0b0b'); fondo.addColorStop(.45, '#121212'); fondo.addColorStop(1, '#121212');
  g.fillStyle = fondo; g.fillRect(0, 0, 1080, 1920);
  const img = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const logo = await img('iconos/logo.svg');
  if (logo) g.drawImage(logo, 80, 90, 120, 120);
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#F1EFE8'; g.font = '64px "Bebas Neue", Impact, sans-serif'; g.fillText('RIRMIX', 220, 172);
  g.fillStyle = '#D62828'; g.font = '600 40px system-ui, sans-serif'; g.fillText('ENTRENO COMPLETADO', 80, 330);
  g.fillStyle = '#FFFFFF'; g.font = '150px "Bebas Neue", Impact, sans-serif';
  g.shadowColor = 'rgba(214,40,40,.45)'; g.shadowBlur = 30;
  let titulo = h.nombre.toUpperCase();
  while (g.measureText(titulo).width > 920 && titulo.length > 4) titulo = titulo.slice(0, -2) + '…';
  g.fillText(titulo, 80, 480); g.shadowBlur = 0;
  g.fillStyle = '#B4B2A9'; g.font = '40px system-ui, sans-serif'; g.fillText(`${fechaCorta(h.fecha)} · ${plural(h.ejercicios.length, 'ejercicio', 'ejercicios')}`, 80, 550);
  [[d.dur, 'DURACIÓN'], [d.volumen, 'VOLUMEN'], [String(d.series), 'SERIES']].forEach(([v, t], k) => {
    const x = 80 + k * 320;
    g.fillStyle = '#FFFFFF'; g.font = '84px "Bebas Neue", Impact, sans-serif'; g.fillText(v, x, 700);
    g.fillStyle = '#D62828'; g.font = '600 30px system-ui, sans-serif'; g.fillText(t, x, 750);
  });
  const svg = svgCuerpo(d.zonas).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="940" height="1000" ')
    .replace('>', `><style>.z-silueta{fill:#2A2A2A}.z-base{fill:#383836;stroke:#121212;stroke-width:1}.z-principal{fill:#D62828;stroke:#121212;stroke-width:1}.z-secundaria{fill:#7E2A2A;stroke:#121212;stroke-width:1}</style>`);
  const cuerpo = await img(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  const altoCuerpo = records.length ? 720 : 900;
  if (cuerpo) g.drawImage(cuerpo, 80 + (940 - altoCuerpo * 0.94) / 2, 820, altoCuerpo * 0.94, altoCuerpo);
  let y = 820 + altoCuerpo + 70;
  for (const r of records.slice(0, 3)) {
    g.fillStyle = '#E8C46A'; g.beginPath(); g.arc(110, y - 14, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#F1EFE8'; g.font = '600 38px system-ui, sans-serif'; g.fillText(r.nombre, 150, y);
    g.fillStyle = '#B4B2A9'; g.font = '32px system-ui, sans-serif'; g.fillText(`Récord · ${r.tipo}: ${r.valor}`, 150, y + 44);
    y += 110;
  }
  g.fillStyle = '#D62828'; g.fillRect(80, 1830, 920, 4);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
const compartirEntreno = async () => compartirImagen(await imagenEntreno(), 'rirmix-entreno.png', 'Mi entreno en RIRMix');
async function compartirImagen(blob, nombre, titulo) {
  const archivo = new File([blob], nombre, { type: 'image/png' });
  if (navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo], title: titulo }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  // Si el móvil no deja compartir directamente, se descarga la imagen para subirla a la historia.
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = archivo.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------- Pantalla de un ejercicio (3 pestañas) ----------
// Ejercicio: animación, gráfica de peso por fecha y récords.
// Instrucciones y anatomía: animación, músculos, cómo se hace y qué trabaja.
// Historial: cada vez que lo has hecho, con sus series.
// Se abre desde el catálogo (con botón «Elegir»), desde el entreno y desde Inicio.
let pantallaEj = null; // { id, pestana, volver, elegir, paso }
const PESTANAS_EJ = [['ejercicio', 'Ejercicio'], ['instrucciones', 'Instrucciones'], ['historial', 'Historial']];
const kg = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
const fechaCorta = (f) => new Date(`${f}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '');
const fechaLarga = (f) => new Date(`${f}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
// 1RM estimado con Epley usando el RIR: las reps hasta el fallo son las hechas + las que te quedaban.
// peso × (1 + (reps + RIR) ÷ 30). Con 1 repetición al fallo es el propio peso.
const unoRM = (peso, reps, rir) => { const r = num(reps) + (vacio(rir) ? 0 : num(rir)); return r <= 1 ? peso : peso * (1 + r / 30); };
// Serie efectiva: acaba cerca del fallo (RIR 3 o menos). Sin RIR apuntado, cuenta como efectiva.
const efectiva = (s) => !s.calentamiento && (vacio(s.rir) || num(s.rir) <= config.seriesEfectivasRIRMax);
const nEfectivas = (series) => series.filter(efectiva).length;
// Huella de RIR: una barrita por serie, con la altura y el color de su zona.
function huellaRIR(series, grande = false) {
  if (!series.length) return '';
  const alto = { z0: 100, z12: 82, z3: 58, z4: 34 };
  return `<div class="huella${grande ? ' grande' : ''}" aria-label="Huella de RIR">${series.map((x) => {
    const z = zonaRIR(x.rir)?.clase || 'sin';
    return `<i class="h-${z}" style="height:${alto[z] || 70}%"></i>`;
  }).join('')}</div>`;
}

// Todas las veces que se ha hecho el ejercicio, de la más antigua a la más reciente.
function vecesEjercicio(id) {
  return estado.historial.flatMap((h) => h.ejercicios.filter((x) => x.id === id && x.series.length)
    .map((x) => ({ fecha: h.fecha, rutina: h.nombre, series: x.series.map((s) => ({ peso: num(s.peso), reps: num(s.reps), rir: s.rir })) })));
}
// Lo que el plan deja ver (gratis: últimos N días). Se guarda todo igualmente.
function filtrarPorPlan(veces) {
  const limite = plan().diasProgresion;
  const desde = limite ? new Date(Date.now() - limite * 864e5).toISOString().slice(0, 10) : '0000';
  const visibles = veces.filter((v) => v.fecha >= desde);
  return { visibles, ocultas: veces.length - visibles.length, limite };
}
function avisoPlan(ocultas, limite, que) {
  return (ocultas ? `<p class="tenue">${ico('candado')} Tienes ${ocultas === 1 ? '1 entreno más antiguo guardado' : `${ocultas} ${que} más antiguos guardados`}. Con el plan REMIX lo ves todo.</p>` : '')
    + (limite ? `<p class="tenue">Plan gratis: últimos ${limite} días.</p>` : '');
}

const COLOR_ZONA = { z0: '#FF3B3B', z12: '#D62828', z3: '#7E2A2A', z4: '#6B6B6B' };
// Escalera: el mejor peso que has movido para cada número de repeticiones (de 1 a 15).
function escaleraReps(veces) {
  const mejor = {};
  for (const v of veces) for (const s of v.series) if (s.peso > 0 && s.reps >= 1 && s.reps <= 15 && !(mejor[s.reps]?.peso >= s.peso)) mejor[s.reps] = { peso: s.peso, fecha: v.fecha };
  const reps = Object.keys(mejor).map(Number).sort((a, b) => a - b);
  if (!reps.length) return '';
  // Si moviste 60 kg × 10, también puedes con 60 kg × 9: cada peldaño vale al menos lo del de arriba.
  for (let k = reps.length - 2; k >= 0; k--) if (mejor[reps[k + 1]].peso > mejor[reps[k]].peso) mejor[reps[k]] = mejor[reps[k + 1]];
  const tope = Math.max(...reps.map((r) => mejor[r].peso));
  return `<div class="tarjeta con-titulo"><h3 class="titulo-rojo">Tu escalera de repeticiones</h3>
    <p class="tenue">El peso máximo con el que has hecho al menos esas repeticiones.</p>
    <div class="escalera">${reps.map((r) => `<div class="peldano"><span>${r} rep${r === 1 ? '' : 's'}</span>
      <div class="barra-esc"><i style="width:${Math.round((mejor[r].peso / tope) * 100)}%"></i></div>
      <b>${kg(mejor[r].peso)} kg</b></div>`).join('')}</div></div>`;
}
function graficaPeso(veces) {
  // Mejor serie de cada día: más peso; a igual peso, más repeticiones.
  const porDia = {};
  for (const v of veces) for (const s of v.series) {
    const m = porDia[v.fecha];
    if (!m || s.peso > m.peso || (s.peso === m.peso && s.reps > m.reps)) porDia[v.fecha] = s;
  }
  const dias = Object.keys(porDia).sort();
  if (!dias.length) {
    // Ejes vacíos con una curva de muestra muy tenue, para que se vea qué saldrá aquí.
    return `<div class="grafica-vacia"><svg class="montana" viewBox="0 0 340 190" aria-hidden="true">
      ${[14, 87, 160].map((yy) => `<line x1="40" x2="326" y1="${yy}" y2="${yy}" stroke="#2B2B2B"/>`).join('')}
      <polyline points="40,150 100,135 160,120 220,100 280,85 326,60" fill="none" stroke="#3A3A3A" stroke-width="2.5" stroke-dasharray="6 6"/>
      <text x="34" y="18" text-anchor="end" fill="#5A5A58" font-size="11">kg</text>
      <text x="326" y="180" text-anchor="end" fill="#5A5A58" font-size="11">fecha</text></svg>
      <p>Tu gráfica aparecerá aquí cuando entrenes este ejercicio.</p></div>`;
  }
  const W = 340, H = 190, iz = 40, de = 14, ar = 14, ab = 30;
  const pesos = dias.map((d) => porDia[d].peso);
  // 1RM estimado de cada día (línea discontinua), contando el RIR.
  const rmDia = {};
  for (const v of veces) for (const s of v.series) if (s.peso > 0 && s.reps > 0) rmDia[v.fecha] = Math.max(rmDia[v.fecha] || 0, unoRM(s.peso, s.reps, s.rir));
  const rms = dias.map((d) => rmDia[d] || porDia[d].peso);
  let lo = Math.min(...pesos), hi = Math.max(...pesos, ...rms);
  const margen = Math.max(2.5, (hi - lo) * 0.15);
  lo = Math.max(0, Math.floor((lo - margen) / 2.5) * 2.5); hi = Math.ceil((hi + margen) / 2.5) * 2.5;
  const x = (i) => (dias.length === 1 ? (iz + W - de) / 2 : iz + (i * (W - iz - de)) / (dias.length - 1));
  const y = (v) => ar + (1 - (v - lo) / (hi - lo)) * (H - ar - ab);
  const linea = dias.map((d, i) => `${x(i).toFixed(1)},${y(porDia[d].peso).toFixed(1)}`).join(' ');
  const lineaRM = dias.map((d, i) => `${x(i).toFixed(1)},${y(rms[i]).toFixed(1)}`).join(' ');
  const marcasY = [hi, (hi + lo) / 2, lo].map((v) => `<line x1="${iz}" x2="${W - de}" y1="${y(v)}" y2="${y(v)}" stroke="#2B2B2B"/>
    <text x="${iz - 6}" y="${y(v) + 4}" text-anchor="end" fill="#B4B2A9" font-size="11">${kg(v)}</text>`).join('');
  const idxX = [...new Set([0, Math.floor((dias.length - 1) / 2), dias.length - 1])];
  const marcasX = idxX.map((i) => `<text x="${x(i)}" y="${H - 10}" text-anchor="${dias.length === 1 ? 'middle' : i === 0 ? 'start' : i === dias.length - 1 ? 'end' : 'middle'}" fill="#B4B2A9" font-size="11">${fechaCorta(dias[i])}</text>`).join('');
  return `<svg class="montana" viewBox="0 0 ${W} ${H}" role="img" aria-label="Peso de la mejor serie de cada día">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D62828" stop-opacity=".7"/><stop offset="1" stop-color="#D62828" stop-opacity=".03"/></linearGradient></defs>
    ${marcasY}
    ${dias.length > 1 ? `<polygon points="${x(0)},${H - ab} ${linea} ${x(dias.length - 1)},${H - ab}" fill="url(#g)"/>
    <polyline points="${lineaRM}" fill="none" stroke="#B4B2A9" stroke-width="1.5" stroke-dasharray="4 4" opacity=".7"/>
    <polyline points="${linea}" fill="none" stroke="#D62828" stroke-width="2.5" stroke-linejoin="round"/>` : ''}
    ${dias.map((d, i) => { const z = zonaRIR(porDia[d].rir); return `<circle cx="${x(i)}" cy="${y(porDia[d].peso)}" r="5" fill="${COLOR_ZONA[z?.clase] || '#F1EFE8'}" stroke="#121212" stroke-width="1.5"><title>${fechaCorta(d)}: ${kg(porDia[d].peso)} kg × ${porDia[d].reps}${z ? ` · RIR ${porDia[d].rir} (${z.nombre})` : ''}</title></circle>`; }).join('')}
    ${marcasX}</svg>
    <div class="leyenda-rir">${Object.entries({ z0: 'Al fallo', z12: 'RIR 1-2', z3: 'RIR 3', z4: 'RIR 4+' }).map(([k, t]) => `<span><i style="background:${COLOR_ZONA[k]}"></i>${t}</span>`).join('')}<span><i class="discont"></i>1RM est.</span></div>`;
}

// Medalla roja y blanca para cada récord.
const MEDALLA = `<svg class="medalla" viewBox="0 0 32 40" aria-hidden="true">
  <path d="M8 2h6l4 12h-6zM24 2h-6l-4 12h6z" fill="#D62828"/><path d="M14 2h4l-2 6z" fill="#8E1B1B"/>
  <circle cx="16" cy="26" r="11" fill="#121212" stroke="#D62828" stroke-width="2.5"/>
  <path d="M16 19.5l2 4.1 4.5.6-3.3 3.1.8 4.4-4-2.1-4 2.1.8-4.4-3.3-3.1 4.5-.6z" fill="#F1EFE8"/></svg>`;
function tablaRecords(veces) {
  const mejor = (valor) => {
    let m = null;
    for (const v of veces) for (const s of v.series) {
      if (!(s.peso > 0 && s.reps > 0)) continue;
      const val = valor(s);
      if (!m || val > m.val || (val === m.val && s.reps > m.s.reps)) m = { val, s, fecha: v.fecha };
    }
    return m;
  };
  const peso = mejor((s) => s.peso), rm = mejor((s) => unoRM(s.peso, s.reps, s.rir)), vol = mejor((s) => s.peso * s.reps);
  const fila = (nombre, r, valor, detalle) => `<div class="record${r ? '' : ' vacio-record'}">${MEDALLA}
    <div class="crece"><div class="nombre">${nombre}</div><div class="tenue">${r ? detalle : 'Aún sin récord'}</div></div>
    <div class="valor">${r ? valor : '—'}</div></div>`;
  return `<div class="records">
    ${fila('Mayor peso', peso, peso && `${kg(peso.val)} kg`, peso && `${kg(peso.val)} kg × ${peso.s.reps} · ${fechaCorta(peso.fecha)}`)}
    ${fila('Mejor 1RM estimado', rm, rm && `${kg(rm.val)} kg`, rm && `Con ${kg(rm.s.peso)} kg × ${rm.s.reps} · ${fechaCorta(rm.fecha)}`)}
    ${fila('Mejor serie', vol, vol && `${kg(vol.val)} kg`, vol && `${kg(vol.s.peso)} kg × ${vol.s.reps} · ${fechaCorta(vol.fecha)}`)}
    </div>
    <p class="tenue nota">1RM estimado: el peso que podrías levantar una sola vez, calculado con la fórmula de Epley sumando tu RIR (peso × (1 + (reps + RIR) ÷ 30)): 10 reps con RIR 2 cuentan como 12 hasta el fallo. Es una estimación, no hace falta probarlo. Volumen: peso × repeticiones de una serie.</p>`;
}

function calendarioMes(veces) {
  const hechos = new Set(veces.map((v) => v.fecha));
  const ahora = new Date();
  const primero = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
  const huecos = (primero.getDay() + 6) % 7;
  const diasMes = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 0).getDate();
  const mes = primero.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  const celdas = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => `<div class="cab">${d}</div>`).join('')
    + '<div class="cab"></div>'.repeat(huecos)
    + Array.from({ length: diasMes }, (_, i) => {
      const f = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
      return `<div class="${hechos.has(f) ? 'entreno' : ''}">${i + 1}</div>`;
    }).join('');
  return `<div class="tarjeta"><h3 class="capitalizar">${esc(mes)}</h3><div class="calendario">${celdas}</div></div>`;
}

function pestanaEjercicio(id) {
  const veces = vecesEjercicio(id);
  const { visibles, ocultas, limite } = filtrarPorPlan(veces);
  const paso = pantallaEj.paso;
  const nota = estado.notasEj?.[id];
  return `${anim(id, true)}
    ${nota ? `<div class="tarjeta nota-fijada">${ico('nota')}<p>${esc(nota)}</p></div>` : ''}
    ${paso ? `<div class="tarjeta"><h3>${esc(paso.enfoque)}</h3>
      ${paso.explicacion ? `<p class="tenue">${esc(paso.explicacion)}</p>` : ''}
      ${paso.porque ? `<p class="tenue"><b>${esc(textos.porqueTitulo)}:</b> ${esc(paso.porque)}</p>` : ''}</div>` : ''}
    <div class="tarjeta con-titulo"><h3 class="titulo-rojo">Peso de tu mejor serie (kg)</h3>${graficaPeso(visibles)}${avisoPlan(ocultas, limite, 'entrenos')}</div>
    <div class="tarjeta con-titulo"><h3 class="titulo-rojo">Récords</h3>${tablaRecords(veces)}</div>
    ${escaleraReps(visibles)}`;
}
// «Cómo se hace» en pasos numerados: un paso por línea en el catálogo (o por frase, si viene todo junto).
function pasosTecnica(texto) {
  if (!texto) return '';
  const pasos = (texto.includes('\n') ? texto.split('\n') : texto.split(/(?<=\.)\s+/)).map((t) => t.trim()).filter(Boolean);
  return `<h3 class="titulo-bloque">Cómo se hace</h3><ol class="pasos">${pasos.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>`;
}
function pestanaInstrucciones(id) {
  const e = ejercicio(id);
  const bloque = (titulo, texto) => (texto ? `<h3 class="titulo-bloque">${titulo}</h3><p>${esc(texto)}</p>` : '');
  return `${anim(id, true)}
    <p class="tenue">${esc([e.material, e.tipo, e.nivel].filter(Boolean).join(' · '))}</p>
    <div class="tarjeta">
      <h3 class="titulo-bloque">Músculo principal</h3><p>${esc(e.musculoPrincipal || e.principal)}</p>
      <span class="chip coral">${esc(e.principal)}</span>
      ${e.secundarios?.length ? `<h3 class="titulo-bloque" style="margin-top:12px">Secundarios</h3>${e.secundarios.map((m) => `<span class="chip linea">${esc(m)}</span>`).join('')}` : ''}
    </div>
    <div class="tarjeta">${pasosTecnica(e.comoSeHace)}${bloque('Anatomía', e.anatomia)}${bloque('Para qué', e.explicacion)}</div>`;
}
function pestanaHistorial(id) {
  const { visibles, ocultas, limite } = filtrarPorPlan(vecesEjercicio(id));
  if (!visibles.length && !ocultas) return '<div class="vacio">Todavía no has hecho este ejercicio.</div>';
  return `${calendarioMes(visibles)}${avisoPlan(ocultas, limite, 'entrenos')}
    ${[...visibles].reverse().map((v) => {
      const volumen = v.series.reduce((n, s) => n + s.peso * s.reps, 0);
      return `<div class="tarjeta"><h3 class="capitalizar">${esc(fechaLarga(v.fecha))}</h3>
        <p class="tenue">${esc(v.rutina)} · ${v.series.length} series · ${kg(volumen)} kg en total</p>
        <table class="series historial"><tr><th>Serie</th><th>Kg</th><th>Reps</th><th>RIR</th><th>1RM est.</th></tr>
        ${v.series.map((s, j) => `<tr><td>${j + 1}</td><td>${kg(s.peso)}</td><td>${s.reps}</td><td class="${zonaRIR(s.rir) ? `rir-celda ${zonaRIR(s.rir).clase}` : ''}">${vacio(s.rir) ? '—' : s.rir}</td><td class="tenue">${s.peso && s.reps ? kg(unoRM(s.peso, s.reps, s.rir)) : '—'}</td></tr>`).join('')}
        </table></div>`;
    }).join('')}`;
}
function vistaPantallaEj() {
  const { id, pestana, elegir } = pantallaEj;
  const e = ejercicio(id);
  const cuerpo = { ejercicio: pestanaEjercicio, instrucciones: pestanaInstrucciones, historial: pestanaHistorial }[pestana](id);
  return `${cabecera(e?.nombre || id, 'volver-ej', '‹')}
    <div class="segmentos pestanas-ej">${PESTANAS_EJ.map(([k, t]) => `<button class="${k === pestana ? 'activo' : ''}" data-accion="pestana-ej" data-p="${k}">${t}</button>`).join('')}</div>
    ${cuerpo}
    ${elegir ? `<div class="pie-elegir"><button class="principal ancho" data-accion="elegir" data-id="${id}">Elegir este ejercicio</button></div>` : ''}`;
}
// Animación a pantalla completa, encima de todo. Se cierra con ✕, tocando fuera o con «atrás».
function abrirVisor(id) {
  cerrarVisor();
  const v = document.createElement('div');
  v.id = 'visor';
  v.innerHTML = `<button class="icono-btn cerrar-visor" data-accion="cerrar-visor" aria-label="Cerrar">✕</button>
    <div class="visor-medio">${anim(id, false, false).replace('class="anim"', 'class="anim visor-anim"')}</div>
    <p class="visor-nombre">${esc(ejercicio(id)?.nombre || '')}</p>`;
  v.addEventListener('click', (ev) => { if (ev.target === v) cerrarVisor(); });
  document.body.appendChild(v);
}
// Rueda para elegir las repeticiones (1-20) sin sacar el teclado. «Escribir a mano» abre el teclado.
// Ruedas para elegir sin teclado: repeticiones (1-20) y RIR (0-5, con el nombre de cada zona).
const RUEDA_ALTO = 44;
const RUEDAS = {
  reps: { titulo: 'Repeticiones', min: 1, max: 20, inicial: 10 },
  rir: { titulo: 'RIR · ¿cuántas te quedaban?', min: 0, max: 5, inicial: 2 },
};
let ruedaInput = null, ruedaCfg = RUEDAS.reps;
// Zonas de RIR: el color de RIRMix para cada nivel de esfuerzo.
function zonaRIR(v) {
  if (vacio(v)) return null;
  const n = num(v);
  if (n <= 0) return { clase: 'z0', nombre: 'Al fallo' };
  if (n <= 2) return { clase: 'z12', nombre: 'Zona RIRMix' };
  if (n <= 3) return { clase: 'z3', nombre: 'Cerca' };
  return { clase: 'z4', nombre: 'Reserva' };
}
function abrirRueda(input) {
  cerrarRueda();
  ruedaInput = input;
  ruedaCfg = RUEDAS[input.dataset.campo] || RUEDAS.reps;
  const { min, max } = ruedaCfg;
  const actual = !vacio(input.value) ? num(input.value) : !vacio(input.placeholder) ? num(input.placeholder) : ruedaCfg.inicial;
  const r = document.createElement('div');
  r.id = 'rueda';
  r.innerHTML = `<div class="rueda-hoja" role="dialog" aria-label="${esc(ruedaCfg.titulo)}">
      <p class="rueda-titulo">${esc(ruedaCfg.titulo)}</p>
      <div class="rueda-marco"><div class="rueda-lista" tabindex="0">
        ${Array.from({ length: max - min + 1 }, (_, k) => {
          const n = min + k, z = input.dataset.campo === 'rir' ? zonaRIR(n) : null;
          return `<div class="rueda-num" data-n="${n}">${n}${z ? `<small class="zona-txt ${z.clase}">${z.nombre}</small>` : ''}</div>`;
        }).join('')}
      </div><div class="rueda-sel" aria-hidden="true"></div></div>
      <button class="principal ancho" data-accion="rueda-listo">Listo</button>
      <button class="rueda-manual" data-accion="rueda-manual">Escribir a mano</button>
    </div>`;
  r.addEventListener('click', (ev) => { if (ev.target === r) cerrarRueda(); });
  document.body.appendChild(r);
  const lista = r.querySelector('.rueda-lista');
  const marcar = () => {
    const n = ruedaValor();
    lista.querySelectorAll('.rueda-num').forEach((el) => el.classList.toggle('activo', Number(el.dataset.n) === n));
  };
  lista.addEventListener('scroll', marcar, { passive: true });
  // Tocar un número lo centra.
  lista.addEventListener('click', (ev) => {
    const el = ev.target.closest('.rueda-num');
    if (el) lista.scrollTo({ top: (Number(el.dataset.n) - min) * RUEDA_ALTO, behavior: 'smooth' });
  });
  lista.scrollTop = (Math.min(Math.max(actual, min), max) - min) * RUEDA_ALTO;
  marcar();
}
function ruedaValor() {
  const lista = $('#rueda .rueda-lista');
  const { min, max } = ruedaCfg;
  return lista ? Math.min(max, Math.max(min, Math.round(lista.scrollTop / RUEDA_ALTO) + min)) : null;
}
function cerrarRueda() { $('#rueda')?.remove(); ruedaInput = null; }
function ponerReps(input, valor) {
  input.value = valor;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
document.addEventListener('click', (ev) => {
  const t = ev.target;
  if (t.matches?.('input[data-rueda][readonly]')) { ev.preventDefault(); t.blur(); abrirRueda(t); }
});
// Al salir del modo «a mano», el campo vuelve a abrir la rueda la próxima vez.
document.addEventListener('focusout', (ev) => {
  if (ev.target.matches?.('input[data-rueda]')) ev.target.readOnly = true;
});
function cerrarVisor() { $('#visor')?.remove(); }
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { cerrarVisor(); cerrarRueda(); cerrarHoja(); } });
function abrirEjercicio(id, opciones = {}) {
  pantallaEj = { id, pestana: 'ejercicio', volver: null, elegir: false, paso: null, ...opciones };
  abrirCapa(vistaPantallaEj());
}

// ---------- Perfil ----------
// Foto de perfil: se recorta en cuadrado y se guarda pequeña (256 px) en el móvil.
function leerFoto(archivo) {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => {
      const lado = Math.min(img.width, img.height), t = 256;
      const c = Object.assign(document.createElement('canvas'), { width: t, height: t });
      c.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, t, t);
      URL.revokeObjectURL(img.src); ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = mal;
    img.src = URL.createObjectURL(archivo);
  });
}
const CANDADO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

// Lunes (AAAA-MM-DD) de la semana de una fecha.
function lunesDe(f) { const d = new Date(`${f}T12:00`); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); }
// Siempre dos líneas iguales: días arriba y mes abajo («14-20» / «dic»; si cambia de mes, «29-4» / «dic-ene»).
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function etiquetaSemana(lunes) {
  const a = new Date(`${lunes}T12:00`), b = new Date(a); b.setDate(a.getDate() + 6);
  const mes = a.getMonth() === b.getMonth() ? MESES[b.getMonth()] : `${MESES[a.getMonth()]}-${MESES[b.getMonth()]}`;
  return `${a.getDate()}-${b.getDate()}\n${mes}`;
}
// Estadísticas que salen del historial.
function estadisticas(nSemanas = 8) {
  const h = estado.historial;
  const minutos = h.reduce((n, x) => n + (x.duracionMin || 0), 0);
  const volumen = h.reduce((n, x) => n + x.ejercicios.reduce((m, e) => m + e.series.reduce((k, s) => k + num(s.peso) * num(s.reps), 0), 0), 0);
  const series = h.reduce((n, x) => n + x.ejercicios.reduce((m, e) => m + e.series.length, 0), 0);
  const esta = lunesDe(hoy());
  const semanas = Array.from({ length: nSemanas }, (_, i) => { const d = new Date(`${esta}T12:00`); d.setDate(d.getDate() - 7 * (nSemanas - 1 - i)); return d.toISOString().slice(0, 10); });
  const porSemana = semanas.map((s) => h.filter((x) => lunesDe(x.fecha) === s).length);
  return { entrenos: h.length, horas: minutos / 60, volumen, series, semanas, porSemana, estaSemana: porSemana[porSemana.length - 1] };
}
// Series por grupo muscular desde hace N días (cuentan en el músculo principal del ejercicio).
// Series efectivas por zona del cuerpo (decidido por Marcos: solo cuenta el músculo principal).
// Las series en que la zona trabaja como secundaria se muestran aparte como «activación indirecta».
const SERIES_ZONA_LLENA = 10; // series efectivas por semana para que una zona salga en rojo pleno
const desdeDias = (dias) => new Date(Date.now() - (dias - 1) * 864e5).toISOString().slice(0, 10);
function seriesZonas(dias) {
  const desde = desdeDias(dias), res = {};
  for (const h of estado.historial.filter((x) => x.fecha >= desde)) for (const e of h.ejercicios) {
    const ej = ejercicio(e.id); if (!ej) continue;
    const z = zonasEjercicio(ej), n = nEfectivas(e.series);
    if (!n) continue;
    const sumar = (k, tipo) => {
      const r = res[k] ||= { directas: 0, indirectas: 0, ejercicios: {}, dias: {} };
      r[tipo] += n;
      (r.ejercicios[ej.id] ||= { directas: 0, indirectas: 0 })[tipo] += n;
      (r.dias[h.fecha] ||= { directas: 0, indirectas: 0 })[tipo] += n;
    };
    z.principales.forEach((k) => sumar(k, 'directas'));
    z.secundarias.forEach((k) => { if (!z.principales.has(k)) sumar(k, 'indirectas'); });
  }
  return res;
}
function mapaMusculos(dias = 7) {
  const semanas = Math.max(1, dias / 7);
  return Object.fromEntries(Object.entries(seriesZonas(dias)).map(([k, r]) => [k, r.directas / semanas / SERIES_ZONA_LLENA]));
}
// Cansancio de cada zona: series efectivas de los últimos días, que se van recuperando en unos 3 días.
const DIAS_RECUPERAR = 3;
function cansancioMusculos() {
  const res = {};
  for (const h of estado.historial) {
    const dias = (new Date(`${hoy()}T12:00`) - new Date(`${h.fecha}T12:00`)) / 864e5;
    const peso = Math.max(0, 1 - dias / DIAS_RECUPERAR);
    if (!peso) continue;
    for (const e of h.ejercicios) {
      const ej = ejercicio(e.id); if (!ej) continue;
      const z = zonasEjercicio(ej), n = nEfectivas(e.series) * peso;
      z.principales.forEach((k) => { res[k] = (res[k] || 0) + n; });
      z.secundarias.forEach((k) => { res[k] = (res[k] || 0) + n / 2; });
    }
  }
  return Object.fromEntries(Object.entries(res).map(([k, v]) => [k, Math.min(1, v / 8)]));
}
const NOMBRE_ZONA = { pecho: 'Pecho', hombro: 'Hombro', trapecio: 'Trapecio', dorsal: 'Dorsal', lumbar: 'Lumbar', biceps: 'Bíceps', triceps: 'Tríceps',
  antebrazo: 'Antebrazo', abdomen: 'Abdomen', gluteo: 'Glúteo', isquios: 'Isquios', cuadriceps: 'Cuádriceps', aductores: 'Aductores', gemelo: 'Gemelo' };
// ---------- Tus músculos (Perfil) ----------
const PERIODOS_MUSC = [[7, 'Semana'], [30, 'Mes'], [91, '3 meses'], [182, '6 meses'], [365, '1 año']];
let periodoMusc = 7, modoMusc = 'series', zonaMusc = null;
const recuperado = (k) => Math.round((1 - (cansancioMusculos()[k] || 0)) * 100);
const estadoRecuperacion = (pct) => (pct >= 90 ? 'Listo para entrenar' : pct >= 60 ? 'Casi recuperado' : 'Recuperándose');
const fmtSeries = (n) => kg(Math.round(n * 10) / 10);
function selectorPeriodo() {
  const limite = plan().diasProgresion;
  return `<div class="segmentos seg-periodo">${PERIODOS_MUSC.map(([d, t]) => (limite && d > limite
    ? `<button data-accion="periodo-bloqueado" aria-label="${t}, plan REMIX">${ico('candado')} ${t}</button>`
    : `<button class="${d === periodoMusc ? 'activo' : ''}" data-accion="periodo-musc" data-d="${d}">${t}</button>`)).join('')}</div>`;
}
// Tarjeta del Perfil: el cuerpo de esta semana. Tocar un músculo abre su ficha; el resto, el análisis completo.
function tarjetaMapa() {
  const total = Object.values(seriesZonas(7)).reduce((n, r) => n + r.directas, 0);
  return `<div class="tarjeta con-titulo tocable" data-accion="abrir-musculos" role="button"><h3 class="titulo-rojo">Tus músculos <span class="ir">Ver análisis ›</span></h3>
    <div class="mapa-musculos tocable-mapa">${svgCalor(mapaMusculos(7), 'Series efectivas de los últimos 7 días')}</div>
    <p class="tenue" style="text-align:center;margin:4px 0 0">${plural(total, 'serie efectiva', 'series efectivas')} esta semana · toca un músculo</p></div>`;
}
function vistaMusculos() {
  const rec = modoMusc === 'recuperacion';
  const z = seriesZonas(periodoMusc), semanas = Math.max(1, periodoMusc / 7);
  const filas = Object.keys(NOMBRE_ZONA).map((k) => ({ k, d: z[k]?.directas || 0, i: z[k]?.indirectas || 0, r: recuperado(k) }))
    .sort((a, b) => (rec ? a.r - b.r : b.d - a.d || b.i - a.i));
  const tope = Math.max(1, ...filas.map((f) => f.d + f.i));
  const calor = rec ? cansancioMusculos() : mapaMusculos(periodoMusc);
  const periodoTxt = PERIODOS_MUSC.find(([d]) => d === periodoMusc)[1].toLowerCase();
  return `${cabecera('Tus músculos', 'cerrar-musculos', '‹')}
    <div class="segmentos"><button class="${rec ? '' : 'activo'}" data-accion="modo-musc" data-m="series">Series efectivas</button><button class="${rec ? 'activo' : ''}" data-accion="modo-musc" data-m="recuperacion">Recuperación</button></div>
    ${rec ? '' : selectorPeriodo()}
    <div class="tarjeta musc-panel">
      <div class="mapa-musculos grande tocable-mapa">${svgCalor(calor, rec ? 'Cómo de recuperado está cada músculo' : `Series efectivas por músculo, ${periodoTxt}`)}</div>
      <div class="leyenda-calor">${rec ? '<span>Recuperado</span><i></i><span>Cansado</span>' : `<span>0</span><i></i><span>${SERIES_ZONA_LLENA}+ series por semana</span>`}</div>
      <p class="tenue" style="text-align:center;margin:6px 0 0">Toca un músculo para ver el detalle</p></div>
    <div class="tarjeta lista-musc">
      ${filas.map((f) => `<button class="fila-musc" data-accion="zona-musculo" data-zona="${f.k}">
        <span class="nm">${NOMBRE_ZONA[f.k]}</span>
        ${rec ? `<span class="barra-musc"><i class="rec" style="width:${f.r}%"></i></span><span class="val">${f.r} %</span>`
          : `<span class="barra-musc"><i style="width:${(f.d / tope) * 100}%"></i><i class="ind" style="width:${(f.i / tope) * 100}%"></i></span>
             <span class="val"><b>${fmtSeries(f.d)}</b>${f.i ? `<small>+${fmtSeries(f.i)}</small>` : ''}</span>`}
        <span class="flecha">›</span></button>`).join('')}
      ${rec ? '' : `<div class="leyenda-musc"><span><i></i>Series efectivas</span><span><i class="ind"></i>Activación indirecta</span>${semanas > 1 ? '<span class="tenue">Total del periodo</span>' : ''}</div>`}
    </div>
    <p class="tenue nota">${rec ? `La recuperación se estima con tus series de los últimos ${DIAS_RECUPERAR} días, incluidas las indirectas. Es una guía: escucha a tu cuerpo.`
      : 'Serie efectiva: serie con RIR 3 o menos (sin calentamiento) de un ejercicio en el que este es el músculo principal. Activación indirecta: series efectivas en las que trabaja como secundario; se enseñan aparte y no se suman.'}</p>`;
}
// Ficha de un músculo: series efectivas, activación indirecta, recuperación, su evolución y los ejercicios.
function graficaMusculo(r) {
  // Semana: un bar por día. Más tiempo: un bar por semana (de lunes a domingo).
  const porDia = periodoMusc <= 7;
  const claves = [];
  if (porDia) for (let k = 6; k >= 0; k--) claves.push(new Date(Date.now() - k * 864e5).toISOString().slice(0, 10));
  else { let l = lunesDe(desdeDias(periodoMusc)); while (l <= hoy()) { claves.push(l); const d = new Date(`${l}T12:00`); d.setDate(d.getDate() + 7); l = d.toISOString().slice(0, 10); } }
  const val = (c) => {
    if (porDia) return r?.dias[c] || { directas: 0, indirectas: 0 };
    const fin = new Date(`${c}T12:00`); fin.setDate(fin.getDate() + 6); const f2 = fin.toISOString().slice(0, 10);
    return Object.entries(r?.dias || {}).filter(([f]) => f >= c && f <= f2).reduce((a, [, v]) => ({ directas: a.directas + v.directas, indirectas: a.indirectas + v.indirectas }), { directas: 0, indirectas: 0 });
  };
  const datos = claves.map((c) => ({ c, ...val(c) }));
  const tope = Math.max(porDia ? 4 : SERIES_ZONA_LLENA, ...datos.map((x) => x.directas + x.indirectas)) * 1.1;
  const etq = (c) => (porDia ? ['D', 'L', 'M', 'X', 'J', 'V', 'S'][new Date(`${c}T12:00`).getDay()] : `${Number(c.slice(8))}/${Number(c.slice(5, 7))}`);
  const cada = Math.ceil(datos.length / 8);
  return `<div class="graf-musc">${!porDia ? `<div class="obj-musc" style="bottom:calc(18px + (100% - 18px) * ${SERIES_ZONA_LLENA / tope})"><span>${SERIES_ZONA_LLENA}</span></div>` : ''}
    ${datos.map((x, n) => `<div class="col-musc" title="${porDia ? fechaCorta(x.c) : `Semana del ${fechaCorta(x.c)}`}: ${fmtSeries(x.directas)} efectivas, ${fmtSeries(x.indirectas)} indirectas">
      <div class="pila"><i style="height:${(x.directas / tope) * 100}%"></i><i class="ind" style="height:${(x.indirectas / tope) * 100}%"></i></div>
      <span>${n % cada === 0 ? etq(x.c) : ''}</span></div>`).join('')}</div>
    ${!porDia ? `<p class="tenue nota" style="margin-top:6px">La línea marca ${SERIES_ZONA_LLENA} series efectivas por semana, una referencia orientativa.</p>` : ''}`;
}
function vistaMusculo() {
  const k = zonaMusc, z = seriesZonas(periodoMusc)[k], semanas = Math.max(1, periodoMusc / 7);
  const d = z?.directas || 0, i = z?.indirectas || 0, rec = recuperado(k);
  const ejercicios = Object.entries(z?.ejercicios || {}).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.directas - a.directas || b.indirectas - a.indirectas);
  return `${cabecera(NOMBRE_ZONA[k] || k, 'volver-musculos', '‹')}
    <div class="musc-cabeza"><div class="musc-mini">${svgCuerpo({ principales: new Set([k]) }, NOMBRE_ZONA[k])}</div>
      <div class="crece"><p class="tenue" style="margin:0">Recuperación</p>
        <div class="anillo-rec" style="--p:${rec}"><b>${rec}<small>%</small></b></div>
        <p class="estado-rec">${estadoRecuperacion(rec)}</p></div></div>
    ${selectorPeriodo()}
    <div class="kpis-musc">
      <div class="kpi principal-kpi"><b>${fmtSeries(d)}</b><span>Series efectivas</span><small>${semanas > 1 ? `${fmtSeries(d / semanas)} por semana` : 'como músculo principal'}</small></div>
      <div class="kpi"><b>${fmtSeries(i)}</b><span>Activación indirecta</span><small>como músculo secundario</small></div></div>
    <div class="tarjeta con-titulo"><h3 class="titulo-rojo">Evolución</h3>
      <div class="leyenda-musc"><span><i></i>Series efectivas</span><span><i class="ind"></i>Activación indirecta</span></div>
      ${graficaMusculo(z)}</div>
    <div class="tarjeta con-titulo"><h3 class="titulo-rojo">Ejercicios que lo trabajan</h3>
      ${ejercicios.length ? ejercicios.map((e) => `<div class="ej-musc" data-accion="progresion" data-id="${e.id}" role="button">${anim(e.id)}
        <div class="crece"><b>${esc(ejercicio(e.id)?.nombre || e.id)}</b><small class="tenue">${e.directas ? 'Músculo principal' : 'Como secundario'}</small></div>
        <span class="val">${e.directas ? `<b>${fmtSeries(e.directas)}</b>` : ''}${e.indirectas ? `<small>+${fmtSeries(e.indirectas)}</small>` : ''}</span></div>`).join('')
      : '<p class="tenue">No lo has trabajado en este periodo.</p>'}</div>
    <p class="tenue nota">Las series efectivas solo cuentan cuando este es el músculo principal del ejercicio. La activación indirecta se enseña aparte y no se suma.</p>`;
}
// Resumen del mes en curso, con imagen para compartir.
function datosMes() {
  const mes = hoy().slice(0, 7);
  const h = estado.historial.filter((x) => x.fecha.startsWith(mes));
  const series = h.flatMap((x) => x.ejercicios.flatMap((e) => e.series));
  const rirs = series.filter((x) => !vacio(x.rir)).map((x) => num(x.rir));
  return { h, mes, entrenos: h.length, efectivas: nEfectivas(series), volumen: series.reduce((n, x) => n + num(x.peso) * num(x.reps), 0),
    minutos: h.reduce((n, x) => n + (x.duracionMin || 0), 0), rirMedio: rirs.length ? rirs.reduce((a, b) => a + b, 0) / rirs.length : null,
    nombre: new Date(`${mes}-15T12:00`).toLocaleDateString('es-ES', { month: 'long' }) };
}
function tarjetaMes() {
  const m = datosMes();
  if (!m.entrenos) return '';
  return `<div class="tarjeta con-titulo"><h3 class="titulo-rojo capitalizar">Tu ${esc(m.nombre)}</h3>
    <div class="cifras-mes">
      <div><b>${m.entrenos}</b><span>Entrenos</span></div><div><b>${m.efectivas}</b><span>Series efectivas</span></div>
      <div><b>${m.volumen >= 1000 ? `${kg(m.volumen / 1000)} t` : `${kg(m.volumen)} kg`}</b><span>Volumen</span></div>
      <div><b>${m.rirMedio == null ? '—' : kg(m.rirMedio)}</b><span>RIR medio</span></div></div>
    <button class="ancho" data-accion="compartir-mes">${ico('compartir')} Compartir mi mes</button></div>`;
}
function tarjetaPrecision() {
  const p = estado.precisionRIR || [];
  if (!p.length) return `<div class="tarjeta con-titulo"><h3 class="titulo-rojo">Precisión de tu RIR</h3>
    <p class="tenue">¿Calculas bien las repeticiones que te quedan? Dentro del entreno, en los 3 puntitos de un ejercicio, toca «Comprobar mi RIR» y lo sabrás.</p></div>`;
  const err = p.reduce((n, x) => n + Math.abs(x.real - x.dicho), 0) / p.length;
  const sesgo = p.reduce((n, x) => n + (x.real - x.dicho), 0) / p.length;
  const pct = Math.max(0, Math.round(100 - err * 25));
  return `<div class="tarjeta con-titulo"><h3 class="titulo-rojo">Precisión de tu RIR</h3>
    <div class="precision"><div class="precision-num">${pct}<small>%</small></div>
      <div class="crece"><p>Fallas de media <b>±${kg(err)} reps</b> en ${plural(p.length, 'prueba', 'pruebas')}.</p>
      <p class="tenue">${Math.abs(sesgo) < 0.75 ? 'Tu RIR es fiable: las sugerencias de peso aciertan más.' : sesgo > 0 ? 'Sueles guardarte más de lo que crees: puedes apretar un poco.' : 'Sueles ir más cerca del fallo de lo que crees.'}</p></div></div></div>`;
}
function tarjetaLogros() {
  const hechos = estado.logros || {};
  return `<div class="tarjeta con-titulo"><h3 class="titulo-rojo">Logros <span class="ir">${Object.keys(hechos).length} de ${LOGROS.length}</span></h3>
    <div class="logros-grid">${LOGROS.map((l) => `<div class="logro-mini${hechos[l.id] ? ' hecho' : ''}" title="${esc(l.txt)}">${hechos[l.id] ? ico('estrella') : ico('candado')}<span>${esc(l.nombre)}</span></div>`).join('')}</div></div>`;
}
async function imagenMes() {
  const m = datosMes();
  await document.fonts.load('100px "Bebas Neue"').catch(() => {});
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const g = c.getContext('2d');
  const fondo = g.createLinearGradient(0, 0, 0, 1920);
  fondo.addColorStop(0, '#1a0b0b'); fondo.addColorStop(.45, '#121212'); fondo.addColorStop(1, '#121212');
  g.fillStyle = fondo; g.fillRect(0, 0, 1080, 1920);
  const img = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const logo = await img('iconos/logo.svg');
  if (logo) g.drawImage(logo, 80, 90, 120, 120);
  g.fillStyle = '#F1EFE8'; g.font = '64px "Bebas Neue", Impact, sans-serif'; g.fillText('RIRMIX', 220, 172);
  g.fillStyle = '#D62828'; g.font = '600 40px system-ui, sans-serif'; g.fillText('MI MES', 80, 330);
  g.fillStyle = '#FFFFFF'; g.font = '170px "Bebas Neue", Impact, sans-serif'; g.shadowColor = 'rgba(214,40,40,.45)'; g.shadowBlur = 30;
  g.fillText(m.nombre.toUpperCase(), 80, 500); g.shadowBlur = 0;
  [[String(m.entrenos), 'ENTRENOS'], [String(m.efectivas), 'SERIES EFECTIVAS'], [m.volumen >= 1000 ? `${kg(m.volumen / 1000)} T` : `${kg(m.volumen)} KG`, 'VOLUMEN']].forEach(([v, t], k) => {
    const x = 80 + k * 320;
    g.fillStyle = '#FFFFFF'; g.font = '96px "Bebas Neue", Impact, sans-serif'; g.fillText(v, x, 660);
    g.fillStyle = '#D62828'; g.font = '600 28px system-ui, sans-serif'; g.fillText(t, x, 710);
  });
  const svg = svgCalor(mapaMusculos(31)).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="940" height="1000" ')
    .replace('>', '><style>.z-silueta{fill:#2A2A2A}.z-base{stroke:#121212;stroke-width:1}</style>');
  const cuerpo = await img(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  if (cuerpo) g.drawImage(cuerpo, 80 + (940 - 900 * 0.94) / 2, 800, 900 * 0.94, 900);
  g.fillStyle = '#B4B2A9'; g.font = '36px system-ui, sans-serif';
  g.fillText(`${Math.round(m.minutos / 60)} h entrenando${m.rirMedio == null ? '' : ` · RIR medio ${kg(m.rirMedio)}`}`, 80, 1790);
  g.fillStyle = '#D62828'; g.fillRect(80, 1830, 920, 4);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
function seriesPorGrupo(dias) {
  const desde = new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10);
  const porGrupo = {};
  for (const x of estado.historial.filter((x) => x.fecha >= desde)) for (const e of x.ejercicios) {
    const g = ejercicio(e.id)?.musculo || 'Otros';
    porGrupo[g] = (porGrupo[g] || 0) + e.series.length;
  }
  return Object.entries(porGrupo).sort((a, b) => b[1] - a[1]);
}
function barras(valores, etiquetas, objetivo) {
  const max = Math.max(...valores, objetivo || 0, 1) * 1.15; // un poco de aire por arriba
  return `<div class="barras"><div class="barras-area">
      ${valores.map((v) => `<div class="barra-col"><span class="barra-valor">${v || ''}</span><div class="barra${objetivo && v >= objetivo ? ' cumplida' : ''}" style="height:${(v / max) * 100}%"></div></div>`).join('')}
      ${objetivo ? `<div class="barra-objetivo" style="bottom:${(objetivo / max) * 100}%"></div>` : ''}
    </div><div class="barras-etq">${etiquetas.map((e) => `<span>${esc(e)}</span>`).join('')}</div></div>`;
}
const PERIODOS = [[7, 'Semana'], [30, 'Mes'], [182, '6 meses']];
let periodoRemix = 7;
function bloqueRemix() {
  const remix = estado.pro || !limitesActivos();
  if (!remix) return `<div class="bloqueado"><div class="candado-grande">${CANDADO}</div><p>Series por músculo en la semana, el mes y los 6 meses, con porcentajes, y todo tu historial con el plan REMIX.</p>
    <button class="principal" data-accion="ver-planes">Cámbiate al plan REMIX</button></div>`;
  const grupos = seriesPorGrupo(periodoRemix);
  const total = grupos.reduce((n, [, v]) => n + v, 0);
  return `<div class="segmentos">${PERIODOS.map(([d, t]) => `<button class="${d === periodoRemix ? 'activo' : ''}" data-accion="periodo-remix" data-d="${d}">${t}</button>`).join('')}</div>
    ${grupos.length ? `<p class="tenue">${total} series en total</p>${grupos.map(([g, n]) => `<div class="fila-musculo"><span>${esc(g)}</span>
        <div class="pista"><div style="width:${(n / grupos[0][1]) * 100}%"></div></div><b>${n}</b><em>${Math.round((n / total) * 100)}%</em></div>`).join('')}
      <p class="tenue nota">Cada serie cuenta en el músculo principal del ejercicio. El porcentaje es sobre todas tus series del periodo.</p>`
      : '<p class="tenue">No hay series en este periodo.</p>'}`;
}

function vistaPerfil() {
  const p = estado.perfil || {};
  const st = estadisticas();
  const objetivo = Number(p.diasSemana) || null;
  return `<div class="perfil-cabeza">
      <label class="avatar" aria-label="Cambiar foto de perfil">
        ${p.foto ? `<img src="${p.foto}" alt="">` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg>`}
        <span class="avatar-mas">＋</span><input type="file" id="foto-perfil" accept="image/*" hidden></label>
      <div class="crece"><h1 class="perfil-nombre">${esc(p.nombre || 'Tu nombre')}</h1>
        <p class="tenue">@${esc(p.usuario || 'usuario')}</p>
        ${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ''}
        <button class="mini" data-accion="editar-perfil">${p.usuario ? 'Editar perfil' : 'Completa tu perfil'}</button></div>
      <button class="candado-plan${estado.pro ? ' activo' : ''}" data-accion="ver-planes" aria-label="${estado.pro ? 'Tienes el plan REMIX' : 'Cámbiate al plan REMIX'}">${estado.pro ? ico('estrella') : CANDADO}</button>
    </div>
    <div class="perfil-cifras">
      <div><b>${st.entrenos}</b><span>Entrenos</span></div>
      <div class="${objetivo && st.estaSemana >= objetivo ? 'cumplido' : ''}"><b>${st.estaSemana}${objetivo ? `<small> de ${objetivo}</small>` : ''}</b><span>Esta semana</span></div>
      <button data-accion="cambiar-objetivo"><b>${objetivo ? `${objetivo}×` : '—'}</b><span>Objetivo semanal ✎</span></button>
    </div>

    ${tarjetaMapa()}
    ${tarjetaMes()}
    ${tarjetaPrecision()}
    ${tarjetaLogros()}

    <div class="tarjeta con-titulo tocable" data-accion="abrir-estadisticas" role="button"><h3 class="titulo-rojo">Estadísticas <span class="ir">Ver más ›</span></h3>
      <p class="tenue" style="margin-bottom:4px">Entrenos por semana${objetivo ? ` · la línea es tu objetivo (${objetivo})` : ''}</p>
      ${barras(st.porSemana.slice(-5), st.semanas.slice(-5).map(etiquetaSemana), objetivo)}</div>

    <div class="tarjeta con-titulo"><h3 class="titulo-rojo">Estadísticas REMIX</h3>${bloqueRemix()}</div>

    <h2 id="planes">Planes</h2>
    <div class="tarjeta"><table class="series">
      <tr><th></th><th>Gratis</th><th>REMIX</th></tr>
      <tr><td>Rutinas libres</td><td>${config.planes.gratis.rutinasLibresMax}</td><td>Ilimitadas</td></tr>
      <tr><td>Rutinas guiadas</td><td>${config.planes.gratis.diasGuiadaPermitidos.join(', ')} días</td><td>${config.planes.pro.diasGuiadaPermitidos.join(', ')} días</td></tr>
      <tr><td>Progresión</td><td>${config.planes.gratis.diasProgresion} días</td><td>Todo</td></tr></table>
      <p style="margin-top:10px">Tu plan: <b>${estado.pro ? `REMIX ${ico('estrella', 'rojo')}` : 'Gratis'}</b></p>
      ${estado.pro ? '<button class="mini" data-accion="quitar-pro">Volver a Gratis</button>'
        : `<p class="tenue">El pago se conectará más adelante.</p>
           <div class="fila"><input id="codigo-pro" placeholder="Código de amigo"><button class="mini principal" data-accion="canjear">Canjear</button></div>
           <p id="msg-codigo" class="tenue"></p>`}</div>
    <h2>Mis datos</h2>
    <div class="tarjeta">${config.preguntasBienvenida.filter((q) => q.tipo !== 'cuenta').map((q) => `<div class="fila" style="justify-content:space-between"><span class="tenue">${esc(q.texto)}</span><span>${esc(p[q.id] ?? '—')} ${q.unidad && p[q.id] ? esc(q.unidad) : ''}</span></div>`).join('')}
      ${p.correo ? `<div class="fila" style="justify-content:space-between"><span class="tenue">Correo</span><span>${esc(p.correo)}</span></div>` : ''}
      <button class="mini" style="margin-top:10px" data-accion="rehacer-bienvenida">Cambiar mis datos</button></div>
    <h2>Pruebas</h2>
    <div class="tarjeta interruptor"><span>Desactivar límites del plan gratis</span>
      <input type="checkbox" id="sin-limites" ${estado.sinLimites ? 'checked' : ''}></div>
    <p class="tenue aviso">${esc(textos.avisoDatosLocales)}</p>
    <button class="ancho" style="margin-top:16px;color:var(--ambar);background:transparent" data-accion="borrar-todo">Borrar todos mis datos</button>
    <p class="tenue" style="text-align:center">RIRMix ${esc(config.version)}</p>`;
}
// Pantalla de Estadísticas: entrenos por semana (12 semanas) y gráfica de cualquier ejercicio.
let ejercicioStats = null;
function vistaEstadisticas() {
  const p = estado.perfil || {};
  const objetivo = Number(p.diasSemana) || null;
  const st = estadisticas(12);
  const hechos = [...new Set([...estado.historial].reverse().flatMap((h) => h.ejercicios.map((e) => e.id)))].filter(ejercicio);
  let graf = '';
  if (ejercicioStats) {
    const veces = vecesEjercicio(ejercicioStats);
    const { visibles, ocultas, limite } = filtrarPorPlan(veces);
    graf = `<div class="tarjeta con-titulo"><h3 class="titulo-rojo">${esc(ejercicio(ejercicioStats).nombre)}</h3>
      <p class="tenue" style="margin-bottom:0">Peso de tu mejor serie (kg)</p>${graficaPeso(visibles)}${avisoPlan(ocultas, limite, 'entrenos')}
      ${tablaRecords(veces)}
      <button class="mini" data-accion="progresion" data-id="${ejercicioStats}">Ver ejercicio completo ›</button></div>`;
  }
  return `${cabecera('Estadísticas', 'cerrar-estadisticas', '‹')}
    <div class="tarjeta con-titulo"><h3 class="titulo-rojo">Entrenos por semana</h3>
      ${objetivo ? `<p class="tenue" style="margin-bottom:4px">La línea es tu objetivo: ${objetivo} por semana. En rojo, las semanas que lo cumples.</p>` : ''}
      <div class="barras-ancho">${barras(st.porSemana, st.semanas.map(etiquetaSemana), objetivo)}</div>
      <div class="mini-cifras"><div><b>${st.entrenos}</b><span>entrenos</span></div><div><b>${st.series}</b><span>series</span></div>
        <div><b>${kg(Math.round(st.volumen))}</b><span>kg levantados</span></div></div>
      <p class="tenue nota">Últimas 12 semanas, de lunes a domingo. Kg levantados: suma de peso × repeticiones de todas tus series.</p></div>
    <h2>Gráfica por ejercicio</h2>
    <button class="principal ancho" data-accion="buscar-ej-stats">${ico('lupa')} Buscar ejercicio</button>
    ${hechos.length ? `<div class="chips-ejercicios">${hechos.slice(0, 12).map((id) => `<button class="chip${id === ejercicioStats ? ' coral' : ' linea'}" data-accion="ej-stats" data-id="${id}">${esc(ejercicio(id).nombre)}</button>`).join('')}</div>` : ''}
    ${graf || '<p class="tenue" style="margin-top:10px">Elige un ejercicio para ver cómo ha subido tu peso.</p>'}`;
}
function abrirEstadisticas() { abrirCapa(vistaEstadisticas()); }
function vistaObjetivo() {
  const actual = String(estado.perfil?.diasSemana || '');
  return `${cabecera('Objetivo semanal')}<h1>¿Cuántos días por semana quieres entrenar?</h1>
    ${['2', '3', '4', '5', '6'].map((d) => `<button class="ancho" style="margin-bottom:8px;${actual === d ? 'background:var(--coral)' : ''}" data-accion="elegir-objetivo" data-d="${d}">${d} días</button>`).join('')}`;
}
function vistaEditarPerfil() {
  const p = estado.perfil || {};
  return `${cabecera('Editar perfil')}
    ${camposCuenta(p)}
    <label class="campo">Biografía <span class="contador-bio" id="c-bio-n">${(p.bio || '').length}/150</span>
      <textarea id="c-bio" maxlength="150" rows="3" placeholder="Cuéntale a la gente cómo entrenas">${esc(p.bio || '')}</textarea></label>
    <label class="campo">Días por semana que quieres entrenar
      <select id="c-dias">${['2', '3', '4', '5', '6'].map((d) => `<option ${String(p.diasSemana) === d ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
    <p id="error" class="tenue" style="color:var(--ambar)"></p>
    <button class="principal ancho" data-accion="guardar-perfil">Guardar</button>
    <p class="tenue" style="margin-top:10px">${esc(textos.cuentaLocal)}</p>`;
}

// ---------- Acciones (un solo escuchador para toda la app) ----------
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-accion]');
  if (!b) return;
  const d = b.dataset;
  const acciones = {
    ir: () => { pestanaActual = d.tab; pintar(); },
    cerrar: cerrarCapa,
    'rueda-listo': () => { const inp = ruedaInput, n = ruedaValor(); cerrarRueda(); if (inp && n != null) ponerReps(inp, n); },
    'rueda-manual': () => { const inp = ruedaInput; cerrarRueda(); if (inp) { inp.readOnly = false; inp.focus(); inp.select?.(); } },

    'bienvenida-siguiente': avanzarBienvenida,
    'bienvenida-atras': () => { pasoBienvenida--; abrirCapa(vistaBienvenida()); },
    'bienvenida-opcion': () => { respuestas[config.preguntasBienvenida[pasoBienvenida - 1].id] = d.valor; avanzarBienvenida(); },
    'bienvenida-numero': () => {
      const p = config.preguntasBienvenida[pasoBienvenida - 1];
      const v = Number($('#resp').value);
      if (!v || v < p.min || v > p.max) { $('#error').textContent = `Escribe un número entre ${p.min} y ${p.max}.`; return; }
      respuestas[p.id] = v; avanzarBienvenida();
    },
    'editar-perfil': () => abrirCapa(vistaEditarPerfil()),
    'cambiar-objetivo': () => abrirCapa(vistaObjetivo()),
    'elegir-objetivo': () => { estado.perfil = { ...(estado.perfil || {}), diasSemana: d.d }; guardar(); cerrarCapa(); },
    'abrir-estadisticas': abrirEstadisticas,
    'cerrar-estadisticas': cerrarCapa,
    'ej-stats': () => { ejercicioStats = d.id; abrirEstadisticas(); },
    'buscar-ej-stats': () => {
      volverDelCatalogo = abrirEstadisticas;
      abrirCatalogo('Buscar ejercicio', null, (id) => { ejercicioStats = id; abrirEstadisticas(); }, null, true);
    },
    'periodo-remix': () => { periodoRemix = Number(d.d); pintar(); },
    'guardar-perfil': () => {
      const c = leerCuenta();
      if (c.error) { $('#error').textContent = c.error; return; }
      estado.perfil = { ...(estado.perfil || {}), ...c, bio: $('#c-bio').value.trim().slice(0, 150), diasSemana: $('#c-dias').value }; guardar(); cerrarCapa();
    },
    'ver-planes': () => { pestanaActual = 'perfil'; pintar(); $('#planes')?.scrollIntoView({ behavior: 'smooth' }); },
    'bienvenida-cuenta': () => {
      const c = leerCuenta();
      if (c.error) { $('#error').textContent = c.error; return; }
      Object.assign(respuestas, c); avanzarBienvenida();
    },
    'rehacer-bienvenida': () => { pasoBienvenida = config.preguntasBienvenida[0]?.tipo === 'cuenta' ? 2 : 1; respuestas = { ...(estado.perfil || {}) }; abrirCapa(vistaBienvenida()); },

    'nueva-libre': () => {
      if (!puedeCrearRutinaLibre()) { pestanaActual = 'perfil'; pintar(); return; }
      const r = { id: uid(), nombre: `Rutina ${estado.rutinasLibres.length + 1}`, ejercicios: [] };
      estado.rutinasLibres.push(r); guardar(); menuAbierto = null; abrirEditor(r);
    },
    'editar-libre': () => { menuAbierto = null; abrirEditor(estado.rutinasLibres.find((r) => r.id === d.id)); },
    'cerrar-editor': () => { rutinaEditando.nombre = $('#nombre-rutina').value.trim() || rutinaEditando.nombre; guardar(); cerrarCapa(); },
    'menu-ej': () => { menuAbierto = menuAbierto === Number(d.i) ? null : Number(d.i); refrescarEditor(); },
    mover: () => {
      const i = Number(d.i), j = i + Number(d.d), l = rutinaEditando.ejercicios;
      if (j < 0 || j >= l.length) return;
      [l[i], l[j]] = [l[j], l[i]]; menuAbierto = j; guardar(); refrescarEditor();
    },
    quitar: () => { rutinaEditando.ejercicios.splice(Number(d.i), 1); menuAbierto = null; guardar(); refrescarEditor(); },
    reemplazar: () => {
      volverDelCatalogo = refrescarEditor;
      abrirCatalogo('Reemplazar ejercicio', null, (id) => { rutinaEditando.ejercicios[Number(d.i)] = id; menuAbierto = null; guardar(); refrescarEditor(); });
    },
    'anadir-ej': () => {
      volverDelCatalogo = refrescarEditor;
      abrirCatalogo('Añadir ejercicio', null, (id) => { rutinaEditando.ejercicios.push(id); guardar(); refrescarEditor(); });
    },
    'borrar-libre': () => {
      if (!confirm('¿Borrar esta rutina?')) return;
      estado.rutinasLibres = estado.rutinasLibres.filter((r) => r !== rutinaEditando); guardar(); cerrarCapa();
    },
    'empezar-libre': () => {
      const r = estado.rutinasLibres.find((x) => x.id === d.id);
      if (!r.ejercicios.length) { menuAbierto = null; abrirEditor(r); return; }
      empezarEntreno(r.nombre, r.ejercicios.map((id) => nuevoEjercicioEntreno(id)));
    },

    elegir: () => { const cb = alElegir; alElegir = null; catalogoActual = null; cb(d.id); },
    ficha: () => {
      const cat = catalogoActual; cat.scroll = $('#capa').scrollTop;
      abrirEjercicio(d.id, { elegir: true, paso: cat.paso,
        volver: () => { catalogoActual = cat; abrirCapa(vistaCatalogo(cat.titulo, cat.ids)); $('#capa').scrollTop = cat.scroll || 0; } });
    },
    'info-ej': () => { cerrarHoja(); abrirEjercicio(d.id, { pestana: 'instrucciones', volver: entreno && !$('#capa').hidden ? refrescarEntreno : null }); },
    'ver-anim': () => abrirVisor(d.id),
    'menu-entreno': () => {
      const e = entreno.ejercicios[Number(d.i)];
      abrirHoja(`<p class="rueda-titulo">${esc(ejercicio(e.id)?.nombre || '')}</p>
        <div class="menu-hoja">
          <button data-accion="info-ej" data-id="${e.id}">${ico('info')} Cómo se hace</button>
          <button data-accion="progresion" data-id="${e.id}">${ico('grafica')} Progresión</button>
          <button data-accion="calentamiento" data-i="${d.i}">${ico('fuego')} Añadir series de calentamiento</button>
          <button data-accion="prueba-rir" data-i="${d.i}">${ico('diana')} Comprobar mi RIR</button>
          <button data-accion="reordenar-entreno">${ico('mover')} Reordenar ejercicios</button>
          <button data-accion="reemplazar-entreno" data-i="${d.i}">${ico('cambiar')} Reemplazar ejercicio</button>
          <button data-accion="eliminar-entreno" data-i="${d.i}" class="peligro-texto">${ico('cerrar')} Eliminar ejercicio</button>
        </div>`);
    },
    // Prueba de RIR: tras una serie con RIR X, otra al fallo con el mismo peso dice si lo calculaste bien.
    'prueba-rir': () => {
      const e = entreno.ejercicios[Number(d.i)];
      const base = [...e.series].reverse().find((x) => x.hecha && !x.calentamiento && !x.pruebaRIR && !vacio(x.rir) && num(x.reps) > 0);
      if (!base) { abrirHoja(`<p class="rueda-titulo">Comprobar mi RIR</p><p class="tenue" style="text-align:center">Primero marca con ✓ una serie de este ejercicio con su RIR. Luego vuelve aquí.</p><button class="ancho" data-accion="cerrar-hoja">Vale</button>`); return; }
      abrirHoja(`<p class="rueda-titulo">Comprobar mi RIR</p>
        <p class="tenue" style="text-align:center">Tu última serie: <b>${kg(num(base.peso))} kg × ${base.reps}</b> y dijiste <b>RIR ${base.rir}</b>.<br>Descansa y haz otra con el mismo peso <b>hasta el fallo</b> (con seguridad, mejor en máquina o con ayuda). ¿Cuántas sacaste?</p>
        <input id="reps-prueba" type="number" inputmode="numeric" min="0" max="50" placeholder="Repeticiones" style="text-align:center;font-size:22px;margin:10px 0">
        <button class="principal ancho" data-accion="guardar-prueba-rir" data-i="${d.i}">Guardar</button>`);
    },
    'guardar-prueba-rir': () => {
      const e = entreno.ejercicios[Number(d.i)], real = Number($('#reps-prueba').value);
      if (!(real >= 0) || $('#reps-prueba').value === '') return;
      const base = [...e.series].reverse().find((x) => x.hecha && !x.calentamiento && !x.pruebaRIR && !vacio(x.rir) && num(x.reps) > 0);
      // Lo que dijiste que te quedaba (RIR) frente a lo que sacaste después; se resta 1 por el cansancio de la serie anterior.
      const dicho = num(base.rir), sacado = Math.max(0, real - 1);
      estado.precisionRIR = [...(estado.precisionRIR || []), { fecha: hoy(), id: e.id, dicho, real: sacado, peso: num(base.peso) }].slice(-50);
      guardar();
      e.series.push({ peso: base.peso, reps: String(real), rir: '0', hecha: true, pruebaRIR: true });
      cerrarHoja(); refrescarEntreno();
      const dif = sacado - dicho;
      abrirHoja(`<p class="rueda-titulo">${Math.abs(dif) <= 1 ? '¡Bien calculado!' : dif > 1 ? 'Te quedaban más' : 'Ibas más justo'}</p>
        <p class="tenue" style="text-align:center">Dijiste RIR ${dicho} y en realidad te quedaban unas ${sacado}${Math.abs(dif) <= 1 ? '. Tu RIR es fiable.' : dif > 1 ? '. Puedes apretar un poco más en tus series.' : '. Cuidado: estás más cerca del fallo de lo que crees.'}</p>
        <button class="ancho" data-accion="cerrar-hoja">Vale</button>`);
    },
    'aplicar-sug': () => {
      const e = entreno.ejercicios[Number(d.i)];
      e.series.forEach((x) => { if (!x.hecha && !x.calentamiento) x.peso = kg(Number(d.peso)); });
      refrescarEntreno();
    },
    calentamiento: () => {
      cerrarHoja();
      const e = entreno.ejercicios[Number(d.i)];
      if (e.series.some((x) => x.calentamiento)) { refrescarEntreno(); return; }
      const base = sugerencia(e)?.peso || num(e.series.find((x) => !x.calentamiento)?.peso) || num(e.series[0]?.ant?.peso);
      if (!base) { alert('Pon primero el peso de tu primera serie y lo calculo.'); return; }
      const cal = config.calentamiento.series.map(([pct, reps]) => ({ peso: kg(Math.max(0, Math.round(base * pct / 2.5) * 2.5)), reps: String(reps), rir: '', hecha: false, calentamiento: true, ant: null }));
      e.series.unshift(...cal); refrescarEntreno();
    },
    'reordenar-entreno': () => { cerrarHoja(); abrirReordenarEntreno(); },
    'fin-reordenar': () => refrescarEntreno(),
    'reemplazar-entreno': () => {
      cerrarHoja();
      const i = Number(d.i), e = entreno.ejercicios[i];
      volverDelCatalogo = refrescarEntreno;
      // En la guiada solo se cambia entre los propuestos para ese paso; en la libre, por cualquiera.
      const guiado = e.opciones && e.opciones.length > 1;
      abrirCatalogo(guiado ? e.enfoque || 'Reemplazar ejercicio' : 'Reemplazar ejercicio', guiado ? e.opciones : null, (id) => {
        const { series, ...resto } = e;
        entreno.ejercicios[i] = nuevoEjercicioEntreno(id, { ...resto, series: series.length });
        refrescarEntreno();
      }, guiado ? { enfoque: e.enfoque, explicacion: e.explicacion, porque: e.porque } : null);
    },
    'eliminar-entreno': () => {
      const i = Number(d.i), e = entreno.ejercicios[i];
      if (e.series.some((x) => x.hecha) && !confirm('Este ejercicio tiene series hechas. ¿Eliminarlo del entreno?')) return;
      cerrarHoja(); entreno.ejercicios.splice(i, 1); refrescarEntreno();
    },
    'compartir-entreno': () => compartirEntreno(),
    'compartir-mes': async () => compartirImagen(await imagenMes(), 'rirmix-mes.png', 'Mi mes en RIRMix'),
    'cerrar-hoja': () => cerrarHoja(),
    'abrir-musculos': () => abrirCapa(vistaMusculos()),
    'cerrar-musculos': cerrarCapa,
    'zona-musculo': () => { zonaMusc = d.zona; abrirCapa(vistaMusculo()); },
    'volver-musculos': () => { zonaMusc = null; abrirCapa(vistaMusculos()); },
    'modo-musc': () => { modoMusc = d.m; abrirCapa(vistaMusculos()); },
    'periodo-musc': () => { periodoMusc = Number(d.d); const y = $('#capa').scrollTop; abrirCapa(zonaMusc ? vistaMusculo() : vistaMusculos()); $('#capa').scrollTop = y; },
    'periodo-bloqueado': () => { zonaMusc = null; cerrarCapa(); pestanaActual = 'perfil'; pintar(); $('#planes')?.scrollIntoView({ behavior: 'smooth' }); },
    valorar: () => { finEntreno.h.valoracion = d.v; guardar(); const y = $('#capa').scrollTop; abrirCapa(vistaFinEntreno()); $('#capa').scrollTop = y; },
    'cerrar-fin': () => { finEntreno = null; cerrarCapa(); pintar(); },
    'abrir-ej-entreno': () => abrirEjercicio(d.id, { volver: refrescarEntreno }),
    'descanso-ej': () => {
      const e = entreno.ejercicios[Number(d.i)], actual = descansoDe(e);
      abrirHoja(`<p class="rueda-titulo">Descanso · ${esc(ejercicio(e.id)?.nombre || '')}</p>
        <div class="opciones-descanso">${OPCIONES_DESCANSO.map((seg) => `<button class="${seg === actual ? 'activo' : ''}" data-accion="poner-descanso" data-i="${d.i}" data-seg="${seg}">${seg ? mmss(seg) : 'Sin descanso'}</button>`).join('')}</div>
        <p class="tenue" style="text-align:center;margin:0">Se queda guardado para este ejercicio.</p>`);
    },
    'poner-descanso': () => {
      const e = entreno.ejercicios[Number(d.i)];
      estado.descansos = { ...(estado.descansos || {}), [e.id]: Number(d.seg) }; guardar();
      cerrarHoja(); refrescarEntreno();
    },
    'cerrar-visor': cerrarVisor,
    'pestana-ej': () => { pantallaEj.pestana = d.p; abrirCapa(vistaPantallaEj()); },
    'volver-ej': () => { const v = pantallaEj?.volver; pantallaEj = null; v ? v() : cerrarCapa(); },
    'volver-catalogo': () => { alElegir = null; catalogoActual = null; volverDelCatalogo ? volverDelCatalogo() : cerrarCapa(); },

    'genero-guiada': () => { generoGuiada = d.g; pintar(); },
    'dias-guiada': () => { diasGuiada = Number(d.d); pintar(); },
    'cambiar-plan-guiado': () => { planAbierto = !planAbierto; pintar(); },
    'modo-editar': () => { editandoRutinas = !editandoRutinas; pintar(); },
    'empezar-guiada': () => {
      const r = rutinas.guiadas.find((x) => x.id === d.r);
      const s = r.sesiones.find((x) => x.id === d.s);
      empezarEntreno(s.nombre, s.pasos.map((p) => nuevoEjercicioEntreno(p.opciones[0], { enfoque: p.enfoque, explicacion: p.explicacion, porque: p.porque, repeticiones: p.repeticiones, rir: p.rir, series: p.series, opciones: p.opciones })));
    },
    'cambiar-guiado': () => {
      const e = entreno.ejercicios[Number(d.i)];
      volverDelCatalogo = refrescarEntreno;
      // Solo se puede cambiar entre los ejercicios propuestos para ese paso.
      abrirCatalogo(e.enfoque || 'Cambiar ejercicio', e.opciones, (id) => {
        const nuevo = nuevoEjercicioEntreno(id, { ...e, series: e.series.length });
        entreno.ejercicios[Number(d.i)] = nuevo; refrescarEntreno();
      }, { enfoque: e.enfoque, explicacion: e.explicacion, porque: e.porque });
    },
    'serie-hecha': () => {
      const s = entreno.ejercicios[Number(d.i)].series[Number(d.j)];
      s.hecha = !s.hecha;
      // Sin escribir nada, la serie vale lo mismo que la última vez (lo que sale en gris).
      if (s.hecha) for (const c of ['peso', 'reps', 'rir']) {
        if (vacio(s[c]) && !vacio(s.ant?.[c])) s[c] = c === 'peso' ? kg(num(s.ant[c])) : s.ant[c];
        else if (c === 'rir' && vacio(s[c])) { const objetivo = entreno.ejercicios[Number(d.i)].rir; if (!vacio(objetivo)) s[c] = objetivo; }
      }
      // Récord en directo: si la serie supera tu mejor marca, el ✓ se vuelve medalla dorada.
      const ej = entreno.ejercicios[Number(d.i)];
      s.record = s.hecha && !s.calentamiento ? esRecord(ej.id, s) : null;
      if (s.record) navigator.vibrate?.([60, 40, 60, 40, 120]);
      if (s.hecha) { const seg = descansoDe(entreno.ejercicios[Number(d.i)]); if (seg > 0) iniciarDescanso(seg); }
      refrescarEntreno();
      if (s.hecha) $(`.check[data-i="${d.i}"][data-j="${d.j}"]`)?.classList.add('recien');
    },
    'anadir-serie': () => {
      const e = entreno.ejercicios[Number(d.i)];
      const j = e.series.length, ult = e.series[j - 1] || {};
      const ant = antDeSerie(ultimaVez(e.id), j) || (vacio(ult.peso) && vacio(ult.reps) ? ult.ant || null : { peso: ult.peso, reps: ult.reps, rir: ult.rir });
      e.series.push({ peso: '', reps: '', rir: '', hecha: false, ant }); refrescarEntreno();
    },
    'descanso-mas': () => { temporizador.fin += 15000; temporizador.total = (temporizador.total || 0) + 15; guardarEntreno(); pintarDescanso(); },
    'descanso-fin': () => { temporizador.fin = Date.now(); temporizador.saltado = true; pintarDescanso(); },
    'minimizar-entreno': () => { guardarEntreno(); cerrarCapa(); },
    'continuar-entreno': abrirEntreno,
    'descartar-entreno': () => { if (confirm('¿Descartar este entreno? Se perderán las series de hoy.')) { acabarEntreno(); cerrarCapa(); } },
    'terminar-entreno': () => {
      const ejercicios = entreno.ejercicios
        .map((e) => ({ id: e.id, series: e.series.filter((s) => s.hecha && !s.calentamiento).map(({ peso, reps, rir }) => ({ peso: num(peso), reps: num(reps), rir: rir === '' ? null : num(rir) })) }))
        .filter((e) => e.series.length);
      if (!ejercicios.length) { alert('Marca al menos una serie como hecha (✓).'); return; }
      const seg = Math.round((Date.now() - entreno.inicio) / 1000);
      const records = recordsDelEntreno(ejercicios);
      const h = { fecha: hoy(), nombre: entreno.nombre, duracionMin: Math.round(seg / 60), duracionSeg: seg, ejercicios };
      const anterior = [...estado.historial].reverse().find((x) => x.nombre === h.nombre);
      estado.historial.push(h);
      if (records.length) estado.huboRecord = true;
      guardar(); acabarEntreno(); pestanaActual = 'inicio';
      finEntreno = { h, records, anterior, logros: logrosNuevos() };
      abrirCapa(vistaFinEntreno());
    },

    progresion: () => cerrarHoja() || abrirEjercicio(d.id, { volver: b.closest('#capa') && $('[data-accion=cerrar-estadisticas]') ? abrirEstadisticas : (entreno && !$('#capa').hidden ? refrescarEntreno : null) }),

    canjear: () => {
      const c = $('#codigo-pro').value.trim().toUpperCase();
      if (config.codigosProAmigos.includes(c)) { estado.pro = true; guardar(); pintar(); }
      else $('#msg-codigo').textContent = 'Código no válido.';
    },
    'quitar-pro': () => { estado.pro = false; guardar(); pintar(); },
    'borrar-todo': () => {
      if (!confirm('Se borrarán tu perfil, rutinas e historial de este móvil. ¿Seguro?')) return;
      localStorage.removeItem(CLAVE); localStorage.removeItem(CLAVE_ENTRENO); location.reload();
    },
  };
  acciones[d.accion]?.();
});

// Cambios en campos de texto
document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.dataset.nota) {
    const notas = { ...(estado.notasEj || {}) };
    if (t.value.trim()) notas[t.dataset.nota] = t.value; else delete notas[t.dataset.nota];
    estado.notasEj = notas; guardar();
    t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`;
    return;
  }
  if (t.id === 'c-bio') { $('#c-bio-n').textContent = `${t.value.length}/150`; return; }
  if (t.dataset.campo && entreno) {
    entreno.ejercicios[Number(t.dataset.i)].series[Number(t.dataset.j)][t.dataset.campo] = t.value;
    guardarEntreno();
    // Al elegir el RIR, la fila de la serie se sombrea con el color de su zona.
    if (t.dataset.campo === 'rir') {
      const tr = t.closest('tr');
      tr.className = tr.className.replace(/\s*rir-z\w+/g, '');
      const z = zonaRIR(t.value); if (z) tr.classList.add(`rir-${z.clase}`);
    }
  } else if (t.id === 'buscar' || t.id === 'f-musculo' || t.id === 'f-material') {
    filtro = { texto: $('#buscar').value, musculo: $('#f-musculo').value, material: $('#f-material').value };
    const titulo = $('#capa h1').textContent;
    const pos = t.selectionStart;
    abrirCapa(vistaCatalogo(titulo, null));
    if (t.id === 'buscar') { const b = $('#buscar'); b.focus(); b.setSelectionRange(pos, pos); }
  }
});
document.addEventListener('change', async (ev) => {
  if (ev.target.id === 'sin-limites') { estado.sinLimites = ev.target.checked; guardar(); }
  if (ev.target.id === 'foto-perfil' && ev.target.files[0]) {
    try { estado.perfil = { ...(estado.perfil || {}), foto: await leerFoto(ev.target.files[0]) }; guardar(); pintar(); }
    catch { alert('No se ha podido leer esa foto. Prueba con otra.'); }
  }
});

// ---------- Arranque ----------
async function arrancar() {
  const leer = (f) => fetch(`datos/${f}.json`).then((r) => r.json());
  [config, catalogo, rutinas, textos] = await Promise.all(['config', 'catalogo', 'rutinas', 'textos'].map(leer));
  cargarEstado();
  // Los logros que ya tenías antes de que existieran no salen como nuevos.
  if (!estado.logros) { estado.logros = {}; logrosNuevos(); }
  const habiaEntreno = recuperarEntreno();
  pintar();
  if (!estado.perfil) { pasoBienvenida = 0; respuestas = {}; abrirCapa(vistaBienvenida()); }
  else if (habiaEntreno) abrirEntreno(); // vuelves justo donde lo dejaste
  // Por si el móvil cierra la app en segundo plano sin avisar.
  addEventListener('pagehide', guardarEntreno);
  document.addEventListener('visibilitychange', () => { if (document.hidden) guardarEntreno(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  quitarSplash();
}
// Pantalla de carga: el disco del logo gira un momento y se desvanece.
const inicioCarga = performance.now();
function quitarSplash() {
  const sp = $('#splash'); if (!sp) return;
  setTimeout(() => { sp.classList.add('fuera'); setTimeout(() => sp.remove(), 450); }, Math.max(0, 900 - (performance.now() - inicioCarga)));
}
arrancar().catch(quitarSplash);
