// Motor de análisis de RIRMix: todo lo que se calcula con el RIR de cada serie.
// Funciona en el móvil, sin servidor. Cada función recibe el historial y devuelve datos;
// las pantallas (app.js) deciden cómo enseñarlos.
//
// Idea central: la «fuerza a igual esfuerzo» (o fuerza real) es el peso que moverías hoy
// a 10 repeticiones con RIR 2. Se saca de cada serie con Epley sumando el RIR:
//   1RM = peso × (1 + (reps + RIR) ÷ 30)   →   fuerza real = 1RM ÷ 1,4
// Así dos días con esfuerzos distintos se pueden comparar.

const DIA = 864e5;
const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0;
const vacio = (v) => v === '' || v == null;
const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
// Fecha AAAA-MM-DD en la hora del móvil, no en hora universal.
const fecha = (ms) => { const f = new Date(ms); return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`; };
const hoy = () => fecha(Date.now());
const diasEntre = (a, b) => Math.round((new Date(`${b}T12:00`) - new Date(`${a}T12:00`)) / DIA);
const lunesDe = (f) => { const d = new Date(`${f}T12:00`); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return fecha(d); };

export const FACTOR_10_RIR2 = 1 + 12 / 30; // 1RM → peso para 10 reps con RIR 2
// Sin RIR apuntado no se inventa ninguno: la serie vale solo por las reps que se hicieron.
export const rirDe = (s) => (vacio(s.rir) ? 0 : num(s.rir));
export const unoRM = (s) => num(s.peso) * (1 + (num(s.reps) + rirDe(s)) / 30);
export const fuerzaReal = (s) => unoRM(s) / FACTOR_10_RIR2;
const valida = (s) => num(s.peso) > 0 && num(s.reps) > 0 && num(s.reps) <= 20 && !s.calentamiento;
// Repeticiones que deberías sacar con un peso dejando `rir` en reserva, si tu 1RM es `rm`.
export const repsPrevistas = (rm, peso, rir) => Math.floor(30 * (rm / peso - 1) - rir);

export function crearAnalisis({ ejercicio, zonasEjercicio, modoReg = () => 'peso', rirEfectiva = 3, rirObjetivo = 2 }) {
  const efectiva = (s) => !s.calentamiento && !vacio(s.rir) && num(s.rir) <= rirEfectiva;

  // Cada vez que hiciste un ejercicio: fecha, posición en la sesión (1 = primero) y series.
  // En los ejercicios con el cuerpo, con ayuda o por tiempo no hay un peso que comparar: no entran en la fuerza real.
  // Si sueles apuntar el RIR, los días sin él se dejan fuera: compararlos daría bajones que no existen.
  function sesionesEj(historial, id) {
    if (modoReg(id) !== 'peso') return [];
    const todas = sesionesTodas(historial, id, valida);
    if (!todas.some((s) => s.series.some((x) => !vacio(x.rir)))) return todas;
    return todas.map((s) => ({ ...s, series: s.series.filter((x) => !vacio(x.rir)) })).filter((s) => s.series.length);
  }
  function sesionesTodas(historial, id, vale) {
    const res = [];
    for (const h of historial) {
      const pos = h.ejercicios.findIndex((e) => e.id === id);
      if (pos < 0) continue;
      const series = h.ejercicios[pos].series.filter(vale);
      if (series.length) res.push({ fecha: h.fecha, pos: pos + 1, series, h });
    }
    return res;
  }
  const fuerzaDia = (ses) => Math.max(...ses.series.map(fuerzaReal));

  // 1. Fuerza a igual esfuerzo: un punto por sesión y la media de las 3 últimas (suaviza días buenos y malos).
  function fuerzaIgualEsfuerzo(historial, id) {
    const ses = sesionesEj(historial, id);
    return ses.map((s, i) => {
      const ult = ses.slice(Math.max(0, i - 2), i + 1).map(fuerzaDia);
      return { fecha: s.fecha, valor: fuerzaDia(s), suave: media(ult), pos: s.pos, mejorPeso: Math.max(...s.series.map((x) => num(x.peso))) };
    });
  }
  // Tu referencia de hoy en un ejercicio (media de las 3 últimas sesiones), o null.
  function referencia(historial, id) {
    const f = fuerzaIgualEsfuerzo(historial, id);
    return f.length ? f.at(-1).suave : null;
  }

  // 2. Hoy frente a la última vez: solo describe, no dice que seas más fuerte. Con el mismo peso, hace falta una
  // media de 2 repeticiones más (hechas + en reserva): menos que eso cabe en el error normal al decir el RIR.
  function hoyFrenteAnterior(historial, h) {
    const antes = historial.slice(0, Math.max(0, historial.indexOf(h))), res = [];
    const hecha = (s) => num(s.reps) > 0 && !s.calentamiento && !vacio(s.rir);
    const capacidad = (xs) => media(xs.map((s) => num(s.reps) + num(s.rir)));
    for (const e of h.ejercicios) {
      const modo = modoReg(e.id), previa = sesionesTodas(antes, e.id, hecha).at(-1), series = e.series.filter(hecha);
      if (!previa || !series.length || modo === 'tiempo') continue;
      const tope = (xs) => (modo === 'asistido' ? Math.min : Math.max)(...xs.map((s) => num(s.peso)));
      const pa = tope(previa.series), ph = tope(series), con = (xs, p) => xs.filter((s) => num(s.peso) === p);
      if (pa === ph) {
        const a = con(previa.series, pa), b = con(series, ph), dif = capacidad(b) - capacidad(a);
        if (dif >= 2) res.push({ id: e.id, tipo: 'reps', dif, antes: a[0], ahora: b[0], fecha: previa.fecha });
      } else if (modo === 'asistido' ? ph < pa : ph > pa) {
        const a = con(previa.series, pa)[0], b = con(series, ph)[0];
        if (num(b.reps) >= num(a.reps) && num(b.rir) >= num(a.rir)) res.push({ id: e.id, tipo: 'peso', dif: Math.abs(ph - pa), antes: a, ahora: b, fecha: previa.fecha });
      }
    }
    return res;
  }

  // ---------- Análisis del plan REMIX ----------
  // Hasta el 22-12-2026 la app podía rellenar el RIR sola: esos días no valen para sacar conclusiones.
  // Los entrenos traídos de otra app sí, porque su RIR lo apuntaste tú.
  const RIR_FIABLE_DESDE = '2026-12-23';
  const fiables = (historial) => historial.filter((h) => h.importado || h.fecha >= RIR_FIABLE_DESDE);
  // t de Student para un intervalo del 90 % (dos colas) según los grados de libertad.
  const T90 = [6.31, 2.92, 2.35, 2.13, 2.02, 1.94, 1.9, 1.86, 1.83, 1.81];
  const t90 = (gl) => (gl < 1 ? Infinity : T90[gl - 1] ?? 1.75);
  // Media de la fuerza real de todas las series del día, en logaritmo (así los cambios son porcentajes).
  const lnDia = (ses) => media(ses.series.map((s) => Math.log(fuerzaReal(s))));
  const enTramo = (xs, desde, hasta) => xs.filter((x) => x.fecha >= desde && x.fecha <= hasta);
  const masDias = (f, n) => fecha(new Date(`${f}T12:00`).getTime() + n * DIA);

  // 3. Veredicto: tendencia de las últimas 8 semanas (recta de mínimos cuadrados). Solo dice que sube o baja si la
  // pendiente supera su margen de error con un 90 % de confianza.
  const SESIONES_VEREDICTO = 6, DIAS_VEREDICTO = 56;
  function veredicto(historial, id, hasta = hoy()) {
    const ses = enTramo(sesionesEj(fiables(historial), id), masDias(hasta, 1 - DIAS_VEREDICTO), hasta), n = ses.length;
    const pts = ses.map((s) => ({ fecha: s.fecha, x: diasEntre(ses[0].fecha, s.fecha) / 7, y: lnDia(s) }));
    const semanas = n ? pts.at(-1).x : 0, base = { id, n, semanas, puntos: pts.map((p) => ({ ...p, valor: Math.exp(p.y) })) };
    if (n < SESIONES_VEREDICTO || semanas < 3) return { ...base, estado: 'faltan', faltan: Math.max(0, SESIONES_VEREDICTO - n) };
    const mx = media(pts.map((p) => p.x)), my = media(pts.map((p) => p.y));
    const sxx = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0), b = pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0) / sxx, a = my - b * mx;
    const s = Math.sqrt(pts.reduce((r, p) => r + (p.y - a - b * p.x) ** 2, 0) / (n - 2)), margen = t90(n - 2) * (s / Math.sqrt(sxx));
    const estado = Math.abs(b) <= margen || Math.abs(b) < 1e-6 ? 'igual' : b > 0 ? 'sube' : 'baja';
    return { ...base, estado, pct: (Math.exp(b * semanas) - 1) * 100, margen: (Math.exp(margen * semanas) - 1) * 100,
      recta: [Math.exp(a), Math.exp(a + b * semanas)], banda: 1.64 * s };
  }
  function veredictos(historial, hasta = hoy()) {
    const ids = new Set(enTramo(historial, masDias(hasta, -30), hasta).flatMap((h) => h.ejercicios.map((e) => e.id)));
    const orden = { baja: 0, igual: 1, sube: 2, faltan: 3 };
    return [...ids].filter((id) => ejercicio(id) && modoReg(id) === 'peso').map((id) => veredicto(historial, id, hasta))
      .sort((a, b) => orden[a.estado] - orden[b.estado] || b.n - a.n);
  }

  // 4. De dónde viene la mejora: primer tercio de las sesiones contra el último. El peso es exacto; el resto se
  // reparte entre repeticiones y RIR según lo que cambió cada uno. Las tres partes suman el total.
  function origenMejora(historial, id, hasta = hoy()) {
    const ses = enTramo(sesionesEj(fiables(historial), id), masDias(hasta, 1 - DIAS_VEREDICTO), hasta);
    if (ses.length < SESIONES_VEREDICTO) return null;
    const k = Math.floor(ses.length / 3);
    const partes = (xs) => { const m = (f) => media(xs.map((s) => media(s.series.map(f))));
      return { peso: m((s) => Math.log(num(s.peso))), reps: m((s) => num(s.reps)), rir: m(rirDe), c: m((s) => Math.log(30 + num(s.reps) + rirDe(s))) }; };
    const a = partes(ses.slice(0, k)), b = partes(ses.slice(-k)), dr = b.reps - a.reps, dq = b.rir - a.rir, resto = b.c - a.c;
    const porRep = Math.abs(dr + dq) > 0.2 ? resto / (dr + dq) : 1 / Math.exp((a.c + b.c) / 2);
    const peso = (b.peso - a.peso) * 100, reps = dr * porRep * 100, rir = dq * porRep * 100, total = peso + reps + rir;
    // Si casi toda la mejora es RIR apuntado, está por confirmar.
    return { peso, reps, rir, total, antes: a, ahora: b, fragil: total >= 2 && rir / total >= 0.6 };
  }

  // Diferencia entre dos grupos de sesiones, con su margen de error. Se supone al menos un 2 % de variación entre días.
  function comparar(a, b) {
    if (a.length < 2 || b.length < 2) return null;
    const ya = a.map(lnDia), yb = b.map(lnDia), ma = media(ya), mb = media(yb), gl = a.length + b.length - 2;
    const sd = Math.max(0.02, Math.sqrt((ya.reduce((n, y) => n + (y - ma) ** 2, 0) + yb.reduce((n, y) => n + (y - mb) ** 2, 0)) / gl));
    return { d: mb - ma, se: sd * Math.sqrt(1 / a.length + 1 / b.length), gl };
  }
  const direccion = (d, margen) => (d > margen ? 'sube' : d < -margen ? 'baja' : 'igual');

  // 5. Coste del progreso: por músculo, fuerza y series efectivas por semana de las últimas 4 semanas frente a las 4 anteriores.
  function costeProgreso(historial, zonasDe, hasta = hoy()) {
    const corte = masDias(hasta, -28), ini = masDias(hasta, -56), H = fiables(historial);
    const za = zonasDe(H.filter((h) => h.fecha > ini && h.fecha <= corte)), zb = zonasDe(H.filter((h) => h.fecha > corte && h.fecha <= hasta));
    const porZona = {};
    for (const id of new Set(H.flatMap((h) => h.ejercicios.map((e) => e.id)))) {
      const ej = ejercicio(id); if (!ej) continue;
      const ses = sesionesEj(H, id), c = comparar(ses.filter((s) => s.fecha > ini && s.fecha <= corte), ses.filter((s) => s.fecha > corte && s.fecha <= hasta));
      if (c) for (const z of zonasEjercicio(ej).principales) (porZona[z] ||= []).push(c);
    }
    return Object.entries(porZona).map(([zona, cs]) => {
      const d = media(cs.map((c) => c.d)), se = Math.sqrt(cs.reduce((n, c) => n + c.se ** 2, 0)) / cs.length, gl = cs.reduce((n, c) => n + c.gl, 0);
      const a = (za[zona]?.directas || 0) / 4, b = (zb[zona]?.directas || 0) / 4;
      return { zona, fuerza: direccion(d, t90(gl) * se), pct: (Math.exp(d) - 1) * 100, antes: a, ahora: b, mas: b >= a + 2 && b >= a * 1.2, menos: a >= b + 2 && a >= b * 1.2 };
    }).sort((x, y) => y.ahora - x.ahora);
  }

  // 6. Caída entre series: capacidad (reps + RIR) que se pierde de la primera a la última serie con el mismo peso,
  // frente a tus otros días con las mismas series y un descanso parecido.
  function caidaSeries(historial, id) {
    const dias = sesionesEj(fiables(historial), id).map((s) => {
      const xs = s.series.filter((x) => num(x.peso) === num(s.series[0].peso) && !vacio(x.rir) && !x.aprox);
      if (xs.length < 3 || xs.length !== s.series.length) return null;
      const cap = xs.map((x) => num(x.reps) + num(x.rir)), des = xs.slice(1).map((x, k) => (x.t && xs[k].t ? (x.t - xs[k].t) / 1000 : 0)).filter((x) => x > 20 && x < 900);
      return { fecha: s.fecha, cap, caida: cap[0] - cap.at(-1), n: xs.length, descanso: des.length ? media(des) : null };
    }).filter(Boolean);
    const ult = dias.at(-1);
    if (!ult) return null;
    const prev = dias.slice(0, -1).filter((x) => x.n === ult.n && (x.descanso == null || ult.descanso == null || Math.abs(x.descanso - ult.descanso) <= 45));
    if (prev.length < 3) return null;
    const normal = media(prev.map((x) => x.caida)), dif = ult.caida - normal;
    return { id, ...ult, normal, estado: dif >= 2 ? 'mas' : dif <= -2 ? 'menos' : 'normal', dias: prev.length };
  }

  // 7. Prueba de 4 semanas: las 4 semanas de antes contra la segunda mitad de la prueba.
  function resultadoPrueba(historial, p) {
    const ses = sesionesEj(fiables(historial), p.ej), antes = ses.filter((s) => s.fecha >= masDias(p.inicio, -28) && s.fecha < p.inicio);
    const durante = enTramo(ses, p.inicio, p.fin), c = comparar(antes, durante.filter((s) => s.fecha >= masDias(p.inicio, 14)));
    return { antes, durante, estado: c ? direccion(c.d, t90(c.gl) * c.se) : 'faltan', pct: c ? (Math.exp(c.d) - 1) * 100 : null };
  }

  // 8. Una etapa (entre dos fechas) resumida, para compararla con otra.
  function etapa(historial, desde, hasta) {
    const hs = enTramo(historial, desde, hasta), semanas = Math.max(1, (diasEntre(desde, hasta) + 1) / 7);
    const series = hs.flatMap((h) => h.ejercicios.flatMap((e) => e.series)), fuerza = {};
    for (const id of new Set(hs.flatMap((h) => h.ejercicios.map((e) => e.id)))) { const ses = enTramo(sesionesEj(historial, id), desde, hasta); if (ses.length >= 2) fuerza[id] = { valor: Math.exp(media(ses.map(lnDia))), ses }; }
    return { entrenos: hs.length, entrenosSemana: hs.length / semanas, efectivasSemana: series.filter(efectiva).length / semanas, zonas: zonasRIR(series), fuerza };
  }
  function compararEtapas(historial, a, b) {
    const ea = etapa(historial, ...a), eb = etapa(historial, ...b);
    const ejercicios = Object.keys(ea.fuerza).filter((id) => eb.fuerza[id]).map((id) => { const c = comparar(ea.fuerza[id].ses, eb.fuerza[id].ses);
      return { id, antes: ea.fuerza[id].valor, ahora: eb.fuerza[id].valor, estado: direccion(c.d, t90(c.gl) * c.se), n: ea.fuerza[id].ses.length + eb.fuerza[id].ses.length }; }).sort((x, y) => y.n - x.n);
    return { a: ea, b: eb, ejercicios };
  }

  // Reparto del esfuerzo: cuántas series en cada zona de RIR, en total o semana a semana.
  function zonasRIR(series) {
    const z = { z0: 0, z12: 0, z3: 0, z4: 0, total: 0 };
    for (const s of series) { if (vacio(s.rir)) continue; const r = num(s.rir); z.total += 1; z[r <= 0 ? 'z0' : r <= 2 ? 'z12' : r <= 3 ? 'z3' : 'z4'] += 1; }
    return z;
  }
  function mapaIntensidad(historial, semanas = 12) {
    const fin = lunesDe(hoy()), res = [];
    for (let k = semanas - 1; k >= 0; k--) {
      const l = fecha(new Date(`${fin}T12:00`).getTime() - k * 7 * DIA), hasta = fecha(new Date(`${l}T12:00`).getTime() + 6 * DIA);
      res.push({ lunes: l, ...zonasRIR(historial.filter((h) => h.fecha >= l && h.fecha <= hasta).flatMap((h) => h.ejercicios.flatMap((e) => e.series))) });
    }
    return res;
  }

  // Predicción de cada serie: reps que deberías sacar con ese peso y el RIR objetivo, contando el cansancio.
  function prediccion(historial, id, peso, j, rirObj = rirObjetivo) {
    const ref = referencia(historial, id);
    if (!ref || !(num(peso) > 0)) return null;
    const rm = ref * FACTOR_10_RIR2;
    // Caída normal de una serie a otra: la de la última vez (reps + RIR), o 1 rep por serie.
    const ult = sesionesEj(historial, id).at(-1);
    let caida = 1;
    if (ult && ult.series.length > 1) {
      const capacidad = ult.series.map((s) => num(s.reps) + rirDe(s) + 30 * (num(s.peso) / num(ult.series[0].peso) - 1));
      caida = Math.max(0, Math.min(3, (capacidad[0] - capacidad.at(-1)) / (capacidad.length - 1)));
    }
    const reps = Math.round(repsPrevistas(rm, num(peso), rirObj) - caida * j);
    return reps >= 1 && reps <= 30 ? reps : null;
  }

  // RIR que cabría esperar en una serie según tu fuerza de los últimos 3 días (hacen falta 3 con RIR en número).
  function rirEsperado(historial, id, s) {
    const ses = sesionesEj(historial, id).filter((x) => x.series.some((y) => !vacio(y.rir) && !y.aprox));
    if (ses.length < 3 || !valida(s)) return null;
    return 30 * ((media(ses.slice(-3).map(fuerzaDia)) * FACTOR_10_RIR2) / num(s.peso) - 1) - num(s.reps);
  }

  // Cuántas reps de capacidad (reps + RIR) se pierden de una serie a la siguiente según el RIR de la primera.
  // Punto de partida: Refalo y cols. (2023), press de banca, 6 series con 4 min de descanso. Media por descanso:
  // al fallo 7,6 ÷ 5 = 1,5; RIR 1, 5,1 ÷ 5 = 1; RIR 3, 2,8 ÷ 5 = 0,55. RIR 2 es el punto medio (0,8).
  // Con tus series se va acercando a ti: 16 parejas tuyas pesan lo mismo que el estudio.
  const CAIDA_ESTUDIO = [1.5, 1, 0.8, 0.55], PESO_ESTUDIO = 16;
  function modeloFatiga(historial) {
    const obs = [[], [], [], []];
    for (const h of historial.slice(-60)) for (const e of h.ejercicios) {
      if (modoReg(e.id) === 'tiempo') continue;
      for (let k = 1; k < e.series.length; k++) {
        const a = e.series[k - 1], b = e.series[k];
        if (num(a.peso) !== num(b.peso) || vacio(a.rir) || vacio(b.rir) || a.aprox || b.aprox || !(num(a.reps) > 0 && num(b.reps) > 0) || num(a.reps) > 20 || num(a.rir) > 4 || num(b.rir) > 4) continue;
        const descanso = a.t && b.t ? (b.t - a.t) / 1000 : null;
        if (descanso != null && (descanso < 45 || descanso > 480)) continue;
        obs[Math.min(3, Math.round(num(a.rir)))].push(Math.max(-2, Math.min(6, num(a.reps) + num(a.rir) - num(b.reps) - num(b.rir))));
      }
    }
    const caida = obs.map((xs, r) => Math.max(0, (CAIDA_ESTUDIO[r] * PESO_ESTUDIO + xs.reduce((n, x) => n + x, 0)) / (PESO_ESTUDIO + xs.length)));
    // Dejar menos en reserva nunca puede cansar menos: si sale al revés es ruido, y se iguala.
    for (let r = 2; r >= 0; r--) caida[r] = Math.max(caida[r], caida[r + 1]);
    return { caida, n: obs.reduce((n, xs) => n + xs.length, 0) };
  }

  // Autorregulación del día: cómo vas hoy frente a tu referencia, con la primera serie efectiva.
  function formaDelDia(historial, id, seriesHoy) {
    const ref = referencia(historial, id);
    const s = seriesHoy.find((x) => x.hecha && !x.calentamiento && valida(x) && !vacio(x.rir));
    if (!ref || !s) return null;
    return { pct: Math.round((fuerzaReal(s) / ref) * 100), serie: s, ref };
  }

  return { efectiva, sesionesEj, fuerzaIgualEsfuerzo, referencia, hoyFrenteAnterior, veredicto, veredictos, origenMejora, costeProgreso, caidaSeries,
    resultadoPrueba, compararEtapas, zonasRIR, mapaIntensidad, prediccion, rirEsperado, modeloFatiga, formaDelDia, SESIONES_VEREDICTO, RIR_FIABLE_DESDE };
}
export { lunesDe, diasEntre, media };
