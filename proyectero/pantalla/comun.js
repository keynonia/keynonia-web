const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sinTilde = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let relojAviso = 0; function aviso(t, accion) { const a = $('#aviso'); ($('dialog[open]') ?? document.body).append(a); a.textContent = t; if (accion) { const b = el('button', { type: 'button', className: 'accion', textContent: accion.t }); b.onclick = () => { a.hidden = true; accion.hacer(); }; a.append(b); } a.hidden = false; clearTimeout(relojAviso); relojAviso = setTimeout(() => { a.hidden = true; }, accion ? 12000 : 4000); }
const intentar = f => async (...p) => { try { return await f(...p); } catch (e) { aviso(e.message); } };

function cerrar() { $$('.ventanita').forEach(v => v.remove()); $$('[aria-expanded=true]:not(.raizA, .abrir, .rep)').forEach(b => b.setAttribute('aria-expanded', 'false')); }
function ventanita(filas, x, y, clave, flecha) {
  const v = el('div', { className: 'ventanita lista' }); v.dataset.clave = clave;
  for (const f of filas) {
    if (f.nota) { v.append(el('p', { className: 'nota', textContent: f.nota })); continue; }
    const b = el('button', { className: 'fila' + (f.lado ? ' abre' : '') + (f.elegida ? ' elegida' : '') + (f.peligro ? ' peligro' : ''), disabled: !!f.no, title: f.no || '' }, el('span', { textContent: f.t }));
    if (f.v) b.append(el('b', { textContent: f.v }));
    b.onclick = () => { if (f.lado) return alLado(f.lado(), b); cerrar(); f.hacer(); }; v.append(b);
  }
  ($('dialog[open]') ?? document.body).append(v); v.style.left = Math.max(8, Math.min(x, innerWidth - v.offsetWidth - 8)) + 'px'; v.style.top = Math.max(8, Math.min(y, innerHeight - v.offsetHeight - 8)) + 'px'; return v;
}
function abrir(filas, b, clave) {
  const estaba = $(`.ventanita[data-clave="${clave}"]`); cerrar(); if (estaba) return;
  const r = b.getBoundingClientRect(); b.setAttribute('aria-expanded', 'true'); ventanita(filas, r.left, r.bottom + 12, clave);
}
function alLado(filas, fila) {
  const m = fila.closest('.ventanita'); let s = m.nextElementSibling; while (s) { const z = s.nextElementSibling; if (s.matches('.ventanita')) s.remove(); s = z; }
  const q = m.getBoundingClientRect(), r = fila.getBoundingClientRect(), v = ventanita(filas, q.right + 10, r.top - 2, 'lado'); if (q.right + 10 + v.offsetWidth > innerWidth) v.style.left = Math.max(8, q.left - v.offsetWidth - 10) + 'px';
}
document.addEventListener('pointerdown', e => { if (!e.target.closest('.ventanita, [data-menu], #bAlertas')) cerrar(); });
const alCostado = (b, filas, clave) => { const r = b.getBoundingClientRect(), p = b.closest('dialog')?.getBoundingClientRect(); cerrar(); return ventanita(filas, p ? p.right + 10 : r.left - 266, r.top, clave); };
const may = t => t[0].toUpperCase() + t.slice(1), entre = (b, ops, ya, poner) => alCostado(b, ops.map(([v, t]) => ({ t, elegida: v === ya, hacer: () => poner(v) })), 'entre');
function elegirNumero(b, titulo, valores, ya, texto, poner) {
  const p = b.closest('dialog')?.getBoundingClientRect(), q = b.getBoundingClientRect(); cerrar(); const n = el('div', { className: 'rueda', tabIndex: 0, role: 'listbox', ariaLabel: titulo }), t = el('b'), ok = el('button', { type: 'button', className: 'accion', textContent: 'Listo' }), v = el('div', { className: 'ventanita' }, el('div', { className: 'cabeza' }, t, ok), el('div', { className: 'ruedas' }, n, el('div', { className: 'ruedaBanda' })));
  let act = ya; const r = crearRueda(n, valores, x => { if (!v.isConnected) return; t.textContent = texto(x); if (x !== act) { act = x; poner(x); } });
  ($('dialog[open]') ?? document.body).append(v); v.style.left = Math.max(8, Math.min(p ? p.right + 10 : q.left - 266, innerWidth - v.offsetWidth - 8)) + 'px'; v.style.top = Math.max(8, Math.min(q.top, innerHeight - v.offsetHeight - 8)) + 'px'; r.poner(ya); t.textContent = texto(ya); ok.onclick = cerrar; n.focus();
}
const abreF = (t, id, f) => { const b = el('button', { type: 'button', id, className: 'fila abre' }, el('span', { textContent: t }), el('b')); b.onclick = () => f(b); return b; };
const llaveF = (t, id, f) => { const b = el('button', { type: 'button', id, className: 'interruptor', role: 'switch', ariaLabel: t }); b.onclick = f; return el('div', { className: 'fila' }, el('span', { textContent: t }), b); };
const confirmar = (b, nota, t, hacer) => { const r = b.getBoundingClientRect(); cerrar(); ventanita([{ nota }, { t, peligro: true, hacer: intentar(hacer) }], r.left, r.bottom + 12, 'confirmar'); };
