// Código QR (texto corto, corrección de errores M, versiones 1 a 6) dibujado como SVG. Sin librerías ni internet.
//                 [módulos, códigos de error por bloque, bloques, datos por bloque]
const VERSIONES = [[21, 10, 1, 16], [25, 16, 1, 28], [29, 26, 1, 44], [33, 18, 2, 32], [37, 24, 2, 43], [41, 16, 4, 27]];
const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const por = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
function errores(datos, n) {
  let g = [1];
  for (let i = 0; i < n; i++) { const s = [...g, 0]; g.forEach((v, k) => { s[k + 1] ^= por(v, EXP[i]); }); g = s; }
  const r = [...datos, ...Array(n).fill(0)];
  for (let i = 0; i < datos.length; i++) { const f = r[i]; if (f) g.forEach((v, k) => { r[i + k] ^= por(v, f); }); }
  return r.slice(datos.length);
}
const MASCARAS = [(f, c) => (f + c) % 2, (f) => f % 2, (f, c) => c % 3, (f, c) => (f + c) % 3, (f, c) => (Math.floor(f / 2) + Math.floor(c / 3)) % 2,
  (f, c) => ((f * c) % 2) + ((f * c) % 3), (f, c) => (((f * c) % 2) + ((f * c) % 3)) % 2, (f, c) => (((f + c) % 2) + ((f * c) % 3)) % 2];

export function matrizQR(texto) {
  const bytes = [...new TextEncoder().encode(texto)], v = VERSIONES.findIndex(([, , b, d]) => bytes.length + 2 <= b * d);
  if (v < 0) return null;
  const [n, ec, bloques, porBloque] = VERSIONES[v], total = bloques * porBloque;
  let bits = '0100' + bytes.length.toString(2).padStart(8, '0') + bytes.map((b) => b.toString(2).padStart(8, '0')).join('');
  bits += '0'.repeat(Math.min(4, total * 8 - bits.length)); bits += '0'.repeat((8 - (bits.length % 8)) % 8);
  const datos = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let k = 0; datos.length < total; k++) datos.push(k % 2 ? 0x11 : 0xec);
  const D = Array.from({ length: bloques }, (_, b) => datos.slice(b * porBloque, (b + 1) * porBloque)), E = D.map((d) => errores(d, ec));
  const orden = []; for (let i = 0; i < porBloque; i++) D.forEach((d) => orden.push(d[i])); for (let i = 0; i < ec; i++) E.forEach((e) => orden.push(e[i]));
  const flujo = orden.map((b) => b.toString(2).padStart(8, '0')).join('');

  const m = Array.from({ length: n }, () => Array(n).fill(null)), fijo = Array.from({ length: n }, () => Array(n).fill(false));
  const pon = (f, c, x) => { if (f >= 0 && c >= 0 && f < n && c < n) { m[f][c] = x ? 1 : 0; fijo[f][c] = true; } };
  const ojo = (f, c) => { for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) { const d = Math.max(Math.abs(i - 3), Math.abs(j - 3)); pon(f + i, c + j, d === 3 || d < 2); } };
  ojo(0, 0); ojo(0, n - 7); ojo(n - 7, 0);
  for (let i = 8; i < n - 8; i++) { pon(6, i, i % 2 === 0); pon(i, 6, i % 2 === 0); }
  if (v > 0) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) pon(n - 7 + i, n - 7 + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  const formato = (mascara) => {
    let r = mascara << 10; for (let i = 14; i > 9; i--) if (r >> i & 1) r ^= 0x537 << (i - 10); // nivel M = 00
    const f = ((mascara << 10) | r) ^ 0x5412, bit = (i) => f >> i & 1;
    for (let i = 0; i < 15; i++) {
      if (i < 6) pon(i, 8, bit(i)); else if (i < 8) pon(i + 1, 8, bit(i)); else pon(n - 15 + i, 8, bit(i));
      if (i < 8) pon(8, n - 1 - i, bit(i)); else if (i < 9) pon(8, 7, bit(i)); else pon(8, 14 - i, bit(i));
    }
    pon(n - 8, 8, 1);
  };
  formato(0);
  const libres = [];
  for (let c = n - 1, sube = true; c > 0; c -= 2, sube = !sube) { if (c === 6) c--; for (let k = 0; k < n; k++) for (const d of [0, 1]) { const f = sube ? n - 1 - k : k; if (!fijo[f][c - d]) libres.push([f, c - d]); } }
  const castigo = () => {
    let p = 0, negros = 0;
    for (const t of [m, m[0].map((_, c) => m.map((f) => f[c]))]) for (const fila of t) {
      const s = fila.join(''); for (const r of s.match(/0{5,}|1{5,}/g) || []) p += r.length - 2;
      for (let i = 0; i + 11 <= n; i++) if (['10111010000', '00001011101'].includes(s.slice(i, i + 11))) p += 40;
    }
    for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) { negros += m[f][c]; if (f && c && m[f][c] === m[f - 1][c] && m[f][c] === m[f][c - 1] && m[f][c] === m[f - 1][c - 1]) p += 3; }
    return p + Math.floor(Math.abs((negros / n / n) * 100 - 50) / 5) * 10;
  };
  const con = (k) => { libres.forEach(([f, c], i) => { m[f][c] = Number(flujo[i] || 0) ^ (MASCARAS[k](f, c) === 0 ? 1 : 0); }); formato(k); };
  let mejor = 0, menos = Infinity;
  for (let k = 0; k < 8; k++) { con(k); const p = castigo(); if (p < menos) { menos = p; mejor = k; } }
  con(mejor);
  return m;
}
export function svgQR(texto, lado) {
  const m = matrizQR(texto); if (!m) return '';
  const n = m.length + 8, d = m.map((f, y) => f.map((x, c) => (x ? `M${c + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('');
  return `<svg class="qr" width="${lado}" height="${lado}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="Tu código QR"><rect width="${n}" height="${n}" fill="#F1EFE8"/><path d="${d}" fill="#121212"/></svg>`;
}
