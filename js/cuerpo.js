import { HIERRO } from './hierro.js';
// Figura del cuerpo (delante y detrás) con los músculos que trabaja una rutina en rojo.
// La app lo calcula sola a partir de los ejercicios: músculo principal en rojo fuerte,
// secundarios en rojo suave.

// Zonas que se pintan. Cada una tiene formas para el lado izquierdo de la figura;
// el lado derecho se dibuja en espejo.
const DELANTE = {
  trapecio: ['<path d="M-6 35 Q-16 37 -25 43 L-9 42 Z"/>'],
  hombro: ['<ellipse cx="-30" cy="51" rx="8.5" ry="10.5"/>'],
  pecho: ['<path d="M-2 42 L-21 44 Q-28 53 -24 64 Q-13 70 -2 66 Z"/>'],
  biceps: ['<ellipse cx="-34" cy="75" rx="6.2" ry="12.5"/>'],
  antebrazo: ['<ellipse cx="-38" cy="103" rx="5.2" ry="14" transform="rotate(8 -38 103)"/>'],
  abdomen: ['<rect x="-11" y="70" width="9.5" height="10" rx="3"/>', '<rect x="-11" y="82" width="9.5" height="10" rx="3"/>',
    '<rect x="-11" y="94" width="9.5" height="11" rx="3"/>', '<path d="M-14 70 L-21 68 Q-24 90 -18 107 L-13 106 Z"/>'],
  cuadriceps: ['<path d="M-20 121 Q-28 150 -20 178 L-8 178 Q-4 150 -4 124 Z"/>'],
  aductores: ['<path d="M-3 124 Q-3 142 -7 158 L-1.5 150 L-1.5 124 Z"/>'],
  gemelo: ['<ellipse cx="-14.5" cy="204" rx="5.5" ry="18"/>'],
};
const DETRAS = {
  trapecio: ['<path d="M0 31 L-24 44 L-9 52 L0 82 Z"/>'],
  hombro: ['<ellipse cx="-30" cy="51" rx="8.5" ry="10.5"/>'],
  dorsal: ['<path d="M-9 56 L-25 57 Q-26 80 -11 100 L-6 90 Z"/>'],
  lumbar: ['<rect x="-7.5" y="86" width="7" height="22" rx="3"/>'],
  triceps: ['<ellipse cx="-34" cy="75" rx="6.2" ry="12.5"/>'],
  antebrazo: ['<ellipse cx="-38" cy="103" rx="5.2" ry="14" transform="rotate(8 -38 103)"/>'],
  gluteo: ['<ellipse cx="-10" cy="121" rx="10.5" ry="12"/>'],
  isquios: ['<path d="M-20 135 Q-25 160 -19 180 L-7 180 Q-3 156 -2 135 Z"/>'],
  gemelo: ['<ellipse cx="-14" cy="202" rx="6.5" ry="16"/>'],
};
// Silueta de fondo (cabeza, cuello, manos, cadera, rodillas y pies).
const SILUETA = `<circle cx="0" cy="17" r="12.5"/><rect x="-5" y="28" width="10" height="9" rx="3"/>
  <path d="M-18 106 L18 106 L16 124 L-16 124 Z"/>
  <circle cx="-40" cy="121" r="4"/><circle cx="40" cy="121" r="4"/>
  <ellipse cx="-14" cy="183" rx="5.5" ry="5"/><ellipse cx="14" cy="183" rx="5.5" ry="5"/>
  <path d="M-19 222 L-9 222 L-8 230 L-22 230 Z"/><path d="M19 222 L9 222 L8 230 L22 230 Z"/>`;

// Qué zonas trabaja cada texto de músculo (principal, enfoque o secundario).
const PALABRAS = [
  [/pectoral|pecho/, 'pecho'], [/deltoides|hombro|supraespinoso|infraespinoso|redondo menor|subescapular|manguito/, 'hombro'],
  [/trapecio|romboides|elevador|zona media/, 'trapecio'], [/dorsal|redondo mayor/, 'dorsal'],
  [/lumbar|erector|cadena posterior/, 'lumbar'], [/b[ií]ceps|(?<!tr[ií]ceps )braquial(?!rr)/, 'biceps'],
  [/tr[ií]ceps|anc[oó]neo/, 'triceps'], [/antebrazo|braquiorradial|mu[ñn]eca|agarre/, 'antebrazo'],
  [/abdom|oblicu|core|transverso|flexores de cadera/, 'abdomen'], [/gl[uú]teo|\btensor/, 'gluteo'],
  [/isquio/, 'isquios'], [/cu[aá]driceps/, 'cuadriceps'], [/aductor|gr[aá]cil|pect[ií]neo/, 'aductores'],
  [/gemelo|s[oó]leo|gastrocnemio/, 'gemelo'],
];
const POR_GRUPO = {
  Pecho: 'pecho', Espalda: 'dorsal', Hombro: 'hombro', 'Bíceps': 'biceps', 'Tríceps': 'triceps',
  Antebrazo: 'antebrazo', Pierna: 'cuadriceps', 'Glúteo': 'gluteo', Gemelo: 'gemelo', Abdomen: 'abdomen',
};
function zonasDeTexto(texto) {
  const t = String(texto || '').toLowerCase();
  return PALABRAS.filter(([re]) => re.test(t)).map(([, z]) => z);
}

// Zonas de un ejercicio del catálogo: { principales: Set, secundarias: Set }.
export function zonasEjercicio(e) {
  const principales = new Set(zonasDeTexto(`${e.principal} ${e.musculoPrincipal || ''}`));
  if (!principales.size && POR_GRUPO[e.musculo]) principales.add(POR_GRUPO[e.musculo]);
  const secundarias = new Set((e.secundarios || []).flatMap(zonasDeTexto).filter((z) => !principales.has(z)));
  return { principales, secundarias };
}

// Junta las zonas de varios ejercicios. Si una zona es principal en alguno, queda como principal.
export function zonasRutina(ejercicios) {
  const principales = new Set(), secundarias = new Set();
  for (const e of ejercicios.filter(Boolean)) {
    const z = zonasEjercicio(e);
    z.principales.forEach((x) => principales.add(x));
    z.secundarias.forEach((x) => secundarias.add(x));
  }
  principales.forEach((x) => secundarias.delete(x));
  return { principales, secundarias };
}

// Grupos que se ven en la tarjeta, en el orden del catálogo (Pecho · Hombro · Tríceps).
export function gruposRutina(ejercicios) {
  return [...new Set(ejercicios.filter(Boolean).map((e) => e.musculo))];
}

// Del gris de base (#383836) al rojo de marca (#D62828) según t (0-1).
const TONOS = HIERRO ? [[0x30, 0xE0], [0x30, 0x2F], [0x2E, 0x2F]] : [[0x38, 0xD6], [0x38, 0x28], [0x36, 0x28]];
const mezcla = (t) => `rgb(${TONOS.map(([a, b]) => Math.round(a + (b - a) * t)).join(',')})`;
function figura(mapa, x, { principales = new Set(), secundarias = new Set(), calor = null, elegida = null }) {
  const capa = (zona, formas) => {
    const clase = principales.has(zona) ? 'z-principal' : secundarias.has(zona) ? 'z-secundaria' : 'z-base';
    const izq = formas.join('');
    const estilo = calor ? ` style="fill:${mezcla(Math.min(1, calor[zona] || 0))}"` : '';
    // En el mapa de calor cada zona se puede tocar para ver sus series.
    const toque = calor ? ` data-accion="zona-musculo" data-zona="${zona}"` : '';
    return `<g class="${calor ? `z-base${zona === elegida ? ' z-elegida' : ''}` : clase}"${estilo}${toque}>${izq}<g transform="scale(-1 1)">${izq}</g></g>`;
  };
  return `<g transform="translate(${x} 6)"><g class="z-silueta">${SILUETA}</g>${Object.entries(mapa).map(([z, f]) => capa(z, f)).join('')}</g>`;
}

// Mapa de calor: calor = { zona: 0-1 } (0 gris, 1 rojo fuerte).
export const svgCalor = (calor, etiqueta = '', elegida = null) => svgCuerpo({ calor, elegida }, etiqueta);
export function svgCuerpo(zonas, etiqueta = '') {
  // Figuras juntas y sin márgenes para que el cuerpo se vea lo más grande posible.
  return `<svg class="cuerpo" viewBox="6 4 188 236" preserveAspectRatio="none" role="img" aria-label="${etiqueta}">
    ${figura(DELANTE, 52, zonas)}${figura(DETRAS, 146, zonas)}</svg>`;
}
