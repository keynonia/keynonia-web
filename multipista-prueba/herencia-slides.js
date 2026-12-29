// Las marcas de slides que hizo la cuenta maestra llegan a las iglesias que nunca marcaron esa canción.
// «slidesCat» recuerda cuáles llegaron del catálogo: mientras sigan iguales, se actualizan con él. Si la iglesia mueve una,
// ya son suyas y no se tocan nunca más. Una lista vacía ([]) es de quien las borró a propósito: tampoco vuelven.
import { traducir } from './pistas.js';

export function huella(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return `${texto.length}:${(h >>> 0).toString(36)}`;
}
const orden = (x) => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v));
export const firmaSlides = (l) => huella(orden(l || []));

export const conMarcas = (c) => !!c?.slides?.length;
export const heredadas = (c) => conMarcas(c) && c.slidesCat === firmaSlides(c.slides);
// Lo que viene directo del catálogo se anota como suyo.
export function anotarHeredadas(c) {
  if (conMarcas(c)) c.slidesCat = firmaSlides(c.slides); else delete c.slidesCat;
  return c;
}

// Las marcas son segundos del audio: solo sirven donde los cortes y el tempo son los mismos.
export function mismoAudio(a, b) {
  if (!a || !b || a.arreglo?.length || b.arreglo?.length) return false;
  const reloj = (c) => orden([Number(c.bpm), c.tempos?.length ? c.tempos : 0, c.auto?.master?.tempo || 0]);
  if (reloj(a) !== reloj(b)) return false;
  const otras = new Map((traducir(JSON.parse(JSON.stringify(b)), a.tracks || []).tracks || []).map((t) => [t.id, t]));
  const juntas = (a.tracks || []).filter((t) => otras.has(t.id));
  return juntas.length > 0 && juntas.every((t) => orden(t.clips || 0) === orden(otras.get(t.id).clips || 0));
}

// Pone en la canción de la iglesia las marcas del catálogo, si corresponde. Dice si cambió algo.
export function heredarSlides(c, cat) {
  const nunca = c.slides === undefined && !c.slidesCat;
  if (!conMarcas(cat) || !(nunca || heredadas(c)) || !mismoAudio(c, cat)) return false;
  const firma = firmaSlides(cat.slides);
  if (c.slidesCat === firma) return false;
  c.slides = JSON.parse(JSON.stringify(cat.slides));
  c.slidesCat = firma;
  return true;
}
