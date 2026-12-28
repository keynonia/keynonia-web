// Convierte una canción del equipo en su ficha para la nube, y de vuelta.
// Los datos para buscar van en columnas; todo lo demás va completo en "datos",
// así lo que se agregue después a una canción también queda guardado.
import { sinOpciones } from '../opciones-rep.js';

const EXTENSION = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const COLUMNAS = ['id', 'titulo', 'artista', 'artista_id', 'cancion_id', 'version', 'etiquetas', 'tonalidad', 'bpm', 'compas', 'duracion'];

export function faltan(c) {
  const lista = [];
  if (!c.titulo?.trim()) lista.push('título');
  if (!c.artista?.trim()) lista.push('artista');
  if (!/^[A-G][b#]?m?$/.test(c.tonalidad || '')) lista.push('tonalidad');
  if (!(c.bpm >= 20 && c.bpm <= 400)) lista.push('tempo');
  if (!(c.compas >= 2 && c.compas <= 12)) lista.push('compás');
  if (!EXTENSION[c.portada?.type]) lista.push('carátula');
  if (!c.tracks?.length) lista.push('audios');
  return lista;
}

// audios: los blobs ya comprimidos, en el mismo orden que c.tracks.
export function ficha(c, audios, duracion) {
  const sin = faltan(c);
  if (sin.length) throw new Error(`Falta: ${sin.join(', ')}`);
  const archivos = [];
  const subir = (clave, blob) => { archivos.push({ clave, blob }); return { clave, bytes: blob.size }; };
  const pistas = c.tracks.map(({ blob, salida, ...t }, i) => ({ ...t, ...subir(`canciones/${c.id}/${t.id}.ogg`, audios[i]) }));
  const portada = subir(`canciones/${c.id}/portada.${EXTENSION[c.portada.type]}`, c.portada);
  const { tracks, portada: _, orden, salidasBase, salidasEn, salidaClick, salidaGuia, ...resto } = c;   // las salidas son de cada interfaz
  for (const campo of COLUMNAS) delete resto[campo];
  const fila = {
    id: c.id, titulo: c.titulo.trim(), artista: c.artista.trim(),
    artista_id: c.artista_id || null, cancion_id: c.cancion_id || null,
    version: c.version?.trim() || '', etiquetas: c.etiquetas || [],
    tonalidad: c.tonalidad, bpm: c.bpm, compas: c.compas, duracion: Math.round(duracion * 100) / 100,
    portada_key: portada.clave, datos: { ...resto, tracks: pistas },
    bytes: archivos.reduce((s, a) => s + a.blob.size, 0),
  };
  return { fila, archivos };
}

// bajar(clave) entrega el blob de ese archivo.
export async function cancionDe(fila, bajar, orden) {
  const { tracks, salidasBase, salidasEn, ...resto } = sinOpciones(fila.datos);   // las antiguas las traían pegadas
  const columnas = Object.fromEntries(COLUMNAS.map((k) => [k, fila[k]]));
  columnas.bpm = Number(columnas.bpm);          // numeric llega como texto en algunos clientes
  columnas.duracion = Number(columnas.duracion);
  return {
    ...resto, ...columnas, orden,
    portada: await bajar(fila.portada_key),
    tracks: await Promise.all(tracks.map(async ({ clave, bytes, ...t }) => ({ ...t, blob: await bajar(clave) }))),
  };
}
