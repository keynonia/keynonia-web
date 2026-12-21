// Las canciones «listas en el disco»: cada pista queda en este equipo en trozos de 4 segundos, ya en su tono.
// Así todas las canciones están disponibles al instante sin tenerlas enteras en la memoria (no cabrían):
// solo se lee lo que va a sonar. Los audios que vienen cifrados de la nube se guardan cifrados.
import { cerrar, leer, CERRADO } from './caja.js';

export const TROZO = 4;        // segundos
export const ENV = 500;        // puntos por segundo del dibujo de la onda

let abierta = null;
function db() {
  abierta ||= new Promise((ok, no) => {
    const r = indexedDB.open('keynonia-multitracks-listo', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pistas', { keyPath: 'clave' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  return abierta;
}
async function pedir(modo, accion) {
  const base = await db();
  return new Promise((ok, no) => {
    const tx = base.transaction('pistas', modo);
    const r = accion(tx.objectStore('pistas'));
    tx.oncomplete = () => ok(r?.result);
    tx.onabort = tx.onerror = () => no(tx.error);
  });
}

export const leerPista = (clave) => pedir('readonly', (s) => s.get(clave));

const deLaCancion = (id) => IDBKeyRange.bound(`${id}|`, `${id}|￿`);
// Borra lo guardado de una canción, menos las claves que se quieran conservar.
export async function borrarPistas(id, conservar = new Set()) {
  const claves = await pedir('readonly', (s) => s.getAllKeys(deLaCancion(id)));
  const sobran = claves.filter((k) => !conservar.has(k));
  if (sobran.length) await pedir('readwrite', (s) => { for (const k of sobran) s.delete(k); });
}

// Convierte un audio ya decodificado en una pista lista y la guarda.
export async function guardarPista(clave, audio, cifrar) {
  const sr = audio.sampleRate, cuadros = audio.length, canales = Math.min(2, audio.numberOfChannels);
  const datos = Array.from({ length: canales }, (_, c) => audio.getChannelData(c));
  let ganancia = 1;       // si el cambio de tono pasó de 0 dB, se guarda más bajo y al leer se recupera
  for (const d of datos) for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > ganancia) ganancia = a; }

  const puntos = Math.ceil((cuadros * ENV) / sr);
  const pico = new Float32Array(puntos), rms = new Float32Array(puntos);
  for (let p = 0; p < puntos; p++) {
    const a = Math.floor((p * sr) / ENV), b = Math.min(cuadros, Math.floor(((p + 1) * sr) / ENV));
    let max = 0, suma = 0;
    for (let i = a; i < b; i++) { const v = datos[0][i]; const m = Math.abs(v); if (m > max) max = m; suma += v * v; }
    pico[p] = max;
    rms[p] = Math.sqrt(suma / (b - a || 1));
  }

  const largo = TROZO * sr, partes = [], trozos = [];
  let desde = 0;
  for (let a = 0; a < cuadros; a += largo) {
    const n = Math.min(largo, cuadros - a);
    const enteros = new Int16Array(n * canales);
    let suena = false;
    for (let c = 0; c < canales; c++) {
      const d = datos[c];
      for (let i = 0; i < n; i++) {
        const v = Math.round((d[a + i] / ganancia) * 32767);
        if (v) suena = true;
        enteros[i * canales + c] = v;
      }
    }
    if (!suena) { trozos.push(null); continue; }      // el silencio no ocupa lugar
    let parte = new Blob([enteros]);
    if (cifrar) parte = await cerrar(parte);
    partes.push(parte);
    trozos.push([desde, parte.size]);
    desde += parte.size;
    if (partes.length % 8 === 0) await new Promise((r) => setTimeout(r));   // sin trabar lo que está sonando
  }
  const pista = { clave, sr, cuadros, canales, ganancia, cifrada: !!cifrar, trozos, pico, rms, datos: new Blob(partes) };
  await pedir('readwrite', (s) => s.put(pista));
  return pista;
}

// Un trozo, listo para copiar a un AudioBuffer: un Float32Array por canal, o null si es silencio.
export async function leerTrozo(pista, k) {
  const sitio = pista.trozos[k];
  if (!sitio) return null;
  const [desde, largo] = sitio;
  const parte = pista.datos.slice(desde, desde + largo, pista.cifrada ? CERRADO : '');
  const enteros = new Int16Array(await leer(parte));
  const n = enteros.length / pista.canales, escala = pista.ganancia / 32767;
  return Array.from({ length: pista.canales }, (_, c) => {
    const salida = new Float32Array(n);
    for (let i = 0; i < n; i++) salida[i] = enteros[i * pista.canales + c] * escala;
    return salida;
  });
}
