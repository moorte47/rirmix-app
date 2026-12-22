// Lee los CSV que exportan Hevy y Strong y busca la pareja de cada ejercicio en el catálogo de RIRMix.

const normal = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const numero = (v) => Number(String(v ?? '').replace(',', '.')) || 0;

// CSV con comillas, comas o puntos y coma, y saltos de línea dentro de las notas.
export function filasCSV(texto) {
  const t = texto.replace(/^\uFEFF/, ''), primera = t.slice(0, t.indexOf('\n') < 0 ? t.length : t.indexOf('\n'));
  const sep = primera.split(';').length > primera.split(',').length ? ';' : ',';
  const filas = []; let fila = [], campo = '', dentro = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (dentro) { if (c === '"') { if (t[i + 1] === '"') { campo += '"'; i++; } else dentro = false; } else campo += c; }
    else if (c === '"') dentro = true;
    else if (c === sep) { fila.push(campo); campo = ''; }
    else if (c === '\n') { fila.push(campo.replace(/\r$/, '')); filas.push(fila); fila = []; campo = ''; }
    else campo += c;
  }
  if (campo || fila.length) { fila.push(campo.replace(/\r$/, '')); filas.push(fila); }
  return filas.filter((f) => f.some((x) => x !== ''));
}

const MES = { jan: 1, ene: 1, feb: 2, mar: 3, apr: 4, abr: 4, may: 5, jun: 6, jul: 7, aug: 8, ago: 8, sep: 9, oct: 10, nov: 11, dec: 12, dic: 12 };
// «2024-03-05 18:30:00», «5 Mar 2024, 18:30» o «Mar 5, 2024, 6:30 PM» → { fecha, minuto }
export function leerFecha(v) {
  const t = normal(v), dos = (n) => String(n).padStart(2, '0');
  let a, m, d, r = /^(\d{4}) (\d{1,2}) (\d{1,2})/.exec(t);
  if (r) [, a, m, d] = r;
  else if ((r = /^(\d{1,2}) (?:de )?([a-z]{3})[a-z]* (?:de )?(\d{4})/.exec(t))) { d = r[1]; m = MES[r[2]]; a = r[3]; }
  else if ((r = /^([a-z]{3})[a-z]* (\d{1,2}) (\d{4})/.exec(t))) { m = MES[r[1]]; d = r[2]; a = r[3]; }
  if (!a || !m || !(d >= 1 && d <= 31)) return null;
  const h = /(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?/i.exec(v);
  let hora = h ? Number(h[1]) : 0; if (h?.[3]) hora = (hora % 12) + (/p/i.test(h[3]) ? 12 : 0);
  return { fecha: `${a}-${dos(m)}-${dos(d)}`, minuto: hora * 60 + (h ? Number(h[2]) : 0) };
}
// «1h 5m», «45m», «3600» (segundos)
function duracion(v) {
  const h = /(\d+)\s*h/.exec(v), m = /(\d+)\s*m/.exec(v);
  return h || m ? Number(h?.[1] || 0) * 60 + Number(m?.[1] || 0) : Math.round(numero(v) / 60);
}

export function leerCSV(texto) {
  const [cab, ...filas] = filasCSV(texto);
  const cols = (cab || []).map((x) => normal(x)), col = (...n) => n.map((x) => cols.indexOf(x)).find((k) => k >= 0) ?? -1;
  const hevy = cols.includes('exercise title');
  const c = {
    entreno: col('title', 'workout name'), fecha: col('start time', 'date'), fin: col('end time'), dur: col('duration'), ej: col('exercise title', 'exercise name'),
    tipo: col('set type', 'set order'), kg: col('weight kg'), lb: col('weight lbs', 'weight lb'), peso: col('weight'), unidad: col('weight unit'),
    reps: col('reps'), seg: col('duration seconds', 'seconds'), rpe: col('rpe'),
  };
  if (c.ej < 0 || c.fecha < 0 || c.reps < 0) throw new Error('Formato desconocido');
  const unidadCol = c.unidad >= 0 ? normal(filas[0]?.[c.unidad]) : '';
  const unidad = c.kg >= 0 || /^kg/.test(unidadCol) ? 'kg' : c.lb >= 0 || /^lb/.test(unidadCol) ? 'lb' : 'duda';
  const cp = [c.kg, c.lb, c.peso].find((k) => k >= 0), mapa = new Map();
  for (const f of filas) {
    const cuando = leerFecha(f[c.fecha]), nombre = (f[c.ej] || '').trim().slice(0, 80);
    if (!cuando || !nombre) continue;
    const tipo = normal(f[c.tipo]);
    if (/^(warmup|warm up|w$|rest timer|note)/.test(tipo)) continue; // calentamientos, descansos y notas
    const clave = `${f[c.fecha]}|${f[c.entreno]}`;
    if (!mapa.has(clave)) {
      const fin = c.fin >= 0 ? leerFecha(f[c.fin]) : null;
      const minutos = fin ? (fin.minuto - cuando.minuto + 1440) % 1440 : c.dur >= 0 ? duracion(f[c.dur]) : 0;
      mapa.set(clave, { fecha: cuando.fecha, nombre: (f[c.entreno] || 'Entreno').trim().slice(0, 60), minutos: Math.min(600, minutos), ejercicios: [] });
    }
    const w = mapa.get(clave), rpe = numero(f[c.rpe]);
    let e = w.ejercicios.find((x) => x.nombre === nombre);
    if (!e) w.ejercicios.push(e = { nombre, series: [] });
    // RIR = 10 − RPE. Hevy marca las series al fallo; por debajo de RPE 5 no se puede saber.
    const rir = rpe >= 5 && rpe <= 10 ? 10 - rpe : hevy && tipo === 'failure' ? 0 : null;
    e.series.push({ peso: Math.max(0, numero(f[cp])), reps: Math.round(numero(f[c.reps])), segundos: Math.round(numero(f[c.seg])), rir });
  }
  const entrenos = [...mapa.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (!entrenos.length) throw new Error('Sin entrenos');
  return { entrenos, unidad };
}

// Pareja en el catálogo: primero los nombres conocidos (datos/alias.json) y luego el mismo nombre con las palabras en otro orden.
const RELLENO = new Set(['con', 'de', 'en', 'la', 'el', 'al', 'a', 'the', 'with', 'on']);
const clave = (t) => [...new Set(normal(t).split(' ').filter((x) => x && !RELLENO.has(x)))].sort().join(' ');
export function emparejar(nombre, ejercicios, alias) {
  const k = clave(nombre);
  for (const [id, nombres] of Object.entries(alias)) if (Array.isArray(nombres) && nombres.some((n) => clave(n) === k)) return ejercicios.some((e) => e.id === id) ? id : null;
  return ejercicios.find((e) => clave(e.nombre) === k || clave(`${e.nombre} ${e.material}`) === k)?.id || null;
}
