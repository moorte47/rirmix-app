// Lee los archivos que exportan otras apps de entreno y busca la pareja de cada ejercicio en el catálogo de RIRMix.
// Formatos: Hevy, Strong, Fitbod, FitNotes, Lyfta, Jefit, MacroFactor, Gravl, Liftosaur, StrengthLog, MassBuilder,
// GymRun y cualquier tabla con fecha, ejercicio, peso y repeticiones (cabeceras en español o en inglés).

const normal = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const numero = (v) => Number(String(v ?? '').replace(',', '.').replace(/[^\d.-]/g, '')) || 0;
const LIBRA = 0.45359237;

// CSV con comillas, comas, puntos y coma o tabuladores, y saltos de línea dentro de las notas.
export function filasCSV(texto) {
  const t = texto.replace(/^\uFEFF/, '').trimStart(), primera = t.slice(0, t.indexOf('\n') < 0 ? t.length : t.indexOf('\n'));
  const sep = [',', ';', '\t'].reduce((a, b) => (primera.split(b).length > primera.split(a).length ? b : a));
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

// Meses en español, inglés, portugués, italiano y catalán: Hevy los escribe en el idioma de la app.
const MES = { jan: 1, ene: 1, gen: 1, feb: 2, fev: 2, mar: 3, apr: 4, abr: 4, may: 5, mai: 5, mag: 5, jun: 6, giu: 6, jul: 7, lug: 7, aug: 8, ago: 8, sep: 9, set: 9, oct: 10, out: 10, ott: 10, nov: 11, dec: 12, dic: 12, dez: 12, des: 12 };
const dos = (n) => String(n).padStart(2, '0');
// «2024-03-05 18:30:00», «5 Mar 2024, 18:30», «Mar 5, 2024, 6:30 PM», «05/03/2024» o la hora en segundos → { fecha, minuto }.
// Con zona horaria (Fitbod, Liftosaur) se pasa a la hora del móvil. mesPrimero: las fechas con barras van al estilo de EE. UU.
export function leerFecha(v, mesPrimero = false) {
  const s = String(v ?? '').trim();
  const abs = /^\d{10}$/.test(s) ? Number(s) * 1000 : /^\d{13}$/.test(s) ? Number(s)
    : /^\d{4}-\d{2}-\d{2}[T ][\d:.]+ ?(Z|[+-]\d{2}:?\d{2})$/.test(s) ? Date.parse(s.replace(' ', 'T').replace(/ ?([+-]\d{2}):?(\d{2})$/, '$1:$2')) : NaN;
  if (abs) { const x = new Date(abs); return { fecha: `${x.getFullYear()}-${dos(x.getMonth() + 1)}-${dos(x.getDate())}`, minuto: x.getHours() * 60 + x.getMinutes() }; }
  const t = normal(s);
  let a, m, d, r = /^(\d{4}) (\d{1,2}) (\d{1,2})/.exec(t);
  if (r) [, a, m, d] = r;
  else if ((r = /^(\d{1,2}) (\d{1,2}) (\d{4})/.exec(t))) [, d, m, a] = mesPrimero ? [r[0], r[2], r[1], r[3]] : r;
  else if ((r = /^(\d{1,2}) (?:de )?([a-z]{3})[a-z]* (?:de )?(\d{4})/.exec(t))) { d = r[1]; m = MES[r[2]]; a = r[3]; }
  else if ((r = /^([a-z]{3})[a-z]* (\d{1,2}) (\d{4})/.exec(t))) { m = MES[r[1]]; d = r[2]; a = r[3]; }
  if (!a || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return null;
  const h = /(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?/i.exec(s);
  let hora = h ? Number(h[1]) : 0; if (h?.[3]) hora = (hora % 12) + (/p/i.test(h[3]) ? 12 : 0);
  return { fecha: `${a}-${dos(m)}-${dos(d)}`, minuto: hora * 60 + (h ? Number(h[2]) : 0) };
}
// «01:12:30», «1:30» (min:seg) o «90» → segundos
function segundos(v) {
  const p = String(v ?? '').trim().split(':');
  return p.length > 1 ? p.reduce((a, x) => a * 60 + numero(x), 0) : numero(v);
}
// «1h 5m», «45m», «01:12:30» o «3600» (segundos) → minutos
function duracion(v) {
  const h = /(\d+)\s*h/.exec(v), m = /(\d+)\s*m/.exec(v);
  return h || m ? Number(h?.[1] || 0) * 60 + Number(m?.[1] || 0) : Math.round(segundos(v) / 60);
}

// Jefit mete varias tablas en un archivo, separadas por «### EXERCISE LOGS ###», y cada ejercicio en una fila con «80x8,85x6».
function filasJefit(texto) {
  const tablas = {}; let actual = null;
  for (const l of texto.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const t = /^\s*"?#{2,}\s*([A-Za-z][A-Za-z ]*)/.exec(l);
    if (t) tablas[normal(t[1])] = actual = []; else if (/^\s*"?#+/.test(l)) actual = null; else if (actual && l.trim()) actual.push(l);
  }
  const leer = (n) => { const [cab, ...f] = filasCSV((tablas[n] || []).join('\n')), c = (cab || []).map(normal); return f.map((x) => Object.fromEntries(c.map((k, i) => [k, x[i]]))); };
  const sesiones = Object.fromEntries(leer('workout sessions').map((s) => [s.id, s]));
  const filas = [['date', 'session', 'duration sec', 'exercise', 'weight', 'reps']];
  for (const e of leer('exercise logs')) {
    const s = sesiones[e.belongsession] || {};
    for (const x of String(e.logs || '').split(',')) {
      const r = /^\s*([\d.]*)\s*x\s*(\d+)/i.exec(x);
      if (r) filas.push([e.mydate || s.mydate || s.starttime, e.belongsession, s['total time'], e.ename, r[1], r[2]]);
    }
  }
  return filas;
}

const SI = /^(true|yes|si|1)$/;
export function leerCSV(texto) {
  // Lyfta escribe las tildes en código (\303\251 o \351).
  const limpio = texto.replace(/(?:\\[0-3][0-7]{2})+/g, (t) => {
    const b = Uint8Array.from(t.slice(1).split('\\'), (x) => parseInt(x, 8));
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('latin1').decode(b); }
  });
  const jefit = /###\s*EXERCISE LOGS/i.test(limpio);
  const [cab, ...filas] = jefit ? filasJefit(limpio) : filasCSV(limpio);
  const cols = (cab || []).map((x) => normal(x)), col = (...n) => n.map((x) => cols.indexOf(x)).find((k) => k >= 0) ?? -1;
  const gymrun = cols.includes('para6'); // en GymRun «Time» es la hora del entreno, no lo que dura la serie
  const c = {
    entreno: col('title', 'workout name', 'day name', 'routine', 'workout', 'entreno', 'entrenamiento', 'nombre del entrenamiento', 'nombre del entreno'),
    fecha: col('start time', 'date', 'workout datetime', 'start', 'fecha'), sesion: col('session', 'workout'), hora: col('start date'), fin: col('end time', 'end'),
    dur: gymrun ? -1 : col('duration sec', 'workout duration', 'workout duration seconds', 'duration', 'duracion'), durMin: col('workout duration min'),
    ej: col('exercise title', 'exercise name', 'exercise', 'ejercicio', 'nombre del ejercicio'),
    tipo: col('set type', 'set order', 'orden de la serie'), calienta: col('iswarmup', 'is warmup set', 'warmup', 'calentamiento'),
    kg: col('weight kg', 'completed weight kg', 'peso kg'), lb: col('weight lbs', 'weight lb'), peso: col('completed weight value', 'weight', 'peso', 'kg'), extra: col('extraweight'),
    unidad: col('completed weight unit', 'weight unit', 'unidad'),
    reps: col('completed reps', 'reps', 'repetitions', 'repeticiones'), rpe: col('completed rpe', 'rpe'), rir: col('rir', 'reps in reserve'),
    seg: gymrun ? col('duration') : col('duration seconds', 'seconds', 'duration s', 'set duration sec', 'completed set time seconds', 'time', 'segundos', ...(cols.includes('workout duration') ? ['duration'] : [])),
  };
  if (c.ej < 0 || c.fecha < 0 || c.reps < 0) throw new Error('Formato desconocido');
  const val = (f, k) => (k >= 0 ? String(f[k] ?? '').trim() : '');
  // «05/13/2024»: si el segundo número pasa de 12 en alguna fila, el mes va delante en todo el archivo.
  const mesPrimero = filas.some((f) => /^\d{1,2}[/.-](1[3-9]|2\d|3[01])[/.-]\d{4}/.test(val(f, c.fecha)));
  let sinUnidad = false;
  const pesoKg = (f) => {
    const kg = val(f, c.kg), lb = val(f, c.lb);
    if (kg) return numero(kg);
    if (lb) return numero(lb) * LIBRA;
    const p = numero(val(f, c.peso) || val(f, c.extra)), u = normal(val(f, c.unidad));
    if (/^(lb|pound|libra)/.test(u)) return p * LIBRA;
    if (p && !/^k/.test(u) && cols[c.peso] !== 'kg') sinUnidad = true;
    return p;
  };
  const mapa = new Map();
  for (const f of filas) {
    const cuando = leerFecha(val(f, c.fecha), mesPrimero), nombre = val(f, c.ej).slice(0, 80);
    if (!cuando || !nombre) continue;
    const tipo = normal(val(f, c.tipo));
    if (/^(warm|w$|calenta|rest timer|note)/.test(tipo) || SI.test(normal(val(f, c.calienta)))) continue; // calentamientos, descansos y notas
    const clave = [c.fecha, c.hora, c.entreno, c.sesion].map((k) => val(f, k)).join('|');
    if (!mapa.has(clave)) {
      const fin = c.fin >= 0 ? leerFecha(val(f, c.fin)) : null;
      const minutos = fin ? (fin.minuto - cuando.minuto + 1440) % 1440 : c.durMin >= 0 ? Math.round(numero(val(f, c.durMin))) : c.dur >= 0 ? duracion(val(f, c.dur)) : 0;
      mapa.set(clave, { fecha: cuando.fecha, minuto: cuando.minuto, nombre: (val(f, c.entreno) || 'Entreno').slice(0, 60), minutos: Math.min(600, minutos), ejercicios: [] });
    }
    const w = mapa.get(clave), rpe = numero(val(f, c.rpe)), rirEscrito = val(f, c.rir);
    let e = w.ejercicios.find((x) => x.nombre === nombre);
    if (!e) w.ejercicios.push(e = { nombre, series: [] });
    // RIR = 10 − RPE. Las series marcadas al fallo son RIR 0; por debajo de RPE 5 no se puede saber y se deja vacío.
    const rir = /^\d/.test(rirEscrito) ? Math.min(10, numero(rirEscrito)) : rpe >= 5 && rpe <= 10 ? 10 - rpe : /^(failure|f$|fallo|al fallo)/.test(tipo) ? 0 : null;
    e.series.push({ peso: Math.max(0, pesoKg(f)), reps: Math.round(numero(val(f, c.reps))), segundos: Math.round(segundos(val(f, c.seg))), rir });
  }
  const entrenos = [...mapa.values()].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.minuto - b.minuto);
  if (!entrenos.length) throw new Error('Sin entrenos');
  return { entrenos, unidad: sinUnidad ? 'duda' : 'kg' };
}

// ---------- Parejas de ejercicios ----------
// Un nombre se reduce a sus palabras, sin orden, sin plurales y con el material siempre igual, para que
// «Bench Press (Barbell)», «Barbell Bench Press» y «Flat Bench Press - Barbell» sean el mismo.
const RELLENO = new Set(['con', 'de', 'del', 'en', 'la', 'el', 'al', 'a', 'the', 'with', 'on', 'flat']);
const IGUAL = { lever: 'machine', maquina: 'machine', db: 'dumbbell', mancuerna: 'dumbbell', bb: 'barbell', barra: 'barbell', polea: 'cable', multipower: 'smith', flye: 'fly', pushup: 'push up', pullup: 'pull up', chinup: 'chin up', situp: 'sit up', stepup: 'step up', pushdown: 'push down', pressdown: 'push down', pulldown: 'pull down' };
const hechas = new Map();
const palabras = (t) => {
  if (hechas.has(t)) return hechas.get(t);
  const x = normal(t).split(' ').map((p) => (p.length > 3 && /[^s]s$/.test(p) ? p.slice(0, -1) : p)).map((p) => IGUAL[p] || p).join(' ')
    .replace(/\b(ez barbell|ez bar|barbell z|e z bar)\b/g, 'ezbar').replace(/\b(smith machine|machine smith)\b/g, 'smith');
  const r = [...new Set(x.split(' ').filter((p) => p && !RELLENO.has(p)))].sort();
  hechas.set(t, r); return r;
};
const clave = (t) => palabras(t).join(' ');
const nombresDe = (e, alias) => [e.nombre, `${e.nombre} ${e.material}`, ...(Array.isArray(alias[e.id]) ? alias[e.id] : [])];
// Pareja segura: un nombre conocido (datos/alias.json) o el mismo nombre con las palabras en otro orden.
export function emparejar(nombre, ejercicios, alias) {
  const k = clave(nombre), t = normal(nombre);
  // Primero el nombre tal cual: «Down to up» y «Up to down» tienen las mismas palabras y no son lo mismo.
  return ejercicios.find((e) => (Array.isArray(alias[e.id]) ? alias[e.id] : []).some((n) => normal(n) === t))?.id
    || ejercicios.find((e) => (Array.isArray(alias[e.id]) ? alias[e.id] : []).some((n) => clave(n) === k))?.id
    || ejercicios.find((e) => clave(e.nombre) === k || clave(`${e.nombre} ${e.material}`) === k)?.id || null;
}
// Nombres que antes se emparejaban con otro ejercicio. Al volver a abrir el mismo archivo no se traen dos veces.
export const ANTES_ERA = { 'press-militar-sentado-barra': 'press-militar-barra', 'remo-sentado-polea-ancho': 'remo-sentado-polea',
  'remo-isolateral-maquina': 'remo-pecho-apoyado-maquina', 'pullover-cuerda-polea': 'pullover-polea', 'curl-inverso-barra': 'curl-inverso-barra-z' };
// Los que más se parecen, para elegir a mano. No se ponen solos.
export function parecidos(nombre, ejercicios, alias, cuantos = 3) {
  const p = palabras(nombre);
  return ejercicios.map((e) => ({ id: e.id, v: Math.max(...nombresDe(e, alias).map((n) => { const q = palabras(n), c = q.filter((x) => p.includes(x)).length; return c / (p.length + q.length - c); })) }))
    .filter((x) => x.v >= 0.4).sort((a, b) => b.v - a.v).slice(0, cuantos).map((x) => x.id);
}

// ---------- Cómo sacar el historial de cada app ----------
// Pasos comprobados el 24 dic 2026 en la ayuda oficial de Hevy, Strong y Jefit, y en guías de terceros para el resto.
export const GUIAS = [
  { app: 'Hevy', pasos: ['Abre Hevy y ve a tu perfil.', 'Entra en Ajustes (Settings) y en «Exportar e importar datos» (Export & Import Data).', 'Pulsa «Exportar datos» y elige «Exportar entrenamientos» (Export Workouts).', 'Guarda el archivo CSV en el móvil.'], nota: 'Elige los entrenamientos, no las medidas: son dos archivos distintos.' },
  { app: 'Symmetry', pasos: ['Symmetry no anuncia ninguna opción para exportar tu historial.', 'Lo que sí puedes hacer es pedírselo por correo: son tus datos y, en la Unión Europea, tienen en principio un mes para contestarte.', 'Cuando te manden el archivo, ábrelo aquí. Si viene en una tabla con fecha, ejercicio, peso y repeticiones, lo leeremos.'], nota: 'Si antes usabas Hevy o Strong, y conservas esa cuenta, saca de allí esa parte del historial.', correo: 'soporte@symmetry.club' },
  { app: 'Strong', pasos: ['Abre Strong y entra en Ajustes (Settings).', 'En iPhone pulsa «Export Strong Data»; en Android, «Export Data».', 'Guarda el archivo CSV en el móvil.'] },
  { app: 'Jefit', pasos: ['Entra en jefit.com desde el navegador, con tu cuenta.', 'Ve a Settings y luego a Data Controls.', 'Pulsa «Export Data» y descarga el archivo.'] },
  { app: 'Fitbod', pasos: ['Abre la pestaña Log y pulsa el engranaje.', 'Baja hasta «Export Workout Data».', 'Guarda el archivo CSV en el móvil.'], nota: 'Si en Android no te sale esa opción, pide el archivo a su soporte: support@fitbod.me.' },
  { app: 'FitNotes', pasos: ['Entra en Settings y busca «Spreadsheet Export».', 'Elige los entrenos (Workout Data) y guarda el archivo CSV.'], nota: 'No sirve la copia de seguridad (backup): tiene que ser el CSV.' },
  { app: 'Lyfta', pasos: ['Busca en los ajustes la opción de importar y exportar datos.', 'Exporta tus entrenos y guarda el archivo CSV.'] },
  { app: 'Otra app o una hoja de cálculo', pasos: ['Busca en sus ajustes algo como «Exportar datos» o «Export» y elige CSV.', 'Si llevas tus entrenos en Excel o Google Sheets, pon las columnas Fecha, Ejercicio, Peso y Reps (y RIR, si lo apuntas), con una serie por fila.', 'Guárdalo como CSV y ábrelo aquí.'], nota: 'También leemos MacroFactor, Gravl, Liftosaur, StrengthLog, MassBuilder y GymRun.' },
];
