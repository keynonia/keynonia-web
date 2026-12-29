// Proyecto de cada canción: solo la configuración (secciones, mezcla, tono, MIDI, cortes…), nunca el audio.
//  · Cuenta maestra: mientras la canción está «por revisar», lo que cambia sube solo al catálogo. Ya autorizada, queda en este
//    equipo y al salir de la canción se le pregunta si actualiza el catálogo global.
//  · Cualquier otra cuenta: queda en el proyecto de su organización (tabla mt_proyectos), para todo su equipo.
// Los cambios se guardan solos, poco después de hacerlos. Sin internet quedan en espera y suben al volver.

// Lo que solo vale en este equipo o en esta sesión no viaja.
const LOCALES = new Set(['id', 'orden', 'portada', 'tracks', 'aMano', 'sinAudios', 'temporal', 'nube', 'porEnviar', 'fichaLista',
  'porSincronizar', 'firmaKeynonia', 'firmaSubida', 'kids', 'plan', 'arreglo', 'keynonia', 'marcasDe',
  'tono', 'tonoPedido', 'seguir', 'cruce', 'revisada', 'salidasBase', 'salidasEn', 'salidaClick', 'salidaGuia',
  'cruceTiempos', 'platillosFinales', 'padAlFinal', 'padModo']);   // las transiciones son del repertorio (opciones-rep.js)
// Por dónde sale cada cosa depende de la interfaz conectada, no de la canción (interfaces.js).
const SALIDAS = new Set(['salidaClick', 'salidaGuia']);
const PISTA_LOCAL = new Set(['blob', 'clave', 'bytes', 'id', 'salida']);
const MAX_BYTES = 300000;

import { traducir, emparejar } from './pistas.js';
import { escalaNueva } from './escala.js';
import { normalizar, fundirBase, limpiarBases } from './base.js';
import { huella, heredarSlides, anotarHeredadas, conMarcas } from './herencia-slides.js';


// JSON sin blobs ni buffers, por si algo pesado se coló.
const sinPesados = (k, v) => (v instanceof Blob || v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? undefined : v);
const limpio = (x) => JSON.parse(JSON.stringify(x, sinPesados));

// Antes de la 270 estas viajaban con la canción (solo sirve para reconocer lo que ya estaba igual en la nube).
const ERAN_DE_LA_CANCION = new Set(['cruceTiempos', 'platillosFinales', 'padAlFinal', 'padModo']);
export function configDe(c, conSalidas = false, conTransiciones = false) {
  const r = {};
  for (const [k, v] of Object.entries(c)) if (!LOCALES.has(k) || (conSalidas && SALIDAS.has(k)) || (conTransiciones && ERAN_DE_LA_CANCION.has(k))) r[k] = v;
  r.tracks = c.tracks.map(({ id, ...t }) => ({ id, ...Object.fromEntries(Object.entries(t).filter(([k]) => !PISTA_LOCAL.has(k) || (conSalidas && k === 'salida'))) }));
  return limpio(r);
}

// Borrador: la misma configuración, sin lo que solo vale en este equipo.
const SOLO_EQUIPO = ['respaldoSeguro', 'fueraSetList', 'guardarEn', 'firmaCatalogo', 'derechos'];
export function configBorrador(c, conSalidas, conTransiciones) {
  const r = configDe(c, conSalidas, conTransiciones);
  for (const k of SOLO_EQUIPO) delete r[k];
  return r;
}
export const huellaDe = (c) => huella(JSON.stringify(configDe(c)));

// Lo que, si no viene, es porque allá ya no está. (La base ausente vale 1; las listas nunca se borran.)
const SE_QUITAN = ['ajusteVol', 'padNota', 'clickGen', 'guiaGen', 'auto', 'tempos', 'compases', 'compasDen', 'conteo', 'fin', 'enBucle', 'slides', 'slidesCat'];
const SE_QUITAN_PISTA = ['vol', 'pan', 'mute', 'solo', 'apagada', 'clips'];

// Pone la configuración recibida sobre la canción del equipo. Los audios no se tocan.
// «exacto»: la canción queda igual que lo recibido (para seguir al catálogo o volver a él).
export function aplicarConfig(c, cfg, { exacto = false } = {}) {
  const { tracks, ...resto } = traducir(limpiarBases(JSON.parse(JSON.stringify(cfg))), c.tracks);
  for (const k of ['baseVol', ...(exacto ? SE_QUITAN : [])]) if (!(k in resto)) delete c[k];
  for (const [k, v] of Object.entries(resto)) if (!LOCALES.has(k)) c[k] = v;
  for (const t of tracks || []) {
    const mia = c.tracks.find((x) => x.id === t.id);
    if (!mia) continue;                        // una pista que aquí no está no se puede inventar
    for (const k of ['base', ...(exacto ? SE_QUITAN_PISTA : [])]) if (!(k in t)) delete mia[k];
    for (const [k, v] of Object.entries(t)) if (!PISTA_LOCAL.has(k)) mia[k] = v;
  }
}

// ---------- Qué cambió una persona ----------
// Se comparan resúmenes que no miran lo que el programa cambia solo, ni los «solo» (escuchar una pista es cosa del momento).
const INTERNOS = new Set(['grupos', 'escala', 'tonoAudioOk', 'tonalidadManual', 'artista_id', 'enviadoPor', 'desdeRespaldo', 'borradorDe',
  'derechos', 'firmaCatalogo', 'respaldoSeguro', 'fueraSetList', 'guardarEn', 'duracion', 'tracks', 'mix', 'sections', 'remix', 'fin', 'lyrics', 'slides', 'slidesCat',
  'bpm', 'compas', 'compasDen', 'tempos', 'compases', 'ajusteVol', 'baseVol']);
const NOMBRES = { volumenes: 'volúmenes', muteos: 'muteos', marcas: 'marcas', tempo: 'tempo', otros: 'datos de la canción' };
const vacio = (v) => v === undefined || v === null || v === false || v === '' || (typeof v === 'object' && !Object.keys(v).length);
const canon = (x) => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().filter((k) => !vacio(v[k])).map((k) => [k, v[k]])) : v));
const num = (x, d) => Math.round(Number(x ?? d) * 1e6) / 1e6;
export function resumen(c) {
  const cfg = configDe(c);
  escalaNueva(cfg);
  const pistas = [...cfg.tracks].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const mix = Object.entries(cfg.mix || {}).sort(([a], [b]) => a.localeCompare(b));
  const nivel = (o) => [num(o.vol, 1), num(o.base, 1), num(o.pan, 0)];
  const movido = ([, v]) => v[0] !== 1 || v[1] !== 1 || v[2] !== 0;
  const resto = Object.fromEntries(Object.entries(cfg).filter(([k]) => !INTERNOS.has(k)));
  if (resto.midi) resto.midi = resto.midi.map(({ salida, ...m }) => m);
  const partes = {
    volumenes: [pistas.map((t) => [t.id, nivel(t)]).filter(movido), mix.map(([k, m]) => [k, nivel(m)]).filter(movido), cfg.ajusteVol || 0, cfg.baseVol || 0],
    muteos: [pistas.filter((t) => t.mute || t.apagada).map((t) => [t.id, !!t.mute, !!t.apagada]), mix.filter(([, m]) => m.mute).map(([k]) => k)],
    marcas: [[...(cfg.sections || [])].sort((a, b) => a.t - b.t).map((x) => [x.name, num(x.t, 0)]), cfg.remix || [], cfg.fin ?? null, cfg.lyrics || [], ...(cfg.slides?.length ? [cfg.slides] : [])],   // sin marcas de slides, el resumen queda igual que antes
    tempo: [num(cfg.bpm, 0), num(cfg.compas, 0), cfg.compasDen || 0, cfg.tempos || 0, cfg.compases || 0],
    otros: [resto, pistas.map(({ id, vol, base, pan, mute, solo, apagada, ...t }) => [id, t]),
      mix.map(([k, { vol, base, pan, mute, solo, ...m }]) => [k, m]).filter(([, m]) => Object.values(m).some(Boolean)),
      c.portada ? [c.portada.size, c.portada.type] : null],
  };
  return Object.fromEntries(Object.entries(partes).map(([k, v]) => [k, huella(canon(v))]));
}
const iguales = (a, b) => !!a && !!b && Object.keys(NOMBRES).every((k) => a[k] === b[k]);
// Si cambia algo de esto, la canción abierta hay que volver a cargarla.
const firmaSonido = (c) => JSON.stringify([c.tracks.map((t) => [t.id, t.ch, t.clips || 0]), c.arreglo || 0, c.bpm, c.compas, c.compasDen || 0,
  c.tempos || 0, c.compases || 0, c.auto?.master?.tempo || 0, c.fin ?? null]);

// La ficha del catálogo (columnas + datos) vuelve a ser configuración.
function configDeCatalogo(fila) {
  const { tracks = [], revisada, ...resto } = fila.datos || {};
  const { id, titulo, artista, version, etiquetas, tonalidad, bpm, compas } = fila;
  return anotarHeredadas({ ...resto, titulo, artista, version, etiquetas, tonalidad, bpm: Number(bpm), compas,
    tracks: tracks.map(({ clave, bytes, ...t }) => t) });
}

const COLUMNAS_VALIDAS = {
  titulo: (v) => typeof v === 'string' && v.trim(),
  artista: (v) => typeof v === 'string' && v.trim(),
  tonalidad: (v) => /^[A-G][b#]?m?$/.test(v || ''),
  bpm: (v) => v >= 20 && v <= 400,
  compas: (v) => v >= 2 && v <= 12,
};

// ocupada(c, abierta): no se le puede poner nada encima. «abierta» = se acepta actualizar la que está a la vista.
// publicar(c): sube la ficha completa como versión oficial. alAplicar(c, { audio }): la canción cambió desde la nube.
export function crearProyectos({ nube, datos, canciones, org, ocupada, avisar = () => {}, publicar, alAplicar = () => {}, acomodar = () => {} }) {
  const llave = () => `km-proyectos-${nube.correo()}`;
  const leer = () => { try { return JSON.parse(localStorage.getItem(llave()) || '{}'); } catch { return {}; } };
  // id → { hash: lo último que quedó igual en la nube, ref: su resumen, visto: versión del proyecto, cat: versión del catálogo,
  //        baseCat: versión del catálogo de la que salió el 0 dB, aqui: resumen que se dejó solo aquí, duda y publicar: preguntas en espera }
  let estado = {};
  let dueno = null;
  const guardarEstado = () => { try { localStorage.setItem(llave(), JSON.stringify(estado)); } catch { /* sin almacenamiento */ } };
  const cargarEstado = () => { if (dueno !== nube.correo()) { dueno = nube.correo(); estado = leer(); } };

  const pendientes = new Map();     // id → { t: cuándo se cambió por última vez, c: la canción tal como está }
  const aplicando = new Set();
  const espera = { hasta: 0, paso: 15000 };   // si algo falla, se reintenta cada vez más tarde
  let rolCache = null, orgsCache = null;

  const elegible = (c) => (c.nube || c.firmaSubida) && !c.temporal && c.tracks?.length;
  // Canción propia de una persona (no está en el catálogo) que ya aceptó la declaración de derechos: su configuración
  // (marcas, tempo, mezcla…; nunca audio) queda como borrador en su cuenta, para que la cuenta maestra vea lo último al revisarla.
  const propia = (c) => !elegible(c) && !c.temporal && c.tracks?.length && c.derechos?.en;
  const hashB = (c) => huella(JSON.stringify(configBorrador(c)));
  const pendientesB = new Map();
  const esperaB = { hasta: 0, paso: 5000 };
  const avisadasB = new Set();
  const rechazadasB = new Map();   // id → huella que la base rechazó: no se reintenta hasta que cambie
  const listo = () => navigator.onLine && nube.correo() && Date.now() >= espera.hasta;
  const fallo = () => { espera.hasta = Date.now() + espera.paso; espera.paso = Math.min(espera.paso * 2, 600000); };
  const bien = () => { espera.hasta = 0; espera.paso = 15000; };

  async function rol() {
    if (rolCache?.correo !== nube.correo() || rolCache.hasta < Date.now()) rolCache = { correo: nube.correo(), valor: await nube.rol(), hasta: Date.now() + 300000 };
    return rolCache.valor;
  }
  async function orgActiva() {
    if (orgsCache?.correo !== nube.correo() || orgsCache.hasta < Date.now()) orgsCache = { correo: nube.correo(), lista: await nube.organizaciones(), hasta: Date.now() + 300000 };
    const guardada = org();
    return (orgsCache.lista.find((o) => o.id === guardada) || orgsCache.lista[0])?.id || null;
  }

  // Se llama cada vez que se guarda una canción.
  function anotar(c) {
    if (nube.correo() && propia(c)) {
      cargarEstado();
      const k = `b:${c.id}`;
      rechazadasB.delete(c.id);
      if (estado[k]?.hash !== hashB(c)) pendientesB.set(c.id, { t: Date.now(), c }); else pendientesB.delete(c.id);
      return;
    }
    if (!nube.correo() || !elegible(c) || aplicando.has(c.id)) return;
    cargarEstado();
    const hash = huellaDe(c);
    const e = estado[c.id];
    if (!e) { estado[c.id] = { hash, ref: resumen(c) }; guardarEstado(); return; }   // primera vez: así está en la nube, no se sube nada
    if (hash === e.hash && !e.ref) { e.ref = resumen(c); guardarEstado(); }
    // La carátula no entra en el hash: a la cuenta maestra igual hay que preguntarle.
    if (hash !== e.hash || (esMaestra() && !e.aqui && !iguales(resumen(c), e.ref))) pendientes.set(c.id, { t: Date.now(), c });
    else { pendientes.delete(c.id); if (e.duda) { delete e.duda; guardarEstado(); } }
  }

  const esMaestra = () => rolCache?.correo === nube.correo() && rolCache.valor === 'admin';
  const buscar = async (id) => canciones().find((x) => x.id === id) || (await datos.todas()).find((x) => x.id === id);
  // Quedó igual que en la nube.
  function igualar(c, extra = {}) {
    const { duda, aqui, ...e } = estado[c.id] || {};
    estado[c.id] = { ...e, hash: huellaDe(c), ref: resumen(c), ...extra };
    guardarEstado();
  }
  // Un cambio que hace el programa solo (no la persona): si estaba al día, sigue al día y no se pregunta nada.
  function automatico(c, cambiar) {
    if (!nube.correo() || !elegible(c)) return cambiar();
    cargarEstado();
    const e = estado[c.id];
    const antes = e?.ref && resumen(c);
    const r = cambiar();
    if (antes) {
      if (iguales(antes, e.ref)) e.ref = resumen(c);
      else if (iguales(antes, e.aqui)) e.aqui = resumen(c);
      else return r;
      guardarEstado();
    }
    return r;
  }
  // Las canciones que ya estaban en el equipo antes de existir el resumen no tienen con qué compararse: se comparan con el
  // catálogo de verdad. Nunca se supone que cambiaron. Lo que el programa acomoda solo se acomoda también en la copia.
  function asegurarRef(c, e, fila) {
    if (e.ref) return;
    const copia = { ...JSON.parse(JSON.stringify({ ...c, portada: null, tracks: c.tracks.map(({ blob, ...t }) => t) })), portada: c.portada };
    aplicarConfig(copia, configDeCatalogo(fila), { exacto: true });
    for (const k of ['cancion_id', 'artista_id']) if (c[k] !== undefined) copia[k] = c[k];
    copia.tracks.forEach((t, i) => { t.blob = c.tracks[i].blob; });
    acomodar(copia);
    e.ref = resumen(copia);
    e.cat = fila.actualizado;
  }
  // Qué partes cambió la persona y todavía no están en el catálogo.
  function diferencias(c, e) {
    const r = resumen(c);
    if (iguales(r, e.aqui)) return [];
    return Object.keys(NOMBRES).filter((k) => r[k] !== e.ref[k]).map((k) => NOMBRES[k]);
  }

  // Cambia la canción con lo que llega de la nube. Devuelve el aviso a la pantalla, para darlo cuando el estado ya esté anotado.
  async function aplicar(c, cambiar) {
    const antes = huellaDe(c), sonido = firmaSonido(c);
    aplicando.add(c.id);
    try {
      cambiar();
      await datos.guardar(c);
    } finally { aplicando.delete(c.id); }
    return () => { if (huellaDe(c) !== antes) alAplicar(c, { audio: firmaSonido(c) !== sonido }); };
  }

  // ---------- Subir ----------
  // Sin «forzar», una canción ya autorizada no se toca: se devuelve { aprobada } para preguntar.
  async function subirAlCatalogo(c, forzar = false) {
    if (c.arreglo?.length) return null;        // partes repetidas solo de este equipo: no van al catálogo
    const [fila] = await nube.api(`mt_canciones?select=*&id=eq.${c.id}`);
    if (!fila) return null;                    // todavía no está en el catálogo
    if (!forzar && String(fila.datos?.revisada) !== 'false') return { aprobada: true, fila };
    const cfg = traducir(configDe(c), fila.datos?.tracks);
    const { tracks = [], ...resto } = cfg;
    const columnas = {};
    for (const [k, ok] of Object.entries(COLUMNAS_VALIDAS)) if (ok(c[k])) columnas[k] = c[k];
    if (c.version !== undefined) columnas.version = String(c.version || '').trim();
    if (Array.isArray(c.etiquetas)) columnas.etiquetas = c.etiquetas;
    const propias = Object.fromEntries(Object.entries(resto).filter(([k]) => !(k in COLUMNAS_VALIDAS) && k !== 'version' && k !== 'etiquetas'));
    const porId = new Map(tracks.map((t) => [t.id, t]));
    const nuevos = {
      ...fila.datos, ...propias,
      tracks: (fila.datos.tracks || []).map((p) => ({ ...(porId.get(p.id) || {}), ...(p.salida && { salida: p.salida }), clave: p.clave, bytes: p.bytes, id: p.id })),
    };
    for (const k of [...SE_QUITAN, 'baseVol']) if (!(k in propias) && k !== 'slides') delete nuevos[k];   // las marcas de slides solo se quitan si se borraron a propósito ([])
    delete nuevos.slidesCat;
    if (JSON.stringify(nuevos).length > MAX_BYTES) throw new Error('El proyecto es demasiado grande');
    const [hecha] = await nube.api(`mt_canciones?id=eq.${c.id}&select=actualizado`, { method: 'PATCH', headers: { prefer: 'return=representation' }, cuerpo: { ...columnas, datos: nuevos } });
    return { cat: hecha?.actualizado };
  }

  async function subirALaOrganizacion(c) {
    const orgId = await orgActiva();
    if (!orgId) return null;
    const cfg = configDe(c);
    if (JSON.stringify(cfg).length > MAX_BYTES) throw new Error('El proyecto es demasiado grande');
    const filtro = `organizacion_id=eq.${orgId}&cancion_id=eq.${c.id}&repertorio_id=is.null`;
    const [existe] = await nube.api(`mt_proyectos?select=id&${filtro}`);
    const [hecha] = existe
      ? await nube.api(`mt_proyectos?id=eq.${existe.id}&select=actualizado`, { method: 'PATCH', headers: { prefer: 'return=representation' }, cuerpo: { datos: cfg } })
      : await nube.api('mt_proyectos?select=actualizado', { cuerpo: { organizacion_id: orgId, cancion_id: c.id, datos: cfg }, headers: { prefer: 'return=representation' } });
    return { visto: hecha?.actualizado };
  }

  async function subirBorrador(c) {
    const cfg = configBorrador(c);
    if (JSON.stringify(cfg).length > MAX_BYTES) throw new Error('El proyecto es demasiado grande');
    await nube.api('mt_borradores?on_conflict=user_id,id', {
      cuerpo: { id: c.id, titulo: String(c.titulo || '').slice(0, 200), artista: String(c.artista || '').slice(0, 200), datos: cfg },
      headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
    });
  }

  // Lo que ya existe en este equipo y todavía no está en la nube (por ejemplo, de antes de esta función) sube sin esperar a que se edite.
  function sembrarBorradores() {
    if (!nube.correo()) return;
    cargarEstado();
    for (const c of canciones()) if (propia(c) && estado[`b:${c.id}`]?.hash !== hashB(c) && rechazadasB.get(c.id) !== hashB(c) && !pendientesB.has(c.id)) pendientesB.set(c.id, { t: 0, c });
  }

  async function subirBorradores() {
    if (Date.now() < esperaB.hasta) return;
    for (const [id, { t, c }] of [...pendientesB]) {
      if (Date.now() - t < 2500) continue;          // todavía lo está tocando
      const hash = hashB(c);
      try {
        await subirBorrador(c);
        pendientesB.delete(id);
        estado[`b:${id}`] = { hash };
        guardarEstado();
        esperaB.hasta = 0; esperaB.paso = 5000;
        if (!avisadasB.has(id)) { avisadasB.add(id); avisar(`Marcas de «${c.titulo}» guardadas en Keynonia`); }
      } catch (e) {
        console.warn('[borradores]', e.estado || '', e.message);
        if (e.estado >= 400 && e.estado < 500) {
          pendientesB.delete(id);
          rechazadasB.set(id, hash);
          avisar(`No se guardaron las marcas de «${c.titulo}» en Keynonia: ${e.message}`);
        }
        esperaB.hasta = Date.now() + esperaB.paso; esperaB.paso = Math.min(esperaB.paso * 2, 60000);
        return;
      }
    }
  }

  let cola = Promise.resolve();
  const enFila = (f) => { const r = cola.then(f, f); cola = r.catch(() => {}); return r; };   // una subida a la vez
  const subir = () => enFila(subirPendientes);
  async function subirPendientes() {
    if (pendientesB.size && navigator.onLine && nube.correo()) { cargarEstado(); await subirBorradores(); }
    if (!pendientes.size || !listo()) return;
    cargarEstado();
    const admin = (await rol()) === 'admin';
    for (const [id, x] of [...pendientes]) {
      const { t, c, repaso } = x;
      if (Date.now() - t < 2500) continue;          // todavía lo está tocando
      const soltar = () => { if (pendientes.get(id) === x) pendientes.delete(id); };
      if (repaso && !admin) { soltar(); continue; }   // lo que quedó de antes solo lo revisa la cuenta maestra
      const hash = huellaDe(c), ref = resumen(c);
      try {
        const r = admin ? await subirAlCatalogo(c) : await subirALaOrganizacion(c);
        soltar();
        if (r?.aprobada) anotarDuda(c, r.fila, repaso);
        else {
          const { duda, aqui, ...e } = estado[id] || {};
          estado[id] = { ...e, hash, ref, ...(r || {}) };
        }
        guardarEstado();
        bien();
      } catch (e) {
        if (e.estado >= 400 && e.estado < 500) soltar();   // la base lo rechazó: reintentar igual no sirve
        fallo();
        return;
      }
    }
  }
  // Canción ya autorizada: no sube. Se anota para preguntar al salir de ella.
  function anotarDuda(c, fila, deAntes) {
    const e = estado[c.id] ||= { hash: '' };
    asegurarRef(c, e, fila);
    const cambios = diferencias(c, e);
    if (!cambios.length) { e.hash = huellaDe(c); delete e.duda; return; }   // solo cambió algo del programa
    delete e.publicar;
    e.cat ||= fila.actualizado;
    e.duda = { ...e.duda, cambios, ...(deAntes && { despues: true }) };   // de la vez anterior: se pregunta al volver a salir de ella
  }
  // Sube ya lo que esté pendiente de una canción (antes de autorizarla). Si no se puede, falla.
  const subirAhora = (id) => enFila(async () => {
    cargarEstado();
    const c = await buscar(id);
    if (!c || !elegible(c)) return;
    const e = estado[id];
    if (!pendientes.has(id) && (!e || e.hash === huellaDe(c))) return;
    if (c.arreglo?.length) throw new Error('Esta canción tiene partes repetidas solo en este equipo: no se puede subir');
    const r = await subirAlCatalogo(c);
    if (r?.aprobada) return;                 // ya estaba autorizada: se preguntará aparte
    pendientes.delete(id);
    igualar(c, r || {});
  });

  // ---------- Traer ----------
  const quieto = (c, abierta) => !ocupada(c, abierta) && !pendientes.has(c.id) && huellaDe(c) === estado[c.id]?.hash;
  // Las del Set List (en memoria) y las que solo están guardadas en este equipo.
  async function deAqui() {
    const enMemoria = canciones();
    const vistas = new Set(enMemoria.map((c) => c.id));
    return [...enMemoria, ...(await datos.todas()).filter((c) => !vistas.has(c.id))].filter(elegible);
  }
  const datosDelCatalogo = async (id) => {
    const [f] = await nube.api(`mt_canciones?select=datos,bpm&id=eq.${id}`);
    return f && { ...f.datos, bpm: Number(f.bpm) };
  };
  let trayendo = Promise.resolve();
  // lista: solo esas canciones (al abrir un repertorio). abierta: también la que está a la vista.
  function traer(opciones) { const r = trayendo.then(() => traerYa(opciones)); trayendo = r.catch(() => {}); return r; }
  async function traerYa({ lista: pedidas, abierta = false } = {}) {
    if (!listo()) return;
    cargarEstado();
    try {
      const todas = pedidas ? pedidas.filter(elegible) : await deAqui();
      if (!todas.length) return;
      const admin = (await rol()) === 'admin';
      const orgId = admin ? null : await orgActiva();
      const lista = (xs) => xs.map((c) => c.id).join(',');
      const remotos = orgId ? await nube.api(`mt_proyectos?select=cancion_id,datos,actualizado&organizacion_id=eq.${orgId}&repertorio_id=is.null&cancion_id=in.(${lista(todas)})`) : [];
      // Solo la fecha: los datos completos del catálogo se piden únicamente cuando cambió.
      const cat = await nube.api(`mt_canciones?select=id,actualizado&id=in.(${lista(todas)})`);
      for (const c of todas) {
        const r = remotos.find((x) => x.cancion_id === c.id);
        const f = cat.find((x) => x.id === c.id);
        let e = estado[c.id];
        if (r) {
          // Con proyecto de la organización: manda él, y el 0 dB de lo que no movieron sale del catálogo.
          const otroProyecto = e?.visto !== r.actualizado && (e ? quieto(c, abierta) : !ocupada(c, abierta));
          const otraBase = !!f && e?.baseCat !== f.actualizado && (otroProyecto || quieto(c, abierta));
          if (!otroProyecto && !otraBase) continue;
          const antes = huellaDe(c);
          const base = f ? await datosDelCatalogo(c.id) : null;
          if (huellaDe(c) !== antes) continue;       // la tocaron mientras llegaba
          const copia = JSON.parse(JSON.stringify({ ...c, portada: null, tracks: c.tracks.map(({ blob, ...t }) => t) }));
          if (!otroProyecto && !(base && [fundirBase(copia, base), heredarSlides(copia, base)].some(Boolean))) { e.baseCat = f.actualizado; continue; }
          const pintar = await aplicar(c, () => { if (otroProyecto) aplicarConfig(c, r.datos); if (base) { fundirBase(c, base); heredarSlides(c, base); } });
          estado[c.id] = { ...e, hash: huellaDe(c), ref: resumen(c), ...(otroProyecto && { visto: r.actualizado }), ...(base && { baseCat: f.actualizado }) };
          pintar();
          continue;
        }
        // Sin proyecto propio, se sigue al catálogo: si la cuenta maestra lo actualizó, llega acá.
        e = estado[c.id] ||= { hash: huellaDe(c), ref: resumen(c) };
        if (!f) continue;
        if (!e.cat) {   // primera vez: lo que hay ya es lo del catálogo. Solo pueden faltarle las marcas de slides
          if (c.slides === undefined && !admin && quieto(c, abierta)) {
            const antes = huellaDe(c), base = await datosDelCatalogo(c.id);
            if (huellaDe(c) !== antes) continue;
            if (conMarcas(base)) { const pintar = await aplicar(c, () => heredarSlides(c, base)); Object.assign(e, { hash: huellaDe(c), ref: resumen(c) }); pintar(); }
          }
          e.cat = f.actualizado;
          continue;
        }
        if (e.cat === f.actualizado || e.aqui || !quieto(c, abierta)) continue;
        const antes = huellaDe(c);
        const [fila] = await nube.api(`mt_canciones?select=*&id=eq.${c.id}`);
        if (!fila || huellaDe(c) !== antes) continue;
        const pintar = await aplicar(c, () => aplicarConfig(c, configDeCatalogo(fila), { exacto: true }));
        Object.assign(e, { cat: f.actualizado, hash: huellaDe(c), ref: resumen(c) });
        pintar();
      }
      guardarEstado();
      bien();
    } catch { fallo(); }
  }

  // La cuenta maestra acaba de poner en el catálogo lo último de quien envió la canción: su copia de este equipo lo adopta ya,
  // para que sus propios cambios guardados antes no lo pisen de vuelta.
  async function adoptarDelCatalogo(id) {
    cargarEstado();
    const c = await buscar(id);
    if (!c || !elegible(c)) return false;
    const [fila] = await nube.api(`mt_canciones?select=*&id=eq.${id}`);
    if (!fila) return false;
    pendientes.delete(id);
    const pintar = await aplicar(c, () => aplicarConfig(c, configDeCatalogo(fila), { exacto: true }));
    delete estado[id]?.publicar;
    igualar(c, { cat: fila.actualizado });
    pintar();
    return true;
  }

  // Marcas de slides que cada iglesia hizo en esta canción (solo las ve la cuenta maestra).
  const marcasDeIglesias = (id) => nube.api('rpc/mt_slides_de_iglesias', { cuerpo: { p_cancion: id } });
  // Lleva al catálogo las de una iglesia. `version`: la que se mostró; si la iglesia las cambió mientras tanto, falla.
  async function llevarMarcas(id, org, version) {
    const r = await nube.api('rpc/mt_llevar_slides', { cuerpo: { p_cancion: id, p_organizacion: org, p_version: version } });
    cargarEstado();
    const c = await buscar(id), e = estado[id];
    if (!c || !elegible(c)) return r;
    // Esta copia las toma ya: si después se actualiza el catálogo desde aquí, no las pisa con otras.
    const pintar = await aplicar(c, () => automatico(c, () => { c.slides = r.slides; anotarHeredadas(c); }));
    if (e) { if (e.cat === r.antes) e.cat = r.actualizado; if (!pendientes.has(id) && !e.duda) e.hash = huellaDe(c); guardarEstado(); }
    pintar();
    return r;
  }

  // ---------- Preguntas a la cuenta maestra ----------
  // Lo que quedó sin responder (o sin subir) al cerrar el programa: se vuelve a mirar al abrirlo.
  async function repasar() {
    if (!nube.correo()) return;
    cargarEstado();
    for (const c of await deAqui()) {
      const e = estado[c.id];
      if (!e) continue;
      if (huellaDe(c) === e.hash) e.ref ||= resumen(c);
      else pendientes.set(c.id, { t: 0, c, repaso: true });
    }
    // No se preguntan todas en fila al abrir: cada una, cuando se vuelva a salir de ella (o desde su menú ⋮).
    for (const e of Object.values(estado)) for (const p of [e.duda, e.publicar]) if (p) { p.despues = true; delete p.ya; }
    guardarEstado();
  }
  // Una canción nueva de la cuenta maestra subió y quedó por revisar.
  function porRevisar(c) {
    cargarEstado();
    (estado[c.id] ||= { hash: huellaDe(c), ref: resumen(c) }).publicar = {};
    pendientes.set(c.id, { t: 0, c });   // por si se tocó algo mientras subían los audios
    guardarEstado();
  }
  // La que está a la vista: al volver a ella se puede preguntar de nuevo la próxima vez que se salga.
  function enPantalla(id) {
    if (!nube.correo()) return;
    cargarEstado();
    for (const p of [estado[id]?.duda, estado[id]?.publicar]) if (p?.despues) { delete p.despues; guardarEstado(); }
  }

  async function consulta(id, pedida) {
    const e = estado[id];
    const c = await buscar(id);
    const [fila] = c && elegible(c) ? await nube.api(`mt_canciones?select=actualizado,revisada:datos->>revisada&id=eq.${id}`) : [];
    if (!fila) { if (e) { delete e.duda; delete e.publicar; guardarEstado(); } return null; }
    const q = { id, titulo: c.titulo, version: fila.actualizado };
    if (String(fila.revisada) === 'false') {
      if (e?.publicar || pedida) return { ...q, tipo: 'publicar' };
      if (e?.duda) { delete e.duda; pendientes.set(id, { t: 0, c }); guardarEstado(); }
      return null;
    }
    if (e) delete e.publicar;
    if (e && !e.ref) {
      const [completa] = await nube.api(`mt_canciones?select=*&id=eq.${id}`);
      if (!completa) return null;
      asegurarRef(c, e, completa);
    }
    const cambios = e ? diferencias(c, pedida ? { ...e, aqui: null } : e) : [];
    if (!pedida && !cambios.length) { if (e) { delete e.duda; if (iguales(resumen(c), e.ref)) e.hash = huellaDe(c); guardarEstado(); } return null; }
    return { ...q, tipo: 'actualizar', cambios, cambiado: !!e?.cat && e.cat !== fila.actualizado };
  }
  // La pregunta que toca hacer, de a una: la de una canción de la que ya se salió.
  async function siguientePregunta(actualId) {
    if (!listo() || (await rol()) !== 'admin') return null;
    enPantalla(actualId);
    for (const [id, e] of Object.entries(estado)) {
      const p = e.duda || e.publicar;
      if (!p || p.despues || id === actualId) continue;
      const q = await consulta(id);
      if (q) return q;
    }
    guardarEstado();
    return null;
  }
  // La misma pregunta, pedida desde el menú de la canción.
  async function preguntar(id) {
    if (!nube.correo() || (await rol()) !== 'admin') return null;
    cargarEstado();
    return consulta(id, true);
  }

  // respuesta: 'subir' | 'aqui' | 'volver' (ya autorizada), 'publicar' | 'todavia' (por revisar), 'nada' (cerró sin elegir).
  // Devuelve 'cambio' si el catálogo cambió desde que se preguntó: hay que avisar antes de reemplazar.
  async function responder(q, respuesta) {
    cargarEstado();
    const { id } = q;
    const e = estado[id] ||= { hash: '' };
    if (respuesta === 'nada' || respuesta === 'todavia') {
      const p = q.tipo === 'publicar' ? e.publicar : e.duda;
      if (p) { p.despues = true; guardarEstado(); }
      return 'ok';
    }
    if (respuesta === 'publicar') {
      await subirAhora(id);
      await nube.aprobar(id);
      delete estado[id]?.publicar;
      guardarEstado();
      await adoptarDelCatalogo(id);
      return 'ok';
    }
    const c = await buscar(id);
    if (!c) return 'ok';
    if (respuesta === 'aqui') {
      if (e.ref && iguales(resumen(c), e.ref)) delete e.aqui; else e.aqui = resumen(c);
      e.hash = huellaDe(c);
      delete e.duda;
      pendientes.delete(id);
      guardarEstado();
      return 'ok';
    }
    const [fila] = await nube.api(`mt_canciones?select=*&id=eq.${id}`);
    if (!fila) throw new Error('Esa canción ya no está en el catálogo');
    if (respuesta === 'volver') {
      pendientes.delete(id);
      const pintar = await aplicar(c, () => aplicarConfig(c, configDeCatalogo(fila), { exacto: true }));
      igualar(c, { cat: fila.actualizado });
      pintar();
      return 'ok';
    }
    if (q.version && fila.actualizado !== q.version) return 'cambio';
    if (c.arreglo?.length) throw new Error('Tiene partes repetidas solo para este equipo');
    const pintar = await aplicar(c, () => normalizar(c));
    pintar();
    // Si los códigos de pista de esta copia son otros, se sube solo la configuración (traducida).
    await enFila(() => (!publicar || emparejar(c.tracks, fila.datos.tracks) ? subirAlCatalogo(c, true) : publicar(c)));
    pendientes.delete(id);
    const [nueva] = await nube.api(`mt_canciones?select=actualizado&id=eq.${id}`);
    igualar(c, { cat: nueva?.actualizado });
    return 'ok';
  }

  // Las salidas dejaron de viajar con la canción: las que ya estaban iguales a la nube se siguen dando por iguales,
  // para no volver a subir todo por ese cambio.
  function migrarSalidas(lista) {
    if (!nube.correo()) return;
    cargarEstado();
    for (const c of lista) for (const [k, antes, ahora] of [[c.id, configDe(c, true), configDe(c)], [`b:${c.id}`, configBorrador(c, true), configBorrador(c)]]) {
      if (estado[k] && estado[k].hash === huella(JSON.stringify(antes))) estado[k].hash = huella(JSON.stringify(ahora));
    }
    guardarEstado();
  }

  // Las transiciones dejaron de viajar con la canción: lo mismo, en todas las cuentas que se han usado en este equipo.
  function migrarTransiciones(lista) {
    const llaves = Object.keys(localStorage).filter((k) => k.startsWith('km-proyectos-'));
    for (const llaveDe of llaves) {
      let suyo;
      try { suyo = JSON.parse(localStorage.getItem(llaveDe) || '{}'); } catch { continue; }
      for (const c of lista) for (const [k, f] of [[c.id, configDe], [`b:${c.id}`, configBorrador]]) {
        if (suyo[k] && suyo[k].hash === huella(JSON.stringify(f(c, false, true)))) suyo[k].hash = huella(JSON.stringify(f(c)));
      }
      try { localStorage.setItem(llaveDe, JSON.stringify(suyo)); } catch { /* sin almacenamiento */ }
    }
    dueno = null;   // se vuelve a leer
  }

  datos.alGuardarCancion(anotar);
  setInterval(subir, 3000);
  setInterval(() => traer(), 45000);
  setInterval(sembrarBorradores, 20000);
  setTimeout(sembrarBorradores, 5000);
  setTimeout(() => traer({ abierta: true }), 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { espera.hasta = 0; traer({ abierta: true }); } });
  addEventListener('online', () => { espera.hasta = 0; subir(); traer(); });
  return { traer, subir, adoptarDelCatalogo, marcasDeIglesias, llevarMarcas, migrarSalidas, migrarTransiciones, automatico, repasar, porRevisar, enPantalla,
    siguientePregunta, preguntar, responder, subirAhora, rol, esMaestra, pendientes: () => pendientes.size + pendientesB.size };
}
