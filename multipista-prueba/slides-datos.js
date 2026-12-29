// Slides del proyectero dentro de Multipista: de dónde sale la letra y qué slide toca en cada momento.
// «partes.js» es el mismo archivo del proyectero, sin cambios: así los dos arman y numeran los slides igual.
import * as archivo from './partes.js';
import { rejilla } from './tempo.js';
export const { componer, hallarMarca, numero } = globalThis.Partes ?? archivo.default.Partes;

// Marca guardada en la canción (c.slides): { t, seccion, slide, texto, id }. El «id» es la identidad del slide: la marca lo sigue aunque se divida, se mueva o cambie su texto.
export const textoDe = (d) => (d.lineas || []).map((l) => String(l).trim()).find(Boolean) || '';
export const marcaDe = (d, t) => ({ t, seccion: d.seccion?.id ?? '', slide: Math.max(1, d.slide | 0), texto: textoDe(d), ...(d.ids?.[0] && { id: d.ids[0] }) });
export const ordenar = (l) => [...l].sort((a, b) => a.t - b.t);
const mismo = (a, b) => (a.id && b.id ? a.id === b.id : a.seccion === b.seccion && a.slide === b.slide && a.texto === b.texto);

// A las marcas de antes, sin identidad, se les pone la de su slide, solo si el texto calza.
export function conIdentidad(ds, marcas) {
  const plano = (x) => String(x ?? '').trim().toLowerCase();
  return marcas.map((m) => {
    if (m.id) return m;
    const d = ds[hallarMarca(ds, m)], lineas = (d?.lineas || []).map(plano).filter(Boolean);
    const id = d && d.ids?.[plano(m.texto) ? lineas.indexOf(plano(m.texto)) : lineas.length ? -1 : 0];
    return id ? { ...m, id } : m;
  });
}

// Pone una marca. Si ese mismo slide ya estaba marcado justo al lado (sin otro entre medio), se corrige; si está en otra pasada, se agrega.
export function poner(lista, nueva) {
  const l = ordenar(lista), i = l.findIndex((m) => m.t > nueva.t), corte = i < 0 ? l.length : i;
  const fuera = new Set();
  for (let k = corte - 1; k >= 0 && mismo(l[k], nueva); k--) fuera.add(k);
  for (let k = corte; k < l.length && mismo(l[k], nueva); k++) fuera.add(k);
  return ordenar([...l.filter((m, k) => !fuera.has(k) && Math.abs(m.t - nueva.t) > 0.02), nueva]);
}
export const vigente = (lista, t) => { let r = -1; lista.forEach((m, i) => { if (m.t <= t + 1e-6 && (r < 0 || m.t >= lista[r].t)) r = i; }); return r; };

// El momento que se muestra: dos tiempos más adelante de lo que suena, siguiendo los saltos que ya están decididos.
// En canciones lentas no pasa de TOPE segundos, para no quitar la línea que todavía se canta.
const TIEMPOS = 2, TOPE = 1.2;
export function adelante(c, t, salto = null) {
  const r = rejilla(c), p = Math.min(r.tiempoDe(r.pulsoDe(t) + TIEMPOS), t + TOPE);
  if (!salto || p < salto.en) return p;
  return salto.a == null ? Math.max(t, salto.en - 0.001) : salto.a + (p - salto.en);
}

// ¿La sección que está en ese instante tiene slides marcados? Si no los tiene, manda su propio aviso (la nota de la sección).
export function seccionMarcada(c, t) {
  const l = [...(c?.sections || [])].sort((a, b) => a.t - b.t), i = l.findLastIndex((s) => s.t <= t + 0.05);
  return i >= 0 && !!c.slides?.some((m) => m.t >= l[i].t - 0.05 && m.t < (l[i + 1]?.t ?? Infinity) - 0.05);
}

// Al repetir o cortar una parte de la canción, las marcas se mueven con el audio.
export function alRepetir(c, ini, fin, en) {
  if (!c.slides?.length) return;
  const L = fin - ini, copias = c.slides.filter((m) => m.t >= ini - 1e-6 && m.t < fin - 1e-6).map((m) => ({ ...m, t: m.t - ini + en }));
  c.slides = ordenar([...c.slides.map((m) => (m.t >= en - 1e-6 ? { ...m, t: m.t + L } : m)), ...copias]);
}
export function alCortar(c, ini, fin) {
  if (!c.slides) return;
  c.slides = c.slides.filter((m) => m.t < ini - 1e-6 || m.t >= fin - 1e-6).map((m) => (m.t >= fin - 1e-6 ? { ...m, t: m.t - (fin - ini) } : m));
  if (!c.slides.length) delete c.slides;
}

// La letra se pide siempre a la base real: la canción de la iglesia, lo cambiado en ese repertorio y lo editado en el proyectero.
export async function traer({ api, completa }, { org, rep, copia, cancionId }) {
  if (!org) return { secciones: (await completa(cancionId)).datos?.secciones || [] };
  let mia = null, propias = null;
  if (rep) {
    const filas = await api(`repertorio_canciones?select=cancion_id,datos_override,mis_canciones(id,origen_cancion_id,datos)&repertorio_id=eq.${rep}&order=orden`);
    const fila = filas.find((f) => copia && f.cancion_id === copia) || filas.find((f) => cancionId && f.mis_canciones?.origen_cancion_id === cancionId);
    mia = fila?.mis_canciones || null;
    propias = fila?.datos_override?.secciones ?? null;
  }
  if (!mia && cancionId) mia = (await api(`mis_canciones?select=id,origen_cancion_id,datos&organizacion_id=eq.${org}&origen_cancion_id=eq.${cancionId}&limit=1`))[0] || null;
  if (!mia && !cancionId) return null;
  const secciones = mia ? mia.datos?.secciones || [] : (await completa(cancionId)).datos?.secciones || [];
  const clave = mia ? mia.origen_cancion_id ?? mia.id : cancionId;
  return { clave, secciones, propias, ...await ediciones({ api }, { org, rep, clave }) };
}
// Solo lo editado en el proyectero: es liviano, así que se puede volver a leer seguido.
export async function ediciones({ api }, { org, rep, clave }) {
  const ed = await api(`proyectero_ediciones?select=repertorio_id,datos&organizacion_id=eq.${org}&cancion_id=eq.${clave}`);
  const de = (r) => ed.find((x) => (x.repertorio_id ?? null) === r)?.datos ?? null;
  return { siempre: de(null), repertorio: rep ? de(rep) : null };
}
