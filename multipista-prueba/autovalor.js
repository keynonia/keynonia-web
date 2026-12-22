// Menú de un punto de automatización (clic derecho o mantener apretado) y casilla para escribir el valor exacto.
// Lo usan la automatización del Set List y la del DAW.
import { aGanancia, aDeslizador } from './escala.js';

const el = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };
export const PRESION_LARGA = 500;   // milisegundos

const db = (v) => {
  const g = aGanancia(v);
  if (g <= 0) return '-∞';
  const d = 20 * Math.log10(g);
  return Math.abs(d) < 0.05 ? '0.0' : `${d > 0 ? '+' : ''}${d.toFixed(1)}`;
};
// Lo que se muestra al mover un punto.
export const textoValor = (param, v) => {
  if (param === 'on') return v ? 'Suena' : 'Callada';
  if (param === 'pan') return !v ? 'C' : `${v < 0 ? 'L' : 'R'}${Math.round(Math.abs(v) * 100)}`;
  if (param === 'tempo') return `${v.toFixed(1)} BPM`;
  return `${db(v)} dB`;
};
// Lo escrito pasa al valor de la línea; null si no se entiende. Lo que se pasa de los topes queda en el tope.
function leer(param, escrito, bpm) {
  const s = escrito.trim().toLowerCase().replace(',', '.').replace(/\s*(db|bpm)$/, '');
  if (param === 'vol' && /^-?\s*(∞|inf)/.test(s)) return 0;
  if (param === 'pan') {
    if (s === 'c') return 0;
    const lado = /^([lr])\s*(\d+(\.\d+)?)$/.exec(s);
    const n = lado ? Number(lado[2]) * (lado[1] === 'l' ? -1 : 1) : Number(s);
    return s && Number.isFinite(n) ? Math.max(-100, Math.min(100, n)) / 100 : null;
  }
  const n = Number(s);
  if (!s || !Number.isFinite(n)) return null;
  if (param === 'tempo') return Math.round(Math.max(bpm * 0.85, Math.min(bpm * 1.15, n)) * 10) / 10;
  if (n < -70) return 0;   // bajo eso ya es silencio
  return aDeslizador(10 ** (Math.min(6, n) / 20));
}

let abierto = null;
export function cerrarValor() { abierto?.remove(); abierto = null; }
document.addEventListener('pointerdown', (e) => { if (abierto && !abierto.contains(e.target)) cerrarValor(); }, true);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarValor(); }, true);

function mostrar(nodo, x, y) {
  cerrarValor();
  abierto = nodo;
  document.body.append(nodo);
  nodo.style.left = `${Math.max(8, Math.min(innerWidth - nodo.offsetWidth - 8, x + 10))}px`;
  nodo.style.top = `${Math.max(8, Math.min(innerHeight - nodo.offsetHeight - 8, y - 20))}px`;
}

function casilla(x, y, { param, v, bpm, alPoner }) {
  const campo = el('input', { type: 'text', autocomplete: 'off', spellcheck: false, ariaLabel: 'Valor exacto',
    value: textoValor(param, v).replace(/ (dB|BPM)$/, '') });
  const caja = el('form', { className: 'auValor' }, campo, el('span', { textContent: param === 'vol' ? 'dB' : param === 'tempo' ? 'BPM' : '' }),
    el('button', { type: 'submit', textContent: 'OK' }));
  caja.onsubmit = (e) => {
    e.preventDefault();
    const nuevo = leer(param, campo.value, bpm);
    if (nuevo === null) { campo.select(); return; }
    cerrarValor();
    alPoner(nuevo);
  };
  campo.onkeydown = (e) => { if (e.key !== 'Escape') e.stopPropagation(); };   // escribir no dispara los atajos
  mostrar(caja, x, y);
  campo.focus();
  campo.select();
}

// El menú del punto: editar el valor (en «Sonido On/Off», elegirlo) o quitarlo.
export function menuPunto(x, y, { param, v, bpm, alPoner, alQuitar }) {
  const opcion = (texto, hacer) => el('button', { type: 'button', className: 'mpOpcion', textContent: texto, onclick: () => { cerrarValor(); hacer(); } });
  const menu = el('div', { className: 'auMenu' }, el('div', { className: 'mpOpciones' },
    ...(param === 'on'
      ? [opcion('Suena', () => alPoner(1)), opcion('Callada', () => alPoner(0))]
      : [el('button', { type: 'button', className: 'mpOpcion', textContent: 'Editar valor',
        onclick: (e) => { e.preventDefault(); casilla(x, y, { param, v, bpm, alPoner }); } })]),
    opcion('Quitar punto', alQuitar)));
  menu.oncontextmenu = (e) => e.preventDefault();
  mostrar(menu, x, y);
}
