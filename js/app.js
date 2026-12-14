// RIRMix: esqueleto de la app (versión 0.1)
// El contenido (ejercicios, rutinas, textos) y las opciones están en la carpeta datos/.
// Este archivo solo sabe cómo mostrarlos.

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
// Si el ejercicio trae «animacion» en el catálogo, usa ese archivo. Si aún no existe, sale «Animación pendiente».
// Para pasar a un pack de pago basta con cambiar la carpeta y el formato en datos/config.json.
const FALTA = "this.replaceWith(Object.assign(document.createElement('span'),{className:'falta',textContent:'Animación pendiente'}))";
function anim(id, grande = false) {
  const op = config.animaciones || { carpeta: 'animaciones/', formato: 'svg' };
  const archivo = ejercicio(id)?.animacion || `${id}.${op.formato}`;
  const src = esc(/^https?:|\//.test(archivo) ? archivo : op.carpeta + archivo);
  const medio = /\.(mp4|webm)$/i.test(archivo)
    ? `<video src="${src}" autoplay loop muted playsinline preload="metadata" onerror="${FALTA}"></video>`
    : `<img src="${src}" alt="" loading="lazy" onerror="${FALTA}">`;
  return `<div class="anim${grande ? ' grande' : ''}">${medio}</div>`;
}

// ---------- Iconos de la barra ----------
const ICONOS = {
  casa: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  brujula: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  persona: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>',
};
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
  $('#pantalla').innerHTML = (entreno ? `<button class="banner-entreno" data-accion="continuar-entreno">
      <span class="punto"></span><span class="crece">Entreno en curso<br><b>${esc(entreno.nombre)}</b></span><span>Continuar ›</span></button>` : '')
    + (vistas[pestanaActual] || vistaInicio)();
}

// ---------- Capa a pantalla completa ----------
function abrirCapa(html) { const c = $('#capa'); c.innerHTML = `<div>${html}</div>`; c.hidden = false; c.scrollTop = 0; }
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
  const control = p.tipo === 'opciones'
    ? p.opciones.map((o) => `<button class="ancho" style="margin-bottom:8px;${respuestas[p.id] === o ? 'background:var(--coral)' : ''}" data-accion="bienvenida-opcion" data-valor="${esc(o)}">${esc(o)}</button>`).join('')
    : `<div class="fila"><input id="resp" type="number" inputmode="numeric" min="${p.min}" max="${p.max}" value="${esc(respuestas[p.id] ?? '')}"><span class="tenue">${esc(p.unidad || '')}</span></div>
       <button class="principal ancho" style="margin-top:14px" data-accion="bienvenida-numero">Siguiente</button>`;
  return `<p class="tenue">Pregunta ${pasoBienvenida} de ${preguntas.length}</p><h1>${esc(p.texto)}</h1>${control}
    <p id="error" class="tenue" style="color:var(--ambar)"></p>
    ${pasoBienvenida > 1 ? '<button class="mini" data-accion="bienvenida-atras">Atrás</button>' : ''}`;
}
function avanzarBienvenida() {
  pasoBienvenida++;
  if (pasoBienvenida > config.preguntasBienvenida.length) {
    estado.perfil = { ...respuestas, creado: hoy() };
    guardar(); cerrarCapa();
  } else abrirCapa(vistaBienvenida());
}

// ---------- Inicio ----------
function vistaInicio() {
  const ultimos = [...estado.historial].reverse().slice(0, 5);
  const ejerciciosHechos = [...new Set(estado.historial.flatMap((h) => h.ejercicios.map((e) => e.id)))];
  return `<h1>Hola 👋</h1>
    <div class="tarjeta"><h3>Tu plan: ${estado.pro ? 'Pro' : 'Gratis'}</h3>
      <p class="tenue">${estado.historial.length} entrenos registrados.</p>
      <div class="fila"><button class="principal crece" data-accion="ir" data-tab="guiada">Rutina guiada</button>
      <button class="crece" data-accion="ir" data-tab="libre">Rutina libre</button></div></div>
    <h2>Últimos entrenos</h2>
    ${ultimos.length ? ultimos.map((h) => `<div class="tarjeta"><h3>${esc(h.nombre)}</h3>
      <p class="tenue">${esc(h.fecha)} · ${h.ejercicios.length} ejercicios · ${h.ejercicios.reduce((n, e) => n + e.series.length, 0)} series</p></div>`).join('')
      : `<div class="vacio">${esc(textos.inicioSinEntrenos)}</div>`}
    ${ejerciciosHechos.length ? `<h2>Tu progresión</h2>${ejerciciosHechos.map((id) => {
      const e = ejercicio(id); return e ? `<div class="tarjeta fila" data-accion="progresion" data-id="${id}" style="cursor:pointer">${anim(id)}<div class="crece"><h3>${esc(e.nombre)}</h3><p class="tenue">Ver curva y calendario</p></div><span>›</span></div>` : '';
    }).join('')}` : ''}`;
}

// ---------- Rutina libre ----------
function vistaLibre() {
  const max = plan().rutinasLibresMax;
  return `<h1>Rutina libre</h1>
    <p class="tenue">Crea tus rutinas con todo el catálogo. ${max != null ? `Plan gratis: ${estado.rutinasLibres.length} de ${max}.` : ''}</p>
    ${estado.rutinasLibres.map((r) => `<div class="tarjeta"><div class="fila"><div class="crece"><h3>${esc(r.nombre)}</h3>
      <p class="tenue">${r.ejercicios.length} ejercicios</p></div>
      <button class="mini" data-accion="editar-libre" data-id="${r.id}">Editar</button>
      <button class="mini principal" data-accion="empezar-libre" data-id="${r.id}">Empezar</button></div></div>`).join('')}
    ${puedeCrearRutinaLibre()
      ? '<button class="principal ancho" data-accion="nueva-libre">＋ Nueva rutina</button>'
      : `<div class="tarjeta aviso"><h3>🔒 Has llegado a ${max} rutinas</h3><p class="tenue">${esc(textos.proDescripcion)}</p><button class="mini" data-accion="ir" data-tab="perfil">Ver Pro</button></div>`}`;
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
          <button data-accion="reemplazar" data-i="${i}">⇄ Reemplazar</button>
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

// Reordenar arrastrando el asa (≡), como una cola de reproducción.
function activarArrastre() {
  const lista = $('#lista-ejercicios');
  if (!lista) return;
  lista.querySelectorAll('[data-asa]').forEach((asa) => {
    asa.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      const desde = Number(asa.dataset.asa);
      const tarjeta = asa.closest('.tarjeta');
      tarjeta.classList.add('arrastrando');
      let hasta = desde;
      const mover = (m) => {
        const tarjetas = [...lista.querySelectorAll('.tarjeta[data-indice]')];
        hasta = tarjetas.findIndex((t) => m.clientY < t.getBoundingClientRect().bottom);
        if (hasta === -1) hasta = tarjetas.length - 1;
      };
      const soltar = () => {
        document.removeEventListener('pointermove', mover);
        document.removeEventListener('pointerup', soltar);
        const lista2 = rutinaEditando.ejercicios;
        const [x] = lista2.splice(desde, 1);
        lista2.splice(hasta, 0, x);
        guardar(); refrescarEditor();
      };
      document.addEventListener('pointermove', mover);
      document.addEventListener('pointerup', soltar);
    });
  });
}

// ---------- Catálogo (selector) ----------
let alElegir = null;
let filtro = { texto: '', musculo: '', material: '' };
let catalogoActual = null; // { titulo, ids, paso }
function abrirCatalogo(titulo, ids, callback, paso = null) {
  alElegir = callback;
  filtro = { texto: '', musculo: '', material: '' };
  catalogoActual = { titulo, ids, paso };
  abrirCapa(vistaCatalogo(titulo, ids));
}
// Ficha de un ejercicio: animación grande, músculos, cómo se hace y anatomía.
// Desde el catálogo lleva el botón «Elegir»; desde el entreno es solo para leer.
let volverDeFicha = null;
const musculos = (e) => `<span class="chip coral">${esc(e.principal)}</span>${(e.secundarios || []).map((s) => `<span class="chip linea">${esc(s)}</span>`).join('')}`;
function vistaFicha(id, soloVer = false) {
  const e = ejercicio(id);
  const paso = soloVer ? null : catalogoActual?.paso;
  const bloque = (titulo, texto) => (texto ? `<h3 class="titulo-bloque">${titulo}</h3><p>${esc(texto)}</p>` : '');
  return `${cabecera(e.nombre, 'volver-ficha', '‹')}
    ${anim(id, true)}
    <p class="tenue">${esc([e.material, e.tipo, e.nivel].filter(Boolean).join(' · '))}</p>
    ${musculos(e)}
    ${e.musculoPrincipal ? `<p class="tenue" style="margin-top:6px">Músculo principal: ${esc(e.musculoPrincipal)}</p>` : ''}
    ${paso ? `<div class="tarjeta" style="margin-top:12px"><h3>${esc(paso.enfoque)}</h3>
      ${paso.explicacion ? `<p class="tenue">${esc(paso.explicacion)}</p>` : ''}
      ${paso.porque ? `<p class="tenue"><b>${esc(textos.porqueTitulo)}:</b> ${esc(paso.porque)}</p>` : ''}</div>` : ''}
    <div class="tarjeta" style="margin-top:12px">
      ${bloque('Cómo se hace', e.comoSeHace)}${bloque('Qué trabaja', e.anatomia)}${bloque('Para qué', e.explicacion)}
    </div>
    ${soloVer ? '' : `<button class="principal ancho" data-accion="elegir" data-id="${id}">Elegir este ejercicio</button>`}`;
}
function abrirFicha(id, volver) { volverDeFicha = volver; abrirCapa(vistaFicha(id, !!volver)); }

// Búsqueda sin importar tildes ni mayúsculas («biceps» encuentra «Bíceps»).
const normal = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const tarjetaEjercicio = (e) => `<div class="tarjeta ejercicio" data-accion="ficha" data-id="${e.id}"><div class="fila">${anim(e.id)}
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

// ---------- Rutina guiada ----------
let generoGuiada = null;
let diasGuiada = 3;
function vistaGuiada() {
  const g = generoGuiada || (estado.perfil?.genero === 'Mujer' && config.rutinaGuiada.mostrarPestanaMujer ? 'mujer' : 'hombre');
  const seg = config.rutinaGuiada.mostrarPestanaMujer
    ? `<div class="segmentos"><button class="${g === 'hombre' ? 'activo' : ''}" data-accion="genero-guiada" data-g="hombre">Hombre</button>
       <button class="${g === 'mujer' ? 'activo' : ''}" data-accion="genero-guiada" data-g="mujer">Mujer</button></div>` : '';
  if (g === 'mujer') return `<h1>Rutina guiada</h1>${seg}<div class="vacio">🚧 ${esc(config.rutinaGuiada.textoMujer)}</div>`;
  const dias = config.rutinaGuiada.diasDisponibles.map((d) => `<button class="${d === diasGuiada ? 'activo' : ''} ${diaGuiadaPermitido(d) ? '' : 'candado'}" data-accion="dias-guiada" data-d="${d}">${diaGuiadaPermitido(d) ? '' : '🔒 '}${d} días</button>`).join('');
  const r = rutinas.guiadas.find((x) => x.genero === 'hombre' && x.dias === diasGuiada);
  let cuerpo;
  if (!diaGuiadaPermitido(diasGuiada)) {
    cuerpo = `<div class="tarjeta aviso"><h3>🔒 Solo en Pro</h3><p class="tenue">${esc(textos.proDescripcion)}</p><button class="mini" data-accion="ir" data-tab="perfil">Ver Pro</button></div>`;
  } else if (!r || !r.sesiones.length) {
    cuerpo = '<div class="vacio">Esta rutina está pendiente de escribir.</div>';
  } else {
    cuerpo = `<p class="tenue">${esc(r.descripcion)}</p>` + r.sesiones.map((s) => `<div class="tarjeta"><div class="fila"><div class="crece"><h3>${esc(s.nombre)}</h3>
      <p class="tenue">${s.pasos.length ? s.pasos.map((p) => esc(p.enfoque)).join(' · ') : 'Pendiente de escribir'}</p></div>
      ${s.pasos.length ? `<button class="mini principal" data-accion="empezar-guiada" data-r="${r.id}" data-s="${s.id}">Empezar</button>` : ''}</div></div>`).join('');
  }
  return `<h1>Rutina guiada</h1>${seg}<div class="segmentos">${dias}</div>${cuerpo}`;
}

// ---------- Entreno ----------
function ultimaSerie(id) {
  for (let i = estado.historial.length - 1; i >= 0; i--) {
    const e = estado.historial[i].ejercicios.find((x) => x.id === id);
    if (e && e.series.length) return e.series[e.series.length - 1];
  }
  return null;
}
function nuevoEjercicioEntreno(id, extra = {}) {
  const prev = ultimaSerie(id);
  const n = extra.series || 3;
  return { ...extra, id, series: Array.from({ length: n }, () => ({ peso: prev?.peso ?? '', reps: prev?.reps ?? '', rir: '', hecha: false })) };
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
function abrirEntreno() { abrirCapa(vistaEntreno()); pintarDescanso(); }
function vistaEntreno() {
  return `${cabecera(entreno.nombre, 'minimizar-entreno', '⌄')}
    <p class="tenue guardado">✓ Se guarda solo. Puedes cerrar la app y seguir luego.</p>
    ${entreno.ejercicios.map((e, i) => {
      const ej = ejercicio(e.id);
      return `<div class="tarjeta">
        ${e.enfoque ? `<span class="chip coral">${esc(e.enfoque)}</span>` : ''}
        <div class="fila" style="margin-top:6px">${anim(e.id)}<div class="crece"><h3>${esc(ej?.nombre || e.id)}</h3>
          <p class="tenue">${e.repeticiones ? `${esc(e.repeticiones)} reps · RIR ${esc(e.rir)}` : esc(ej?.principal || '')}</p></div></div>
        ${e.explicacion ? `<p style="margin-top:8px">${esc(e.explicacion)}</p>` : ''}
        ${e.porque ? `<p class="tenue"><b>${esc(textos.porqueTitulo)}:</b> ${esc(e.porque)}</p>` : ''}
        ${e.opciones && e.opciones.length > 1 ? `<button class="mini" data-accion="cambiar-guiado" data-i="${i}">⇄ Cambiar ejercicio</button>` : ''}
        <button class="mini" data-accion="info-ej" data-id="${e.id}">ℹ️ Cómo se hace</button>
        <button class="mini" data-accion="progresion" data-id="${e.id}">📈 Progresión</button>
        <p class="tenue" style="margin:8px 0 0">${esc(textos.rirPregunta)}</p>
        <table class="series"><tr><th>Serie</th><th>Kg</th><th>Reps</th><th>RIR</th><th></th></tr>
        ${e.series.map((s, j) => `<tr class="${s.hecha ? 'hecha' : ''}"><td>${j + 1}</td>
          <td><input inputmode="decimal" data-campo="peso" data-i="${i}" data-j="${j}" value="${esc(s.peso)}"></td>
          <td><input inputmode="numeric" data-campo="reps" data-i="${i}" data-j="${j}" value="${esc(s.reps)}"></td>
          <td><input inputmode="numeric" data-campo="rir" data-i="${i}" data-j="${j}" value="${esc(s.rir)}" placeholder="${e.rir != null && e.rir !== '' ? esc(e.rir) : ''}" aria-label="RIR"></td>
          <td><button class="check" data-accion="serie-hecha" data-i="${i}" data-j="${j}" aria-label="Serie hecha">✓</button></td></tr>`).join('')}
        </table>
        ${avisoSubirPeso(e)}
        <button class="mini" style="margin-top:6px" data-accion="anadir-serie" data-i="${i}">＋ Serie</button>
      </div>`;
    }).join('')}
    <button class="principal ancho" data-accion="terminar-entreno">Terminar entreno</button>
    <button class="ancho peligro" style="margin-top:10px" data-accion="descartar-entreno">Descartar entreno</button>
    <div id="zona-descanso"></div><div style="height:80px"></div>`;
}
function pintarDescanso() {
  const zona = $('#zona-descanso');
  const resto = Math.max(0, Math.round((temporizador.fin - Date.now()) / 1000));
  if (!temporizador.fin || resto <= 0) {
    if (temporizador.fin && navigator.vibrate) navigator.vibrate([200, 100, 200]);
    if (temporizador.fin) { temporizador.fin = 0; guardarEntreno(); }
    if (zona) zona.innerHTML = '';
    clearInterval(temporizador.id); return;
  }
  if (!zona) return;
  const mm = String(Math.floor(resto / 60)).padStart(1, '0');
  const ss = String(resto % 60).padStart(2, '0');
  zona.innerHTML = `<div class="descanso">Descanso<span class="tiempo">${mm}:${ss}</span>
    <button class="mini" data-accion="descanso-mas">+15 s</button><button class="mini" data-accion="descanso-fin">Saltar</button></div>`;
}
function iniciarDescanso(seg = config.descansoPorDefectoSegundos) {
  clearInterval(temporizador.id);
  temporizador.fin = Date.now() + seg * 1000;
  pintarDescanso();
  temporizador.id = setInterval(pintarDescanso, 1000);
  guardarEntreno();
}
function refrescarEntreno() { guardarEntreno(); const y = $('#capa').scrollTop; abrirCapa(vistaEntreno()); $('#capa').scrollTop = y; pintarDescanso(); }

// ---------- Progresión ----------
function vistaProgresion(id) {
  const ej = ejercicio(id);
  const limite = plan().diasProgresion;
  const desde = limite ? new Date(Date.now() - limite * 864e5).toISOString().slice(0, 10) : '0000';
  // Mejor serie de cada día (más peso; a igual peso, más repeticiones). Se guarda todo, se muestra según el plan.
  const porDia = {};
  for (const h of estado.historial) {
    const e = h.ejercicios.find((x) => x.id === id);
    if (!e) continue;
    for (const s of e.series) {
      const p = Number(s.peso) || 0, r = Number(s.reps) || 0;
      const m = porDia[h.fecha];
      if (!m || p > m.peso || (p === m.peso && r > m.reps)) porDia[h.fecha] = { peso: p, reps: r };
    }
  }
  const todos = Object.keys(porDia).sort();
  const dias = todos.filter((d) => d >= desde);
  const ocultos = todos.length - dias.length;
  let grafica = '<div class="vacio">Aún no hay series de este ejercicio.</div>';
  if (dias.length) {
    const W = 340, H = 170, pad = 24;
    const max = Math.max(...dias.map((d) => porDia[d].peso), 1);
    const x = (i) => (dias.length === 1 ? W / 2 : pad + (i * (W - 2 * pad)) / (dias.length - 1));
    const y = (v) => H - pad - (v / max) * (H - 2 * pad);
    const linea = dias.map((d, i) => `${x(i)},${y(porDia[d].peso)}`).join(' ');
    grafica = `<svg class="montana" viewBox="0 0 ${W} ${H}">
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D62828" stop-opacity=".8"/><stop offset="1" stop-color="#D62828" stop-opacity=".05"/></linearGradient></defs>
      <polygon points="${x(0)},${H - pad} ${linea} ${x(dias.length - 1)},${H - pad}" fill="url(#g)"/>
      <polyline points="${linea}" fill="none" stroke="#D62828" stroke-width="2.5"/>
      ${dias.map((d, i) => `<circle cx="${x(i)}" cy="${y(porDia[d].peso)}" r="3.5" fill="#F1EFE8"/>`).join('')}
      <text x="${pad}" y="14" fill="#B4B2A9" font-size="11">${max} kg</text></svg>`;
  }
  // Calendario del mes actual
  const ahora = new Date();
  const primero = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
  const huecos = (primero.getDay() + 6) % 7;
  const diasMes = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 0).getDate();
  const mes = primero.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  const celdas = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => `<div class="cab">${d}</div>`).join('')
    + '<div class="cab"></div>'.repeat(huecos)
    + Array.from({ length: diasMes }, (_, i) => {
      const f = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
      return `<div class="${porDia[f] ? 'entreno' : ''}">${i + 1}</div>`;
    }).join('');
  return `${cabecera(ej?.nombre || id, 'cerrar-progresion')}
    ${anim(id, true)}
    <div class="tarjeta"><h3>Mejor serie de cada día</h3>${grafica}
      ${ocultos ? `<p class="tenue">🔒 Tienes ${ocultos} días más antiguos guardados. Con Pro ves todo el historial.</p>` : ''}
      ${limite ? `<p class="tenue">Mostrando los últimos ${limite} días.</p>` : ''}</div>
    <div class="tarjeta"><h3 class="capitalizar">${esc(mes)}</h3><div class="calendario">${celdas}</div></div>`;
}
let capaAntesDeProgresion = null;

// ---------- Perfil ----------
function vistaPerfil() {
  const p = estado.perfil || {};
  return `<h1>Perfil</h1>
    <div class="tarjeta">${config.preguntasBienvenida.map((q) => `<div class="fila" style="justify-content:space-between"><span class="tenue">${esc(q.texto)}</span><span>${esc(p[q.id] ?? '—')} ${q.unidad && p[q.id] ? esc(q.unidad) : ''}</span></div>`).join('')}
      <button class="mini" style="margin-top:10px" data-accion="rehacer-bienvenida">Cambiar mis datos</button></div>
    <h2>Planes</h2>
    <div class="tarjeta"><table class="series">
      <tr><th></th><th>Gratis</th><th>Pro</th></tr>
      <tr><td>Rutinas libres</td><td>${config.planes.gratis.rutinasLibresMax}</td><td>Ilimitadas</td></tr>
      <tr><td>Rutinas guiadas</td><td>${config.planes.gratis.diasGuiadaPermitidos.join(', ')} días</td><td>${config.planes.pro.diasGuiadaPermitidos.join(', ')} días</td></tr>
      <tr><td>Progresión</td><td>${config.planes.gratis.diasProgresion} días</td><td>Todo</td></tr></table>
      <p style="margin-top:10px">Tu plan: <b>${estado.pro ? 'Pro ✨' : 'Gratis'}</b></p>
      ${estado.pro ? '<button class="mini" data-accion="quitar-pro">Volver a Gratis</button>'
        : `<p class="tenue">El pago se conectará más adelante.</p>
           <div class="fila"><input id="codigo-pro" placeholder="Código de amigo"><button class="mini principal" data-accion="canjear">Canjear</button></div>
           <p id="msg-codigo" class="tenue"></p>`}</div>
    <h2>Pruebas</h2>
    <div class="tarjeta interruptor"><span>Desactivar límites del plan gratis</span>
      <input type="checkbox" id="sin-limites" ${estado.sinLimites ? 'checked' : ''}></div>
    <p class="tenue aviso">${esc(textos.avisoDatosLocales)}</p>
    <button class="ancho" style="margin-top:16px;color:var(--ambar);background:transparent" data-accion="borrar-todo">Borrar todos mis datos</button>
    <p class="tenue" style="text-align:center">RIRMix ${esc(config.version)}</p>`;
}

// ---------- Acciones (un solo escuchador para toda la app) ----------
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-accion]');
  if (!b) return;
  const d = b.dataset;
  const acciones = {
    ir: () => { pestanaActual = d.tab; pintar(); },
    cerrar: cerrarCapa,

    'bienvenida-siguiente': avanzarBienvenida,
    'bienvenida-atras': () => { pasoBienvenida--; abrirCapa(vistaBienvenida()); },
    'bienvenida-opcion': () => { respuestas[config.preguntasBienvenida[pasoBienvenida - 1].id] = d.valor; avanzarBienvenida(); },
    'bienvenida-numero': () => {
      const p = config.preguntasBienvenida[pasoBienvenida - 1];
      const v = Number($('#resp').value);
      if (!v || v < p.min || v > p.max) { $('#error').textContent = `Escribe un número entre ${p.min} y ${p.max}.`; return; }
      respuestas[p.id] = v; avanzarBienvenida();
    },
    'rehacer-bienvenida': () => { pasoBienvenida = 1; respuestas = { ...(estado.perfil || {}) }; abrirCapa(vistaBienvenida()); },

    'nueva-libre': () => {
      if (!puedeCrearRutinaLibre()) return;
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
    ficha: () => { volverDeFicha = null; catalogoActual.scroll = $('#capa').scrollTop; abrirCapa(vistaFicha(d.id)); },
    'info-ej': () => abrirFicha(d.id, refrescarEntreno),
    'volver-ficha': () => {
      if (volverDeFicha) { const v = volverDeFicha; volverDeFicha = null; v(); return; }
      abrirCapa(vistaCatalogo(catalogoActual.titulo, catalogoActual.ids)); $('#capa').scrollTop = catalogoActual.scroll || 0;
    },
    'volver-catalogo': () => { alElegir = null; catalogoActual = null; volverDelCatalogo ? volverDelCatalogo() : cerrarCapa(); },

    'genero-guiada': () => { generoGuiada = d.g; pintar(); },
    'dias-guiada': () => { diasGuiada = Number(d.d); pintar(); },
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
      if (s.hecha) iniciarDescanso();
      refrescarEntreno();
    },
    'anadir-serie': () => {
      const e = entreno.ejercicios[Number(d.i)];
      const ult = e.series[e.series.length - 1] || {};
      e.series.push({ peso: ult.peso ?? '', reps: ult.reps ?? '', rir: '', hecha: false }); refrescarEntreno();
    },
    'descanso-mas': () => { temporizador.fin += 15000; guardarEntreno(); pintarDescanso(); },
    'descanso-fin': () => { temporizador.fin = Date.now(); pintarDescanso(); },
    'minimizar-entreno': () => { guardarEntreno(); cerrarCapa(); },
    'continuar-entreno': abrirEntreno,
    'descartar-entreno': () => { if (confirm('¿Descartar este entreno? Se perderán las series de hoy.')) { acabarEntreno(); cerrarCapa(); } },
    'terminar-entreno': () => {
      const ejercicios = entreno.ejercicios
        .map((e) => ({ id: e.id, series: e.series.filter((s) => s.hecha).map(({ peso, reps, rir }) => ({ peso: num(peso), reps: num(reps), rir: rir === '' ? null : num(rir) })) }))
        .filter((e) => e.series.length);
      if (!ejercicios.length) { alert('Marca al menos una serie como hecha (✓).'); return; }
      estado.historial.push({ fecha: hoy(), nombre: entreno.nombre, duracionMin: Math.round((Date.now() - entreno.inicio) / 60000), ejercicios });
      guardar(); acabarEntreno(); pestanaActual = 'inicio'; cerrarCapa();
    },

    progresion: () => {
      capaAntesDeProgresion = entreno && !$('#capa').hidden ? refrescarEntreno : null;
      abrirCapa(vistaProgresion(d.id));
    },
    'cerrar-progresion': () => { capaAntesDeProgresion ? capaAntesDeProgresion() : cerrarCapa(); },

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
  if (t.dataset.campo && entreno) {
    entreno.ejercicios[Number(t.dataset.i)].series[Number(t.dataset.j)][t.dataset.campo] = t.value;
    guardarEntreno();
  } else if (t.id === 'buscar' || t.id === 'f-musculo' || t.id === 'f-material') {
    filtro = { texto: $('#buscar').value, musculo: $('#f-musculo').value, material: $('#f-material').value };
    const titulo = $('#capa h1').textContent;
    const pos = t.selectionStart;
    abrirCapa(vistaCatalogo(titulo, null));
    if (t.id === 'buscar') { const b = $('#buscar'); b.focus(); b.setSelectionRange(pos, pos); }
  }
});
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'sin-limites') { estado.sinLimites = ev.target.checked; guardar(); }
});

// ---------- Arranque ----------
async function arrancar() {
  const leer = (f) => fetch(`datos/${f}.json`).then((r) => r.json());
  [config, catalogo, rutinas, textos] = await Promise.all(['config', 'catalogo', 'rutinas', 'textos'].map(leer));
  cargarEstado();
  const habiaEntreno = recuperarEntreno();
  pintar();
  if (!estado.perfil) { pasoBienvenida = 0; respuestas = {}; abrirCapa(vistaBienvenida()); }
  else if (habiaEntreno) abrirEntreno(); // vuelves justo donde lo dejaste
  // Por si el móvil cierra la app en segundo plano sin avisar.
  addEventListener('pagehide', guardarEntreno);
  document.addEventListener('visibilitychange', () => { if (document.hidden) guardarEntreno(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
arrancar();
