// Canciones guardadas en este equipo (IndexedDB) y archivo .kmt para llevarlas a otro.
import { mezclaInicial } from './engine.js';
import { CONTROL } from './modo.js';
import { sinOpciones } from './opciones-rep.js';
import { limpiarBases } from './base.js';

// Manejando otro equipo no se lee ni se escribe nada de este: guardar una canción solo avisa qué cambió.
export const enControl = { alGuardar: null };

// Sin número de versión: así una pestaña vieja abierta nunca deja esperando a una nueva.
const abrirBase = (nombre, almacen, opciones) => new Promise((ok, no) => {
  const r = indexedDB.open(nombre);
  r.onupgradeneeded = () => r.result.createObjectStore(almacen, opciones);
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
  r.onerror = () => no(r.error);
});
const bases = {
  canciones: abrirBase('keynonia-multitracks', 'canciones', { keyPath: 'id' }),
  ajustes: abrirBase('keynonia-multitracks-ajustes', 'ajustes'),   // p. ej. la carpeta de Ableton
};

async function operar(modo, accion, almacen = 'canciones') {
  if (CONTROL) return undefined;
  const db = await bases[almacen];
  return new Promise((ok, no) => {
    const tx = db.transaction(almacen, modo);
    const r = accion(tx.objectStore(almacen));
    tx.oncomplete = () => ok(r.result);
    tx.onerror = () => no(tx.error);
  });
}

export const todas = async () => (await operar('readonly', (s) => s.getAll()) || []).sort((a, b) => a.orden - b.orden);
const oyentes = [];
export const alGuardarCancion = (f) => { oyentes.push(f); };
export const guardar = (c) => {
  if (CONTROL) { enControl.alGuardar?.(c); return Promise.resolve(); }
  for (const f of oyentes) try { f(c); } catch { /* ni el historial ni el respaldo deben impedir guardar */ }
  return operar('readwrite', (s) => s.put(c));
};
export const borrar = (id) => operar('readwrite', (s) => s.delete(id));
export const leerAjuste = (clave) => operar('readonly', (s) => s.get(clave), 'ajustes');
export const guardarAjuste = (clave, valor) => operar('readwrite', (s) => s.put(valor, clave), 'ajustes');

export const nuevoId = () => crypto.randomUUID();

export const cancionNueva = (titulo, orden) => ({
  id: nuevoId(), orden, titulo, artista: '', tonalidad: '', grupos: 2, portada: null, midi: [], bpm: 120, compas: 4, tono: 0, clickGen: false,
  tracks: [], mix: mezclaInicial(), sections: [], remix: [], lyrics: [],
});

// La carátula va al final, después de los audios.
export function exportar(cancion) {
  const { portada, ...resto } = cancion;
  const meta = { ...resto, tracks: cancion.tracks.map(({ blob, ...t }) => ({ ...t, size: blob.size, type: blob.type })) };
  if (portada) meta.portada = { size: portada.size, type: portada.type };
  const json = new TextEncoder().encode(JSON.stringify(meta));
  const largo = new Uint8Array(4);
  new DataView(largo.buffer).setUint32(0, json.length);
  return new Blob(['KMT1', largo, json, ...cancion.tracks.map((t) => t.blob), ...(portada ? [portada] : [])]);
}

export async function importar(archivo, orden) {
  if ((await archivo.slice(0, 4).text()) !== 'KMT1') throw new Error('No es un archivo .kmt');
  const n = new DataView(await archivo.slice(4, 8).arrayBuffer()).getUint32(0);
  const { salidasBase, salidasEn, ...meta } = limpiarBases(sinOpciones(JSON.parse(await archivo.slice(8, 8 + n).text())));
  let desde = 8 + n;
  const tracks = meta.tracks.map(({ size, type, ...t }) => {
    const blob = archivo.slice(desde, desde + size, type);
    desde += size;
    return { ...t, blob };
  });
  if (meta.portada) {
    meta.portada = archivo.slice(desde, desde + meta.portada.size, meta.portada.type);
    desde += meta.portada.size;
  }
  if (desde !== archivo.size) throw new Error('El archivo está incompleto');
  return { ...cancionNueva(meta.titulo, orden), ...meta, id: nuevoId(), orden, tracks };
}
