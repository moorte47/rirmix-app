// Ventana de pregunta de la app. Sustituye a la del navegador (confirm y alert), que es distinta en cada móvil.
let cerrar = null;
export const cerrarDialogo = () => cerrar?.(false);
// Devuelve una promesa: true si se acepta; false si se cancela, se toca fuera, se pulsa Escape o se vuelve atrás.
// Los textos se ponen como texto, no como HTML. no: null deja un solo botón.
export function preguntar({ titulo, texto = '', si = 'Aceptar', no = 'Cancelar' }) {
  cerrar?.(false);
  return new Promise((ok) => {
    const antes = document.activeElement, d = document.createElement('div'), caja = document.createElement('div');
    d.id = 'dialogo'; caja.className = 'dialogo-caja';
    caja.setAttribute('role', 'alertdialog'); caja.setAttribute('aria-modal', 'true'); caja.setAttribute('aria-labelledby', 'dialogo-t');
    const pieza = (tipo, clase, t, id) => { const e = document.createElement(tipo); e.className = clase; e.textContent = t; if (id) e.id = id; return e; };
    caja.append(pieza('h2', '', titulo, 'dialogo-t'));
    if (texto) { caja.append(pieza('p', 'tenue', texto, 'dialogo-p')); caja.setAttribute('aria-describedby', 'dialogo-p'); }
    const fin = (v) => { if (cerrar !== fin) return; cerrar = null; d.remove(); if (antes?.isConnected) antes.focus({ preventScroll: true }); ok(v); };
    cerrar = fin;
    const bSi = pieza('button', 'principal ancho', si), bNo = no && pieza('button', 'ancho', no);
    bSi.addEventListener('click', () => fin(true)); bNo?.addEventListener('click', () => fin(false));
    caja.append(bSi, ...(bNo ? [bNo] : []));
    d.append(caja);
    d.addEventListener('click', (ev) => { if (ev.target === d) fin(false); });
    // El tabulador no sale de la ventana.
    d.addEventListener('keydown', (ev) => { if (ev.key === 'Tab') { ev.preventDefault(); (document.activeElement === bSi && bNo ? bNo : bSi).focus(); } });
    document.body.append(d); (bNo || bSi).focus({ preventScroll: true });
  });
}
export const avisar = (titulo, texto = '') => preguntar({ titulo, texto, si: 'Entendido', no: null });
