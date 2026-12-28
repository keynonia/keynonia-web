// Cuán fuerte se SIENTE una canción, no cuánto marca su volumen (la medida que usan la radio y Spotify, ITU BS.1770):
// el oído nota más los medios y agudos que los graves, y las partes suaves o en silencio no cuentan.
import { TROZO, ENV, leerTrozo } from './listo.js';

// Filtro del oído: realza los agudos y quita los graves profundos.
export function filtroOido(sr) {
  const biquad = (b0, b1, b2, a0, a1, a2) => [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  let k = Math.tan((Math.PI * 1681.974450955533) / sr);
  const q1 = 0.7071752369554196, vh = 10 ** (3.999843853973347 / 20), vb = vh ** 0.4996667741545416;
  const alto = biquad(vh + (vb * k) / q1 + k * k, 2 * (k * k - vh), vh - (vb * k) / q1 + k * k, 1 + k / q1 + k * k, 2 * (k * k - 1), 1 - k / q1 + k * k);
  k = Math.tan((Math.PI * 38.13547087602444) / sr);
  const q2 = 0.5003270373238773, n = 1 + k / q2 + k * k;
  return [alto, [1, -2, 1, (2 * (k * k - 1)) / n, (1 - k / q2 + k * k) / n]];
}
// Energía de un audio tal como la siente el oído.
export function energiaOida(datos, etapas) {
  const [[a0, a1, a2, a3, a4], [b0, b1, b2, b3, b4]] = etapas;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, suma = 0;
  for (let i = 0; i < datos.length; i++) {
    const x = datos[i];
    const y = a0 * x + a1 * x1 + a2 * x2 - a3 * y1 - a4 * y2;
    const z = b0 * y + b1 * y1 + b2 * y2 - b3 * z1 - b4 * z2;
    x2 = x1; x1 = x; y2 = y1; y1 = y; z2 = z1; z1 = z;
    suma += z * z;
  }
  return suma;
}

// Cuánto más (o menos) se siente una pista que lo que dice su nivel. Sale de sus tres trozos más fuertes y se recuerda.
const GUARDADO = 'km-oido';
let sabidos = null;
const llave = (t) => { let h = 5381, g = 52711; for (let i = 0; i < t.length; i++) { h = Math.imul(h, 33) ^ t.charCodeAt(i); g = Math.imul(g, 31) ^ t.charCodeAt(i); } return (h >>> 0).toString(36) + (g >>> 0).toString(36); };
export async function pesoOido(pista) {
  try { sabidos ||= new Map(JSON.parse(localStorage.getItem(GUARDADO) || '[]')); } catch { sabidos ||= new Map(); }
  const k = llave(pista.clave);
  if (sabidos.has(k)) return sabidos.get(k);
  const porTrozo = TROZO * ENV, fuerza = pista.trozos.map((_, n) => {
    let s = 0;
    for (let i = n * porTrozo; i < Math.min(pista.rms.length, (n + 1) * porTrozo); i++) s += pista.rms[i] ** 2;
    return s;
  });
  const elegidos = fuerza.map((s, n) => [s, n]).filter(([s, n]) => s > 0 && pista.trozos[n]).sort((a, b) => b[0] - a[0]).slice(0, 3);
  let oida = 0, medida = 0;
  const filtro = filtroOido(pista.sr);
  for (const [, n] of elegidos) {
    const canales = await leerTrozo(pista, n);
    if (!canales) continue;
    for (const d of canales) oida += energiaOida(d, filtro) / canales.length;
    for (const v of canales[0]) medida += v * v;        // el dibujo guardado sale del lado izquierdo
  }
  const peso = medida > 0 && oida > 0 ? Math.round(Math.max(0.05, Math.min(6, Math.sqrt(oida / medida))) * 1000) / 1000 : 1;
  sabidos.set(k, peso);
  while (sabidos.size > 3000) sabidos.delete(sabidos.keys().next().value);
  try { localStorage.setItem(GUARDADO, JSON.stringify([...sabidos])); } catch { /* sin almacenamiento */ }
  return peso;
}

// lista: [{ rms, pico, peso, vol }]. Devuelve { db, cima } o null si no suena nada.
// Se mira en ventanas de 0,4 s; las que quedan 10 dB por debajo del promedio no cuentan.
export function intensidad(lista) {
  const largo = Math.max(0, ...lista.map((p) => p.rms.length)), salto = ENV / 10, ventana = 4;
  const partes = new Float64Array(Math.ceil(largo / salto));
  let cima = 0;
  for (let i = 0; i < largo; i++) {
    let fuerza = 0, alto = 0;
    for (const p of lista) { const v = p.vol ?? 1; fuerza += ((p.rms[i] || 0) * v * p.peso) ** 2; alto += ((p.pico[i] || 0) * v) ** 2; }
    partes[Math.floor(i / salto)] += fuerza / salto;
    if (alto > cima) cima = alto;
  }
  const bloques = [];
  for (let i = 0; i + ventana <= partes.length; i++) bloques.push((partes[i] + partes[i + 1] + partes[i + 2] + partes[i + 3]) / ventana);
  const suenan = bloques.filter((x) => x > 1e-7);
  if (!suenan.length) return null;
  const media = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  const corte = media(suenan) / 10;
  return { db: 10 * Math.log10(media(suenan.filter((x) => x >= corte))), cima: 10 * Math.log10(cima) };
}

// Cuán fuerte se siente lo que suena justo antes del segundo t: los últimos 12 s en que de verdad toca.
// Si ahí casi no toca, se busca más atrás. Nunca se aleja demasiado de cómo suena en toda la canción.
export function intensidadCerca(lista, t) {
  const toda = intensidad(lista);
  if (!toda) return null;
  const VENTANA = 12, PASO = 6;
  for (let fin = t; fin > 0.4; fin -= PASO) {
    const a = Math.round(Math.max(0, fin - VENTANA) * ENV), b = Math.round(fin * ENV);
    const m = intensidad(lista.map((p) => ({ ...p, rms: p.rms.subarray(a, b), pico: p.pico.subarray(a, b) })));
    if (m && m.db > toda.db - 15) return Math.max(toda.db - 9, Math.min(toda.db + 6, m.db));
  }
  return toda.db;
}

// El momento más fuerte de un audio corto (ventanas de 0,4 s), como lo siente el oído, en dB.
export function cimaOida(canales, sr) {
  const filtro = filtroOido(sr), paso = Math.max(1, Math.round(sr * 0.2)), partes = new Float64Array(Math.ceil(canales[0].length / paso));
  for (const d of canales) {
    const [[a0, a1, a2, a3, a4], [b0, b1, b2, b3, b4]] = filtro;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
    for (let i = 0; i < d.length; i++) {
      const x = d[i], y = a0 * x + a1 * x1 + a2 * x2 - a3 * y1 - a4 * y2, z = b0 * y + b1 * y1 + b2 * y2 - b3 * z1 - b4 * z2;
      x2 = x1; x1 = x; y2 = y1; y1 = y; z2 = z1; z1 = z;
      partes[Math.floor(i / paso)] += (z * z) / (2 * paso * canales.length);
    }
  }
  let mayor = 0;
  for (let n = 0; n < partes.length; n++) mayor = Math.max(mayor, partes[n] + (partes[n + 1] || 0));
  return 10 * Math.log10(mayor || 1e-12);
}
