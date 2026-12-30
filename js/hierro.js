// Estética «Hierro»: letra Archivo, sin tarjetas y con la barra y los discos como dibujo propio.
// Se enciende con la hoja css/hierro.css en index.html. Quitando esa línea, la app vuelve a la estética clásica.
export const HIERRO = !!globalThis.document?.querySelector('link[href="css/hierro.css"]');

const svg = (d) => d;
// Iconos de trazo recto. Solo cambian los de la barra de abajo y los del entreno.
export const ICONOS_HIERRO = {
  casa: svg('<path d="M3 11 12 3.5 21 11"/><path d="M5.5 9.5V20.5H18.5V9.5"/><path d="M12 20.5V15"/>'),
  pesa: svg('<path d="M0.5 12H23.5"/><path d="M4 8V16M8.3 4.5V19.5M15.7 4.5V19.5M20 8V16" stroke-width="2.6"/>'),
  lista: svg('<path d="M0.5 12H23.5"/><path d="M4 8V16M8.3 4.5V19.5M15.7 4.5V19.5M20 8V16" stroke-width="2.6"/>'),
  r: svg('<path d="M7 21V4H13A4.7 4.7 0 0 1 13 13.4H7M12.5 13.4 18.5 21"/>'),
  persona: svg('<circle cx="12" cy="7.6" r="4.1"/><path d="M3.5 21V19A5 5 0 0 1 8.5 14.8H15.5A5 5 0 0 1 20.5 19V21"/>'),
  fallo: svg('<path d="M4 20V13M9.3 20V9M14.6 20V4M20 20V4" stroke-width="3"/>'),
  copia: svg('<path d="M12 3V14M7 9.5 12 14.5 17 9.5M4 16V20.5H20V16"/>'),
  fuego: svg('<path d="M2 20H22"/><path d="M6 17V6M12 17V6M18 17V6" stroke-width="3.4"/>'),
};
const FLECHAS = { '‹': 'M15 4.5 7.5 12 15 19.5', '⌄': 'M4.5 9 12 16.5 19.5 9', '✕': 'M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5' };
export const flecha = (t) => (FLECHAS[t] ? `<svg class="flecha-h" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="${FLECHAS[t]}"/></svg>` : t);

// Cinco rayitas: llenas, lo que has dado; huecas, las repeticiones que te guardaste.
export const marcas = (n) => `<i class="marcas" aria-hidden="true">${[0, 1, 2, 3, 4].map((k) => `<u${k < 5 - n ? ' class="si"' : ''}></u>`).join('')}</i>`;

const ALTOS = [1, .86, .7, .54, .44, .36], COLORES = ['#F23D3D', '#D62828', '#D62828', '#A32827', '#8F2A2A', '#8F2A2A'];
const nivel = (k) => Math.min(k, 5);

// Discos vistos de canto, uno por ejercicio de la rutina (como mucho 6). El más alto toca el botón «Comenzar».
export function discos(n) {
  const c = Math.max(1, Math.min(6, n)), w = 12, g = 3, W = c * (w + g) + 4, tonos = ['#D62828', '#8F1D1D', '#4A4A47', '#3A3A38', '#30302E', '#2A2A28'], altos = [132, 110, 88, 64, 48, 36];
  return `<svg class="discos" width="${W}" height="132" viewBox="0 0 ${W} 132" aria-hidden="true"><rect x="0" y="62" width="${W}" height="8" fill="#5A5A57"/>${Array.from({ length: c }, (_, k) =>
    `<rect x="${W - (k + 1) * (w + g)}" y="${(132 - altos[k]) / 2}" width="${w}" height="${altos[k]}" rx="3" fill="${tonos[k]}"/>`).join('')}</svg>`;
}

// Barra cargada por los dos lados: cada pareja de discos es un ejercicio. Por dentro y más alto, el de menos RIR medio.
// medias: RIR medio de cada ejercicio (los que no tienen RIR van por fuera).
export function barraCargada(medias, alto, ancho, margen) {
  const orden = [...medias].sort((a, b) => (a ?? 99) - (b ?? 99)).slice(0, 8), n = orden.length, cy = alto / 2, g = 2.5, tope = 9, punta = 20;
  const w = Math.min(17, ((ancho - 2 * margen) * .27) / Math.max(1, n) - g), x0 = ancho - margen - punta - n * (w + g);
  const o = orden.map((_, k) => { const h = alto * ALTOS[nivel(k)], x = x0 + k * (w + g);
    return [x, ancho - x - w].map((a) => `<rect x="${a.toFixed(2)}" y="${((alto - h) / 2).toFixed(1)}" width="${w.toFixed(2)}" height="${h.toFixed(1)}" rx="3" fill="${COLORES[nivel(k)]}"/>`).join(''); }).join('');
  const m = ancho - x0 + tope + 2, t = m - margen;
  return `<svg class="barra-cargada" xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}" role="img" aria-label="Barra cargada: cada pareja de discos es un ejercicio">
    <rect x="${margen}" y="${cy - 5}" width="${t}" height="10" rx="1" fill="#7A7A75"/><rect x="${ancho - m}" y="${cy - 5}" width="${t}" height="10" rx="1" fill="#7A7A75"/>
    <rect x="${m - 2}" y="${cy - 2.5}" width="${ancho - 2 * m + 4}" height="5" fill="#B4B2A9"/><rect x="${m - tope}" y="${cy - 13}" width="${tope}" height="26" rx="2" fill="#B4B2A9"/><rect x="${ancho - m}" y="${cy - 13}" width="${tope}" height="26" rx="2" fill="#B4B2A9"/>${o}</svg>`;
}

// «Hoy: 75 kg × 8-12 · RIR 2» y «La última vez: 75 kg × 10 con RIR 1,7. Mismo peso…», partidos para enseñarlos lado a lado.
const conR = (t) => t.replace(/\s*(?:·|con)\s*RIR (\S+)$/, ' <b class="erre">R$1</b>');
export function hoyYUltima(sug, esc) {
  const hoy = sug.texto.match(/^Hoy: (.+)$/), ult = sug.porque.match(/^La última vez: (.+?)\.(?:\s+(.+))?$/);
  if (!hoy) return '';
  return `<div class="hoy-ultima"><div class="de-hoy"><span>Hoy</span><b>${conR(esc(hoy[1]))}</b></div>${ult ? `<div><span>La última vez</span><b>${conR(esc(ult[1]))}</b></div>` : ''}</div>
    ${(ult ? ult[2] : sug.porque) ? `<p class="pista-hoy">${esc(ult ? ult[2] : sug.porque)}</p>` : ''}`;
}

// ---------- Imágenes para compartir (1080 × 1920; se dibuja en 360 × 640 y se amplía por 3) ----------
const ESTILO_CUERPO = '<style>.z-silueta{fill:#232322}.z-base{fill:#30302E}.z-principal{fill:#E02F2F}.z-secundaria{fill:#7A2B2B}</style>';
const cargar = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const deSVG = (s) => cargar(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`);
const FINA = 'Archivo, system-ui, sans-serif', ANCHA = '"Archivo Ancha", Archivo, system-ui, sans-serif';
async function lienzo(fecha) {
  await Promise.all(['500 14px Archivo', '700 14px Archivo', '850 20px "Archivo Ancha"'].map((f) => document.fonts.load(f))).catch(() => {});
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const g = c.getContext('2d'); g.scale(3, 3); g.textBaseline = 'alphabetic';
  g.fillStyle = '#121212'; g.fillRect(0, 0, 360, 640);
  const logo = await cargar('iconos/logo.svg');
  if (logo) { g.save(); g.beginPath(); g.arc(47, 55, 15.6, 0, Math.PI * 2); g.clip(); g.drawImage(logo, 28, 36, 38, 38); g.restore(); }
  const t = (txt, x, y, font, color = '#F1EFE8', lado = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = lado; g.fillText(txt, x, y); };
  t('RIRMix', 74, 61, `850 17px ${ANCHA}`);
  t(fecha, 332, 60, `500 14px ${FINA}`, '#D3D1C7', 'right');
  return { c, g, t };
}
// Título todo lo grande que quepa, sin pasar de 59.
function titular(g, t, txt, y) {
  let z = 59; g.font = `850 ${z}px ${ANCHA}`;
  z = Math.max(24, Math.min(z, (z * 304) / g.measureText(txt).width)); g.font = `850 ${z}px ${ANCHA}`;
  while (g.measureText(txt).width > 304 && txt.length > 4) txt = `${txt.slice(0, -2)}…`;
  t(txt, 28, y, `850 ${z}px ${ANCHA}`);
}
function cifras(g, t, lista, y) {
  let z = 22; const ancho = (s) => { g.font = `850 ${s}px ${ANCHA}`; return lista.reduce((n, [v]) => n + g.measureText(v).width, 0); };
  while (ancho(z) > 304 - 16 * (lista.length - 1) && z > 14) z--;
  const hueco = Math.min(30, (304 - ancho(z)) / Math.max(1, lista.length - 1)); let x = 28;
  for (const [v, l] of lista) { g.font = `850 ${z}px ${ANCHA}`; const w = g.measureText(v).width; t(v, x, y, `850 ${z}px ${ANCHA}`); t(l, x, y + 18, `700 12.5px ${FINA}`, '#F25252'); g.font = `700 12.5px ${FINA}`; x += Math.max(w, g.measureText(l).width) + hueco; }
}
const blob = (c) => new Promise((ok) => c.toBlob(ok, 'image/png'));
const cuerpoSVG = (s) => s.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="780" height="954" ').replace('>', `>${ESTILO_CUERPO}`);

export async function imagenEntrenoHierro({ nombre, fecha, datos, medias, cuerpo, records, medalla }) {
  const { c, g, t } = await lienzo(fecha);
  titular(g, t, nombre.toUpperCase(), 142);
  const con = records.length > 0, cu = await deSVG(cuerpoSVG(cuerpo)), ba = await deSVG(barraCargada(medias, 72, 360, 40));
  const h = con ? 159 : 262, w = h * (188 / 236) * 1.026;
  if (cu) g.drawImage(cu, 180 - w / 2, 164, w, h);
  const yb = 164 + h + 14; if (ba) g.drawImage(ba, 0, yb, 360, 72);
  cifras(g, t, [[datos.dur, 'Duración'], [datos.volumen, 'Volumen'], [String(datos.series), 'Series']], yb + 108);
  if (con) {
    let y = yb + 140; g.fillStyle = '#30302E'; g.fillRect(28, y, 304, 1);
    t('RÉCORDS DE HOY', 28, y + 22, `850 11.5px ${ANCHA}`, '#F25252');
    const me = await deSVG(medalla.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="120" ')); y += 32;
    for (const r of records.slice(0, 2)) {
      if (me) g.drawImage(me, 28, y + 4, 24, 30);
      g.font = `850 16px ${ANCHA}`; const libre = 304 - 38 - g.measureText(r.valor).width - 10;
      t(r.valor, 332, y + 25, `850 16px ${ANCHA}`, '#F1EFE8', 'right');
      let n = r.nombre; g.font = `600 13.5px ${FINA}`; while (g.measureText(n).width > libre && n.length > 6) n = `${n.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
      t(n, 66, y + 16, `600 13.5px ${FINA}`); t(r.tipo, 66, y + 32, `500 12px ${FINA}`, '#B4B2A9'); y += 44;
    }
    if (records.length > 2) t(`+${records.length - 2} ${records.length === 3 ? 'récord' : 'récords'} más`, 66, y + 12, `500 12px ${FINA}`, '#B4B2A9');
  }
  return blob(c);
}
export async function imagenMesHierro({ nombre, anio, cifras: lista, cuerpo, pie }) {
  const { c, g, t } = await lienzo(String(anio));
  t('MI MES', 28, 104, `850 12px ${ANCHA}`, '#F25252'); titular(g, t, nombre.toUpperCase(), 158);
  const cu = await deSVG(cuerpoSVG(cuerpo)); if (cu) g.drawImage(cu, 180 - 128, 186, 256, 313);
  cifras(g, t, lista, 548); g.fillStyle = '#30302E'; g.fillRect(28, 586, 304, 1); t(pie, 28, 608, `500 12.5px ${FINA}`, '#B4B2A9');
  return blob(c);
}
