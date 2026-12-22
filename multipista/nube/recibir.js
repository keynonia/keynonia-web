// Revisa y ordena lo que llega en el .zip de una canción enviada a la nube de Keynonia (hecho por copia.js).
// Lo que viene de otra persona NO se toma por bueno: de la ficha solo se usan campos conocidos y los nombres
// de los archivos del catálogo se arman aquí, nunca se copian del zip.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PISTA = /^[a-z0-9_-]{1,60}$/;
const TIPO = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const MAX_ARCHIVO = 80 * 1024 * 1024;   // el mismo tope del portero de archivos
const MAX_FICHA = 400000;

const texto = (v, largo) => (typeof v === 'string' ? v.trim().slice(0, largo) : '');

// entradas: [{ nombre, blob }] del zip. Devuelve { fila, archivos:[{clave, blob}] } listo para subir.
export async function armarDesdeZip(entradas, enviadoPor, buscarIds = {}) {
  const porNombre = new Map(entradas.map((e) => [e.nombre, e.blob]));
  const fichaBlob = porNombre.get('ficha.json');
  if (!fichaBlob) throw new Error('Al zip le falta la ficha');
  if (fichaBlob.size > MAX_FICHA) throw new Error('La ficha del zip es demasiado grande');
  let f;
  try { f = JSON.parse(await fichaBlob.text()); } catch { throw new Error('La ficha del zip está dañada'); }
  if (!f || typeof f !== 'object' || Array.isArray(f)) throw new Error('La ficha del zip está dañada');

  const id = String(f.id || '');
  if (!UUID.test(id)) throw new Error('La ficha no tiene un identificador válido');
  const titulo = texto(f.titulo, 150), artista = texto(f.artista, 150);
  if (!titulo || !artista) throw new Error('Falta el título o el artista');
  const tonalidad = String(f.tonalidad || '');
  const bpm = Number(f.bpm), compas = Number(f.compas), duracion = Number(f.duracion);
  if (!/^[A-G][b#]?m?$/.test(tonalidad)) throw new Error('La tonalidad no es válida');
  if (!(bpm >= 20 && bpm <= 400)) throw new Error('El tempo no es válido');
  if (!(Number.isInteger(compas) && compas >= 2 && compas <= 12)) throw new Error('El compás no es válido');
  if (!(duracion > 0 && duracion < 3600 * 3)) throw new Error('La duración no es válida');

  const datos = f.datos && typeof f.datos === 'object' && !Array.isArray(f.datos) ? f.datos : {};
  const pistas = Array.isArray(datos.tracks) ? datos.tracks : [];
  if (!pistas.length || pistas.length > 64) throw new Error('La canción no trae pistas');

  // Los audios van numerados «01 - nombre.ogg», en el mismo orden de la ficha.
  const audios = entradas.filter((e) => /^\d{2,3} - .*\.ogg$/.test(e.nombre)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  if (audios.length !== pistas.length) throw new Error(`La ficha tiene ${pistas.length} pistas y el zip ${audios.length} audios`);
  const vistas = new Set();
  const archivos = [];
  const tracks = pistas.map((t, i) => {
    const tid = String(t?.id || '');
    if (!PISTA.test(tid) || vistas.has(tid)) throw new Error('Una pista tiene un identificador no válido');
    vistas.add(tid);
    if (audios[i].blob.size === 0 || audios[i].blob.size > MAX_ARCHIVO) throw new Error(`El audio ${i + 1} tiene un tamaño no válido`);
    const clave = `canciones/${id}/${tid}.ogg`;
    archivos.push({ clave, blob: audios[i].blob });
    const { clave: _c, bytes: _b, blob: _bl, ...resto } = t;
    return { ...resto, id: tid, clave, bytes: audios[i].blob.size };
  });

  const portada = entradas.find((e) => /^Carátula\.(jpg|png|webp)$/.test(e.nombre));
  if (!portada) throw new Error('Al zip le falta la carátula');
  const ext = portada.nombre.split('.').pop();
  if (portada.blob.size === 0 || portada.blob.size > MAX_ARCHIVO) throw new Error('La carátula tiene un tamaño no válido');
  const portadaClave = `canciones/${id}/portada.${ext}`;
  archivos.push({ clave: portadaClave, blob: new Blob([portada.blob], { type: TIPO[ext] }) });

  const { tracks: _t, revisada: _r, enviadoPor: _e, ...otros } = datos;
  const fila = {
    id, titulo, artista,
    artista_id: buscarIds.artista_id || null, cancion_id: buscarIds.cancion_id || null,   // se enlazan por nombre, no por lo que diga el zip
    version: texto(f.version, 80), etiquetas: Array.isArray(f.etiquetas) ? f.etiquetas.map((x) => texto(x, 40)).filter(Boolean).slice(0, 12) : [],
    tonalidad, bpm, compas, duracion: Math.round(duracion * 100) / 100,
    portada_key: portadaClave,
    datos: { ...otros, tracks, revisada: false, enviadoPor: texto(enviadoPor, 120) },
    bytes: archivos.reduce((s, a) => s + a.blob.size, 0),
  };
  if (JSON.stringify(fila.datos).length > MAX_FICHA) throw new Error('La ficha del zip es demasiado grande');
  return { fila, archivos };
}
