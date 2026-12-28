// Revisa y ordena lo que llega en el .zip de una canción enviada a la nube de Keynonia (hecho por copia.js).
// Lo que viene de otra persona NO se toma por bueno: de la ficha solo se usan campos conocidos y los nombres
// de los archivos del catálogo se arman aquí, nunca se copian del zip.
import { limpiarBases } from '../base.js';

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
  const titulo = texto(f.titulo, 150) || 'Sin título', artista = texto(f.artista, 150) || 'Sin artista';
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
    datos: limpiarBases({ ...otros, tracks, revisada: false, enviadoPor: texto(enviadoPor, 120) }),
    bytes: archivos.reduce((s, a) => s + a.blob.size, 0),
  };
  if (JSON.stringify(fila.datos).length > MAX_FICHA) throw new Error('La ficha del zip es demasiado grande');
  return { fila, archivos };
}

// ---------- Respaldos automáticos ----------
// El respaldo que se envía al cargar audios (copia.js · respaldarEnKeynonia) trae los audios ya comprimidos, el proyecto completo
// (secciones, mezcla, tempo, letras…) y la declaración de derechos. Aquí se arma con eso la misma fila «por revisar» del catálogo.
const MAX_PROYECTO = 1000000;
// Lo que solo vale en el equipo de quien lo hizo no viaja al catálogo.
const SOLO_DEL_EQUIPO = ['tracks', 'portada', 'orden', 'revisada', 'enviadoPor', 'derechos', 'nube', 'porEnviar', 'aMano', 'fueraSetList', 'guardarEn',
  'respaldoSeguro', 'sinAudios', 'firmaKeynonia', 'firmaSubida', 'fichaLista', 'porSincronizar', 'kids', 'duracion',
  'seguir', 'cruce', 'cruceTiempos', 'platillosFinales', 'padAlFinal', 'padModo'];   // las transiciones son de cada repertorio
const COLUMNAS_FICHA = ['id', 'titulo', 'artista', 'artista_id', 'cancion_id', 'version', 'etiquetas', 'tonalidad', 'bpm', 'compas'];

// Cuánto dura un audio (todas las pistas de una canción duran lo mismo).
export async function duracionDeAudio(blob) {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  const ctx = new Ctx();
  try { return (await ctx.decodeAudioData(await blob.arrayBuffer())).duration; } finally { ctx.close?.(); }
}

// Carátula provisoria para un respaldo que no trae imagen: título y artista sobre fondo oscuro.
export async function portadaPorDefecto(titulo, artista) {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 600;
  const g = lienzo.getContext('2d');
  g.fillStyle = '#1b1b1f'; g.fillRect(0, 0, 600, 600);
  g.fillStyle = '#f2b84b'; g.fillRect(0, 0, 600, 14);
  g.textAlign = 'center'; g.fillStyle = '#ffffff';
  const poner = (t, y, px, color) => {
    g.font = `bold ${px}px system-ui, sans-serif`; g.fillStyle = color;
    const palabras = String(t).split(' '); const lineas = []; let linea = '';
    for (const p of palabras) { const prueba = linea ? `${linea} ${p}` : p; if (g.measureText(prueba).width > 520 && linea) { lineas.push(linea); linea = p; } else linea = prueba; }
    lineas.push(linea);
    lineas.slice(0, 4).forEach((l, i) => g.fillText(l, 300, y + i * (px + 8)));
    return y + Math.min(lineas.length, 4) * (px + 8);
  };
  const fin = poner(titulo, 230, 54, '#ffffff');
  poner(artista, fin + 30, 30, '#f2b84b');
  return new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.85));
}

// entradas: [{ nombre, blob }] del zip del respaldo. Devuelve { fila, archivos } igual que armarDesdeZip.
export async function armarDesdeRespaldo(entradas, enviadoPor, { buscarIds = {}, duracionDe = duracionDeAudio, portadaDe = portadaPorDefecto } = {}) {
  const porNombre = new Map(entradas.map((e) => [e.nombre, e.blob]));
  const proyectoBlob = porNombre.get('proyecto.json');
  if (!proyectoBlob) throw new Error('Al respaldo le falta el proyecto');
  if (proyectoBlob.size > MAX_PROYECTO) throw new Error('El proyecto del respaldo es demasiado grande');
  let p;
  try { p = JSON.parse(await proyectoBlob.text()); } catch { throw new Error('El proyecto del respaldo está dañado'); }
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('El proyecto del respaldo está dañado');

  const id = String(p.id || '');
  if (!UUID.test(id)) throw new Error('El proyecto no tiene un identificador válido');
  const titulo = texto(p.titulo, 150) || 'Sin título', artista = texto(p.artista, 150) || 'Sin artista';
  const tonalidad = String(p.tonalidad || '');
  const bpm = Number(p.bpm), compas = Number(p.compas);
  if (!/^[A-G][b#]?m?$/.test(tonalidad)) throw new Error('La canción no tiene tonalidad válida');
  if (!(bpm >= 20 && bpm <= 400)) throw new Error('El tempo no es válido');
  if (!(Number.isInteger(compas) && compas >= 2 && compas <= 12)) throw new Error('El compás no es válido');
  const pistas = Array.isArray(p.tracks) ? p.tracks : [];
  if (!pistas.length || pistas.length > 64) throw new Error('La canción no trae pistas');

  const audios = entradas.filter((e) => /^\d{2,3} - .*\.ogg$/.test(e.nombre)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  if (audios.length !== pistas.length) {
    const crudos = entradas.some((e) => /^\d{2,3} - /.test(e.nombre) && !/\.ogg$/.test(e.nombre));
    throw new Error(crudos ? 'El respaldo trae audios sin comprimir' : `El proyecto tiene ${pistas.length} pistas y el zip ${audios.length} audios`);
  }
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

  let duracion = Number(p.duracion);
  if (!(duracion > 0)) duracion = await duracionDe(audios[0].blob);
  if (!(duracion > 0 && duracion < 3600 * 3)) throw new Error('La duración no es válida');

  const caratula = entradas.find((e) => /^Carátula\.(jpg|png|webp)$/.test(e.nombre));
  let portadaBlob, ext;
  if (caratula) {
    ext = caratula.nombre.split('.').pop();
    if (caratula.blob.size === 0 || caratula.blob.size > MAX_ARCHIVO) throw new Error('La carátula tiene un tamaño no válido');
    portadaBlob = new Blob([caratula.blob], { type: TIPO[ext] });
  } else {
    portadaBlob = await portadaDe(titulo, artista);
    ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[portadaBlob?.type];
    if (!ext) throw new Error('No se pudo preparar la carátula');
  }
  const portadaClave = `canciones/${id}/portada.${ext}`;
  archivos.push({ clave: portadaClave, blob: portadaBlob });

  const otros = {};
  for (const [k, v] of Object.entries(p)) if (!SOLO_DEL_EQUIPO.includes(k) && !COLUMNAS_FICHA.includes(k)) otros[k] = v;
  const derechos = p.derechos && typeof p.derechos === 'object' ? { en: texto(p.derechos.en, 40), texto: texto(p.derechos.texto, 300) } : null;
  const fila = {
    id, titulo, artista,
    artista_id: buscarIds.artista_id || null, cancion_id: buscarIds.cancion_id || null,
    version: texto(p.version, 80), etiquetas: Array.isArray(p.etiquetas) ? p.etiquetas.map((x) => texto(x, 40)).filter(Boolean).slice(0, 12) : [],
    tonalidad, bpm, compas, duracion: Math.round(duracion * 100) / 100,
    portada_key: portadaClave,
    datos: limpiarBases({ ...otros, tracks, revisada: false, enviadoPor: texto(enviadoPor, 120), desdeRespaldo: true, ...(derechos ? { derechos } : {}) }),
    bytes: archivos.reduce((s, a) => s + a.blob.size, 0),
  };
  if (JSON.stringify(fila.datos).length > MAX_FICHA) throw new Error('El proyecto del respaldo es demasiado grande');
  return { fila, archivos };
}
