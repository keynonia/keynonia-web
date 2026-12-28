// Proyecto de cada canción: solo la configuración (secciones, mezcla, tono, MIDI, cortes…), nunca el audio.
//  · Cuenta maestra: lo que cambia en una canción del catálogo queda en el catálogo, para todos.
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

import { traducir } from './pistas.js';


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

// Hash corto del contenido, para saber si algo cambió.
function huella(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return `${texto.length}:${(h >>> 0).toString(36)}`;
}
// Borrador: la misma configuración, sin lo que solo vale en este equipo.
const SOLO_EQUIPO = ['respaldoSeguro', 'fueraSetList', 'guardarEn', 'firmaCatalogo', 'derechos'];
export function configBorrador(c, conSalidas, conTransiciones) {
  const r = configDe(c, conSalidas, conTransiciones);
  for (const k of SOLO_EQUIPO) delete r[k];
  return r;
}
export const huellaDe = (c) => huella(JSON.stringify(configDe(c)));

// Pone la configuración recibida sobre la canción del equipo. Los audios no se tocan.
export function aplicarConfig(c, cfg) {
  const { tracks, ...resto } = traducir(cfg, c.tracks);
  for (const [k, v] of Object.entries(resto)) if (!LOCALES.has(k)) c[k] = v;
  for (const t of tracks || []) {
    const mia = c.tracks.find((x) => x.id === t.id);
    if (!mia) continue;                        // una pista que aquí no está no se puede inventar
    for (const [k, v] of Object.entries(t)) if (!PISTA_LOCAL.has(k)) mia[k] = v;
  }
}

// La ficha del catálogo (columnas + datos) vuelve a ser configuración.
function configDeCatalogo(fila) {
  const { tracks = [], revisada, ...resto } = fila.datos || {};
  const { id, titulo, artista, version, etiquetas, tonalidad, bpm, compas } = fila;
  return { ...resto, titulo, artista, version, etiquetas, tonalidad, bpm: Number(bpm), compas,
    tracks: tracks.map(({ clave, bytes, ...t }) => t) };
}

const COLUMNAS_VALIDAS = {
  titulo: (v) => typeof v === 'string' && v.trim(),
  artista: (v) => typeof v === 'string' && v.trim(),
  tonalidad: (v) => /^[A-G][b#]?m?$/.test(v || ''),
  bpm: (v) => v >= 20 && v <= 400,
  compas: (v) => v >= 2 && v <= 12,
};

export function crearProyectos({ nube, datos, canciones, org, ocupada, avisar = () => {} }) {
  const llave = () => `km-proyectos-${nube.correo()}`;
  const leer = () => { try { return JSON.parse(localStorage.getItem(llave()) || '{}'); } catch { return {}; } };
  let estado = {};          // id → { hash: lo último que quedó igual en la nube, visto: versión del proyecto, cat: versión del catálogo }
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
    if (!estado[c.id]) { estado[c.id] = { hash }; guardarEstado(); return; }   // primera vez: así está en la nube, no se sube nada
    if (hash !== estado[c.id].hash) pendientes.set(c.id, { t: Date.now(), c });
    else pendientes.delete(c.id);
  }

  async function aplicar(c, cfg) {
    aplicando.add(c.id);
    try {
      aplicarConfig(c, cfg);
      await datos.guardar(c);
    } finally { aplicando.delete(c.id); }
  }

  // ---------- Subir ----------
  async function subirAlCatalogo(c) {
    if (c.arreglo?.length) return null;        // partes repetidas solo de este equipo: no van al catálogo
    const [fila] = await nube.api(`mt_canciones?select=*&id=eq.${c.id}`);
    if (!fila) return null;                    // todavía no está en el catálogo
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

  async function subir() {
    if (pendientesB.size && navigator.onLine && nube.correo()) { cargarEstado(); await subirBorradores(); }
    if (!pendientes.size || !listo()) return;
    cargarEstado();
    const admin = (await rol()) === 'admin';
    for (const [id, { t, c }] of [...pendientes]) {
      if (Date.now() - t < 2500) continue;          // todavía lo está tocando
      const hash = huellaDe(c);
      try {
        const r = admin ? await subirAlCatalogo(c) : await subirALaOrganizacion(c);
        pendientes.delete(id);
        estado[id] = { ...estado[id], hash, ...(r || {}) };
        guardarEstado();
        bien();
      } catch (e) {
        if (e.estado >= 400 && e.estado < 500) pendientes.delete(id);   // la base lo rechazó: reintentar igual no sirve
        fallo();
        return;
      }
    }
  }

  // ---------- Traer ----------
  const quieto = (c) => !ocupada(c) && !pendientes.has(c.id) && huellaDe(c) === estado[c.id]?.hash;
  async function traer() {
    if (!listo()) return;
    cargarEstado();
    try {
      // Las del Set List (en memoria) y las que solo están guardadas en este equipo.
      const enMemoria = canciones();
      const vistas = new Set(enMemoria.map((c) => c.id));
      const todas = [...enMemoria, ...(await datos.todas()).filter((c) => !vistas.has(c.id))].filter(elegible);
      if (!todas.length) return;
      const admin = (await rol()) === 'admin';
      const orgId = admin ? null : await orgActiva();
      const lista = (xs) => xs.map((c) => c.id).join(',');
      const remotos = orgId ? await nube.api(`mt_proyectos?select=cancion_id,datos,actualizado&organizacion_id=eq.${orgId}&repertorio_id=is.null&cancion_id=in.(${lista(todas)})`) : [];
      const sinProyecto = [];
      for (const c of todas) {
        const r = remotos.find((x) => x.cancion_id === c.id);
        const e = estado[c.id];
        if (!r) { sinProyecto.push(c); continue; }
        if (e?.visto === r.actualizado) continue;
        if (e && !quieto(c)) continue;                // tiene cambios propios sin subir, o la está usando
        if (!e && ocupada(c)) continue;
        await aplicar(c, r.datos);
        estado[c.id] = { ...e, hash: huellaDe(c), visto: r.actualizado };
      }
      // Sin proyecto propio, se sigue al catálogo: si la cuenta maestra lo actualizó, llega acá.
      if (sinProyecto.length) {
        const cat = await nube.api(`mt_canciones?select=id,actualizado&id=in.(${lista(sinProyecto)})`);
        for (const c of sinProyecto) {
          const f = cat.find((x) => x.id === c.id);
          const e = estado[c.id] ||= { hash: huellaDe(c) };
          if (!f) continue;
          if (!e.cat) { e.cat = f.actualizado; continue; }   // primera vez: lo que hay ya es lo del catálogo
          if (e.cat === f.actualizado || !quieto(c)) continue;
          const [fila] = await nube.api(`mt_canciones?select=*&id=eq.${c.id}`);
          if (!fila) continue;
          await aplicar(c, configDeCatalogo(fila));
          Object.assign(e, { cat: f.actualizado, hash: huellaDe(c) });
        }
      }
      guardarEstado();
      bien();
    } catch { fallo(); }
  }

  // La cuenta maestra acaba de poner en el catálogo lo último de quien envió la canción: su copia de este equipo lo adopta ya,
  // para que sus propios cambios guardados antes no lo pisen de vuelta.
  async function adoptarDelCatalogo(id) {
    cargarEstado();
    const c = canciones().find((x) => x.id === id) || (await datos.todas()).find((x) => x.id === id);
    if (!c || !elegible(c)) return false;
    const [fila] = await nube.api(`mt_canciones?select=*&id=eq.${id}`);
    if (!fila) return false;
    pendientes.delete(id);
    await aplicar(c, configDeCatalogo(fila));
    estado[id] = { ...estado[id], hash: huellaDe(c), cat: fila.actualizado };
    guardarEstado();
    return true;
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
  setInterval(traer, 45000);
  setInterval(sembrarBorradores, 20000);
  setTimeout(sembrarBorradores, 5000);
  setTimeout(traer, 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { espera.hasta = 0; traer(); } });
  addEventListener('online', () => { espera.hasta = 0; subir(); traer(); });
  return { traer, subir, adoptarDelCatalogo, migrarSalidas, migrarTransiciones, pendientes: () => pendientes.size + pendientesB.size };
}
