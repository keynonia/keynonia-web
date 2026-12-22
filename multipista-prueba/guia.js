// Guía propia: dice el nombre de la sección que viene y cuenta los tiempos antes de que empiece.
// Todo es cálculo (no suena nada aquí): el motor toca lo que esto decide.
import { plano } from './colores.js';
import { esConteo } from './estructura.js';

// Las voces que hay (carpeta guia/). Los nombres con número solo existen hasta cierto número.
export const VOCES = ['1', '2', '3', '4', '5', '6', '7', 'baja-intensidad', 'coro', 'coro-1', 'coro-2', 'coro-3', 'coro-4', 'ending', 'exhortacion',
  'instrumental', 'interludio', 'intro', 'outro', 'post-coro', 'pre-coro', 'pre-coro-1', 'pre-coro-2', 'pre-coro-3', 'pre-coro-4', 'puente',
  'puente-1', 'puente-2', 'puente-3', 'puente-4', 'rap', 'refrain', 'repetir', 'solo', 'vamp', 'verso', 'verso-1', 'verso-2', 'verso-3',
  'verso-4', 'verso-5', 'verso-6'];
const HAY = new Set(VOCES);

// Cómo se puede escribir cada nombre (español, inglés o como lo traiga Ableton). Lo que no calza no se anuncia.
// (?![a-z]) deja pasar «Verso1» o «Coro 2» pero no «Corona».
const BASES = [
  [/^pre ?(coro|chorus)(?![a-z])/, 'pre-coro'],
  [/^post ?(coro|chorus)(?![a-z])/, 'post-coro'],
  [/^(coro|chorus|estribillo)(?![a-z])/, 'coro'],
  [/^(verso|verse|estrofa)(?![a-z])/, 'verso'],
  [/^(puente|bridge)(?![a-z])/, 'puente'],
  [/^(intro|introduccion|introduction)(?![a-z])/, 'intro'],
  [/^(interludio|interlude|turnaround)(?![a-z])/, 'interludio'],
  [/^instrumental(?![a-z])/, 'instrumental'],
  [/^solo(?![a-z])/, 'solo'],
  [/^(final|ending|end|fin|cierre)(?![a-z])/, 'ending'],
  [/^outro(?![a-z])/, 'outro'],
  [/^(repetir|tag)(?![a-z])/, 'repetir'],
  [/^vamp(?![a-z])/, 'vamp'],
  [/^refrain(?![a-z])/, 'refrain'],
  [/^rap(?![a-z])/, 'rap'],
  [/^(exhortacion|exhortation)(?![a-z])/, 'exhortacion'],
  [/^(baja intensidad|baje intensidad|breakdown)(?![a-z])/, 'baja-intensidad'],
];

// «Coro 2» → coro-2; «Coro 7» o «Coro final» → coro (sin número); lo desconocido → null.
export function claveDe(nombre) {
  const texto = plano(nombre).replace(/(\D)(\d)/, '$1 $2');
  for (const [regla, base] of BASES) {
    const m = regla.exec(texto);
    if (!m) continue;
    const n = /^\s*(\d+)(?!\d)/.exec(texto.slice(m[0].length))?.[1];
    return n && HAY.has(`${base}-${n}`) ? `${base}-${n}` : base;
  }
  return null;
}

// Qué voces suenan y cuándo (segundos de la canción).
//  Antes de CADA sección se dice su nombre. El conteo 1, 2, 3… va solo antes de la primera (modo 'inicio', por defecto)
//  o antes de todas (modo 'cada'), y cae en el último compás, antes de que empiece la sección.
//  Si no cabe, no se dice nada: la guía nunca pisa lo que está antes.
//  dur: cuánto dura cada voz (segundos); rej: la rejilla de tempo de la canción (tempo.js).
//  salto: si se pidió ir a otra sección ({ en, a }: el cambio ocurre en 'en' y va a la sección que empieza en 'a'),
//  se anuncia esa sección en vez de la que seguiría, y lo que viene después de 'en' no se anuncia.
export function eventosGuia(c, rej, dur, modo = 'inicio', salto = null) {
  const compas = c.compas || 4;
  let todas = [...(c.sections || [])].sort((a, b) => a.t - b.t);
  if (salto && salto.a != null) {
    const destino = todas.find((s) => Math.abs(s.t - salto.a) < 1e-3 && !esConteo(s.name));
    todas = todas.filter((s) => s.t < salto.en - 1e-3);
    if (destino) todas.push({ id: 'salto', name: destino.name, t: salto.en, destino: true });
  }
  const eventos = [];
  let hechas = 0;
  for (const [i, s] of todas.entries()) {
    if (esConteo(s.name)) continue;
    const contar = modo === 'cada' || !hechas;
    hechas++;
    const desde = i ? todas[i - 1].t : 0;            // la guía no empieza antes de que empiece la sección anterior
    const pulso = rej.pulsoDe(s.t);
    // El conteo sigue el compás que termina justo antes de la sección (con cambios de compás puede ser otro).
    // Cuántos golpes y cuánto dura el compás que termina justo antes de la sección (en x/8 cada golpe es una corchea).
    const tr = rej.compasEn ? rej.compasEn(Math.max(0, pulso - 1e-3)) : { num: c.compas || 4, den: 4 };
    const golpes = tr.num, paso = 4 / tr.den, compas = golpes * paso;
    const conteo = rej.tiempoDe(pulso - compas);     // el «1» cae en el último compás
    const cabe = conteo >= desde - 0.02;
    if (contar && cabe) for (let k = 0; k < golpes && k < 7; k++) eventos.push({ t: rej.tiempoDe(pulso - compas + k * paso), clave: String(k + 1) });
    const clave = claveDe(s.name);
    if (!clave || !dur[clave]) continue;
    // Con conteo, el nombre va justo antes del 1 (al comienzo) o un compás antes (en las demás, para anunciar con tiempo).
    // Sin conteo, va al empezar el último compás. Si ahí no cabe, justo antes de la sección; si tampoco, no va.
    const justo = (contar && cabe ? conteo : s.t) - dur[clave] - 0.12;
    let t = contar && cabe ? (modo === 'cada' ? rej.tiempoDe(pulso - 2 * compas) : justo) : conteo;
    const limite = contar && cabe ? conteo : s.t;
    if (t < desde - 0.02 || t + dur[clave] + 0.05 > limite) t = justo;
    if (t >= desde - 0.02) eventos.push({ t: Math.max(0, t), clave, para: s.t, ...(s.destino && { destino: true, limite }) });
  }
  return eventos.sort((a, b) => a.t - b.t);
}
