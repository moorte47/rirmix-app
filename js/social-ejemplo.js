// Amigos con gente inventada, para enseñar cómo es antes de encender las cuentas. Vive solo en memoria: no se guarda,
// no sale del móvil y la pantalla lo avisa siempre. Responde igual que las funciones am_… del servidor.
const DIA = 864e5;
const PLANTILLAS = [
  ['Empuje', [['press-banca-barra', 62, 1.2], ['press-militar-mancuernas', 20, .5], ['extension-triceps-polea', 24, .6]]],
  ['Tirón', [['jalon-pecho-polea', 55, 1], ['remo-sentado-polea', 50, .9], ['curl-martillo-mancuernas', 12, .3]]],
  ['Pierna', [['sentadilla-barra', 80, 1.8], ['peso-muerto-rumano-barra', 70, 1.4], ['hip-thrust-barra', 95, 2]]],
];
//            id    usuario       nombre         días  fuerza  ritmo  RIR  cumple  biografía
const GENTE = [
  ['nora', 'noragil', 'Nora Gil', 3, .86, 1.5, 1.6, 1, 'Fuerza antes que prisa. Espalda los miércoles.'],
  ['alex', 'alexrv', 'Álex Rivas', 4, 1.24, .55, .6, .8, 'Banca, banca y banca.'],
  ['ivan', 'ivansoto', 'Iván Soto', 2, 1.02, .9, 2.2, 1, 'Dos días, pero sin fallar.'],
  ['lucia', 'luciamena', 'Lucía Mena', 3, .7, 1.8, 1.9, .55, 'Empezando otra vez.'],
  ['hugo', 'hugovera', 'Hugo Vera', 3, 1.1, .8, 1.4, .9, 'De Gijón.'],
  ['paula', 'paularios', 'Paula Ríos', 3, .8, 1, 2, .9, 'Volviendo poco a poco.'],
  ['sara', 'sarapons', 'Sara Pons', 3, .9, 1.1, 1.5, .9, ''],
].map(([id, usuario, nombre, meta, fuerza, ritmo, rir, cumple, bio]) => ({ id, usuario, nombre, meta, fuerza, ritmo, rir, cumple, bio, publica: id !== 'paula' }));

// Foto dibujada, para enseñar cómo queda un entreno con foto sin usar la de nadie.
const FOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 300" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g300" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4d50"/><stop offset="1" stop-color="#232425"/></linearGradient></defs><rect width="390" height="300" fill="url(#g300)"/><rect x="0" y="222" width="390" height="300" fill="#19191a"/><g fill="#dfe6ea" opacity=".75"><rect x="40" y="18" width="110" height="6" rx="3"/><rect x="230" y="18" width="110" height="6" rx="3"/></g><g fill="#2f3132"><rect x="28" y="90" width="8" height="138"/><rect x="112" y="90" width="8" height="138"/><rect x="24" y="126" width="100" height="6"/><rect x="24" y="174" width="100" height="6"/></g><g fill="#111"><rect x="32" y="110" width="17" height="16" rx="3"/><rect x="32" y="155" width="17" height="19" rx="3"/><rect x="55" y="110" width="17" height="16" rx="3"/><rect x="55" y="155" width="17" height="19" rx="3"/><rect x="78" y="110" width="17" height="16" rx="3"/><rect x="78" y="155" width="17" height="19" rx="3"/><rect x="101" y="110" width="17" height="16" rx="3"/><rect x="101" y="155" width="17" height="19" rx="3"/></g><g transform="translate(330 156)"><circle r="44" fill="#111"/><circle r="34" fill="none" stroke="#D62828" stroke-width="5"/><circle r="9" fill="#777"/></g><g transform="translate(205 198) scale(0.9090909090909091)" fill="#8d5a45"><circle cx="0" cy="-128" r="17"/><path d="M-9-114H9V-100H-9Z"/><path d="M-37-98Q0-108 37-98L29-46 24-14H-24L-29-46Z"/><path d="M-37-98Q-51-92-53-70L-56-28-46-26-38-62Z"/><path d="M37-98Q54-92 57-72L36-100Z"/><path d="M36-98Q54-94 58-68L30-92 22-100Z"/><path d="M-25-16H25L30 34 25 108H9L0 24-9 108H-25L-30 34Z" fill="#1c1c1b"/></g><g transform="translate(205 198) scale(0.9090909090909091)"><path d="M-37-98Q0-108 37-98L29-46 24-14H-24L-29-46Z" fill="#111"/><path d="M50-74L26-112 34-120 62-84Z" fill="#8d5a45"/><rect x="16" y="-134" width="19" height="33" rx="4" fill="#0b0b0b" stroke="#555"/><circle cx="22" cy="-128" r="2.5" fill="#888"/></g></svg>')}`;

export function crearEjemplo({ ejercicio, misEjercicios, diasMios, meta, iso, perfil }) {
  const semilla = (t) => { let x = 7; for (const c of t) x = (x * 31 + c.charCodeAt(0)) % 2147483647; return () => (x = (x * 48271) % 2147483647) / 2147483647; };
  const lunes = (() => { const d = new Date(); d.setHours(12, 0, 0, 0); return d.getTime() - ((d.getDay() + 6) % 7) * DIA; })();
  // Los ejercicios que tú más haces entran en los entrenos de los demás, para que haya algo que comparar.
  const mios = misEjercicios.slice(0, 5);
  const pubs = [];
  const yo = { id: 'yo', usuario: perfil.usuario || 'tu.usuario', nombre: perfil.nombre || 'Tú', bio: perfil.bio || '', meta, publica: false };
  for (const g of GENTE) {
    const azar = semilla(g.id);
    for (let sem = 11; sem >= 0; sem--) for (let k = 0; k < g.meta; k++) {
      const t = lunes - sem * 7 * DIA + [0, 2, 4, 5][k] * DIA + (k % 2 ? 7.5 : -1) * 36e5 + azar() * 36e5;
      if (azar() > g.cumple || t > Date.now() - 36e5) continue;
      const [nombre, base] = PLANTILLAS[(k + sem) % 3], avance = 11 - sem;
      const extra = mios.filter((_, i) => (i + k + (g.id === 'lucia' ? sem : 0)) % 2 === 0).map((m) => [m.id, m.peso, m.peso * .012]);
      const lista = [...extra, ...base.filter(([id]) => ejercicio(id) && !extra.some((e) => e[0] === id))].slice(0, 5);
      const ejercicios = lista.map(([id, peso, sube], i) => {
        const p = Math.max(2.5, Math.round((peso * g.fuerza + sube * g.ritmo * avance * .8) / 2.5) * 2.5);
        return { id, series: [0, 1, 2].map((j) => ({ peso: p, reps: Math.max(5, 10 - j - (azar() > .6 ? 1 : 0)), rir: Math.max(0, Math.round(g.rir + (i ? 0 : -.4) - j * .5 + azar() * .8)) })) };
      });
      pubs.push({ id: `${g.id}-${sem}-${k}`, de: g.id, cuando: new Date(t).toISOString(), texto: null, destacado: null, discos: 1 + Math.floor(azar() * 8), mio: false, lista: [],
        contenido: { nombre, fecha: iso(t), duracion_seg: 2700 + Math.round(azar() * 1500), ejercicios } });
    }
  }
  pubs.sort((a, b) => b.cuando.localeCompare(a.cuando));
  const de = (id) => pubs.filter((p) => p.de === id);
  const ultimo = de('nora')[0], record = de('alex')[0];
  if (ultimo) {
    const e = ultimo.contenido.ejercicios[0], s = e.series[0]; s.rir = 2;
    ultimo.destacado = { tipo: 'esfuerzo', ejercicio: e.id, peso: s.peso, reps: s.reps, antes: 0, ahora: 2 };
    ultimo.lista = [{ id: 'c1', autor: 'ivan', texto: 'Vaya entreno, eh', cuando: ultimo.cuando }, { id: 'c2', autor: 'lucia', texto: '¿Cuánto descansas entre series?', cuando: ultimo.cuando }];
  }
  if (de('ivan')[0]) de('ivan')[0].medio = { tipo: 'foto', url: FOTO };
  if (record) { const e = record.contenido.ejercicios[0], s = e.series[0]; record.destacado = { tipo: 'record', ejercicio: e.id, marca: `${String(s.peso).replace('.', ',')} kg × ${s.reps}` }; record.texto = 'Por fin ha salido'; }
  const cuenta = { publica: false, ver_musculos: true, ver_mejores: true, ver_rir: false, ver_semana: true, comparar: true, clasificacion: true, av_discos: true, av_comentarios: true, av_seguidores: true, av_retos: true };
  const sigo = new Map(['nora', 'alex', 'ivan', 'lucia'].map((k) => [k, 'siguiendo'])), meSiguen = new Set(['nora', 'alex', 'ivan', 'hugo']), solicitudes = new Set(['sara']);
  const bloqueados = new Set(), silenciados = new Set();
  let oculto = ultimo?.id, reto = null, avisosLeidos = false;
  const persona = (id) => { const g = id === 'yo' ? yo : GENTE.find((x) => x.id === id); return { id: g.id, usuario: g.usuario, nombre: g.nombre }; };
  const relacion = (id) => (id === 'yo' ? 'yo' : sigo.get(id) || 'ninguna');
  const ficha = (id) => ({ ...persona(id), relacion: relacion(id), publica: id === 'yo' ? cuenta.publica : GENTE.find((g) => g.id === id).publica, comunes: id === 'yo' ? 0 : 2 });
  const dias = (id, desde, hasta) => (id === 'yo' ? diasMios(desde, hasta) : new Set(de(id).map((p) => p.contenido.fecha).filter((f) => f >= desde && f <= hasta)).size);
  const metaDe = (id) => (id === 'yo' ? yo.meta : GENTE.find((g) => g.id === id).meta);
  const semana = (id) => ({ hechos: dias(id, iso(lunes), iso(lunes + 6 * DIA)), meta: metaDe(id) });
  const json = (p) => ({ id: p.id, entreno: p.entreno || null, autor: persona(p.de), cuando: p.cuando, texto: p.texto, destacado: p.destacado, contenido: p.contenido, medio: p.medio || null, discos: p.discos, mio: p.mio,
    comentarios: p.lista.length, ultimo: p.lista.length ? { autor: persona(p.lista.at(-1).autor), texto: p.lista.at(-1).texto } : null });
  const ve = (id) => id === 'yo' || (!bloqueados.has(id) && (ficha(id).publica || relacion(id) === 'siguiendo'));
  const error = (codigo) => { throw Object.assign(new Error(codigo), { codigo }); };
  const buscarPub = (id) => { const p = pubs.find((x) => x.id === id); return p && ve(p.de) ? p : error('no_existe'); };
  const visibles = () => pubs.filter((p) => p.id !== oculto && (p.de === 'yo' || (sigo.get(p.de) === 'siguiendo' && !silenciados.has(p.de))));
  const nadie = (id) => { sigo.delete(id); meSiguen.delete(id); solicitudes.delete(id); };
  const sesiones = (id) => de(id).flatMap((p) => p.contenido.ejercicios.map((e) => ({ f: p.contenido.fecha, e: e.id, s: e.series }))).reverse();

  const F = {
    mi_cuenta: () => ({ ...cuenta, ...persona('yo'), bio: yo.bio, seguidores: meSiguen.size, siguiendo: [...sigo.values()].filter((x) => x === 'siguiendo').length, solicitudes: solicitudes.size, publicados: de('yo').length, avisos: avisosLeidos ? 0 : 3 }),
    ajustar: ({ datos }) => { for (const k of Object.keys(cuenta)) if (typeof datos[k] === 'boolean') cuenta[k] = datos[k]; if (cuenta.publica) { solicitudes.forEach((x) => meSiguen.add(x)); solicitudes.clear(); } return F.mi_cuenta(); },
    publicar: ({ h, pesos, rir, duracion, texto, destacado }) => {
      const id = `yo-${h.id || h.inicio || Date.now()}`, i = pubs.findIndex((p) => p.id === id); if (i >= 0) pubs.splice(i, 1);
      pubs.unshift({ id, entreno: id, de: 'yo', cuando: new Date().toISOString(), texto: texto || null, destacado: destacado?.tipo === 'record' && !pesos ? { ...destacado, marca: null } : destacado?.tipo === 'esfuerzo' && !(pesos && rir) ? null : destacado || null, discos: 0, mio: false, lista: [], medio: h.medio || null,
        contenido: { nombre: h.nombre, fecha: h.fecha, ...(duracion ? { duracion_seg: h.duracionSeg ?? (h.duracionMin || 0) * 60 } : {}),
          ejercicios: h.ejercicios.map((e) => ({ id: e.id, series: e.series.map((s) => ({ reps: s.reps, ...(pesos ? { peso: s.peso } : {}), ...(rir && s.rir != null ? { rir: s.rir } : {}) })) })) } });
      return json(pubs[0]);
    },
    despublicar: ({ pub }) => { const i = pubs.findIndex((p) => p.id === pub && p.de === 'yo'); if (i >= 0) pubs.splice(i, 1); return {}; },
    despublicar_todo: () => { for (let i = pubs.length - 1; i >= 0; i--) { if (pubs[i].de === 'yo') pubs.splice(i, 1); else pubs[i].lista = pubs[i].lista.filter((c) => c.autor !== 'yo'); } return {}; },
    gente: () => [...sigo].filter(([id, r]) => r === 'siguiendo' && !silenciados.has(id)).map(([id]) => ({ ...persona(id), ...semana(id) })),
    feed: ({ tras } = {}) => { const l = visibles(), i = tras ? l.findIndex((p) => p.id === tras) + 1 : 0; if (!tras && F.visto) oculto = null; F.visto = true; return (tras ? l.slice(i, i + 10) : visibles().slice(0, 10)).map(json); },
    nuevos: () => ({ entrenos: oculto ? 1 : 0, avisos: avisosLeidos ? 0 : 3 }),
    entreno: ({ pub }) => { const p = buscarPub(pub); return { ...json(p), lista: p.lista.map((c) => ({ ...c, autor: persona(c.autor), borrable: c.autor === 'yo' || p.de === 'yo' })) }; },
    disco: ({ pub, poner }) => { const p = buscarPub(pub); if (p.mio !== poner) { p.mio = poner; p.discos += poner ? 1 : -1; } return { discos: p.discos, mio: p.mio }; },
    comentar: ({ pub, texto }) => { buscarPub(pub).lista.push({ id: `c${Date.now()}`, autor: 'yo', texto: texto.trim(), cuando: new Date().toISOString() }); return F.entreno({ pub }); },
    borrar_comentario: ({ comentario }) => { for (const p of pubs) p.lista = p.lista.filter((c) => c.id !== comentario); return {}; },
    buscar: ({ texto }) => { const q = texto.toLowerCase().replace(/^@/, '').trim(); return q.length < 2 ? [] : GENTE.filter((g) => !bloqueados.has(g.id) && (g.usuario.includes(q) || g.nombre.toLowerCase().includes(q))).map((g) => ficha(g.id)); },
    sugeridos: () => ['hugo', 'paula'].filter((k) => relacion(k) === 'ninguna' && !bloqueados.has(k)).map((k) => ({ ...ficha(k), por: k === 'hugo' ? ['noragil', 'ivansoto'] : ['alexrv'] })),
    perfil: ({ quien, como_otro }) => {
      const q = String(quien).replace(/^@/, ''), g = q === yo.usuario || q === 'yo' ? yo : GENTE.find((x) => x.usuario === q || x.id === q); if (!g || bloqueados.has(g.id)) error('no_existe');
      const mio = g.id === 'yo', todo = mio && !como_otro, c = mio ? cuenta : { ver_semana: true, ver_musculos: true, ver_rir: true, ver_mejores: true }, l = de(g.id).filter((p) => p.id !== oculto);
      const r = { ...ficha(g.id), bio: g.bio, ve: ve(g.id), silenciado: silenciados.has(g.id), me_sigue: meSiguen.has(g.id), seguidores: mio ? meSiguen.size : 12 + g.usuario.length, siguiendo: mio ? sigo.size : 9 + g.nombre.length, publicados: ve(g.id) ? l.length : null };
      if (!r.ve) return r;
      if (c.ver_semana || todo) Object.assign(r, semana(g.id));
      const ejs = l.flatMap((p) => p.contenido.ejercicios), cuentaEj = {}; for (const e of ejs) cuentaEj[e.id] = (cuentaEj[e.id] || 0) + e.series.length;
      const orden = Object.entries(cuentaEj).sort((a, b) => b[1] - a[1]);
      if (c.ver_musculos || todo) r.uso = orden.map(([id, n]) => ({ id, n }));
      if (c.ver_rir || todo) { const x = ejs.flatMap((e) => e.series).filter((s) => s.rir != null).map((s) => s.rir); r.rir = { z0: x.filter((v) => v < 1).length, z12: x.filter((v) => v >= 1 && v < 3).length, z3: x.filter((v) => v === 3).length, z4: x.filter((v) => v > 3).length }; }
      if (c.ver_mejores || todo) r.mejores = orden.slice(0, 3).flatMap(([id]) => { const s = ejs.filter((e) => e.id === id).flatMap((e) => e.series).filter((x) => x.peso > 0).sort((a, b) => b.peso * (30 + b.reps + (b.rir || 0)) - a.peso * (30 + a.reps + (a.rir || 0)))[0]; return s ? [{ id, ...s }] : []; });
      return { ...r, entrenos: l.slice(0, 20).map(json) };
    },
    lista: ({ quien, cual }) => (quien !== 'yo' ? ['nora', 'alex', 'ivan', 'lucia', 'hugo'].filter((k) => k !== quien) : cual === 'seguidores' ? [...meSiguen] : [...sigo].filter(([, r]) => r === 'siguiendo').map(([k]) => k)).filter((k) => !bloqueados.has(k)).map(ficha),
    solicitudes: () => [...solicitudes].map(ficha),
    seguir: ({ quien }) => { sigo.set(quien, GENTE.find((g) => g.id === quien).publica ? 'siguiendo' : 'solicitado'); return ficha(quien); },
    dejar: ({ quien }) => { sigo.delete(quien); return {}; },
    responder: ({ quien, aceptar }) => { solicitudes.delete(quien); if (aceptar) meSiguen.add(quien); else meSiguen.delete(quien); return {}; },
    silenciar: ({ quien, si }) => { if (si) silenciados.add(quien); else silenciados.delete(quien); return {}; },
    bloquear: ({ quien, si }) => { if (si) { bloqueados.add(quien); nadie(quien); } else bloqueados.delete(quien); return {}; },
    bloqueados: () => [...bloqueados].map(persona),
    denunciar: () => ({}),
    comparables: ({ dias: n }) => { const desde = iso(Date.now() - n * DIA); if (!cuenta.comparar) return { dias: n, apagado: true, gente: [] };
      return { dias: n, gente: [...sigo].filter(([, r]) => r === 'siguiendo').map(([id]) => ({ ...persona(id), sesiones: sesiones(id).filter((s) => s.f > desde) })),
        // Sin entrenos tuyos no habría nada que comparar: se enseña con los de una persona inventada, y se avisa.
        mio: mios.length ? null : sesiones('hugo').filter((s) => s.f > desde) }; },
    clasificacion: () => (cuenta.clasificacion ? { gente: ['yo', ...[...sigo].filter(([, r]) => r === 'siguiendo').map(([k]) => k)].map((id) => ({ ...persona(id), yo: id === 'yo', meta: 4 * metaDe(id),
      hechos: [1, 2, 3, 4].reduce((n, k) => n + Math.min(metaDe(id), dias(id, iso(lunes - 7 * k * DIA), iso(lunes - (7 * k - 6) * DIA))), 0) })) } : { apagado: true, gente: [] }),
    reto: () => (reto === false ? null : { id: 'r', desde: iso(lunes), hasta: iso(lunes + 6 * DIA), mio: true, dentro: true, de: persona('yo'),
      gente: ['yo', ...(reto || ['nora', 'alex', 'ivan'])].filter((k) => !bloqueados.has(k)).map((id) => ({ ...persona(id), yo: id === 'yo', dentro: true, meta: metaDe(id), hechos: Math.min(metaDe(id), semana(id).hechos) })) }),
    crear_reto: ({ con }) => { reto = con; return F.reto(); },
    responder_reto: ({ entrar }) => { if (!entrar) reto = false; return F.reto(); },
    animar: () => ({}),
    avisos_leer: () => { const l = [solicitudes.has('sara') && { id: 3, tipo: 'solicitud', de: persona('sara'), cuando: new Date(Date.now() - 12e5).toISOString() }, { id: 2, tipo: 'sigue', de: persona('hugo'), cuando: new Date(Date.now() - 9e7).toISOString() },
      { id: 1, tipo: 'reto', de: persona('nora'), cuando: new Date(Date.now() - 2e8).toISOString(), reto: 'r' }].filter(Boolean).map((a) => ({ ...a, leido: avisosLeidos })); avisosLeidos = true; return l; },
    apagar: () => ({}),
  };
  // Con una espera mínima, como en la realidad. Copia los datos para que nadie los cambie por fuera.
  return async (nombre, datos = {}) => { await new Promise((ok) => setTimeout(ok, 60)); const r = F[nombre](datos); return r == null ? null : structuredClone(r); };
}
