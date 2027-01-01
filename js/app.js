// RIRMix: esqueleto de la app (versión 0.1)
// El contenido (ejercicios, rutinas, textos) y las opciones están en la carpeta datos/.
// Este archivo solo sabe cómo mostrarlos.

import { svgCuerpo, svgCalor, zonasRutina, zonasEjercicio, gruposRutina } from './cuerpo.js';
import { crearAnalisis, fuerzaReal, diasEntre } from './analisis.js';
import { leerCSV, emparejar, parecidos, ANTES_ERA, GUIAS } from './importar.js';
import { crearRemix } from './remix.js';
import { Idiomorph } from './vendor/idiomorph.esm.js';
import { HIERRO, marcas, ICONOS_HIERRO, flecha, discos, barraCargada, hoyYUltima, imagenEntrenoHierro, imagenMesHierro } from './hierro.js';
import { crearSocial } from './social.js';
import { crearMedios, prepararMedio, SEGUNDOS_VIDEO } from './medios.js';
import { crearTarjetas } from './tarjetas.js';
import { preguntar, avisar, cerrarDialogo } from './dialogo.js';
import { crearMemoria, ventanaUnica } from './memoria.js';
let A; // motor de análisis (se crea al cargar la configuración)
let S; // Amigos y las páginas de ajustes (social.js)
let R; // pantallas del plan REMIX (remix.js)

const CLAVE = 'rirmix-estado';
const CLAVE_ENTRENO = 'rirmix-entreno-en-curso'; // el entreno sin terminar, aparte para escribirlo en cada toque
let config, catalogo, rutinas, textos, alias;
// Versión de cada animación ({ "id-ejercicio": "hash" }, de animaciones/versiones.json). Va en la URL
// del vídeo (?v=hash) para que, al corregir una animación, el móvil baje la nueva y no use la guardada.
let versionesAnim = {};
let estado;
let pestanaActual = 'inicio';
let entreno = null; // entreno en curso
let temporizador = { fin: 0, id: null };

// ---------- Utilidades ----------
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Fecha AAAA-MM-DD en la hora del móvil (toISOString la da en hora universal: de madrugada saldría el día anterior).
const iso = (d) => { const f = new Date(d); return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`; };
const hoy = () => iso(Date.now());
const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0; // acepta 22,5 y 22.5
const uid = () => Math.random().toString(36).slice(2, 10);
// También busca en los retirados y en los que esperan su vídeo: no se pueden elegir, pero un entreno guardado puede usarlos.
const ejercicio = (id) => catalogo.ejercicios.find((e) => e.id === id) || catalogo.retirados?.find((e) => e.id === id) || catalogo.enEspera?.find((e) => e.id === id);
// Ejercicios creados por el usuario (estado.misEjercicios). Se juntan con el catálogo, así valen en toda la app.
// Los borrados que ya usaste pasan a «retirados»: no se pueden elegir, pero tu historial los conserva.
const esPropio = (id) => String(id).startsWith('mio-');
function ponerMisEjercicios() {
  const mios = estado.misEjercicios || [];
  catalogo.ejercicios = [...catalogo.ejercicios.filter((e) => !esPropio(e.id)), ...mios.filter((e) => !e.borrado)];
  catalogo.retirados = [...(catalogo.retirados || []).filter((e) => !esPropio(e.id)), ...mios.filter((e) => e.borrado)];
}
// Cómo se apunta cada ejercicio (datos/config.json → registro): con «peso», con el cuerpo («corporal», el número es
// el lastre), con ayuda de la máquina («asistido», el número es la ayuda) o por «tiempo» (segundos en vez de reps).
const modoReg = (id) => ['corporal', 'asistido', 'tiempo'].find((m) => config.registro?.[m]?.includes(id)) || (esPropio(id) && ejercicio(id)?.material === 'Peso corporal' ? 'corporal' : 'peso');
const COLUMNA_PESO = { peso: 'Kg', corporal: 'Lastre', asistido: 'Ayuda', tiempo: 'Lastre' };
// «70 kg × 10», «10 reps», «+10 kg × 8», «8 reps · 20 kg de ayuda», «45 s»
function serieTxt(id, s) {
  const p = num(s.peso), n = num(s.reps), modo = modoReg(id);
  if (modo === 'tiempo') return `${n} s${p ? ` · +${kg(p)} kg` : ''}`;
  if (modo === 'asistido') return `${plural(n, 'rep', 'reps')}${p ? ` · ${kg(p)} kg de ayuda` : ''}`;
  if (modo === 'corporal') return p ? `+${kg(p)} kg × ${n}` : plural(n, 'rep', 'reps');
  return `${kg(p)} kg × ${n}`;
}
// Kilos movidos en una serie. La ayuda de la máquina no son kilos que levantes tú, y en los de tiempo no hay repeticiones.
const volSerie = (id, s) => (['peso', 'corporal'].includes(modoReg(id)) ? num(s.peso) * num(s.reps) : 0);
const volEjercicio = (e) => e.series.reduce((n, x) => n + volSerie(e.id, x), 0);

const memoria = crearMemoria(CLAVE);
async function cargarEstado() {
  estado = Object.assign({ perfil: null, pro: false, sinLimites: false, rutinasLibres: [], historial: [] }, await memoria.leer());
}
// Devuelve una promesa: true si ha quedado guardado en algún sitio.
function guardar() {
  recordsVistos = new WeakMap();
  return memoria.guardar(estado).then((bien) => {
    if (!bien && !memoria.parada()) destello('No queda espacio en el móvil: no he podido guardar. Libera espacio o guarda una copia en Perfil › Ajustes.');
    return bien;
  });
}
// Guarda el entreno en curso (y el descanso) en cada cambio, para no perderlo si se cierra la app.
function guardarEntreno() {
  if (memoria.parada()) return;
  try {
    if (entreno) localStorage.setItem(CLAVE_ENTRENO, JSON.stringify({ ...entreno, descansoFin: temporizador.fin, descansoTotal: temporizador.total }));
    else localStorage.removeItem(CLAVE_ENTRENO);
  } catch { /* sin espacio: seguimos con el entreno en memoria */ }
}
function recuperarEntreno() {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE_ENTRENO));
    if (!g || !Array.isArray(g.ejercicios)) return false;
    const { descansoFin, descansoTotal, ...resto } = g;
    entreno = resto;
    if (descansoFin > Date.now()) { iniciarDescanso((descansoFin - Date.now()) / 1000); temporizador.total = descansoTotal || temporizador.total; }
    return true;
  } catch { localStorage.removeItem(CLAVE_ENTRENO); return false; }
}
function acabarEntreno() {
  entreno = null; foco = false; clearInterval(temporizador.id); temporizador.fin = 0; guardarEntreno(); pantallaEncendida(false);
}

// ---------- Plan Gratis / Pro ----------
// La app solo mira si la cuenta es Pro, venga de donde venga el pago.
const limitesActivos = () => config.planes.limitesActivados && !estado.sinLimites;
const esRemix = () => estado.pro || !limitesActivos() || pasado.diasPrueba() != null;
const plan = () => (esRemix() ? config.planes.pro : config.planes.gratis);
// Prueba gratuita de REMIX (estado.prueba): empieza cuando tú la activas, no pide tarjeta y se acaba sola.
const diasDesdePrueba = () => (estado.prueba ? diasEntre(estado.prueba.inicio, hoy()) : null);
const pasado = {
  // Días que te quedan contando hoy, o null si no hay una prueba en marcha.
  diasPrueba: () => { const d = diasDesdePrueba(); return !estado.pro && d != null && d >= 0 && d < config.planes.diasPrueba ? config.planes.diasPrueba - d : null; },
  puedeProbar: () => !estado.pro && !estado.prueba && mesCumplido(),
  // El día a partir del que se ofrece, para decirlo en la pantalla del plan. null si ya se ha usado o aún no has entrenado.
  desdeCuando: () => { const p = primerEntreno(); return estado.pro || estado.prueba || !p ? null : sumarDias(p, config.planes.oferta.dias); },
  terminada: () => estado.prueba != null && diasDesdePrueba() >= config.planes.diasPrueba,
};
// Al abrir la app con la prueba terminada sale la pantalla final, una sola vez y nunca en mitad de un entreno.
function avisarFinPrueba() {
  if (estado.pro || !limitesActivos() || entreno || algoAbierto() || !pasado.terminada() || estado.prueba.vista) return false;
  abrirCapa(R.vistaFinPrueba()); return true;
}
// La prueba se ofrece al mes de entrenar con la app, cuando REMIX ya tiene con qué trabajar: no el primer día.
// Los entrenos traídos de otra app no cuentan para el mes. Los números están en datos/config.json → planes.oferta.
const sumarDias = (f, n) => { const d = new Date(`${f}T12:00`); d.setDate(d.getDate() + n); return iso(d); };
const entrenosPropios = () => estado.historial.filter((h) => !h.importado);
const primerEntreno = () => entrenosPropios().reduce((m, h) => (!m || h.fecha < m ? h.fecha : m), null);
function mesCumplido() {
  if (estado.mesRemix) return true;
  const o = config.planes.oferta, p = primerEntreno();
  return !!p && diasEntre(p, hoy()) >= o.dias && entrenosPropios().length >= o.entrenosMin && A.veredictos(estado.historial).some((v) => v.n >= o.sesionesMin);
}
// Tu primer mes: los primeros 30 días desde tu primer entreno en RIRMix.
const primerMes = () => { const p = primerEntreno(); return p && { desde: p, hasta: sumarDias(p, config.planes.oferta.dias - 1) }; };
// El día que cumples el mes, al abrir la app: lo que ha pasado, tu informe gratis y la prueba. Una sola vez.
function avisarMes() {
  if (estado.mesRemix || estado.prueba || esRemix() || entreno || algoAbierto() || !mesCumplido()) return false;
  abrirCapa(R.vistaMes(primerMes())); return true;
}
// Avisos sueltos con tus datos, solo en Gratis, después del primer mes y muy espaciados.
const diasSinAviso = () => { const f = [estado.mesRemix, estado.prueba && sumarDias(estado.prueba.inicio, config.planes.diasPrueba), estado.avisosRemix?.at(-1)?.fecha].filter(Boolean).sort().at(-1); return f ? diasEntre(f, hoy()) : -1; };
function abrirAviso(v) {
  estado.avisosRemix = [...(estado.avisosRemix || []), { fecha: hoy(), id: v.id }].slice(-20); guardar();
  $('#capa').hidden = true; abrirCapa(R.vistaAviso(v, !!entreno)); if (entreno) pintarDescanso();
}
function avisarAlAbrir() {
  if (esRemix() || entreno || algoAbierto() || diasSinAviso() < config.planes.oferta.avisoAbrirCada) return false;
  const v = R.paraAviso(); if (!v) return false;
  abrirAviso(v); return true;
}
// En mitad del entreno: solo del ejercicio que estás haciendo, mientras descansas y si queda descanso para leerlo.
function avisarEnDescanso(id) {
  if (esRemix() || diasSinAviso() < config.planes.oferta.avisoEntrenoCada) return;
  const v = R.paraAviso(id); if (!v) return;
  setTimeout(() => {
    const libre = entreno && !$('#capa').hidden && $('#capa #zona-descanso') && !['hoja', 'rueda', 'visor', 'dialogo'].some((x) => document.getElementById(x)) && !document.activeElement?.matches('input, textarea');
    if (libre && temporizador.fin - Date.now() >= config.planes.oferta.descansoMinSeg * 1000) abrirAviso(v);
  }, 1200);
}
const avisarAlEntrar = () => avisarFinPrueba() || avisarMes() || avisarAlAbrir();
// Cómo te habla la app: como un entrenador serio (por defecto) o como un amigo. Se elige al registrarse y en Editar perfil.
const tono = () => (/amigo/i.test(estado.perfil?.tono || '') ? 'amigo' : 'serio');
const T = (serio, amigo) => (tono() === 'amigo' ? amigo : serio);
const TONOS = ['Como un entrenador serio', 'Como un amigo'];
const puedeCrearRutinaLibre = () => plan().rutinasLibresMax == null || estado.rutinasLibres.length < plan().rutinasLibresMax;
const diaGuiadaPermitido = (d) => plan().diasGuiadaPermitidos.includes(d);

// ---------- Animaciones ----------
// Busca config.animaciones.carpeta + ID + '.' + formato (vídeo mp4/webm o imagen svg/png/gif).
// Si el ejercicio trae «animacion» en el catálogo, usa ese archivo. Si aún no existe, se ve el cuerpo con sus músculos en rojo.
// Para pasar a un pack de pago basta con cambiar la carpeta y el formato en datos/config.json.
function urlAnim(id) {
  const op = config.animaciones || { carpeta: 'animaciones/', formato: 'svg' };
  const archivo = ejercicio(id)?.animacion || `${id}.${op.formato}`, ver = versionesAnim[id];
  return (/^https?:|\//.test(archivo) ? archivo : op.carpeta + archivo) + (ver ? `?v=${encodeURIComponent(ver)}` : '');
}
// Un ejercicio creado por ti lleva la foto de su máquina donde los demás llevan la animación; sin foto, el cuerpo con sus músculos.
function fotoPropia(e, grande, tocable) {
  const clase = `anim propia${grande ? ' grande' : ''}`, src = `${esc(e?.id)}-${e?.version || 0}`;
  if (!e?.foto) return `<div class="${clase} sin-anim" data-src="${src}"><div class="anim-cuerpo">${e ? svgCuerpo(zonasRutina([e]), esc(e.nombre)) : ''}</div></div>`;
  const img = `<div class="anim-cuerpo" data-ej="${esc(e.id)}"></div><img src="${esc(e.foto)}" alt="${esc(e.nombre)}">`;
  if (!grande && !tocable) return `<div class="${clase}" data-src="${src}">${img}</div>`;
  return `<div class="${clase}${grande ? '' : ' tocable-anim'}" data-accion="ver-anim" data-id="${esc(e.id)}" data-src="${src}" role="button" aria-label="Ver la foto en grande">${img}<span class="ampliar${grande ? '' : ' mini-ampliar'}" aria-hidden="true">${ico('ampliar')}</span></div>`;
}
function anim(id, grande = false, tocable = true) {
  if (esPropio(id)) return fotoPropia(ejercicio(id), grande, tocable);
  const src = esc(urlAnim(id));
  const medio = /\.(mp4|webm)(\?|$)/i.test(src)
    ? `<video data-src="${src}" loop muted playsinline preload="none"></video>`
    : `<img src="${src}" alt="" loading="lazy">`;
  // Por debajo, el cuerpo con los músculos del ejercicio. Solo se dibuja si falta la animación
  // (animacionFalta): dibujarlo siempre metía miles de elementos en la lista de ejercicios.
  const cuerpo = `<div class="anim-cuerpo" data-ej="${esc(id)}"></div>`;
  // Cualquier animación, grande o pequeña, se toca para verla a pantalla completa.
  return grande
    ? `<div class="anim grande" data-accion="ver-anim" data-id="${esc(id)}" data-src="${src}" role="button" aria-label="Ver la animación a pantalla completa">${cuerpo}${medio}<span class="falta-txt">Animación en camino</span><span class="ampliar" aria-hidden="true">${ico('ampliar')}</span></div>`
    : tocable
      ? `<div class="anim tocable-anim" data-accion="ver-anim" data-id="${esc(id)}" data-src="${src}" role="button" aria-label="Ver la animación en grande">${cuerpo}${medio}<span class="ampliar mini-ampliar" aria-hidden="true">${ico('ampliar')}</span></div>`
      : `<div class="anim" data-src="${src}">${cuerpo}${medio}</div>`;
}

// ---------- Alto de pantalla ----------
// En el iPhone, al abrir la app desde la pantalla de inicio, el alto que da CSS (100vh/100dvh)
// llega mal hasta que tocas la pantalla y queda un trozo sin pintar. Medimos el alto real
// y lo repetimos unas veces al arrancar y en cada giro, cambio de tamaño o vuelta a la app.
function ajustarAlto() {
  const alto = Math.round(window.visualViewport?.height || window.innerHeight);
  document.documentElement.style.setProperty('--alto', `${Math.max(alto, window.innerHeight)}px`);
}
ajustarAlto();
[50, 300, 800, 1500].forEach((ms) => setTimeout(ajustarAlto, ms));
window.addEventListener('resize', ajustarAlto);
window.addEventListener('orientationchange', () => setTimeout(ajustarAlto, 300));
window.addEventListener('pageshow', () => { ajustarAlto(); window.scrollTo(0, window.scrollY); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(ajustarAlto, 100); });
window.visualViewport?.addEventListener('resize', ajustarAlto);

// ---------- Reproducción de las animaciones ----------
// Solo se reproducen los vídeos que se ven en pantalla. Los que quedan fuera, tapados por otra
// pantalla (la capa o el visor) o se quitan, se paran y sueltan la memoria. Así el móvil no
// descodifica decenas de vídeos a la vez y la app no va a tirones.
const visibles = new WeakSet(), cercanos = new WeakSet();
function tapado(v) {
  const visor = document.getElementById('visor');
  if (visor) return !visor.contains(v);
  const capa = document.getElementById('capa');
  return !!capa && !capa.hidden && !capa.contains(v);
}
// El vídeo solo tiene src mientras está cerca de la pantalla. Al alejarse lo suelta: el iPhone solo
// aguanta unos pocos vídeos cargados a la vez, y al bajar por la lista se acumulaban hasta atascarse.
function cargarVideo(v) {
  const src = v.dataset.src;
  if (!src || v.getAttribute('src') === src) return;
  v.parentElement?.classList.remove('lista');
  v.parentElement?.classList.add('cargando');
  v.preload = 'auto'; v.src = src;
}
function soltarVideo(v) {
  v.pause(); delete v.dataset.visto;
  v.parentElement?.classList.remove('lista', 'cargando');
  if (v.hasAttribute('src')) { v.removeAttribute('src'); v.load(); }
}
function revisarVideo(v) {
  if (!v.isConnected) return;
  if (cercanos.has(v) && !tapado(v)) cargarVideo(v);
  if (v.controls) { if (tapado(v) || document.hidden) v.pause(); return; } // los que tienen mandos los lleva la persona
  if ('visto' in v.dataset) return;
  if (visibles.has(v) && !tapado(v) && !document.hidden) { if (v.paused) v.play().catch(() => {}); }
  else if (!v.paused) v.pause();
}
const revisarTodos = () => document.querySelectorAll('video').forEach(revisarVideo);
const hayObservador = 'IntersectionObserver' in window;
const observadorCerca = hayObservador ? new IntersectionObserver((entradas) => {
  for (const en of entradas) {
    if (en.isIntersecting) { cercanos.add(en.target); revisarVideo(en.target); }
    else { cercanos.delete(en.target); visibles.delete(en.target); soltarVideo(en.target); }
  }
}, { rootMargin: '200px 0px', scrollMargin: '200px 0px' }) : null; // scrollMargin: para listas dentro de la capa
const observadorVista = hayObservador ? new IntersectionObserver((entradas) => {
  for (const en of entradas) { if (en.isIntersecting) visibles.add(en.target); else visibles.delete(en.target); revisarVideo(en.target); }
}, { threshold: 0.2 }) : null;
function observarVideo(v) {
  if (hayObservador) { observadorCerca.observe(v); observadorVista.observe(v); }
  else { cercanos.add(v); visibles.add(v); revisarVideo(v); }
}
function olvidarVideo(v) { observadorCerca?.unobserve(v); observadorVista?.unobserve(v); soltarVideo(v); }
// Si la animación no existe o no se puede bajar, se ve el cuerpo con los músculos del ejercicio.
function animacionFalta(medio) {
  const caja = medio.closest('.anim'), cuerpo = caja?.querySelector('.anim-cuerpo');
  if (!cuerpo) return;
  const ej = ejercicio(cuerpo.dataset.ej);
  if (ej && !cuerpo.firstChild) cuerpo.innerHTML = svgCuerpo(zonasRutina([ej]), ej.nombre);
  const txt = caja.querySelector('.falta-txt');
  if (txt && versionesAnim[cuerpo.dataset.ej]) txt.textContent = 'La verás cuando tengas conexión';
  caja.classList.remove('cargando'); caja.classList.add('sin-anim');
  medio.remove();
}
// Estos avisos no suben por la página: se escuchan en fase de captura.
// Los vídeos quietos arrancan solo para enseñar su primer fotograma (el iPhone no lo pinta si no).
document.addEventListener('playing', (ev) => { const v = ev.target; if (v.dataset?.quieto != null) { v.dataset.visto = ''; v.pause(); } }, true);
document.addEventListener('loadeddata', (ev) => { if (ev.target.tagName === 'VIDEO') { ev.target.parentElement?.classList.remove('cargando'); ev.target.parentElement?.classList.add('lista'); } }, true);
document.addEventListener('error', (ev) => {
  const m = ev.target;
  if (m.matches?.('.anim video, .anim img') && m.hasAttribute('src')) animacionFalta(m);
}, true);
new MutationObserver((cambios) => {
  let tocaRevisar = false;
  for (const c of cambios) {
    if (c.type === 'attributes') { tocaRevisar = true; continue; }
    // Un vídeo que solo cambia de sitio (al actualizar la pantalla) sigue en la página: no se suelta.
    for (const n of c.removedNodes) if (n.nodeType === 1) (n.tagName === 'VIDEO' ? [n] : n.querySelectorAll('video')).forEach((v) => { if (!v.isConnected) olvidarVideo(v); });
    for (const n of c.addedNodes) if (n.nodeType === 1) {
      (n.tagName === 'VIDEO' ? [n] : n.querySelectorAll('video')).forEach(observarVideo);
      if (n.id === 'visor') tocaRevisar = true;
    }
    if ([...c.removedNodes].some((n) => n.id === 'visor')) tocaRevisar = true;
  }
  if (tocaRevisar) revisarTodos();
}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
document.addEventListener('visibilitychange', revisarTodos);

// ---------- Animaciones sin conexión ----------
// Con la app ya abierta se van guardando en el móvil, de una en una: primero las de tus rutinas y lo último que has
// entrenado, y luego las demás. Si el móvil dice que usa datos o que quiere ahorrar, solo las primeras;
// el resto, con el botón de Perfil › Ajustes. La caché es la misma que usa sw.js.
const CACHE_ANIM = 'rirmix-animaciones';
let animGuardadas = null, guardandoAnim = false;
const animDelCatalogo = () => catalogo.ejercicios.filter((e) => !esPropio(e.id)).map((e) => e.id);
function animImportantes() {
  const plan = estado.planGuiado, guiada = plan && rutinaGuiada(plan.rutinaId);
  return [...(entreno?.ejercicios || []).map((e) => e.id), ...estado.rutinasLibres.flatMap((r) => r.ejercicios),
    ...(guiada?.sesiones || []).flatMap((x) => x.pasos.flatMap((q) => q.opciones)), ...estado.historial.slice(-10).flatMap((h) => h.ejercicios.map((e) => e.id))];
}
async function faltanPorGuardar(cache) {
  const hay = new Set((await cache.keys()).map((r) => r.url)), todas = animDelCatalogo();
  const faltan = todas.filter((id) => !hay.has(new URL(urlAnim(id), document.baseURI).href));
  animGuardadas = todas.length - faltan.length; pintarAnimGuardadas();
  return faltan;
}
async function guardarAnimaciones(todas = false) {
  if (guardandoAnim || !('caches' in window)) return;
  guardandoAnim = true;
  try {
    const cache = await caches.open(CACHE_ANIM), faltan = new Set(await faltanPorGuardar(cache));
    const red = navigator.connection, ahorra = !todas && (red?.saveData || red?.type === 'cellular');
    const orden = [...new Set([...animImportantes(), ...(ahorra ? [] : faltan)])].filter((id) => faltan.has(id));
    for (const id of orden) {
      if (!navigator.onLine) break;
      const url = urlAnim(id), r = await fetch(url);
      if (r.status !== 200) continue;
      // sw.js ya la guarda al pasar por él; la primera vez que se abre la app aún no está en marcha.
      const datos = await r.blob();
      if (!await cache.match(url)) await cache.put(url, new Response(datos, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'video/mp4' } }));
      animGuardadas += 1; pintarAnimGuardadas();
    }
  } catch { /* sin conexión o sin sitio: se sigue otro día */ }
  guardandoAnim = false; pintarAnimGuardadas();
}
function textoAnimGuardadas() {
  const total = animDelCatalogo().length;
  if (animGuardadas == null) return 'Se guardan en el móvil para que funcionen sin cobertura.';
  if (animGuardadas >= total) return `Las ${total} están guardadas en el móvil. Funcionan sin cobertura ✓`;
  return `${guardandoAnim ? 'Guardando… ' : ''}${animGuardadas} de ${total} guardadas en el móvil.`;
}
function pintarAnimGuardadas() {
  const t = $('#anim-guardadas'); if (!t) return;
  t.textContent = textoAnimGuardadas();
  $('#boton-anim').hidden = guardandoAnim || animGuardadas >= animDelCatalogo().length;
}
addEventListener('online', () => { if (config) guardarAnimaciones(); });

// ---------- Botón «atrás» del móvil ----------
// Al abrir una pantalla encima (la capa) se añade un paso al historial. Así, el gesto o el botón
// de atrás del móvil hace lo mismo que la flecha ‹ de la pantalla, en vez de salir de la app.
// La app se encarga del scroll: si no, al volver el navegador te sube al principio de la lista.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
let atrasDelMovil = false, atrasPropio = false;
function capaAbierta() { const c = document.getElementById('capa'); return c && !c.hidden; }
// Las hojas, la rueda y el visor también cuentan: se pueden abrir sin capa debajo (por ejemplo, desde Inicio).
const algoAbierto = () => capaAbierta() || ['visor', 'rueda', 'hoja', 'dialogo'].some((id) => document.getElementById(id));
const vigilarAtras = new MutationObserver(() => {
  if (algoAbierto()) { if (!history.state?.capa) history.pushState({ capa: 1 }, ''); }
  else if (!atrasDelMovil && !atrasPropio && history.state?.capa) { atrasPropio = true; history.back(); }
});
vigilarAtras.observe(document.getElementById('capa'), { attributes: true, attributeFilter: ['hidden'] });
vigilarAtras.observe(document.body, { childList: true });
// Qué botón hace de «atrás» en cada pantalla.
const BOTON_ATRAS = ['.cabecera-capa button[data-accion]', '.foco-cab button[data-accion]', '.inf-cab button[data-accion]', '[data-accion="cerrar-fin"]', '.fin-prueba [data-accion="cerrar-informe-prueba"]', '.fin-prueba [data-accion="cerrar-mes"]', '.fin-prueba [data-accion="cerrar-aviso"]', '[data-accion="bienvenida-atras"]'].map((x) => `#capa ${x}`).join(', ');
window.addEventListener('popstate', () => {
  // Este paso lo quitamos nosotros al cerrar. Si ya se ha abierto otra pantalla, no hay que cerrarla.
  if (atrasPropio) {
    atrasPropio = false;
    if (algoAbierto() && !history.state?.capa) history.pushState({ capa: 1 }, '');
    return;
  }
  atrasDelMovil = true;
  try {
    if (document.getElementById('dialogo')) cerrarDialogo();
    else if (document.getElementById('visor')) cerrarVisor();
    else if (document.getElementById('rueda')) cerrarRueda();
    else if (document.getElementById('hoja')) cerrarHoja();
    else if (capaAbierta()) {
      document.querySelector(BOTON_ATRAS)?.click();
    }
  } finally { atrasDelMovil = false; }
  // Si después de volver sigue abierta una pantalla, vuelve a dejar el paso para el siguiente «atrás».
  if (algoAbierto() && !history.state?.capa) history.pushState({ capa: 1 }, '');
});

// ---------- Actualizar la pantalla sin rehacerla ----------
// En vez de borrar y volver a crear todo el HTML en cada toque, Idiomorph compara lo nuevo con lo que
// ya hay y cambia solo lo distinto. Así los vídeos no se recargan ni parpadean, el teclado no se
// cierra y el móvil trabaja mucho menos. El aspecto es el mismo.
const estadoAnim = (el) => ({ src: el.dataset.src, lista: el.classList.contains('lista'), cargando: el.classList.contains('cargando'), sin: el.classList.contains('sin-anim') });
function morfar(raiz, html) {
  Idiomorph.morph(raiz, html, {
    morphStyle: 'innerHTML',
    // No pisar lo que estás escribiendo. Solo con casillas de texto: si el foco está en un botón, su texto sí tiene
    // que cambiar (si no, el botón que acabas de tocar se queda con el texto de la pantalla anterior).
    ignoreActiveValue: /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || ''),
    callbacks: {
      // Una animación que ya cargó (o que falta) conserva ese estado si sigue siendo el mismo vídeo.
      beforeNodeMorphed(viejo, nuevo) {
        // El temporizador de descanso se pinta aparte (pintarDescanso): se deja como está para que no parpadee.
        if (viejo.id === 'zona-descanso') return false;
        if (viejo.nodeType === 1 && nuevo.nodeType === 1 && viejo.classList.contains('anim') && nuevo.classList?.contains('anim')) {
          const a = estadoAnim(viejo);
          if (a.src === nuevo.dataset.src) {
            if (a.lista) nuevo.classList.add('lista');
            if (a.cargando) nuevo.classList.add('cargando');
            if (a.sin) { nuevo.classList.add('sin-anim'); nuevo.querySelector('video, img')?.remove();
              nuevo.querySelector('.anim-cuerpo').innerHTML = viejo.querySelector('.anim-cuerpo').innerHTML; }
          }
        }
        return true;
      },
      // El src de los vídeos lo llevan cargarVideo y soltarVideo, no el HTML de la pantalla.
      beforeAttributeUpdated: (attr, el) => !(el.tagName === 'VIDEO' && (attr === 'src' || attr === 'preload')),
    },
  });
  revisarTodos(); // un vídeo que cambió de ejercicio vuelve a reproducirse si se ve
}

// ---------- Iconos de la barra ----------
const ICONOS = {
  camara: '<path d="M4 7.5H7.6L9.2 5H14.8L16.4 7.5H20V19H4Z"/><circle cx="12" cy="13" r="3.4"/>',
  papelera: '<path d="M4 7h16M9.5 7V4h5v3M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  ajustes: '<circle cx="12" cy="12" r="3.3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/><circle cx="12" cy="12" r="6.6"/>',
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
if (HIERRO) Object.assign(ICONOS, ICONOS_HIERRO);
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
  if (b && b.dataset.tab !== pestanaActual) transicion(() => { pestanaActual = b.dataset.tab; pintar(); window.scrollTo(0, 0); });
});

let diaPintado = '';
function pintar() {
  diaPintado = hoy();
  pintarBarra();
  const vistas = { inicio: vistaInicio, libre: vistaLibre, guiada: vistaGuiada, perfil: vistaPerfil };
  // En Rutinas y RIRMix las tarjetas ocupan todo el alto hasta la barra de abajo.
  morfar($('#pantalla'), (entreno ? `<button class="banner-entreno" data-accion="continuar-entreno">
      <span class="punto"></span><span class="crece">Entreno en curso<br><b>${esc(entreno.nombre)}</b></span><span>Continuar ›</span></button>` : '')
    + (vistas[pestanaActual] || vistaInicio)());
  // El asistente del plan guiado necesita su espacio normal, sin estirar tarjetas.
  $('#pantalla').classList.toggle('lleno', pestanaActual === 'libre' || (pestanaActual === 'guiada' && !asistente));
}

// ---------- Capa a pantalla completa ----------
function abrirCapa(html) {
  const c = $('#capa');
  // Capa nueva: se pinta de cero (con su animación de entrada). Capa ya abierta: solo se cambia lo distinto.
  if (c.hidden) c.innerHTML = `<div class="entra">${html}</div>`;
  else morfar(c, `<div>${html}</div>`);
  c.hidden = false; c.scrollTop = 0;
}
function cerrarCapa() { S?.cerrada(); $('#capa').hidden = true; $('#capa').innerHTML = ''; pintar(); }
// Transición suave entre pantallas donde el navegador lo permite (si no, cambia sin más).
function transicion(fn) {
  // Con movimiento reducido también: el CSS la deja en un fundido corto, sin desplazamientos.
  if (document.startViewTransition) document.startViewTransition(fn);
  else fn();
}
const cabecera = (titulo, accion = 'cerrar', textoBoton = '✕') =>
  `<div class="cabecera-capa"><button class="icono-btn" data-accion="${accion}" aria-label="Cerrar">${HIERRO ? flecha(textoBoton) : textoBoton}</button><h1>${esc(titulo)}</h1></div>`;

// ---------- Bienvenida ----------
let pasoBienvenida = 0;
let respuestas = {};
// «¿Vienes de otra app?» solo sale la primera vez, no al cambiar tus datos.
const preguntasDeAhora = () => config.preguntasBienvenida.filter((q) => q.tipo !== 'origen' || !estado.perfil);
function vistaBienvenida() {
  const preguntas = preguntasDeAhora();
  if (pasoBienvenida === 0) {
    return `<div style="text-align:center;padding-top:40px">
      <img src="iconos/logo.svg" alt="" width="96" height="96" style="border-radius:22px">
      <h1>${esc(textos.bienvenidaTitulo)}</h1>
      <div class="tarjeta" style="text-align:left"><h3>¿Qué es el RIR?</h3><p>${esc(textos.bienvenidaRIR)}</p></div>
      <p class="tenue">Te haremos ${preguntas.length} preguntas rápidas para adaptar la app.</p>
      <button class="principal ancho" data-accion="bienvenida-siguiente">Empezar</button></div>`;
  }
  const p = preguntas[pasoBienvenida - 1];
  if (p.tipo === 'nombre') {
    return `<p class="tenue">Pregunta ${pasoBienvenida} de ${preguntas.length}</p><h1>${esc(p.texto)}</h1>
      <label class="campo">Tu nombre<input id="resp-nombre" autocomplete="given-name" maxlength="40" value="${esc(respuestas.nombre ?? '')}"></label>
      <button class="principal ancho" data-accion="bienvenida-nombre">Siguiente</button>
      <p class="tenue" style="margin-top:10px">No hace falta correo ni contraseña. Tus datos se quedan en este móvil.</p>`;
  }
  if (p.tipo === 'cuenta') {
    return `<p class="tenue">Pregunta ${pasoBienvenida} de ${preguntas.length}</p><h1>${esc(p.texto)}</h1>
      ${camposCuenta(respuestas)}
      <p id="error" class="tenue" style="color:var(--ambar)"></p>
      <button class="principal ancho" data-accion="bienvenida-cuenta">Siguiente</button>
      <p class="tenue" style="margin-top:10px">${esc(textos.cuentaLocal)}</p>`;
  }
  if (p.tipo === 'origen') {
    return `<p class="tenue">Pregunta ${pasoBienvenida} de ${preguntas.length}</p><h1>${esc(p.texto)}</h1>
      <p class="tenue">Puedes traer tus entrenos de Hevy, Strong, Jefit, Fitbod y otras, y tener tu historial y tus récords desde el primer día. Te explicamos cómo, paso a paso.</p>
      <button class="ancho" style="margin-bottom:8px" data-accion="bienvenida-origen" data-si="1">Sí, quiero traer mi historial</button>
      <button class="ancho" style="margin-bottom:8px" data-accion="bienvenida-origen">No, empiezo de cero</button>
      <button class="mini" data-accion="bienvenida-atras">Atrás</button>`;
  }
  const control = p.tipo === 'opciones'
    ? p.opciones.map((o) => `<button class="ancho" style="margin-bottom:8px;${respuestas[p.id] === o ? 'background:var(--coral)' : ''}" data-accion="bienvenida-opcion" data-valor="${esc(o)}">${esc(o)}</button>`).join('')
    : `<div class="fila"><input id="resp" type="number" inputmode="numeric" min="${p.min}" max="${p.max}" value="${esc(respuestas[p.id] ?? '')}"><span class="tenue">${esc(p.unidad || '')}</span></div>
       <button class="principal ancho" style="margin-top:14px" data-accion="bienvenida-numero">Siguiente</button>`;
  return `<p class="tenue">Pregunta ${pasoBienvenida} de ${preguntas.length}</p><h1>${esc(p.texto)}</h1>${control}
    <p id="error" class="tenue" style="color:var(--ambar)"></p>
    ${pasoBienvenida > 1 ? '<button class="mini" data-accion="bienvenida-atras">Atrás</button>' : ''}
    ${estado.perfil ? '<button class="mini" data-accion="cerrar">Cancelar</button>' : ''}`;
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
  if (usuario && !/^[a-z0-9._]{3,20}$/.test(usuario)) return { error: 'El usuario debe tener de 3 a 20 letras, números, puntos o guiones bajos, sin espacios.' };
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) return { error: 'Revisa el correo electrónico.' };
  return { nombre, usuario, correo };
}
function avanzarBienvenida() {
  pasoBienvenida++;
  if (pasoBienvenida > preguntasDeAhora().length) {
    estado.perfil = { ...respuestas, creado: estado.perfil?.creado || hoy() };
    // Quien empieza de cero aprende el RIR con palabras; luego la app le propone pasar a números.
    if (!estado.historial.length) estado.rirPalabras = /empiezo/i.test(respuestas.experiencia || '');
    guardar(); cerrarCapa();
  } else abrirCapa(vistaBienvenida());
}

// ---------- Inicio ----------
// Fila de la semana (L-D) con un punto rojo en los días entrenados, y la racha de semanas cumpliendo el objetivo.
// Tus rutinas, de la que hace más que no haces a la más reciente.
const rutinasPorTocar = () => {
  const ultima = (r) => [...estado.historial].reverse().find((h) => h.nombre === r.nombre || h.combina?.includes(r.nombre))?.fecha || '';
  return (estado.rutinasLibres || []).filter((r) => r.ejercicios.length).sort((a, b) => ultima(a).localeCompare(ultima(b)));
};
// La semana flexible: si ya no te caben los entrenos que faltan, propone juntar lo importante de los pendientes.
function planCombinado(faltan) {
  const rs = rutinasPorTocar().slice(0, Math.min(3, faltan));
  if (rs.length < 2) return null;
  const porRutina = rs.length > 2 ? 2 : 3, si = [], no = [];
  for (const r of rs) {
    const zonas = new Set(); let n = 0;
    // Los primeros de la rutina son los que más te importan; cada uno tiene que aportar algún músculo principal nuevo.
    for (const id of r.ejercicios) {
      const ej = ejercicio(id); if (!ej) continue;
      const zs = [...zonasEjercicio(ej).principales];
      if (n < porRutina && zs.some((z) => !zonas.has(z)) && !si.includes(id)) { si.push(id); zs.forEach((z) => zonas.add(z)); n++; } else if (!si.includes(id)) no.push(id);
    }
  }
  return { rs, si, no };
}
function semanaFlexible(objetivo, hechos) {
  if (entreno || !objetivo) return '';
  const hechoHoy = estado.historial.some((h) => h.fecha === hoy()), dia = (new Date(`${hoy()}T12:00`).getDay() + 6) % 7; // lunes = 0
  const dias = 7 - dia - (hechoHoy ? 1 : 0), faltan = objetivo - hechos;
  if (dias < 1 || faltan <= dias || faltan < 2 || !planCombinado(faltan)) return '';
  return `<button class="tarjeta fila tocable ancho" data-accion="semana-flexible" data-n="${faltan}"><span class="crece"><b>Te faltan ${faltan} entrenos y ${dias === 1 ? 'queda 1 día' : `quedan ${dias} días`}</b><br><span class="tenue">Junta lo importante en uno</span></span><span>›</span></button>`;
}
function hojaSemana(faltan) {
  const p = planCombinado(faltan), nom = (ids) => ids.map((id) => esc(ejercicio(id).nombre)).join(', ');
  abrirHoja(`<p class="rueda-titulo">Un entreno en vez de ${p.rs.length}</p>
    <p class="tenue" style="text-align:center;margin:0">${p.rs.map((r) => esc(r.nombre)).join(' + ')}</p>
    <p><b>Haces (${p.si.length}):</b> ${nom(p.si)}.</p>${p.no.length ? `<p class="tenue"><b>Se quedan fuera (${p.no.length}):</b> ${nom(p.no)}. Vuelven la semana que viene.</p>` : ''}
    <button class="principal ancho" data-accion="empezar-combinado" data-n="${faltan}">Empezar</button><button class="ancho" data-accion="cerrar-hoja">Ahora no</button>`);
}
function avisoVuelta() {
  const v = vueltaDe(estado.historial.at(-1)?.fecha);
  return v && !entreno ? `<div class="tarjeta"><h3>${T('De vuelta', '¡Qué bien verte otra vez!')}</h3><p class="tenue" style="margin:0">Llevas ${v.dias} días sin entrenar. Hoy te propongo un ${Math.round((1 - v.factor) * 100)} % menos de peso: lo que tenías suele volver mucho más rápido de lo que costó.</p></div>` : '';
}
// «Hoy toca»: la rutina que hace más que no haces (o una que nunca has hecho), lista para empezar.
function hoyToca() {
  if (entreno) return ''; // ya sale el aviso de «Entreno en curso» arriba
  const r = rutinasPorTocar()[0];
  if (!r) return '';
  const ultima = (x) => [...estado.historial].reverse().find((h) => h.nombre === x.nombre || h.combina?.includes(x.nombre))?.fecha || '';
  const f = ultima(r), dias = f ? Math.round((Date.parse(hoy()) - Date.parse(f)) / 864e5) : null;
  const hace = dias == null ? 'nunca la has hecho' : dias === 0 ? 'la hiciste hoy' : dias === 1 ? 'última vez ayer' : `última vez hace ${dias} días`;
  return `<div class="tarjeta hoy-toca"><p class="hoy-pre">Hoy toca</p><div class="fila"><div class="crece"><h2${HIERRO ? ` style="--n:${Math.max(4, ...r.nombre.split(' ').map((x) => x.length))}"` : ''}>${esc(r.nombre)}</h2>
    <p class="tenue">${plural(r.ejercicios.length, 'ejercicio', 'ejercicios')} · ${hace}</p></div>${HIERRO ? discos(r.ejercicios.length) : ''}
    <button class="principal" data-accion="empezar-libre" data-id="${r.id}">Comenzar</button></div></div>`;
}
// Semanas seguidas cumpliendo el objetivo (la actual cuenta si ya está cumplida).
function rachaSemanas() {
  if (!Number(estado.perfil?.diasSemana)) return 0;
  const porSemana = {};
  for (const h of estado.historial) { const l = lunesDe(h.fecha); (porSemana[l] = porSemana[l] || new Set()).add(h.fecha); }
  const cumple = (l) => (porSemana[l]?.size || 0) >= objetivoSemana(l);
  const lunes = lunesDe(hoy()), d = new Date(`${lunes}T12:00`);
  if (!cumple(lunes)) d.setDate(d.getDate() - 7); // la semana actual aún no ha terminado
  let racha = 0;
  while (cumple(iso(d))) { racha++; d.setDate(d.getDate() - 7); }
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
    const f = iso(d);
    return `<div class="dia${dias.has(f) ? ' hecho' : ''}${f === hoy() ? ' hoy' : ''}"><span>${letra}</span><b>${d.getDate()}</b><i></i></div>`;
  }).join('');
  const objetivo = objetivoSemana(lunes), modoM = mantenerEn(hoy());
  const racha = rachaSemanas();
  const hechos = [...dias].filter((f) => f >= lunes).length;
  return `<div class="tarjeta semana-inicio">
    <div class="fila"><h3 class="crece">Esta semana</h3>${objetivo ? `<span class="tenue">${hechos} de ${objetivo}</span>` : ''}</div>
    <div class="semana-dias">${fila}</div>
    ${racha ? `<p class="racha">${ico('fuego')} ${racha === 1 ? '1 semana' : `${racha} semanas`} cumpliendo tu objetivo</p>` : ''}
    ${modoM ? `<div class="fila modo-m"><span class="crece"><b>Modo mantener</b> hasta el ${fechaCorta(modoM.hasta)}</span><button class="mini" data-accion="fin-mantener">Salir</button></div>`
      : estado.historial.length ? '<button class="enlace-mini" data-accion="mantener">¿Semanas complicadas? Modo mantener</button>' : ''}
  </div>${semanaFlexible(objetivo, hechos)}`;
}
// Título de Inicio con flecha: aquí solo sale un resumen y la flecha abre la lista entera.
const tituloMas = (titulo, accion, ayuda) => (accion ? `<h2 class="tit-mas"><button data-accion="${accion}" aria-label="${titulo}. ${ayuda}">${titulo}<span aria-hidden="true">›</span></button></h2>` : `<h2>${titulo}</h2>`);
// Los ejercicios que has hecho, primero los de los últimos entrenos.
const ejerciciosHechos = () => [...new Set([...estado.historial].reverse().flatMap((h) => h.ejercicios.map((e) => e.id)))].map(ejercicio).filter(Boolean);
const filaProgresion = (e) => `<div class="tarjeta fila" data-accion="progresion" data-id="${esc(e.id)}" style="cursor:pointer" role="button">${anim(e.id)}<div class="crece"><h3>${esc(e.nombre)}</h3><p class="tenue">Récords, gráfica e historial</p></div><span>›</span></div>`;
let buscaProgresion = '';
function vistaProgresiones() {
  const palabras = palabrasBusqueda(buscaProgresion), hechos = ejerciciosHechos(), l = hechos.filter((e) => textosBusqueda(e).some((t) => palabras.every((x) => t.includes(` ${x}`))));
  return `${cabecera('Tu progresión', 'cerrar', '‹')}
    <input id="buscar-progresion" type="search" placeholder="Buscar entre ${plural(hechos.length, 'ejercicio', 'ejercicios')}" aria-label="Buscar ejercicio" value="${esc(buscaProgresion)}">
    <div id="lista-progresion">${l.map(filaProgresion).join('') || '<div class="vacio">No has hecho ningún ejercicio con ese nombre.</div>'}</div>`;
}

function vistaInicio() {
  const ultimos = estado.historial.map((h, i) => [h, i]).reverse().slice(0, 3);
  const hechos = ejerciciosHechos();
  if (S.enAmigos()) return `${S.selector()}${S.vista()}`;
  return `${S.selector()}<h1>Hola${estado.perfil?.nombre ? `, ${esc(estado.perfil.nombre.split(' ')[0])}` : ''}</h1>
    ${avisoVuelta()}
    ${hoyToca()}
    ${entreno ? '' : `<button class="tarjeta entreno-vacio" data-accion="entreno-vacio">
      <span class="vacio-mas">＋</span><span class="crece"><b>Empezar entrenamiento vacío</b><small>Sin rutina: añade los ejercicios que quieras${HIERRO ? '' : ' sobre la marcha'}</small></span><span class="flecha">›</span></button>`}
    ${entrenosSinCopia() >= 10 ? `<button class="tarjeta fila tocable ancho" data-accion="ir-copia">${HIERRO ? `<span class="vacio-mas">${ico('copia')}</span>` : ''}<span class="crece"><b>Guarda una copia de tus entrenos</b><br><span class="tenue">Tienes ${entrenosSinCopia()} sin guardar fuera de este móvil</span></span><span>›</span></button>` : ''}
    ${semanaInicio()}
    ${informeMesNuevo() ? `<button class="tarjeta fila tocable ancho informe-entrada" data-accion="abrir-informe-mes"><span class="crece"><b>Ya está tu informe de ${esc(nombreMes(mesAnterior()))}</b><br><span class="tenue">Qué sube, qué cuesta y qué probar</span></span><span>›</span></button>` : ''}
    ${tarjetaInformeSemana()}
    <div class="tarjeta"><h3>Tu plan: ${nombrePlan()}</h3>
      <p class="tenue">${plural(estado.historial.length, 'entreno registrado', 'entrenos registrados')}.</p>
      <div class="fila"><button class="principal crece" data-accion="ir" data-tab="guiada">RIRMix</button>
      <button class="crece" data-accion="ir" data-tab="libre">Rutinas</button></div></div>
    ${tituloMas('Últimos entrenos', estado.historial.length > ultimos.length && 'historial', 'Ver todos tus entrenos')}
    ${ultimos.length ? ultimos.map(([h, i]) => tarjetaUltimo(h, i)).join('')
      : `<div class="vacio">${esc(textos.inicioSinEntrenos)}</div>
        <button class="tarjeta fila tocable ancho" data-accion="guia-importar"><span class="crece"><b>¿Vienes de otra app?</b><br><span class="tenue">Trae tu historial de Hevy, Strong y otras</span></span><span>›</span></button>`}
    ${hechos.length ? tituloMas('Tu progresión', hechos.length > 2 && 'progresiones', 'Ver la progresión de todos tus ejercicios') + hechos.slice(0, 2).map(filaProgresion).join('') : ''}`;
}

// Fotos y vídeos de los entrenos, y recuadros que comparten Inicio y Amigos.
let encuadres = {}; // a qué altura empieza el cuerpo en cada animación (herramientas/encuadre.py)
const medios = crearMedios({
  alLlegar: (id, url) => document.querySelectorAll(`[data-medio="${id}"]`).forEach((el) => { el.removeAttribute('data-medio'); if (el.tagName === 'VIDEO') { el.dataset.src = url; revisarVideo(el); } else el.src = url; }),
  alFaltar: () => { if (finEntreno) repintarMedio('fin'); else if (detalle && !detalle.ed) repintarMedio('detalle'); else pintarConScroll(); },
});
const K = crearTarjetas({ esc, plural, kg: (v) => kg(v), modoReg: (id) => modoReg(id), miles: (v) => miles(v), zonaRIR: (r) => zonaRIR(r), medios, anim, encuadre: (id) => encuadres[id] ?? 20 });

// ---------- Historial: ver, corregir y borrar entrenos ----------
// Recuadro de un entreno tuyo, en Inicio y en «Todos tus entrenos»: portada con tu ejercicio estrella (el de tu mejor serie) o con tu foto, cifras y los dos primeros ejercicios.
const localSerie = (id, s) => (modoReg(id) === 'peso' && num(s.peso) > 0 ? num(s.reps) > 0 ? unoRM(num(s.peso), num(s.reps), s.rir) : 0 : 0);
const mejorSerie = (e) => e.series.reduce((m, s) => (!m || localSerie(e.id, s) > localSerie(e.id, m) || (localSerie(e.id, s) === localSerie(e.id, m) && num(s.reps) > num(m.reps)) ? s : m), null);
const estrella = (ejercicios) => ejercicios.reduce((m, e) => { const s = mejorSerie(e), v = s ? localSerie(e.id, s) : 0; return !m || v > m.v ? { id: e.id, v } : m; }, null)?.id;
const serieCorta = (id, s) => { const modo = modoReg(id); return !s ? '' : modo === 'peso' || num(s.peso) > 0 ? `${kg(num(s.peso))} kg × ${num(s.reps)}${modo === 'tiempo' ? ' s' : ''}` : `${num(s.reps)} ${modo === 'tiempo' ? 's' : 'reps'}`; };
function tarjetaUltimo(h, i) {
  const foto = K.medio(h.medio), id = estrella(h.ejercicios), vol = volumenDe(h), records = numRecords(h, i), l = h.ejercicios.slice(0, 2);
  return `<div class="ent tocable" data-accion="ver-entreno" data-h="${i}" role="button">
    <div class="ent-cab${foto ? ' con-foto' : ''}">${foto || (id ? K.escena(id) : '')}<div class="ent-tit"><span>${fechaCorta(h.fecha)}</span><h3>${esc(h.nombre)}</h3></div></div>
    <div class="ent-in">${K.cifras([h.duracionMin ? ['Tiempo', duracionTxt(h.duracionSeg || h.duracionMin * 60)] : null, vol > 0 ? ['Volumen', `${miles(vol)} kg`] : ['Series', h.ejercicios.reduce((n, e) => n + e.series.length, 0)], ['Récords', records, records > 0]])}
      <div class="ent-ejs">${l.map((e) => K.filaEj(K.quieta(anim(e.id, false, false)), ejercicio(e.id)?.nombre || 'Ejercicio borrado', e.series.length, serieCorta(e.id, mejorSerie(e)))).join('')}${K.verMas(h.ejercicios.length - l.length)}</div></div></div>`;
}
// Récords que batió un entreno con lo que había antes de él. Se recuerda hasta el siguiente guardado.
let recordsVistos = new WeakMap();
function numRecords(h, i) {
  if (!recordsVistos.has(h)) recordsVistos.set(h, recordsDelEntreno(h.ejercicios, estado.historial.slice(0, i)).length);
  return recordsVistos.get(h);
}

// ---------- Foto o vídeo de un entreno ----------
// Lo que sale al terminar y al abrir un entreno. «cual» es 'fin' o 'detalle'.
const entrenoDe = (cual) => (cual === 'fin' ? finEntreno?.h : detalle && estado.historial[detalle.i]);
function bloqueMedio(h, cual) {
  const m = K.medio(h.medio, { mandos: true }), elegir = (dentro, clase) => `<label class="${clase}" role="button">${dentro}<input type="file" class="oculto-accesible" data-medio-de="${cual}" accept="image/*,video/*"></label>`;
  return m ? `<div class="medio-caja">${m}</div><div class="fila medio-botones">${elegir('Cambiar', 'boton crece')}<button class="crece" data-accion="quitar-medio" data-cual="${cual}">Quitar</button></div>`
    : elegir(`${ico('camara')}<span><b>Añadir foto o vídeo</b><small>Se queda en tu móvil. Vídeos de hasta ${SEGUNDOS_VIDEO} segundos</small></span>`, 'medio-anadir');
}
function repintarMedio(cual) {
  if (cual === 'fin' ? !finEntreno : !detalle) { pintarConScroll(); return; }
  const y = $('#capa').scrollTop; abrirCapa(cual === 'fin' ? vistaFinEntreno() : vistaDetalle()); $('#capa').scrollTop = y;
}
async function ponerMedio(archivo, cual) {
  const h = entrenoDe(cual); if (!h) return;
  let id;
  try {
    const m = await prepararMedio(archivo);
    try { id = await medios.guardar(m.blob); } catch { avisar('No cabe en este móvil', 'Libera algo de espacio y vuelve a intentarlo.'); return; }
    if (!estado.historial.includes(h)) { medios.borrar(id); return; }
    const antes = h.medio; h.medio = { id, tipo: m.tipo };
    if (!await guardar()) { h.medio = antes; if (!antes) delete h.medio; medios.borrar(id); return; }
    if (antes) medios.borrar(antes.id);
    if (entrenoDe(cual) === h) repintarMedio(cual);
  } catch (e) { avisar(e.titulo || 'No he podido leer ese archivo', e.texto || 'Prueba con otro.'); }
}

let verHasta = 15, detalle = null, borrado = null; // detalle: { i, ed } (ed: copia que se está corrigiendo)
function vistaHistorial() {
  const orden = estado.historial.map((h, i) => ({ h, i })).sort((a, b) => b.h.fecha.localeCompare(a.h.fecha) || b.i - a.i);
  let mes = '';
  return `${cabecera('Todos tus entrenos', 'cerrar', '‹')}
    ${borrado ? '<div class="tarjeta fila"><span class="crece">Entreno borrado.</span><button class="mini principal" data-accion="deshacer-borrado">Deshacer</button></div>' : ''}
    ${orden.slice(0, verHasta).map(({ h, i }) => {
      const m = new Date(`${h.fecha}T12:00`).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }), cab = m !== mes ? `<h2 class="capitalizar">${m}</h2>` : '';
      mes = m; return cab + tarjetaUltimo(h, i);
    }).join('') || `<div class="vacio">${esc(textos.inicioSinEntrenos)}</div>`}
    ${orden.length > verHasta ? '<button class="ancho" data-accion="mas-historial">Ver más</button>' : ''}`;
}
function vistaDetalle() {
  const { i, ed } = detalle, h = ed || estado.historial[i];
  return `${cabecera(h.nombre, ed ? 'cancelar-edicion' : 'volver-historial', ed ? '✕' : '‹')}
    <p class="tenue capitalizar">${esc(fechaLarga(h.fecha))}${h.duracionMin ? ` · ${h.duracionMin} min` : ''}</p>
    ${ed ? `<label class="campo">Nombre<input id="det-nombre" maxlength="40" value="${esc(h.nombre)}"></label><label class="campo">Día<input id="det-fecha" type="date" max="${hoy()}" value="${h.fecha}"></label>` : `${bloqueMedio(h, 'detalle')}${huellaRIR(h.ejercicios.flatMap((e) => e.series), true)}`}
    ${h.ejercicios.map((e, k) => { const modo = modoReg(e.id);
      if (!ed) return K.hecho({ id: e.id, nombre: ejercicio(e.id)?.nombre || 'Ejercicio borrado', animacion: anim(e.id), series: e.series, mejor: mejorSerie(e), abrir: ejercicio(e.id) ? `data-accion="ej-de-entreno" data-id="${esc(e.id)}"` : '' });
      return `<div class="tarjeta"><h3>${esc(ejercicio(e.id)?.nombre || e.id)}</h3>
        <table class="series historial"><tr><th>Serie</th><th>${COLUMNA_PESO[modo]}</th><th>${modo === 'tiempo' ? 'Seg' : 'Reps'}</th><th>RIR</th><th></th></tr>
        ${e.series.map((x, j) => `<tr><td>${j + 1}</td>${['peso', 'reps', 'rir'].map((c) => `<td><input inputmode="decimal" data-det="${c}" data-k="${k}" data-j="${j}" value="${vacio(x[c]) ? '' : esc(String(x[c]).replace('.', ','))}" aria-label="${{ peso: 'Peso', reps: 'Repeticiones', rir: 'RIR' }[c]}"></td>`).join('')}<td><button class="icono-btn" data-accion="det-quitar" data-k="${k}" data-j="${j}" aria-label="Quitar serie">✕</button></td></tr>`).join('')}</table></div>`; }).join('')}
    ${ed ? `<p id="error" class="tenue" style="color:var(--ambar)"></p><button class="principal ancho" data-accion="guardar-edicion">Guardar cambios</button>`
      : `${S.activo() ? `<button class="ancho principal" style="margin-bottom:10px" data-accion="publicar-entreno">Publicar en Amigos</button>` : ''}<button class="ancho" data-accion="editar-entreno">Corregir este entreno</button><button class="ancho peligro" style="margin-top:10px" data-accion="borrar-entreno">Borrar entreno</button>`}`;
}

// ---------- Copia de seguridad ----------
const entrenosSinCopia = () => estado.historial.length - (estado.copia?.entrenos || 0);
async function descargarCopia() {
  const { copia, ...datos } = estado;
  const archivo = new File([JSON.stringify({ app: 'rirmix', formato: 1, fecha: hoy(), estado: datos })], `rirmix-copia-${hoy()}.json`, { type: 'application/json' });
  if (!await bajarArchivo(archivo)) return;
  estado.copia = { fecha: hoy(), entrenos: estado.historial.length }; guardar(); pintarConScroll(); S.refrescar();
}
// Todos tus entrenos en una tabla (CSV) para abrirla en Excel o en otra app. Es tuya con cualquier plan.
function descargarCSV() {
  const celda = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`, n = (v) => String(v).replace('.', ',');
  const fila = (h, id, j, x, tipo) => [h.fecha, celda(h.nombre), celda(ejercicio(id)?.nombre || id), j, n(num(x.peso)), num(x.reps), vacio(x.rir) ? '' : n(num(x.rir)), tipo].join(';');
  const filas = estado.historial.flatMap((h) => [...(h.cal || []).map((x, j) => fila(h, x.id, j + 1, x, 'Calentamiento')), ...h.ejercicios.flatMap((e) => e.series.map((x, j) => fila(h, e.id, j + 1, x, 'Trabajo')))]);
  bajarArchivo(new File([`\ufeffFecha;Entreno;Ejercicio;Serie;Peso (kg);Repeticiones o segundos;RIR;Tipo\r\n${filas.join('\r\n')}\r\n`], `rirmix-entrenos-${hoy()}.csv`, { type: 'text/csv' }));
}
async function bajarArchivo(archivo) {
  // En el iPhone la descarga directa falla en la app instalada: se usa la hoja de compartir (Guardar en Archivos).
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo] }); } catch { return false; }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(archivo); a.download = archivo.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return true;
}
// Lee una copia y se queda solo con lo que la app entiende, para que un archivo roto o cambiado no la estropee.
function leerCopia(texto) {
  const c = JSON.parse(texto), e = c?.estado;
  if (c?.app !== 'rirmix' || !e || !Array.isArray(e.historial)) throw new Error('No es una copia de RIRMix');
  const esFecha = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v), cero = (v) => Math.max(0, num(v)), idBien = (v) => (/^[\w-]{1,60}$/.test(v) ? v : uid());
  const historial = e.historial.filter((h) => /^\d{4}-\d{2}-\d{2}$/.test(h?.fecha) && Array.isArray(h.ejercicios)).map((h) => ({
    ...(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(h.id) ? { id: h.id } : {}), fecha: h.fecha, nombre: String(h.nombre || 'Entreno').slice(0, 60), duracionMin: cero(h.duracionMin), duracionSeg: cero(h.duracionSeg),
    ...(h.importado ? { importado: true } : {}), ...(/^[\w-]{1,60}$/.test(h.medio?.id) && ['foto', 'video'].includes(h.medio.tipo) ? { medio: { id: h.medio.id, tipo: h.medio.tipo } } : {}), ...(h.valoracion ? { valoracion: String(h.valoracion) } : {}), ...(Array.isArray(h.combina) ? { combina: h.combina.map(String) } : {}),
    ...(Array.isArray(h.cal) ? { cal: h.cal.filter((x) => /^[\w-]{1,80}$/.test(x?.id)).map((x) => ({ id: x.id, peso: cero(x.peso), reps: cero(x.reps) })) } : {}),
    ejercicios: h.ejercicios.filter((x) => /^[\w-]{1,80}$/.test(x?.id) && Array.isArray(x.series)).map((x) => ({ id: x.id,
      series: x.series.map((s) => ({ peso: cero(s.peso), reps: cero(s.reps), rir: vacio(s.rir) ? null : cero(s.rir), ...(Number(s.t) ? { t: Number(s.t) } : {}), ...(s.aprox ? { aprox: true } : {}) })) })),
  }));
  const misEjercicios = (Array.isArray(e.misEjercicios) ? e.misEjercicios : []).filter((x) => /^mio-[a-z0-9]{1,20}$/.test(x?.id)).map(miEjercicio);
  const conocido = (id) => (esPropio(id) ? misEjercicios.some((x) => x.id === id) : ejercicio(id));
  const perfil = e.perfil && typeof e.perfil === 'object' ? { ...e.perfil } : null;
  if (perfil?.foto && !/^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(perfil.foto)) delete perfil.foto;
  const ajustesSocial = Object.fromEntries(Object.entries(e.social?.ajustes || {}).filter(([k, v]) => /^[a-z_]{3,20}$/.test(k) && typeof v === 'boolean'));
  return { perfil, social: { ajustes: ajustesSocial, ...(e.social?.alTerminar === 'yo' ? { alTerminar: 'yo' } : {}) }, pro: !!e.pro, sinLimites: !!e.sinLimites, sinSonido: !!e.sinSonido, rirPalabras: !!e.rirPalabras, sinApuesta: !!e.sinApuesta, huboRecord: !!e.huboRecord, historial, misEjercicios,
    rutinasLibres: (Array.isArray(e.rutinasLibres) ? e.rutinasLibres : []).map((r) => ({ id: idBien(r.id), nombre: String(r.nombre || 'Rutina').slice(0, 60), ejercicios: (r.ejercicios || []).filter(conocido) })),
    logros: Object.fromEntries(Object.entries(e.logros || {}).filter(([k]) => LOGROS.some((l) => l.id === k))),
    descansos: Object.fromEntries(Object.entries(e.descansos || {}).filter(([id]) => conocido(id)).map(([id, v]) => [id, cero(v)])),
    notasEj: Object.fromEntries(Object.entries(e.notasEj || {}).filter(([id]) => conocido(id)).map(([id, v]) => [id, String(v).slice(0, 200)])),
    precisionRIR: (Array.isArray(e.precisionRIR) ? e.precisionRIR : []).map((x) => ({ fecha: String(x.fecha), id: String(x.id), dicho: num(x.dicho), real: num(x.real), peso: num(x.peso), ...(x.v === 2 ? { v: 2 } : {}) })),
    ...(e.planGuiado && rutinaGuiada(e.planGuiado.rutinaId) ? { planGuiado: e.planGuiado } : {}), informeVisto: String(e.informeVisto || ''),
    ...(esFecha(e.prueba?.inicio) ? { prueba: { inicio: e.prueba.inicio, vista: !!e.prueba.vista } } : {}), ...(esFecha(e.sinAvisoRemix) ? { sinAvisoRemix: e.sinAvisoRemix } : {}),
    ...(esFecha(e.mesRemix) ? { mesRemix: e.mesRemix } : {}), avisosRemix: (Array.isArray(e.avisosRemix) ? e.avisosRemix : []).filter((a) => esFecha(a?.fecha) && /^[\w-]{1,80}$/.test(a.id)).map(({ fecha, id }) => ({ fecha, id })),
    pruebas4: (Array.isArray(e.pruebas4) ? e.pruebas4 : []).filter((p) => esFecha(p?.inicio) && esFecha(p.fin) && conocido(p.ej)).map((p) => ({ ej: p.ej, k: String(p.k).slice(0, 20), t: String(p.t).slice(0, 80), a: String(p.a).slice(0, 200), inicio: p.inicio, fin: p.fin,
      base: { series: cero(p.base?.series), reps: cero(p.base?.reps) }, ...(esFecha(p.cerrada) ? { cerrada: p.cerrada, resultado: String(p.resultado || '').slice(0, 60) } : {}) })),
    mantener: (Array.isArray(e.mantener) ? e.mantener : []).filter((p) => /^\d{4}-\d{2}-\d{2}$/.test(p?.desde) && /^\d{4}-\d{2}-\d{2}$/.test(p?.hasta)).map(({ desde, hasta }) => ({ desde, hasta })) };
}
let copiaLeida = null, importe = null; // importe: { entrenos, mapa: { nombre: id | '' }, cerca: { nombre: [ids] }, unidad }
// Guía para sacar el historial de cada app y abrirlo aquí.
const botonCSV = () => `<label class="boton principal ancho" style="display:block;text-align:center;box-sizing:border-box">Abrir mi archivo<input type="file" id="archivo-csv" accept=".csv,.txt,text/csv,text/plain,text/comma-separated-values,application/csv,application/vnd.ms-excel" hidden></label>`;
const correoDatos = (g) => `mailto:${g.correo}?subject=${encodeURIComponent('Solicitud de mis datos de entrenamiento')}&body=${encodeURIComponent(`Hola:\n\nTengo una cuenta en ${g.app} con este correo. En virtud de los artículos 15 y 20 del Reglamento General de Protección de Datos, os pido una copia de todo mi historial de entrenamientos (fecha, ejercicio, peso, repeticiones y RPE de cada serie) en un formato que se pueda leer con otra aplicación, a ser posible CSV.\n\nGracias.`)}`;
// Desde dónde se abrió: 'ajustes' (al cerrar se vuelve allí), 'bienvenida' o null.
let guiaDesde = null;
const cerrarGuia = () => { if (guiaDesde === 'ajustes') { pintar(); S.volverAqui(); } else cerrarCapa(); };
function vistaGuiaImportar() {
  return `${cabecera('Traer mi historial', 'cerrar-guia')}
    <p class="tenue">Saca tus entrenos de la app que usabas y ábrelos aquí. Tendrás tu historial, tus récords y tu análisis desde el primer día.</p>
    <h2>1. Saca el archivo</h2>
    ${GUIAS.map((g) => `<details class="tarjeta guia-app" name="guia"><summary>${esc(g.app)}</summary>
      <ol>${g.pasos.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>${g.nota ? `<p class="tenue nota">${esc(g.nota)}</p>` : ''}
      ${g.correo ? `<a class="boton ancho" href="${esc(correoDatos(g))}">Pedir mis datos por correo</a>` : ''}</details>`).join('')}
    <h2>2. Ábrelo en RIRMix</h2>
    <p class="tenue">Vuelve aquí con el archivo guardado en el móvil, pulsa el botón y elígelo.</p>
    ${botonCSV()}
    <p class="tenue nota">El archivo se lee en tu móvil y no se envía a ningún sitio.</p>
    <h2>3. Revisa y listo</h2>
    <p class="tenue">Verás los entrenos que hemos encontrado y con qué ejercicio de RIRMix casa cada uno. Si alguno no está claro, lo eliges tú. Después pulsa «Traer entrenos» y se guardan en tu historial.</p>
    ${guiaDesde === 'bienvenida' ? '<button class="ancho" data-accion="cerrar-guia">Lo haré más tarde</button><p class="tenue nota">Tienes esta guía siempre en Perfil › Ajustes › Traer mi historial.</p>' : ''}`;
}
function vistaImportar() {
  const { entrenos, mapa, unidad } = importe, nombres = Object.keys(mapa), listos = nombres.filter((n) => mapa[n]).length;
  // Un ejercicio que aún espera su vídeo solo sale aquí si el archivo lo trae.
  const opciones = [...catalogo.ejercicios, ...catalogo.enEspera.filter((e) => Object.values(importe.inicial).includes(e.id))].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const opcion = (e, n) => `<option value="${e.id}" ${mapa[n] === e.id ? 'selected' : ''}>${esc(e.nombre)}</option>`;
  const fila = (n) => `<label class="campo">${esc(n)}<select data-importa="${esc(n)}"><option value="">No traer</option>${importe.cerca[n]?.length ? `<optgroup label="Se parecen">${importe.cerca[n].map((id) => opcion(ejercicio(id), n)).join('')}</optgroup><optgroup label="Todos">` : ''}${opciones.filter((e) => !importe.cerca[n]?.includes(e.id)).map((e) => opcion(e, n)).join('')}${importe.cerca[n]?.length ? '</optgroup>' : ''}</select></label>`;
  const dudas = importe.orden.filter((n) => !importe.inicial[n]), claros = importe.orden.filter((n) => importe.inicial[n]);
  return `${cabecera('Traer mis entrenos')}
    <p class="tenue">He encontrado <b>${plural(entrenos.length, 'entreno', 'entrenos')}</b> y ${plural(nombres.length, 'ejercicio', 'ejercicios')}. ${listos} ya tienen pareja en RIRMix.</p>
    ${unidad === 'duda' ? `<label class="campo">¿En qué unidad están los pesos?<select id="importa-unidad"><option value="kg">Kilos</option><option value="lb">Libras</option></select></label>` : ''}
    ${dudas.length ? `<div class="tarjeta"><h3>Sin pareja clara</h3><p class="tenue">Elige el que corresponda o déjalos fuera.</p>${dudas.map(fila).join('')}</div>` : ''}
    ${claros.length ? `<details class="tarjeta"><summary>Revisar los ${claros.length} que he emparejado</summary>${claros.map(fila).join('')}</details>` : ''}
    <button class="principal ancho" data-accion="importar">Traer entrenos</button>
    <p class="tenue nota">Se suman a los que ya tienes. Si un entreno ya estaba, no se repite. Si ahora dejas fuera un ejercicio, puedes volver a abrir el archivo y añadirlo.</p>`;
}
async function importar() {
  const f = $('#importa-unidad')?.value === 'lb' ? 0.45359237 : 1;
  document.querySelectorAll('[data-importa]').forEach((x) => { importe.mapa[x.dataset.importa] = x.value; });
  const antes = [...estado.historial], ya = {}; // entrenos que ya estaban, por día y nombre
  for (const h of antes) (ya[`${h.fecha}|${h.nombre}`] ||= []).push(h);
  let nuevos = 0, ampliados = 0, series = 0;
  for (const w of importe.entrenos) {
    const previos = ya[`${w.fecha}|${w.nombre}`];
    if (previos && !previos.some((h) => h.importado)) continue; // apuntado en RIRMix: no se toca
    const ejercicios = [];
    for (const e of w.ejercicios) {
      const id = importe.mapa[e.nombre]; if (!id || previos?.some((h) => h.ejercicios.some((x) => x.id === id || x.id === ANTES_ERA[id]))) continue;
      const tiempo = modoReg(id) === 'tiempo';
      const ss = e.series.map((x) => ({ peso: Math.round(x.peso * f * 100) / 100, reps: tiempo ? x.segundos || 0 : x.reps, rir: x.rir })).filter((x) => x.reps > 0);
      if (!ss.length) continue;
      const mismo = ejercicios.find((x) => x.id === id);
      if (mismo) mismo.series.push(...ss); else ejercicios.push({ id, series: ss });
      series += ss.length;
    }
    if (!ejercicios.length) continue;
    // Ya se trajo antes, pero sin estos ejercicios: se le añaden.
    if (previos) { const h = previos.find((x) => x.importado); estado.historial[estado.historial.indexOf(h)] = previos[previos.indexOf(h)] = { ...h, ejercicios: [...h.ejercicios, ...ejercicios] }; ampliados++; continue; }
    estado.historial.push({ fecha: w.fecha, nombre: w.nombre, duracionMin: w.minutos, duracionSeg: w.minutos * 60, ejercicios, importado: true }); nuevos++;
  }
  estado.historial.sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (!await guardar()) { estado.historial = antes; guardar(); avisar('No caben tantos entrenos', 'La memoria de este móvil no da para más. No he guardado nada.'); return; }
  logrosNuevos(); guardar(); importe = null; pestanaActual = 'inicio'; cerrarCapa();
  abrirHoja(`<p class="rueda-titulo">${nuevos || ampliados ? '¡Listo!' : 'Nada nuevo que traer'}</p><p class="tenue" style="text-align:center">${nuevos ? `Has traído ${plural(nuevos, 'entreno', 'entrenos')} con ${plural(series, 'serie', 'series')}.` : ampliados ? `He añadido ${plural(series, 'serie', 'series')} a ${plural(ampliados, 'entreno', 'entrenos')} que ya habías traído.` : 'Esos entrenos ya estaban, o no has elegido pareja para sus ejercicios.'}</p>
    ${nuevos || ampliados ? '<button class="principal ancho" data-accion="ver-tras-importar">Ver mi análisis</button>' : ''}<button class="ancho" data-accion="cerrar-hoja">Cerrar</button>`);
}
function tarjetaCopia() {
  const n = entrenosSinCopia();
  return `<div class="tarjeta">
    <p class="tenue">Tus entrenos solo están en este móvil. Guarda una copia de vez en cuando y, si cambias de móvil, recupérala aquí.</p>
    <p>${estado.copia ? `Última copia: <b>${fechaCorta(estado.copia.fecha)}</b>${n > 0 ? ` · ${plural(n, 'entreno nuevo', 'entrenos nuevos')} sin guardar` : ' · al día ✓'}` : 'Aún no has hecho ninguna copia.'}</p>
    <button class="ancho${n > 0 ? ' principal' : ''}" data-accion="descargar-copia">Guardar copia</button>
    ${estado.historial.length ? '<button class="ancho" style="margin-top:10px" data-accion="descargar-csv">Descargar mis entrenos en una tabla (CSV)</button>' : ''}
    <label class="boton ancho" style="display:block;text-align:center;margin-top:10px;box-sizing:border-box">Recuperar una copia<input type="file" id="archivo-copia" accept=".json,application/json" hidden></label></div>`;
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
  return [cuando, h.duracionMin ? `${h.duracionMin} min` : '', efectivasTxt(h.ejercicios.flatMap((e) => e.series))].filter(Boolean).join(' · ');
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
      ${max != null ? `<span class="contador">${!esRemix() ? ico('candado') + ' ' : ''}${n}/${max} rutinas</span>` : ''}
      ${esRemix() ? '' : '<button class="mini boton-plan" data-accion="ver-planes">Cámbiate al plan REMIX</button>'}</div>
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
        ${anim(id)}
        <div class="crece"><h3>${esc(e?.nombre || id)}</h3><p class="tenue">${esc(e?.principal || '')}</p></div>
        <button class="icono-btn" data-accion="menu-ej" data-i="${i}" aria-label="Opciones">⋮</button></div>
        ${menuAbierto === i ? `<div class="menu">
          ${r.ejercicios.length > 1 ? `<button data-accion="reordenar-rutina">${ico('mover')} Reordenar</button>` : ''}
          <button data-accion="reemplazar" data-i="${i}">${ico('cambiar')} Reemplazar</button>
          <button data-accion="quitar" data-i="${i}" style="color:var(--ambar)">✕ Eliminar</button></div>` : ''}
      </div>`;
    }).join('') || '<div class="vacio">Añade tu primer ejercicio.</div>'}
    </div>
    <button class="ancho" data-accion="anadir-ej">＋ Añadir ejercicio</button>
    ${diagnosticoRutina(r.ejercicios)}
    <button class="ancho" style="margin-top:20px;color:var(--ambar);background:transparent" data-accion="borrar-libre">Borrar rutina</button>`;
}
let rutinaEditando = null;
function abrirEditor(r) { rutinaEditando = r; abrirCapa(vistaEditorLibre(r)); }
// Reordenar la rutina en pantalla completa: mantén pulsadas las rayas de la derecha y arrastra, como una cola de canciones.
function vistaReordenarRutina() {
  return `${cabecera('Reordenar', 'fin-reordenar-rutina', '‹')}
    <p class="tenue">Mantén pulsadas las rayas (≡) de la derecha y arrastra arriba o abajo.</p>
    <div id="lista-ejercicios">
    ${rutinaEditando.ejercicios.map((id, i) => { const e = ejercicio(id);
      return `<div class="tarjeta fila reordenar" data-indice="${i}"><span class="num-orden">${i + 1}</span>${anim(id)}
        <div class="crece"><h3>${esc(e?.nombre || id)}</h3><p class="tenue">${esc(e?.principal || '')}</p></div>
        <span class="asa" data-asa="${i}" aria-label="Arrastrar">≡</span></div>`; }).join('')}
    </div>
    <button class="principal ancho" data-accion="fin-reordenar-rutina">Listo</button>`;
}
function abrirReordenarRutina() {
  menuAbierto = null;
  abrirCapa(vistaReordenarRutina());
  activarArrastre(rutinaEditando.ejercicios, () => { guardar(); abrirReordenarRutina(); });
}
function refrescarEditor() { abrirEditor(rutinaEditando); }

// Reordenar arrastrando el asa (≡), como una cola de reproducción: la tarjeta se mueve mientras arrastras.
// lista: el array que se reordena; alSoltar: qué hacer después (guardar y repintar).
const asasListas = new WeakSet();
let arrastreActual = null; // { lista, alSoltar } de la pantalla abierta ahora
function activarArrastre(lista = rutinaEditando?.ejercicios, alSoltar = () => { guardar(); refrescarEditor(); }) {
  const cont = $('#lista-ejercicios');
  if (!cont || !lista) return;
  arrastreActual = { lista, alSoltar };
  cont.querySelectorAll('[data-asa]').forEach((asa) => {
    // La pantalla ya no se rehace entera: un asa que sigue ahí no se vuelve a preparar.
    if (asasListas.has(asa)) return;
    asasListas.add(asa);
    asa.addEventListener('pointerdown', (ev) => {
      const cont = asa.closest('#lista-ejercicios');
      if (!cont || !arrastreActual) return;
      const { lista, alSoltar } = arrastreActual;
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
let filtro = { texto: '', musculo: '', material: '', origen: '' };
let catalogoActual = null; // { titulo, ids, paso }
// directo: tocar un ejercicio lo elige sin pasar por su ficha (por ejemplo, en Estadísticas).
function abrirCatalogo(titulo, ids, callback, paso = null, directo = false, ver = false) {
  alElegir = callback;
  filtro = { texto: '', musculo: '', material: '', origen: '' };
  catalogoActual = { titulo, ids, paso, directo, ver };
  abrirCapa(vistaCatalogo(titulo, ids));
}
const musculos = (e) => `<span class="chip coral">${esc(e.principal)}</span>${(e.secundarios || []).map((s) => `<span class="chip linea">${esc(s)}</span>`).join('')}`;

// Búsqueda sin importar tildes ni mayúsculas («biceps» encuentra «Bíceps»).
const normal = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Palabras de lo que se escribe, en singular y sin «de», «en», «con»...: «laterales» encuentra «Elevación lateral».
// Cada una vale por su principio («pres» encuentra «Press»), pero no por el medio: «lateral» no es «unilateral».
const SOBRAN = new Set(['a', 'al', 'con', 'de', 'del', 'el', 'en', 'la', 'las', 'los', 'para', 'por', 'y']);
const palabrasBusqueda = (t) => normal(t).replace(/iso[ -]lateral/g, 'isolateral').split(/[^a-z0-9]+/).filter((x) => x && !SOBRAN.has(x))
  .map((x) => (/[^aeiou]es$/.test(x) && x.length > 5 ? x.slice(0, -2) : /[aeiou]s$/.test(x) && x.length > 3 ? x.slice(0, -1) : x));
// Dónde se busca: la ficha y, además, cada uno de sus otros nombres (datos/alias.json).
const textosDe = new WeakMap();
function textosBusqueda(e) {
  if (textosDe.has(e) && !esPropio(e.id)) return textosDe.get(e);
  const lado = !e.unilateral ? '' : ['Pierna', 'Glúteo', 'Gemelo'].includes(e.musculo) ? 'unilateral una pierna' : e.musculo === 'Abdomen' ? 'unilateral' : 'unilateral una mano';
  const limpio = (t) => ` ${normal(t).replace(/iso[ -]lateral/g, 'isolateral').replace(/[^a-z0-9]+/g, ' ')}`;
  const ficha = limpio(`${e.nombre} ${e.musculo} ${e.principal} ${e.material} ${lado}`);
  const r = [ficha, ...(Array.isArray(alias[e.id]) ? alias[e.id] : []).map((n) => ficha + limpio(n))];
  textosDe.set(e, r); return r;
}
const tarjetaEjercicio = (e) => `<div class="tarjeta ejercicio" data-accion="${catalogoActual?.directo ? 'elegir' : 'ficha'}" data-id="${e.id}"><div class="fila">${anim(e.id)}
  <div class="crece"><h3>${esc(e.nombre)}</h3><p class="tenue" style="margin:0 0 4px">${esc(e.material)}</p>${musculos(e)}</div>${esPropio(e.id) ? `<button class="icono-btn menu-mi-ej" data-accion="menu-mi-ej" data-id="${esc(e.id)}" aria-label="Opciones de ${esc(e.nombre)}">⋮</button>` : '<span class="flecha">›</span>'}</div></div>`;
function vistaCatalogo(titulo, ids) {
  const genero = estado.perfil?.genero === 'Mujer' ? 'mujer' : 'hombre';
  let lista = catalogo.ejercicios.filter((e) => (ids ? ids.includes(e.id) : catalogoActual?.ver || e.genero.includes(genero)));
  const grupos = catalogo.grupos || [...new Set(lista.map((e) => e.musculo))];
  const materiales = [...new Set(lista.map((e) => e.material))].sort((a, b) => a.localeCompare(b, 'es'));
  const palabras = palabrasBusqueda(filtro.texto); // «press banca» encuentra «Press de banca»
  lista = lista.filter((e) => textosBusqueda(e).some((t) => palabras.every((x) => t.includes(` ${x}`)))
    && (!filtro.origen || esPropio(e.id) === (filtro.origen === 'mios')) && (!filtro.musculo || e.musculo === filtro.musculo) && (!filtro.material || e.material === filtro.material));
  // Agrupados por músculo, en el orden del catálogo.
  const porGrupo = [['Creados por ti', lista.filter((e) => esPropio(e.id))], ...grupos.map((g) => [g, lista.filter((e) => e.musculo === g && !esPropio(e.id))])].filter(([, l]) => l.length);
  const resultados = ids ? lista.map(tarjetaEjercicio).join('')
    : porGrupo.map(([g, l]) => `<h2 class="grupo">${esc(g)} <span class="tenue">${l.length}</span></h2>${l.map(tarjetaEjercicio).join('')}`).join('');
  return `${cabecera(titulo, 'volver-catalogo')}
    ${ids ? '' : `<input id="buscar" type="search" placeholder="Buscar entre ${catalogo.ejercicios.length} ejercicios" value="${esc(filtro.texto)}" style="margin-bottom:8px">
    <div class="fila" style="margin-bottom:4px">
      <select id="f-musculo" aria-label="Músculo"><option value="">Músculo: todos</option>${grupos.map((m) => `<option ${m === filtro.musculo ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
      <select id="f-material" aria-label="Material"><option value="">Material: todo</option>${materiales.map((m) => `<option ${m === filtro.material ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div>
    <div class="segmentos origen-cat">${[['', 'Todos'], ['app', 'De la app'], ['mios', 'Míos']].map(([k, t]) => `<button class="${filtro.origen === k ? 'activo' : ''}" data-accion="origen-cat" data-o="${k}" aria-pressed="${filtro.origen === k}">${t}</button>`).join('')}</div>
    <div class="fila" style="justify-content:space-between"><p class="tenue" style="margin:0">${plural(lista.length, 'ejercicio', 'ejercicios')}</p>
      ${catalogoActual?.ver ? '<button class="mini" data-accion="crear-ej">＋ Crear ejercicio</button>' : ''}</div>
    ${catalogoActual?.ver || catalogoActual?.directo ? '' : '<button class="ancho crear-aqui" data-accion="crear-ej">＋ Crear un ejercicio nuevo</button>'}`}
    <div id="resultados">${catalogoActual?.paso ? `<div class="tarjeta"><h3>${esc(catalogoActual.paso.enfoque)}</h3>${catalogoActual.paso.porque ? `<p class="tenue"><b>${esc(textos.porqueTitulo)}:</b> ${esc(catalogoActual.paso.porque)}</p>` : ''}<p class="tenue">Puedes elegir entre estos ejercicios, que trabajan lo mismo.</p></div>` : ''}
    ${resultados || `<div class="vacio">${filtro.origen === 'mios' && !(estado.misEjercicios || []).some((e) => !e.borrado) ? 'Aún no has creado ningún ejercicio.' : 'No hay ejercicios con esos filtros.'}</div>`}</div>`;
}
let volverDelCatalogo = null;
// Desde el Perfil: todo el catálogo solo para mirar, sin botón de elegir.
function abrirTodosLosEjercicios() {
  volverDelCatalogo = null;
  abrirCatalogo('Ejercicios', null, null, null, false, true);
}
let ultimoScrollCatalogo = 0;

// ---------- RIRMix: mi plan (rutinas guiadas) ----------
// La primera vez (y al cambiar de plan): días por semana → rutina (con ⓘ para leer de qué va) →
// todos los días de esa rutina → en cada día eliges un ejercicio de cada paso. Después queda tu plan.
let generoGuiada = null;
let asistente = null; // { paso: 'dias'|'rutina'|'plan'|'dia', dias, rutinaId, elecciones, dia }
const rutinaGuiada = (id) => rutinas.guiadas.find((x) => x.id === id);
const eleccionDe = (sel, s, k) => sel?.[s.id]?.[k] || s.pasos[k].opciones[0];
// Un día está listo si cada paso con varias opciones tiene una elegida (los de una sola opción van solos).
const diaListo = (sel, s) => s.pasos.every((p, k) => p.opciones.length < 2 || sel?.[s.id]?.[k]);
function empezarAsistente() {
  asistente = { paso: 'dias', dias: estado.planGuiado?.dias || 3, rutinaId: null, elecciones: {}, dia: null };
}
function vistaGuiada() {
  const g = generoGuiada || (estado.perfil?.genero === 'Mujer' && config.rutinaGuiada.mostrarPestanaMujer ? 'mujer' : 'hombre');
  const segGenero = config.rutinaGuiada.mostrarPestanaMujer ? `<div class="segmentos"><button class="${g === 'hombre' ? 'activo' : ''}" data-accion="genero-guiada" data-g="hombre">Hombre</button>
    <button class="${g === 'mujer' ? 'activo' : ''}" data-accion="genero-guiada" data-g="mujer">Mujer</button></div>` : '';
  if (g === 'mujer') return `<h1>Mi plan</h1>${segGenero}<div class="vacio">🚧 ${esc(config.rutinaGuiada.textoMujer)}</div>`;
  const plan = estado.planGuiado && rutinaGuiada(estado.planGuiado.rutinaId);
  if (!asistente && !plan) empezarAsistente();
  if (asistente) return vistaAsistente(segGenero);
  // Tu plan ya elegido.
  return `<div class="cabeza-pestana"><div class="crece"><h1>Mi plan</h1>
      <p class="tenue">${plural(plan.dias, 'día', 'días')} por semana · ${esc(plan.nombre)}</p></div>
      <button class="mini" data-accion="cambiar-plan-guiado">Cambiar plan</button></div>
    ${!diaGuiadaPermitido(plan.dias) ? carrusel([tarjetaPremium(`Las rutinas de ${plan.dias} días son del plan REMIX.`)]) : carrusel(plan.sesiones.map((s) => tarjetaRutina({
      nombre: s.nombre, ids: s.pasos.map((p, k) => eleccionDe(estado.planGuiado.elecciones, s, k)),
      sub: s.pasos.length ? plural(s.pasos.length, 'ejercicio', 'ejercicios') : 'Pendiente de escribir',
      boton: s.pasos.length ? `<button class="rc-boton principal" data-accion="empezar-guiada" data-s="${s.id}">Comenzar</button>` : '',
    })))}`;
}
function vistaAsistente(segGenero) {
  const a = asistente, hayPlan = !!estado.planGuiado;
  const cancelar = hayPlan ? '<button class="mini" data-accion="cancelar-asistente">Cancelar</button>' : '';
  const pasos = ['dias', 'rutina', 'plan'];
  const progreso = `<div class="asis-progreso">${pasos.map((p, i) => `<i class="${pasos.indexOf(a.paso === 'dia' ? 'plan' : a.paso) >= i ? 'hecho' : ''}"></i>`).join('')}</div>`;
  if (a.paso === 'dias') {
    return `<div class="cabeza-pestana"><div class="crece"><h1>Tu plan</h1><p class="tenue">Paso 1 de 3</p></div>${cancelar}</div>${progreso}${segGenero}
      <h2 class="asis-pregunta">¿Cuántos días por semana vas a entrenar?</h2>
      <div class="asis-dias">${config.rutinaGuiada.diasDisponibles.map((d) => (diaGuiadaPermitido(d)
        ? `<button class="asis-dia" data-accion="asis-dias" data-d="${d}"><b>${d}</b><span>días</span></button>`
        : `<button class="asis-dia bloqueado" data-accion="ver-planes"><b>${d}</b><span>días</span><em>${ico('candado')} REMIX</em></button>`)).join('')}</div>`;
  }
  if (a.paso === 'rutina') {
    const lista = rutinas.guiadas.filter((r) => r.genero === 'hombre' && r.dias === a.dias);
    return `<div class="cabeza-pestana"><button class="icono-btn" data-accion="asis-atras" aria-label="Atrás">${HIERRO ? flecha('‹') : '‹'}</button><div class="crece"><h1>Elige tu rutina</h1><p class="tenue">Paso 2 de 3 · ${a.dias} días por semana</p></div>${cancelar}</div>${progreso}
      <div class="asis-rutinas">${lista.map((r) => `<div class="asis-rutina" data-accion="asis-rutina" data-r="${r.id}" role="button">
        <button class="asis-info" data-accion="info-rutina" data-r="${r.id}" aria-label="Ver de qué va ${esc(r.nombre)}">${ico('info')}</button>
        <h3 class="titulo-aura">${esc(r.nombre)}</h3><p class="tenue">${plural(r.sesiones.length, 'día', 'días')}: ${r.sesiones.map((s) => esc(s.nombre)).join(' · ')}</p></div>`).join('') || '<div class="vacio">Rutinas pendientes de escribir.</div>'}</div>`;
  }
  const r = rutinaGuiada(a.rutinaId);
  if (a.paso === 'dia') {
    const s = r.sesiones.find((x) => x.id === a.dia), sel = a.elecciones[s.id] || {};
    return `<div class="cabeza-pestana"><button class="icono-btn" data-accion="asis-atras" aria-label="Atrás">${HIERRO ? flecha('‹') : '‹'}</button><div class="crece"><h1>${esc(s.nombre)}</h1><p class="tenue">Elige un ejercicio de cada paso</p></div></div>
      ${s.pasos.length ? s.pasos.map((p, k) => `<div class="tarjeta asis-paso"><p class="asis-num">Paso ${k + 1}</p><h3>${esc(p.enfoque)}</h3>
        ${p.porque ? `<p class="tenue">${esc(p.porque)}</p>` : ''}
        <div class="asis-opciones">${p.opciones.map((id) => { const elegido = (sel[k] || (p.opciones.length < 2 ? p.opciones[0] : null)) === id;
          return `<div class="asis-opcion${elegido ? ' elegida' : ''}" data-accion="asis-elegir" data-k="${k}" data-id="${id}" role="button">${anim(id)}<span class="crece">${esc(ejercicio(id)?.nombre || id)}</span><i>${elegido ? '✓' : ''}</i></div>`; }).join('')}</div></div>`).join('')
        : '<div class="vacio">Este día está pendiente de escribir.</div>'}
      <button class="principal ancho" data-accion="asis-atras" ${diaListo(a.elecciones, s) ? '' : 'disabled'}>Listo</button>`;
  }
  // Paso 3: todos los días de la rutina.
  const listos = r.sesiones.filter((s) => diaListo(a.elecciones, s)).length, escrita = r.sesiones.every((s) => s.pasos.length);
  return `<div class="cabeza-pestana"><button class="icono-btn" data-accion="asis-atras" aria-label="Atrás">${HIERRO ? flecha('‹') : '‹'}</button><div class="crece"><h1>${esc(r.nombre)}</h1><p class="tenue">Paso 3 de 3 · entra en cada día y elige tus ejercicios</p></div>${cancelar}</div>${progreso}
    ${r.sesiones.map((s) => { const ok = diaListo(a.elecciones, s);
      return `<div class="tarjeta fila asis-dia-fila${ok ? ' listo' : ''}" data-accion="asis-abrir-dia" data-s="${s.id}" role="button">
        <div class="crece"><h3>${esc(s.nombre)}</h3><p class="tenue">${s.pasos.length ? (ok ? s.pasos.map((p, k) => esc(ejercicio(eleccionDe(a.elecciones, s, k))?.nombre || '')).join(' · ') : `${plural(s.pasos.length, 'paso', 'pasos')} por elegir`) : 'Pendiente de escribir'}</p></div>
        <span class="asis-estado">${ok ? '✓' : '›'}</span></div>`; }).join('')}
    <button class="principal ancho" data-accion="asis-guardar" ${listos === r.sesiones.length && escrita ? '' : 'disabled'}>${!escrita ? 'Esta rutina aún no está terminada' : listos === r.sesiones.length ? 'Guardar mi plan' : `Falta${r.sesiones.length - listos === 1 ? '' : 'n'} ${plural(r.sesiones.length - listos, 'día', 'días')} por elegir`}</button>`;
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
function ponerDescanso(i, seg) {
  const e = entreno.ejercicios[i];
  estado.descansos = { ...(estado.descansos || {}), [e.id]: seg }; guardar();
  refrescarEntreno();
}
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
  return a ? { peso: a.peso ?? '', reps: a.reps ?? '', rir: a.rir ?? '', ...(a.aprox ? { aprox: true } : {}) } : null;
}
// Cambiar un ejercicio borra lo que ya has apuntado en él: si hay series hechas, se avisa antes.
const confirmarCambio = (e) => !e.series.some((x) => x.hecha) || preguntar({ titulo: '¿Cambiar el ejercicio?', texto: 'Tiene series hechas y se perderán.', si: 'Cambiar' });
// exactas: al reemplazar un ejercicio se respetan las series que ya tenía (el modo mantener ya las había reducido).
function nuevoEjercicioEntreno(id, extra = {}, exactas = false) {
  const antes = ultimaVez(id);
  const n0 = extra.series || antes.length || 3, n = mantenerEn(hoy()) && !exactas ? Math.max(1, Math.round(n0 * config.mantener.parteSeries)) : n0;
  return { ...extra, id, series: Array.from({ length: n }, (_, j) => ({ peso: '', reps: '', rir: '', hecha: false, ant: antDeSerie(antes, j) })) };
}
// Sugerencia de peso para hoy, explicada con el RIR de la última vez.
const redondeo = (kgs) => Math.round(kgs * 4) / 4;
function rangoReps(e) {
  const m = String(e.repeticiones || '').match(/(\d+)\D+(\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : (e.repeticiones ? [num(e.repeticiones), num(e.repeticiones)] : config.sugerencia.rangosObjetivo?.[estado.perfil?.objetivo] || config.sugerencia.rangoReps);
}
// Qué hacer con el peso según unas series. Es la única regla de la app: la usan la sugerencia de hoy y el aviso
// para el próximo día, así nunca dicen cosas distintas.
// La vuelta: si has parado 2 semanas o más desde la última vez que hiciste el ejercicio, el primer día baja el peso.
// Los porcentajes están en datos/config.json → vuelta.
function vueltaDe(fechaUltima) {
  if (!fechaUltima) return null;
  const fs = [...new Set(estado.historial.map((h) => h.fecha).filter((f) => f >= fechaUltima)), hoy()];
  let dias = 0; for (let k = 1; k < fs.length; k++) dias = Math.max(dias, diasEntre(fs[k - 1], fs[k]));
  const tramo = [...(config.vuelta?.tramos || [])].reverse().find((x) => dias >= x.dias);
  return tramo ? { dias, factor: tramo.factor, rir: config.vuelta.rir } : null;
}
// Modo mantener: periodos con menos series y el mismo peso.
const mantenerEn = (f) => (estado.mantener || []).find((p) => f >= p.desde && f <= p.hasta) || null;
const objetivoSemana = (lunes) => {
  const d = new Date(`${lunes}T12:00`); d.setDate(d.getDate() + 6);
  const n = Number(estado.perfil?.diasSemana) || 0;
  return n && (estado.mantener || []).some((p) => p.desde <= iso(d) && p.hasta >= lunes) ? Math.min(n, config.mantener.diasSemana) : n;
};
function decidirPeso(e, series) {
  const buenas = series.filter((x) => num(x.reps) > 0 && (num(x.peso) > 0 || modoReg(e.id) !== 'peso'));
  if (!buenas.length) return null;
  const cfg = config.sugerencia, [lo, hi] = rangoReps(e), objetivo = rirObjetivoDe(e), modo = modoReg(e.id);
  // La serie de más mérito: más peso (o menos ayuda) y, a igual peso, más repeticiones.
  const top = buenas.reduce((m, x) => { const d = (num(x.peso) - num(m.peso)) * (modo === 'asistido' ? -1 : 1); return d > 0 || (d === 0 && num(x.reps) > num(m.reps)) ? x : m; }, buenas[0]);
  const peso = num(top.peso), reps = num(top.reps), conRIR = buenas.filter((x) => !vacio(x.rir));
  const dicho = conRIR.length ? conRIR.reduce((n, x) => n + num(x.rir), 0) / conRIR.length : null;
  // Si tus pruebas al fallo dicen que sueles equivocarte hacia un lado, se corrige.
  const sesgo = conRIR.some((x) => x.aprox) ? 0 : sesgoRIR(e.id), rirMedio = dicho == null ? null : Math.max(0, dicho + sesgo);
  const salto = peso <= cfg.pesoLigeroHasta ? cfg.subirKgLigero : cfg.subirKg;
  let subir = false, porque;
  if (reps >= hi && (rirMedio == null || rirMedio >= objetivo - 1)) { subir = true; porque = 'Llegaste arriba del rango: toca subir.'; }
  else if (rirMedio != null && rirMedio >= objetivo + 1 && reps >= lo) { subir = true; porque = 'Te sobraban repeticiones.'; }
  else if (rirMedio != null && rirMedio < objetivo - 1) porque = 'Fuiste muy al límite: repite el peso.';
  else if (reps < lo) porque = 'Te quedaste corto de reps: repite el peso.';
  else porque = 'Mismo peso: busca una rep más.';
  if (sesgo && dicho != null) porque += ` (Contando que sueles tener ${kg(Math.abs(sesgo))} ${sesgo > 0 ? 'más' : 'menos'} de las que dices.)`;
  return { top, peso, reps, dicho, rirMedio, salto, subir, porque, lo, hi, objetivo };
}
// El objetivo de esfuerzo, en números o en palabras para quien empieza.
const rirObjTxt = (n) => (!estado.rirPalabras ? `RIR ${n}` : n <= 0 ? 'hasta no poder más' : `que te ${n === 1 ? 'quede 1' : `queden ${n}`} por hacer`);
function sugerencia(e) {
  const d = decidirPeso(e, ultimaVez(e.id));
  if (!d) return null;
  const { peso, reps, dicho, rirMedio, lo, hi, objetivo } = d, modo = modoReg(e.id);
  const vuelta = vueltaDe(ultimaSesion(e.id)?.fecha);
  if (vuelta && modo === 'peso') {
    const p = Math.max(d.salto, Math.round((peso * vuelta.factor) / d.salto) * d.salto);
    return { peso: p, vuelta: { reps: Math.round((lo + hi) / 2), rir: vuelta.rir }, texto: `Hoy: ${kg(p)} kg × ${lo === hi ? lo : `${lo}-${hi}`} · ${rirObjTxt(vuelta.rir)}`, porque: `Vuelves tras ${vuelta.dias} días de parón. Antes movías ${kg(peso)} kg: empieza suave y sube según te notes.` };
  }
  if (mantenerEn(hoy()) && modo === 'peso') return { peso, texto: `Hoy: ${kg(peso)} kg × ${reps} · ${rirObjTxt(objetivo)}`, porque: 'Modo mantener: menos series, pero el mismo peso. No hace falta subir.' };
  const antesTxt = `La última vez: ${serieTxt(e.id, d.top)}${dicho != null && !estado.rirPalabras ? ` con RIR ${kg(dicho)}` : ''}.`;
  if (modo === 'tiempo') return { peso, texto: `Hoy: aguanta ${reps + 5} s`, porque: `${antesTxt} Busca 5 segundos más sin perder la postura.` };
  if (modo === 'corporal') {
    const carga = peso ? `+${kg(peso)} kg × ` : '';
    return d.subir
      ? { peso, texto: `Hoy: ${carga}${reps + 1} reps · ${rirObjTxt(objetivo)}`, porque: `${antesTxt} Vas sobrado: suma reps, añade lastre o pasa a una variante más difícil.` }
      : { peso, texto: `Hoy: ${carga}${rirMedio != null && rirMedio < objetivo - 1 ? reps : reps + 1} reps · ${rirObjTxt(objetivo)}`, porque: `${antesTxt} ${rirMedio != null && rirMedio < objetivo - 1 ? 'Fuiste muy al límite: repite las mismas.' : 'Busca una más.'}` };
  }
  const nuevo = redondeo(d.subir ? (modo === 'asistido' ? Math.max(0, peso - d.salto) : peso + d.salto) : peso), rango = lo === hi ? `${lo}` : `${lo}-${hi}`;
  if (modo === 'asistido') return { peso: nuevo, texto: `Hoy: ${kg(nuevo)} kg de ayuda × ${rango} · ${rirObjTxt(objetivo)}`, porque: `${antesTxt} ${d.subir ? 'Vas sobrado: quita un poco de ayuda.' : d.porque.replace('repite el peso', 'repite la ayuda').replace('Mismo peso', 'Misma ayuda')}` };
  return { peso: nuevo, texto: `Hoy: ${kg(nuevo)} kg × ${rango} · ${rirObjTxt(objetivo)}`, porque: `${antesTxt} ${d.porque}` };
}

// ---------- Encuentra tu peso ----------
// Primer día con un ejercicio: en vez de adivinar por tu edad o tu cuerpo, se mide con 2 o 3 series cortas.
let rampa = null; // { i, peso, paso }
const REPS_RAMPA = 8;
const saltoDe = (p) => (p <= config.sugerencia.pesoLigeroHasta ? config.sugerencia.subirKgLigero : config.sugerencia.subirKg);
function sinPeso(e) { return modoReg(e.id) === 'peso' && !sugerencia(e) && !e.series.some((x) => x.hecha || num(x.peso) > 0); }
function hojaRampa() {
  if (!rampa.peso) return abrirHoja(`<p class="rueda-titulo">Encuentra tu peso</p>
    <p class="tenue" style="text-align:center">Empieza con uno <b>muy fácil</b>: con el que harías ${REPS_RAMPA} repeticiones hablando. Mejor quedarse corto.</p>
    <input id="rampa-peso" inputmode="decimal" placeholder="Kg" aria-label="Peso para empezar" style="text-align:center;font-size:24px;margin:10px 0">
    <button class="principal ancho" data-accion="rampa-empezar">Empezar</button>`);
  return abrirHoja(`<p class="rueda-titulo">Prueba ${rampa.paso}</p>
    <p style="text-align:center;font-size:24px;margin:6px 0"><b>${kg(rampa.peso)} kg × ${REPS_RAMPA}</b></p>
    <p class="tenue" style="text-align:center">Hazlas y para, aunque puedas más. ¿Cuántas más habrías hecho?</p>
    <div class="menu-hoja">${[['mas', 'Muchas, seis o más'], [4, 'De tres a cinco'], [1.5, 'Una o dos'], [0, 'Ninguna']].map(([v, t]) => `<button data-accion="rampa-resp" data-v="${v}">${t}</button>`).join('')}</div>`);
}
// Peso de trabajo para la mitad del rango con el RIR objetivo, redondeado hacia abajo para empezar tranquilo.
function pesoDeRampa(e, peso, quedan) {
  const [lo, hi] = rangoReps(e), rm = peso * (1 + (REPS_RAMPA + quedan) / 30), p = rm / (1 + ((lo + hi) / 2 + rirObjetivoDe(e)) / 30), salto = saltoDe(p);
  return Math.max(salto, Math.floor(p / salto + 0.01) * salto);
}

// ---------- RIR verificado ----------
// Tu error habitual al decir el RIR (positivo: te quedaban más de las que decías). Solo sale de pruebas al fallo:
// comparar lo que dices con lo que dijiste otros días no puede descubrir un error que se repite siempre.
// Los compuestos y los de aislamiento van por separado: el error no es el mismo. La corrección es del plan REMIX.
const PRUEBAS_MIN = 5;
const grupoRIR = (id) => (ejercicio(id)?.tipo === 'Compuesto' ? 'Compuestos' : 'Aislamiento');
const errorMedio = (p) => p.reduce((n, x) => n + (x.real - x.dicho), 0) / Math.max(1, p.length);
function sesgoGrupo(grupo) {
  const p = pruebasRIR().filter((x) => grupoRIR(x.id) === grupo).slice(-10), m = errorMedio(p);
  return { nombre: grupo, n: p.length, sesgo: p.length < PRUEBAS_MIN || Math.abs(m) < 0.5 ? 0 : Math.max(-3, Math.min(3, m)) };
}
const sesgoRIR = (id) => (esRemix() ? sesgoGrupo(grupoRIR(id)).sesgo : 0);
function resumenRIR() {
  const p = pruebasRIR(), m = errorMedio(p), err = p.reduce((n, x) => n + Math.abs(x.real - x.dicho), 0) / Math.max(1, p.length);
  return { n: p.length, grupos: ['Compuestos', 'Aislamiento'].map(sesgoGrupo).filter((g) => g.n),
    frase: `Fallas de media <b>±${kg(Math.round(err * 10) / 10)} repeticiones</b> en ${plural(p.length, 'prueba', 'pruebas')}.${p.length >= PRUEBAS_MIN && Math.abs(m) >= 0.5 ? ` Sueles tener ${m > 0 ? 'más' : 'menos'} de las que dices.` : ''}` };
}
// La app apuesta tu RIR antes de que lo digas (solo la primera serie efectiva: las demás llevan cansancio encima).
function apuestaRIR(e, j) {
  if (estado.sinApuesta || estado.rirPalabras || entreno.apuestaVista || modoReg(e.id) !== 'peso') return null;
  const s = e.series[j];
  if (s.calentamiento || e.series.slice(0, j).some((x) => !x.calentamiento)) return null;
  const x = A.rirEsperado(estado.historial, e.id, s);
  return x == null || x < -1 || x > 6 ? null : Math.max(0, Math.round(x));
}
const fallarSeguro = (id) => ['Máquina', 'Polea'].includes(ejercicio(id)?.material);
function revelarApuesta(i, s) {
  if (s.apuesta == null || entreno.apuestaVista) return;
  const dif = Math.abs(s.apuesta - num(s.rir)), id = entreno.ejercicios[i].id;
  entreno.apuestaVista = true; guardarEntreno();
  // Solo interrumpe si se puede comprobar aquí mismo, en una máquina o polea.
  if (dif < 2 || !fallarSeguro(id)) { destello(`<span>Mi apuesta era <b>RIR ${s.apuesta}</b>. ${!dif ? '¡Coincidimos!' : dif < 2 ? 'Casi igual que tú.' : 'Fíjate en la próxima serie.'}</span>`); return; }
  abrirHoja(`<p class="rueda-titulo">Yo decía RIR ${s.apuesta}, tú dices ${s.rir}</p>
    <p class="tenue" style="text-align:center">${s.apuesta > num(s.rir) ? 'Por tus últimos días, creo que te quedaban más.' : 'Por tus últimos días, creo que ibas más justo.'} Puede ser un día raro o que calcules mal lo que te queda.</p>
    <p class="tenue" style="text-align:center">¿Lo comprobamos? Descansa y haz otra serie con el mismo peso hasta no poder más.</p><button class="principal ancho" data-accion="prueba-rir" data-i="${i}">Comprobarlo</button>
    <button class="ancho" data-accion="cerrar-hoja">Seguir</button>`);
}

// ---------- El precio de la última rep ----------
// Qué ganas ahora y qué pierdes en las series siguientes según lo cerca del fallo que lleves esta.
function calcularPrecio(e, j) {
  const o = objetivoSerie(e, j);
  if (!o || modoReg(e.id) === 'tiempo') return null;
  const base = Math.min(3, rirObjetivoDe(e)), cap = o.reps + o.rir, quedan = e.series.slice(j + 1).filter((x) => !x.calentamiento && !x.hecha).length;
  const m = A.modeloFatiga(estado.historial), reps = (x) => Math.max(0, x);
  const plan = (r) => [reps(cap - r), ...Array.from({ length: quedan }, (_, k) => reps(cap - m.caida[r] - m.caida[base] * k - base))];
  const ref = plan(base);
  return { o, base, quedan, m, ref, opciones: [0, 1, 2, 3].map((r) => { const p = plan(r), ahora = p[0] - ref[0], total = p.reduce((a, b) => a + b, 0) - ref.reduce((a, b) => a + b, 0);
    return { r, series: p, ahora, despues: total - ahora, total }; }) };
}
let precio = null; // { i, j, r }
function hojaPrecio() {
  const e = entreno.ejercicios[precio.i], p = calcularPrecio(e, precio.j);
  if (!p) return cerrarHoja();
  // Se abre en «Fallo», que es lo que pregunta el botón, salvo que ya hubieras elegido otra cosa.
  precio.r ??= e.series[precio.j].meta ?? 0;
  const x = p.opciones[precio.r], esPlan = x.r === p.base, ref = p.ref.map(Math.round);
  // Se redondea lo acumulado, no cada serie: así una pérdida de media rep por serie no desaparece y las filas suman el total.
  let suma = 0, antes = 0;
  const dif = x.series.map((v, k) => { suma += v - p.ref[k]; const d = Math.round(suma) - antes; antes += d; return d || 0; });
  const tu = ref.map((v, k) => Math.max(0, v + dif[k])), total = antes, pierdes = dif[0] - total, tope = Math.max(ref[0] + p.base, 1), signo = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '=');
  const nums = e.series.map((y, k) => ({ y, k })).filter(({ y }) => !y.calentamiento), numero = (k) => nums.findIndex((z) => z.k === k) + 1;
  const orden = [precio.j, ...nums.filter(({ y, k }) => k > precio.j && !y.hecha).map(({ k }) => k)];
  const filas = tu.map((v, k) => `<div class="precio-fila ${k ? '' : 'ahora'}"><span>${k ? `Serie ${numero(orden[k])}` : 'Ahora'}</span>
      <div class="precio-pista"><i style="transform:scaleX(${(v / tope).toFixed(3)})"></i>${esPlan ? '' : `<u style="left:${((ref[k] / tope) * 100).toFixed(1)}%"></u>`}</div>
      <b>${v}</b><em class="${dif[k] > 0 ? 'mas' : dif[k] < 0 ? 'menos' : ''}">${esPlan ? '' : signo(dif[k])}</em></div>`).join('');
  const [titular, detalle] = esPlan ? ['Tu plan de hoy', 'Aprietas y llegas entero a las siguientes.']
    : !p.quedan ? (x.r < p.base ? [`${signo(total)} ${Math.abs(total) === 1 ? 'rep' : 'reps'} gratis`, 'Es tu última serie: aquí no le quitas nada a ninguna otra.'] : ['Te guardas reps', 'Es tu última serie. Si quieres apretar, es el momento.'])
    : x.r > p.base ? [total > 0 ? `${signo(total)} ${total === 1 ? 'rep' : 'reps'} en total` : 'Más suave', 'Haces menos ahora y llegas más fresco a las siguientes.']
    : [total <= 0 ? 'No compensa' : x.total <= 0.7 ? 'Casi no compensa' : `${signo(total)} ${total === 1 ? 'rep' : 'reps'} en total`,
      `Ganas ${plural(dif[0], 'rep', 'reps')} ahora ${pierdes > 0 ? `y pierdes ${pierdes} después` : 'y acabas más cansado'}.`];
  const html = `<div class="precio-cab"><h2>El precio de la última rep</h2><p>${esc(ejercicio(e.id).nombre)} · ${kg(p.o.peso)} kg</p></div>
    <div class="segmentos precio-ops">${[0, 1, 2, 3].map((n) => `<button class="${n === precio.r ? 'activo' : ''}" data-accion="precio-rir" data-n="${n}" aria-pressed="${n === precio.r}">${n ? `RIR ${n}` : 'Fallo'}</button>`).join('')}</div>
    <div class="precio-filas"><p class="precio-ley"><span>Reps por serie</span><span class="${esPlan ? 'oculto' : ''}"><u></u>Tu plan (RIR ${p.base})</span></p>${filas}</div>
    <div class="precio-veredicto"><b>${titular}</b><p>${detalle}</p>${x.r === 0 && !fallarSeguro(e.id) ? '<p class="precio-ojo">Solo con topes o alguien que te ayude.</p>' : ''}</div>
    <button class="principal ancho" data-accion="precio-elegir">${x.r ? `Voy a RIR ${x.r}` : 'Voy al fallo'}</button>
    <p class="precio-pie">${p.m.n ? 'Estimado con tus series y un estudio' : 'Estimado con un estudio; se irá ajustando a ti'} · ±1 rep por serie</p>`;
  // Al cambiar de opción se actualiza la hoja abierta: las barras se deslizan en vez de volver a salir todo.
  const abierta = $('#hoja .precio-hoja');
  if (abierta) morfar(abierta, html); else abrirHoja(`<div class="precio-hoja">${html}</div>`);
}

// Al acabar todas las series de un ejercicio, si toca subir, lo adelanta para el próximo día.
function avisoSubirPeso(e) {
  if (modoReg(e.id) !== 'peso' || e.series.some((x) => !x.hecha)) return '';
  const d = decidirPeso(e, e.series.filter((x) => !x.calentamiento));
  if (!d?.subir) return '';
  const texto = textos.avisoSubirPeso.replace('{reps}', d.reps).replace('{peso}', kg(d.peso)).replace('{kg}', kg(d.salto));
  return `<div class="aviso-peso">💪 ${esc(texto)}</div>`;
}
// Objetivo de cada serie: el peso (el que escribas, la sugerencia o el de la última vez), las reps que
// deberías sacar con él según tu fuerza real, contando el cansancio de serie a serie, y el RIR objetivo.
const rirObjetivoDe = (e) => (!vacio(e.rir) ? num(e.rir) : config.sugerencia.rirObjetivo);
const rirDeAnt = (a) => (vacio(a.rir) ? 0 : num(a.rir));
// Si en «El precio de la última rep» elegiste otro RIR para esta serie, cambian las reps que tocan.
function objetivoSerie(e, j, sug = sugerencia(e)) {
  const o = objetivoBase(e, j, sug), meta = e.series[j]?.meta;
  return o && meta != null ? { ...o, reps: Math.max(1, o.reps + o.rir - meta), rir: meta } : o;
}
function objetivoBase(e, j, sug) {
  const s = e.series[j];
  if (!s || s.calentamiento) return null;
  // Primera vez con el ejercicio: sin nada anterior, la referencia es la última serie de hoy con peso.
  const deHoy = modoReg(e.id) === 'peso' && !sug && !num(s.ant?.peso) ? e.series.slice(0, j).filter((x) => !x.calentamiento && num(x.peso) > 0).at(-1) : null;
  const peso = num(s.peso) || sug?.peso || num(s.ant?.peso) || num(deHoy?.peso);
  // Con el cuerpo, con ayuda o por tiempo no hay fuerza real que calcular: la referencia es lo de la última vez.
  if (modoReg(e.id) !== 'peso') return num(s.ant?.reps) ? { peso: vacio(s.peso) ? peso || 0 : num(s.peso), reps: num(s.ant.reps), rir: rirObjetivoDe(e) } : null;
  if (!peso) return null;
  if (sug?.vuelta && !(num(s.peso) > 0 && num(s.peso) !== sug.peso)) return { peso, reps: sug.vuelta.reps, rir: sug.vuelta.rir };
  const jEf = e.series.slice(0, j).filter((x) => !x.calentamiento).length;
  const rir = rirObjetivoDe(e);
  let reps = A.prediccion(estado.historial, e.id, peso, jEf, rir);
  // Mismo peso que en esa serie: las reps que sacaste contando el RIR, menos una por el cansancio.
  if (reps == null && deHoy?.hecha && num(deHoy.peso) === peso) reps = vacio(deHoy.rir) ? num(deHoy.reps) : Math.max(1, num(deHoy.reps) + num(deHoy.rir) - 1 - rir);
  if (reps == null) reps = num(s.ant?.reps) || rangoReps(e)[0] || null;
  // Con el mismo peso que la última vez, el objetivo nunca es hacer menos que entonces.
  else if (num(s.ant?.peso) === peso && !vacio(s.ant?.reps)) reps = Math.max(reps, num(s.ant.reps) + Math.max(0, rirDeAnt(s.ant) - rir));
  return reps ? { peso, reps, rir } : null;
}
// Cómo vas hoy frente a tu fuerza real de referencia (con la primera serie efectiva hecha).
function formaHoy(e) {
  const f = A.formaDelDia(estado.historial, e.id, e.series);
  if (!f || Math.abs(f.pct - 100) < 5) return null;
  const pendientes = e.series.filter((x) => !x.hecha && !x.calentamiento);
  if (!pendientes.length) return null;
  const base = num(f.serie.peso), salto = base <= config.sugerencia.pesoLigeroHasta ? config.sugerencia.subirKgLigero : config.sugerencia.subirKg;
  const nuevo = Math.max(salto, Math.round((base * f.pct) / 100 / salto) * salto);
  if (nuevo === base) return null;
  const baja = f.pct < 100;
  return { pct: f.pct, peso: nuevo, texto: baja
    ? T(`Hoy rindes al ${f.pct} %. Baja a ${kg(nuevo)} kg para mantener el RIR objetivo.`, `Hoy vas al ${f.pct} %, no pasa nada. Baja a ${kg(nuevo)} kg y mantén el RIR.`)
    : T(`Hoy rindes al ${f.pct} %. Puedes subir a ${kg(nuevo)} kg.`, `¡Hoy vas al ${f.pct} %! Sube a ${kg(nuevo)} kg.`) };
}
// Vibración según lo cerca del fallo que has ido.
const VIBRA_ZONA = { z4: [12], z3: [22], z12: [35], z0: [40, 60, 40] };
async function empezarEntreno(nombre, ejercicios, extra = {}) {
  if (entreno && !await preguntar({ titulo: `Tienes «${entreno.nombre}» sin terminar`, texto: 'Si empiezas otro, se pierden las series que llevas.', si: 'Descartarlo y empezar otro', no: 'Seguir con el que tengo' })) { abrirEntreno(); return; }
  entreno = { nombre, inicio: Date.now(), ejercicios, ...extra };
  guardarEntreno();
  abrirEntreno();
}
function abrirEntreno() { pantallaEncendida(true); abrirCapa(vistaEntreno()); ajustarNotas(); pintarDescanso(); }
// La serie en curso: la primera sin hacer. Es lo único que brilla en el entreno.
let actualI = -1, actualJ = -1;
function calcularActual() {
  actualI = entreno.ejercicios.findIndex((e) => e.series.some((x) => !x.hecha));
  actualJ = actualI < 0 ? -1 : entreno.ejercicios[actualI].series.findIndex((x) => !x.hecha);
}
let foco = false;
const notaEj = (e) => { const vacia = HIERRO && !estado.notasEj?.[e.id];
  return `<label class="nota-caja${vacia ? ' vacia' : ''}">${ico('nota')}<textarea class="nota-ej" data-nota="${e.id}" rows="1" maxlength="200" placeholder="${vacia ? 'Nota' : 'Añade una nota (sale siempre en este ejercicio)'}">${esc(estado.notasEj?.[e.id] || '')}</textarea></label>`; };
function vistaEntreno() {
  calcularActual();
  if (foco) return vistaFoco();
  return `<div class="cabecera-capa cab-entreno"><button class="icono-btn" data-accion="minimizar-entreno" aria-label="Minimizar el entreno">${HIERRO ? flecha('⌄') : '⌄'}</button><h1>${esc(entreno.nombre)}</h1>
      <button class="cab-descartar" data-accion="descartar-entreno" aria-label="Descartar entreno">${ico('papelera')}</button><button class="principal cab-terminar" data-accion="terminar-entreno">Terminar</button></div>
    ${entreno.vacio ? `<label class="nombre-entreno"><span class="tenue">Nombre del entreno</span>
      <input id="nombre-entreno" maxlength="40" value="${esc(entreno.nombre)}" placeholder="Por ejemplo: Pecho y bíceps"></label>` : ''}
    <button class="boton-foco" data-accion="foco" aria-label="Modo foco">${ico('ampliar')} Foco</button>
    <div class="resumen-entreno">${resumenEntreno()}</div>
    ${estado.historial.length < 3 ? `<p class="tenue guardado">En gris, lo que te toca hoy: si haces otra cosa, escríbelo encima. Al marcar ✓ te pregunto el RIR.</p>` : ''}
    ${entreno.ejercicios.map((e, i) => {
      const ej = ejercicio(e.id), sug = sugerencia(e), forma = formaHoy(e), modo = modoReg(e.id);
      return `<div class="tarjeta tarjeta-ej-entreno">
        <button class="icono-btn menu-entreno" data-accion="menu-entreno" data-i="${i}" aria-label="Opciones del ejercicio">⋮</button>
        ${e.enfoque ? `<span class="chip coral">${esc(e.enfoque)}</span>` : ''}
        <div class="fila" style="margin-top:6px">
          <div class="anim-toque">${anim(e.id)}</div>
          <div class="crece"><h3 class="ej-rojo" data-accion="abrir-ej-entreno" data-id="${e.id}" role="button">${esc(ej?.nombre || e.id)}</h3>
          ${e.repeticiones && !sug ? `<p class="tenue objetivo-ej">Objetivo: ${esc(e.repeticiones)} reps · RIR ${esc(e.rir)}</p>` : ''}
          </div></div>
        ${sug && HIERRO ? hoyYUltima(sug, esc) : sug ? `<div class="sug"><div class="crece"><b>${esc(sug.texto)}</b><small>${esc(sug.porque)}</small></div>
</div>` : ''}
        ${forma ? `<div class="sug forma ${forma.pct < 100 ? 'baja' : 'sube'}"><div class="crece"><b>${forma.pct < 100 ? 'Ajuste de hoy' : 'Vas fuerte'}</b><small>${esc(forma.texto)}</small></div>
</div>` : ''}
        ${esRemix() && R.pruebaActiva()?.ej === e.id ? `<p class="prueba-linea">${ico('diana')} <span><b>Tu prueba:</b> ${esc(R.pruebaActiva().a)}</span></p>` : ''}
        <div class="fila ej-extras">
          <button class="chip-descanso" data-accion="descanso-ej" data-i="${i}">${ico('reloj')} Descanso ${mmss(descansoDe(e))}</button>
          ${puedePrecio(e, i) ? `<button class="chip-descanso" data-accion="precio" data-i="${i}">${ico(HIERRO ? 'fallo' : 'diana')} ¿Hasta el fallo?</button>` : ''}
          ${sinPeso(e) ? `<button class="chip-descanso" data-accion="rampa" data-i="${i}">${ico('diana')} Encuentra tu peso</button>` : ''}
          ${HIERRO ? notaEj(e) : ''}
        </div>
        ${HIERRO ? '' : notaEj(e)}
        ${e.explicacion ? `<p style="margin-top:8px">${esc(e.explicacion)}</p>` : ''}
        ${e.porque ? `<p class="tenue"><b>${esc(textos.porqueTitulo)}:</b> ${esc(e.porque)}</p>` : ''}
        ${e.opciones && e.opciones.length > 1 ? `<button class="mini" data-accion="cambiar-guiado" data-i="${i}">${ico('cambiar')} Cambiar ejercicio</button>` : ''}
        <table class="series con-anterior"><tr><th>Serie</th><th>Anterior</th><th>${COLUMNA_PESO[modo]}</th><th>${modo === 'tiempo' ? 'Seg' : 'Reps'}</th><th>${modo === 'tiempo' ? '' : 'RIR'}</th><th></th></tr>
        ${e.series.map((s, j) => {
          const o = s.hecha ? null : objetivoSerie(e, j, sug), a = s.ant;
          const ph = (c) => (o ? (c === 'peso' ? pesoTxt(o.peso) : o[c]) : vacio(a?.[c]) ? (c === 'rir' && !vacio(e.rir) ? e.rir : '') : c === 'peso' ? pesoTxt(num(a[c])) : a[c]);
          const actual = !s.hecha && i === actualI && j === actualJ;
          return `<tr class="${s.hecha ? 'hecha' : ''}${s.calentamiento ? ' calentamiento' : ''}${zonaRIR(s.rir) ? ` rir-${zonaRIR(s.rir).clase}` : ''}${actual ? ' actual' : ''}"><td><button class="tipo-serie${s.calentamiento ? ' c' : ''}" data-accion="tipo-serie" data-i="${i}" data-j="${j}" aria-label="Tipo de serie">${s.calentamiento ? 'C' : j + 1 - e.series.slice(0, j).filter((x) => x.calentamiento).length}</button></td>
          <td class="ant-celda">${a && !vacio(a.reps) ? `${modo === 'peso' || num(a.peso) ? `${esc(pesoTxt(num(a.peso)))}×<wbr>` : ''}${esc(a.reps)}${modo === 'tiempo' ? ' s' : ''}${!vacio(a.rir) ? `<i>${HIERRO ? (a.aprox ? 'R≈' : 'R') : a.aprox ? '≈' : '@'}${esc(a.rir)}</i>` : ''}` : '—'}</td>
          <td><input inputmode="decimal" data-campo="peso" data-i="${i}" data-j="${j}" value="${esc(s.peso)}" placeholder="${esc(ph('peso'))}" aria-label="Kg"></td>
          <td><input inputmode="numeric" data-campo="reps" data-rueda="${modo === 'tiempo' ? 'segundos' : 'reps'}" readonly data-i="${i}" data-j="${j}" value="${esc(s.reps)}" placeholder="${esc(ph('reps'))}" aria-label="Repeticiones"></td>
          <td>${modo === 'tiempo' ? '' : `<input inputmode="numeric" data-campo="rir" data-rueda="rir" readonly data-i="${i}" data-j="${j}" value="${esc(s.rir)}" placeholder="${s.hecha ? '?' : esc(ph('rir'))}" aria-label="RIR">`}</td>
          <td class="celda-check"><button class="check${s.hecha && s.record ? ' record' : ''}" data-accion="serie-hecha" data-i="${i}" data-j="${j}" aria-label="${s.record ? `Récord: ${esc(s.record.tipo)}` : 'Serie hecha'}">${s.hecha && s.record ? MEDALLA : '✓'}</button>${s.hecha && s.vs != null ? `<span class="vs-obj ${s.vs > 0 ? 'mas' : s.vs < 0 ? 'menos' : 'igual'}">${s.vs > 0 ? `+${s.vs}` : s.vs < 0 ? s.vs : '='}</span>` : ''}</td></tr>${s.pideRIR ? `<tr class="fila-rir"><td colspan="6">${pideRIR(i, j)}</td></tr>` : ''}`;
        }).join('')}
        </table>
        ${avisoSubirPeso(e)}
        <button class="mini" style="margin-top:6px" data-accion="anadir-serie" data-i="${i}">${HIERRO ? '<i class="mas-rojo">＋</i> Añadir serie' : '＋ Serie'}</button>
      </div>`;
    }).join('')}
    ${entreno.ejercicios.length ? '' : '<div class="vacio">Aún no hay ejercicios. Añade el primero y empieza a apuntar tus series.</div>'}
    ${entreno.guiada ? '' : `<button class="ancho anadir-ej-entreno" data-accion="anadir-ej-entreno">＋ Añadir ejercicio</button>`}
    <div id="zona-descanso"></div><div style="height:80px"></div>`;
}
// Arriba del entreno: duración (corre sola), volumen (kg × reps de todas las series hechas, también las de calentamiento) y series hechas.
function resumenEntreno() {
  const hechas = entreno.ejercicios.flatMap((e) => e.series.filter((x) => x.hecha && !x.calentamiento));
  const volumen = entreno.ejercicios.reduce((n, e) => n + volEjercicio({ id: e.id, series: e.series.filter((x) => x.hecha) }), 0);
  const seg = Math.max(0, Math.floor((Date.now() - entreno.inicio) / 1000));
  const h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), ss = String(seg % 60).padStart(2, '0');
  const dur = h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
  return `<div><span>Duración</span><b id="duracion-entreno">${dur}</b></div>
    <div><span>Volumen</span><b>${kg(volumen).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} kg</b></div>
    <div><span>Series</span><b>${hechas.length}</b></div>
    ${HIERRO ? progresoSeries() : `<div class="prog-entreno" aria-label="Ejercicios terminados"><i style="width:${Math.round(100 * entreno.ejercicios.filter((e) => e.series.length && e.series.every((x) => x.hecha)).length / Math.max(1, entreno.ejercicios.length))}%"></i></div>`}`;
}
// Una marca por serie del entreno: roja si ya está hecha.
const progresoSeries = () => `<div class="prog-series" aria-hidden="true">${entreno.ejercicios.flatMap((e) => e.series).map((x) => `<i${x.hecha ? ' class="si"' : ''}></i>`).join('')}</div>`;
// El RIR no se da por hecho nunca: al marcar ✓ sin haberlo puesto, sale esta pregunta de un toque. Si no contestas,
// la serie se guarda sin RIR y los análisis no la usan como si lo supieran.
// Con palabras se guarda como aproximado (aprox): vale para saber la zona, no para medir tu precisión.
const rirTxt = (x) => (vacio(x.rir) ? '—' : `${x.aprox ? '≈' : ''}${x.rir}`);
function pideRIR(i, j) {
  if (estado.rirPalabras) return `<div class="pide-rir"><p>¿Podrías haber hecho más repeticiones?</p><div class="rir-chips palabras">${[[0, 'Ninguna', 'z0'], [2, 'Una o dos', 'z12'], [4, 'Muchas', 'z4']].map(([n, t, z]) => `<button class="rir-op ${z}" data-accion="poner-rir" data-i="${i}" data-j="${j}" data-n="${n}" data-aprox="1">${t}</button>`).join('')}
    <button class="rir-op saltar" data-accion="poner-rir" data-i="${i}" data-j="${j}" data-n="">No sé</button></div></div>`;
  return `<div class="pide-rir"><p>¿Cuántas más podrías haber hecho?</p><div class="rir-chips">${[0, 1, 2, 3, 4].map((n) => `<button class="rir-op ${zonaRIR(n).clase}" data-accion="poner-rir" data-i="${i}" data-j="${j}" data-n="${n}" aria-label="RIR ${n}${n === 4 ? ' o más' : ''}">${n === 4 ? '4+' : n}${HIERRO ? marcas(n) : ''}</button>`).join('')}
    <button class="rir-op saltar" data-accion="poner-rir" data-i="${i}" data-j="${j}" data-n="" aria-label="No lo sé">No sé</button></div></div>`;
}
// Frente al objetivo: +1 si sacaste una rep más (contando las que te sobraban), − si menos. Sin RIR no se puede saber.
function frenteObjetivo(id, s) {
  if (!s.hecha || !s.obj || vacio(s.reps) || num(s.peso) !== s.obj.peso) return null;
  if (modoReg(id) === 'tiempo') return num(s.reps) - s.obj.reps;
  return vacio(s.rir) ? null : num(s.reps) + num(s.rir) - (s.obj.reps + s.obj.rir);
}
const puedePrecio = (e, i) => i === actualI && !estado.rirPalabras && !e.series[actualJ]?.calentamiento && modoReg(e.id) !== 'tiempo' && !!objetivoSerie(e, actualJ);
// Modo foco: solo la serie en curso, en grande, para verla de lejos y cambiarla con el pulgar.
function vistaFoco() {
  const espera = entreno.ejercicios.flatMap((x, i) => x.series.map((y, j) => ({ y, i, j }))).find((x) => x.y.pideRIR);
  if (actualI < 0 && !espera) { foco = false; return vistaEntreno(); }
  const cab = `<div class="foco-cab"><button class="icono-btn" data-accion="salir-foco" aria-label="Salir del modo foco">✕</button><span class="tenue">${esc(entreno.nombre)}</span></div>`;
  if (espera) {
    const e = entreno.ejercicios[espera.i];
    return `<div class="foco">${cab}<p class="foco-ej">${esc(ejercicio(e.id)?.nombre || e.id)}</p>
      <p class="foco-serie">Hecha: ${serieTxt(e.id, espera.y)}</p>${pideRIR(espera.i, espera.j)}<div id="zona-descanso"></div></div>`;
  }
  const e = entreno.ejercicios[actualI], s = e.series[actualJ], o = objetivoSerie(e, actualJ), a = s.ant, modo = modoReg(e.id);
  const nSeries = e.series.filter((x) => !x.calentamiento).length, nActual = e.series.slice(0, actualJ + 1).filter((x) => !x.calentamiento).length;
  const v = valoresFoco(e, s, o);
  const paso = (c, titulo, texto) => `<div class="foco-paso"><button data-accion="foco-paso" data-c="${c}" data-d="-1" aria-label="Menos ${titulo}">−</button>
    <div><b>${texto}</b><span>${titulo}</span></div><button data-accion="foco-paso" data-c="${c}" data-d="1" aria-label="Más ${titulo}">+</button></div>`;
  return `<div class="foco">${cab}
    <p class="foco-ej">${esc(ejercicio(e.id)?.nombre || e.id)}</p>
    <p class="foco-serie">${s.calentamiento ? 'Calentamiento' : `Serie ${nActual} de ${nSeries}`}${o && modo !== 'tiempo' ? ` · busca ${rirObjTxt(o.rir)}` : ''}</p>
    <div class="foco-pasos">${paso('peso', { peso: 'kg', corporal: 'kg de lastre', asistido: 'kg de ayuda', tiempo: 'kg de lastre' }[modo], kg(v.peso))}${paso('reps', modo === 'tiempo' ? 'segundos' : 'reps', v.reps || '—')}</div>
    ${a && !vacio(a.reps) ? `<p class="tenue foco-ant">La última vez: ${serieTxt(e.id, a)}${!vacio(a.rir) ? ` · RIR ${esc(a.rir)}` : ''}</p>` : ''}
    <button class="principal foco-hecha" data-accion="serie-hecha" data-i="${actualI}" data-j="${actualJ}">✓ Hecha</button>
    ${puedePrecio(e, actualI) ? `<button class="ancho" data-accion="precio" data-i="${actualI}">¿Hasta el fallo? Mira el precio</button>` : ''}
    ${sinPeso(e) ? `<button class="ancho" data-accion="rampa" data-i="${actualI}">Encuentra tu peso</button>` : ''}
    <button class="ancho" data-accion="salir-foco">Ver todo el entreno</button>
    <div id="zona-descanso"></div></div>`;
}
const valoresFoco = (e, s, o) => ({ peso: vacio(s.peso) ? o?.peso ?? num(s.ant?.peso) : num(s.peso), reps: num(s.reps) || o?.reps || num(s.ant?.reps) || 0 });
setInterval(() => {
  const z = $('.resumen-entreno');
  if (z && entreno && !$('#capa').hidden) z.innerHTML = resumenEntreno();
}, 1000);
// Aviso del final del descanso: dos pitidos cortos (se quita en Perfil) y la pantalla encendida durante el entreno.
let audio = null, bloqueoPantalla = null;
function prepararSonido() {
  if (estado.sinSonido) return;
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch { /* sin sonido */ }
}
function pitar() {
  if (estado.sinSonido || !audio || audio.state !== 'running') return;
  for (const [cuando, tono] of [[0, 880], [0.22, 1175]]) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + cuando;
    o.frequency.value = tono; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.2);
  }
}
async function pantallaEncendida(si) {
  try {
    if (si && !bloqueoPantalla && document.visibilityState === 'visible') {
      const b = await navigator.wakeLock?.request('screen');
      if (!b) return;
      if (!entreno) { b.release(); return; }
      bloqueoPantalla = b; b.addEventListener('release', () => { if (bloqueoPantalla === b) bloqueoPantalla = null; });
    } else if (!si && bloqueoPantalla) { const b = bloqueoPantalla; bloqueoPantalla = null; await b.release(); }
  } catch { /* el móvil no lo permite (por ejemplo, con poca batería) */ }
}
function pintarDescanso() {
  const zona = $('#zona-descanso');
  const resto = Math.max(0, Math.round((temporizador.fin - Date.now()) / 1000));
  if (!temporizador.fin || resto <= 0) {
    if (temporizador.fin && !temporizador.saltado) { navigator.vibrate?.([200, 100, 200]); pitar(); }
    temporizador.saltado = false;
    if (temporizador.fin) { temporizador.fin = 0; guardarEntreno(); }
    if (zona) zona.innerHTML = '';
    clearInterval(temporizador.id); return;
  }
  if (!zona) return;
  const mm = String(Math.floor(resto / 60)).padStart(1, '0');
  const ss = String(resto % 60).padStart(2, '0');
  // Anillo rojo que se vacía mientras descansas. Se dibuja una vez y cada segundo solo cambian
  // el número y el anillo, para que no parpadee.
  const total = Math.max(temporizador.total || 0, resto), R = 26, L = 2 * Math.PI * R;
  if (resto <= 3 && resto !== temporizador.ultimoTic) { temporizador.ultimoTic = resto; navigator.vibrate?.(10); }
  let caja = zona.querySelector('.descanso');
  if (!caja) {
    zona.innerHTML = `<div class="descanso${temporizador.nuevo ? ' entra' : ''}">
      <div class="anillo"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${R}" class="anillo-fondo"/>
        <circle cx="32" cy="32" r="${R}" class="anillo-lleno" stroke-dasharray="${L.toFixed(1)}"/></svg>
        <span class="tiempo"></span></div>
      <span class="crece descanso-txt">Descanso</span>
      ${HIERRO ? '<button class="mini" data-accion="descanso-menos">−15 s</button>' : ''}<button class="mini" data-accion="descanso-mas">+15 s</button><button class="mini" data-accion="descanso-fin">Saltar</button></div>`;
    caja = zona.querySelector('.descanso');
    temporizador.nuevo = false;
  }
  caja.classList.toggle('final', resto <= 3);
  caja.querySelector('.tiempo').textContent = `${mm}:${ss}`;
  caja.querySelector('.anillo-lleno').setAttribute('stroke-dashoffset', (L * (1 - resto / total)).toFixed(1));
}
function iniciarDescanso(seg = config.descansoPorDefectoSegundos) {
  clearInterval(temporizador.id);
  temporizador.fin = Date.now() + seg * 1000;
  temporizador.total = seg;
  temporizador.nuevo = true;
  pintarDescanso();
  temporizador.id = setInterval(pintarDescanso, 1000);
  guardarEntreno();
}
function ajustarNotas() { document.querySelectorAll('.nota-ej').forEach((t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; }); }
function refrescarEntreno() { guardarEntreno(); const y = $('#capa').scrollTop; abrirCapa(vistaEntreno()); ajustarNotas(); $('#capa').scrollTop = y; pintarDescanso(); }

// ---------- Récords ----------
// Mejores marcas de un ejercicio en el historial (sin contar el entreno en curso).
function mejoresMarcas(id, historial = estado.historial) {
  const m = { peso: 0, rm: 0, vol: 0, reps: 0, ayuda: null };
  for (const h of historial) for (const e of h.ejercicios) if (e.id === id) for (const x of e.series) {
    const peso = num(x.peso), reps = num(x.reps);
    if (!(reps > 0)) continue;
    m.reps = Math.max(m.reps, reps); m.ayuda = m.ayuda == null ? peso : Math.min(m.ayuda, peso);
    if (!(peso > 0)) continue;
    m.peso = Math.max(m.peso, peso); if (rmFiable(x)) m.rm = Math.max(m.rm, unoRM(peso, reps, x.rir)); m.vol = Math.max(m.vol, peso * reps);
  }
  return m;
}
// ¿Esta serie supera alguna marca anterior? Solo cuenta si ya habías hecho el ejercicio antes.
// Aviso flotante breve (récord, etc.) que se va solo.
function destello(html, clase = '') {
  document.querySelector('.destello')?.remove();
  const el = document.createElement('div');
  el.className = `destello ${clase}`; el.innerHTML = html;
  document.body.append(el);
  setTimeout(() => el.classList.add('fuera'), 2200);
  setTimeout(() => el.remove(), 2700);
}
function esRecord(id, serie, antes = mejoresMarcas(id)) {
  const peso = num(serie.peso), reps = num(serie.reps), modo = modoReg(id);
  if (modo !== 'peso') {
    if (!(reps > 0) || !antes.reps) return null;
    if (modo === 'asistido') return peso < antes.ayuda ? { tipo: 'Menos ayuda', valor: `${kg(peso)} kg`, antes: kg(antes.ayuda) } : null;
    if (peso > antes.peso) return { tipo: 'Más lastre', valor: `${kg(peso)} kg`, ...(antes.peso ? { antes: kg(antes.peso) } : {}) };
    if (reps > antes.reps) return { tipo: modo === 'tiempo' ? 'Más tiempo' : 'Más repeticiones', valor: modo === 'tiempo' ? `${reps} s` : String(reps), antes: String(antes.reps) };
    return null;
  }
  if (!(peso > 0 && reps > 0) || !(antes.peso > 0)) return null;
  if (peso > antes.peso) return { tipo: 'Mayor peso', valor: `${kg(peso)} kg`, antes: `${kg(antes.peso)}` };
  if (rmFiable(serie) && antes.rm > 0 && unoRM(peso, reps, serie.rir) > antes.rm + 0.05) return { tipo: 'Mejor 1RM estimado', valor: `${kg(unoRM(peso, reps, serie.rir))} kg`, antes: `${kg(antes.rm)}` };
  if (peso * reps > antes.vol) return { tipo: HIERRO ? 'Mayor volumen' : 'Mejor serie', valor: `${kg(peso)} kg × ${reps}` };
  return null;
}
function recordsDelEntreno(ejercicios, historial = estado.historial) {
  const lista = [];
  for (const e of ejercicios) {
    const antes = mejoresMarcas(e.id, historial);
    let mejor = null;
    for (const x of e.series) { const r = esRecord(e.id, x, antes); if (r && (!mejor || r.tipo === 'Mayor peso')) mejor = r; }
    if (mejor) lista.push({ id: e.id, nombre: ejercicio(e.id)?.nombre || e.id, ...mejor });
  }
  return lista;
}

// ---------- Fin de entreno ----------
let finEntreno = null;
const duracionTxt = (seg) => (seg >= 3600 ? `${Math.floor(seg / 3600)} h${seg % 3600 >= 60 ? ` ${Math.floor((seg % 3600) / 60)} min` : ''}` : `${Math.max(1, Math.round(seg / 60))} min`);
function datosFin(h) {
  const series = h.ejercicios.reduce((n, e) => n + e.series.length, 0);
  const volumen = volumenDe(h);
  const seg = h.duracionSeg ?? (h.duracionMin || 0) * 60;
  const dur = duracionTxt(seg);
  return { series, volumen: `${miles(volumen)} kg`, dur, zonas: zonasRutina(h.ejercicios.map((e) => ejercicio(e.id)).filter(Boolean)) };
}
const miles = (v) => kg(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
// RIR medio de cada ejercicio (null si no se apuntó): ordena los discos de la barra.
const mediasRIR = (h) => h.ejercicios.map((e) => { const l = e.series.filter((x) => !vacio(x.rir)); return l.length ? l.reduce((n, x) => n + num(x.rir), 0) / l.length : null; });
function finHierro() {
  const { h, records, logros } = finEntreno, d = datosFin(h), series = h.ejercicios.flatMap((e) => e.series), conRIR = series.filter((x) => !vacio(x.rir)), al0 = conRIR.filter((x) => num(x.rir) <= 0).length;
  const { cambio, anterior } = cambioVolumen(), social = S.fin();
  return `<div class="fin-entreno fin-hierro">
    <p class="fin-pre">Entreno completado</p><h1 class="titulo-aura fin-titulo">${esc(h.nombre)}</h1>
    <p class="tenue">${fechaCorta(h.fecha)} · ${plural(h.ejercicios.length, 'ejercicio', 'ejercicios')}</p>
    <div class="fin-barra">${barraCargada(mediasRIR(h), 140, 390, 28)}</div>
    <p class="tenue">Cada pareja es un ejercicio. Por dentro, el más exigente.</p>
    <div class="fin-cifras"><div><b>${d.dur}</b><span>Duración</span></div><div><b>${d.volumen}</b><span>Volumen</span></div><div><b>${d.series}</b><span>Series</span></div></div>
    <div class="fin-resumen"><p>${conRIR.length ? `<b>${nEfectivas(series)} de ${conRIR.length}</b> series efectivas<br><b>${al0}</b> al fallo${conRIR.length < series.length ? `<br><b>${series.length - conRIR.length}</b> sin RIR` : ''}` : 'Sin RIR apuntado: no sé lo cerca del fallo que has ido'}</p>
      ${cambio != null ? `<p><b>${cambio >= 0 ? '+' : '−'}${Math.abs(cambio)} %</b> volumen<br>frente al ${fechaCorta(anterior.fecha)}</p>` : ''}</div>
    <h2>¿Qué tal la sesión?</h2>
    <div class="fila valorar">${['Fácil', 'Bien', 'Dura'].map((v) => `<button class="crece${h.valoracion === v ? ' principal' : ''}" data-accion="valorar" data-v="${v}">${v}</button>`).join('')}</div>
    ${tarjetaPasarNumeros()}${tarjetaHoyFrente(h)}
    <div class="fin-cuerpo">${svgCuerpo(d.zonas, 'Músculos trabajados')}</div>
    ${logros?.length ? `<h2>Logro desbloqueado</h2>${logros.map((l) => `<div class="fila fin-fila">${ico('estrella')}<div class="crece"><b>${esc(l.nombre)}</b><p class="tenue">${esc(l.txt)}</p></div></div>`).join('')}` : ''}
    ${records.length ? `<h2>Récords de hoy</h2>${records.map((r) => `<div class="fila fin-fila">${MEDALLA}<div class="crece"><b>${esc(r.nombre)}</b><p class="tenue">${esc(r.tipo)}</p></div><div class="fin-valor"><b>${esc(r.valor)}</b>${r.antes ? `<small>antes ${esc(r.antes)}</small>` : ''}</div></div>`).join('')}` : ''}
    ${bloqueMedio(h, 'fin')}
    ${social?.panel || ''}${social?.boton || ''}
    <button class="${social?.boton ? '' : 'principal '}ancho" style="margin-top:10px" data-accion="compartir-entreno">${ico('compartir')} Compartir en Instagram</button>
    <button class="ancho" style="margin-top:10px" data-accion="cerrar-fin">${social?.volver || 'Volver al inicio'}</button>
    <button class="ancho enlace" data-accion="reabrir-entreno">Aún no había terminado</button></div>`;
}
const tarjetaPasarNumeros = () => (estado.rirPalabras && estado.historial.length >= 8 ? `<div class="tarjeta"><h3>¿Pasamos a números?</h3><p class="tenue">Ya llevas ${estado.historial.length} entrenos notando lo que te queda. Con números (0, 1, 2, 3…) la app afina mucho más.</p><button class="ancho" data-accion="pasar-numeros">Sí, probar con números</button></div>` : '');
// Volumen frente al entreno anterior de la misma rutina. Si aquel no guardó el calentamiento, se comparan solo las series de trabajo.
function cambioVolumen() {
  const { h, anterior } = finEntreno, medir = anterior?.cal ? volumenDe : volumenTrabajo, va = anterior ? medir(anterior) : 0;
  return { anterior, cambio: va ? Math.round(((medir(h) - va) / va) * 100) : null };
}
function vistaFinEntreno() {
  if (HIERRO) return finHierro();
  const { h, records } = finEntreno, d = datosFin(h), social = S.fin();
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
    ${tarjetaPasarNumeros()}
    ${tarjetaHoyFrente(h)}
    <div class="fin-cuerpo">${svgCuerpo(d.zonas, 'Músculos trabajados')}</div>
    ${finEntreno.logros?.length ? `<h3 class="titulo-rojo">Logro desbloqueado</h3>${finEntreno.logros.map((l) => `<div class="fila logro nuevo">${ico('estrella')}<div class="crece"><b>${esc(l.nombre)}</b><p class="tenue">${esc(l.txt)}</p></div></div>`).join('')}` : ''}
    ${records.length ? `<h3 class="titulo-rojo">Récords de hoy</h3>
      ${records.map((r) => `<div class="fila fin-record">${MEDALLA}<div class="crece"><b>${esc(r.nombre)}</b><p class="tenue">${esc(r.tipo)}: ${esc(r.valor)}</p></div></div>`).join('')}` : ''}
    ${bloqueMedio(h, 'fin')}
    ${social?.panel || ''}${social?.boton || ''}
    <button class="${social?.boton ? '' : 'principal '}ancho" style="margin-top:10px" data-accion="compartir-entreno">${ico('compartir')} Compartir en Instagram</button>
    <button class="ancho" style="margin-top:10px" data-accion="cerrar-fin">${social?.volver || 'Volver al inicio'}</button>
    <button class="ancho enlace" data-accion="reabrir-entreno">Aún no había terminado</button>
  </div>`;
}

// Hoy frente a la última vez. Solo describe el día: para saber si progresas hace falta la tendencia de varias semanas.
function tarjetaHoyFrente(h) {
  const lista = A.hoyFrenteAnterior(estado.historial, h).slice(0, 3);
  if (!lista.length) return '';
  const linea = (id, s) => `${serieTxt(id, s)} ${HIERRO ? (s.aprox ? 'R≈' : 'R') : s.aprox ? '≈' : '@'}${esc(s.rir)}`;
  return `<div class="tarjeta invisible-fin">
    <p class="fin-pre">Hoy frente a la última vez</p>
    <p class="tenue">${T('En esto hoy has hecho más que la última vez.', '¡En esto hoy has hecho más que la última vez! 💪')}</p>
    ${lista.map((x) => `<div class="inv-fila">
      <b>${esc(nombreEj(x.id))}</b>
      <div class="inv-comp"><span class="tenue">${fechaCorta(x.fecha)}</span><span>${linea(x.id, x.antes)}</span><span class="flecha">→</span><span class="hoy">${linea(x.id, x.ahora)}</span></div>
      <p class="inv-txt">${x.tipo === 'peso' ? `${kg(x.dif)} kg ${modoReg(x.id) === 'asistido' ? 'menos de ayuda' : 'más'}, sin acercarte más al fallo.` : `Te daban para unas ${Math.round(x.dif)} repeticiones más por serie, con el mismo peso.`}</p>
    </div>`).join('')}
    <p class="tenue nota">Un día suelto puede ser un buen día. Si se repite, es que progresas.</p></div>`;
}

const volumenTrabajo = (h) => h.ejercicios.reduce((n, e) => n + volEjercicio(e), 0);
// El calentamiento se guarda aparte (h.cal) y solo suma en el volumen: no toca récords, series ni recuperación.
// Los entrenos sin h.cal son de antes de guardarlo.
const volumenDe = (h) => volumenTrabajo(h) + (h.cal || []).reduce((n, x) => n + volSerie(x.id, x), 0);
function tarjetaHuellaFin() {
  const { h } = finEntreno, { anterior, cambio } = cambioVolumen();
  const series = h.ejercicios.flatMap((e) => e.series), conRIR = series.filter((x) => !vacio(x.rir));
  const val = h.valoracion;
  return `<div class="tarjeta huella-fin">
    <div class="fila"><b class="crece">Huella del entreno</b>${cambio != null ? `<span class="${cambio >= 0 ? 'sube' : 'baja'}">${cambio >= 0 ? '+' : ''}${cambio} % volumen</span>` : ''}</div>
    ${huellaRIR(series, true)}
    <p class="tenue">${conRIR.length ? `${nEfectivas(series)} de ${conRIR.length} series efectivas · ${conRIR.filter((x) => num(x.rir) <= 0).length} al fallo${conRIR.length < series.length ? ` · ${series.length - conRIR.length} sin RIR` : ''}` : 'Sin RIR apuntado: no sé lo cerca del fallo que has ido'}${anterior ? ` · frente al ${fechaCorta(anterior.fecha)}` : ''}</p>
    <p class="valorar-txt">¿Qué tal la sesión?</p>
    <div class="fila valorar">${['Fácil', 'Bien', 'Dura'].map((v) => `<button class="crece${val === v ? ' principal' : ''}" data-accion="valorar" data-v="${v}">${v}</button>`).join('')}</div>
  </div>`;
}

// Imagen de historia (1080×1920) para compartir.
async function imagenEntreno() {
  const { h, records } = finEntreno, d = datosFin(h);
  if (HIERRO) return imagenEntrenoHierro({ nombre: h.nombre, fecha: new Date(`${h.fecha}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }), datos: d, medias: mediasRIR(h), cuerpo: svgCuerpo(d.zonas), records, medalla: MEDALLA });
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
// Un decimal, menos en los cuartos de kilo (61,25), que son pesos de verdad y redondeados cambiarían.
const kg = (v) => String(Math.abs(v) < 1000 && Number.isInteger(v * 4) ? v : Math.round(v * 10) / 10).replace('.', ',');
// El peso tal cual, para las casillas y para lo que se guarda: aquí no se redondea nada.
const pesoTxt = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
const fechaCorta = (f) => new Date(`${f}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '');
const fechaLarga = (f) => new Date(`${f}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
// 1RM estimado con Epley usando el RIR: las reps hasta el fallo son las hechas + las que te quedaban.
// peso × (1 + (reps + RIR) ÷ 30). Con 1 repetición al fallo es el propio peso.
// Con mucha reserva (más de RIR 3) la estimación falla demasiado para darla por récord.
const rmFiable = (s) => vacio(s.rir) || num(s.rir) <= config.seriesEfectivasRIRMax;
const unoRM = (peso, reps, rir) => { const r = num(reps) + (vacio(rir) ? 0 : num(rir)); return r <= 1 ? peso : peso * (1 + r / 30); };
// Serie efectiva: acaba cerca del fallo (RIR 3 o menos). Si no se apuntó el RIR no se sabe, así que no se cuenta como tal.
const efectiva = (s) => !s.calentamiento && !vacio(s.rir) && num(s.rir) <= config.seriesEfectivasRIRMax;
const nEfectivas = (series) => series.filter(efectiva).length;
// Para el trabajo de cada músculo también suman las series sin RIR: la serie se hizo, solo falta saber lo cerca del fallo.
const nTrabajo = (series) => series.filter((s) => !s.calentamiento && (vacio(s.rir) || efectiva(s))).length;
const efectivasTxt = (series) => (series.some((s) => !vacio(s.rir)) ? plural(nEfectivas(series), 'serie efectiva', 'series efectivas') : plural(series.length, 'serie', 'series'));
// Huella de RIR: una barrita por serie, con la altura y el color de su zona.
function huellaRIR(series, grande = false) {
  if (!series.length) return '';
  const alto = { z0: 100, z12: 82, z3: 58, z4: 34 };
  return `<div class="huella${grande ? ' grande' : ''}" aria-label="Huella de RIR">${series.map((x, k) => {
    const z = zonaRIR(x.rir)?.clase || 'sin';
    return `<i class="h-${z}" style="height:${alto[z] || 70}%;--k:${k}"></i>`;
  }).join('')}</div>`;
}

// Todas las veces que se ha hecho el ejercicio, de la más antigua a la más reciente.
function vecesEjercicio(id) {
  return estado.historial.flatMap((h) => h.ejercicios.filter((x) => x.id === id && x.series.length)
    .map((x) => ({ fecha: h.fecha, rutina: h.nombre, cal: (h.cal || []).filter((c) => c.id === id), series: x.series.map((s) => ({ peso: num(s.peso), reps: num(s.reps), rir: s.rir, ...(s.aprox ? { aprox: true } : {}) })) })));
}
// Lo que el plan deja ver (gratis: últimos N días). Se guarda todo igualmente.
function filtrarPorPlan(veces) {
  const limite = plan().diasProgresion;
  const desde = limite ? iso(Date.now() - limite * 864e5) : '0000';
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
// Ejercicios sin peso que comparar: la gráfica es de repeticiones (o segundos) de la mejor serie de cada día.
function graficaReps(veces, id) {
  const dias = {};
  for (const v of veces) for (const x of v.series) if (x.reps > 0 && !(dias[v.fecha]?.reps >= x.reps)) dias[v.fecha] = x;
  const fs = Object.keys(dias).sort().slice(-10);
  if (!fs.length) return '<p class="tenue">Tu gráfica aparecerá aquí cuando entrenes este ejercicio.</p>';
  return `<p class="tenue">${modoReg(id) === 'tiempo' ? 'Segundos' : 'Repeticiones'} de tu mejor serie de cada día.</p>${barras(fs.map((f) => dias[f].reps), fs.map((f) => fechaCorta(f).replace(' ', '\n')), null)}`;
}
function graficaPeso(veces, id) {
  // Mejor serie de cada día: más peso; a igual peso, más repeticiones.
  const porDia = {}, modo = id ? modoReg(id) : 'peso';
  if (modo !== 'peso') return graficaReps(veces, id);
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
  // Fuerza real: el peso que moverías a 10 reps dejando 2 en reserva, sea cual sea la serie que hiciste.
  const fr = {};
  if (id) for (const f of A.fuerzaIgualEsfuerzo(estado.historial, id)) fr[f.fecha] = f.suave;
  const W = 340, H = 190, iz = 40, de = 14, ar = 14, ab = 30;
  const pesos = dias.map((d) => porDia[d].peso);
  const frs = dias.map((d) => fr[d]).filter((v) => v > 0);
  let lo = Math.min(...pesos, ...frs), hi = Math.max(...pesos, ...frs);
  const margen = Math.max(2.5, (hi - lo) * 0.15);
  lo = Math.max(0, Math.floor((lo - margen) / 2.5) * 2.5); hi = Math.ceil((hi + margen) / 2.5) * 2.5;
  const x = (i) => (dias.length === 1 ? (iz + W - de) / 2 : iz + (i * (W - iz - de)) / (dias.length - 1));
  const y = (v) => ar + (1 - (v - lo) / (hi - lo)) * (H - ar - ab);
  const linea = dias.map((d, i) => `${x(i).toFixed(1)},${y(porDia[d].peso).toFixed(1)}`).join(' ');
  const lineaFR = dias.map((d, i) => (fr[d] ? `${x(i).toFixed(1)},${y(fr[d]).toFixed(1)}` : '')).filter(Boolean).join(' ');
  const marcasY = [hi, (hi + lo) / 2, lo].map((v) => `<line x1="${iz}" x2="${W - de}" y1="${y(v)}" y2="${y(v)}" stroke="#2B2B2B"/>
    <text x="${iz - 6}" y="${y(v) + 4}" text-anchor="end" fill="#B4B2A9" font-size="11">${kg(v)}</text>`).join('');
  const idxX = [...new Set([0, Math.floor((dias.length - 1) / 2), dias.length - 1])];
  const marcasX = idxX.map((i) => `<text x="${x(i)}" y="${H - 10}" text-anchor="${dias.length === 1 ? 'middle' : i === 0 ? 'start' : i === dias.length - 1 ? 'end' : 'middle'}" fill="#B4B2A9" font-size="11">${fechaCorta(dias[i])}</text>`).join('');
  // Datos para recorrer la gráfica con el dedo.
  const puntos = dias.map((d, i) => ({ x: +(x(i) / W * 100).toFixed(2), f: fechaCorta(d), p: porDia[d].peso, r: porDia[d].reps, rir: porDia[d].rir ?? '', fr: fr[d] ? Math.round(fr[d] * 2) / 2 : null }));
  const v = id && esRemix() ? A.veredicto(estado.historial, id) : null, ref = id ? A.referencia(estado.historial, id) : null;
  const frase = v && v.estado !== 'faltan' ? `<button class="frase-veredicto" data-accion="ver-veredicto" data-id="${esc(id)}">${R.etiqueta(v.estado)}<span class="tenue">en ${plural(Math.max(1, Math.round(v.semanas)), 'semana', 'semanas')}</span><span class="flecha">›</span></button>`
    : ref ? `<p class="frase-fuerza">Tu fuerza real ahora: <b>${kg(Math.round(ref * 2) / 2)} kg</b> a 10 repeticiones dejando 2</p>` : '';
  return `${frase}<div class="scrub" data-puntos='${JSON.stringify(puntos)}'><svg class="montana dibuja" viewBox="0 0 ${W} ${H}" role="img" aria-label="Peso levantado y fuerza real de cada día">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D62828" stop-opacity=".45"/><stop offset="1" stop-color="#D62828" stop-opacity=".02"/></linearGradient></defs>
    ${marcasY}
    ${dias.length > 1 ? `${lineaFR ? `<polygon points="${x(0)},${H - ab} ${lineaFR} ${x(dias.length - 1)},${H - ab}" fill="url(#g)" class="area"/>` : ''}
    <polyline class="trazo gris" pathLength="1" points="${linea}" fill="none" stroke="#8A8984" stroke-width="2" stroke-linejoin="round"/>
    ${lineaFR ? `<polyline class="trazo" pathLength="1" points="${lineaFR}" fill="none" stroke="#D62828" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` : ''}` : ''}
    ${dias.map((d, i) => { const z = zonaRIR(porDia[d].rir); return `<circle cx="${x(i)}" cy="${y(porDia[d].peso)}" r="4.5" fill="${COLOR_ZONA[z?.clase] || '#F1EFE8'}" stroke="#121212" stroke-width="1.5"/>`; }).join('')}
    ${marcasX}</svg><div class="scrub-linea" hidden></div><div class="scrub-info" hidden></div></div>
    <div class="leyenda-rir"><span><i class="raya gris"></i>Peso levantado</span>${lineaFR ? '<span><i class="raya"></i>Fuerza real</span>' : ''}${Object.entries({ z0: 'Fallo', z12: 'RIR 1-2', z3: 'RIR 3', z4: '4+' }).map(([k, t]) => `<span><i style="background:${COLOR_ZONA[k]}"></i>${t}</span>`).join('')}</div>`;
}

// Medalla roja y blanca para cada récord.
const MEDALLA = `<svg class="medalla" viewBox="0 0 32 40" aria-hidden="true">
  <path d="M8 2h6l4 12h-6zM24 2h-6l-4 12h6z" fill="#D62828"/><path d="M14 2h4l-2 6z" fill="#8E1B1B"/>
  <circle cx="16" cy="26" r="11" fill="#121212" stroke="#D62828" stroke-width="2.5"/>
  <path d="M16 19.5l2 4.1 4.5.6-3.3 3.1.8 4.4-4-2.1-4 2.1.8-4.4-3.3-3.1 4.5-.6z" fill="#F1EFE8"/></svg>`;
function tablaRecords(veces, id) {
  const modo = modoReg(id);
  const mejor = (valor, vale = (s) => s.peso > 0) => {
    let m = null;
    for (const v of veces) for (const s of v.series) {
      if (!(s.reps > 0) || !vale(s)) continue;
      const val = valor(s);
      if (!m || val > m.val || (val === m.val && s.reps > m.s.reps)) m = { val, s, fecha: v.fecha };
    }
    return m;
  };
  const peso = mejor((s) => s.peso), rm = mejor((s) => unoRM(s.peso, s.reps, s.rir), (s) => s.peso > 0 && rmFiable(s)), vol = mejor((s) => s.peso * s.reps);
  const fila = (nombre, r, valor, detalle) => `<div class="record${r ? '' : ' vacio-record'}">${MEDALLA}
    <div class="crece"><div class="nombre">${nombre}</div><div class="tenue">${r ? detalle : 'Aún sin récord'}</div></div>
    <div class="valor">${r ? valor : '—'}</div></div>`;
  if (modo !== 'peso') {
    const reps = mejor((s) => s.reps, () => true), ayuda = mejor((s) => -s.peso, () => true), det = (x) => x && `${serieTxt(id, x.s)} · ${fechaCorta(x.fecha)}`;
    return `<div class="records">${modo === 'asistido' ? fila('Menos ayuda', ayuda, ayuda && `${kg(ayuda.s.peso)} kg`, det(ayuda)) : fila(modo === 'tiempo' ? 'Más tiempo' : 'Más repeticiones', reps, reps && (modo === 'tiempo' ? `${reps.s.reps} s` : reps.s.reps), det(reps))}
      ${modo !== 'asistido' ? fila('Más lastre', peso, peso && `${kg(peso.val)} kg`, det(peso)) : ''}</div>`;
  }
  return `<div class="records">
    ${fila('Mayor peso', peso, peso && `${kg(peso.val)} kg`, peso && `${kg(peso.val)} kg × ${peso.s.reps} · ${fechaCorta(peso.fecha)}`)}
    ${fila('Mejor 1RM estimado', rm, rm && `${kg(rm.val)} kg`, rm && `Con ${kg(rm.s.peso)} kg × ${rm.s.reps} · ${fechaCorta(rm.fecha)}`)}
    ${fila(HIERRO ? 'Mayor volumen' : 'Mejor serie', vol, vol && `${kg(vol.val)} kg`, vol && `${kg(vol.s.peso)} kg × ${vol.s.reps} · ${fechaCorta(vol.fecha)}`)}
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

const elegirDesdeLista = () => !!pantallaEj?.elegir; // al elegir un ejercicio no se enseña nada de REMIX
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
    <div class="tarjeta con-titulo"><h3 class="titulo-rojo">Tu fuerza en este ejercicio</h3>${graficaPeso(visibles, id)}${avisoPlan(ocultas, limite, 'entrenos')}</div>
    ${elegirDesdeLista() ? '' : R.avisoEjercicio(id)}
    <div class="tarjeta con-titulo"><h3 class="titulo-rojo">Récords</h3>${tablaRecords(veces, id)}</div>
    ${modoReg(id) === 'peso' ? escaleraReps(visibles) : ''}`;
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
    ${esPropio(id) ? '' : `<div class="tarjeta">${pasosTecnica(e.comoSeHace)}${bloque('Anatomía', e.anatomia)}${bloque('Para qué', e.explicacion)}</div>`}`;
}
function pestanaHistorial(id) {
  const { visibles, ocultas, limite } = filtrarPorPlan(vecesEjercicio(id));
  if (!visibles.length && !ocultas) return '<div class="vacio">Todavía no has hecho este ejercicio.</div>';
  return `${calendarioMes(visibles)}${avisoPlan(ocultas, limite, 'entrenos')}
    ${[...visibles].reverse().map((v) => {
      const volumen = volEjercicio({ id, series: [...v.series, ...v.cal] }), modo = modoReg(id);
      return `<div class="tarjeta"><h3 class="capitalizar">${esc(fechaLarga(v.fecha))}</h3>
        <p class="tenue">${esc(v.rutina)} · ${plural(v.series.length, 'serie', 'series')}${volumen ? ` · ${kg(volumen)} kg en total` : ''}</p>
        <table class="series historial"><tr><th>Serie</th><th>${COLUMNA_PESO[modo]}</th><th>${modo === 'tiempo' ? 'Seg' : 'Reps'}</th><th>RIR</th>${modo === 'peso' ? '<th>1RM est.</th>' : ''}</tr>
        ${v.series.map((s, j) => `<tr><td>${j + 1}</td><td>${kg(s.peso)}</td><td>${s.reps}</td><td class="${zonaRIR(s.rir) ? `rir-celda ${zonaRIR(s.rir).clase}` : ''}">${rirTxt(s)}</td>${modo === 'peso' ? `<td class="tenue">${s.peso && s.reps ? kg(unoRM(s.peso, s.reps, s.rir)) : '—'}</td>` : ''}</tr>`).join('')}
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
    ${esPropio(id) && e && !e.borrado ? `<div class="fila acciones-propio"><button class="crece" data-accion="editar-mi-ej" data-id="${esc(id)}">Editar</button><button class="crece" data-accion="borrar-mi-ej" data-id="${esc(id)}">Eliminar</button></div>` : ''}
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
  segundos: { titulo: 'Segundos', min: 5, max: 300, paso: 5, inicial: 30, texto: (n) => `${n} s` },
  // Descanso: de 15 en 15 segundos hasta 10 minutos; a mano se puede poner cualquier tiempo.
  descanso: { titulo: 'Descanso', min: 0, max: 600, paso: 15, inicial: 90, texto: (n) => (n ? mmss(n) : 'Sin descanso') },
};
// ruedaExtra: para ruedas que no rellenan una casilla (el descanso). Lleva cfg, actual, listo(n) y manual().
let ruedaInput = null, ruedaCfg = RUEDAS.reps, ruedaExtra = null, ruedaValores = [];
// Zonas de RIR: el color de RIRMix para cada nivel de esfuerzo.
function zonaRIR(v) {
  if (vacio(v)) return null;
  const n = num(v);
  if (n <= 0) return { clase: 'z0', nombre: 'Al fallo' };
  if (n <= 2) return { clase: 'z12', nombre: 'Zona RIRMix' };
  if (n <= 3) return { clase: 'z3', nombre: 'Cerca' };
  return { clase: 'z4', nombre: 'Reserva' };
}
function abrirRueda(input, extra = null) {
  cerrarRueda();
  ruedaInput = input; ruedaExtra = extra;
  ruedaCfg = extra?.cfg || RUEDAS[input?.dataset.rueda] || RUEDAS.reps;
  const { min, max, paso = 1, texto = (n) => n } = ruedaCfg;
  ruedaValores = Array.from({ length: Math.floor((max - min) / paso) + 1 }, (_, k) => min + k * paso);
  const actual = extra ? extra.actual : !vacio(input.value) ? num(input.value) : !vacio(input.placeholder) ? num(input.placeholder) : ruedaCfg.inicial;
  // El valor de la lista más cercano al actual (un descanso de 100 s cae en 1:45).
  const iActual = ruedaValores.reduce((m, v, k) => (Math.abs(v - actual) < Math.abs(ruedaValores[m] - actual) ? k : m), 0);
  const r = document.createElement('div');
  r.id = 'rueda';
  r.innerHTML = `<div class="rueda-hoja" role="dialog" aria-label="${esc(ruedaCfg.titulo)}">
      <p class="rueda-titulo">${esc(extra?.titulo || ruedaCfg.titulo)}</p>
      <div class="rueda-marco"><div class="rueda-lista" tabindex="0">
        ${ruedaValores.map((n, k) => {
          const z = input?.dataset.campo === 'rir' ? zonaRIR(n) : null;
          return `<div class="rueda-num" data-n="${n}" data-k="${k}">${esc(texto(n))}${z ? `<small class="zona-txt ${z.clase}">${z.nombre}</small>` : ''}</div>`;
        }).join('')}
      </div><div class="rueda-sel" aria-hidden="true"></div></div>
      <button class="principal ancho" data-accion="rueda-listo">Listo</button>
      <button class="rueda-manual" data-accion="rueda-manual">Escribir a mano</button>
      ${extra?.nota ? `<p class="tenue" style="text-align:center;margin:0">${esc(extra.nota)}</p>` : ''}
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
    if (el) lista.scrollTo({ top: Number(el.dataset.k) * RUEDA_ALTO, behavior: 'smooth' });
  });
  lista.scrollTop = iActual * RUEDA_ALTO;
  marcar();
}
function ruedaValor() {
  const lista = $('#rueda .rueda-lista');
  return lista ? ruedaValores[Math.min(ruedaValores.length - 1, Math.max(0, Math.round(lista.scrollTop / RUEDA_ALTO)))] : null;
}
function cerrarRueda() { $('#rueda')?.remove(); ruedaInput = null; ruedaExtra = null; }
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
// Recorrer una gráfica con el dedo: línea vertical, datos del día y un toque de vibración por punto.
document.addEventListener('pointerdown', (ev) => {
  const caja = ev.target.closest?.('.scrub');
  if (!caja) return;
  const puntos = JSON.parse(caja.dataset.puntos || '[]');
  if (!puntos.length) return;
  const linea = caja.querySelector('.scrub-linea'), info = caja.querySelector('.scrub-info');
  let ultimo = -1;
  const mover = (e) => {
    const r = caja.getBoundingClientRect();
    const pct = ((e.clientX - r.left) / r.width) * 100;
    let k = 0;
    puntos.forEach((pt, i) => { if (Math.abs(pt.x - pct) < Math.abs(puntos[k].x - pct)) k = i; });
    if (k === ultimo) return;
    ultimo = k;
    const pt = puntos[k];
    linea.hidden = info.hidden = false;
    linea.style.left = `${pt.x}%`;
    info.style.left = `${Math.min(80, Math.max(20, pt.x))}%`;
    info.innerHTML = `<b>${pt.f}</b> ${kg(pt.p)} kg × ${pt.r}${pt.rir !== '' ? ` ${HIERRO ? 'R' : '@'}${pt.rir}` : ''}${pt.fr ? `<br><span>Fuerza real ${kg(pt.fr)} kg</span>` : ''}`;
    navigator.vibrate?.(5);
  };
  const soltar = () => {
    linea.hidden = info.hidden = true;
    caja.removeEventListener('pointermove', mover);
    document.removeEventListener('pointerup', soltar);
    document.removeEventListener('pointercancel', soltar);
  };
  caja.setPointerCapture?.(ev.pointerId);
  caja.addEventListener('pointermove', mover);
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', soltar);
  mover(ev);
});
document.addEventListener('keydown', (ev) => { if (ev.key !== 'Escape') return; if ($('#dialogo')) cerrarDialogo(); else { cerrarVisor(); cerrarRueda(); cerrarHoja(); } });
function abrirEjercicio(id, opciones = {}) {
  pantallaEj = { id, pestana: 'ejercicio', volver: null, elegir: false, paso: null, ...opciones };
  abrirCapa(vistaPantallaEj());
}

// ---------- Crear un ejercicio ----------
// Para máquinas que no están en el catálogo: nombre, músculos, material y, si quieres, una foto.
// Cada músculo lleva el grupo del catálogo en el que cuenta.
const MUSCULOS_PROPIOS = { Pecho: 'Pecho', Dorsal: 'Espalda', Trapecio: 'Espalda', Lumbar: 'Espalda', Hombro: 'Hombro', 'Bíceps': 'Bíceps', 'Tríceps': 'Tríceps', Antebrazo: 'Antebrazo',
  Abdomen: 'Abdomen', 'Glúteo': 'Glúteo', 'Cuádriceps': 'Pierna', Isquiotibiales: 'Pierna', Aductores: 'Pierna', Gemelo: 'Gemelo' };
const MATERIALES_PROPIOS = ['Máquina', 'Polea', 'Barra', 'Mancuernas', 'Multipower', 'Peso corporal', 'Otro'];
let borrador = null; // { id, nombre, material, principales, secundarios, foto, volver, elegir }
function vistaCrearEj() {
  const b = borrador;
  const chips = (rol) => `<div class="chips-ejercicios">${Object.keys(MUSCULOS_PROPIOS).map((m) => `<button class="chip ${b[rol].includes(m) ? (rol === 'principales' ? 'coral' : 'coral suave') : 'linea'}" data-accion="musculo-mi-ej" data-rol="${rol}" data-m="${m}" aria-pressed="${b[rol].includes(m)}">${m}</button>`).join('')}</div>`;
  return `${cabecera(b.id ? 'Editar ejercicio' : 'Crear ejercicio', 'volver-mi-ej', '‹')}
    <label class="campo">Nombre<input id="e-nombre" maxlength="60" autocomplete="off" placeholder="Por ejemplo, Press convergente" value="${esc(b.nombre)}"></label>
    <label class="campo">Con qué se hace<select id="e-material">${MATERIALES_PROPIOS.map((m) => `<option ${m === b.material ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
    <h3>Músculos principales</h3>${chips('principales')}
    <h3>Músculos secundarios <span class="tenue">(si los hay)</span></h3>${chips('secundarios')}
    <h3>Foto <span class="tenue">(si quieres)</span></h3>
    ${b.foto ? `<div class="foto-mi-ej"><img src="${esc(b.foto)}" alt="Foto del ejercicio"></div>` : '<p class="tenue">Haz una foto de la máquina o la polea y saldrá donde los demás ejercicios tienen la animación. Sin foto, sale el cuerpo con los músculos.</p>'}
    <div class="fila"><label class="boton crece" style="text-align:center">${b.foto ? 'Cambiar foto' : 'Añadir foto'}<input type="file" id="foto-mi-ej" accept="image/*" hidden></label>
      ${b.foto ? '<button class="crece" data-accion="quitar-foto-mi-ej">Quitar foto</button>' : ''}</div>
    <p id="error" class="tenue" role="alert" style="color:var(--ambar)"></p>
    <button class="principal ancho" data-accion="guardar-mi-ej">${b.id ? 'Guardar cambios' : b.elegir ? (catalogoActual?.titulo.startsWith('Añadir') ? 'Crear y añadir' : 'Crear y usar') : 'Crear ejercicio'}</button>`;
}
// Guarda lo escrito antes de volver a pintar el formulario, y no mueve la pantalla.
function leerBorrador() { if ($('#e-nombre')) { borrador.nombre = $('#e-nombre').value; borrador.material = $('#e-material').value; } }
function pintarCrearEj() { const y = $('#capa').scrollTop; abrirCapa(vistaCrearEj()); $('#capa').scrollTop = y; }
// Vuelve al catálogo tal como estaba (con lo buscado y en el mismo sitio).
const volverACatalogo = (cat) => () => { catalogoActual = cat; abrirCapa(vistaCatalogo(cat.titulo, cat.ids)); $('#capa').scrollTop = cat.scroll || 0; };
function crearEjercicio() {
  const cat = $('#capa').hidden ? null : catalogoActual;
  if (cat) cat.scroll = $('#capa').scrollTop;
  borrador = { id: null, nombre: cat ? filtro.texto.trim() : '', material: 'Máquina', principales: [], secundarios: [], foto: null, volver: cat ? volverACatalogo(cat) : null, elegir: !!cat && !cat.ver };
  abrirCapa(vistaCrearEj());
}
const falloNombre = (nombre, id) => (!nombre ? 'Ponle un nombre.'
  : catalogo.ejercicios.some((e) => e.id !== id && normal(e.nombre) === normal(nombre)) ? 'Ya hay un ejercicio con ese nombre.' : '');
// Si se tocó en la lista, a dónde hay que volver después (null si se está en la pantalla del ejercicio).
function volverALista() {
  if (!$('#resultados') || !catalogoActual) return null;
  catalogoActual.scroll = $('#capa').scrollTop;
  return volverACatalogo(catalogoActual);
}
function renombrarMiEjercicio(id) {
  const nombre = $('#nuevo-nombre').value.trim().replace(/\s+/g, ' '), error = falloNombre(nombre, id);
  if (error) { $('#error-nombre').textContent = error; return; }
  estado.misEjercicios = estado.misEjercicios.map((e) => (e.id === id ? { ...e, nombre } : e));
  ponerMisEjercicios(); guardar(); cerrarHoja(); volverALista()?.();
  destello('Nombre cambiado');
}
function guardarMiEjercicio() {
  leerBorrador();
  const b = borrador, nombre = b.nombre.trim().replace(/\s+/g, ' ');
  const error = falloNombre(nombre, b.id) || (b.principales.length ? '' : 'Elige al menos un músculo principal.');
  if (error) { $('#error').textContent = error; return; }
  const antes = b.id && ejercicio(b.id);
  const e = miEjercicio({ ...b, id: b.id || `mio-${uid()}`, nombre, version: (antes?.version || 0) + 1 });
  estado.misEjercicios = [...(estado.misEjercicios || []).filter((x) => x.id !== e.id), e];
  ponerMisEjercicios(); guardar(); borrador = null;
  // Creado mientras elegías un ejercicio (rutina o entreno): se añade directamente y queda guardado en «Míos».
  if (!antes && b.elegir && alElegir) {
    const cb = alElegir; alElegir = null; catalogoActual = null; cb(e.id);
    destello('Ejercicio creado y añadido'); return;
  }
  // Uno nuevo tiene que verse al volver a la lista: se quitan los filtros y sale arriba del todo.
  if (!antes && catalogoActual) { filtro = { texto: '', musculo: '', material: '', origen: '' }; catalogoActual.scroll = 0; }
  if (b.desdeLista) b.volver(); else abrirEjercicio(e.id, { volver: b.volver, elegir: b.elegir });
  destello(antes ? 'Cambios guardados' : 'Ejercicio creado');
}
// Forma que tiene un ejercicio propio, igual que los del catálogo. También limpia los que vienen de una copia.
function miEjercicio(x) {
  const lista = (l) => (Array.isArray(l) ? l : []).filter((m) => MUSCULOS_PROPIOS[m]);
  const principales = lista(x.principales), secundarios = lista(x.secundarios).filter((m) => !principales.includes(m));
  return { id: x.id, nombre: String(x.nombre || 'Ejercicio').slice(0, 60), material: MATERIALES_PROPIOS.includes(x.material) ? x.material : 'Otro',
    musculo: MUSCULOS_PROPIOS[principales[0]] || 'Pecho', principales, principal: principales.join(' y '), secundarios,
    tipo: principales.length + secundarios.length > 1 ? 'Compuesto' : 'Aislamiento', genero: ['hombre', 'mujer'], version: num(x.version),
    ...(/^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(x.foto || '') ? { foto: x.foto } : {}), ...(x.borrado ? { borrado: true } : {}) };
}
async function borrarMiEjercicio(id) {
  const usado = estado.historial.some((h) => h.ejercicios.some((e) => e.id === id)) || entreno?.ejercicios.some((e) => e.id === id);
  if (!await preguntar({ titulo: `¿Eliminar «${ejercicio(id).nombre}»?`, texto: `Se quitará de la lista y de tus rutinas.${usado ? ' Tus entrenos guardados no cambian.' : ''}`, si: 'Eliminar' })) return;
  estado.misEjercicios = usado ? estado.misEjercicios.map((e) => (e.id === id ? { ...e, borrado: true } : e)) : estado.misEjercicios.filter((e) => e.id !== id);
  estado.rutinasLibres.forEach((r) => { r.ejercicios = r.ejercicios.filter((x) => x !== id); });
  if (ejercicioStats === id && !usado) ejercicioStats = null;
  ponerMisEjercicios(); guardar();
  const v = volverALista() || pantallaEj?.volver; pantallaEj = null; v ? v() : cerrarCapa();
  destello('Ejercicio eliminado');
}

// ---------- Perfil ----------
// Foto de perfil: se recorta en cuadrado y se guarda pequeña (256 px) en el móvil.
// entera: sin recortar y a 720 px como mucho (la foto de una máquina).
function leerFoto(archivo, entera = false) {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => {
      if (entera) {
        const r = Math.min(1, 720 / Math.max(img.width, img.height));
        const g = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * r), height: Math.round(img.height * r) });
        g.getContext('2d').drawImage(img, 0, 0, g.width, g.height);
        URL.revokeObjectURL(img.src); ok(g.toDataURL('image/jpeg', 0.8)); return;
      }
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
function lunesDe(f) { const d = new Date(`${f}T12:00`); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); }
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
  const volumen = h.reduce((n, x) => n + volumenDe(x), 0);
  const series = h.reduce((n, x) => n + x.ejercicios.reduce((m, e) => m + e.series.length, 0), 0);
  const esta = lunesDe(hoy());
  const semanas = Array.from({ length: nSemanas }, (_, i) => { const d = new Date(`${esta}T12:00`); d.setDate(d.getDate() - 7 * (nSemanas - 1 - i)); return iso(d); });
  const porSemana = semanas.map((s) => h.filter((x) => lunesDe(x.fecha) === s).length);
  return { entrenos: h.length, horas: minutos / 60, volumen, series, semanas, porSemana, estaSemana: new Set(h.filter((x) => x.fecha >= esta).map((x) => x.fecha)).size }; // días, como en Inicio y en la racha
}
// Series por grupo muscular desde hace N días (cuentan en el músculo principal del ejercicio).
// Series efectivas por zona del cuerpo (decidido por Marcos: solo cuenta el músculo principal).
// Las series en que la zona trabaja como secundaria se muestran aparte como «activación indirecta».
const SERIES_ZONA_LLENA = 10; // series efectivas por semana para que una zona salga en rojo pleno
const desdeDias = (dias) => iso(Date.now() - (dias - 1) * 864e5);
function seriesZonas(dias, lista = null) {
  const desde = desdeDias(dias), res = {};
  for (const h of lista || estado.historial.filter((x) => x.fecha >= desde)) for (const e of h.ejercicios) {
    const ej = ejercicio(e.id); if (!ej) continue;
    const z = zonasEjercicio(ej), n = nTrabajo(e.series);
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
// Recuperación de cada músculo (orientativa). Cada serie deja una «carga» que se va recuperando con las horas:
// - Carga por serie según el RIR: al fallo cansa más y tarda más (Morán-Navarro y cols., 2017: llegar al fallo
//   alarga la recuperación entre 24 y 48 h frente a dejar reps en reserva).
// - Músculos grandes (pecho, dorsal, piernas, lumbar) tardan más que los pequeños.
// - Como músculo secundario, la serie cuenta la mitad.
// - Unas 10 series duras seguidas en un músculo lo dejan al 0 %.
const MUSCULOS_GRANDES = new Set(['pecho', 'dorsal', 'cuadriceps', 'isquios', 'gluteo', 'lumbar']);
const CAPACIDAD_REC = 10;
const cargaRIR = (rir) => (vacio(rir) ? 1.1 : num(rir) <= 0 ? 1.5 : num(rir) <= 1 ? 1.25 : num(rir) <= 2 ? 1.1 : num(rir) <= 3 ? 1 : 0.5);
// Horas hasta recuperar una serie: 48 h (grandes) o 36 h (pequeños) dejando 3 o más reps en reserva,
// y cada rep menos de reserva suma la sexta parte. Al fallo: 72 h los grandes y 54 h los pequeños.
const horasRec = (k, rir) => (MUSCULOS_GRANDES.has(k) ? 48 : 36) * (1 + (3 - Math.min(3, vacio(rir) ? 2 : num(rir))) / 6);
const momentoSerie = (h, s) => s.t || new Date(`${h.fecha}T19:00`).getTime();
function recuperacionDetalle(k, ahora = Date.now()) {
  const sesiones = [];
  let fatiga = 0;
  for (const h of estado.historial) {
    if ((ahora - new Date(`${h.fecha}T12:00`).getTime()) / 36e5 > 8 * 24) continue;
    for (const e of h.ejercicios) {
      const ej = ejercicio(e.id); if (!ej) continue;
      const z = zonasEjercicio(ej), rol = z.principales.has(k) ? 'principal' : z.secundarias.has(k) ? 'secundario' : null;
      if (!rol) continue;
      const series = e.series.filter((s) => !s.calentamiento && num(s.reps) > 0).map((s) => {
        const carga = cargaRIR(s.rir) * (rol === 'principal' ? 1 : 0.5), T = horasRec(k, s.rir);
        const horas = Math.max(0, (ahora - momentoSerie(h, s)) / 36e5);
        const queda = carga * Math.max(0, 1 - horas / T);
        return { ...s, carga, T, horas, queda };
      });
      if (!series.length) continue;
      fatiga += series.reduce((n, s) => n + s.queda, 0);
      sesiones.push({ fecha: h.fecha, nombre: h.nombre, id: e.id, rol, series });
    }
  }
  const pct = Math.round(100 - Math.min(100, (fatiga / CAPACIDAD_REC) * 100));
  // Cuándo estarías al 100 %: la serie que más tarda en recuperarse.
  const fin = Math.max(0, ...sesiones.flatMap((x) => x.series.filter((s) => s.queda > 0).map((s) => ahora + (s.T - s.horas) * 36e5)));
  return { pct, fatiga, sesiones: sesiones.reverse(), listo: fin > ahora ? fin : null };
}
function cansancioMusculos() {
  return Object.fromEntries(Object.keys(NOMBRE_ZONA).map((k) => [k, Math.min(1, recuperacionDetalle(k).fatiga / CAPACIDAD_REC)]).filter(([, v]) => v > 0));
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
// Empuje (pecho, hombro, tríceps) y tirón (dorsal, trapecio, bíceps), lado a lado. No hay una proporción correcta.
function empujeTiron(z) {
  const suma = (ks) => ks.reduce((n, k) => n + (z[k]?.directas || 0), 0), e = suma(['pecho', 'hombro', 'triceps']), t = suma(['dorsal', 'trapecio', 'biceps']);
  if (!e && !t) return '';
  return `<div class="tarjeta eq"><div class="eq-txt"><span>Empuje <b>${fmtSeries(e)}</b></span><span><b>${fmtSeries(t)}</b> Tirón</span></div>
    <div class="eq-barra"><i style="width:${(e / (e + t)) * 100}%"></i></div></div>`;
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
    ${rec || HIERRO ? '' : empujeTiron(z)}
    <div class="tarjeta lista-musc">
      ${filas.map((f) => `<button class="fila-musc" data-accion="zona-musculo" data-zona="${f.k}">
        <span class="nm">${NOMBRE_ZONA[f.k]}</span>
        ${rec ? `<span class="barra-musc"><i class="rec" style="width:${f.r}%"></i></span><span class="val">${f.r} %</span>`
          : `<span class="barra-musc"><i style="width:${(f.d / tope) * 100}%"></i><i class="ind" style="width:${(f.i / tope) * 100}%"></i></span>
             <span class="val"><b>${fmtSeries(f.d)}</b>${f.i ? `<small>+${fmtSeries(f.i)}</small>` : ''}</span>`}
        <span class="flecha">›</span></button>`).join('')}
      ${rec ? '' : `<div class="leyenda-musc"><span><i></i>Series efectivas</span><span><i class="ind"></i>Activación indirecta</span>${semanas > 1 ? '<span class="tenue">Total del periodo</span>' : ''}</div>`}
    </div>
    <p class="tenue nota">${rec ? `La recuperación se estima con tus series y su RIR de los últimos días (las de músculo secundario cuentan la mitad). Es un porcentaje de ayuda: escucha siempre a tu cuerpo. Toca un músculo y luego «Explorar» para ver el cálculo.`
      : 'Serie efectiva: serie con RIR 3 o menos (sin calentamiento) de un ejercicio en el que este es el músculo principal. Activación indirecta: series efectivas en las que trabaja como secundario; se enseñan aparte y no se suman.'}</p>`;
}
// Ficha de un músculo: series efectivas, activación indirecta, recuperación, su evolución y los ejercicios.
function graficaMusculo(r) {
  // Semana: un bar por día. Más tiempo: un bar por semana (de lunes a domingo).
  const porDia = periodoMusc <= 7;
  const claves = [];
  if (porDia) for (let k = 6; k >= 0; k--) claves.push(iso(Date.now() - k * 864e5));
  else { let l = lunesDe(desdeDias(periodoMusc)); while (l <= hoy()) { claves.push(l); const d = new Date(`${l}T12:00`); d.setDate(d.getDate() + 7); l = iso(d); } }
  const val = (c) => {
    if (porDia) return r?.dias[c] || { directas: 0, indirectas: 0 };
    const fin = new Date(`${c}T12:00`); fin.setDate(fin.getDate() + 6); const f2 = iso(fin);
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
// Pantalla «Explorar»: de dónde sale el porcentaje de recuperación de un músculo.
function vistaRecuperacion() {
  const k = zonaMusc, r = recuperacionDetalle(k), nombre = NOMBRE_ZONA[k] || k;
  const semana = r.sesiones.filter((x) => diasEntre(x.fecha, hoy()) <= 6);
  const fl = r.listo ? new Date(r.listo) : null;
  const cuando = fl ? `${fl.toLocaleDateString('es-ES', { weekday: 'long' })} a las ${fl.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : null;
  const total = semana.reduce((n, x) => n + x.series.length, 0);
  const grande = MUSCULOS_GRANDES.has(k);
  return `${cabecera(`Recuperación · ${nombre}`, 'volver-musculo', '‹')}
    <div class="rec-hero">
      <div class="anillo-rec grande-rec" style="--p:${r.pct}"><b>${r.pct}<small>%</small></b></div>
      <div class="crece"><p class="estado-rec">${estadoRecuperacion(r.pct)}</p>
        <div class="rec-dato"><span>Al 100 % aprox.</span><b>${cuando ? esc(cuando.charAt(0).toUpperCase() + cuando.slice(1)) : 'Ya estás recuperado'}</b></div>
        <div class="rec-dato"><span>Cansancio que te queda</span><b>${kg(Math.round(r.fatiga * 10) / 10)} <small>de ${CAPACIDAD_REC}</small></b></div></div></div>
    <div class="aviso-rec">${ico('info')}<p><b class="aviso-titulo">Es un porcentaje de ayuda.</b>Escucha siempre a tu cuerpo.</p></div>
    <h2>Tus series de esta semana</h2>
    ${semana.length ? semana.map((x, i) => `<div class="tarjeta rec-sesion${i && semana[i - 1].fecha === x.fecha && semana[i - 1].nombre === x.nombre ? ' misma' : ''}">
      <div class="fila"><div class="crece"><p class="rec-fecha">${esc(new Date(`${x.fecha}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', ''))} · ${esc(x.nombre)}</p>
        <b>${esc(ejercicio(x.id)?.nombre || x.id)}</b></div>
        <span class="rol-rec ${x.rol}">${x.rol === 'principal' ? 'Principal' : 'Secundario · cuenta la mitad'}</span></div>
      <div class="rec-series">${x.series.map((s, j) => { const z = zonaRIR(s.rir)?.clase || 'z12';
        return `<div class="rec-serie"><span class="tenue">${j + 1}</span><span>${esc(serieTxt(x.id, s))}</span>
          <span class="rir-chip" style="background:var(--${z})">${vacio(s.rir) ? 'RIR ?' : `RIR ${esc(s.rir)}`}</span>
          <span class="rec-barra" title="Carga ${kg(s.carga)} · queda ${kg(s.queda)}"><i style="width:${(s.queda / 1.5) * 100}%"></i><em style="width:${(s.carga / 1.5) * 100}%"></em></span>
          <span class="rec-queda">${s.queda > 0 ? kg(Math.round(s.queda * 100) / 100) : '✓'}</span></div>`; }).join('')}</div></div>`).join('')
      : `<div class="vacio">No has trabajado ${esc(nombre.toLowerCase())} en los últimos 7 días.</div>`}
    ${total ? '<p class="tenue nota">La barra clara es el cansancio que dejó la serie; la roja, lo que todavía te queda de ella. A la derecha, lo que suma hoy.</p>' : ''}
    <div class="tarjeta con-titulo"><h3 class="titulo-rojo">Cómo se calcula</h3>
      <p>Cada serie deja un cansancio que se va recuperando con las horas. Se suma lo que queda de todas y se compara con lo que aguanta el músculo (unas ${CAPACIDAD_REC} series duras seguidas = 0 %).</p>
      <table class="tabla-rec"><tr><th>RIR</th><th>Cansancio por serie</th><th>Se recupera en</th></tr>
        ${[[0, 'Al fallo'], [1, 'RIR 1'], [2, 'RIR 2'], [3, 'RIR 3'], [4, 'RIR 4 o más']].map(([v, t]) => `<tr><td>${t}</td><td>${kg(cargaRIR(v))}</td><td>${Math.round(horasRec(k, v))} h</td></tr>`).join('')}</table>
      <ul class="lista-rec">
        <li>Ir al fallo cansa más y tarda más: en los estudios, dejando repeticiones en reserva se recupera en 24-48 horas, y al fallo hace falta hasta 72 horas o más.</li>
        <li>${nombre} es un músculo ${grande ? 'grande: 48 horas con 3 reps en reserva y 72 al fallo' : 'pequeño: 36 horas con 3 reps en reserva y 54 al fallo'}.</li>
        <li>Cuando trabaja como secundario (por ejemplo, el tríceps en el press de banca), la serie cuenta la mitad.</li>
        <li>El calentamiento no cuenta.</li></ul>
      <p class="tenue nota">Fuente principal: Morán-Navarro y cols. (2017), «Time course of recovery following resistance training leading or not to failure», European Journal of Applied Physiology.</p></div>`;
}
function vistaMusculo() {
  const k = zonaMusc, z = seriesZonas(periodoMusc)[k], semanas = Math.max(1, periodoMusc / 7);
  const d = z?.directas || 0, i = z?.indirectas || 0, rec = recuperado(k);
  const ejercicios = Object.entries(z?.ejercicios || {}).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.directas - a.directas || b.indirectas - a.indirectas);
  return `${cabecera(NOMBRE_ZONA[k] || k, 'volver-musculos', '‹')}
    <div class="musc-cabeza"><div class="musc-mini">${svgCuerpo({ principales: new Set([k]) }, NOMBRE_ZONA[k])}</div>
      <div class="crece"><p class="tenue" style="margin:0">Recuperación</p>
        <div class="fila rec-fila"><div class="anillo-rec" style="--p:${rec}"><b>${rec}<small>%</small></b></div>
          <button class="boton-explorar" data-accion="explorar-rec">${ico('lupa')} Explorar</button></div>
        <p class="estado-rec">${estadoRecuperacion(rec)}</p></div></div>
    ${selectorPeriodo()}
    <div class="kpis-musc">
      <div class="kpi principal-kpi"><b>${fmtSeries(d)}</b><span>Series efectivas</span><small>${semanas > 1 ? `${fmtSeries(d / semanas)} por semana` : 'como músculo principal'}</small></div>
      <div class="kpi"><b>${fmtSeries(i)}</b><span>Activación indirecta</span><small>como músculo secundario</small></div></div>
    <div class="tarjeta con-titulo"><h3 class="titulo-rojo">Evolución</h3>
      <div class="leyenda-musc"><span><i></i>Series efectivas</span><span><i class="ind"></i>Activación indirecta</span></div>
      ${graficaMusculo(z)}</div>
    <div class="tarjeta con-titulo con-marco"><h3 class="titulo-rojo">Ejercicios que lo trabajan</h3>
      ${ejercicios.length ? ejercicios.map((e) => `<div class="ej-musc" data-accion="progresion" data-id="${e.id}" role="button">${anim(e.id)}
        <div class="crece"><b>${esc(ejercicio(e.id)?.nombre || e.id)}</b><small class="tenue">${e.directas ? 'Músculo principal' : 'Como secundario'}</small></div>
        <span class="val">${e.directas ? `<b>${fmtSeries(e.directas)}</b>` : ''}${e.indirectas ? `<small>+${fmtSeries(e.indirectas)}</small>` : ''}</span></div>`).join('')
      : '<p class="tenue">No lo has trabajado en este periodo.</p>'}</div>
    <p class="tenue nota">Las series efectivas solo cuentan cuando este es el músculo principal del ejercicio. La activación indirecta se enseña aparte y no se suma.</p>`;
}
// Resumen del mes en curso, con imagen para compartir.
const nombreMes = (mes) => new Date(`${mes}-15T12:00`).toLocaleDateString('es-ES', { month: 'long' });
function datosMes(desde = `${hoy().slice(0, 7)}-01`, hasta = hoy()) {
  const h = estado.historial.filter((x) => x.fecha >= desde && x.fecha <= hasta);
  const series = h.flatMap((x) => x.ejercicios.flatMap((e) => e.series)), z = A.zonasRIR(series);
  return { h, entrenos: h.length, efectivas: nEfectivas(series), volumen: h.reduce((n, x) => n + volumenDe(x), 0),
    minutos: h.reduce((n, x) => n + (x.duracionMin || 0), 0), fallo: z.total ? Math.round((z.z0 / z.total) * 100) : null, nombre: nombreMes(desde.slice(0, 7)) };
}
function tarjetaMes() {
  const m = datosMes();
  if (!m.entrenos) return '';
  return `<div class="tarjeta con-titulo"><h3 class="titulo-rojo capitalizar">Tu ${esc(m.nombre)}</h3>
    <div class="cifras-mes">
      <div><b>${m.entrenos}</b><span>Entrenos</span></div><div><b>${m.efectivas}</b><span>Series efectivas</span></div>
      <div><b>${m.volumen >= 1000 ? `${kg(m.volumen / 1000)} t` : `${kg(m.volumen)} kg`}</b><span>Volumen</span></div>
      <div><b>${m.fallo == null ? '—' : `${m.fallo} %`}</b><span>Series al fallo</span></div></div>
    <button class="ancho" data-accion="compartir-mes">${ico('compartir')} Compartir mi mes</button></div>`;
}
// Las pruebas sin «v: 2» se calcularon con una cuenta equivocada (hasta diciembre de 2026) y no valen.
const pruebasRIR = () => (estado.precisionRIR || []).filter((x) => x.v === 2);
function tarjetaPrecision() {
  const p = pruebasRIR();
  if (!p.length) return `<div class="tarjeta con-titulo"><h3 class="titulo-rojo">Precisión de tu RIR</h3>
    <p class="tenue">¿Calculas bien las repeticiones que te quedan? Dentro del entreno, en los 3 puntitos de un ejercicio, toca «Comprobar mi RIR» y lo sabrás.</p></div>`;
  return `<div class="tarjeta con-titulo"><h3 class="titulo-rojo">Precisión de tu RIR</h3><p>${resumenRIR().frase}</p>
    <p class="tenue" style="margin:0">${p.length < PRUEBAS_MIN ? `Con ${plural(PRUEBAS_MIN - p.length, 'prueba', 'pruebas')} más sabrás si te equivocas siempre hacia el mismo lado.` : esRemix() ? 'En Análisis REMIX ves cómo corrijo tus sugerencias de peso.' : Math.abs(errorMedio(p)) < 0.5 ? 'No te equivocas siempre hacia el mismo lado: buena señal.' : errorMedio(p) > 0 ? 'Puedes apretar un poco más en tus series.' : 'Vas más cerca del fallo de lo que crees.'}</p></div>`;
}
function tarjetaLogros() {
  const hechos = estado.logros || {};
  return `<div class="tarjeta con-titulo"><h3 class="titulo-rojo">Logros <span class="ir">${Object.keys(hechos).length} de ${LOGROS.length}</span></h3>
    <div class="logros-grid">${LOGROS.map((l) => `<div class="logro-mini${hechos[l.id] ? ' hecho' : ''}" title="${esc(l.txt)}">${hechos[l.id] ? ico('estrella') : ico('candado')}<span>${esc(l.nombre)}</span></div>`).join('')}</div></div>`;
}
async function imagenMes() {
  const m = datosMes();
  if (HIERRO) return imagenMesHierro({ nombre: m.nombre, anio: hoy().slice(0, 4), cuerpo: svgCalor(mapaMusculos(31)), pie: `${Math.round(m.minutos / 60)} h entrenando${m.fallo == null ? '' : ` · ${m.fallo} % de las series al fallo`}`,
    cifras: [[String(m.entrenos), 'Entrenos'], [String(m.efectivas), 'Efectivas'], [m.volumen >= 1000 ? `${kg(m.volumen / 1000)} t` : `${kg(m.volumen)} kg`, 'Volumen']] });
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
  g.fillText(`${Math.round(m.minutos / 60)} h entrenando${m.fallo == null ? '' : ` · ${m.fallo} % de las series al fallo`}`, 80, 1790);
  g.fillStyle = '#D62828'; g.fillRect(80, 1830, 920, 4);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}

function barras(valores, etiquetas, objetivo) {
  const max = Math.max(...valores, objetivo || 0, 1) * 1.15; // un poco de aire por arriba
  return `<div class="barras"><div class="barras-area">
      ${valores.map((v) => `<div class="barra-col"><span class="barra-valor">${v || ''}</span><div class="barra${objetivo && v >= objetivo ? ' cumplida' : ''}" style="height:${(v / max) * 100}%"></div></div>`).join('')}
      ${objetivo ? `<div class="barra-objetivo" style="bottom:calc((100% - 16px) * ${objetivo / max})"></div>` : ''}
    </div><div class="barras-etq">${etiquetas.map((e, i) => `<span>${etiquetas.length > 8 && (etiquetas.length - 1 - i) % 2 ? '' : esc(e)}</span>`).join('')}</div></div>`;
}
// ---------- Análisis: descubrimientos, informe semanal, tarjetas REMIX e informe mensual ----------
const nombreEj = (id) => ejercicio(id)?.nombre || id;
const sinDatos = (txt) => `<p class="tenue sin-datos">${esc(txt)}</p>`;

// Descubrimientos: lo que la app ha visto en tus datos y tú quizá no. Ordenados por importancia.
function descubrimientos(H = estado.historial) {
  const d = [];
  if (H.length < 2) return d;
  // Un veredicto como mucho: primero lo que baja (se puede arreglar) y luego lo que sube.
  const vs = A.veredictos(H), v = vs.find((x) => x.estado === 'baja') || vs.filter((x) => x.estado === 'sube').sort((a, b) => b.pct - a.pct)[0];
  if (v) d.push({ peso: 90, remix: true, id: v.id, tipo: '¿Progresas?', titulo: `${nombreEj(v.id)}: ${v.estado === 'sube' ? 'sube' : 'baja'} de verdad`, texto: R.fraseVeredicto(v) });
  // Récord de peso de esta semana.
  const rec = recordsEntre(desdeDias(7), hoy()).lista.at(-1);
  if (rec) d.push({ peso: 70, tipo: 'Récord de peso', titulo: `${nombreEj(rec.id)}: ${kg(rec.a)} kg`, texto: `Tu mejor peso hasta ahora era ${kg(rec.de)} kg.` });
  // Músculo olvidado: entrenado el mes pasado, nada en 14 días.
  const z14 = seriesZonas(14), z45 = seriesZonas(45);
  const olvidado = Object.keys(z45).filter((k) => z45[k].directas >= 4 && !(z14[k]?.directas)).sort((a, b) => z45[b].directas - z45[a].directas)[0];
  if (olvidado) d.push({ peso: 55, tipo: 'Músculo olvidado', titulo: `${NOMBRE_ZONA[olvidado]}: 2 semanas sin series efectivas`, texto: T('Si no es a propósito, vuelve a meterlo esta semana.', '¿Se te ha olvidado? Mételo esta semana.') });
  // Esfuerzo de los últimos 7 días: demasiado al fallo o demasiada reserva.
  const z = A.zonasRIR(H.filter((h) => h.fecha >= desdeDias(7)).flatMap((h) => h.ejercicios.flatMap((e) => e.series))), pct = (k) => Math.round((z[k] / z.total) * 100);
  if (z.total >= 8 && pct('z0') >= 50) d.push({ peso: 60, tipo: 'Esfuerzo', titulo: `El ${pct('z0')} % de tus series han ido al fallo`, texto: T('Deja 1 o 2 repeticiones en las primeras series y llegarás mejor a las últimas.', 'Vas a tope. Guárdate 1 o 2 en las primeras y llegarás mejor a las últimas.') });
  else if (z.total >= 8 && pct('z4') >= 50) d.push({ peso: 60, tipo: 'Esfuerzo', titulo: `En el ${pct('z4')} % de tus series te sobraban 4 o más`, texto: T('Si no es una semana de descarga, acércate a RIR 1-2.', '¿Semana suave? Si no, aprieta un poco más.') });
  // Constancia frente a tu objetivo.
  const obj = Number(estado.perfil?.diasSemana) || 0, sem = new Set(H.filter((h) => h.fecha >= lunesHoy()).map((h) => h.fecha)).size;
  if (obj) d.push({ peso: sem >= obj ? 40 : 45, tipo: 'Constancia', titulo: sem >= obj ? T(`Objetivo semanal cumplido: ${sem} de ${obj}`, `¡Semana cumplida! ${sem} de ${obj} 💪`) : `Llevas ${sem} de ${obj} entrenos esta semana`,
    texto: sem >= obj ? T('Constancia: la base de todo lo demás.', 'Así se hace.') : T(`Te ${obj - sem === 1 ? 'falta 1' : `faltan ${obj - sem}`} para tu objetivo.`, `Venga, que solo ${obj - sem === 1 ? 'falta 1' : `faltan ${obj - sem}`}.`) });
  return d.sort((a, b) => b.peso - a.peso);
}
const lunesHoy = () => { const d = new Date(`${hoy()}T12:00`); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
const filaDescubrimiento = (x) => `<div class="descub"${x.id ? ` data-accion="${esRemix() ? 'ver-veredicto' : 'ver-planes'}" data-id="${esc(x.id)}" role="button"` : ''}><span class="descub-tipo">${esc(x.tipo)}${x.remix ? ` ${R.SELLO}` : ''}</span><b>${esc(x.titulo)}</b>
  <p class="tenue">${x.remix && !esRemix() ? 'REMIX te enseña cuánto, de dónde viene y qué probar ›' : esc(x.texto)}</p></div>`;

// Inicio: el informe de la semana con lo más importante.
function tarjetaInformeSemana() {
  const d = descubrimientos(), consejo = esRemix() ? R.consejoSemana(true) : '';
  if (!d.length && !consejo) return '';
  return `<div class="tarjeta con-titulo informe-semana tocable" data-accion="informe-semanal" role="button">
    <h3 class="titulo-rojo">${T('Tu informe de la semana', 'Lo que he visto esta semana')} <span class="ir">Ver ›</span></h3>
    ${consejo}${d.slice(0, consejo ? 2 : 3).map((x) => filaDescubrimiento(x)).join('')}</div>`;
}
function vistaInformeSemanal() {
  const d = descubrimientos(), mi = A.mapaIntensidad(estado.historial, 1)[0];
  return `${cabecera(T('Informe de la semana', 'Tu semana'), 'cerrar', '‹')}
    <p class="tenue">${T('Lo que dicen tus datos de los últimos 7 días, ordenado por importancia.', 'Esto es lo que he visto en tus entrenos estos días.')}</p>
    ${esRemix() ? R.consejoSemana() : ''}
    ${mi?.total ? `<div class="tarjeta">${barraZonas(mi)}<p class="tenue nota">${plural(mi.total, 'serie con RIR', 'series con RIR')} esta semana, por zona de esfuerzo.</p></div>` : ''}
    <div class="tarjeta">${d.map((x) => filaDescubrimiento(x)).join('') || sinDatos('Entrena un par de días más y aquí saldrán tus descubrimientos.')}</div>`;
}
const barraZonas = (w) => `<div class="barra-zonas">${['z0', 'z12', 'z3', 'z4'].map((k) => (w[k] ? `<i style="flex:${w[k]};background:var(--${k})"></i>` : '')).join('')}</div>
  <div class="leyenda-rir">${Object.entries({ z0: 'Fallo', z12: 'RIR 1-2', z3: 'RIR 3', z4: '4+' }).map(([k, t]) => `<span><i style="background:var(--${k})"></i>${t} ${w.total ? Math.round((w[k] / w.total) * 100) : 0} %</span>`).join('')}</div>`;

// Reparto del esfuerzo (gratis): 12 semanas, cada barra repartida por zona de RIR.
function tarjetaIntensidad() {
  const mi = A.mapaIntensidad(estado.historial, 12);
  if (!mi.some((w) => w.total)) return '';
  const tope = Math.max(...mi.map((w) => w.total));
  return `<div class="tarjeta con-titulo"><h3 class="titulo-rojo">Reparto del esfuerzo</h3>
    <p class="tenue" style="margin-bottom:6px">Cada barra es una semana: cuántas series hiciste y lo cerca del fallo que fueron.</p>
    <div class="mapa-int">${mi.map((w) => `<div class="col-int" title="${fechaCorta(w.lunes)}: ${w.total} series"><div class="pila-int" style="height:${(w.total / tope) * 100}%">${['z4', 'z3', 'z12', 'z0'].map((k) => (w[k] ? `<i style="flex:${w[k]};background:var(--${k})"></i>` : '')).join('')}</div></div>`).join('')}</div>
    <div class="ejes-int"><span>${fechaCorta(mi[0].lunes)}</span><span>Esta semana</span></div>
    <div class="leyenda-rir">${Object.entries({ z0: 'Fallo', z12: 'RIR 1-2', z3: 'RIR 3', z4: 'RIR 4+' }).map(([k, t]) => `<span><i style="background:var(--${k})"></i>${t}</span>`).join('')}</div></div>`;
}

// ----- Un ejercicio que se frena (REMIX): sus series → causas y qué probar -----
let estEj = null, causasDesdeSeries = false;
// Posibles causas a partir de tus series del último mes, de la más a la menos probable.
function causasEstancamiento(id, hasta = hoy()) {
  const ses = A.sesionesEj(estado.historial, id).filter((s) => s.fecha > sumarDias(hasta, -30) && s.fecha <= hasta);
  const series = ses.flatMap((s) => s.series), conRir = series.filter((s) => !vacio(s.rir));
  const ej = ejercicio(id), zona = [...zonasEjercicio(ej).principales][0];
  const c = [];
  const pct = (n, t) => Math.round((n / Math.max(1, t)) * 100);
  const r0 = conRir.filter((s) => num(s.rir) <= 0).length;
  if (conRir.length && r0 / conRir.length >= 0.5) c.push({ k: 'fallo', t: 'Vas demasiado al fallo', d: `El ${pct(r0, conRir.length)} % de tus series fueron a RIR 0. El fallo en todas las series cansa mucho y tarda más en recuperarse, así que la sesión siguiente rindes menos.`, a: 'Deja 1-2 reps en reserva en las primeras series y, como mucho, lleva al fallo solo la última.' });
  const rirM = conRir.length ? conRir.reduce((n, s) => n + num(s.rir), 0) / conRir.length : null;
  if (rirM != null && rirM >= 3) c.push({ k: 'reserva', t: 'Te guardas demasiado', d: `Tu RIR medio es ${kg(Math.round(rirM * 10) / 10)}: te sobran muchas reps y el músculo no recibe suficiente estímulo.`, a: 'Aprieta hasta RIR 1-2 en las series efectivas.' });
  const caidas = ses.filter((s) => s.series.length >= 2).map((s) => num(s.series[0].reps) - num(s.series.at(-1).reps));
  const caida = caidas.length ? caidas.reduce((a, b) => a + b, 0) / caidas.length : 0;
  if (caida >= 3) c.push({ k: 'caida', t: 'Pierdes muchas reps entre series', d: `De la primera a la última serie bajas una media de ${kg(Math.round(caida * 10) / 10)} reps. Puede ser poco descanso o empezar demasiado fuerte.`, a: 'Descansa 2-3 minutos entre series o baja un poco el peso de la primera.' });
  const descansos = ses.flatMap((s) => s.series.slice(1).map((x, j) => (x.t && s.series[j].t ? (x.t - s.series[j].t) / 1000 : null))).filter((x) => x && x < 900);
  const desc = descansos.length >= 3 ? descansos.reduce((a, b) => a + b, 0) / descansos.length : null;
  if (desc != null && desc < (ej.tipo === 'Compuesto' ? 120 : 75)) c.push({ k: 'descanso', t: 'Descansas poco', d: `Entre series descansas de media ${mmss(Math.round(desc))}. En ${ej.tipo === 'Compuesto' ? 'un compuesto' : 'este ejercicio'} conviene más para rendir en todas.`, a: `Sube el descanso a ${ej.tipo === 'Compuesto' ? '2-3 minutos' : '90 segundos'}.` });
  const pos = ses.length ? ses.reduce((n, s) => n + s.pos, 0) / ses.length : 0;
  if (pos >= 4) c.push({ k: 'final', t: 'Lo haces muy al final', d: `Suele ir en el puesto ${Math.round(pos)}.º de la sesión y llegas con el músculo ya cansado.`, a: 'Ponlo entre los dos primeros ejercicios de la rutina.' });
  if (ses.length < 4) c.push({ k: 'poco', t: 'Lo haces poco', d: `Solo ${plural(ses.length, 'sesión', 'sesiones')} en el último mes.`, a: 'Hazlo al menos una vez por semana.' });
  const vol = zona ? (seriesZonas(0, estado.historial.filter((h) => h.fecha > sumarDias(hasta, -28) && h.fecha <= hasta))[zona]?.directas || 0) / 4 : 0;
  if (zona && vol > 20) c.push({ k: 'mucho', t: `Mucho volumen de ${NOMBRE_ZONA[zona].toLowerCase()}`, d: `Le das ${kg(Math.round(vol))} series efectivas por semana: más de lo que se suele recuperar bien.`, a: 'Quita 1-2 series por sesión de ese músculo durante unas semanas.' });
  else if (zona && vol < 6) c.push({ k: 'volumen', t: `Poco volumen de ${NOMBRE_ZONA[zona].toLowerCase()}`, d: `Solo ${kg(Math.round(vol * 10) / 10)} series efectivas por semana para ese músculo.`, a: 'Sube a 8-12 series efectivas por semana, repartidas en dos días.' });
  const mismos = ses.slice(-4), igual = mismos.length >= 3 && mismos.every((s) => num(s.series[0].peso) === num(mismos[0].series[0].peso) && Math.abs(num(s.series[0].reps) - num(mismos[0].series[0].reps)) <= 1);
  if (igual) c.push({ k: 'igual', t: 'Siempre lo mismo', d: `Las últimas ${mismos.length} veces hiciste prácticamente lo mismo: ${kg(num(mismos[0].series[0].peso))} kg × ${mismos[0].series[0].reps}.`, a: 'Usa la doble progresión: suma 1 rep por sesión y, al llegar al tope del rango, sube el peso.' });
  if (!c.length) c.push({ k: 'estimulo', t: 'Llevas tiempo con el mismo estímulo', d: 'No vemos un fallo claro en tus series: el cuerpo se ha acostumbrado.', a: 'Cambia el rango de reps (por ejemplo, de 8-10 a 12-15) o prueba una variante del ejercicio durante un mes.' });
  return { causas: c, ses };
}
// ¿Hiciste el cambio en esa sesión? Sí, no, o null si con tus series no se puede saber.
function cumpleCausa(p, s, r) {
  const rir = s.series.filter((x) => !vacio(x.rir)).map((x) => num(x.rir)), med = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const desc = s.series.slice(1).map((x, j) => (x.t && s.series[j].t ? (x.t - s.series[j].t) / 1000 : 0)).filter((x) => x > 0 && x < 900);
  const base = p.base || {}, i = r.durante.indexOf(s);
  switch (p.k) {
    case 'fallo': return rir.length ? rir.filter((x) => x <= 0).length / rir.length <= 1 / 3 : null;
    case 'reserva': return rir.length ? med(rir) <= 2 : null;
    case 'caida': return desc.length ? med(desc) >= 120 : null;
    case 'descanso': return desc.length ? med(desc) >= (ejercicio(p.ej)?.tipo === 'Compuesto' ? 120 : 90) : null;
    case 'final': return s.pos <= 2;
    case 'poco': return diasEntre(i ? r.durante[i - 1].fecha : p.inicio, s.fecha) <= 8;
    case 'mucho': return base.series ? s.series.length <= base.series - 0.5 : null;
    case 'volumen': return base.series ? s.series.length >= base.series + 0.5 : null;
    case 'estimulo': return base.reps ? Math.abs(med(s.series.map((x) => num(x.reps))) - base.reps) >= 3 : null;
    default: return null;
  }
}
function vistaEstancado() {
  const id = estEj, ses = A.sesionesEj(estado.historial, id).filter((s) => s.fecha >= desdeDias(30)).reverse();
  const ej = ejercicio(id);
  return `${cabecera('Tus series', 'volver-veredicto', '‹')}
    <div class="tarjeta fila est-cabeza">${anim(id)}<div class="crece"><b>${esc(nombreEj(id))}</b>
      ${ej ? `<div class="chips">${musculos(ej)}</div>` : ''}</div></div>
    <p class="tenue">Tus series del último mes, de la más reciente a la más antigua. Desliza hacia abajo para ver todas.</p>
    ${ses.map((s) => `<div class="tarjeta est-sesion"><div class="fila"><b class="crece">${esc(new Date(`${s.fecha}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', ''))}</b>
        <span class="tenue">${s.pos}.º ejercicio · fuerza real ${kg(Math.round(Math.max(...s.series.map(fuerzaReal)) * 2) / 2)} kg</span></div>
      ${s.series.map((x, j) => { const z = zonaRIR(x.rir)?.clase || 'z12';
        return `<div class="rec-serie est-serie"><span class="tenue">${j + 1}</span><span>${kg(num(x.peso))} kg × ${esc(x.reps)}</span><span class="rir-chip" style="background:var(--${z})">${vacio(x.rir) ? 'RIR ?' : `RIR ${esc(x.rir)}`}</span></div>`; }).join('')}</div>`).join('')}
    <div class="boton-fijo"><button class="principal ancho" data-accion="causas-estancado">${ico('diana')} Ver causas y qué probar</button></div>`;
}
function vistaCausas() {
  const { causas } = causasEstancamiento(estEj), activa = R.pruebaActiva();
  return `${cabecera('Causas y qué probar', causasDesdeSeries ? 'ver-estancado-volver' : 'volver-veredicto', '‹')}
    <div class="tarjeta fila est-cabeza">${anim(estEj)}<div class="crece"><b>${esc(nombreEj(estEj))}</b><p class="tenue" style="margin:0">Según tus series del último mes</p></div></div>
    <p class="tenue">${activa ? `Ya tienes una prueba en marcha con ${esc(nombreEj(activa.ej))}. Acábala o déjala antes de empezar otra.` : 'Elige un solo cambio y pruébalo 4 semanas. Si cambias varias cosas a la vez, no sabrás cuál ha funcionado.'}</p>
    ${causas.map((c, i) => `<div class="tarjeta causa"><span class="causa-num">${i + 1}</span><div class="crece"><b>${esc(c.t)}</b><p class="tenue">${esc(c.d)}</p><p class="accion-txt">→ ${esc(c.a)}</p>
      ${activa ? '' : `<button class="${i ? '' : 'principal '}ancho" style="margin-top:12px" data-accion="probar-causa" data-k="${c.k}">Probarlo 4 semanas</button>`}</div></div>`).join('')}
    <p class="tenue nota">Son posibles causas sacadas de tus datos, no un diagnóstico. Si algo te molesta o duele, consulta con un profesional.</p>`;
}

// ----- Revisión de rutina (REMIX) -----
function diagnosticoRutina(ids) {
  if (!ids.length) return '';
  const cab = `<h3 class="titulo-rojo">Revisión de la rutina ${R.SELLO}</h3>`;
  if (!esRemix()) return `<div class="tarjeta con-titulo remix-card bloqueo-mini">${cab}<p class="tenue">${CANDADO} Músculos que se quedan sin trabajar, orden de los ejercicios, series por semana y ejercicios que no suben. Con el plan REMIX.</p>
    <button class="mini principal" data-accion="ver-planes">Cámbiate al plan REMIX</button></div>`;
  const ejs = ids.map(ejercicio).filter(Boolean), items = [];
  const cuenta = {};
  for (const e of ejs) for (const z of zonasEjercicio(e).principales) cuenta[z] = (cuenta[z] || 0) + 1;
  const grandes = ['pecho', 'dorsal', 'hombro', 'cuadriceps', 'isquios', 'gluteo'];
  const faltan = grandes.filter((z) => !cuenta[z]);
  items.push(faltan.length ? { ok: false, neutro: faltan.length >= 4, t: `Sin trabajo directo: ${faltan.map((z) => NOMBRE_ZONA[z]).join(', ')}.`, a: faltan.length >= 4 ? 'Normal si es una rutina dividida; si es de cuerpo entero, añade algo para ellos.' : 'Añade un ejercicio para ellos o cúbrelos en otra rutina.' }
    : { ok: true, t: 'Trabaja todos los músculos grandes.' });
  const mucho = Object.entries(cuenta).filter(([, n]) => n * 3 > 10);
  if (mucho.length) items.push({ ok: false, t: `Mucho ${mucho.map(([z]) => NOMBRE_ZONA[z].toLowerCase()).join(' y ')} en una sola sesión (más de 10 series).`, a: 'Por encima de 10 series por músculo en un día, las últimas aportan poco. Reparte en dos días.' });
  const malOrden = ejs.findIndex((e, i) => e.tipo !== 'Compuesto' && ejs.slice(i + 1).some((x) => x.tipo === 'Compuesto' && x.musculo === e.musculo));
  items.push(malOrden >= 0 ? { ok: false, t: `${ejs[malOrden].nombre} (aislamiento) va antes de un compuesto del mismo músculo.`, a: 'Haz primero los compuestos, que mueven más peso y necesitan que estés fresco.' } : { ok: true, t: 'Buen orden: compuestos antes que aislamientos.' });
  const emp = ['pecho', 'hombro', 'triceps'].reduce((n, z) => n + (cuenta[z] || 0), 0), tir = ['dorsal', 'trapecio', 'biceps'].reduce((n, z) => n + (cuenta[z] || 0), 0);
  if (emp + tir >= 3 && emp && tir && (emp / tir > 2 || tir / emp > 2)) items.push({ ok: false, t: `Desequilibrio: ${emp} de empuje y ${tir} de tirón.`, a: 'Si no lo compensas en otra rutina, iguala empuje y tirón para cuidar los hombros.' });
  // Tus series reales de las últimas 4 semanas, si ya hay 4 semanas que mirar.
  if (estado.historial.some((h) => h.fecha <= desdeDias(28))) {
    const z = seriesZonas(28), sem = (k) => (z[k]?.directas || 0) / 4, ks = Object.keys(cuenta).filter((k) => grandes.includes(k));
    const altos = ks.filter((k) => sem(k) > 20), bajos = ks.filter((k) => sem(k) > 0 && sem(k) < 6), txt = (l) => l.map((k) => `${NOMBRE_ZONA[k]} (${fmtSeries(sem(k))})`).join(', ');
    if (altos.length) items.push({ ok: false, t: `Más de 20 series por semana: ${txt(altos)}.`, a: 'Es lo que has hecho de media en 4 semanas. Si no te recuperas bien, quita alguna.' });
    if (bajos.length) items.push({ ok: false, neutro: true, t: `Menos de 6 series por semana: ${txt(bajos)}.`, a: 'Sirve para mantener. Si quieres que crezca, añade alguna.' });
  }
  const parados = A.veredictos(estado.historial).filter((v) => ids.includes(v.id) && v.estado === 'baja');
  if (parados.length) items.push({ ok: false, t: `Va hacia abajo: ${parados.map((v) => nombreEj(v.id)).join(', ')}.`, a: 'Mira las causas en Perfil › Análisis REMIX.' });
  return `<div class="tarjeta con-titulo remix-card">${cab}
    ${items.map((x) => `<div class="diag-item ${x.ok ? 'ok' : x.neutro ? 'neutro' : 'mal'}"><i>${x.ok ? '✓' : x.neutro ? 'i' : '!'}</i><div><p>${esc(x.t)}</p>${x.a ? `<p class="tenue">${esc(x.a)}</p>` : ''}</div></div>`).join('')}</div>`;
}

// ----- Informes (REMIX): el del mes y el del final de la prueba. La pantalla está en remix.js -----
const mesAnterior = () => { const d = new Date(`${hoy().slice(0, 7)}-15T12:00`); d.setMonth(d.getMonth() - 1); return iso(d).slice(0, 7); };
const informeMesNuevo = () => esRemix() && estado.informeVisto !== mesAnterior() && estado.historial.some((h) => h.fecha.startsWith(mesAnterior()));
function recordsEntre(desde, hasta) {
  const mejor = {}, lista = {}; let n = 0;
  for (const h of estado.historial) for (const e of h.ejercicios) {
    if (!['peso', 'corporal'].includes(modoReg(e.id))) continue;
    const m = Math.max(0, ...e.series.map((s) => num(s.peso)));
    if (mejor[e.id] != null && m > mejor[e.id] && h.fecha >= desde && h.fecha <= hasta) { n += 1; lista[e.id] = { id: e.id, de: lista[e.id]?.de ?? mejor[e.id], a: m }; }
    mejor[e.id] = Math.max(mejor[e.id] || 0, m);
  }
  return { n, lista: Object.values(lista).slice(-3) };
}
// El informe de tu primer mes es gratis y se puede volver a ver cuando quieras.
const vistaInformePrimerMes = () => R.vistaInforme({ ...primerMes(), titulo: 'Tu primer mes', pre: 'Informe gratis', cerrar: 'cerrar-mes', gratis: !esRemix() });
const vistaInformeMensual = (mes = mesAnterior()) => {
  const fin = new Date(`${mes}-01T12:00`); fin.setMonth(fin.getMonth() + 1); fin.setDate(0);
  return R.vistaInforme({ desde: `${mes}-01`, hasta: iso(fin), titulo: `Tu ${nombreMes(mes)}`, pre: 'Informe mensual', cerrar: 'cerrar-informe' });
};
// Las 2 semanas de la prueba. Sin prueba terminada (vista previa en Ajustes), las 2 últimas.
function vistaInformePrueba() {
  const mas = (f, n) => { const d = new Date(`${f}T12:00`); d.setDate(d.getDate() + n); return iso(d); }, dias = config.planes.diasPrueba;
  const desde = pasado.terminada() ? estado.prueba.inicio : mas(hoy(), 1 - dias);
  return R.vistaInforme({ desde, hasta: mas(desde, dias - 1), titulo: 'Tus 2 semanas', pre: 'Informe REMIX', cerrar: 'cerrar-informe-prueba', venta: !estado.pro });
}
// La pantalla del plan se abre encima de lo que estuvieras haciendo y, al cerrarla, lo deja como estaba.
let debajoDelPlan = null;
function abrirPlan(id = null) {
  const c = $('#capa');
  if (c.querySelector('.venta-remix')) return;
  debajoDelPlan = c.hidden ? null : { nodos: [...c.childNodes], y: c.scrollTop, remix: esRemix() };
  if (debajoDelPlan) c.replaceChildren();
  abrirCapa(R.vistaPlan(typeof id === 'string' ? id : null));
}
function cerrarPlan() {
  const antes = debajoDelPlan, c = $('#capa'); debajoDelPlan = null;
  if (!antes) return cerrarCapa();
  c.replaceChildren(...antes.nodos); c.scrollTop = antes.y; if (entreno) pintarDescanso();
}
const nombrePlan = () => (estado.pro ? 'REMIX' : pasado.diasPrueba() != null ? 'REMIX (prueba)' : 'Gratis');

function vistaPerfil() {
  const p = estado.perfil || {};
  const st = estadisticas();
  const objetivo = Number(p.diasSemana) || null;
  return `<div class="perfil-cabeza">
      <label class="avatar" aria-label="Cambiar foto de perfil">
        ${p.foto ? `<img src="${p.foto}" alt="">` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg>`}
        <span class="avatar-mas">＋</span><input type="file" id="foto-perfil" accept="image/*" hidden></label>
      <div class="crece"><h1 class="perfil-nombre">${esc(p.nombre || 'Tu nombre')}</h1>
        ${p.usuario ? `<p class="tenue">@${esc(p.usuario)}</p>` : ''}
        ${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ''}
        <button class="mini" data-accion="editar-perfil">Editar perfil</button></div>
      <div class="perfil-botones"><button class="icono-btn rueda-ajustes" data-accion="am-abrir" data-v="ajustes" aria-label="Ajustes">${ico('ajustes')}</button><button class="candado-plan${estado.pro ? ' activo' : ''}" data-accion="ver-planes" aria-label="${estado.pro ? 'Tienes el plan REMIX' : 'Cámbiate al plan REMIX'}">${estado.pro ? ico('estrella') : CANDADO}</button></div>
    </div>
    ${S.perfil()}
    <div class="perfil-cifras">
      <div><b>${st.entrenos}</b><span>Entrenos</span></div>
      <div><b>${rachaSemanas()}</b><span>Semanas de racha</span></div>
      <button data-accion="cambiar-objetivo"><b>${objetivo ? `${objetivo}×` : '—'}</b><span>Objetivo semanal ✎</span></button>
    </div>

    ${tarjetaMapa()}
    <div class="tarjeta con-titulo tocable" data-accion="ver-ejercicios" role="button"><h3 class="titulo-rojo">Ejercicios <span class="ir">Ver todos ›</span></h3>
      <p class="tenue" style="margin:0">Los ${catalogo.ejercicios.filter((e) => !esPropio(e.id)).length} ejercicios de la app, con su animación, cómo se hacen y tu historial.</p>
      <button class="ancho" style="margin-top:12px" data-accion="crear-ej">＋ Crear ejercicio</button></div>
    ${tarjetaMes()}
    ${tarjetaPrecision()}
    ${tarjetaLogros()}

    <div class="tarjeta con-titulo tocable" data-accion="abrir-estadisticas" role="button"><h3 class="titulo-rojo">Estadísticas <span class="ir">Ver más ›</span></h3>
      <p class="tenue" style="margin:0">Entrenos por semana, reparto del esfuerzo y la gráfica de cualquier ejercicio.</p></div>

    ${R.tarjetaPerfil()}`;
}
// Páginas de Ajustes (la rueda del Perfil). El menú está en social.js.
const PAGINAS_AJUSTES = {
  plan: { titulo: 'Tu plan', pinta: () => `<div class="tarjeta"><p><b>${nombrePlan()}</b>${pasado.diasPrueba() ? ` · ${pasado.diasPrueba() === 1 ? 'hoy es el último día' : `te quedan ${pasado.diasPrueba()} días`}` : ''}</p>
      <button class="ancho${estado.pro ? '' : ' principal'}" data-accion="ver-planes">${estado.pro ? 'Ver qué incluye REMIX' : 'Ver el plan REMIX'}</button>
      ${estado.mesRemix && primerMes() ? '<button class="ancho" style="margin-top:10px" data-accion="informe-mes1">Ver el informe de mi primer mes</button>' : ''}
      ${estado.pro ? '<button class="mini" style="margin-top:12px" data-accion="quitar-pro">Volver a Gratis</button>'
        : `<div class="fila" style="margin-top:12px"><input id="codigo-pro" placeholder="Código de amigo" aria-label="Código de amigo"><button class="mini" data-accion="canjear">Canjear</button></div>
           <p id="msg-codigo" class="tenue" style="margin:6px 0 0"></p>`}</div>` },
  datos: { titulo: 'Mis datos', pinta: () => { const p = estado.perfil || {}; return `<div class="tarjeta">${config.preguntasBienvenida.filter((q) => q.tipo === 'opciones').map((q) => `<div class="fila dato"><span class="tenue">${esc(q.texto)}</span><span>${esc(p[q.id] ?? '—')} ${q.unidad && p[q.id] ? esc(q.unidad) : ''}</span></div>`).join('')}
      ${p.correo ? `<div class="fila dato"><span class="tenue">Correo</span><span>${esc(p.correo)}</span></div>` : ''}
      <button class="ancho" style="margin-top:14px" data-accion="rehacer-bienvenida">Cambiar mis datos</button></div><p class="tenue aviso">${esc(textos.avisoDatosLocales)}</p>`; } },
  copia: { titulo: 'Copia de seguridad', pinta: () => tarjetaCopia() },
  animaciones: { titulo: 'Animaciones sin conexión', pinta: () => `<div class="tarjeta"><p class="tenue" id="anim-guardadas" style="margin-bottom:0">${textoAnimGuardadas()}</p>
      <button class="ancho" id="boton-anim" style="margin-top:12px" data-accion="guardar-anim" ${guardandoAnim || animGuardadas >= animDelCatalogo().length ? 'hidden' : ''}>Guardar todas (unos ${Math.ceil(animDelCatalogo().length * 0.14 / 5) * 5} MB)</button></div>` },
  ajEntreno: { titulo: 'Entreno', pinta: () => `<label class="tarjeta interruptor"><span>Sonido al acabar el descanso</span>
      <input type="checkbox" id="con-sonido" ${estado.sinSonido ? '' : 'checked'}></label>
    <label class="tarjeta interruptor"><span>Responder el RIR con palabras<br><small class="tenue">«Ninguna», «Una o dos», «Muchas»</small></span>
      <input type="checkbox" id="rir-palabras" ${estado.rirPalabras ? 'checked' : ''}></label>
    <label class="tarjeta interruptor"><span>Apuesta de la app sobre tu RIR<br><small class="tenue">Compara lo que dices con lo que ella esperaba</small></span>
      <input type="checkbox" id="con-apuesta" ${estado.sinApuesta ? '' : 'checked'}></label>` },
  pruebas: { titulo: 'Pruebas', pinta: () => `<label class="tarjeta interruptor"><span>Desactivar límites del plan gratis</span>
      <input type="checkbox" id="sin-limites" ${estado.sinLimites ? 'checked' : ''}></label>
    <button class="ancho" data-accion="ver-fin-prueba">Ver la pantalla del final de la prueba</button>` },
};
// Pantalla de Estadísticas: entrenos por semana (12 semanas) y gráfica de cualquier ejercicio.
let ejercicioStats = null;
// Si el ejercicio se eligió en «Buscar ejercicio», la flecha ‹ vuelve a esa lista (con lo buscado).
let busquedaStats = null;
function vistaEstadisticas() {
  const p = estado.perfil || {};
  const objetivo = Number(p.diasSemana) || null;
  const st = estadisticas(12);
  const hechos = [...new Set([...estado.historial].reverse().flatMap((h) => h.ejercicios.map((e) => e.id)))].filter(ejercicio);
  let graf = '';
  if (ejercicioStats) {
    const veces = vecesEjercicio(ejercicioStats);
    const { visibles, ocultas, limite } = filtrarPorPlan(veces);
    graf = `<div class="tarjeta con-titulo" id="graf-stats"><h3 class="titulo-rojo">${esc(ejercicio(ejercicioStats).nombre)}</h3>
      ${graficaPeso(visibles, ejercicioStats)}${avisoPlan(ocultas, limite, 'entrenos')}
      ${tablaRecords(veces, ejercicioStats)}
      <button class="mini" data-accion="progresion" data-id="${ejercicioStats}">Ver ejercicio completo ›</button></div>`;
  }
  return `${cabecera('Estadísticas', busquedaStats ? 'volver-busqueda-stats' : 'cerrar-estadisticas', '‹')}
    <div class="tarjeta con-titulo"><h3 class="titulo-rojo">Entrenos por semana</h3>
      ${objetivo ? `<p class="tenue" style="margin-bottom:4px">La línea es tu objetivo: ${objetivo} por semana. En rojo, las semanas que lo cumples.</p>` : ''}
      <div class="barras-ancho">${barras(st.porSemana, st.semanas.map(etiquetaSemana), objetivo)}</div>
      <div class="mini-cifras"><div><b>${st.entrenos}</b><span>entrenos</span></div><div><b>${st.series}</b><span>series</span></div>
        <div><b>${miles(st.volumen)}</b><span>kg levantados</span></div></div>
      <p class="tenue nota">La gráfica: últimas 12 semanas, de lunes a domingo. Las cifras: desde que empezaste. Kg levantados: suma de peso × repeticiones de todas tus series.</p></div>
    ${tarjetaIntensidad()}
    <h2>Gráfica por ejercicio</h2>
    <button class="principal ancho" data-accion="buscar-ej-stats">${ico('lupa')} Buscar ejercicio</button>
    ${hechos.length ? `<div class="chips-ejercicios">${hechos.slice(0, 12).map((id) => `<button class="chip${id === ejercicioStats ? ' coral' : ' linea'}" data-accion="ej-stats" data-id="${id}">${esc(ejercicio(id).nombre)}</button>`).join('')}</div>` : ''}
    ${graf || '<p class="tenue" style="margin-top:10px">Elige un ejercicio para ver cómo ha subido tu peso.</p>'}`;
}
function abrirEstadisticas() { abrirCapa(vistaEstadisticas()); }
function abrirBusquedaStats(antes = null) {
  busquedaStats = null;
  volverDelCatalogo = abrirEstadisticas;
  abrirCatalogo('Buscar ejercicio', null, (id) => {
    ejercicioStats = id;
    busquedaStats = { filtro: { ...filtro }, scroll: ultimoScrollCatalogo };
    abrirEstadisticas();
    // Directo a la gráfica del ejercicio elegido.
    $('#graf-stats')?.scrollIntoView({ block: 'start' });
  }, null, true);
  if (antes) {
    filtro = { ...antes.filtro };
    abrirCapa(vistaCatalogo(catalogoActual.titulo, catalogoActual.ids));
    $('#capa').scrollTop = antes.scroll || 0;
  }
}
function vistaObjetivo() {
  const actual = String(estado.perfil?.diasSemana || '');
  return `${cabecera('Objetivo semanal')}<h1>¿Cuántos días por semana quieres entrenar?</h1>
    ${['2', '3', '4', '5', '6'].map((d) => `<button class="ancho" style="margin-bottom:8px;${actual === d ? 'background:var(--coral)' : ''}" data-accion="elegir-objetivo" data-d="${d}">${d} días</button>`).join('')}`;
}
// Si se abrió desde Ajustes, al cerrar se vuelve allí.
let tapaPerfil = false;
const cerrarEditarPerfil = () => { if (tapaPerfil) { pintar(); S.volverAqui(); } else cerrarCapa(); };
function vistaEditarPerfil() {
  const p = estado.perfil || {};
  return `${cabecera('Editar perfil', 'cerrar-perfil')}
    ${camposCuenta(p)}
    <label class="campo">Biografía <span class="contador-bio" id="c-bio-n">${(p.bio || '').length}/150</span>
      <textarea id="c-bio" maxlength="150" rows="3" placeholder="Cuéntale a la gente cómo entrenas">${esc(p.bio || '')}</textarea></label>
    <label class="campo">Cómo quieres que te hable la app
      <select id="c-tono">${TONOS.map((t) => `<option ${(tono() === 'amigo') === /amigo/i.test(t) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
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
  if (S?.accion(d.accion, d, b)) return;
  const acciones = {
    ir: () => transicion(() => { pestanaActual = d.tab; pintar(); }),
    cerrar: cerrarCapa,
    'informe-semanal': () => abrirCapa(vistaInformeSemanal()),
    'abrir-analisis': () => (esRemix() ? abrirCapa(R.vistaAnalisis()) : abrirPlan()),
    'ver-veredicto': () => { if (!esRemix()) return abrirPlan(); estEj = d.id; abrirCapa(R.vistaVeredicto(estEj)); },
    'volver-veredicto': () => abrirCapa(R.vistaVeredicto(estEj)),
    etapas: () => abrirCapa(R.vistaEtapas()),
    'ver-causas': () => { estEj = d.id; causasDesdeSeries = false; abrirCapa(vistaCausas()); },
    'probar-causa': () => {
      const c = causasEstancamiento(estEj).causas.find((x) => x.k === d.k);
      if (!c || R.pruebaActiva()) return;
      R.empezarPrueba(estEj, c); guardar(); abrirCapa(R.vistaAnalisis()); destello('Prueba empezada. Te la recuerdo en el entreno.');
    },
    'cerrar-prueba4': () => { R.cerrarPrueba(true); guardar(); abrirCapa(R.vistaAnalisis()); },
    'dejar-prueba4': async () => { if (!await preguntar({ titulo: '¿Dejar la prueba?', texto: 'No se guardará ningún resultado.', si: 'Dejarla' })) return; R.cerrarPrueba(false); guardar(); abrirCapa(R.vistaAnalisis()); },
    'cerrar-remix': cerrarPlan,
    'elegir-precio': () => {
      R.elegirPrecio(d.p);
      document.querySelectorAll('.precios').forEach((x) => { x.outerHTML = R.selectorPrecio(); });
      document.querySelectorAll('.boton-pagar').forEach((x) => { x.outerHTML = R.botonPagar(); });
    },
    // Aquí se conectará el pago de la tienda. Hasta entonces no se cobra ni se activa nada.
    pagar: () => abrirHoja(`<p class="rueda-titulo">El pago aún no está disponible</p><p class="tenue" style="text-align:center">Estamos preparándolo. No se te ha cobrado nada.</p>
      ${pasado.puedeProbar() ? `<button class="principal ancho" data-accion="empezar-prueba">Probar ${config.planes.diasPrueba} días gratis</button>` : ''}<button class="ancho" data-accion="cerrar-hoja">Vale</button>`),
    'empezar-prueba': () => {
      if (!pasado.puedeProbar()) return;
      cerrarHoja(); estado.mesRemix ||= hoy(); estado.prueba = { inicio: hoy(), vista: false }; guardar();
      // Si estabas entrenando vuelves al entreno; si no, vas directo al análisis.
      if (entreno && debajoDelPlan) cerrarPlan(); else { debajoDelPlan = null; pintar(); $('#capa').hidden = true; abrirCapa(R.vistaAnalisis()); }
      destello(`REMIX activado ${config.planes.diasPrueba} días`);
    },
    'informe-mes1': () => { estado.mesRemix ||= hoy(); guardar(); debajoDelPlan = null; abrirCapa(vistaInformePrimerMes()); },
    'cerrar-mes': () => { estado.mesRemix ||= hoy(); guardar(); cerrarCapa(); },
    'cerrar-aviso': () => (entreno ? refrescarEntreno() : cerrarCapa()),
    // Al cerrar la pantalla del plan vuelves a tu entreno, no al aviso.
    'aviso-plan': () => { const { id } = d; if (entreno) refrescarEntreno(); else cerrarCapa(); abrirPlan(id); },
    'ver-fin-prueba': () => abrirCapa(R.vistaFinPrueba()),
    'informe-prueba': () => { if (pasado.terminada()) { estado.prueba.vista = true; guardar(); } debajoDelPlan = null; abrirCapa(vistaInformePrueba()); },
    'cerrar-informe-prueba': () => { if (pasado.terminada()) { estado.prueba.vista = true; guardar(); } cerrarCapa(); },
    'cerrar-aviso-remix': () => { estado.sinAvisoRemix = hoy(); guardar(); b.closest('.aviso-remix')?.remove(); },
    'descargar-csv': descargarCSV,
    'ver-estancado': () => { estEj = d.id; abrirCapa(vistaEstancado()); },
    'ver-estancado-volver': () => abrirCapa(vistaEstancado()),
    'causas-estancado': () => { causasDesdeSeries = true; abrirCapa(vistaCausas()); },
    'abrir-informe-mes': () => abrirCapa(vistaInformeMensual()),
    'cerrar-informe': () => { estado.informeVisto = mesAnterior(); guardar(); cerrarCapa(); },
    'rueda-listo': () => { const inp = ruedaInput, ex = ruedaExtra, n = ruedaValor(); cerrarRueda(); if (n == null) return; if (ex) ex.listo(n); else if (inp) ponerReps(inp, n); },
    'rueda-manual': () => { const inp = ruedaInput, ex = ruedaExtra; cerrarRueda(); if (ex) ex.manual(); else if (inp) { inp.readOnly = false; inp.focus(); inp.select?.(); } },

    'bienvenida-siguiente': avanzarBienvenida,
    'bienvenida-atras': () => { pasoBienvenida--; abrirCapa(vistaBienvenida()); },
    'bienvenida-opcion': () => { respuestas[preguntasDeAhora()[pasoBienvenida - 1].id] = d.valor; avanzarBienvenida(); },
    // El perfil ya queda guardado antes de abrir la guía: hay que salir a la otra app a por el archivo.
    'bienvenida-origen': () => { avanzarBienvenida(); if (d.si) { guiaDesde = 'bienvenida'; abrirCapa(vistaGuiaImportar()); } },
    'bienvenida-numero': () => {
      const p = preguntasDeAhora()[pasoBienvenida - 1];
      const v = Number($('#resp').value);
      if (!v || v < p.min || v > p.max) { $('#error').textContent = `Escribe un número entre ${p.min} y ${p.max}.`; return; }
      respuestas[p.id] = v; avanzarBienvenida();
    },
    'editar-perfil': () => { tapaPerfil = S.abierta(); abrirCapa(vistaEditarPerfil()); },
    'cerrar-perfil': cerrarEditarPerfil,
    'publicar-entreno': () => { const h = estado.historial[detalle.i]; S.abrir('publicar', { h, fuera: () => abrirCapa(vistaDetalle()) }); },
    'cambiar-objetivo': () => abrirCapa(vistaObjetivo()),
    'elegir-objetivo': () => { estado.perfil = { ...(estado.perfil || {}), diasSemana: d.d }; guardar(); cerrarCapa(); },
    'abrir-estadisticas': abrirEstadisticas,
    'cerrar-estadisticas': cerrarCapa,
    'ej-stats': () => { ejercicioStats = d.id; busquedaStats = null; abrirEstadisticas(); },
    'buscar-ej-stats': () => abrirBusquedaStats(),
    'volver-busqueda-stats': () => abrirBusquedaStats(busquedaStats),
    'guardar-perfil': () => {
      const c = leerCuenta();
      if (c.error) { $('#error').textContent = c.error; return; }
      estado.perfil = { ...(estado.perfil || {}), ...c, bio: $('#c-bio').value.trim().slice(0, 150), diasSemana: $('#c-dias').value, tono: $('#c-tono').value }; guardar(); cerrarEditarPerfil();
    },
    'ver-planes': abrirPlan,
    'bienvenida-cuenta': () => {
      const c = leerCuenta();
      if (c.error) { $('#error').textContent = c.error; return; }
      Object.assign(respuestas, c); avanzarBienvenida();
    },
    'bienvenida-nombre': () => { respuestas.nombre = $('#resp-nombre').value.trim(); avanzarBienvenida(); },
    'rehacer-bienvenida': () => { pasoBienvenida = 2; respuestas = { ...(estado.perfil || {}) }; abrirCapa(vistaBienvenida()); },

    'nueva-libre': () => {
      if (!puedeCrearRutinaLibre()) { acciones['ver-planes'](); return; }
      // El primer número libre: dos rutinas con el mismo nombre mezclarían su historial.
      let n = estado.rutinasLibres.length + 1;
      while (estado.rutinasLibres.some((x) => x.nombre === `Rutina ${n}`)) n++;
      const r = { id: uid(), nombre: `Rutina ${n}`, ejercicios: [] };
      estado.rutinasLibres.push(r); guardar(); menuAbierto = null; abrirEditor(r);
    },
    'editar-libre': () => { menuAbierto = null; abrirEditor(estado.rutinasLibres.find((r) => r.id === d.id)); },
    'cerrar-editor': () => { rutinaEditando.nombre = $('#nombre-rutina').value.trim() || rutinaEditando.nombre; guardar(); cerrarCapa(); },
    'reordenar-rutina': abrirReordenarRutina,
    'fin-reordenar-rutina': () => refrescarEditor(),
    'menu-ej': () => { menuAbierto = menuAbierto === Number(d.i) ? null : Number(d.i); refrescarEditor(); },
    quitar: () => { rutinaEditando.ejercicios.splice(Number(d.i), 1); menuAbierto = null; guardar(); refrescarEditor(); },
    reemplazar: () => {
      volverDelCatalogo = refrescarEditor;
      abrirCatalogo('Reemplazar ejercicio', null, (id) => { rutinaEditando.ejercicios[Number(d.i)] = id; menuAbierto = null; guardar(); refrescarEditor(); });
    },
    'anadir-ej': () => {
      volverDelCatalogo = refrescarEditor;
      abrirCatalogo('Añadir ejercicio', null, (id) => { rutinaEditando.ejercicios.push(id); guardar(); refrescarEditor(); });
    },
    'borrar-libre': async () => {
      if (!await preguntar({ titulo: '¿Borrar esta rutina?', texto: 'Los entrenos que has hecho con ella se quedan.', si: 'Borrar' })) return;
      estado.rutinasLibres = estado.rutinasLibres.filter((r) => r !== rutinaEditando); guardar(); cerrarCapa();
    },
    'empezar-libre': () => {
      const r = estado.rutinasLibres.find((x) => x.id === d.id);
      if (!r.ejercicios.length) { menuAbierto = null; abrirEditor(r); return; }
      empezarEntreno(r.nombre, r.ejercicios.map((id) => nuevoEjercicioEntreno(id)));
    },

    elegir: () => { ultimoScrollCatalogo = $('#capa').scrollTop; const cb = alElegir; alElegir = null; catalogoActual = null; cb(d.id); },
    ficha: () => {
      const cat = catalogoActual; cat.scroll = $('#capa').scrollTop;
      abrirEjercicio(d.id, { elegir: !cat.ver, paso: cat.paso,
        volver: volverACatalogo(cat) });
    },
    'ver-ejercicios': abrirTodosLosEjercicios,
    'crear-ej': crearEjercicio,
    'editar-mi-ej': () => {
      cerrarHoja();
      const e = ejercicio(d.id), lista = volverALista(), p = lista ? { volver: lista } : pantallaEj;
      borrador = { ...e, foto: e.foto || null, principales: [...e.principales], secundarios: [...e.secundarios], volver: p?.volver, elegir: p?.elegir, desdeLista: !!lista };
      abrirCapa(vistaCrearEj());
    },
    'borrar-mi-ej': () => { cerrarHoja(); borrarMiEjercicio(d.id); },
    'menu-mi-ej': () => abrirHoja(`<p class="rueda-titulo">${esc(ejercicio(d.id).nombre)}</p>
      <div class="menu-hoja">
        <button data-accion="nombre-mi-ej" data-id="${esc(d.id)}">${ico('nota')} Cambiar nombre</button>
        <button data-accion="editar-mi-ej" data-id="${esc(d.id)}">${ico('cambiar')} Editar músculos y foto</button>
        <button data-accion="borrar-mi-ej" data-id="${esc(d.id)}" class="peligro-texto">${ico('cerrar')} Eliminar ejercicio</button>
      </div>`),
    'nombre-mi-ej': () => {
      abrirHoja(`<p class="rueda-titulo">Cambiar nombre</p>
        <label class="campo">Nombre<input id="nuevo-nombre" maxlength="60" autocomplete="off" value="${esc(ejercicio(d.id).nombre)}"></label>
        <p id="error-nombre" class="tenue" role="alert" style="color:var(--ambar)"></p>
        <button class="principal ancho" data-accion="guardar-nombre-mi-ej" data-id="${esc(d.id)}">Guardar</button>`);
      $('#nuevo-nombre').focus();
    },
    'guardar-nombre-mi-ej': () => renombrarMiEjercicio(d.id),
    'origen-cat': () => { filtro.origen = d.o; abrirCapa(vistaCatalogo(catalogoActual.titulo, catalogoActual.ids)); },
    'guardar-anim': () => guardarAnimaciones(true),
    'musculo-mi-ej': () => {
      leerBorrador();
      const otro = d.rol === 'principales' ? 'secundarios' : 'principales', esta = borrador[d.rol].includes(d.m);
      borrador[otro] = borrador[otro].filter((m) => m !== d.m);
      borrador[d.rol] = esta ? borrador[d.rol].filter((m) => m !== d.m) : [...borrador[d.rol], d.m];
      pintarCrearEj();
    },
    'quitar-foto-mi-ej': () => { leerBorrador(); borrador.foto = null; pintarCrearEj(); },
    'guardar-mi-ej': guardarMiEjercicio,
    'volver-mi-ej': () => {
      const b = borrador; borrador = null;
      if (b.desdeLista) b.volver(); else if (b.id) abrirEjercicio(b.id, { volver: b.volver, elegir: b.elegir }); else if (b.volver) b.volver(); else cerrarCapa();
    },
    'info-ej': () => { cerrarHoja(); abrirEjercicio(d.id, { pestana: 'instrucciones', volver: entreno && !$('#capa').hidden ? refrescarEntreno : null }); },
    'ver-anim': () => abrirVisor(d.id),
    'menu-entreno': () => {
      const e = entreno.ejercicios[Number(d.i)];
      abrirHoja(`<p class="rueda-titulo">${esc(ejercicio(e.id)?.nombre || '')}</p>
        <div class="menu-hoja">
          <button data-accion="info-ej" data-id="${e.id}">${ico('info')} Cómo se hace</button>
          <button data-accion="progresion" data-id="${e.id}">${ico('grafica')} Progresión</button>
          ${modoReg(e.id) === 'peso' ? `<button data-accion="calentamiento" data-i="${d.i}">${ico('fuego')} Añadir series de calentamiento</button>` : ''}
          ${modoReg(e.id) === 'tiempo' ? '' : `<button data-accion="prueba-rir" data-i="${d.i}">${ico('diana')} Comprobar mi RIR</button>`}
          ${entreno.guiada ? '' : `<button data-accion="reordenar-entreno">${ico('mover')} Reordenar ejercicios</button>`}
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
      // Lo que de verdad te quedaba en aquella serie: las reps que has sacado al fallo, más 1 por el cansancio
      // de la serie anterior, menos las que hiciste entonces.
      const dicho = num(base.rir), sacado = Math.max(0, real + 1 - num(base.reps));
      estado.precisionRIR = [...(estado.precisionRIR || []), { fecha: hoy(), id: e.id, dicho, real: sacado, peso: num(base.peso), v: 2 }].slice(-50);
      guardar();
      if (real > 0) e.series.push({ peso: base.peso, reps: String(real), rir: '0', hecha: true, pruebaRIR: true, t: Date.now() });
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
      if (!base) { avisar('Me falta el peso', 'Pon primero el de tu primera serie y lo calculo.'); return; }
      const salto = saltoDe(base); // con poco peso, de kilo en kilo: siempre más de 0 y menos que tu peso de trabajo
      const cal = config.calentamiento.series.map(([pct, reps]) => ({ peso: Math.round(base * pct / salto) * salto, reps: String(reps), rir: '', hecha: false, calentamiento: true, ant: null }))
        .filter((x) => x.peso > 0 && x.peso < base).map((x) => ({ ...x, peso: kg(x.peso) }));
      if (!cal.length) { refrescarEntreno(); destello('Con tan poco peso no hace falta calentar con menos.'); return; }
      e.series.unshift(...cal); refrescarEntreno();
    },
    'reordenar-entreno': () => { cerrarHoja(); abrirReordenarEntreno(); },
    'entreno-vacio': () => empezarEntreno('Entrenamiento libre', [], { vacio: true }),
    'anadir-ej-entreno': () => {
      volverDelCatalogo = refrescarEntreno;
      abrirCatalogo('Añadir ejercicio', null, (id) => { entreno.ejercicios.push(nuevoEjercicioEntreno(id)); refrescarEntreno(); $('#capa').scrollTop = $('#capa').scrollHeight; });
    },
    'fin-reordenar': () => refrescarEntreno(),
    'reemplazar-entreno': async () => {
      cerrarHoja();
      const i = Number(d.i), e = entreno.ejercicios[i];
      volverDelCatalogo = refrescarEntreno;
      // En la guiada solo se cambia entre los propuestos para ese paso; en la libre, por cualquiera.
      const guiado = e.opciones && e.opciones.length > 1;
      if (!await confirmarCambio(e)) return;
      abrirCatalogo(guiado ? e.enfoque || 'Reemplazar ejercicio' : 'Reemplazar ejercicio', guiado ? e.opciones : null, (id) => {
        const { series, ...resto } = e;
        entreno.ejercicios[i] = nuevoEjercicioEntreno(id, { ...resto, series: series.length }, true);
        refrescarEntreno();
      }, guiado ? { enfoque: e.enfoque, explicacion: e.explicacion, porque: e.porque } : null);
    },
    // Tocar el número de la serie: elegir si es de calentamiento o efectiva, o eliminarla.
    'tipo-serie': () => {
      const e = entreno.ejercicios[Number(d.i)], j = Number(d.j), s = e.series[j];
      const n = j + 1 - e.series.slice(0, j).filter((x) => x.calentamiento).length;
      const op = (tipo, insignia, titulo, texto, sel) => `<button class="op-serie${sel ? ' sel' : ''}" data-accion="poner-tipo-serie" data-tipo="${tipo}" data-i="${d.i}" data-j="${j}">
          <span class="tipo-serie${tipo === 'calentamiento' ? ' c' : ''}">${insignia}</span><span class="crece"><b>${titulo}</b><small>${texto}</small></span>${sel ? '<span class="marca">✓</span>' : ''}</button>`;
      abrirHoja(`<p class="rueda-titulo">${s.calentamiento ? 'Calentamiento' : `Serie ${n}`} · ${esc(ejercicio(e.id)?.nombre || '')}</p>
        <div class="menu-hoja">
          ${op('calentamiento', 'C', 'Calentamiento', 'Solo suma en el volumen', s.calentamiento)}
          ${op('efectiva', s.calentamiento ? '1' : n, 'Efectiva', `Cuenta si la acabas a RIR ${config.seriesEfectivasRIRMax} o menos`, !s.calentamiento)}
          <button class="op-serie borrar" data-accion="eliminar-serie" data-i="${d.i}" data-j="${j}"><span class="tipo-serie">${ico('cerrar')}</span><span class="crece"><b>Eliminar serie</b></span></button>
        </div>`);
    },
    'poner-tipo-serie': () => {
      const e = entreno.ejercicios[Number(d.i)], s = e.series[Number(d.j)];
      s.calentamiento = d.tipo === 'calentamiento';
      // Un calentamiento no es récord ni se compara con el objetivo.
      if (s.calentamiento) { s.record = null; s.vs = null; delete s.pideRIR; } else if (s.hecha) s.record = esRecord(e.id, s);
      cerrarHoja(); refrescarEntreno();
    },
    'eliminar-serie': () => {
      entreno.ejercicios[Number(d.i)].series.splice(Number(d.j), 1);
      navigator.vibrate?.(15);
      cerrarHoja(); refrescarEntreno();
    },
    'eliminar-entreno': async () => {
      const i = Number(d.i), e = entreno.ejercicios[i];
      if (e.series.some((x) => x.hecha) && !await preguntar({ titulo: '¿Quitar el ejercicio?', texto: 'Tiene series hechas y se perderán.', si: 'Quitar' })) return;
      cerrarHoja(); entreno.ejercicios.splice(i, 1); refrescarEntreno();
    },
    'compartir-entreno': () => compartirEntreno(),
    'compartir-mes': async () => compartirImagen(await imagenMes(), 'rirmix-mes.png', 'Mi mes en RIRMix'),
    'cerrar-hoja': () => cerrarHoja(),
    'abrir-musculos': () => abrirCapa(vistaMusculos()),
    'cerrar-musculos': cerrarCapa,
    'zona-musculo': () => { zonaMusc = d.zona; abrirCapa(vistaMusculo()); },
    'volver-musculos': () => { zonaMusc = null; abrirCapa(vistaMusculos()); },
    'explorar-rec': () => abrirCapa(vistaRecuperacion()),
    'volver-musculo': () => abrirCapa(vistaMusculo()),
    'modo-musc': () => { modoMusc = d.m; abrirCapa(vistaMusculos()); },
    'periodo-musc': () => { periodoMusc = Number(d.d); const y = $('#capa').scrollTop; abrirCapa(zonaMusc ? vistaMusculo() : vistaMusculos()); $('#capa').scrollTop = y; },
    'periodo-bloqueado': abrirPlan,
    'quitar-medio': async () => {
      const h = entrenoDe(d.cual); if (!h?.medio || !await preguntar({ titulo: h.medio.tipo === 'video' ? '¿Quitar el vídeo?' : '¿Quitar la foto?', texto: 'Se borra de este entreno. Si la tienes en tu galería, allí sigue.', si: 'Quitar' })) return;
      const { id } = h.medio; delete h.medio; await guardar(); medios.borrar(id); repintarMedio(d.cual);
    },
    valorar: () => { finEntreno.h.valoracion = d.v; guardar(); const y = $('#capa').scrollTop; abrirCapa(vistaFinEntreno()); $('#capa').scrollTop = y; },
    // «Me he equivocado»: quita el entreno del historial y vuelve a abrirlo tal como estaba.
    'reabrir-entreno': () => {
      const { h, copia } = finEntreno;
      estado.historial = estado.historial.filter((x) => x !== h);
      estado.huboRecord = copia.huboRecord; estado.logros = copia.logros; guardar();
      entreno = copia.entreno; if (h.medio) entreno.medio = h.medio; else delete entreno.medio; finEntreno = null; guardarEntreno(); abrirEntreno();
    },
    'pasar-numeros': () => { estado.rirPalabras = false; guardar(); const y = $('#capa').scrollTop; abrirCapa(vistaFinEntreno()); $('#capa').scrollTop = y; destello('Hecho. Se cambia en Perfil › Ajustes.'); },
    'cerrar-fin': () => { finEntreno = null; cerrarCapa(); pintar(); avisarFinPrueba(); },
    'abrir-ej-entreno': () => abrirEjercicio(d.id, { volver: refrescarEntreno }),
    'descanso-ej': () => {
      const i = Number(d.i), e = entreno.ejercicios[i], actual = descansoDe(e);
      abrirRueda(null, { cfg: RUEDAS.descanso, actual, titulo: `Descanso · ${ejercicio(e.id)?.nombre || ''}`, nota: 'Se queda guardado para este ejercicio.',
        listo: (seg) => ponerDescanso(i, seg),
        manual: () => abrirHoja(`<p class="rueda-titulo">Descanso a mano</p>
          <div class="descanso-manual"><input id="desc-min" inputmode="numeric" maxlength="2" value="${Math.floor(actual / 60)}" aria-label="Minutos"><span>min</span>
            <input id="desc-seg" inputmode="numeric" maxlength="2" value="${actual % 60}" aria-label="Segundos"><span>s</span></div>
          <p class="tenue" id="desc-error" style="text-align:center;margin:0"></p>
          <button class="principal ancho" data-accion="poner-descanso-manual" data-i="${i}">Guardar</button>`) });
    },
    'poner-descanso-manual': () => {
      const m = Number($('#desc-min').value || 0), sg = Number($('#desc-seg').value || 0);
      if (!Number.isInteger(m) || !Number.isInteger(sg) || m < 0 || sg < 0 || sg > 59 || m * 60 + sg > 3600) {
        $('#desc-error').textContent = 'Pon minutos (hasta 60) y segundos (0 a 59).'; return;
      }
      cerrarHoja(); ponerDescanso(Number(d.i), m * 60 + sg);
    },
    'cerrar-visor': cerrarVisor,
    'pestana-ej': () => { pantallaEj.pestana = d.p; abrirCapa(vistaPantallaEj()); },
    'volver-ej': () => { const v = pantallaEj?.volver; pantallaEj = null; v ? v() : cerrarCapa(); },
    'volver-catalogo': () => { alElegir = null; catalogoActual = null; volverDelCatalogo ? volverDelCatalogo() : cerrarCapa(); },

    'genero-guiada': () => { generoGuiada = d.g; pintar(); },
    'cambiar-plan-guiado': () => { empezarAsistente(); pintar(); window.scrollTo(0, 0); },
    'cancelar-asistente': () => { asistente = null; pintar(); },
    'asis-dias': () => { asistente.dias = Number(d.d); asistente.paso = 'rutina'; pintar(); window.scrollTo(0, 0); },
    'info-rutina': () => {
      ev.stopPropagation();
      const r = rutinaGuiada(d.r);
      abrirHoja(`<p class="rueda-titulo">${esc(r.nombre)}</p><p>${esc(r.descripcion || 'Sin descripción todavía.')}</p>
        <p class="tenue">${r.sesiones.map((s) => esc(s.nombre)).join(' · ')}</p>
        <button class="principal ancho" data-accion="asis-rutina" data-r="${r.id}">Elegir esta rutina</button>`);
    },
    'asis-rutina': () => {
      cerrarHoja();
      if (asistente.rutinaId !== d.r) asistente.elecciones = {};
      asistente.rutinaId = d.r; asistente.paso = 'plan'; pintar(); window.scrollTo(0, 0);
    },
    'asis-abrir-dia': () => { asistente.dia = d.s; asistente.paso = 'dia'; pintar(); window.scrollTo(0, 0); },
    'asis-elegir': () => { (asistente.elecciones[asistente.dia] ||= {})[d.k] = d.id; pintarConScroll(); },
    'asis-atras': () => { asistente.paso = { dia: 'plan', plan: 'rutina', rutina: 'dias' }[asistente.paso] || 'dias'; pintar(); window.scrollTo(0, 0); },
    'asis-guardar': () => {
      estado.planGuiado = { dias: asistente.dias, rutinaId: asistente.rutinaId, elecciones: asistente.elecciones };
      guardar(); asistente = null; pintar(); window.scrollTo(0, 0);
    },
    'modo-editar': () => { editandoRutinas = !editandoRutinas; pintar(); },
    'empezar-guiada': () => {
      const r = rutinaGuiada(estado.planGuiado.rutinaId);
      const s = r.sesiones.find((x) => x.id === d.s);
      empezarEntreno(s.nombre, s.pasos.map((p, k) => nuevoEjercicioEntreno(eleccionDe(estado.planGuiado.elecciones, s, k), { enfoque: p.enfoque, explicacion: p.explicacion, porque: p.porque, repeticiones: p.repeticiones, rir: p.rir, series: p.series, opciones: p.opciones })), { guiada: true });
    },
    'cambiar-guiado': async () => {
      const e = entreno.ejercicios[Number(d.i)];
      if (!await confirmarCambio(e)) return;
      volverDelCatalogo = refrescarEntreno;
      // Solo se puede cambiar entre los ejercicios propuestos para ese paso.
      abrirCatalogo(e.enfoque || 'Cambiar ejercicio', e.opciones, (id) => {
        const nuevo = nuevoEjercicioEntreno(id, { ...e, series: e.series.length }, true);
        entreno.ejercicios[Number(d.i)] = nuevo; refrescarEntreno();
      }, { enfoque: e.enfoque, explicacion: e.explicacion, porque: e.porque });
    },
    'serie-hecha': () => {
      const ej = entreno.ejercicios[Number(d.i)], s = ej.series[Number(d.j)], modo = modoReg(ej.id);
      prepararSonido(); // el móvil solo deja sonar el aviso si se prepara dentro de un toque
      if (!s.hecha) {
        s.obj = objetivoSerie(ej, Number(d.j)) || null;
        // Con ✓ confirmas el peso y las reps que salen en gris (lo que te tocaba hoy, o lo de la última vez). El RIR no: se pregunta.
        for (const c of ['peso', 'reps']) {
          if (!vacio(s[c])) continue;
          if (s.obj?.[c] != null) s[c] = c === 'peso' ? pesoTxt(s.obj[c]) : String(s.obj[c]);
          else if (!vacio(s.ant?.[c])) s[c] = c === 'peso' ? pesoTxt(num(s.ant[c])) : String(s.ant[c]);
        }
        if (modo === 'peso' && !(num(s.peso) > 0)) {
          destello('Falta el peso de esta serie.'); foco = false; refrescarEntreno();
          $(`input[data-campo="peso"][data-i="${d.i}"][data-j="${d.j}"]`)?.focus(); return;
        }
        if (!(num(s.reps) > 0)) {
          foco = false; refrescarEntreno();
          const casilla = $(`input[data-campo="reps"][data-i="${d.i}"][data-j="${d.j}"]`); if (casilla) abrirRueda(casilla);
          return;
        }
        s.apuesta = apuestaRIR(ej, Number(d.j)); // la apuesta se cierra antes de que digas tu RIR
      }
      const teniaRIR = !vacio(s.rir);
      s.hecha = !s.hecha;
      for (const x of entreno.ejercicios) for (const y of x.series) delete y.pideRIR;
      if (s.hecha && vacio(s.rir) && !s.calentamiento && modo !== 'tiempo') s.pideRIR = true;
      // Récord en directo: si la serie supera tu mejor marca, el ✓ se vuelve medalla dorada.
      s.record = s.hecha && !s.calentamiento ? esRecord(ej.id, s) : null;
      s.vs = s.calentamiento ? null : frenteObjetivo(ej.id, s);
      s.t = s.hecha ? Date.now() : null;
      if (s.record) navigator.vibrate?.([60, 40, 60, 40, 120]);
      else if (s.hecha) navigator.vibrate?.(VIBRA_ZONA[zonaRIR(s.rir)?.clase] || [20]);
      if (s.hecha) { const seg = descansoDe(entreno.ejercicios[Number(d.i)]); if (seg > 0) iniciarDescanso(seg); }
      refrescarEntreno();
      if (s.hecha && teniaRIR && !s.record) revelarApuesta(entreno.ejercicios.indexOf(ej), s);
      if (s.hecha) {
        const c = $(`.check[data-i="${d.i}"][data-j="${d.j}"]`);
        void c?.offsetWidth; // para que la animación del ✓ vuelva a sonar si la serie se desmarcó y se marcó otra vez
        c?.classList.add('recien'); c?.closest('tr')?.classList.add('pinta'); c?.parentElement.querySelector('.vs-obj')?.classList.add('sube');
        if (s.record) destello(`<span class="moneda">${MEDALLA}</span><span><b>${esc(s.record.tipo)}</b><br>${s.record.antes ? `${esc(s.record.antes)} → ` : ''}${esc(s.record.valor)}</span>`, 'record');
      }
    },
    'anadir-serie': () => {
      const e = entreno.ejercicios[Number(d.i)];
      const j = e.series.length, ult = e.series[j - 1] || {};
      const ant = antDeSerie(ultimaVez(e.id), j) || (vacio(ult.peso) && vacio(ult.reps) ? ult.ant || null : { peso: ult.peso, reps: ult.reps, rir: ult.rir });
      e.series.push({ peso: '', reps: '', rir: '', hecha: false, ant }); refrescarEntreno();
    },
    'descanso-mas': () => { temporizador.fin += 15000; temporizador.total = (temporizador.total || 0) + 15; guardarEntreno(); pintarDescanso(); },
    'descanso-menos': () => { temporizador.fin -= 15000; if (temporizador.fin <= Date.now()) { temporizador.fin = Date.now(); temporizador.saltado = true; } guardarEntreno(); pintarDescanso(); },
    'descanso-fin': () => { temporizador.fin = Date.now(); temporizador.saltado = true; pintarDescanso(); },
    'minimizar-entreno': () => { guardarEntreno(); foco = false; cerrarCapa(); },
    foco: () => { foco = true; refrescarEntreno(); },
    precio: () => { calcularActual(); precio = { i: actualI, j: actualJ }; hojaPrecio(); },
    'precio-rir': () => { precio.r = Number(d.n); hojaPrecio(); },
    'precio-elegir': () => { entreno.ejercicios[precio.i].series[precio.j].meta = precio.r; cerrarHoja(); refrescarEntreno(); },
    rampa: () => { rampa = { i: Number(d.i), peso: 0, paso: 1 }; hojaRampa(); },
    'rampa-empezar': () => { const p = num($('#rampa-peso').value); if (!(p > 0)) return $('#rampa-peso').focus(); rampa.peso = p; hojaRampa(); },
    'rampa-resp': () => {
      const e = entreno.ejercicios[rampa.i];
      if (d.v === 'mas' && rampa.paso < 6) { const s1 = saltoDe(rampa.peso); rampa.peso = Math.max(rampa.peso + s1, Math.round((rampa.peso * 1.25) / s1) * s1); rampa.paso++; hojaRampa(); return; }
      const p = pesoDeRampa(e, rampa.peso, d.v === 'mas' ? 6 : Number(d.v)), [lo, hi] = rangoReps(e);
      e.series.forEach((x) => { if (!x.hecha && !x.calentamiento) x.peso = kg(p); });
      refrescarEntreno();
      abrirHoja(`<p class="rueda-titulo">Tu peso para hoy: ${kg(p)} kg</p><p class="tenue" style="text-align:center">Haz entre ${lo} y ${hi} repeticiones. Es un punto de partida: con tu primera serie lo afinamos. Descansa un par de minutos antes de empezar.</p><button class="principal ancho" data-accion="cerrar-hoja">Vamos</button>`);
    },
    'foco-paso': () => {
      const e = entreno.ejercicios[actualI], s = e.series[actualJ], v = valoresFoco(e, s, objetivoSerie(e, actualJ)), dir = Number(d.d);
      if (d.c === 'peso') s.peso = pesoTxt(Math.max(0, v.peso + dir * (v.peso + (dir < 0 ? -0.01 : 0) < config.sugerencia.pesoLigeroHasta ? config.sugerencia.subirKgLigero : config.sugerencia.subirKg)));
      else { const p = modoReg(e.id) === 'tiempo' ? 5 : 1; s.reps = String(Math.max(p, (v.reps || rangoReps(e)[0] - dir * p) + dir * p)); }
      navigator.vibrate?.(8); refrescarEntreno();
    },
    'poner-rir': () => {
      const e = entreno.ejercicios[Number(d.i)], s = e.series[Number(d.j)];
      delete s.pideRIR;
      const primera = d.n !== '' && vacio(s.rir);
      if (d.n !== '') { s.rir = d.n; if (d.aprox) s.aprox = true; else delete s.aprox; s.record = esRecord(e.id, s); s.vs = frenteObjetivo(e.id, s); navigator.vibrate?.(VIBRA_ZONA[zonaRIR(s.rir).clase]); }
      refrescarEntreno();
      if (primera && !s.record && !s.calentamiento) avisarEnDescanso(e.id);
      if (primera) revelarApuesta(entreno.ejercicios.indexOf(e), s); // no usar d aquí: al repintar, el botón ya puede ser otro
    },
    'salir-foco': () => { foco = false; refrescarEntreno(); },
    'continuar-entreno': abrirEntreno,
    'descartar-entreno': async () => {
      const n = entreno.ejercicios.reduce((t, e) => t + e.series.filter((x) => x.hecha).length, 0);
      if (await preguntar({ titulo: '¿Descartar este entreno?', texto: n ? `${n === 1 ? 'Se perderá la serie que llevas' : `Se perderán las ${n} series que llevas`}. No se puede deshacer.` : 'Aún no has marcado ninguna serie.', si: 'Descartar', no: 'Seguir entrenando' }) && entreno) { acabarEntreno(); cerrarCapa(); }
    },
    'terminar-entreno': async () => {
      const faltan = entreno.ejercicios.reduce((n, e) => n + e.series.filter((x) => !x.hecha && !x.calentamiento).length, 0);
      const hechas = entreno.ejercicios.some((e) => e.series.some((x) => x.hecha && !x.calentamiento));
      if (faltan && hechas && d.ya !== '1') {
        abrirHoja(`<p class="rueda-titulo">¿Terminar ya?</p><p class="tenue" style="text-align:center">${faltan === 1 ? 'Te queda 1 serie sin marcar y no se guardará.' : `Te quedan ${faltan} series sin marcar y no se guardarán.`}</p>
          <button class="principal ancho" data-accion="terminar-entreno" data-ya="1">Terminar</button><button class="ancho" data-accion="cerrar-hoja">Seguir entrenando</button>`);
        return;
      }
      cerrarHoja();
      const ejercicios = entreno.ejercicios
        .map((e) => ({ id: e.id, series: e.series.filter((s) => s.hecha && !s.calentamiento).map(({ peso, reps, rir, t, aprox }) => ({ peso: num(peso), reps: num(reps), rir: rir === '' || rir == null ? null : num(rir), ...(t ? { t } : {}), ...(aprox ? { aprox: true } : {}) })) }))
        .filter((e) => e.series.length);
      if (!ejercicios.length) { avisar('Aún no hay nada que guardar', 'Marca al menos una serie como hecha (✓).'); return; }
      const cal = entreno.ejercicios.flatMap((e) => e.series.filter((s) => s.hecha && s.calentamiento).map((s) => ({ id: e.id, peso: num(s.peso), reps: num(s.reps) })));
      // Si te olvidaste de terminarlo (más de hora y media desde tu última serie), cuenta hasta esa serie y no hasta ahora.
      const ultimaSerie = Math.max(0, ...ejercicios.flatMap((e) => e.series.map((s) => s.t || 0)));
      const fin = ultimaSerie && Date.now() - ultimaSerie > 90 * 6e4 ? ultimaSerie : Date.now();
      const seg = Math.max(0, Math.round((fin - entreno.inicio) / 1000));
      const records = recordsDelEntreno(ejercicios);
      const h = { fecha: iso(entreno.inicio), nombre: entreno.nombre, duracionMin: Math.round(seg / 60), duracionSeg: seg, ejercicios, cal, ...(entreno.combina ? { combina: entreno.combina } : {}), ...(entreno.medio ? { medio: entreno.medio } : {}) };
      const anterior = [...estado.historial].reverse().find((x) => x.nombre === h.nombre);
      estado.historial.push(h);
      const copia = { entreno: structuredClone(entreno), huboRecord: estado.huboRecord, logros: { ...estado.logros } };
      if (records.length) estado.huboRecord = true;
      // El entreno en curso no se quita hasta que el terminado está guardado: si no cabe, sigue abierto y no se pierde.
      const bien = guardar(); $('#capa').inert = true;
      if (!await bien) { estado.historial = estado.historial.filter((x) => x !== h); estado.huboRecord = copia.huboRecord; $('#capa').inert = false; return; }
      $('#capa').inert = false; acabarEntreno(); pestanaActual = 'inicio';
      S.olvidarPub(); finEntreno = { h, records, anterior, logros: logrosNuevos(), copia };
      abrirCapa(vistaFinEntreno());
    },

    'semana-flexible': () => hojaSemana(Number(d.n)),
    'empezar-combinado': () => { cerrarHoja(); const p = planCombinado(Number(d.n)); empezarEntreno(p.rs.map((r) => r.nombre).join(' + ').slice(0, 60), p.si.map((id) => nuevoEjercicioEntreno(id)), { combina: p.rs.map((r) => r.nombre) }); },
    mantener: () => abrirHoja(`<p class="rueda-titulo">Modo mantener</p>
      <p class="tenue" style="text-align:center">Para exámenes, viajes o vacaciones. Con ${config.mantener.diasSemana === 1 ? 'un entreno' : `${config.mantener.diasSemana} entrenos`} por semana y menos series, pero sin bajar el peso, lo normal es conservar lo ganado. Tu racha no se rompe.</p>
      <div class="menu-hoja">${[1, 2, 4].map((n) => `<button data-accion="poner-mantener" data-n="${n}">${plural(n, 'semana', 'semanas')}</button>`).join('')}</div>`),
    'poner-mantener': () => { cerrarHoja(); const f = new Date(`${hoy()}T12:00`); f.setDate(f.getDate() + 7 * Number(d.n) - 1); estado.mantener = [...(estado.mantener || []), { desde: hoy(), hasta: iso(f) }]; guardar(); pintarConScroll(); },
    'fin-mantener': () => {
      const p = mantenerEn(hoy()), ayer = iso(new Date(`${hoy()}T12:00`).getTime() - 864e5);
      if (p.desde > ayer) estado.mantener = estado.mantener.filter((x) => x !== p); else p.hasta = ayer;
      guardar(); pintarConScroll();
    },
    historial: () => { verHasta = 15; borrado = null; abrirCapa(vistaHistorial()); },
    progresiones: () => { buscaProgresion = ''; abrirCapa(vistaProgresiones()); },
    'mas-historial': () => { verHasta += 15; const y = $('#capa').scrollTop; abrirCapa(vistaHistorial()); $('#capa').scrollTop = y; },
    'ver-entreno': () => { detalle = { i: Number(d.h), desdeLista: !$('#capa').hidden, y: $('#capa').scrollTop }; borrado = null; abrirCapa(vistaDetalle()); },
    // Desde un entreno hecho: tu historial con ese ejercicio. Al volver, el entreno sigue donde estaba.
    'ej-de-entreno': () => { const y = $('#capa').scrollTop; abrirEjercicio(d.id, { pestana: 'historial', volver: () => { abrirCapa(vistaDetalle()); $('#capa').scrollTop = y; } }); },
    'ver-serie': () => { const caja = b.closest('.ejh'); caja.querySelectorAll('.ejh-s').forEach((s) => { s.classList.toggle('elegida', s === b); s.setAttribute('aria-pressed', s === b); }); caja.querySelector('.ejh-nota').textContent = d.nota; },
    'volver-historial': () => { const { desdeLista, y } = detalle; detalle = null; if (desdeLista) { abrirCapa(vistaHistorial()); $('#capa').scrollTop = y; } else cerrarCapa(); },
    'editar-entreno': () => { detalle.ed = structuredClone(estado.historial[detalle.i]); abrirCapa(vistaDetalle()); },
    'cancelar-edicion': () => { delete detalle.ed; abrirCapa(vistaDetalle()); },
    'det-quitar': () => { leerEdicion(); const e = detalle.ed.ejercicios[Number(d.k)]; e.series.splice(Number(d.j), 1); if (!e.series.length) { detalle.ed.ejercicios.splice(Number(d.k), 1); if (detalle.ed.cal) detalle.ed.cal = detalle.ed.cal.filter((x) => x.id !== e.id); }
      const y = $('#capa').scrollTop; abrirCapa(vistaDetalle()); $('#capa').scrollTop = y; },
    'guardar-edicion': () => {
      leerEdicion(); const h = detalle.ed;
      if (!h.ejercicios.length) { $('#error').textContent = 'No queda ninguna serie. Si no lo quieres, sal y borra el entreno.'; return; }
      if (h.ejercicios.some((e) => e.series.some((x) => !(num(x.reps) > 0)))) { $('#error').textContent = 'Hay series sin repeticiones. Complétalas o quítalas con ✕.'; return; }
      for (const e of h.ejercicios) for (const x of e.series) { x.peso = Math.max(0, num(x.peso)); x.reps = Math.round(num(x.reps)); x.rir = vacio(x.rir) ? null : Math.min(10, Math.max(0, num(x.rir))); }
      // Si cambia el día, se recoloca: el historial va siempre del más antiguo al más reciente.
      const cambiaDia = h.fecha !== estado.historial[detalle.i].fecha;
      if (cambiaDia) for (const e of h.ejercicios) for (const x of e.series) delete x.t;
      estado.historial[detalle.i] = h;
      if (cambiaDia) { estado.historial.sort((a, b) => a.fecha.localeCompare(b.fecha)); detalle.i = estado.historial.indexOf(h); }
      delete detalle.ed; guardar(); abrirCapa(vistaDetalle()); destello('Cambios guardados');
    },
    'borrar-entreno': () => { borrado = { i: detalle.i, h: estado.historial.splice(detalle.i, 1)[0] }; detalle = null; guardar(); abrirCapa(vistaHistorial()); },
    'deshacer-borrado': () => { estado.historial.splice(borrado.i, 0, borrado.h); borrado = null; guardar(); abrirCapa(vistaHistorial()); },
    'descargar-copia': descargarCopia,
    'ir-copia': () => S.abrir('copia'),
    importar,
    'guia-importar': () => { guiaDesde = S.abierta() ? 'ajustes' : null; abrirCapa(vistaGuiaImportar()); },
    'cerrar-guia': cerrarGuia,
    'ver-tras-importar': () => { cerrarHoja(); 
      if (esRemix()) { abrirCapa(R.vistaAnalisis()); return; }
      // El primer veredicto de tu historial va de regalo.
      const v = A.veredictos(estado.historial).filter((x) => x.estado !== 'faltan').sort((a, b2) => (b2.estado === 'sube') - (a.estado === 'sube') || b2.n - a.n)[0];
      abrirCapa(v ? R.vistaVeredicto(v.id, true) : vistaInformeSemanal());
    },
    'restaurar-copia': () => { cerrarHoja(); if (!copiaLeida) return; const { prueba } = estado; Object.keys(estado).forEach((k) => delete estado[k]); Object.assign(estado, prueba ? { prueba } : {}, copiaLeida, { copia: { fecha: hoy(), entrenos: copiaLeida.historial.length } }); copiaLeida = null; ponerMisEjercicios(); guardar(); pestanaActual = 'inicio'; cerrarCapa(); destello('Copia recuperada'); },

    progresion: () => {
      // «Atrás» vuelve a la pantalla desde la que se abrió el ejercicio y al mismo sitio de la lista.
      const y = $('#capa').scrollTop, volverA = (abrir) => () => { abrir(); $('#capa').scrollTop = y; };
      const volver = b.closest('#graf-stats') ? volverA(abrirEstadisticas)
        : b.closest('#lista-progresion') ? volverA(() => abrirCapa(vistaProgresiones()))
        : b.closest('#capa .ej-musc') ? volverA(() => abrirCapa(vistaMusculo()))
        : entreno && !$('#capa').hidden ? refrescarEntreno : null;
      cerrarHoja(); abrirEjercicio(d.id, { volver });
    },

    canjear: () => {
      const c = $('#codigo-pro').value.trim().toUpperCase();
      if (config.codigosProAmigos.includes(c)) { estado.pro = true; guardar(); pintar(); S.refrescar(); }
      else $('#msg-codigo').textContent = 'Código no válido.';
    },
    'quitar-pro': () => { estado.pro = false; guardar(); pintar(); S.refrescar(); },
    'borrar-todo': async () => {
      if (!await preguntar({ titulo: '¿Borrar todos tus datos?', texto: 'Se borrarán tu perfil, tus rutinas y tu historial de este móvil. No se puede deshacer.', si: 'Borrar todo' })) return;
      localStorage.removeItem(CLAVE_ENTRENO); entreno = null; Promise.all([memoria.borrar(), medios.vaciar()]).then(() => location.reload());
    },
  };
  acciones[d.accion]?.();
});

// Pasa a la copia que se está corrigiendo lo que hay escrito en las casillas.
function leerEdicion() {
  const h = detalle.ed;
  document.querySelectorAll('[data-det]').forEach((t) => { h.ejercicios[Number(t.dataset.k)].series[Number(t.dataset.j)][t.dataset.det] = t.value.trim(); });
  h.nombre = $('#det-nombre').value.trim() || h.nombre;
  const f = $('#det-fecha').value; if (/^\d{4}-\d{2}-\d{2}$/.test(f) && f <= hoy()) h.fecha = f;
}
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
  if (t.id === 'nombre-entreno' && entreno) {
    entreno.nombre = t.value.trim() || 'Entrenamiento libre'; guardarEntreno();
    const h = $('#capa .cabecera-capa h1'); if (h) h.textContent = entreno.nombre;
    return;
  }
  // El nombre de la rutina se guarda al escribirlo: antes se perdía al añadir un ejercicio o cerrar la app.
  if (t.id === 'nombre-rutina') { if (t.value.trim()) { rutinaEditando.nombre = t.value.trim(); guardar(); } return; }
  if (t.id === 'buscar-progresion') { buscaProgresion = t.value; abrirCapa(vistaProgresiones()); return; }
  if (t.id === 'c-bio') { $('#c-bio-n').textContent = `${t.value.length}/150`; return; }
  if (t.dataset.campo && entreno) {
    entreno.ejercicios[Number(t.dataset.i)].series[Number(t.dataset.j)][t.dataset.campo] = t.value;
    guardarEntreno();
    // Al elegir el RIR, la fila de la serie se sombrea con el color de su zona.
    const eC = entreno.ejercicios[Number(t.dataset.i)], sC = eC.series[Number(t.dataset.j)];
    // Al escribir el peso salen en gris las reps y el RIR que tocan con él: son las que se apuntan al marcar ✓.
    if (t.dataset.campo === 'peso' && !sC.hecha) {
      // Las series siguientes también: si es tu primera vez con el ejercicio, cogen este peso.
      const sug = sugerencia(eC);
      eC.series.forEach((y, k) => {
        if (k < Number(t.dataset.j) || y.hecha || y.calentamiento) return;
        const o = objetivoSerie(eC, k, sug);
        if (!o && y.ant) return;
        for (const c of ['peso', 'reps', 'rir']) { const x = $(`#capa input[data-campo="${c}"][data-i="${t.dataset.i}"][data-j="${k}"]`); if (x) x.placeholder = !o ? (c === 'rir' ? eC.rir ?? '' : '') : c === 'peso' ? pesoTxt(o.peso) : o[c]; }
      });
    }
    if (sC.hecha) { sC.vs = frenteObjetivo(eC.id, sC); sC.record = sC.calentamiento ? null : esRecord(eC.id, sC); }
    if (t.dataset.campo === 'rir') {
      delete sC.aprox;
      if (sC.pideRIR) { delete sC.pideRIR; t.closest('tr').nextElementSibling?.remove(); guardarEntreno(); }
      const tr = t.closest('tr');
      tr.className = tr.className.replace(/\s*rir-z\w+/g, '');
      const z = zonaRIR(t.value); if (z) tr.classList.add(`rir-${z.clase}`);
    }
  } else if (t.id === 'buscar' || t.id === 'f-musculo' || t.id === 'f-material') {
    filtro = { ...filtro, texto: $('#buscar').value, musculo: $('#f-musculo').value, material: $('#f-material').value };
    const titulo = $('#capa h1').textContent;
    const pos = t.selectionStart;
    abrirCapa(vistaCatalogo(titulo, null));
    if (t.id === 'buscar') { const b = $('#buscar'); b.focus(); b.setSelectionRange(pos, pos); }
  }
});
// «Todos tus entrenos» sigue solo al acercarse al final, sin tocar «Ver más».
document.addEventListener('scroll', (ev) => {
  const c = ev.target; if (c.id === 'capa' && c.scrollHeight - c.scrollTop - c.clientHeight < 900) c.querySelector('[data-accion="mas-historial"]')?.click();
}, { capture: true, passive: true });
document.addEventListener('change', async (ev) => {
  if (ev.target.id === 'rir-palabras') { estado.rirPalabras = ev.target.checked; guardar(); }
  if (ev.target.id === 'con-apuesta') { estado.sinApuesta = !ev.target.checked; guardar(); }
  if (ev.target.id === 'con-sonido') { estado.sinSonido = !ev.target.checked; guardar(); prepararSonido(); }
  if (ev.target.id === 'archivo-csv' && ev.target.files[0]) {
    try {
      const texto = await ev.target.files[0].text();
      const leido = leerCSV(texto), cuenta = {};
      for (const w of leido.entrenos) for (const e of w.ejercicios) cuenta[e.nombre] = (cuenta[e.nombre] || 0) + 1;
      const orden = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a]), mapa = Object.fromEntries(orden.map((n) => [n, emparejar(n, [...catalogo.ejercicios, ...catalogo.enEspera], alias) || '']));
      const cerca = Object.fromEntries(orden.filter((n) => !mapa[n]).map((n) => [n, parecidos(n, catalogo.ejercicios, alias)]));
      importe = { ...leido, orden, mapa, cerca, inicial: { ...mapa } }; abrirCapa(vistaImportar());
    } catch { avisar('No reconozco ese archivo', 'Tiene que ser el CSV con tus entrenos que exporta la otra app, sin abrirlo ni cambiarlo antes.'); }
    ev.target.value = '';
  }
  if (ev.target.id === 'archivo-copia' && ev.target.files[0]) {
    try {
      copiaLeida = leerCopia(await ev.target.files[0].text());
      abrirHoja(`<p class="rueda-titulo">Recuperar copia</p><p class="tenue" style="text-align:center">La copia tiene <b>${plural(copiaLeida.historial.length, 'entreno', 'entrenos')}</b> y ${plural(copiaLeida.rutinasLibres.length, 'rutina', 'rutinas')}. Sustituirá a lo que hay ahora en este móvil (${plural(estado.historial.length, 'entreno', 'entrenos')}).</p>
        <button class="principal ancho" data-accion="restaurar-copia">Recuperar</button><button class="ancho" data-accion="cerrar-hoja">Cancelar</button>`);
    } catch { avisar('Ese archivo no es una copia de RIRMix'); }
    ev.target.value = '';
  }
  if (ev.target.dataset.etapa && ev.target.value) { R.ponerEtapa(ev.target.dataset.etapa, ev.target.value); const y = $('#capa').scrollTop; abrirCapa(R.vistaEtapas()); $('#capa').scrollTop = y; }
  if (ev.target.id === 'sin-limites') { estado.sinLimites = ev.target.checked; guardar(); }
  if (ev.target.id === 'foto-mi-ej' && ev.target.files[0]) {
    const b = borrador;
    try { const foto = await leerFoto(ev.target.files[0], true); if (borrador !== b) return; leerBorrador(); b.foto = foto; pintarCrearEj(); }
    catch { avisar('No he podido leer esa foto', 'Prueba con otra.'); }
  }
  if (ev.target.dataset.medioDe && ev.target.files[0]) { const f = ev.target.files[0]; ev.target.value = ''; await ponerMedio(f, ev.target.dataset.medioDe); return; }
  if (ev.target.id === 'foto-perfil' && ev.target.files[0]) {
    try { estado.perfil = { ...(estado.perfil || {}), foto: await leerFoto(ev.target.files[0]) }; guardar(); pintar(); }
    catch { avisar('No he podido leer esa foto', 'Prueba con otra.'); }
  }
});

// ---------- Arranque ----------
async function arrancar() {
  const leer = (f) => fetch(`datos/${f}.json`).then((r) => r.json());
  // versiones.json se pide siempre a la red; si no existe o no hay conexión, la app sigue sin él.
  const versiones = fetch('animaciones/versiones.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  [config, catalogo, rutinas, textos, alias] = await Promise.all(['config', 'catalogo', 'rutinas', 'textos', 'alias'].map(leer));
  versionesAnim = await Promise.race([versiones, new Promise((ok) => setTimeout(ok, 2500))])
    // Con la red muy lenta se usa la última lista guardada.
    || await caches.match('animaciones/versiones.json').then((r) => r?.json()).catch(() => null) || {};
  fetch('datos/encuadre.json').then((r) => r.json()).then((d) => { encuadres = d; if (estado) pintarConScroll(); }).catch(() => {});
  // Los ejercicios nuevos no salen en las listas hasta que su vídeo está subido.
  const espera = (e) => e.esperaVideo && !versionesAnim[e.id];
  catalogo.enEspera = catalogo.ejercicios.filter(espera);
  catalogo.ejercicios = catalogo.ejercicios.filter((e) => !espera(e));
  A = crearAnalisis({ ejercicio, zonasEjercicio, modoReg, rirEfectiva: config.seriesEfectivasRIRMax, rirObjetivo: config.sugerencia.rirObjetivo });
  R = crearRemix({ get estado() { return estado; }, get A() { return A; }, get config() { return config; },
    esc, kg, num, vacio, plural, T, ico, cabecera, fechaCorta, hoy, iso, diasEntre, lunesHoy, sumarDias, ejercicio, nombreEj, anim, seriesZonas, barraZonas, svgCalor,
    NOMBRE_ZONA, SERIES_ZONA_LLENA, MEDALLA, datosMes, recordsEntre, causasEstancamiento, cumpleCausa, resumenRIR, esRemix, pasado, PRUEBAS_MIN });
  S = crearSocial({ get estado() { return estado; }, get ajustes() { return PAGINAS_AJUSTES; },
    esc, kg, num, plural, cabecera, fechaCorta, hoy, iso, diasEntre, ejercicio, anim, serieTxt, modoReg, svgCuerpo, zonasRutina, huellaRIR, guardar, pintar, pintarConScroll,
    abrirCapa, cerrarCapa, abrirHoja, cerrarHoja, destello, esRemix, abrirEjercicio, nombrePlan, K, mejorSerie, miles, unoRM, version: () => config.version,
    enInicio: () => pestanaActual === 'inicio', irInicio: () => { pestanaActual = 'inicio'; cerrarCapa(); }, duracion: duracionTxt,
    editarPerfil: () => { tapaPerfil = false; abrirCapa(vistaEditarPerfil()); },
    fin: () => finEntreno, cerrarFin: () => { finEntreno = null; cerrarCapa(); avisarFinPrueba(); },
    repintarFin: () => { const y = $('#capa').scrollTop; abrirCapa(vistaFinEntreno()); $('#capa').scrollTop = y; },
    // Lo que se destaca al publicar: un récord o, si no, el mismo peso y repeticiones con más RIR que la última vez.
    destacado: (h, records) => {
      if (records[0]) return { tipo: 'record', ejercicio: records[0].id, marca: records[0].valor };
      const y = A.hoyFrenteAnterior(estado.historial, h).find((e) => e.tipo === 'reps' && num(e.antes.reps) === num(e.ahora.reps) && num(e.ahora.rir) > num(e.antes.rir));
      return y ? { tipo: 'esfuerzo', ejercicio: y.id, peso: num(y.ahora.peso), reps: num(y.ahora.reps), antes: num(y.antes.rir), ahora: num(y.ahora.rir) } : null;
    },
    nuevaRutina: (nombre, ejercicios) => {
      if (!puedeCrearRutinaLibre()) { abrirPlan(); return false; }
      let n = 1, t = nombre.slice(0, 54); while (estado.rutinasLibres.some((r) => r.nombre === (n > 1 ? `${t} ${n}` : t))) n++;
      estado.rutinasLibres.push({ id: uid(), nombre: n > 1 ? `${t} ${n}` : t, ejercicios: [...new Set(ejercicios)] }); guardar(); return true;
    } });
  // Con la app abierta en dos ventanas, solo guarda la última: si no, una borraría lo que apunta la otra.
  ventanaUnica(CLAVE, () => {
    memoria.parar(); clearInterval(temporizador.id);
    const el = document.createElement('div'); el.className = 'otra-ventana';
    el.innerHTML = '<div><h1>RIRMix está abierta en otra ventana</h1><p class="tenue">Sigue allí. Así no se pierde nada de lo que apuntes.</p><button class="principal ancho">Usarla aquí</button></div>';
    el.querySelector('button').addEventListener('click', () => location.reload());
    document.body.append(el); el.querySelector('button').focus();
  });
  await cargarEstado();
  ponerMisEjercicios();
  if (estado.historial.length) { const enCurso = (() => { try { return JSON.parse(localStorage.getItem(CLAVE_ENTRENO))?.medio?.id; } catch { return null; } })(); medios.limpiar(new Set([enCurso, ...estado.historial.map((h) => h.medio?.id)].filter(Boolean))); }
  // Los logros que ya tenías antes de que existieran no salen como nuevos.
  if (!estado.logros) { estado.logros = {}; logrosNuevos(); }
  const habiaEntreno = recuperarEntreno();
  pintar();
  if (!estado.perfil) { pasoBienvenida = 0; respuestas = {}; abrirCapa(vistaBienvenida()); }
  else if (habiaEntreno) abrirEntreno(); // vuelves justo donde lo dejaste
  else avisarAlEntrar();
  // Por si el móvil cierra la app en segundo plano sin avisar.
  addEventListener('pagehide', guardarEntreno);
  document.addEventListener('visibilitychange', () => { if (document.hidden) guardarEntreno(); else {
    if (entreno) { pantallaEncendida(true); pintarDescanso(); }
    if (diaPintado !== hoy()) { pintarConScroll(); avisarAlEntrar(); } // la app se quedó abierta de un día para otro
    else avisarFinPrueba();
  } });
  navigator.storage?.persist?.().catch(() => {}); // pide al móvil que no borre los datos si le falta espacio
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  S.enlace(); addEventListener('hashchange', S.enlace);
  quitarSplash();
  setTimeout(guardarAnimaciones, 4000); // cuando la app ya está abierta y quieta
}
// Pantalla de carga: el disco del logo gira un momento y se desvanece.
const inicioCarga = performance.now();
function quitarSplash() {
  const sp = $('#splash'); if (!sp) return;
  setTimeout(() => { sp.classList.add('fuera'); setTimeout(() => sp.remove(), 450); }, Math.max(0, 900 - (performance.now() - inicioCarga)));
}
arrancar().catch(quitarSplash);
