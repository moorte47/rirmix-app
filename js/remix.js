// Pantallas del plan REMIX: análisis, prueba de 4 semanas, etapas, informes y la pantalla donde se presenta el plan.
// Los cálculos están en analisis.js. app.js le pasa sus utilidades en `x` (el estado y el motor se leen siempre de ahí).

export function crearRemix(x) {
  const { esc, kg, num, vacio, plural, T, ico, cabecera, fechaCorta, hoy, iso, diasEntre, ejercicio, nombreEj, anim, seriesZonas, barraZonas, svgCalor,
    NOMBRE_ZONA, SERIES_ZONA_LLENA, MEDALLA, datosMes, recordsEntre, causasEstancamiento, cumpleCausa, resumenRIR, esRemix, pasado } = x;
  const H = () => x.estado.historial;
  const SELLO = `<span class="sello-remix">${ico('estrella')} REMIX</span>`;
  const sinDatos = (t) => `<p class="tenue sin-datos">${esc(t)}</p>`;
  const signo = (v, dec = 1) => { const r = Math.round(v * 10 ** dec) / 10 ** dec; return `${r > 0 ? '+' : ''}${kg(r)} %`; };
  const euros = (v) => `${v.toFixed(2).replace('.', ',')} €`;
  const masDias = (f, n) => { const d = new Date(`${f}T12:00`); d.setDate(d.getDate() + n); return iso(d); };
  const tarjeta = (titulo, cuerpo, extra = '', clase = '') => `<div class="tarjeta con-titulo remix-card${clase}"${extra}><h3 class="titulo-rojo">${titulo}</h3>${cuerpo}</div>`;

  // ---------- Veredicto ----------
  const ESTADOS = { sube: ['Sube', '▲'], baja: ['Baja', '▼'], igual: ['Sin cambio claro', '＝'], faltan: ['Faltan datos', '…'] };
  const etiqueta = (e) => `<span class="ver-estado ${e}"><i aria-hidden="true">${ESTADOS[e][1]}</i> ${ESTADOS[e][0]}</span>`;
  const faltanTxt = (v) => (v.faltan ? `Te ${v.faltan === 1 ? 'falta 1 sesión' : `faltan ${v.faltan} sesiones`} de este ejercicio.` : 'Faltan unos días: hacen falta al menos 3 semanas.');
  function fraseVeredicto(v) {
    if (v.estado === 'faltan') return `${faltanTxt(v)} Con menos no se puede distinguir una mejora de un buen día.`;
    const sem = plural(Math.max(1, Math.round(v.semanas)), 'semana', 'semanas');
    if (v.estado === 'igual') return `En ${sem} no hay un cambio que supere tu variación normal. No significa que estés estancado: si mejoras poco a poco, puede tardar más en verse.`;
    return v.estado === 'sube' ? T(`Tu fuerza real sube alrededor de un ${kg(Math.round(v.pct * 10) / 10)} % en ${sem}. Es más que tu variación normal.`, `¡Estás progresando de verdad! Alrededor de un ${kg(Math.round(v.pct * 10) / 10)} % en ${sem} 💪`)
      : `Tu fuerza real baja alrededor de un ${kg(Math.round(-v.pct * 10) / 10)} % en ${sem}. Es más que tu variación normal.`;
  }
  // Puntos de cada sesión, la recta y la franja de variación normal.
  function graficaVeredicto(v) {
    const W = 340, A = 170, iz = 38, de = 12, ar = 12, ab = 26, ps = v.puntos;
    if (ps.length < 2) return '';
    const fr = v.recta ? [v.recta[0] * Math.exp(-v.banda), v.recta[0] * Math.exp(v.banda), v.recta[1] * Math.exp(-v.banda), v.recta[1] * Math.exp(v.banda)] : [];
    let lo = Math.min(...ps.map((p) => p.valor), ...fr), hi = Math.max(...ps.map((p) => p.valor), ...fr); const m = Math.max(1, (hi - lo) * 0.1); lo -= m; hi += m;
    const X = (s) => iz + (s / (v.semanas || 1)) * (W - iz - de), Y = (k) => ar + (1 - (k - lo) / (hi - lo)) * (A - ar - ab), f = (n) => n.toFixed(1);
    return `<svg class="graf-ver" viewBox="0 0 ${W} ${A}" role="img" aria-label="Fuerza real de cada sesión">
      ${[hi - m, lo + m].map((k) => `<text x="${iz - 6}" y="${f(Y(k) + 4)}" text-anchor="end">${kg(Math.round(k))}</text>`).join('')}
      ${v.recta ? `<polygon class="banda" points="${X(0)},${f(Y(fr[0]))} ${X(0)},${f(Y(fr[1]))} ${f(X(v.semanas))},${f(Y(fr[3]))} ${f(X(v.semanas))},${f(Y(fr[2]))}"/>
        <line class="recta ${v.estado}" x1="${X(0)}" y1="${f(Y(v.recta[0]))}" x2="${f(X(v.semanas))}" y2="${f(Y(v.recta[1]))}"/>` : ''}
      ${ps.map((p) => `<circle cx="${f(X(p.x))}" cy="${f(Y(p.valor))}" r="4"/>`).join('')}
      <text x="${iz}" y="${A - 6}">${fechaCorta(ps[0].fecha)}</text><text x="${W - de}" y="${A - 6}" text-anchor="end">${fechaCorta(ps.at(-1).fecha)}</text></svg>`;
  }
  const filaVeredicto = (v) => `<div class="ver-fila" data-accion="ver-veredicto" data-id="${esc(v.id)}" role="button">${anim(v.id)}<div class="crece"><b>${esc(nombreEj(v.id))}</b>
    <div class="ver-linea">${etiqueta(v.estado)}<small>${v.estado === 'faltan' ? faltanTxt(v).replace(' de este ejercicio.', '') : signo(v.pct)}</small></div></div><span class="flecha">›</span></div>`;

  // ---------- De dónde viene la mejora ----------
  function lecturaOrigen(o) {
    if (Math.abs(o.total) < 1) return Math.abs(o.rir) >= 2 && Math.abs(o.peso + o.reps) >= 2
      ? (o.rir < 0 ? 'Mueves más, pero apurando más cada serie. Tu fuerza real está casi igual.' : 'Mueves menos, pero te guardas más. Tu fuerza real está casi igual.')
      : 'Tu fuerza real está casi igual, así que no hay una mejora que repartir.';
    if (o.total < 0) return `Casi todo el cambio viene ${[['del peso', o.peso], ['de las repeticiones', o.reps], ['del RIR que apuntas', o.rir]].sort((a, b) => a[1] - b[1])[0][0]}.`;
    if (o.fragil) return 'Haces casi lo mismo y dices que te cuesta menos. Está por confirmar: compruébalo con «Comprobar mi RIR» dentro del entreno.';
    return `Casi toda viene ${[['del peso', o.peso], ['de las repeticiones', o.reps], ['de que te sobra más', o.rir]].sort((a, b) => b[1] - a[1])[0][0]}.`;
  }
  function barrasOrigen(o) {
    const partes = [['Peso', o.peso], ['Repeticiones', o.reps], ['RIR', o.rir]], tope = Math.max(3, ...partes.map(([, v]) => Math.abs(v)));
    return `<div class="origen">${partes.map(([t, v]) => `<div class="or-fila"><span>${t}</span><div class="or-pista"><i class="${v < 0 ? 'neg' : ''}" style="width:${(Math.abs(v) / tope) * 50}%"></i></div><b>${signo(v)}</b></div>`).join('')}
      <div class="or-fila or-total"><span>Total</span><div></div><b>${signo(o.total)}</b></div></div>`;
  }
  const cuerpoOrigen = (o) => `${barrasOrigen(o)}<p class="accion-txt">${lecturaOrigen(o)}</p>`;

  // ---------- Ficha de un ejercicio ----------
  let regalo = false; // el primer veredicto completo tras importar tu historial es gratis
  function vistaVeredicto(id) {
    const v = x.A.veredicto(H(), id), o = x.A.origenMejora(H(), id), p = pruebaActiva(), e = ejercicio(id);
    const c = x.A.caidaSeries(H(), id);
    return `${cabecera(nombreEj(id), regalo ? 'cerrar' : 'abrir-analisis', '‹')}
      ${regalo ? '<p class="tenue">Tu primer análisis REMIX, de regalo, con los entrenos que has traído.</p>' : ''}
      <div class="tarjeta fila est-cabeza">${anim(id)}<div class="crece">${etiqueta(v.estado)}<p class="tenue" style="margin:6px 0 0">${plural(v.n, 'sesión', 'sesiones')} en las últimas 8 semanas</p></div></div>
      ${tarjeta('¿Estás progresando?', `${graficaVeredicto(v)}<p>${fraseVeredicto(v)}</p>
        <p class="tenue nota">Cada punto es tu fuerza real media de un día: el peso que moverías a 10 repeticiones dejando 2.${v.recta ? ' La franja gris es tu variación normal.' : ''}</p>`)}
      ${tarjeta('De dónde viene el cambio', o ? `<p class="tenue">Tus primeras sesiones de estas 8 semanas frente a las últimas.</p>${cuerpoOrigen(o)}` : sinDatos(`Necesito al menos ${x.A.SESIONES_VEREDICTO} sesiones de este ejercicio.`))}
      ${c ? tarjeta('Caída entre series', cuerpoCaida(c)) : ''}
      ${regalo ? `<button class="principal ancho" data-accion="ver-planes">Ver todo lo que hace REMIX</button>` : `
      ${p?.ej === id ? tarjetaPrueba() : ['igual', 'baja'].includes(v.estado) && e ? `<div class="tarjeta con-titulo remix-card"><h3 class="titulo-rojo">¿Y ahora qué?</h3><p class="tenue">Mira las posibles causas y prueba un solo cambio durante 4 semanas. Al final te digo si ha funcionado.</p>
        <button class="principal ancho" data-accion="ver-causas" data-id="${esc(id)}">Ver causas y probar un cambio</button></div>` : ''}
      <button class="ancho" data-accion="ver-estancado" data-id="${esc(id)}">Ver mis series del último mes</button>`}`;
  }

  // ---------- Coste del progreso ----------
  const LECTURA_COSTE = {
    'mas-sube': 'Más series y más fuerza: el trabajo extra acompaña.', 'mas-no': 'Más series sin más fuerza: prueba a quitar 1 o 2.',
    'igual-sube': 'Progresas sin añadir series: no toques nada.', 'igual-no': 'Mismo trabajo y sin cambio: revisa esfuerzo, descanso o ejercicio.',
    'mas-baja': 'Más series y menos fuerza: puede que no te estés recuperando.', 'igual-baja': 'Mismo trabajo y menos fuerza: revisa esfuerzo, descanso y sueño.', 'menos-baja': 'Menos series y menos fuerza: quizá te falta trabajo.',
    'menos-sube': 'Menos series y más fuerza: vas mejor con menos.', 'menos-no': 'Menos series y sin subir: quizá te falta trabajo.' };
  const claveCoste = (c) => `${c.mas ? 'mas' : c.menos ? 'menos' : 'igual'}-${c.fuerza === 'igual' ? 'no' : c.fuerza}`;
  const datosCoste = (hasta) => x.A.costeProgreso(H(), (lista) => seriesZonas(0, lista), hasta);
  function cuerpoCoste(cs) {
    if (!cs.length) return sinDatos('Necesito unas 8 semanas: comparo tus últimas 4 con las 4 anteriores.');
    return `<p class="tenue">Últimas 4 semanas frente a las 4 anteriores: series efectivas por semana y fuerza real.</p>
      ${cs.slice(0, 6).map((c) => `<div class="coste"><div class="fila"><b class="crece">${esc(NOMBRE_ZONA[c.zona] || c.zona)}</b><span class="coste-series">${kg(Math.round(c.antes * 10) / 10)} → ${kg(Math.round(c.ahora * 10) / 10)} series</span>${etiqueta(c.fuerza)}</div>
        <p class="tenue">${LECTURA_COSTE[claveCoste(c)]}</p></div>`).join('')}
      <p class="tenue nota">Enseña dos cosas que pasan a la vez, no que una cause la otra. Dormir o comer peor también cuenta, y eso la app no lo sabe.</p>`;
  }

  // ---------- Caída entre series ----------
  function cuerpoCaida(c) {
    const tope = Math.max(...c.cap);
    return `<div class="escalones" aria-hidden="true">${c.cap.map((v) => `<i style="height:${Math.max(8, (v / tope) * 100)}%"><span>${kg(v)}</span></i>`).join('')}</div>
      <p>El ${fechaCorta(c.fecha)} perdiste ${plural(Math.round(c.caida), 'repetición', 'repeticiones')} de la primera a la última serie. Sueles perder ${kg(Math.round(c.normal * 10) / 10)}.</p>
      <p class="accion-txt">${c.estado === 'mas' ? 'Te hundiste más de lo normal: guárdate algo más en la primera o descansa un poco más.' : c.estado === 'menos' ? 'Aguantaste mejor de lo normal.' : 'Entra en tu caída normal.'}</p>
      <p class="tenue nota">Cada barra suma las repeticiones hechas y las que te quedaban. Se compara con ${plural(c.dias, 'día', 'días')} con las mismas series y un descanso parecido.</p>`;
  }
  function tarjetaCaida() {
    const ids = [...new Set([...H()].reverse().slice(0, 12).flatMap((h) => h.ejercicios.map((e) => e.id)))];
    const cs = ids.map((id) => x.A.caidaSeries(H(), id)).filter(Boolean).sort((a, b) => Math.abs(b.caida - b.normal) - Math.abs(a.caida - a.normal));
    return tarjeta('Caída entre series', cs.length ? `<p><b>${esc(nombreEj(cs[0].id))}</b></p>${cuerpoCaida(cs[0])}` : sinDatos('Necesito 4 días de un mismo ejercicio con 3 o más series al mismo peso.'));
  }

  // ---------- RIR calibrado ----------
  function tarjetaCalibrado() {
    const r = resumenRIR(), min = x.PRUEBAS_MIN;
    if (!r.n) return tarjeta('RIR calibrado', sinDatos('Haz la prueba «Comprobar mi RIR» en los 3 puntitos de un ejercicio, dentro del entreno. Con 5 pruebas corrijo tus sugerencias de peso.'));
    const grupos = r.grupos.filter((g) => g.n >= min);
    return tarjeta('RIR calibrado', `<p>${r.frase}</p>${r.grupos.map((g) => `<div class="ret-fila"><span class="crece">${esc(g.nombre)}</span><em>${plural(g.n, 'prueba', 'pruebas')}</em><b>${g.n < min ? `faltan ${min - g.n}` : g.sesgo ? `corrijo ${g.sesgo > 0 ? '+' : ''}${kg(Math.round(g.sesgo * 10) / 10)}` : 'sin corrección'}</b></div>`).join('')}
      <p class="tenue nota">${grupos.some((g) => g.sesgo) ? 'Tus sugerencias de peso ya cuentan con esta corrección.' : grupos.length ? 'Tu error es pequeño, así que no hace falta corregir nada.' : `Con ${min} pruebas del mismo tipo empiezo a corregir tus sugerencias.`} Los ejercicios compuestos y los de aislamiento van por separado, porque el error cambia.</p>`);
  }

  // ---------- Prueba de 4 semanas ----------
  const pruebaActiva = () => (x.estado.pruebas4 || []).find((p) => !p.cerrada) || null;
  const cumplimiento = (p, r) => { const cs = r.durante.map((s) => cumpleCausa(p, s, r)).filter((v) => v != null); return cs.length ? { si: cs.filter(Boolean).length, n: cs.length } : null; };
  function lecturaPrueba(r, c) {
    if (c && c.si / c.n < 0.7) return ['No se puede saber', `Solo hiciste el cambio en ${c.si} de ${c.n} sesiones. Si te interesa, repítela.`];
    if (r.estado === 'faltan') return ['Faltan datos', 'Hacen falta al menos 2 sesiones antes de la prueba y 2 en sus últimas dos semanas.'];
    return { sube: ['Parece que funciona', `Tu fuerza real ha subido un ${signo(r.pct).replace('+', '')}, más que tu variación normal. Quédate con el cambio.`],
      baja: ['No te ha ido bien', `Tu fuerza real ha bajado un ${signo(r.pct).replace('-', '')}. Vuelve a lo de antes.`],
      igual: ['Sin diferencia clara', 'El cambio no se nota por encima de tu variación normal. Quédate con lo que te resulte más cómodo o prueba otra cosa.'] }[r.estado];
  }
  function tarjetaPrueba() {
    const p = pruebaActiva(); if (!p) return '';
    const r = x.A.resultadoPrueba(H(), p), dia = diasEntre(p.inicio, hoy()), fin = dia >= 28, c = cumplimiento(p, r);
    const sem = Math.min(4, Math.floor(dia / 7) + 1), l = fin ? lecturaPrueba(r, c) : null;
    return `<div class="tarjeta con-titulo remix-card prueba4"><h3 class="titulo-rojo">Prueba de 4 semanas</h3>
      <p><b>${esc(nombreEj(p.ej))}</b><br>${esc(p.a)}</p>
      <div class="semanas4" aria-label="Semana ${sem} de 4">${[1, 2, 3, 4].map((k) => `<i class="${fin || k < sem ? 'hecha' : k === sem ? 'ahora' : ''}"><span>${k}</span></i>`).join('')}</div>
      ${fin ? `<p class="prueba-res"><b>${l[0]}</b></p><p>${l[1]}</p>` : `<p class="tenue">Semana ${sem} de 4. Termina el ${fechaCorta(masDias(p.inicio, 28))}. No cambies nada más en este ejercicio, para saber qué ha funcionado.</p>`}
      ${c ? `<p class="tenue">Cambio hecho en ${c.si} de ${c.n} sesiones.</p>` : r.durante.length ? '<p class="tenue">Este cambio no lo puedo comprobar con tus series: depende de ti.</p>' : ''}
      ${fin ? '<p class="tenue nota">Es una pista, no una demostración: en 4 semanas pueden cambiar más cosas.</p>' : ''}
      <button class="${fin ? 'principal ' : ''}ancho" data-accion="${fin ? 'cerrar-prueba4' : 'dejar-prueba4'}">${fin ? 'Guardar resultado' : 'Dejar la prueba'}</button></div>`;
  }
  function empezarPrueba(ej, causa) {
    const media = (f) => { const xs = causasEstancamiento(ej).ses.map(f); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0; };
    x.estado.pruebas4 = [...(x.estado.pruebas4 || []), { ej, k: causa.k, t: causa.t, a: causa.a, inicio: hoy(), fin: masDias(hoy(), 27),
      base: { series: media((s) => s.series.length), reps: media((s) => s.series.reduce((n, y) => n + num(y.reps), 0) / s.series.length) } }].slice(-20);
  }
  function cerrarPrueba(guardarla) {
    const p = pruebaActiva(); if (!p) return;
    if (!guardarla) { x.estado.pruebas4 = x.estado.pruebas4.filter((y) => y !== p); return; }
    const r = x.A.resultadoPrueba(H(), p); p.resultado = lecturaPrueba(r, cumplimiento(p, r))[0]; p.cerrada = hoy();
  }
  function pruebasHechas() {
    const l = (x.estado.pruebas4 || []).filter((p) => p.cerrada).reverse();
    return l.length ? tarjeta('Tus pruebas anteriores', l.slice(0, 5).map((p) => `<div class="est-fila"><b>${esc(nombreEj(p.ej))}: ${esc(p.resultado || '')}</b><p class="tenue">${esc(p.a)} · ${fechaCorta(p.inicio)}</p></div>`).join('')) : '';
  }

  // ---------- Etapas ----------
  let etapas = null;
  function vistaEtapas() {
    etapas ||= { a1: masDias(hoy(), -55), a2: masDias(hoy(), -28), b1: masDias(hoy(), -27), b2: hoy() };
    const bien = etapas.a1 <= etapas.a2 && etapas.b1 <= etapas.b2, r = bien ? x.A.compararEtapas(H(), [etapas.a1, etapas.a2], [etapas.b1, etapas.b2]) : null;
    const dia = (k, t) => `<label>${t}<input type="date" data-etapa="${k}" value="${etapas[k]}" max="${hoy()}"></label>`;
    const fila = (t, a, b) => `<div class="comp-fila"><span>${t}</span><b>${kg(Math.round(a * 10) / 10)}</b><span class="flecha">→</span><b>${kg(Math.round(b * 10) / 10)}</b></div>`;
    return `${cabecera('Comparar etapas', 'abrir-analisis', '‹')}
      <p class="tenue">Elige dos épocas, por ejemplo volumen y definición, y mira qué cambió.</p>
      <div class="tarjeta"><h3>Antes</h3><div class="fila fechas-etapa">${dia('a1', 'Desde')}${dia('a2', 'Hasta')}</div>
        <h3 style="margin-top:14px">Después</h3><div class="fila fechas-etapa">${dia('b1', 'Desde')}${dia('b2', 'Hasta')}</div></div>
      ${!bien ? sinDatos('Revisa las fechas: el final no puede ir antes que el principio.') : !r.a.entrenos || !r.b.entrenos ? sinDatos(`No hay entrenos en ${!r.a.entrenos ? 'la primera' : 'la segunda'} etapa.`) : `
      ${tarjeta('Tu trabajo', `<div class="comp">${fila('Entrenos por semana', r.a.entrenosSemana, r.b.entrenosSemana)}${fila('Series efectivas por semana', r.a.efectivasSemana, r.b.efectivasSemana)}</div>`)}
      ${tarjeta('Tu esfuerzo', `${r.a.zonas.total ? `<p class="tenue">Antes</p>${barraZonas(r.a.zonas)}` : ''}${r.b.zonas.total ? `<p class="tenue">Después</p>${barraZonas(r.b.zonas)}` : ''}`)}
      ${tarjeta('Tu fuerza real', r.ejercicios.length ? r.ejercicios.slice(0, 10).map((e) => `<div class="coste"><div class="fila"><b class="crece">${esc(nombreEj(e.id))}</b>${etiqueta(e.estado)}</div><p class="tenue">${kg(Math.round(e.antes * 2) / 2)} → ${kg(Math.round(e.ahora * 2) / 2)} kg (${signo((e.ahora / e.antes - 1) * 100)})</p></div>`).join('') : sinDatos('No hay ningún ejercicio con 2 sesiones o más en las dos etapas.'))}`}`;
  }

  // ---------- Pantalla de análisis ----------
  function vistaAnalisis() {
    const vs = x.A.veredictos(H()), con = vs.filter((v) => v.estado !== 'faltan'), sin = vs.filter((v) => v.estado === 'faltan').sort((a, b) => a.faltan - b.faltan);
    const viejos = H().some((h) => !h.importado && h.fecha < x.A.RIR_FIABLE_DESDE), q = pasado.diasPrueba();
    return `${cabecera('Análisis REMIX', 'cerrar', '‹')}
      ${q != null ? `<button class="aviso-prueba" data-accion="ver-planes">${q === 1 ? 'Hoy es el último día de tu prueba' : `Te quedan ${q} días de prueba`} ›</button>` : ''}
      ${tarjetaPrueba()}
      ${tarjeta('¿Estás progresando?', `<p class="tenue">Tendencia de 8 semanas en cada ejercicio. Toca uno para ver de dónde viene el cambio y qué probar.</p>
        ${con.map(filaVeredicto).join('')}${sin.slice(0, con.length ? 4 : 6).map(filaVeredicto).join('')}${vs.length ? '' : sinDatos('Entrena y apunta el RIR: con 6 sesiones de un ejercicio sale tu primer veredicto.')}
        ${viejos ? `<p class="tenue nota">Solo cuento entrenos desde el ${fechaCorta(x.A.RIR_FIABLE_DESDE)}. Antes la app podía rellenar el RIR sola y no sería fiable.</p>` : ''}`, '', ' con-marco')}
      ${tarjeta('Lo que te cuesta progresar', cuerpoCoste(datosCoste()))}
      ${tarjetaCaida()}${tarjetaCalibrado()}${pruebasHechas()}
      <button class="tarjeta fila tocable ancho informe-entrada" data-accion="etapas"><span class="crece"><b>Comparar etapas</b><br><span class="tenue">Dos épocas de tu entrenamiento, cara a cara</span></span><span>›</span></button>
      <button class="tarjeta fila tocable ancho informe-entrada" data-accion="abrir-informe-mes"><span class="crece"><b>Informe mensual</b><br><span class="tenue">Qué sube, qué cuesta y qué probar</span></span><span>›</span></button>`;
  }
  function tarjetaPerfil() {
    const vs = esRemix() ? x.A.veredictos(H()).filter((v) => v.estado !== 'faltan') : [], n = (e) => vs.filter((v) => v.estado === e).length;
    return `<div class="tarjeta con-titulo remix-entrada tocable" data-accion="abrir-analisis" role="button">
      <h3 class="titulo-rojo">Análisis ${SELLO} <span class="ir">Ver ›</span></h3>
      <p class="tenue" style="margin:0">${!esRemix() ? 'Descubre si progresas de verdad, qué te cuesta y qué probar después.' : vs.length ? `${n('sube')} ${n('sube') === 1 ? 'ejercicio sube' : 'ejercicios suben'}, ${n('igual')} sin cambio claro y ${n('baja')} ${n('baja') === 1 ? 'baja' : 'bajan'}.` : 'Con 6 sesiones de un ejercicio sale tu primer veredicto.'}</p></div>`;
  }

  // ---------- Informe (mensual y fin de la prueba): 4 páginas ----------
  function vistaInforme({ desde, hasta, titulo, pre, cerrar, venta = false }) {
    const m = datosMes(desde, hasta), Hh = H().filter((h) => h.fecha <= hasta), rec = recordsEntre(desde, hasta);
    const ids = new Set(m.h.flatMap((h) => h.ejercicios.map((e) => e.id)));
    const vs = x.A.veredictos(Hh, hasta).filter((v) => ids.has(v.id)), con = vs.filter((v) => v.estado !== 'faltan');
    const sin = vs.filter((v) => v.estado === 'faltan' && v.n >= 2).sort((a, b) => b.n - a.n);
    const conOrigen = [...con.filter((v) => v.estado === 'sube'), ...con].map((v) => ({ v, o: x.A.origenMejora(Hh, v.id, hasta) })).find((y) => y.o);
    const zonas = seriesZonas(0, m.h), sem = Math.max(1, (diasEntre(desde, hasta) + 1) / 7), topZ = Object.entries(zonas).filter(([, r]) => r.directas).sort((a, b) => b[1].directas - a[1].directas);
    const esfuerzo = x.A.zonasRIR(m.h.flatMap((h) => h.ejercicios.flatMap((e) => e.series))), coste = datosCoste(hasta), parado = con.find((v) => v.estado !== 'sube');
    const causa = parado && causasEstancamiento(parado.id).causas[0];
    const pagina = (html, clase = '') => `<section class="inf-pag ${clase}">${html}</section>`;
    const nSube = con.filter((v) => v.estado === 'sube').length, filas = (l) => l.map((v) => `<div class="inf-fila"><span class="crece">${esc(nombreEj(v.id))}</span>${etiqueta(v.estado)}</div>`).join('');
    const pct0 = (k) => Math.round((esfuerzo[k] / Math.max(1, esfuerzo.total)) * 100);
    return `<div class="informe-mes"><div class="inf-cab"><button class="icono-btn" data-accion="${cerrar}" aria-label="Cerrar">✕</button><span>${SELLO}</span></div>
      ${pagina(`<p class="fin-pre">${esc(pre)}</p><h1 class="titulo-aura inf-titulo">${esc(titulo)}</h1>
        <div class="inf-cifras"><div><b>${m.entrenos}</b><span>Entrenos</span></div><div><b>${m.efectivas}</b><span>Series efectivas</span></div>
          <div><b>${m.minutos ? `${Math.floor(m.minutos / 60)}<small>h</small> ${m.minutos % 60}<small>m</small>` : '—'}</b><span>Entrenando</span></div><div><b>${rec.n}</b><span>Récords de peso</span></div></div>
        ${rec.lista.map((r) => `<div class="inf-fila">${MEDALLA}<span class="crece">${esc(nombreEj(r.id))}</span><b>${kg(r.de)} → ${kg(r.a)} kg</b></div>`).join('')}
        <p class="tenue inf-desliza">Desliza ↓</p>`, 'portada')}
      ${pagina(`<p class="fin-pre">¿Estás progresando?</p><h2>${con.length ? `${nSube} de ${con.length} ${con.length === 1 ? 'ejercicio sube' : 'ejercicios suben'}` : 'Tu veredicto está en camino'}</h2>
        ${con.length ? filas(con.slice(0, 6)) : `<p class="tenue">Para afirmar que progresas hacen falta 6 sesiones de un ejercicio. Prefiero decirte que aún no lo sé a darte una alegría falsa.</p>
          ${sin.slice(0, 5).map((v) => `<div class="inf-fila"><span class="crece">${esc(nombreEj(v.id))}</span><div class="mini-ses" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map((k) => `<i class="${k < v.n ? 'si' : ''}"></i>`).join('')}</div><b>${v.n < 6 ? `${v.n} de 6` : 'Faltan días'}</b></div>`).join('')}`}
        ${conOrigen ? `<div class="tarjeta"><p><b>De dónde viene: ${esc(nombreEj(conOrigen.v.id))}</b></p>${cuerpoOrigen(conOrigen.o)}</div>` : ''}`)}
      ${pagina(`<p class="fin-pre">Tu trabajo</p><h2>${topZ[0] ? `${esc(NOMBRE_ZONA[topZ[0][0]])}, el que más` : 'Sin series efectivas'}</h2>
        ${coste.length ? `<div class="tarjeta">${cuerpoCoste(coste.slice(0, 4))}</div>` : `<div class="mapa-musculos">${svgCalor(Object.fromEntries(topZ.map(([k, r]) => [k, r.directas / sem / SERIES_ZONA_LLENA])), 'Series efectivas por músculo')}</div>
          ${topZ.slice(0, 4).map(([k, r]) => `<div class="inf-fila"><span class="crece">${esc(NOMBRE_ZONA[k])}</span><b>${kg(Math.round((r.directas / sem) * 10) / 10)} series/semana</b></div>`).join('')}`}
        ${esfuerzo.total ? `<p class="tenue" style="margin:14px 0 4px">Lo cerca del fallo que has entrenado</p>${barraZonas(esfuerzo)}` : sinDatos('Apunta el RIR de tus series para ver tu esfuerzo.')}`)}
      ${pagina(`<p class="fin-pre">Qué probar ahora</p><h2>${causa ? esc(nombreEj(parado.id)) : T('Tu siguiente paso', 'A por ello')}</h2>
        ${causa ? `<p><b>${esc(causa.t)}.</b> ${esc(causa.d)}</p><p class="accion-txt">→ ${esc(causa.a)}</p><p class="tenue" style="margin-top:10px">Prueba solo ese cambio durante 4 semanas y REMIX te dirá si ha funcionado.</p>`
          : `<p>${!esfuerzo.total ? 'Apunta el RIR de cada serie. Es lo que permite saber si progresas o si solo aprietas más.' : pct0('z0') >= 50 ? `El ${pct0('z0')} % de tus series fueron al fallo. Deja 1 o 2 repeticiones en las primeras series y llega más fresco a las últimas.` : pct0('z4') >= 40 ? `En el ${pct0('z4')} % de tus series te sobraban 4 o más. Acércate a RIR 1-2.` : 'Repite los mismos ejercicios las próximas semanas: cuando lleves 6 sesiones, sabrás si subes de verdad.'}</p>`}
        ${venta ? cierreVenta() : `${causa && esRemix() && !pruebaActiva() ? `<button class="principal ancho" data-accion="ver-causas" data-id="${esc(parado.id)}">Empezar la prueba de 4 semanas</button>` : ''}<button class="${causa ? '' : 'principal '}ancho" data-accion="${cerrar}">${T('Entendido', '¡Vamos!')}</button>`}`, 'cierre')}
    </div>`;
  }

  // ---------- El plan ----------
  const precios = () => x.config.planes.precios;
  let planPago = 'anio';
  const ahorro = () => { const { mes, anio } = precios(), a = mes * 12; return { euros: a - anio, pct: Math.floor((1 - anio / a) * 100) }; };
  const selectorPrecio = () => { const p = precios(), a = ahorro(); return `<div class="precios">
      <button class="${planPago === 'anio' ? 'activo' : ''}" data-accion="elegir-precio" data-p="anio" aria-pressed="${planPago === 'anio'}"><small>Anual</small><b>${euros(p.anio)}</b><span>${euros(p.anio / 12)} al mes</span><em>Ahorras ${euros(a.euros)} (${a.pct} %)</em></button>
      <button class="${planPago === 'mes' ? 'activo' : ''}" data-accion="elegir-precio" data-p="mes" aria-pressed="${planPago === 'mes'}"><small>Mensual</small><b>${euros(p.mes)}</b><span>cada mes</span></button></div>`; };
  const botonPagar = () => `<button class="principal ancho boton-pagar" data-accion="pagar">Hazte REMIX por ${planPago === 'anio' ? `${euros(precios().anio)} al año` : `${euros(precios().mes)} al mes`}</button>`;
  const cierreVenta = () => `<div class="cierre-venta"><p><b>Con REMIX sigues viendo esto cada semana</b>, y cuando un ejercicio se frene sabrás qué probar.</p>${selectorPrecio()}${botonPagar()}
      <button class="ancho" data-accion="cerrar-informe-prueba">Seguir con el plan Gratis</button><p class="tenue nota">En Gratis conservas todos tus entrenos y puedes descargarlos cuando quieras.</p></div>`;
  // Un ejemplo dibujado de cada estadística. Los números son inventados y se avisa.
  const EJ_VER = { estado: 'sube', semanas: 8, banda: 0.02, recta: [70, 76], puntos: [70.5, 69.6, 72, 71, 73.4, 72.6, 74.8, 74.2, 76.3].map((valor, k) => ({ x: k, valor, fecha: masDias(hoy(), -56 + k * 7) })) };
  const muestras = () => [
    ['¿Estás progresando?', 'Distingue una mejora de verdad de un buen día.', `${etiqueta('sube')}${graficaVeredicto(EJ_VER)}`],
    ['De dónde viene tu mejora', 'Peso, repeticiones o solo que apuntas otro RIR.', barrasOrigen({ peso: 4.2, reps: 1.6, rir: -0.8, total: 5 })],
    ['Lo que te cuesta progresar', 'Si entrenas más para avanzar lo mismo, te lo dice.', `<div class="coste"><div class="fila"><b class="crece">Pecho</b><span class="coste-series">10 → 15 series</span>${etiqueta('igual')}</div><p class="tenue">${LECTURA_COSTE['mas-no']}</p></div>`],
    ['Prueba de 4 semanas', 'Un solo cambio en el ejercicio que se frena. Al final sabes si funcionó.', `<div class="semanas4"><i class="hecha"><span>1</span></i><i class="hecha"><span>2</span></i><i class="ahora"><span>3</span></i><i><span>4</span></i></div>`],
    ['RIR calibrado', 'Aprende cuánto te equivocas y corrige tus sugerencias de peso.', '<p class="calib">Dices <b>RIR 2</b> · sueles tener <b class="rojo">3</b></p>'],
    ['Caída entre series', 'Te avisa si te hundes más de lo normal.', '<div class="escalones"><i style="height:100%"><span>12</span></i><i style="height:88%"><span>11</span></i><i style="height:67%"><span>8</span></i></div>'],
  ];
  function vistaPlan() {
    const g = x.config.planes.gratis, q = pasado.diasPrueba(), pagado = x.estado.pro;
    const mio = x.A.veredictos(H()).find((v) => v.estado !== 'faltan'), pocos = H().length < 6;
    const filas = [['Registrar entrenos y sugerencia de peso', true, true], ['Catálogo, animaciones y ejercicios propios', true, true], ['Récords, músculos y recuperación', true, true], ['Copia de seguridad y descarga de tus datos', true, true],
      ['Rutinas libres', g.rutinasLibresMax, 'Sin límite'], ['Rutinas guiadas', `${g.diasGuiadaPermitidos.join(', ')} días`, `${x.config.planes.pro.diasGuiadaPermitidos.join(', ')} días`], ['Gráficas e historial por ejercicio', `${g.diasProgresion} días`, 'Completo'],
      ['Saber si progresas y de dónde viene', false, true], ['Lo que te cuesta cada músculo', false, true], ['Prueba de 4 semanas', false, true], ['RIR calibrado y caída entre series', false, true], ['Comparar etapas e informe mensual', false, true], ['Revisión de tus rutinas', false, true]];
    const celda = (v) => (v === true ? '<span class="si" aria-label="Sí">✓</span>' : v === false ? '<span class="no" aria-label="No">—</span>' : esc(v));
    return `<div class="venta-remix">${cabecera('Plan REMIX', 'cerrar-remix', '‹')}
      <div class="venta-cab">${SELLO}<h2 class="titulo-aura">Entiende tu entreno y decide qué cambiar</h2>
        <p class="tenue">Gratis te enseña lo que has hecho. REMIX te dice si está funcionando y qué probar después.</p></div>
      ${pagado ? '<div class="tarjeta"><b>Ya tienes el plan REMIX.</b></div>' : q != null ? `<div class="tarjeta"><b>Tu prueba está activa.</b><p class="tenue" style="margin:4px 0 0">${q === 1 ? 'Hoy es el último día.' : `Te quedan ${q} días.`}</p></div>` : ''}
      ${mio && !esRemix() ? `<div class="tarjeta con-titulo remix-card con-marco"><h3 class="titulo-rojo">Con tus entrenos</h3><div class="fila"><b class="crece">${esc(nombreEj(mio.id))}</b>${etiqueta(mio.estado)}</div><p class="tenue" style="margin:8px 0 0">REMIX te enseña cuánto, de dónde viene y qué probar.</p></div>` : ''}
      <h2>Las estadísticas de REMIX</h2><p class="tenue">Los dibujos son ejemplos con datos inventados.</p>
      <div class="muestras">${muestras().map(([t, s, d]) => `<div class="tarjeta remix-card muestra"><h3>${t}</h3><p class="tenue">${s}</p><div class="muestra-dib">${d}</div></div>`).join('')}</div>
      <h2>Gratis y REMIX</h2>
      <div class="tarjeta"><table class="tabla-planes"><tr><th></th><th>Gratis</th><th>REMIX</th></tr>${filas.map(([t, a, b]) => `<tr><td>${t}</td><td>${celda(a)}</td><td>${celda(b)}</td></tr>`).join('')}</table></div>
      ${pagado ? '' : `<h2>Elige cómo pagarlo</h2>${selectorPrecio()}${botonPagar()}
        ${pasado.puedeProbar() ? `<button class="ancho" data-accion="empezar-prueba">Probar ${x.config.planes.diasPrueba} días gratis</button><p class="tenue nota" style="text-align:center">Sin tarjeta y sin cobro al acabar.${pocos ? ' Le sacarás más partido cuando lleves unos 6 entrenos.' : ''}</p>` : ''}
        ${pasado.terminada() ? '<button class="ancho" data-accion="informe-prueba">Ver el informe de tu prueba</button>' : ''}`}
      <p class="tenue nota" style="text-align:center">Si dejas REMIX, conservas todos tus entrenos y puedes descargarlos cuando quieras.</p></div>`;
  }
  // El día que abres la app con la prueba ya terminada.
  const vistaFinPrueba = () => `<div class="fin-prueba"><div>${SELLO}<h1 class="titulo-aura">Se ha acabado tu prueba de ${x.config.planes.diasPrueba} días</h1>
      <p>${T('He preparado un informe con lo que has entrenado estas 2 semanas.', 'Te he preparado un informe con todo lo que has hecho estas 2 semanas 💪')}</p></div>
      <div><button class="principal ancho" data-accion="informe-prueba">Ver informe</button><button class="ancho" data-accion="cerrar-informe-prueba">Ahora no</button>
      <p class="tenue nota">Tus entrenos siguen guardados. No se te ha cobrado nada.</p></div></div>`;

  // Vista previa en la pantalla de un ejercicio (Gratis): dice el estado, no el porqué. Se puede cerrar y no vuelve en 30 días.
  function avisoEjercicio(id) {
    if (esRemix() || (x.estado.sinAvisoRemix && diasEntre(x.estado.sinAvisoRemix, hoy()) < 30)) return '';
    const v = x.A.veredicto(H(), id);
    if (v.estado === 'faltan') return '';
    return `<div class="tarjeta remix-card aviso-remix"><button class="icono-btn" data-accion="cerrar-aviso-remix" aria-label="Cerrar">✕</button><p>${SELLO}</p>
      <div class="fila">${etiqueta(v.estado)}<span class="tenue">en las últimas ${Math.max(1, Math.round(v.semanas))} semanas</span></div>
      <button class="mini" data-accion="ver-planes">Ver de dónde viene y qué probar</button></div>`;
  }

  return { SELLO, etiqueta, selectorPrecio, botonPagar, fraseVeredicto, vistaVeredicto: (id, deRegalo = false) => { regalo = deRegalo; return vistaVeredicto(id); }, vistaAnalisis, vistaEtapas, ponerEtapa: (k, v) => { etapas[k] = v; }, tarjetaPerfil, vistaInforme, vistaPlan, vistaFinPrueba,
    avisoEjercicio, pruebaActiva, empezarPrueba, cerrarPrueba, elegirPrecio: (p) => { planPago = p; } };
}
