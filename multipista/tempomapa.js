// Tempo automatizado: de la línea de tempo del Master sale una versión de la canción con otro reloj.
// Cada trozo de audio se estira o se encoge, y con él todo lo que va pegado: secciones, marcas MIDI,
// y el compás del click y de la guía. Aquí solo están los números (sin pantalla ni audio).
import { puntosAbs, valorEn } from './autodatos.js';

export const TOPE_TEMPO = 0.15;   // ±15 % del tempo original: hasta ahí suena natural
const PASO = 0.01;                // segundos de la canción por cada paso del reloj

export const lineaTempo = (c) => c?.auto?.master?.tempo?.length ? puntosAbs(c, c.auto.master.tempo) : null;
export const bpmOriginalEn = (c, t) => {
  const l = c?.tempos?.length ? c.tempos : null;
  if (!l) return c?.bpm || 120;
  let b = l[0].bpm;
  for (const x of l) if (x.t <= t + 1e-9) b = x.bpm; else break;
  return b;
};

// Dónde cae, en el audio original, el segundo u de la versión nueva (busca en la tabla del reloj).
export function invertirTabla(acum, paso, u) {
  const n = acum.length - 1;
  if (u <= 0) return u;
  let a = 0, b = n;
  while (a < b - 1) { const m = (a + b) >> 1; if (acum[m] <= u) a = m; else b = m; }
  return (a + (u - acum[a]) / Math.max(1e-12, acum[a + 1] - acum[a])) * paso;
}

// Reloj: segundos del audio original → segundos de la versión nueva (y al revés).
// La velocidad en cada instante es bpm(t) / bpmOriginal(t): más BPM = pasa más rápido = dura menos.
export function crearReloj(c, duracion) {
  const pts = lineaTempo(c);
  const n = Math.ceil(duracion / PASO) + 1;
  const acum = new Float64Array(n + 1);
  const rapidez = (t) => {
    if (!pts) return 1;
    const b = bpmOriginalEn(c, t);
    const v = Math.max(b * (1 - TOPE_TEMPO), Math.min(b * (1 + TOPE_TEMPO), valorEn(pts, t)));
    return v / b;
  };
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) * PASO;
    acum[i + 1] = acum[i] + PASO / rapidez(t);
  }
  const aNuevo = (t) => {
    if (t <= 0) return t;
    const x = t / PASO, i = Math.min(n - 1, Math.floor(x));
    return acum[i] + (acum[i + 1] - acum[i]) * (x - i);
  };
  const aOriginal = (u) => invertirTabla(acum, PASO, u);
  return { aNuevo, aOriginal, rapidez, duracion: aNuevo(duracion), hay: !!pts, tabla: acum, paso: PASO };
}

// Todo lo que cambia de sitio en la versión nueva. No toca la canción original.
export function versionConTempo(c, duracion) {
  const r = crearReloj(c, duracion);
  const sections = (c.sections || []).map((s) => ({ ...s, t: r.aNuevo(s.t) }));
  const midi = (c.midi || []).map((m) => ({
    ...m,
    notas: m.notas.map((n) => ({ ...n, t: r.aNuevo(n.t), dur: Math.max(0.01, r.aNuevo(n.t + (n.dur || 0)) - r.aNuevo(n.t)) })),
  }));
  // El compás: un tramo cada 0,5 s del original; el BPM de cada tramo conserva los pulsos exactos.
  const cortes = new Set([0, ...(c.tempos || []).map((x) => x.t)]);
  for (const q of lineaTempo(c) || []) cortes.add(q.t);
  for (let t = 0; t < duracion; t += 0.5) cortes.add(Math.round(t * 1000) / 1000);
  const orden = [...cortes].filter((t) => t >= 0 && t < duracion).sort((a, b) => a - b);
  const crudos = orden.map((t, i) => {
    const fin = i + 1 < orden.length ? orden[i + 1] : duracion;
    const dNuevo = r.aNuevo(fin) - r.aNuevo(t);
    return { t: r.aNuevo(t), bpm: Math.round(((bpmOriginalEn(c, t) * (fin - t)) / Math.max(1e-9, dNuevo)) * 1000) / 1000 };
  });
  // Los tramos seguidos con el mismo BPM se juntan en uno.
  const tempos = crudos.filter((x, i) => !i || Math.abs(x.bpm - crudos[i - 1].bpm) > 0.0005);
  return { reloj: r, sections, midi, tempos, duracion: r.duracion };
}
