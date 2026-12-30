// Amigos: la gente a la que sigues, sus entrenos publicados, comparar, clasificación, retos, perfiles y privacidad.
// No sabe de dónde salen los datos: se los pide a una «fuente», que es el servidor (funciones am_…) o el ejemplo con
// gente inventada (social-ejemplo.js). Sin ninguna de las dos, la pantalla lo dice y no enseña a nadie.
import { svgQR } from './qr.js';
import { fuerzaReal } from './analisis.js';
import { preguntar } from './dialogo.js';

const DIA = 864e5;
const s1 = (d) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = Object.fromEntries(Object.entries({
  casa: '<path d="M3 11 12 3.5 21 11"/><path d="M5.5 9.5V20.5H18.5V9.5"/>', gente: '<circle cx="8.5" cy="8" r="3.6"/><path d="M2 20.5V18.5A4.2 4.2 0 0 1 6.2 14.3H10.8A4.2 4.2 0 0 1 15 18.5V20.5"/><path d="M15.2 4.8A3.6 3.6 0 0 1 15.2 11.2M17.6 14.5A4.2 4.2 0 0 1 22 18.7V20.5"/>',
  lupa: '<circle cx="10.5" cy="10.5" r="6.8"/><path d="M15.8 15.8 21.5 21.5"/>', campana: '<path d="M5 17V11A7 7 0 0 1 19 11V17L21 19.5H3Z"/><path d="M9.5 22.5H14.5"/>', com: '<path d="M3 4.5H21V17H11L6 21.5V17H3Z"/>',
  copiar: '<path d="M8.5 8.5V3.5H20.5V15.5H15.5"/><path d="M3.5 8.5H15.5V20.5H3.5Z"/>', ojo: '<path d="M1.5 12C4 7 8 4.8 12 4.8S20 7 22.5 12C20 17 16 19.2 12 19.2S4 17 1.5 12Z"/><circle cx="12" cy="12" r="3.2"/>',
  cand: '<path d="M4.5 10.5H19.5V21H4.5Z"/><path d="M8 10.5V7A4 4 0 0 1 16 7V10.5"/>', medalla: '<path d="M7 2.5 10 9M17 2.5 14 9"/><circle cx="12" cy="15" r="6.3"/><path d="M12 12.3V17.6M10.4 13.4 12 12.3"/>',
  qr: '<path d="M3.5 3.5H10V10H3.5ZM14 3.5H20.5V10H14ZM3.5 14H10V20.5H3.5ZM14 14H17V17H14ZM18.5 18.5H20.5V20.5H18.5Z"/>', enlace: '<path d="M10 14 14 10M8.5 11 5.5 14A3.5 3.5 0 0 0 10.4 18.9L13 16M15.5 13 18.6 10A3.5 3.5 0 0 0 13.6 5L11 7.6"/>',
  check: '<path d="M4 12.5 9.5 18 20 6.5"/>',
}).map(([k, d]) => [k, s1(d)]));
const PODIO = '<svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true"><rect x="0" y="12" width="9" height="18" rx="2" fill="#7A2B2B"/><rect x="12" y="2" width="9" height="28" rx="2" fill="#D62828"/><rect x="24" y="18" width="9" height="12" rx="2" fill="#4A4A47"/></svg>';
const RETO = '<svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true"><rect y="13.5" width="34" height="3" fill="#5A5A57"/><rect x="4" y="7" width="6" height="16" rx="2" fill="#8F1D1D"/><rect x="11.5" y="2" width="6" height="26" rx="2" fill="#D62828"/><rect x="19.5" y="2.5" width="5" height="25" rx="2" fill="none" stroke="#8D8B84" stroke-dasharray="3 2"/><rect x="27" y="7.5" width="5" height="15" rx="2" fill="none" stroke="#8D8B84" stroke-dasharray="3 2"/></svg>';
const DOS = '<svg width="30" height="30" aria-hidden="true"><rect x="4" y="8" width="9" height="22" rx="2" fill="#fff"/><rect x="17" y="16" width="9" height="14" rx="2" fill="#fff" opacity=".6"/></svg>';
const FONDOS = ['#7A2B2B', '#4A4A47', '#5F5C52', '#8F1D1D', '#3A3A38', '#6A4A3A'], LINEAS = ['#F1EFE8', '#8D8B84', '#C98B5A', '#7FA3B8', '#B78BB0'];
const ERRORES = { sin_conexion: 'Sin conexión. Prueba otra vez en un momento.', no_existe: 'Ya no está disponible.', demasiado_hoy: 'Has hecho esto muchas veces hoy. Prueba mañana.', perfil_privado: 'Su perfil es privado.',
  falta_usuario: 'Primero ponte un nombre de usuario en Editar perfil.', ya_hay_reto: 'Ya tienes un reto en marcha.', nadie_mutuo: 'Solo puedes retar a gente que también te sigue.', sin_sesion: 'Tienes que volver a entrar en tu cuenta.', amigos_apagado: 'Amigos está apagado.' };
const AJUSTES = { publica: false, ver_musculos: true, ver_mejores: true, ver_rir: false, ver_semana: true, comparar: true, clasificacion: false, av_discos: true, av_comentarios: true, av_seguidores: true, av_retos: true };
const PERIODOS = [[30, '30 días'], [90, '3 meses'], [180, '6 meses'], [365, '1 año']];

export function crearSocial(x) {
  const { esc, num, plural } = x, $ = (q) => document.querySelector(q);
  let zona = 'inicio', ejemplo = null, servidor = null; // zona: pestaña de arriba en Inicio
  let casa = null, pila = [], pub = null, prefEjemplo = {}; // casa: datos de la pantalla Amigos. pila: pantallas abiertas encima. pub: lo elegido al terminar un entreno
  const social = () => (x.estado.social ||= {});
  const pref = () => (ejemplo ? prefEjemplo : social()); // lo elegido en Comparar; en el ejemplo no se guarda
  const fuente = () => ejemplo || servidor;
  const pedir = (n, d) => { const f = fuente(); return f ? f(n, d) : Promise.reject(Object.assign(new Error(), { codigo: 'amigos_apagado' })); };
  const fallo = (e) => x.destello(ERRORES[e?.codigo] || 'No ha salido bien. Prueba otra vez.');
  const activo = () => !!(fuente() && casa?.cuenta);
  const misAjustes = () => casa?.cuenta || { ...AJUSTES, ...social().ajustes };

  // ---------- Piezas ----------
  const cuando = (t) => {
    const d = new Date(t), n = x.diasEntre(x.iso(d), x.hoy()), h = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    return n <= 0 ? `hoy, ${h}` : n === 1 ? `ayer, ${h}` : n < 7 ? `${d.toLocaleDateString('es-ES', { weekday: 'long' })}, ${h}` : x.fechaCorta(x.iso(d));
  };
  const soyYo = (p) => p.id === casa?.cuenta?.id;
  // Foto o iniciales. El anillo tiene tantos tramos como días se ha propuesto a la semana; en rojo, los hechos.
  const avatar = (p, lado = 40, h = null, m = 0) => {
    const c = lado / 2, r = c - 2, L = 2 * Math.PI * r, d = m ? lado - 12 : lado, foto = (p.yo || soyYo(p)) && x.estado.perfil?.foto;
    const ini = (p.nombre || p.usuario).trim().split(/\s+/).slice(0, 2).map((t) => [...t][0]).join('').toUpperCase(), n = [...p.usuario].reduce((a, t) => a + t.charCodeAt(0), 0) % FONDOS.length;
    const anillo = m ? `<svg class="r" viewBox="0 0 ${lado} ${lado}">${Array.from({ length: m }, (_, i) => `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${i < h ? '#D62828' : '#3A3A38'}" stroke-width="4" stroke-dasharray="${(L / m - 5).toFixed(1)} ${L.toFixed(1)}" transform="rotate(${(-90 + (360 / m) * i + 4).toFixed(1)} ${c} ${c})"/>`).join('')}</svg>` : '';
    return `<span class="av" aria-hidden="true" style="width:${lado}px;height:${lado}px">${anillo}${foto ? `<img src="${foto}" alt="" style="width:${d}px;height:${d}px">` : `<span class="av" style="width:${d}px;height:${d}px;background:${p.yo || soyYo(p) ? '#D62828' : FONDOS[n]};font-size:${Math.round(d * .34)}px">${esc(ini)}</span>`}</span>`;
  };
  const discos = (n, mio) => { const v = Math.min(n, 8), H = [24, 24, 20, 20, 16, 16, 12, 12]; return `<svg width="94" height="28" viewBox="0 0 94 28" aria-hidden="true"><rect y="12.5" width="94" height="3" fill="#5A5A57"/><rect y="8" width="4" height="12" rx="1" fill="#8D8B84"/>${H.slice(0, v).map((h, i) => `<rect x="${10 + i * 10}" y="${14 - h / 2}" width="7.5" height="${h}" rx="2" fill="${mio && i === v - 1 ? '#F1EFE8' : i % 2 ? '#A32827' : '#D62828'}"/>`).join('')}</svg>`; };
  const nombreEj = (e) => e.nombre || x.ejercicio(e.id)?.nombre || 'Ejercicio propio';
  const local = (s) => ({ peso: s.peso, reps: s.reps ?? s.seg, rir: s.rir ?? null });
  const deApp = (id) => !String(id).startsWith('mio-') && x.ejercicio(id);
  const serie = (id, s) => { const l = local(s), t = s.peso == null ? `${l.reps} ${x.modoReg(id) === 'tiempo' ? 's' : 'reps'}` : x.serieTxt(id, l); return `${t}${l.rir == null ? '' : `<em>R${String(l.rir).replace('.', ',')}</em>`}`; };
  const mejor = (e) => [...e.series].sort((a, b) => fuerzaReal(local(b)) - fuerzaReal(local(a)) || (b.reps ?? b.seg) - (a.reps ?? a.seg))[0];
  const cuerpo = (ids) => x.svgCuerpo(x.zonasRutina(ids.filter(deApp).map((id) => x.ejercicio(id))));
  const quien = (p) => `data-accion="am-perfil" data-q="${esc(p.usuario)}"`;
  const persona = (p, extra, boton = '') => `<div class="fx lin"><button class="am-quien" ${quien(p)}>${avatar(p, 46)}<span class="g1"><b>${esc(p.usuario)}</b><small>${esc([p.nombre, extra].filter(Boolean).join(' · '))}</small></span></button>${boton}</div>`;
  const botonSeguir = (p) => (p.relacion === 'yo' ? '' : `<button class="mini${p.relacion === 'ninguna' && p.publica ? ' principal' : p.relacion === 'ninguna' ? ' am-borde' : ''}" data-accion="am-seguir" data-id="${esc(p.id)}" data-r="${p.relacion}">${{ ninguna: p.publica ? 'Seguir' : 'Solicitar', solicitado: 'Solicitado', siguiendo: 'Siguiendo' }[p.relacion]}</button>`);
  const inter = (k, t, s, on, accion = 'am-ajuste') => `<div class="fx lin"><span class="g1" id="am-t-${k}"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span><button class="sw${on ? ' on' : ''}" role="switch" aria-checked="${!!on}" aria-labelledby="am-t-${k}" data-accion="${accion}" data-k="${k}"></button></div>`;
  const fila = (t, s, attr, v = '', cls = '') => `<button class="fx lin am-fila ${cls}" ${attr}><span class="g1"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span><span class="tenue">${v} ›</span></button>`;
  const destacado = (p) => {
    const d = p.destacado; if (!d) return '';
    const n = esc(nombreEj(p.contenido.ejercicios.find((e) => e.id === d.ejercicio) || { id: d.ejercicio }));
    return d.tipo === 'record' ? `<div class="dest oro">${I.medalla}<span><b>Nuevo récord</b><br>${n}${d.marca ? `: ${esc(d.marca)}` : ''}</span></div>`
      : `<div class="dest"><span><b>Mismo peso, menos esfuerzo.</b> ${n} ${x.kg(num(d.peso))} × ${num(d.reps)}: antes R${num(d.antes)}, hoy R${num(d.ahora)}.</span></div>`;
  };
  const resumen = (c) => [c.duracion_seg ? x.duracion(c.duracion_seg) : '', c.ejercicios.some((e) => e.series.some((s) => s.rir != null)) ? plural(c.ejercicios.reduce((n, e) => n + e.series.filter((s) => s.rir != null && s.rir <= 3).length, 0), 'serie efectiva', 'series efectivas') : plural(c.ejercicios.length, 'ejercicio', 'ejercicios')].filter(Boolean).join(' · ');
  const haceDe = (t) => { const f = x.iso(new Date(t)), n = x.diasEntre(f, x.hoy()); return n <= 0 ? 'Hoy' : n === 1 ? 'Ayer' : n < 7 ? `Hace ${n} días` : x.fechaCorta(f); };
  const cabPost = (p) => `<div class="fx am-cab"><button class="am-quien" ${quien(p.autor)}>${avatar(p.autor)}<span class="g1"><b>${esc(p.autor.usuario)}</b><small>${haceDe(p.cuando)}</small></span></button><button class="icono-btn" data-accion="am-menu-pub" data-id="${esc(p.id)}" aria-label="Opciones">⋮</button></div>`;
  const pies = (p) => `<div class="accn"><button class="am-disco${p.mio ? ' puesto' : ''}" data-accion="am-disco" data-id="${esc(p.id)}" data-mio="${p.mio ? 1 : ''}" ${soyYo(p.autor) ? 'disabled' : ''} aria-label="${soyYo(p.autor) ? plural(p.discos, 'disco', 'discos') : p.mio ? 'Quitar tu disco' : 'Poner tu disco'}">${discos(p.discos, p.mio)}<b>${p.discos}</b>${soyYo(p.autor) ? '' : `<span>${p.mio ? 'Tu disco está puesto' : '＋ Pon tu disco'}</span>`}</button></div>`;
  // Animación de un ejercicio publicado. Los que alguien ha creado para sí solo se pueden enseñar a quien los creó.
  const conAnim = (p, id) => deApp(id) || (soyYo(p.autor) && x.ejercicio(id));
  const valor = (id, s) => (s?.peso > 0 && x.modoReg(id) === 'peso' ? x.unoRM(num(s.peso), num(s.reps), s.rir) : 0);
  const sinRIR = (id, s) => (s ? serie(id, { ...s, rir: null }) : '');
  const volumen = (c) => c.ejercicios.reduce((n, e) => n + (x.modoReg(e.id) === 'peso' ? e.series.reduce((m, s) => m + num(s.peso) * num(s.reps), 0) : 0), 0);
  const cifrasPost = (p) => { const c = p.contenido, v = volumen(c), r = c.records ?? (p.destacado?.tipo === 'record' ? 1 : 0);
    return x.K.cifras([c.duracion_seg ? ['Tiempo', x.duracion(c.duracion_seg)] : null, v > 0 ? ['Volumen', `${x.miles(v)} kg`] : ['Series', c.ejercicios.reduce((n, e) => n + e.series.length, 0)], ['Récords', r, r > 0]]); };
  // Sin foto, la portada es la mejor serie: la del récord o, si no hay, la más fuerte del entreno.
  function portadaPost(p) {
    const foto = x.K.medio(p.medio); if (foto) return `<div class="ent-foto">${foto}</div>`;
    const l = p.contenido.ejercicios.filter((e) => e.series.length && conAnim(p, e.id)), record = p.destacado?.tipo === 'record' && l.find((e) => e.id === p.destacado.ejercicio);
    const e = record || l.reduce((m, y) => (!m || valor(y.id, mejor(y)) > valor(m.id, mejor(m)) ? y : m), null); if (!e) return '';
    return `<div class="ent-portada">${x.K.escena(e.id)}<div class="ent-marca"><span>Mejor serie</span><b>${sinRIR(e.id, mejor(e))}</b><small>${esc(nombreEj(e))}</small></div></div>`;
  }
  const publicacion = (p) => {
    const c = p.contenido, e = c.ejercicios[0], id = esc(p.id), mio = soyYo(p.autor);
    return `<article class="ent post" id="p-${id}">${cabPost(p)}
      <div class="post-toca" data-accion="am-entreno" data-id="${id}" role="button">${portadaPost(p)}
        <div class="ent-in"><h3>${esc(c.nombre)}</h3>${p.texto ? `<p class="am-texto">${esc(p.texto)}</p>` : ''}${cifrasPost(p)}
          ${e ? `<div class="ent-ejs">${x.K.filaEj(conAnim(p, e.id) ? x.K.quieta(x.anim(e.id, false, false)) : '', nombreEj(e), e.series.length, sinRIR(e.id, mejor(e)))}${x.K.verMas(c.ejercicios.length - 1)}</div>` : ''}</div></div>
      <div class="ent-pie">${mio ? '' : `<button class="ent-disco${p.mio ? ' puesto' : ''}" data-accion="am-disco" data-id="${id}" data-mio="${p.mio ? 1 : ''}" aria-label="${p.mio ? 'Quitar tu disco' : 'Poner tu disco'}">${p.mio ? '✓ Tu disco' : '＋ Pon tu disco'}</button>`}<button class="ent-com" data-accion="am-entreno" data-id="${id}" data-com="1">${plural(p.discos, 'disco', 'discos')}${p.comentarios ? ` · ${plural(p.comentarios, 'comentario', 'comentarios')}` : ''}</button></div></article>`;
  };
  const cargando = '<div class="am-carga" role="status">Cargando…</div>';
  const avisoEjemplo = () => (ejemplo ? '<div class="am-ejemplo"><span class="g1"><b>Ejemplo con gente inventada.</b> No se guarda nada.</span><button class="mini" data-accion="am-salir-ejemplo">Salir</button></div>' : '');

  // ---------- Pantalla Amigos (dentro de Inicio) ----------
  const selector = () => `<div class="sel" role="tablist"><span class="bar"></span><span class="mitad${zona === 'amigos' ? ' der' : ''}"></span>
    ${[['inicio', 'casa', 'Inicio'], ['amigos', 'gente', 'Amigos']].map(([z, i, t]) => `<button role="tab" aria-selected="${zona === z}" class="${zona === z ? 'on' : ''}" data-accion="am-zona" data-z="${z}">${I[i]}${t}${z === 'amigos' && (casa?.nuevos || casa?.cuenta?.avisos) ? '<span class="punto" aria-label="Hay novedades"></span>' : ''}</button>`).join('')}</div>`;
  const barraVacia = '<svg class="am-barra" viewBox="0 0 358 132" aria-hidden="true"><rect y="62" width="358" height="8" fill="#5A5A57"/>' + [0, 1, 2].map((i) => [96 - i * 22, 244 + i * 22].map((a) => `<rect x="${a}" y="${66 - [60, 48, 34][i]}" width="17" height="${[120, 96, 68][i]}" rx="3" ${i ? 'fill="none" stroke="#6A6A66" stroke-width="1.5" stroke-dasharray="4 3"' : 'fill="#D62828"'}/>`).join('')).join('') + '</svg>';
  const listaPortada = (l) => l.map(([i, a, b, attr]) => `<button class="fx lin am-fila" ${attr}>${I[i]}<span class="g1"><b>${a}</b><small>${b}</small></span><span class="tenue">›</span></button>`).join('');
  function portada() {
    const lista = !fuente();
    return `<div class="am">${barraVacia}<h1 class="am-grande">La barra pesa menos entre varios</h1>
      <p class="tenue">Sigue a la gente con la que entrenas. Verás lo que ellos decidan publicar, y tú eliges qué publicas.</p>
      ${lista ? `<p class="am-nota"><b>Aún no se puede seguir a nadie.</b> Faltan las cuentas de RIRMix, que se encenderán en una próxima versión. Mientras, puedes ver cómo será y dejar lista tu privacidad.</p>
        <button class="principal ancho" data-accion="am-ver-ejemplo">Ver un ejemplo</button>` : `<button class="principal ancho" data-accion="am-encender">Empezar en Amigos</button><p class="tenue am-chica">Tu cuenta empieza privada: tú aceptas a cada seguidor.</p>`}
      <div class="barra-s"></div>
      ${listaPortada([...(lista ? [] : [['ojo', 'Ver un ejemplo', 'Con gente inventada', 'data-accion="am-ver-ejemplo"']]), ['cand', 'Tu privacidad', 'Quién ve tus entrenos y qué se enseña', 'data-accion="am-abrir" data-v="privacidad"'], ['qr', 'Tu código', 'Para que te encuentren en el gimnasio', 'data-accion="am-abrir" data-v="codigo"']])}</div>`;
  }
  function vista() {
    if (!fuente()) return portada();
    if (!casa || (casa.cargando && !casa.feed)) return `<div class="am">${avisoEjemplo()}${cargando}</div>`;
    if (casa.error) return `<div class="am">${avisoEjemplo()}<div class="vacio">${esc(ERRORES[casa.error] || 'No he podido cargar Amigos.')}</div><button class="ancho" data-accion="am-recargar">Probar otra vez</button></div>`;
    if (!casa.cuenta) return portada();
    const c = casa.cuenta;
    return `<div class="am">${avisoEjemplo()}
      <div class="fx am-tit"><h2 class="g1">La semana de tu gente</h2><button class="icono-btn" data-accion="am-abrir" data-v="avisos" aria-label="Avisos${c.avisos ? `: ${c.avisos} sin leer` : ''}">${I.campana}${c.avisos ? '<span class="punto"></span>' : ''}</button></div>
      ${casa.gente.length ? `<div class="gente">${casa.gente.map((g) => `<button ${quien(g)}>${avatar(g, 62, g.hechos, g.meta)}<b>${esc(g.usuario)}</b><small>${g.meta ? `${g.hechos} de ${g.meta}` : '&nbsp;'}</small></button>`).join('')}</div>` : '<p class="tenue">Aún no sigues a nadie. Búscalo por su nombre de usuario o enséñale tu código.</p>'}
      <div class="accB">${[['comparar', 'Comparar', DOS], ['clasificacion', 'Clasificación', PODIO], ['reto', 'Reto', RETO], ['buscar', 'Buscar', I.lupa]].map(([v, t, s], i) => `<button class="${i ? '' : 'on'}" data-accion="am-abrir" data-v="${v}"><span>${s}</span>${t}</button>`).join('')}</div>
      <div class="barra-s"></div>
      ${casa.nuevos ? `<button class="nuevos" data-accion="am-recargar">↑ ${plural(casa.nuevos, 'entreno nuevo', 'entrenos nuevos')}</button>` : ''}
      ${casa.feed.map(publicacion).join('')}
      ${casa.fin ? `<div class="vacio am-fin">${casa.feed.length ? '<b>Estás al día</b><br>No hay más entrenos. A entrenar.' : 'Aquí saldrán los entrenos que publique tu gente.'}</div>` : `<div id="am-mas">${cargando}</div>`}</div>`;
  }
  const repintar = () => { if (x.enInicio()) x.pintarConScroll(); };
  async function cargarCasa() {
    if (!fuente()) return;
    const f = fuente(); casa = { ...(casa || {}), cargando: true, error: null }; if (zona === 'amigos') repintar();
    try {
      const cuenta = await f('mi_cuenta');
      const [gente, feed] = cuenta ? await Promise.all([f('gente'), f('feed', {})]) : [[], []];
      if (f !== fuente()) return;
      casa = { cuenta, gente, feed, fin: feed.length < 10, nuevos: 0, desde: feed[0]?.cuando || new Date().toISOString() };
      if (cuenta) { mirarNuevos(); vaciarCola(); }
    } catch (e) { if (f === fuente()) casa = { error: e?.codigo || 'x' }; }
    repintar();
  }
  let pidiendoMas = false;
  async function cargarMas() {
    if (pidiendoMas || !casa?.feed || casa.fin) return;
    pidiendoMas = true; const c = casa;
    try { const l = await pedir('feed', { tras: c.feed.at(-1).id }); if (casa === c) { c.feed.push(...l.filter((p) => !c.feed.some((q) => q.id === p.id))); c.fin = l.length < 10; repintar(); } }
    catch { /* se vuelve a pedir al seguir bajando */ }
    pidiendoMas = false;
  }
  async function mirarNuevos() {
    if (document.hidden || !casa?.cuenta || !casa.feed) return;
    const c = casa; try { const n = await pedir('nuevos', { desde: c.desde }); if (casa !== c) return; const antes = `${c.nuevos}|${c.cuenta.avisos}`; c.nuevos = n.entrenos; c.cuenta.avisos = n.avisos; if (antes !== `${c.nuevos}|${c.cuenta.avisos}`) repintar(); } catch { /* sin conexión: ya se mirará */ }
  }
  addEventListener('scroll', () => { if (zona !== 'amigos' || $('#capa')?.hidden === false) return; const m = $('#am-mas'); if (m && m.getBoundingClientRect().top < innerHeight + 700) cargarMas(); }, { passive: true });
  setInterval(() => { if (zona === 'amigos' && fuente()) mirarNuevos(); }, 6e4);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && servidor) mirarNuevos(); });

  // ---------- Pantallas encima, con su propio «atrás» ----------
  function mostrar(subir = true) {
    const p = pila.at(-1), v = VISTAS[p.v], y = $('#capa').scrollTop;
    x.abrirCapa(`<div class="am">${x.cabecera(v.titulo(p), 'am-volver', '‹').replace(/<\/div>$/, `${p.d ? v.extra?.(p.d) || '' : ''}</div>`)}${(p.v in AJ) ? '' : avisoEjemplo()}${p.error ? `<div class="vacio">${esc(ERRORES[p.error] || 'No he podido cargarlo.')}</div>${p.error === 'no_existe' ? '' : '<button class="ancho" data-accion="am-reintentar">Probar otra vez</button>'}` : v.carga && p.d === undefined ? cargando : v.pinta(p, p.d)}</div>`);
    $('#capa').scrollTop = subir ? p.y || 0 : y;
  }
  async function cargar(subir) {
    const p = pila.at(-1), v = VISTAS[p.v]; p.error = null;
    if (!v.carga || (!fuente() && v.libre)) { if (v.carga) p.d = null; return mostrar(subir); }
    if (subir) mostrar(true);
    try { p.d = await v.carga(p); } catch (e) { p.error = e?.codigo || 'x'; }
    if (pila.at(-1) === p) mostrar(false);
  }
  function abrir(v, datos = {}) { if (pila.length) pila.at(-1).y = $('#capa').scrollTop; else datos.fuera = datos.fuera || null; pila.push({ v, ...datos }); return cargar(true); }
  function volver() {
    const p = pila.pop();
    if (pila.length) { mostrar(true); if (VISTAS[pila.at(-1).v].carga && fuente()) cargar(false); return; }
    if (p?.fuera) return p.fuera();
    x.cerrarCapa();
  }
  const refrescar = () => { if (pila.length && $('#capa .am')) mostrar(false); };
  const volverAqui = () => mostrar(true); // para las pantallas de la app que se abren desde aquí

  // ---------- Comparar ----------
  // Sesiones de un ejercicio con peso: { f: fecha, m: mejor serie, s: series }.
  const esDePeso = (id) => deApp(id) && x.modoReg(id) === 'peso';
  function porEjercicio(sesiones) {
    const r = {};
    for (const { f, e, s } of sesiones) { if (!esDePeso(e)) continue; const l = s.map(local).filter((y) => num(y.peso) > 0 && num(y.reps) > 0); if (!l.length) continue; (r[e] ||= []).push({ f, s: l, m: [...l].sort((a, b) => fuerzaReal(b) - fuerzaReal(a))[0] }); }
    return r;
  }
  const misSesiones = (dias) => { const desde = x.iso(Date.now() - dias * DIA); return x.estado.historial.filter((h) => h.fecha > desde).flatMap((h) => h.ejercicios.map((e) => ({ f: h.fecha, e: e.id, s: e.series }))); };
  const media = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  // Las primeras sesiones contra las últimas: una sola sesión buena o mala no decide.
  // En 30 días bastan 4 (dos y dos), porque quien hace el ejercicio una vez por semana no llega a más; en periodos largos, 6.
  const minimo = () => (diasPlan() > 30 ? 6 : 4);
  const progreso = (l) => (l?.length >= minimo() ? (media(l.slice(-minimo() / 2).map((z) => fuerzaReal(z.m))) / media(l.slice(0, minimo() / 2).map((z) => fuerzaReal(z.m))) - 1) * 100 : null);
  const pct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1).replace('.', ',')} %`;
  const f1 = (v) => x.kg(Math.round(v * 10) / 10);
  const diasPlan = () => { const d = pref().periodo || 30; return d > 30 && !x.esRemix() ? 30 : d; };
  async function datosComparar() {
    const dias = diasPlan(), r = await pedir('comparables', { dias });
    return { dias, apagado: r.apagado, prestado: !!r.mio, yo: porEjercicio(r.mio || misSesiones(dias)), gente: r.gente.map((g) => ({ ...g, ej: porEjercicio(g.sesiones) })) };
  }
  const yoPersona = () => ({ id: 'yo', usuario: casa?.cuenta?.usuario || 'tú', nombre: x.estado.perfil?.nombre || 'Tú', yo: true });
  const elegidos = (d, p) => { const s = pref().comparar; const l = s === 'todos' ? d.gente : d.gente.filter((g) => Array.isArray(s) && s.includes(g.id)); return p.solo && l.some((g) => g.id === p.solo) ? l.filter((g) => g.id === p.solo) : l; };
  const periodo = () => `<div class="segmentos mini-seg">${PERIODOS.map(([d, t]) => { const cerrado = d > 30 && !x.esRemix(); return `<button class="${d === diasPlan() ? 'activo' : ''}" data-accion="${cerrado ? 'ver-planes' : 'am-periodo'}" data-d="${d}">${t}${cerrado ? ` <span class="am-can" aria-label="Con REMIX">${I.cand}</span>` : ''}</button>`; }).join('')}</div>`;
  function pintaComparar(p, d) {
    if (d.apagado) return `<div class="vacio">Tienes apagado «Pueden compararse conmigo». Para compararte con alguien, los dos tenéis que dejarlo encendido.</div><button class="principal ancho" data-accion="am-abrir" data-v="privacidad">Ir a Privacidad</button>`;
    if (!d.gente.length) return '<div class="vacio">Aún no sigues a nadie con quien compararte.</div><button class="principal ancho" data-accion="am-abrir" data-v="buscar">Buscar gente</button>';
    const s = pref().comparar, todos = s === 'todos' ? d.gente : d.gente.filter((g) => Array.isArray(s) && s.includes(g.id)), l = elegidos(d, p);
    const cab = `<div class="fx am-con"><h2 class="g1">¿Con quién?</h2><button class="${todos.length ? 'mini' : 'mini principal'}" data-accion="am-abrir" data-v="elegir">${todos.length ? 'Cambiar' : 'Elegir'}</button></div>`;
    if (!todos.length) return `${cab}<p class="tenue">Compárate con todos tus amigos a la vez o solo con los que elijas.</p>`;
    const comunes = Object.keys(d.yo).map((id) => ({ id, yo: d.yo[id].length, con: l.filter((g) => g.ej[id]) })).filter((e) => e.con.length).sort((a, b) => b.con.length - a.con.length || b.yo - a.yo).slice(0, 40);
    return `${cab}<div class="gente am-elegidos">${todos.map((g) => `<button class="${p.solo === g.id ? 'on' : p.solo ? 'no' : ''}" data-accion="am-solo" data-id="${esc(g.id)}" aria-pressed="${p.solo === g.id}">${avatar(g, 54)}<b>${esc(g.usuario)}</b></button>`).join('')}</div>
      <p class="tenue am-chica">${todos.length > 1 ? (p.solo ? `Solo con ${esc(l[0].usuario)}. Vuelve a tocar su foto para ver a todos.` : 'Toca una foto para compararte solo con esa persona.') : ''}</p>${periodo()}
      <div class="barra-s"></div><h2>Ejercicios que compartís</h2>${d.prestado ? '<p class="am-nota">Aún no tienes entrenos con peso, así que en este ejemplo tus datos también son inventados.</p>' : ''}
      ${comunes.map((e) => `<button class="fx lin am-fila" data-accion="am-ejercicio" data-id="${e.id}" data-solo="${p.solo || ''}"><span class="am-vid">${x.anim(e.id, false, false)}</span><span class="g1"><b>${esc(x.ejercicio(e.id).nombre)}</b><small>${e.con.length === 1 ? `Tú ${plural(e.yo, 'sesión', 'sesiones')} · ${esc(e.con[0].usuario)} ${e.con[0].ej[e.id].length}` : `Tú ${plural(e.yo, 'sesión', 'sesiones')} · con ${plural(e.con.length, 'amigo', 'amigos')}`}</small></span><span class="tenue">›</span></button>`).join('')
        || `<div class="vacio">No hay ningún ejercicio con peso que hayáis hecho y publicado los dos en ${PERIODOS.find(([v]) => v === d.dias)?.[1] || 'este tiempo'}.</div>`}
      <p class="tenue am-chica">Solo cuenta lo que cada uno ha publicado con sus pesos.</p>`;
  }
  function pintaElegir(p, d) {
    const s = p.sel ?? (p.sel = pref().comparar === 'todos' || !pref().comparar ? new Set(d.gente.map((g) => g.id)) : new Set(pref().comparar)), n = d.gente.filter((g) => s.has(g.id)).length, todos = n === d.gente.length;
    const op = (on, attr, dentro) => `<button class="op${on ? ' on' : ''}" role="checkbox" aria-checked="${on}" ${attr}>${dentro}<i class="ca${on ? ' on' : ''}">${on ? I.check : ''}</i></button>`;
    return `${op(todos, 'data-accion="am-todos"', `<span class="am-todos">${I.gente}</span><span class="g1"><b>Todos mis amigos</b><small>También los que sigas más adelante</small></span>`)}
      <h2 class="am-sep">O elige uno a uno</h2>${d.gente.map((g) => op(s.has(g.id), `data-accion="am-marcar" data-id="${esc(g.id)}"`, `${avatar(g, 42)}<span class="g1"><b>${esc(g.usuario)}</b><small>${esc(g.nombre)}</small></span>`)).join('')}
      <div class="am-guardar"><button class="principal ancho" data-accion="am-guardar-elegidos" ${n ? '' : 'disabled'}>${n ? `Guardar (${n})` : 'Elige al menos a uno'}</button></div>`;
  }
  // Líneas en % sobre el punto de partida de cada uno, con el nombre al final.
  function grafica(l, dias) {
    const W = 358, x0 = 40, x1 = 268, arriba = 16, abajo = 150, ini = Date.now() - dias * DIA;
    const datos = l.map((g) => { const b = media(g.l.slice(0, minimo() / 2).map((z) => fuerzaReal(z.m))); return { ...g, v: g.l.map((z, i) => [new Date(`${z.f}T12:00`).getTime(), (media(g.l.slice(Math.max(0, i - 2), i + 1).map((k) => fuerzaReal(k.m))) / b - 1) * 100]) }; });
    const t0 = Math.max(ini, Math.min(...datos.map((g) => g.v[0][0]))), t1 = Math.max(...datos.map((g) => g.v.at(-1)[0])), vs = datos.flatMap((g) => g.v.map((z) => z[1])), max = Math.max(4, ...vs), min = Math.min(0, ...vs);
    const X = (t) => x0 + ((t - t0) / Math.max(1, t1 - t0)) * (x1 - x0), Y = (v) => abajo - ((v - min) / (max - min)) * (abajo - arriba);
    const paso = [2, 5, 10, 20, 50, 100].find((k) => (max - min) / k <= 4) || 200, marcas = []; for (let v = Math.ceil(min / paso) * paso; v <= max; v += paso) marcas.push(v);
    const fin = datos.map((g) => ({ g, y: Y(g.v.at(-1)[1]) })).sort((a, b) => a.y - b.y); fin.forEach((f, i) => { f.t = i ? Math.max(f.y, fin[i - 1].t + 16) : f.y; }); const sobra = fin.at(-1).t - 168; if (sobra > 0) fin.forEach((f) => { f.t -= sobra; });
    const d = (t) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    return `<svg class="am-graf" viewBox="0 0 ${W} 190" role="img" aria-label="Progreso de cada uno sobre su punto de partida">${marcas.map((v) => `<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="#30302E"/><text x="0" y="${Y(v) + 4}">${v > 0 ? '+' : ''}${v} %</text>`).join('')}
      ${[...datos].reverse().map((g) => `<polyline points="${g.v.map(([t, v]) => `${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${g.c}" stroke-width="${g.yo ? 3.5 : 2.5}" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}
      ${fin.map(({ g, y, t }) => `<circle cx="${X(g.v.at(-1)[0]).toFixed(1)}" cy="${y.toFixed(1)}" r="${g.yo ? 5 : 4}" fill="${g.c}"/><text class="n" x="${x1 + 12}" y="${(t + 4).toFixed(1)}" fill="${g.yo ? '#F25252' : g.c}">${g.yo ? 'Tú' : esc(g.usuario.length > 10 ? `${g.usuario.slice(0, 9)}…` : g.usuario)}</text>`).join('')}<text x="${x0}" y="186">${d(t0)}</text><text x="${x1}" y="186" text-anchor="end">${d(t1)}</text></svg>`;
  }
  function pintaEjercicio(p, d) {
    const l = [{ ...yoPersona(), l: d.yo[p.id] || [], c: '#E02F2F' }, ...elegidos(d, p).filter((g) => g.ej[p.id]).map((g, i) => ({ ...g, l: g.ej[p.id], c: LINEAS[i % LINEAS.length] }))], uno = l.length === 2 ? l[1] : null, tab = p.tab || 'progreso';
    if (l.length < 2 || !l[0].l.length) return `${periodo()}<div class="vacio">En este tiempo no tenéis los dos este ejercicio.</div>`;
    const nom = (g) => (g.yo ? 'Tú' : esc(g.usuario)), mejorDe = (g) => [...g.l].map((z) => z.m).sort((a, b) => fuerzaReal(b) - fuerzaReal(a))[0];
    const cab = uno ? `<div class="fx am-duelo"><span class="fx">${avatar(l[0], 46)}<b>Tú</b></span><span class="tenue">y</span><span class="fx"><b>${esc(uno.usuario)}</b>${avatar(uno, 46)}</span></div>` : '';
    const filaP = (g, val, sub, k) => `<div class="fx lin${g.yo ? ' am-tu' : ''}">${k ? `<b class="am-pos">${k}</b>` : ''}${avatar(g, 40)}<span class="g1"><b>${nom(g)}</b><small>${sub}</small></span><b class="am-val">${val}</b></div>`;
    let c;
    if (tab === 'progreso') {
      const con = l.map((g) => ({ ...g, p: progreso(g.l) })), ok = con.filter((g) => g.p != null).sort((a, b) => b.p - a.p), faltan = con.filter((g) => g.p == null), yo = con[0];
      const frase = (v) => (Math.abs(v) < 1 ? 'te mantienes' : v > 0 ? `has subido un ${pct(v).slice(1)}` : `has bajado un ${pct(v).slice(1)}`), suya = (v) => (Math.abs(v) < 1 ? 'se mantiene' : v > 0 ? `ha subido un ${pct(v).slice(1)}` : `ha bajado un ${pct(v).slice(1)}`);
      const tit = yo.p == null || ok.length < 2 ? 'Aún no se puede comparar' : uno ? `Tú ${frase(yo.p)}. ${esc(uno.usuario)} ${suya(uno.p ?? progreso(uno.l))}.` : `Tú ${frase(yo.p)}. Vas ${ok.findIndex((g) => g.yo) + 1}.º de ${ok.length}.`;
      c = `<h2 class="am-frase">${tit}</h2><p class="tenue">${ok.length > 1 ? 'Cada uno contra su propio punto de partida, contando los kilos, las repeticiones y el RIR.' : `Hacen falta ${minimo()} sesiones de cada uno. Antes, cualquier conclusión sería inventada.`}</p>
        ${ok.length > 1 ? grafica([...ok.filter((g) => g.yo), ...ok.filter((g) => !g.yo)].slice(0, 6), d.dias) : ''}${ok.length > 1 && !uno ? ok.map((g, i) => filaP(g, pct(g.p), plural(g.l.length, 'sesión', 'sesiones'), i + 1)).join('') : ''}
        ${faltan.map((g) => `<div class="am-faltan"><div class="fx"><b class="g1">${nom(g)}</b><span class="tenue">${g.l.length} de ${minimo()} sesiones</span></div><div class="am-rayas">${Array.from({ length: minimo() }, (_, i) => `<i class="${i < g.l.length ? 'si' : ''}"></i>`).join('')}</div></div>`).join('')}`;
    } else if (tab === 'marcas') {
      const txt = (s) => `${x.kg(num(s.peso))} × ${num(s.reps)}${s.rir == null ? '' : ` R${String(s.rir).replace('.', ',')}`}`;
      const ord = l.map((g) => ({ ...g, m: mejorDe(g) })).sort((a, b) => fuerzaReal(b.m) - fuerzaReal(a.m)), [a, b] = l.map(mejorDe), conRIR = ord.every((g) => g.m.rir != null);
      const dif = uno ? fuerzaReal(b) - fuerzaReal(a) : 0, difP = uno ? num(b.peso) - num(a.peso) : 0;
      c = `${uno && conRIR ? `<div class="marco"><h3>Con el mismo esfuerzo</h3><p>${difP ? `${difP > 0 ? esc(uno.usuario) : 'Tú'} ${difP > 0 ? 'pone' : 'pones'} <b>${f1(Math.abs(difP))} kg más</b> en la barra. ` : 'Usáis el mismo peso. '}${Math.abs(dif) < 1 ? 'A igual esfuerzo estáis <b>empatados</b>.' : `A igual esfuerzo, ${dif > 0 ? `${esc(uno.usuario)} va` : 'tú vas'} <b>${f1(Math.abs(dif))} kg</b> por delante.`}</p></div>` : ''}
        ${ord.map((g) => filaP(g, `${f1(fuerzaReal(g.m))} kg`, `Mejor serie: ${txt(g.m)}`)).join('')}
        <p class="tenue am-chica">El número grande es la fuerza real: el peso que moverías a 10 repeticiones con RIR 2. ${conRIR ? '' : 'Donde falta el RIR se cuenta como si fuera al fallo. '}Es una estimación y no tiene en cuenta el peso corporal, la edad ni los años que lleváis entrenando.</p>`;
    } else {
      const sem = Math.max(1, d.dias / 7), una = (v) => v.toFixed(1).replace('.', ','), rir = (g) => { const r = g.l.flatMap((z) => z.s).filter((s) => s.rir != null).map((s) => num(s.rir)); return r.length ? una(media(r)) : 'sin apuntar'; };
      c = `<p class="tenue">Cuánto hace cada uno este ejercicio, según lo que ha publicado.</p>${[...l].sort((a, b) => b.l.length - a.l.length).map((g) => { const ef = g.l.flatMap((z) => z.s).filter((s) => s.rir != null && num(s.rir) <= 3).length; return filaP(g, plural(g.l.length, 'sesión', 'sesiones'), `${una(ef / sem)} series efectivas por semana · RIR medio ${rir(g)}`); }).join('')}<p class="tenue am-chica">Más no es siempre mejor: depende de lo que cada uno se recupere.</p>`;
    }
    return `${cab}<div class="segmentos">${[['progreso', 'Progreso'], ['marcas', 'Marcas'], ['constancia', 'Constancia']].map(([k, t]) => `<button class="${tab === k ? 'activo' : ''}" data-accion="am-tab" data-t="${k}">${t}</button>`).join('')}</div>${periodo()}${c}`;
  }

  // ---------- Clasificación y reto ----------
  function pintaClasificacion(p, d) {
    const activar = (on) => `<div class="am-sep">${inter('clasificacion', 'Salir en la clasificación', 'Solo os veis quienes la encendéis', on)}</div>`;
    if (d.apagado) return `<h2 class="am-frase">Gana quien cumple lo suyo</h2><p class="tenue">Cuenta los días que entrenas de los que te propusiste. No hay clasificación de kilos ni de ir al fallo.</p>${activar(false)}`;
    const tab = p.tab || 'constancia'; let l;
    if (tab === 'constancia') l = d.gente.map((g) => ({ ...g, v: g.meta ? g.hechos / g.meta : 0, txt: `${Math.round((g.meta ? g.hechos / g.meta : 0) * 100)} %`, sub: `${g.hechos} de ${g.meta} días` }));
    else l = d.gente.map((g) => { const ej = g.yo ? d.c.yo : d.c.gente.find((k) => k.id === g.id)?.ej || {}, ps = Object.values(ej).map(progreso).filter((v) => v != null); return { ...g, v: ps.length ? media(ps) : null, txt: ps.length ? pct(media(ps)) : '–', sub: ps.length ? `en ${plural(ps.length, 'ejercicio', 'ejercicios')}` : 'Aún faltan datos' }; });
    l.sort((a, b) => (b.v ?? -1e9) - (a.v ?? -1e9));
    return `<div class="segmentos">${[['constancia', 'Constancia'], ['progreso', 'Progreso']].map(([k, t]) => `<button class="${tab === k ? 'activo' : ''}" data-accion="am-tab" data-t="${k}">${t}</button>`).join('')}</div>
      <h2 class="am-frase">${tab === 'constancia' ? 'Gana quien cumple lo suyo' : 'Cada uno contra sí mismo'}</h2><p class="tenue">${tab === 'constancia' ? 'Días entrenados de los que cada uno se propuso, en las 4 últimas semanas completas. Entrenar de más no suma.' : `Media de lo que ha subido cada uno en sus ejercicios con al menos ${minimo()} sesiones publicadas en ${PERIODOS.find(([v]) => v === d.c.dias)[1]}.`}</p>
      ${l.map((g) => { const pos = g.v == null ? '–' : 1 + l.filter((k) => k.v != null && k.v > g.v + 1e-9).length; return `<div class="fx lin${g.yo ? ' am-tu' : ''}"><b class="am-pos${pos === 1 ? ' uno' : ''}">${pos}</b>${avatar(g, 42)}<span class="g1"><b>${g.yo ? 'Tú' : esc(g.usuario)}</b>${tab === 'constancia' ? `<span class="am-rayas">${Array.from({ length: g.meta }, (_, i) => `<i class="${i < g.hechos ? 'si' : ''}"></i>`).join('')}</span>` : ''}</span><span class="am-der"><b class="am-val">${g.txt}</b><small>${g.sub}</small></span></div>`; }).join('')}
      ${l.length < 2 ? '<p class="tenue">De momento solo estás tú. Tus amigos salen cuando la encienden en su privacidad.</p>' : ''}${activar(true)}`;
  }
  const COLORES_RETO = ['#D62828', '#8D8B84', '#7A2B2B', '#C98B5A', '#5F5C52', '#7FA3B8', '#8F1D1D', '#B78BB0'];
  function barraReto(l) {
    const huecos = l.flatMap((g, i) => Array.from({ length: g.meta }, (_, k) => (k < g.hechos ? COLORES_RETO[i % 8] : null))).sort((a, b) => (b ? 1 : 0) - (a ? 1 : 0)), n = huecos.length, porLado = Math.ceil(n / 2), w = Math.min(16, 120 / porLado - 3);
    return `<svg class="am-barra" viewBox="0 0 358 140" role="img" aria-label="${huecos.filter(Boolean).length} de ${n} discos puestos"><rect y="66" width="358" height="8" fill="#5A5A57"/>${huecos.map((c, i) => { const k = Math.floor(i / 2), h = 130 - (k / Math.max(1, porLado - 1)) * 78, px = i % 2 ? 222 + k * (w + 3) : 136 - w - k * (w + 3); return `<rect x="${px.toFixed(1)}" y="${(70 - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3" ${c ? `fill="${c}"` : 'fill="#121212" stroke="#6A6A66" stroke-width="1.5" stroke-dasharray="4 3"'}/>`; }).join('')}</svg>`;
  }
  function pintaReto(p, r) {
    if (!r) return `<h2 class="am-frase">Cargad la barra entre todos</h2><p class="tenue">Durante 7 días, cada día que entrenáis pone un disco. Si la llenáis, ganáis todos. Cada uno pone como mucho los días que se propuso.</p>${barraReto([{ meta: 12, hechos: 0 }])}<button class="principal ancho" data-accion="am-abrir" data-v="crearReto">Crear un reto</button>`;
    const l = r.gente.filter((g) => g.dentro), hechos = l.reduce((n, g) => n + g.hechos, 0), total = l.reduce((n, g) => n + g.meta, 0), hasta = new Date(`${r.hasta}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' });
    if (!r.dentro) return `<h2 class="am-frase">${esc(r.de.usuario)} te propone un reto</h2><p class="tenue">Hasta el ${hasta}. Cada día que entrenes pone un disco en la barra de todos. Los demás verán cuántos días has entrenado, no tus entrenos.</p>${barraReto(r.gente)}<button class="principal ancho" data-accion="am-resp-reto" data-id="${esc(r.id)}" data-si="1">Me apunto</button><button class="ancho am-sep-ch" data-accion="am-resp-reto" data-id="${esc(r.id)}">Ahora no</button>`;
    return `<p class="hoy-pre">Hasta el ${hasta}</p><h2 class="am-frase">${hechos >= total ? '¡Barra llena! Lo habéis conseguido' : 'Cargad la barra entre todos'}</h2>${barraReto(l)}<p class="am-reto-n"><b>${hechos} de ${total}</b> <span class="tenue">discos puestos</span></p>
      ${r.gente.map((g) => `<div class="fx lin">${avatar(g, 40)}<span class="g1"><b>${g.yo ? 'Tú' : esc(g.usuario)}</b>${g.dentro ? '' : '<small>Aún no ha contestado</small>'}</span>${g.dentro ? `<span class="am-discos" aria-label="${g.hechos} de ${g.meta}">${Array.from({ length: g.meta }, (_, i) => `<i style="${i < g.hechos ? `background:${COLORES_RETO[l.indexOf(g) % 8]};border-color:transparent` : ''}"></i>`).join('')}</span>` : ''}${!g.yo && g.dentro && g.hechos < g.meta ? `<button class="mini" data-accion="am-animar" data-id="${esc(g.id)}" data-reto="${esc(r.id)}" ${p.animados?.includes(g.id) ? 'disabled' : ''}>${p.animados?.includes(g.id) ? 'Animado' : 'Animar'}</button>` : ''}</div>`).join('')}
      <p class="tenue am-chica">Cada uno pone como mucho los días que se propuso, para que nadie tenga que entrenar de más.</p><button class="ancho" data-accion="am-dejar-reto" data-id="${esc(r.id)}" data-mio="${r.mio ? 1 : ''}">${r.mio ? 'Terminar el reto' : 'Salir del reto'}</button>`;
  }

  // ---------- Perfiles ----------
  const cifras = (q, c, tocable = true) => `<div class="cont">${[['seguidores', 'Seguidores'], ['siguiendo', 'Siguiendo']].map(([k, t]) => (tocable ? `<button data-accion="am-lista" data-q="${esc(q.id)}" data-u="${esc(q.usuario)}" data-k="${k}"><b>${c[k]}</b><span>${t}</span></button>` : `<div><b>${c[k]}</b><span>${t}</span></div>`)).join('')}<div><b>${c.publicados ?? '–'}</b><span>Publicados</span></div></div>`;
  function pintaPerfil(p, d) {
    const yo = d.relacion === 'yo', T = d.rir ? d.rir.z0 + d.rir.z12 + d.rir.z3 + d.rir.z4 : 0, pc = (n) => Math.round((n / T) * 100);
    const uso = (d.uso || []).filter((u) => deApp(u.id));
    return `${p.como ? '<p class="am-nota"><b>Así te ven tus seguidores.</b> Lo cambias en Privacidad.</p>' : ''}<div class="fx am-ficha"><div class="g1">${avatar({ ...d, yo }, 76, d.hechos, d.meta)}<h1>${esc(d.nombre)}</h1>${d.bio ? `<p>${esc(d.bio)}</p>` : ''}${d.me_sigue && !yo ? '<p class="tenue am-chica">Te sigue</p>' : ''}</div>${d.ve && uso.length ? `<div class="am-musc">${cuerpo(uso.slice(0, 6).map((u) => u.id))}<small>Lo que más entrena</small></div>` : ''}</div>
      ${cifras(d, d, d.ve && !p.como)}
      ${yo ? '' : `<div class="fx am-botones"><button class="crece${d.relacion === 'ninguna' ? ' principal' : ''}" data-accion="am-seguir" data-id="${esc(d.id)}" data-r="${d.relacion}">${{ ninguna: d.publica ? 'Seguir' : 'Solicitar seguir', solicitado: 'Solicitud enviada', siguiendo: 'Siguiendo' }[d.relacion]}</button>${d.relacion === 'siguiendo' ? `<button class="crece principal" data-accion="am-compararme" data-id="${esc(d.id)}">Compararnos</button>` : ''}</div>`}
      ${d.ve ? '' : `<div class="fx am-cerrado">${I.cand}<div class="g1"><h2>Perfil privado</h2><p class="tenue">Solo quien ${esc(d.nombre.split(' ')[0])} acepta ve sus entrenos. Le llegará tu solicitud y podrá decir que no sin que te avisemos.</p></div></div>`}
      ${T ? `<h2 class="am-sep">Así entrena</h2><div class="am-reparto">${[['z0', '#FF3B3B'], ['z12', '#D62828'], ['z3', '#7E2A2A'], ['z4', '#4A4A4A']].filter(([k]) => d.rir[k]).map(([k, c]) => `<i style="flex:${d.rir[k]};background:${c}"></i>`).join('')}</div><p class="am-leyenda"><span>Al fallo <b>${pc(d.rir.z0)} %</b></span><span>R1 y R2 <b>${pc(d.rir.z12)} %</b></span><span>R3 <b>${pc(d.rir.z3)} %</b></span><span>R4+ <b>${pc(d.rir.z4)} %</b></span></p>` : ''}
      ${d.mejores?.length ? `<h2 class="am-sep">${yo ? 'Mejores ejercicios' : 'Sus mejores ejercicios'}</h2>${d.mejores.map((e) => `<div class="fx lin">${deApp(e.id) ? `<span class="am-vid">${x.anim(e.id, false, false)}</span>` : ''}<b class="g1">${esc(nombreEj(e))}</b><b class="am-val am-serie">${serie(e.id, e)}</b></div>`).join('')}` : ''}
      ${d.ve ? `<h2 class="am-sep">Entrenos publicados</h2>${d.entrenos.map(publicacion).join('') || `<div class="vacio">Todavía no hay ninguno.</div>`}` : ''}`;
  }
  // Trozo del Perfil propio. «Publicados», «Seguidores» y «Siguiendo» son reales: cero si aún no hay cuentas.
  function perfil() {
    const c = (activo() && casa.cuenta) || { seguidores: 0, siguiendo: 0, publicados: 0 };
    return `<div class="am am-mio">${avisoEjemplo()}${cifras({ id: casa?.cuenta?.id || 'yo', usuario: '' }, c)}
      <div class="fx am-botones"><button class="crece" data-accion="am-abrir" data-v="codigo">${I.qr} Mi código</button><button class="crece" data-accion="am-como-me-ven">${I.ojo} Cómo me ven</button></div>
      <p class="fx tenue am-solo-tu">${I.cand} De aquí para abajo solo lo ves tú</p></div>`;
  }
  const enlaceMio = () => `${location.origin}${location.pathname}#@${x.estado.perfil?.usuario || ''}`;
  function pintaCodigo() {
    const u = x.estado.perfil?.usuario;
    if (!u) return '<div class="vacio">Para tener código necesitas un nombre de usuario.</div><button class="principal ancho" data-accion="editar-perfil">Ponerme un nombre de usuario</button>';
    return `<div class="am-qr">${svgQR(enlaceMio(), 232)}<h2>@${esc(u)}</h2><p class="tenue">${activo() && !ejemplo ? 'Que lo escaneen en el gimnasio y verán tu perfil.' : 'Al escanearlo se abre RIRMix. Cuando se enciendan las cuentas, llevará directo a tu perfil.'}</p></div>
      <button class="principal ancho" data-accion="am-compartir">${I.enlace} Compartir mi enlace</button>`;
  }

  // ---------- Ajustes ----------
  const AJ = { ajustes: 'Ajustes', privacidad: 'Privacidad', avisosAj: 'Avisos de Amigos', alTerminar: 'Al terminar un entreno', ...Object.fromEntries(Object.entries(x.ajustes).map(([k, v]) => [k, v.titulo])) };
  const alPublicar = () => social().alTerminar || 'cuenta';
  const publicoTxt = () => (misAjustes().publica ? 'Todo el mundo' : 'Mis seguidores');
  function pintaAjustes() {
    const grupo = (t, l) => `<h2 class="am-sep">${t}</h2>${l.join('')}`, a = (v) => `data-accion="am-abrir" data-v="${v}"`;
    return grupo('¿Vienes de otra app?', [fila('Traer mi historial', 'De Hevy, Strong, Jefit, Fitbod y otras, paso a paso', 'data-accion="guia-importar"')])
      + grupo('Tu cuenta', [fila('Editar perfil', 'Nombre, usuario, biografía y objetivo', 'data-accion="editar-perfil"'), fila('Mis datos', 'Lo que contestaste al empezar', a('datos')), fila('Tu plan', '', a('plan'), esc(x.nombrePlan()))])
      + grupo('Amigos', [fila('Privacidad', 'Quién te ve y qué se enseña', a('privacidad'), misAjustes().publica ? 'Pública' : 'Privada'), fila('Avisos', 'Discos, comentarios, seguidores y retos', a('avisosAj'))])
      + grupo('La app', [fila('Entreno', 'Sonido, RIR con palabras y apuesta', a('ajEntreno')), fila('Animaciones sin conexión', '', a('animaciones')), fila('Copia de seguridad', 'Guardar y recuperar tus entrenos', a('copia')), fila('Pruebas', 'Límites y pantallas de prueba', a('pruebas'))])
      + `<button class="ancho am-peligro" data-accion="borrar-todo">Borrar todos mis datos</button><p class="tenue am-version">RIRMix ${esc(x.version())}</p>`;
  }
  function pintaPrivacidad() {
    const c = misAjustes(), sin = !activo();
    return `${ejemplo ? avisoEjemplo() : sin ? '<p class="am-nota">Déjalo a tu gusto: se aplicará en cuanto se enciendan las cuentas. Hoy tus entrenos solo están en este móvil.</p>' : ''}
      <h2>Tu cuenta</h2>${[[false, 'Cuenta privada', 'Tú aceptas a cada seguidor. Lo que publicas lo ven solo tus seguidores.'], [true, 'Cuenta pública', 'Cualquiera puede seguirte y ver lo que publicas.']].map(([v, t, s]) => `<button class="op${c.publica === v ? ' on' : ''}" role="radio" aria-checked="${c.publica === v}" data-accion="am-publica" data-v="${v ? 1 : ''}"><i class="ra${c.publica === v ? ' on' : ''}"></i><span class="g1"><b>${t}</b><small>${s}</small></span></button>`).join('')}
      ${fila('Al terminar un entreno', 'Lo que sale marcado. Siempre lo puedes cambiar en ese entreno', 'data-accion="am-abrir" data-v="alTerminar"', alPublicar() === 'yo' ? 'Solo yo' : publicoTxt())}
      <h2 class="am-sep">Qué ven los demás en tu perfil</h2>${inter('ver_musculos', 'Lo que más entreno', 'El dibujo de los músculos', c.ver_musculos)}${inter('ver_mejores', 'Mis mejores ejercicios', 'Solo de lo que has publicado con pesos', c.ver_mejores)}${inter('ver_rir', 'Cómo entreno', 'Mi reparto de RIR', c.ver_rir)}${inter('ver_semana', 'Mis días de la semana', 'El anillo de tu foto. Cuenta también los entrenos que no publicas, sin decir cuáles', c.ver_semana)}
      <h2 class="am-sep">Comparaciones</h2>${inter('comparar', 'Pueden compararse conmigo', 'Solo si los dos lo tenéis encendido', c.comparar)}${inter('clasificacion', 'Salir en la clasificación', 'Solo os veis quienes la encendéis', c.clasificacion)}
      <h2 class="am-sep">Control</h2>${fila('Cómo me ven', 'Tu perfil con los ojos de un seguidor', 'data-accion="am-como-me-ven"')}${sin ? '' : fila('Personas bloqueadas', '', 'data-accion="am-abrir" data-v="bloqueados"') + fila('Borrar todo lo que he publicado', 'Tus entrenos no se borran', 'data-accion="am-borrar-publicado"', '', 'am-ambar') + (ejemplo ? '' : fila('Salir de Amigos', 'Borra tu parte social. Tus entrenos se quedan', 'data-accion="am-apagar"', '', 'am-ambar'))}
      <p class="tenue am-chica">Tus notas, tu peso corporal y tu correo no se publican nunca.</p>`;
  }

  // ---------- Publicar al terminar ----------
  const nuevoPub = () => ({ ver: alPublicar() === 'yo' ? 'yo' : 'cuenta', pesos: true, rir: true, duracion: true, texto: '', ...(social().ensena || {}) });
  const panelPublicar = () => { pub ||= nuevoPub(); const p = pub.ver !== 'yo';
    return `<div class="am am-publicar"><h2>¿Quién lo ve?</h2>${[['cuenta', publicoTxt(), misAjustes().publica ? 'Tu cuenta es pública' : 'Tu cuenta es privada'], ['yo', 'Solo yo', 'Se guarda en tu historial y nada más']].map(([k, t, s]) => `<button class="op${pub.ver === k ? ' on' : ''}" role="radio" aria-checked="${pub.ver === k}" data-accion="am-ver" data-k="${k}"><i class="ra${pub.ver === k ? ' on' : ''}"></i><span class="g1"><b>${t}</b><small>${s}</small></span></button>`).join('')}
      ${p ? `<details class="am-ensena"${pub.abierto ? ' open' : ''}><summary data-accion="am-ensena">Qué se enseña <span class="tenue">${['pesos', 'rir', 'duracion'].filter((k) => pub[k]).map((k) => ({ pesos: 'pesos', rir: 'RIR', duracion: 'duración' }[k])).join(', ') || 'solo ejercicios y repeticiones'}</span></summary>${inter('pesos', 'Los pesos', 'Si lo quitas, salen las repeticiones', pub.pesos, 'am-op-pub')}${inter('rir', 'El RIR', '', pub.rir, 'am-op-pub')}${inter('duracion', 'La duración', '', pub.duracion, 'am-op-pub')}</details>
        <input id="am-frase" maxlength="200" placeholder="Añade una frase, si quieres" aria-label="Frase para tu entreno" value="${esc(pub.texto)}">` : ''}</div>`; };
  // Lo que sale debajo de «Compartir en Instagram» al terminar. Sin Amigos encendido no cambia nada.
  const fin = () => (activo() ? { panel: panelPublicar(), boton: pub.ver === 'yo' ? '' : '<button class="principal ancho am-sep-ch" data-accion="am-publicar-fin">Publicar y volver al inicio</button>', volver: pub.ver === 'yo' ? 'Volver al inicio' : 'Volver sin publicar' } : null);
  const repintarPub = () => (pila.at(-1)?.v === 'publicar' ? mostrar(false) : x.repintarFin());
  async function publicar(h, records) {
    const { pesos, rir, duracion, texto } = pub; social().ensena = { pesos, rir, duracion }; if (!ejemplo) h.id ||= crypto.randomUUID(); x.guardar();
    const d = { pesos, rir, duracion, texto: texto.trim() || null, destacado: x.destacado(h, records) };
    if (ejemplo) { await ejemplo('publicar', { h, ...d }); return true; }
    // El entreno tiene que estar en el servidor antes de publicarlo. Si no hay conexión, se queda en la cola.
    (social().cola ||= []).push({ entreno: h.id, ...d }); x.guardar(); return vaciarCola();
  }
  let vaciando = null;
  function vaciarCola() {
    if (ejemplo || !servidor || !social().cola?.length) return Promise.resolve(true);
    return vaciando ||= (async () => {
      try { await x.sincronizar?.(); } catch { return false; }
      for (const q of [...social().cola]) {
        if (x.estado.historial.some((h) => h.id === q.entreno)) try { await servidor('publicar', q); } catch (e) { if (!['no_valido', 'demasiado_hoy'].includes(e?.codigo)) return false; }
        social().cola = social().cola.filter((y) => y !== q); x.guardar();
      }
      return true;
    })().finally(() => { vaciando = null; });
  }

  // ---------- Lista de pantallas ----------
  const VISTAS = {
    entreno: { titulo: () => 'Entreno', carga: (p) => pedir('entreno', { pub: p.id }), pinta: (p, d) => { const c = d.contenido;
      const foto = x.K.medio(d.medio, { mandos: true }); return `${cabPost(d)}${foto ? `<div class="medio-caja">${foto}</div>` : ''}<div class="fx am-det"><div class="g1"><h2>${esc(c.nombre)}</h2><p class="tenue">${resumen(c)}</p></div><div class="cu2">${cuerpo(c.ejercicios.map((e) => e.id))}</div></div>${c.ejercicios.some((e) => e.series.some((s) => s.rir != null)) ? x.huellaRIR(c.ejercicios.flatMap((e) => e.series.map(local))) : ''}${d.texto ? `<p class="am-texto">${esc(d.texto)}</p>` : ''}${destacado(d)}
        ${soyYo(d.autor) ? '' : `<div class="fx am-botones"><button class="crece principal" data-accion="am-copiar">${I.copiar} Guardar como rutina</button><button class="crece am-borde" data-accion="am-compararme" data-id="${esc(d.autor.id)}">Comparar</button></div><p class="tenue am-chica">Se guardan los ejercicios, sin sus pesos.</p>`}
        ${c.ejercicios.map((e) => `<div class="lin am-ej"><div class="fx">${deApp(e.id) ? `<button class="am-vid" data-accion="am-ver-ej" data-id="${esc(e.id)}" aria-label="Ver ejercicio">${x.anim(e.id, false, false)}</button>` : ''}<b class="g1">${esc(nombreEj(e))}</b></div>${e.series.map((s, k) => `<div class="serie"><span class="tenue">${k + 1}</span><b>${serie(e.id, s)}</b></div>`).join('')}</div>`).join('')}
        <h2 class="am-sep">${plural(d.discos, 'disco', 'discos')}</h2>${pies(d)}<h2 class="am-sep" id="am-coms">Comentarios</h2>${d.lista.map((k) => `<div class="com grande">${avatar(k.autor, 34)}<div class="g1"><b>${esc(k.autor.usuario)}</b> <small>${cuando(k.cuando)}</small><p>${esc(k.texto)}</p></div><button class="icono-btn" data-accion="am-menu-com" data-id="${esc(k.id)}" data-b="${k.borrable ? 1 : ''}" data-mio="${soyYo(k.autor) ? 1 : ''}" aria-label="Opciones">⋮</button></div>`).join('') || '<p class="tenue">Sé el primero en decir algo.</p>'}
        <div class="fx am-escribir"><input id="am-comentario" maxlength="300" placeholder="Escribe un comentario" aria-label="Comentario" enterkeyhint="send"><button class="principal" data-accion="am-comentar">Enviar</button></div>`; } },
    comparar: { titulo: () => 'Comparar', carga: datosComparar, pinta: pintaComparar },
    elegir: { titulo: () => '¿Con quién?', carga: datosComparar, pinta: pintaElegir },
    ejercicio: { titulo: (p) => x.ejercicio(p.id).nombre, carga: datosComparar, pinta: pintaEjercicio },
    clasificacion: { titulo: () => 'Clasificación', carga: async () => { const d = await pedir('clasificacion'); return { ...d, c: d.apagado ? null : await datosComparar() }; }, pinta: pintaClasificacion },
    reto: { titulo: () => 'Reto en grupo', carga: () => pedir('reto').then((r) => r || null), pinta: pintaReto },
    crearReto: { titulo: () => 'Crear un reto', carga: async () => { const [a, b] = await Promise.all(['siguiendo', 'seguidores'].map((cual) => pedir('lista', { quien: casa.cuenta.id, cual }))); return a.filter((g) => b.some((k) => k.id === g.id)); },
      pinta: (p, d) => { p.sel ||= new Set(); return `<h2>¿Quién carga la barra contigo?</h2><p class="tenue">Dura 7 días desde hoy. Hasta 7 personas que te siguen y a las que sigues.</p>${d.map((g) => `<button class="op${p.sel.has(g.id) ? ' on' : ''}" role="checkbox" aria-checked="${p.sel.has(g.id)}" data-accion="am-marcar" data-id="${esc(g.id)}">${avatar(g, 42)}<span class="g1"><b>${esc(g.usuario)}</b><small>${esc(g.nombre)}</small></span><i class="ca${p.sel.has(g.id) ? ' on' : ''}">${p.sel.has(g.id) ? I.check : ''}</i></button>`).join('') || '<div class="vacio">Todavía no hay nadie que os sigáis los dos.</div>'}${d.length ? `<div class="am-guardar"><button class="principal ancho" data-accion="am-crear-reto" ${p.sel.size && p.sel.size < 8 ? '' : 'disabled'}>${p.sel.size > 7 ? 'Como mucho, 7 personas' : 'Empezar el reto'}</button></div>` : ''}`; } },
    buscar: { titulo: () => 'Buscar gente', carga: async (p) => ({ sug: p.d?.sug || await pedir('sugeridos'), r: p.q?.trim().length > 1 ? await pedir('buscar', { texto: p.q }) : null }),
      pinta: (p, d) => `<label class="campo-b">${I.lupa}<input id="am-buscar" type="search" autocapitalize="none" autocomplete="off" placeholder="Nombre o @usuario" aria-label="Buscar gente" value="${esc(p.q || '')}"></label>
        ${d.r ? d.r.map((g) => persona(g, g.comunes ? `${plural(g.comunes, 'amigo', 'amigos')} en común` : '', botonSeguir(g))).join('') || '<div class="vacio">No encuentro a nadie con ese nombre.</div>' : `${fila('Tu código', 'Que lo escaneen en el gimnasio', 'data-accion="am-abrir" data-v="codigo"')}${d.sug.length ? `<h2 class="am-sep">Quizá los conozcas</h2><p class="tenue">Porque los sigue tu gente. Nunca miramos tu agenda.</p>${d.sug.map((g) => persona(g, g.por?.length ? `le sigue ${g.por.map(esc).join(' y ')}` : '', botonSeguir(g))).join('')}` : ''}`}` },
    perfil: { titulo: (p) => (p.como ? 'Cómo me ven' : `@${p.q}`), carga: (p) => pedir('perfil', { quien: p.q, como_otro: !!p.como }), pinta: pintaPerfil, extra: (d) => (d.relacion === 'yo' ? '' : '<button class="icono-btn" data-accion="am-menu-persona" aria-label="Opciones">⋮</button>') },
    lista: { titulo: (p) => (p.u ? `@${p.u}` : 'Tu gente'), libre: true, carga: async (p) => { const mia = p.q === casa?.cuenta?.id; const [l, sol] = await Promise.all([pedir('lista', { quien: p.q, cual: p.k }), mia ? pedir('solicitudes') : []]); return { l, sol, mia }; },
      pinta: (p, d) => `<div class="segmentos">${[['seguidores', 'Seguidores'], ['siguiendo', 'Siguiendo']].map(([k, t]) => `<button class="${p.k === k ? 'activo' : ''}" data-accion="am-cual" data-k="${k}">${t}</button>`).join('')}</div>
        ${!d ? `<div class="vacio">${p.k === 'seguidores' ? 'Aún no te sigue nadie.' : 'Aún no sigues a nadie.'}<br>Las cuentas de RIRMix todavía no están encendidas.</div>` : `${p.k === 'seguidores' && d.sol.length ? `<div class="marco"><h3>${plural(d.sol.length, 'solicitud', 'solicitudes')}</h3>${d.sol.map((g) => `<div>${persona(g, g.comunes ? `${plural(g.comunes, 'amigo', 'amigos')} en común` : '')}<div class="fx"><button class="principal crece" data-accion="am-responder" data-id="${esc(g.id)}" data-si="1">Aceptar</button><button class="crece" data-accion="am-responder" data-id="${esc(g.id)}">Rechazar</button></div></div>`).join('')}</div>` : ''}
          ${d.l.map((g) => persona(g, '', botonSeguir(g))).join('') || `<div class="vacio">${p.k === 'seguidores' ? 'Todavía no hay seguidores.' : 'Todavía no sigue a nadie.'}</div>`}`}` },
    avisos: { titulo: () => 'Avisos', carga: async () => { const l = await pedir('avisos_leer'); if (casa?.cuenta) casa.cuenta.avisos = 0; return l; }, pinta: (p, d) => {
      // Los discos de un mismo entreno llegan juntos en una sola línea.
      const l = []; for (const a of d) { const j = a.tipo === 'disco' && l.find((b) => b.tipo === 'disco' && b.pub === a.pub); if (j) j.mas = (j.mas || 0) + 1; else l.push({ ...a }); }
      const txt = (a) => ({ sigue: 'ha empezado a seguirte', solicitud: 'quiere seguirte', aceptado: 'ha aceptado tu solicitud', disco: `${a.mas ? `y ${plural(a.mas, 'persona más', 'personas más')} han` : 'ha'} puesto un disco en ${esc(a.entreno || 'tu entreno')}`, comentario: `ha comentado: «${esc(a.texto || '')}»`, reto: 'te propone un reto en grupo', animo: 'te anima a poner tu próximo disco' }[a.tipo]);
      const attr = (a) => (a.tipo === 'solicitud' ? `data-accion="am-lista" data-q="${esc(casa.cuenta.id)}" data-k="seguidores"` : a.pub ? `data-accion="am-entreno" data-id="${esc(a.pub)}"` : ['reto', 'animo'].includes(a.tipo) ? 'data-accion="am-abrir" data-v="reto"' : quien(a.de));
      return l.map((a) => `<button class="fx lin am-fila${a.leido ? '' : ' nuevo'}" ${attr(a)}>${avatar(a.de, 44)}<span class="g1"><span><b>${esc(a.de.usuario)}</b> ${txt(a)}</span><small>${cuando(a.cuando)}</small></span><span class="tenue">›</span></button>`).join('') || '<div class="vacio">No tienes avisos.</div>'; } },
    bloqueados: { titulo: () => 'Personas bloqueadas', carga: () => pedir('bloqueados'), pinta: (p, d) => d.map((g) => `<div class="fx lin">${avatar(g, 42)}<span class="g1"><b>${esc(g.usuario)}</b><small>${esc(g.nombre)}</small></span><button class="mini" data-accion="am-desbloquear" data-id="${esc(g.id)}">Desbloquear</button></div>`).join('') || '<div class="vacio">No has bloqueado a nadie.</div>' },
    publicar: { titulo: () => 'Publicar', pinta: (p) => { if (!p.listo) { p.listo = true; pub = { ...nuevoPub(), ver: 'cuenta' }; } return `<h2 class="am-frase">${esc(p.h.nombre)}</h2><p class="tenue">${x.fechaCorta(p.h.fecha)}</p>${panelPublicar()}${pub.ver === 'yo' ? '' : '<button class="principal ancho am-sep-ch" data-accion="am-publicar-fin">Publicar</button>'}`; } },
    codigo: { titulo: () => 'Tu código', pinta: pintaCodigo },
    ajustes: { titulo: () => AJ.ajustes, pinta: pintaAjustes },
    privacidad: { titulo: () => AJ.privacidad, pinta: pintaPrivacidad },
    alTerminar: { titulo: () => AJ.alTerminar, pinta: () => `<p class="tenue">Es lo que sale marcado cuando acabas. En cada entreno puedes elegir otra cosa, y nada se publica hasta que tocas el botón.</p>${[['cuenta', publicoTxt(), misAjustes().publica ? 'Porque tu cuenta es pública' : 'Porque tu cuenta es privada'], ['yo', 'Solo yo', 'Lo guardas y, si quieres, lo publicas a mano']].map(([k, t, s]) => `<button class="op${alPublicar() === k ? ' on' : ''}" role="radio" aria-checked="${alPublicar() === k}" data-accion="am-al-terminar" data-k="${k}"><i class="ra${alPublicar() === k ? ' on' : ''}"></i><span class="g1"><b>${t}</b><small>${s}</small></span></button>`).join('')}` },
    avisosAj: { titulo: () => AJ.avisosAj, pinta: () => { const c = misAjustes(); return `<p class="tenue">Salen en la campana de Amigos. Nunca mientras entrenas.</p>${inter('av_discos', 'Discos', 'Cuando alguien pone un disco en tu entreno', c.av_discos)}${inter('av_comentarios', 'Comentarios', '', c.av_comentarios)}${inter('av_seguidores', 'Seguidores nuevos', 'Las solicitudes llegan siempre', c.av_seguidores)}${inter('av_retos', 'Retos y ánimos', '', c.av_retos)}`; } },
    ...Object.fromEntries(Object.entries(x.ajustes).map(([k, v]) => [k, { titulo: () => v.titulo, pinta: v.pinta }])),
  };

  // ---------- Acciones ----------
  const cambiarPub = (id, f) => { for (const l of [casa?.feed, ...pila.map((p) => p.d?.entrenos)]) l?.filter((p) => p.id === id).forEach(f); pila.filter((p) => p.v === 'entreno' && p.id === id && p.d).forEach((p) => f(p.d)); };
  const todo = () => { repintar(); refrescar(); };
  const intentar = async (f) => { try { return await f(); } catch (e) { fallo(e); } };
  async function ajustar(datos) {
    if (!activo()) { social().ajustes = { ...(social().ajustes || {}), ...datos }; x.guardar(); return refrescar(); }
    const antes = { ...casa.cuenta }; Object.assign(casa.cuenta, datos); refrescar();
    try { Object.assign(casa.cuenta, await pedir('ajustar', { datos })); if (!ejemplo) { social().ajustes = Object.fromEntries(Object.keys(AJUSTES).map((k) => [k, casa.cuenta[k]])); x.guardar(); } if (pila.at(-1)?.v === 'clasificacion') cargar(false); else refrescar(); }
    catch (e) { Object.assign(casa.cuenta, antes); refrescar(); fallo(e); }
  }
  const menu = (t, l, nota = '') => x.abrirHoja(`<p class="rueda-titulo">${t}</p><div class="menu-hoja">${l.map(([a, txt, malo]) => `<button ${a}${malo ? ' class="peligro-texto"' : ''}>${txt}</button>`).join('')}</div>${nota ? `<p class="tenue am-chica">${nota}</p>` : ''}`);
  const denuncia = (que, id) => menu('¿Qué pasa?', [['acoso', 'Acoso o insultos'], ['inapropiado', 'Contenido inapropiado'], ['peligroso', 'Consejos peligrosos'], ['suplantacion', 'Se hace pasar por otro'], ['spam', 'Spam'], ['otro', 'Otra cosa']].map(([k, t]) => [`data-accion="am-denunciar" data-que="${que}" data-id="${esc(id)}" data-m="${k}"`, t]), 'No le diremos que has sido tú.');
  const recargarTodo = () => { cargarCasa(); if (pila.length && VISTAS[pila.at(-1).v].carga) cargar(false); };
  const encontrar = (id) => casa?.feed?.find((p) => p.id === id) || pila.map((p) => (p.v === 'entreno' && p.id === id ? p.d : p.d?.entrenos?.find((q) => q.id === id))).find(Boolean);
  const A = {
    zona: (d) => { if (zona === d.z) { scrollTo({ top: 0, behavior: 'smooth' }); return; } zona = d.z; x.pintar(); scrollTo(0, 0); if (zona === 'amigos' && fuente()) { if (!casa?.feed) cargarCasa(); else mirarNuevos(); } },
    abrir: (d) => abrir(d.v), volver, reintentar: () => cargar(true), recargar: () => { scrollTo(0, 0); cargarCasa(); },
    'ver-ejemplo': async () => {
      const { crearEjemplo } = await import('./social-ejemplo.js'), H = x.estado.historial, uso = {};
      for (const h of H.slice(-60)) for (const e of h.ejercicios) if (esDePeso(e.id)) { const m = Math.max(...e.series.map((s) => num(s.peso))); if (m > 0) { (uso[e.id] ||= { id: e.id, n: 0, peso: m }).n++; } }
      ejemplo = crearEjemplo({ ejercicio: x.ejercicio, misEjercicios: Object.values(uso).sort((a, b) => b.n - a.n), diasMios: (a, b) => new Set(H.map((h) => h.fecha).filter((f) => f >= a && f <= b)).size, meta: num(x.estado.perfil?.diasSemana) || 3, iso: x.iso, perfil: x.estado.perfil || {} });
      casa = null; pila = []; zona = 'amigos'; prefEjemplo = {}; await cargarCasa(); scrollTo(0, 0);
    },
    'salir-ejemplo': () => { ejemplo = null; casa = null; pub = null; pila = []; if (servidor) cargarCasa(); x.cerrarCapa(); scrollTo(0, 0); },
    encender: () => intentar(async () => { if (!x.estado.perfil?.usuario) { x.destello(ERRORES.falta_usuario); return x.editarPerfil(); } await x.sincronizar?.(); await pedir('ajustar', { datos: { ...AJUSTES, ...social().ajustes } }); await cargarCasa(); }),
    perfil: (d) => abrir('perfil', { q: d.q }), entreno: (d) => { const p = abrir('entreno', { id: d.id }); if (d.com) p.then(() => $('#am-coms')?.scrollIntoView({ block: 'center' })); },
    lista: (d) => abrir('lista', { q: d.q, u: d.u, k: d.k }), cual: (d) => { const p = pila.at(-1); p.k = d.k; p.d = undefined; p.y = 0; cargar(true); },
    'como-me-ven': () => { if (!activo()) { x.destello('Podrás verlo cuando se enciendan las cuentas. En Amigos tienes un ejemplo.'); return; } abrir('perfil', { q: casa.cuenta.usuario, como: true }); },
    disco: (d) => intentar(async () => { const poner = !d.mio, f = (si) => (p) => { if (p.mio !== si) { p.mio = si; p.discos += si ? 1 : -1; } }; cambiarPub(d.id, f(poner)); navigator.vibrate?.(12); todo();
      try { const r = await pedir('disco', { pub: d.id, poner }); cambiarPub(d.id, (p) => Object.assign(p, r)); } catch (e) { cambiarPub(d.id, f(!poner)); throw e; } finally { todo(); } }),
    comentar: () => intentar(async () => { const i = $('#am-comentario'), t = i.value.trim(), p = pila.at(-1); if (!t) return i.focus(); i.disabled = true; try { p.d = await pedir('comentar', { pub: p.id, texto: t }); i.value = ''; cambiarPub(p.id, (q) => { q.comentarios = p.d.comentarios; q.ultimo = p.d.ultimo; }); } finally { i.disabled = false; } todo(); }),
    'menu-com': (d) => menu('Comentario', [...(d.b ? [[`data-accion="am-borrar-com" data-id="${esc(d.id)}"`, 'Borrar', 1]] : []), ...(d.mio ? [] : [[`data-accion="am-denuncia" data-que="comentario" data-id="${esc(d.id)}"`, 'Denunciar', 1]])]),
    'borrar-com': (d) => { x.cerrarHoja(); intentar(async () => { await pedir('borrar_comentario', { comentario: d.id }); cargar(false); }); },
    'menu-pub': (d) => { const p = encontrar(d.id); if (!p) return; menu(esc(p.contenido.nombre), soyYo(p.autor) ? [[`data-accion="am-despublicar" data-id="${esc(d.id)}"`, 'Dejar de publicarlo', 1]] : [[`data-accion="am-copiar" data-id="${esc(d.id)}"`, 'Guardar como rutina'], [`data-accion="am-silenciar" data-id="${esc(p.autor.id)}" data-si="1"`, `Silenciar a ${esc(p.autor.usuario)}`], [`data-accion="am-denuncia" data-que="entreno" data-id="${esc(d.id)}"`, 'Denunciar', 1]], soyYo(p.autor) ? 'Se queda en tu historial.' : ''); },
    'menu-persona': () => { const d = pila.at(-1).d, id = esc(d.id); menu(`@${esc(d.usuario)}`, [...(d.relacion === 'siguiendo' ? [[`data-accion="am-silenciar" data-id="${id}" data-si="${d.silenciado ? '' : 1}"`, d.silenciado ? 'Dejar de silenciar' : 'Silenciar: seguir sin ver sus entrenos'], [`data-accion="am-seguir" data-id="${id}" data-r="siguiendo" data-ya="1"`, 'Dejar de seguir']] : []), ...(d.me_sigue ? [[`data-accion="am-responder" data-id="${id}"`, 'Quitar de mis seguidores']] : []), [`data-accion="am-denuncia" data-que="persona" data-id="${id}"`, 'Denunciar', 1], [`data-accion="am-bloquear" data-id="${id}"`, 'Bloquear', 1]], 'Si bloqueas a alguien, ninguno ve nada del otro y no le avisamos.'); },
    denuncia: (d) => denuncia(d.que, d.id), denunciar: (d) => { x.cerrarHoja(); intentar(async () => { await pedir('denunciar', { que: d.que, cual: d.id, motivo: d.m }); x.destello('Gracias. Lo revisaremos.'); }); },
    silenciar: (d) => { x.cerrarHoja(); intentar(async () => { await pedir('silenciar', { quien: d.id, si: !!d.si }); x.destello(d.si ? 'Silenciado. Lo cambias en su perfil.' : 'Volverás a ver sus entrenos.'); recargarTodo(); }); },
    bloquear: async (d) => { x.cerrarHoja(); if (!await preguntar({ titulo: '¿Bloquear?', texto: 'Ninguno verá nada del otro.', si: 'Bloquear' })) return; intentar(async () => { await pedir('bloquear', { quien: d.id, si: true }); casa.feed = casa.feed.filter((p) => p.autor.id !== d.id); pila = pila.filter((p) => p.d?.id !== d.id && p.d?.autor?.id !== d.id); if (pila.length) cargar(true); else x.cerrarCapa(); cargarCasa(); x.destello('Bloqueado'); }); },
    desbloquear: (d) => intentar(async () => { await pedir('bloquear', { quien: d.id, si: false }); cargar(false); }),
    seguir: (d, b) => { const sigue = d.r !== 'ninguna'; if (sigue && !d.ya) return menu(d.r === 'solicitado' ? '¿Quitar la solicitud?' : '¿Dejar de seguir?', [[`data-accion="am-seguir" data-id="${esc(d.id)}" data-r="${d.r}" data-ya="1"`, d.r === 'solicitado' ? 'Quitar la solicitud' : 'Dejar de seguir', 1]]);
      x.cerrarHoja(); if (b) b.disabled = true; intentar(async () => { try { await pedir(sigue ? 'dejar' : 'seguir', { quien: d.id }); recargarTodo(); } finally { if (b) b.disabled = false; } }); },
    responder: (d) => { x.cerrarHoja(); intentar(async () => { await pedir('responder', { quien: d.id, aceptar: !!d.si }); recargarTodo(); }); },
    despublicar: (d) => { x.cerrarHoja(); intentar(async () => { await pedir('despublicar', { pub: d.id }); if (pila.at(-1)?.v === 'entreno') volver(); recargarTodo(); x.destello('Ya no está publicado'); }); },
    copiar: (d) => { x.cerrarHoja(); const p = d.id ? encontrar(d.id) : pila.at(-1).d, ids = p.contenido.ejercicios.map((e) => e.id).filter(deApp); if (!ids.length) return x.destello('Sus ejercicios no están en tu catálogo.'); if (ejemplo) return x.destello('Es un ejemplo: aquí no se guarda nada.'); if (x.nuevaRutina(p.contenido.nombre, ids)) x.destello(`Guardada en Rutinas${ids.length < p.contenido.ejercicios.length ? ', sin sus ejercicios propios' : ''}`); },
    'ver-ej': (d) => { pila.at(-1).y = $('#capa').scrollTop; x.abrirEjercicio(d.id, { volver: volverAqui }); },
    compararme: (d) => { const s = pref(); if (s.comparar !== 'todos' && !s.comparar?.includes(d.id)) s.comparar = [...(s.comparar || []), d.id]; x.guardar(); abrir('comparar', { solo: d.id }); },
    solo: (d) => { const p = pila.at(-1); p.solo = p.solo === d.id ? null : d.id; mostrar(false); },
    todos: () => { const p = pila.at(-1), t = p.d.gente.every((g) => p.sel.has(g.id)); p.sel = new Set(t ? [] : p.d.gente.map((g) => g.id)); mostrar(false); },
    marcar: (d) => { const { sel } = pila.at(-1); if (!sel.delete(d.id)) sel.add(d.id); mostrar(false); },
    'guardar-elegidos': () => { const p = pila.at(-1); pref().comparar = p.d.gente.every((g) => p.sel.has(g.id)) ? 'todos' : p.d.gente.filter((g) => p.sel.has(g.id)).map((g) => g.id); x.guardar(); if (pila.length > 1) pila.at(-2).solo = null; volver(); },
    ejercicio: (d) => abrir('ejercicio', { id: d.id, solo: d.solo || null }), tab: (d) => { pila.at(-1).tab = d.t; mostrar(false); },
    periodo: (d) => { pref().periodo = Number(d.d); x.guardar(); cargar(false); },
    'crear-reto': () => intentar(async () => { const p = pila.at(-1); await pedir('crear_reto', { con: [...p.sel] }); volver(); }),
    'resp-reto': (d) => intentar(async () => { await pedir('responder_reto', { reto: d.id, entrar: !!d.si }); if (d.si) cargar(false); else volver(); }),
    'dejar-reto': async (d) => { if (await preguntar(d.mio ? { titulo: '¿Terminar el reto?', texto: 'Se acaba para todos.', si: 'Terminar' } : { titulo: '¿Salir del reto?', si: 'Salir' })) A['resp-reto']({ id: d.id }); },
    animar: (d) => intentar(async () => { const p = pila.at(-1); await pedir('animar', { reto: d.reto, quien: d.id }); (p.animados ||= []).push(d.id); mostrar(false); }),
    compartir: async () => { const url = enlaceMio(); try { if (navigator.share) await navigator.share({ title: 'RIRMix', text: `Sígueme en RIRMix: @${x.estado.perfil.usuario}`, url }); else { await navigator.clipboard.writeText(url); x.destello('Enlace copiado'); } } catch { /* cancelado */ } },
    ajuste: (d) => ajustar({ [d.k]: !misAjustes()[d.k] }), publica: (d) => { if (!!d.v !== misAjustes().publica) ajustar({ publica: !!d.v }); },
    'al-terminar': (d) => { social().alTerminar = d.k; x.guardar(); mostrar(false); },
    'borrar-publicado': async () => { if (await preguntar({ titulo: '¿Borrar todo lo publicado?', texto: 'Se borran tus entrenos publicados y tus comentarios. Tu historial no se toca.', si: 'Borrar' })) intentar(async () => { await pedir('despublicar_todo'); recargarTodo(); refrescar(); x.destello('Borrado'); }); },
    apagar: async () => { if (await preguntar({ titulo: '¿Salir de Amigos?', texto: 'Se borran tus publicaciones, seguidores y comentarios. Tus entrenos se quedan.', si: 'Salir' })) intentar(async () => { await pedir('apagar'); casa = null; await cargarCasa(); refrescar(); }); },
    ver: (d) => { pub.ver = d.k; repintarPub(); }, ensena: () => { pub.abierto = !pub.abierto; }, 'op-pub': (d) => { pub[d.k] = !pub[d.k]; pub.abierto = true; repintarPub(); },
    'publicar-fin': (d, b) => intentar(async () => { b.disabled = true; try { const p = pila.at(-1), suelto = p?.v === 'publicar', { h, records } = suelto ? { h: p.h, records: [] } : x.fin(), bien = await publicar(h, records); x.destello(bien ? 'Entreno publicado' : 'Se publicará cuando haya conexión'); zona = 'amigos'; pub = null; if (suelto) x.irInicio(); else x.cerrarFin(); scrollTo(0, 0); cargarCasa(); } finally { b.disabled = false; } }),
  };
  document.addEventListener('input', (ev) => {
    if (ev.target.id === 'am-frase') pub.texto = ev.target.value;
    if (ev.target.id === 'am-buscar') { const p = pila.at(-1); p.q = ev.target.value; clearTimeout(p.t); p.t = setTimeout(() => { if (pila.at(-1) === p) cargar(false); }, 250); }
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'am-comentario') A.comentar(); });

  // Enlace …/#@usuario (el de los códigos QR).
  function enlace() { const m = /^#@([a-z0-9._]{3,20})$/.exec(location.hash); if (!m) return; history.replaceState(history.state, '', location.pathname + location.search); if (servidor) { pila = []; abrir('perfil', { q: m[1] }); } else x.destello(`Podrás seguir a @${m[1]} cuando se enciendan las cuentas.`); }

  return {
    selector, vista, perfil, fin, refrescar, enlace, enAmigos: () => zona === 'amigos',
    abrir: (v, d) => { pila = []; return abrir(v, d); },
    // Se llama al cerrar la capa por cualquier otro sitio.
    cerrada: () => { pila = []; }, abierta: () => pila.length > 0, volverAqui, activo, olvidarPub: () => { pub = null; },
    accion: (nombre, d, b) => { if (!nombre.startsWith('am-')) return false; if (['am-abrir', 'am-perfil', 'am-lista', 'am-entreno', 'am-como-me-ven', 'am-ejercicio', 'am-compararme'].includes(nombre) && !$('#capa .am')) pila = []; A[nombre.slice(3)]?.(d, b); return true; },
    // Al encender las cuentas: conectar((nombre, datos) => api.rpc(`am_${nombre}`, datos)).
    conectar: (f) => { servidor = f; ejemplo = null; casa = null; if (f) cargarCasa(); else repintar(); },
  };
}
