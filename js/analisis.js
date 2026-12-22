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
  // Cambio de la fuerza real entre la primera y la última sesión desde `dias` atrás.
  function cambioFuerza(historial, id, dias = 56) {
    const desde = fecha(Date.now() - dias * DIA);
    const f = fuerzaIgualEsfuerzo(historial, id).filter((x) => x.fecha >= desde);
    if (f.length < 3) return null;
    return { pct: (f.at(-1).suave / f[0].suave - 1) * 100, sesiones: f.length, desde: f[0].fecha };
  }

  // 2. Progreso invisible: mismo peso, pero más reps de sobra o más reps con el mismo RIR.
  function progresoInvisible(historial, h) {
    const antes = historial.filter((x) => x !== h);
    const res = [];
    for (const e of h.ejercicios) {
      const hecha = (s) => num(s.reps) > 0 && !s.calentamiento && (num(s.peso) > 0 || modoReg(e.id) !== 'peso');
      const previas = sesionesTodas(antes, e.id, hecha).slice(-4).reverse();
      let mejor = null;
      for (const s of e.series.filter(hecha)) {
        if (vacio(s.rir)) continue;
        for (const p of previas) for (const a of p.series) {
          if (num(a.peso) !== num(s.peso) || vacio(a.rir)) continue;
          const masRIR = num(a.reps) === num(s.reps) && num(s.rir) - num(a.rir) >= 1;
          const masReps = num(a.rir) === num(s.rir) && num(s.reps) - num(a.reps) >= 1;
          if (!masRIR && !masReps) continue;
          const ganancia = modoReg(e.id) === 'peso' ? (fuerzaReal(s) / fuerzaReal(a) - 1) * 100 : 0;
          if (!mejor || ganancia > mejor.ganancia) mejor = { id: e.id, peso: num(s.peso), ahora: s, antes: a, fecha: p.fecha, ganancia, tipo: masRIR ? 'rir' : 'reps' };
        }
      }
      // Solo cuenta si el peso máximo no ha subido: si no, ya se ve en la gráfica normal.
      if (mejor) res.push(mejor);
    }
    return res.sort((a, b) => b.ganancia - a.ganancia);
  }

  // 3. Curva de fatiga: cuánto rinde un ejercicio según su posición en la sesión, frente a su media.
  function curvaFatiga(historial) {
    const porPos = {};
    const ids = new Set(historial.flatMap((h) => h.ejercicios.map((e) => e.id)));
    for (const id of ids) {
      const f = fuerzaIgualEsfuerzo(historial, id);
      if (f.length < 3) continue;
      const m = media(f.map((x) => x.valor));
      for (const x of f) { const p = Math.min(8, x.pos); (porPos[p] ||= []).push(x.valor / m); }
    }
    const puntos = Object.entries(porPos).map(([p, xs]) => ({ pos: Number(p), pct: (media(xs) - 1) * 100, n: xs.length }))
      .filter((x) => x.n >= 2).sort((a, b) => a.pos - b.pos);
    if (puntos.length < 3) return null;
    const caida = puntos.find((x) => x.pos >= 3 && x.pct <= -5);
    return { puntos, caida };
  }

  // 4. Series efectivas por zona (principal) y activación indirecta (secundario) está en app.js (seriesZonas).

  // 5. Mapa de intensidad: % de series en cada zona de RIR, semana a semana.
  function mapaIntensidad(historial, semanas = 12) {
    const fin = lunesDe(hoy()), res = [];
    for (let k = semanas - 1; k >= 0; k--) {
      const l = fecha(new Date(`${fin}T12:00`).getTime() - k * 7 * DIA), hasta = fecha(new Date(`${l}T12:00`).getTime() + 6 * DIA);
      const series = historial.filter((h) => h.fecha >= l && h.fecha <= hasta).flatMap((h) => h.ejercicios.flatMap((e) => e.series)).filter((s) => !vacio(s.rir));
      const z = { z0: 0, z12: 0, z3: 0, z4: 0 };
      for (const s of series) { const r = num(s.rir); z[r <= 0 ? 'z0' : r <= 2 ? 'z12' : r <= 3 ? 'z3' : 'z4'] += 1; }
      res.push({ lunes: l, total: series.length, ...z, rirMedio: series.length ? media(series.map((s) => num(s.rir))) : null });
    }
    return res;
  }

  // 6. Fiabilidad de tu RIR sin pruebas al fallo: lo que la app esperaba que te quedara frente a lo que dijiste.
  function fiabilidadRIR(historial, pruebas = []) {
    const difs = [];
    const ids = new Set(historial.flatMap((h) => h.ejercicios.map((e) => e.id)));
    for (const id of ids) {
      const ses = sesionesEj(historial, id);
      for (let i = 3; i < ses.length; i++) {
        const ref = media(ses.slice(i - 3, i).map(fuerzaDia)) * FACTOR_10_RIR2;
        // Solo la primera serie efectiva de cada día: las siguientes llevan fatiga encima.
        const s = ses[i].series.find((x) => !vacio(x.rir) && !x.aprox);
        if (!s) continue;
        const esperado = 30 * (ref / num(s.peso) - 1) - num(s.reps);
        if (esperado < -2 || esperado > 8) continue; // fuera de rango: otro tipo de serie
        difs.push(esperado - num(s.rir));
      }
    }
    for (const p of pruebas) difs.push(p.real - p.dicho);
    if (difs.length < 5) return null;
    const error = media(difs.map(Math.abs)), sesgo = media(difs);
    return { puntos: Math.max(0, Math.min(100, Math.round(100 - error * 25))), error, sesgo, n: difs.length };
  }

  // 7. Estancamientos con diagnóstico.
  function estancamientos(historial, seriesSemanaZona = () => 0) {
    const res = [];
    const ids = new Set(historial.flatMap((h) => h.ejercicios.map((e) => e.id)));
    for (const id of ids) {
      const ses = sesionesEj(historial, id);
      if (ses.length < 4 || diasEntre(ses.at(-1).fecha, hoy()) > 30) continue;
      const f = ses.map(fuerzaDia);
      // Última sesión en la que batiste tu mejor fuerza real (con un margen del 1 %).
      let iMax = 0;
      f.forEach((v, i) => { if (v > f[iMax] * 1.01) iMax = i; });
      const desde = ses[iMax].fecha, semanas = diasEntre(desde, ses.at(-1).fecha) / 7, despues = ses.length - 1 - iMax;
      if (semanas < 3 || despues < 3) continue;
      const ult = ses.slice(-3);
      const rirs = ult.flatMap((s) => s.series.filter((x) => !vacio(x.rir)).map((x) => num(x.rir))), rirMedio = rirs.length ? media(rirs) : null;
      const pos = media(ult.map((s) => s.pos));
      const ej = ejercicio(id);
      const zona = ej ? [...zonasEjercicio(ej).principales][0] : null;
      const vol = zona ? seriesSemanaZona(zona) : 0;
      const frec = ses.filter((s) => diasEntre(s.fecha, hoy()) <= 28).length;
      let causa, accion;
      if (rirMedio != null && rirMedio >= 3) { causa = `Te guardas muchas reps (RIR medio ${rirMedio.toFixed(1).replace('.', ',')}).`; accion = 'Acércate más al fallo: RIR 1-2 en las series efectivas.'; }
      else if (pos >= 5) { causa = `Lo sueles hacer el ${Math.round(pos)}.º y llegas cansado.`; accion = 'Muévelo al principio de la rutina.'; }
      else if (vol > 20) { causa = `Tu ${zona} recibe ${Math.round(vol)} series efectivas por semana: mucha fatiga.`; accion = 'Quita 1 o 2 series de ese músculo una o dos semanas.'; }
      else if (frec < 3) { causa = 'Lo haces poco: menos de una vez por semana.'; accion = 'Hazlo al menos una vez por semana.'; }
      else if (rirMedio != null && rirMedio < 1) { causa = 'Vas casi siempre al fallo y no te recuperas.'; accion = 'Deja 1-2 reps en reserva una semana.'; }
      else { causa = 'Llevas tiempo con el mismo estímulo.'; accion = 'Cambia el rango de reps (por ejemplo, de 8-10 a 12-15) o usa una variante.'; }
      res.push({ id, semanas: Math.floor(semanas), sesiones: despues, causa, accion, serie: f.slice(-8) });
    }
    return res.sort((a, b) => b.semanas - a.semanas);
  }

  // 8. Retorno por ejercicio: subida de fuerza real por cada serie efectiva, en 8 semanas.
  function retornoPorEjercicio(historial, dias = 56) {
    const desde = fecha(Date.now() - dias * DIA), porGrupo = {};
    const ids = new Set(historial.flatMap((h) => h.ejercicios.map((e) => e.id)));
    for (const id of ids) {
      const c = cambioFuerza(historial, id, dias), ej = ejercicio(id);
      if (!c || !ej) continue;
      const series = historial.filter((h) => h.fecha >= desde).flatMap((h) => h.ejercicios.filter((e) => e.id === id).flatMap((e) => e.series)).filter(efectiva).length;
      if (!series) continue;
      (porGrupo[ej.musculo] ||= []).push({ id, pct: c.pct, series, porSerie: c.pct / series });
    }
    return Object.entries(porGrupo).map(([grupo, xs]) => ({ grupo, ejercicios: xs.sort((a, b) => b.porSerie - a.porSerie) }))
      .filter((g) => g.ejercicios.length).sort((a, b) => b.ejercicios.length - a.ejercicios.length);
  }

  // 9. Equilibrio del cuerpo (series efectivas como músculo principal, últimas 4 semanas).
  const PAREJAS = [
    { nombre: 'Empuje y tirón', a: ['pecho', 'hombro', 'triceps'], b: ['dorsal', 'trapecio', 'biceps'], ta: 'Empuje', tb: 'Tirón' },
    { nombre: 'Cuádriceps e isquios', a: ['cuadriceps'], b: ['isquios', 'gluteo'], ta: 'Cuádriceps', tb: 'Isquios y glúteo' },
    { nombre: 'Delante y detrás', a: ['pecho', 'abdomen', 'cuadriceps'], b: ['dorsal', 'lumbar', 'gluteo', 'isquios'], ta: 'Delante', tb: 'Detrás' },
  ];
  function equilibrio(zonas) {
    return PAREJAS.map((p) => {
      const a = p.a.reduce((n, k) => n + (zonas[k]?.directas || 0), 0), b = p.b.reduce((n, k) => n + (zonas[k]?.directas || 0), 0);
      return { ...p, va: a, vb: b, ratio: a && b ? a / b : null };
    }).filter((p) => p.va + p.vb > 0);
  }

  // 10. Descanso ideal por músculo: rendimiento según los días que pasaron desde la última vez.
  function descansoIdeal(historial) {
    const porZona = {};
    const ultimaVezZona = {};
    const medias = {};
    for (const h of historial) {
      const vistas = new Set();
      for (const [pos, e] of h.ejercicios.entries()) {
        const ej = ejercicio(e.id); if (!ej) continue;
        for (const z of zonasEjercicio(ej).principales) {
          if (vistas.has(z)) continue; // solo el primer ejercicio de cada músculo en la sesión
          vistas.add(z);
          const series = e.series.filter(valida);
          if (!series.length || pos > 3 || modoReg(e.id) !== 'peso') continue;
          medias[e.id] ||= media(fuerzaIgualEsfuerzo(historial, e.id).map((x) => x.valor));
          const ratio = Math.max(...series.map(fuerzaReal)) / medias[e.id];
          if (ultimaVezZona[z]) {
            const d = Math.min(4, diasEntre(ultimaVezZona[z], h.fecha));
            if (d >= 1) ((porZona[z] ||= {})[d] ||= []).push(ratio);
          }
        }
      }
      for (const e of h.ejercicios) { const ej = ejercicio(e.id); if (ej) for (const z of zonasEjercicio(ej).principales) ultimaVezZona[z] = h.fecha; }
    }
    return Object.entries(porZona).map(([zona, dias]) => {
      const puntos = Object.entries(dias).map(([d, xs]) => ({ dias: Number(d), pct: (media(xs) - 1) * 100, n: xs.length })).sort((a, b) => a.dias - b.dias);
      const validos = puntos.filter((x) => x.n >= 2);
      if (validos.length < 2) return null;
      const mejor = validos.reduce((m, x) => (x.pct > m.pct ? x : m));
      return { zona, puntos, mejor };
    }).filter(Boolean);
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

  // Tú hace N días contra tú hoy.
  function comparativa(historial, dias = 91, zonasDe = () => ({})) {
    const corte = fecha(Date.now() - dias * DIA);
    const antes = historial.filter((h) => h.fecha <= corte);
    if (!antes.length) return null;
    const cuenta = {};
    for (const h of historial) for (const e of h.ejercicios) cuenta[e.id] = (cuenta[e.id] || 0) + 1;
    const ejercicios = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a])
      .map((id) => ({ id, antes: referencia(antes, id), ahora: referencia(historial, id) }))
      .filter((x) => x.antes && x.ahora).slice(0, 3);
    const tramo = (hasta) => {
      const desde = fecha(new Date(`${hasta}T12:00`).getTime() - 27 * DIA);
      const hs = historial.filter((h) => h.fecha >= desde && h.fecha <= hasta);
      const series = hs.flatMap((h) => h.ejercicios.flatMap((e) => e.series));
      const rirs = series.filter((s) => !vacio(s.rir)).map((s) => num(s.rir));
      return { entrenosSemana: hs.length / 4, efectivasSemana: series.filter(efectiva).length / 4, rirMedio: rirs.length ? media(rirs) : null };
    };
    return { dias, ejercicios, antes: tramo(corte), ahora: tramo(hoy()) };
  }

  return { efectiva, sesionesEj, fuerzaIgualEsfuerzo, referencia, cambioFuerza, progresoInvisible, curvaFatiga, mapaIntensidad,
    fiabilidadRIR, estancamientos, retornoPorEjercicio, equilibrio, descansoIdeal, prediccion, rirEsperado, modeloFatiga, formaDelDia, comparativa };
}
export { lunesDe, diasEntre, media };
