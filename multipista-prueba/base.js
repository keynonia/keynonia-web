// El «0 dB» de cada canción: lo que la cuenta maestra deja al autorizar queda como base, y los faders parten de cero.
//  · t.base (cada pista) y mix[canal].base (cada grupo): ganancia lineal; si no está, vale 1.
//  · c.baseVol: dB del volumen de la canción; si no está, vale 0.
// Lo que suena es siempre base × fader, así que normalizar no cambia cómo se oye.
import { escalaNueva } from './escala.js';
import { traducir } from './pistas.js';

export const TOPE_BASE = 4;
export const TOPE_BASE_VOL = 24;
export const baseDe = (o) => o?.base ?? 1;

const redondo = (x) => Math.round(x * 1e9) / 1e9;
const conLinea = (c, id) => !!c.auto?.[id]?.vol?.length;   // con automatización manda la línea: ese control no se toca

function aCero(o) {
  const vol = o.vol ?? 1;
  if (vol === 0) { o.mute = true; o.vol = 1; return; }   // con base 0 nadie podría volver a subirla
  if (vol === 1) return;
  const total = redondo(baseDe(o) * vol);
  if (total > TOPE_BASE) { o.base = TOPE_BASE; o.vol = redondo(total / TOPE_BASE); return; }
  if (total === 1) delete o.base; else o.base = total;
  o.vol = 1;
}

// Deja los faders en 0 dB sonando igual. Sirve para la canción del equipo y para fila.datos del catálogo. Se puede repetir.
export function normalizar(c) {
  escalaNueva(c);
  for (const t of c.tracks || []) {
    if (t.solo) t.solo = false;   // escuchar solo una es cosa del momento
    if (!conLinea(c, t.id)) aCero(t);
  }
  for (const [id, m] of Object.entries(c.mix || {})) {
    if (m.solo) m.solo = false;
    if (!conLinea(c, id)) aCero(m);
  }
  if (c.ajusteVol) {
    const total = (c.baseVol || 0) + c.ajusteVol;
    c.baseVol = Math.max(-TOPE_BASE_VOL, Math.min(TOPE_BASE_VOL, total));
    c.ajusteVol = total - c.baseVol;
  }
  return c;
}

const baseBuena = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= TOPE_BASE;
// Lo que llega de fuera (envíos, borradores, archivos): una base rara se descarta.
export function limpiarBases(c) {
  for (const o of [...(Array.isArray(c.tracks) ? c.tracks : []), ...Object.values(c.mix || {})]) {
    if (o && typeof o === 'object' && 'base' in o && !baseBuena(o.base)) delete o.base;
  }
  if ('baseVol' in c && !(typeof c.baseVol === 'number' && Math.abs(c.baseVol) <= TOPE_BASE_VOL)) delete c.baseVol;
  return c;
}

const sinMover = (o) => Math.abs((o.vol ?? 1) - 1) < 1e-9;
function tomar(o, base) { if (base === undefined || base === 1) delete o.base; else o.base = base; }
const firma = (c) => JSON.stringify([c.tracks.map((t) => baseDe(t)), Object.entries(c.mix || {}).map(([k, m]) => [k, baseDe(m)]).sort(), c.baseVol || 0]);

// Canción con proyecto de una organización: lo que no movieron toma la base del catálogo; lo movido conserva su propio
// par base + fader (así nunca se baja dos veces). Dice si cambió algo.
export function fundirBase(c, datosCatalogo) {
  escalaNueva(c);
  const antes = firma(c);
  const cat = limpiarBases(traducir(JSON.parse(JSON.stringify(datosCatalogo || {})), c.tracks));
  const porId = new Map((cat.tracks || []).map((t) => [t.id, t]));
  for (const t of c.tracks) if (porId.has(t.id) && sinMover(t)) tomar(t, porId.get(t.id).base);
  const mix = (c.mix ||= {});
  for (const id of new Set([...Object.keys(mix), ...Object.keys(cat.mix || {})])) {
    const suyo = cat.mix?.[id];
    if (!mix[id]) { if (suyo?.base !== undefined) mix[id] = { vol: 1, mute: false, solo: false, pan: 0, base: suyo.base }; continue; }
    if (sinMover(mix[id])) tomar(mix[id], suyo?.base);
  }
  if (!c.ajusteVol) { if (cat.baseVol) c.baseVol = cat.baseVol; else delete c.baseVol; }
  return firma(c) !== antes;
}
