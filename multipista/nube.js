// La nube: sesión de Keynonia (Google), catálogo, subir y descargar.
import { comprimir, puedeComprimir } from './comprimir.js';
import { cerrar } from './caja.js';
import { ficha, cancionDe, faltan } from './nube/ficha.js';
import { plano } from './colores.js';
import { leerZip } from './zip.js';
import { emparejar, traducir } from './pistas.js';
import { CAMPOS_REP, sinOpciones } from './opciones-rep.js';
import { armarDesdeZip, armarDesdeRespaldo, portadaPorDefecto } from './nube/recibir.js';
import { normalizar, limpiarBases } from './base.js';
import { anotarHeredadas } from './herencia-slides.js';

const SUPABASE = 'https://awjkpafyrcblglnvmkyp.supabase.co';
const CLAVE = 'sb_publishable_POJ4tKW3DWWo3BZvT0MiGw_0ag53ZEv';   // es pública
export const PORTERO = 'https://keynonia-multitracks-portero.matias-keynonia.workers.dev';   // entrega los audios

const leerLocal = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let sesion = leerLocal('km-sesion');
const recordar = (s) => {
  sesion = s;
  if (s) localStorage.setItem('km-sesion', JSON.stringify(s)); else localStorage.removeItem('km-sesion');
};
export const correo = () => sesion?.correo || '';

// ---------- Sesión ----------
const base64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function entrar() {
  const secreto = base64(crypto.getRandomValues(new Uint8Array(48)));
  localStorage.setItem('km-secreto', JSON.stringify(secreto));
  const huella = base64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secreto))));
  location.assign(`${SUPABASE}/auth/v1/authorize?${new URLSearchParams({
    provider: 'google', redirect_to: location.origin + location.pathname, code_challenge: huella, code_challenge_method: 's256',
    prompt: 'select_account',   // para poder cambiar de cuenta
  })}`);
}

async function pedirSesion(tipo, cuerpo) {
  const res = await fetch(`${SUPABASE}/auth/v1/token?grant_type=${tipo}`, {
    method: 'POST', headers: { apikey: CLAVE, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo),
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(d.error_description || d.msg || 'No se pudo iniciar sesión'), { estado: res.status });
  recordar({ token: d.access_token, renovar: d.refresh_token, vence: Date.now() + d.expires_in * 1000, correo: d.user?.email });
}

// Al volver de Google la dirección trae un código: se cambia por la sesión.
export async function volverDeGoogle() {
  const q = new URLSearchParams(location.search);
  const codigo = q.get('code'), error = q.get('error_description');
  if (!codigo && !error) return false;
  history.replaceState(null, '', location.pathname);
  const secreto = leerLocal('km-secreto');
  localStorage.removeItem('km-secreto');
  if (error) throw new Error(error);
  if (!secreto) return false;
  await pedirSesion('pkce', { auth_code: codigo, code_verifier: secreto });
  return true;
}

async function token() {
  if (!sesion) throw new Error('Primero inicia sesión');
  if (Date.now() > sesion.vence - 60000) {
    try {
      await pedirSesion('refresh_token', { refresh_token: sesion.renovar });
    } catch (e) {
      if (e.estado >= 400 && e.estado < 500) recordar(null);
      throw e;
    }
  }
  return sesion.token;
}

export function salir() { recordar(null); }
// Para la conexión en vivo entre los equipos de una misma cuenta (remoto-red.js).
export const enVivo = () => ({ url: SUPABASE.replace(/^http/, 'ws'), clave: CLAVE, ficha: token });

// ---------- Datos ----------
export async function api(ruta, { cuerpo, headers, method = cuerpo ? 'POST' : 'GET' } = {}) {
  const res = await fetch(`${SUPABASE}/rest/v1/${ruta}`, {
    method,
    headers: { apikey: CLAVE, authorization: `Bearer ${await token()}`, 'content-type': 'application/json', ...headers },
    body: cuerpo && JSON.stringify(cuerpo),
  });
  const texto = await res.text();
  const d = texto ? JSON.parse(texto) : null;
  if (!res.ok) throw Object.assign(new Error(d?.code === '23505' ? 'Esa canción ya está en el catálogo' : d?.message || `Error ${res.status}`), { estado: res.status });
  return d;
}

// Manda un aviso en vivo por un canal de Keynonia (los mismos que escucha la app, sin guardar nada).
export async function difundir(canal, evento, carga) {
  const res = await fetch(`${SUPABASE}/realtime/v1/api/broadcast`, {
    method: 'POST',
    headers: { apikey: CLAVE, authorization: `Bearer ${await token()}`, 'content-type': 'application/json' },
    body: JSON.stringify({ messages: [{ topic: canal, event: evento, payload: carga }] }),
  });
  if (!res.ok) throw new Error(`Error ${res.status}`);
}

// Función de Keynonia que entrega la dirección de subida a Drive (copia de respaldo).
export async function llamarDrive(cuerpo) {
  const res = await fetch(`${SUPABASE}/functions/v1/multipista-drive`, {
    method: 'POST', headers: { apikey: CLAVE, authorization: `Bearer ${await token()}`, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo),
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || `Error ${res.status}`);
  return d;
}

// Quién es, según su propia sesión (para anotar quién creó algo).
export async function usuarioId() {
  const medio = (await token()).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(atob(medio)).sub;
}

// Las carátulas de Keynonia son públicas; solo la cuenta maestra puede subir las del catálogo.
export async function subirPortada(imagen) {
  const nombre = `catalogo/${Date.now()}.${imagen.type.split('/')[1] === 'jpeg' ? 'jpg' : imagen.type.split('/')[1]}`;
  const res = await fetch(`${SUPABASE}/storage/v1/object/portadas/${nombre}`, {
    method: 'POST',
    headers: { apikey: CLAVE, authorization: `Bearer ${await token()}`, 'content-type': imagen.type },
    body: imagen,
  });
  if (!res.ok) throw new Error('No se pudo subir la carátula');
  return `${SUPABASE}/storage/v1/object/public/portadas/${nombre}`;
}

export const rol = () => api('rpc/mt_rol', { cuerpo: {} });
export const catalogo = () => api('mt_canciones?select=id,titulo,artista,version,tonalidad,bpm,compas,duracion,portada_key,cancion_id,revisada:datos->>revisada,enviado:datos->>enviadoPor,respaldo:datos->>desdeRespaldo,sync:datos->>borradorDe&order=artista,titulo');
// Lo de cada organización en Keynonia (solo se lee).
// Solo las organizaciones donde esta cuenta es miembro. (La base también deja ver las que uno creó y ya no
// integra: con esas se veía una organización que no correspondía a la cuenta.)
export const organizaciones = async () => (await api(`miembros?select=organizaciones(id,nombre)&user_id=eq.${await usuarioId()}`))
  .map((x) => x.organizaciones).filter(Boolean).sort((a, b) => a.nombre.localeCompare(b.nombre));
const CANCION = 'id,titulo,artista_nombre,tono,bpm,portada_url,origen_cancion_id,artistas(nombre)';
export const misCanciones = (org) => api(`mis_canciones?select=${CANCION}&organizacion_id=eq.${org}&order=titulo`);
export const repertorios = (org) => api(`repertorios?select=id,titulo,fecha,horario,descripcion,enlaces,repertorio_canciones(id,orden,tono_override,escala_override,cantante_id,cantante_miembro_id,mis_canciones(${CANCION},escala))&organizacion_id=eq.${org}&order=fecha.desc.nullslast&limit=30`);
export const cancionesDeRep = (id) => api(`repertorio_canciones?select=orden,tono_override,mis_canciones(${CANCION},escala,compas,datos)&repertorio_id=eq.${id}&order=orden`);
export const miembros = (org) => api(`miembros?select=id,user_id,apodo,tipo,rol,activo,profiles(nombre)&organizacion_id=eq.${org}`);
// Delegados de una organización: personas que usan Multipista sin ser administradoras (tocan faders, transiciones, pad…).
export const delegadosDe = async (org) => (await api(`mt_delegados?select=user_id&organizacion_id=eq.${org}`)).map((x) => x.user_id);
export const ponerDelegado = (org, user, si) => api('rpc/mt_poner_delegado', { cuerpo: { p_org: org, p_user: user, p_si: si } });
// Quitar canciones de «Mis canciones» es cosa de los administradores de la organización, igual que en Keynonia.
export async function esAdminDe(org) {
  const filas = await api(`miembros?select=rol&organizacion_id=eq.${org}&user_id=eq.${await usuarioId()}`);
  return filas.some((x) => x.rol === 'administrador');
}
export const repertoriosDe = async (id) => (await api(`repertorio_canciones?select=id&cancion_id=eq.${id}`)).length;
// Es la misma lista de Keynonia: al quitarla aquí desaparece allá (y de los repertorios que la usan).
export async function eliminarMia(id) {
  const hecho = await api(`mis_canciones?id=eq.${id}&select=id`, { method: 'DELETE', headers: { prefer: 'return=representation' } });
  if (!hecho?.length) throw new Error('Tu cuenta no puede eliminar canciones de esta lista');
}
export const artistas = () => api('artistas?select=id,nombre&order=nombre');

async function archivo(clave, opciones = {}) {
  if (!PORTERO) throw new Error('Falta publicar el portero de archivos');
  const res = await fetch(`${PORTERO}/${clave}`, { ...opciones, headers: { authorization: `Bearer ${await token()}` } });
  if (!res.ok) throw new Error(res.status === 403 ? 'Tu cuenta no tiene permiso' : `No se pudo transferir un archivo (${res.status})`);
  return res;
}
// Descarga un archivo; si se queda trabado (sin recibir nada por un rato) o falla la red, lo reintenta en vez de quedar esperando para siempre.
export const SIN_NOVEDAD = 25000;
export async function bajarArchivo(clave, { sinNovedad = SIN_NOVEDAD, intentos = 4 } = {}) {
  let ultimo;
  for (let i = 1; i <= intentos; i++) {
    const control = new AbortController();
    let reloj;
    const vigilar = () => { clearTimeout(reloj); reloj = setTimeout(() => control.abort(), sinNovedad); };
    try {
      vigilar();
      const res = await archivo(clave, { signal: control.signal });
      const trozos = [], lector = res.body.getReader();
      for (;;) {
        const { done, value } = await lector.read();
        if (done) break;
        trozos.push(value);
        vigilar();
      }
      return new Blob(trozos, { type: res.headers.get('content-type') || '' });
    } catch (e) {
      ultimo = e;
      if (/permiso|Falta publicar|iniciar sesión/.test(String(e.message))) throw e;   // reintentar no arregla esto
      await new Promise((ok) => setTimeout(ok, 400 * i));
    } finally { clearTimeout(reloj); }
  }
  throw new Error(`No se pudo bajar un archivo (${ultimo?.name === 'AbortError' ? 'se quedó trabado' : ultimo?.message || 'sin red'})`);
}
// ---------- Tonos preparados de antemano ----------
// Una lista por canción (solo los tonos hechos con el audio actual). Si la función no existe aún, falla la red o la canción
// no es del catálogo, queda vacía y Multipista calcula el tono en el equipo, como siempre. Nunca bloquea nada.
const tonosDeCancion = new Map();   // id → { hasta, tonos: Map('pista|semitonos' → clave) }
async function tonosListos(id) {
  const hay = tonosDeCancion.get(id);
  if (hay && hay.hasta > Date.now()) return hay.tonos;
  let tonos = new Map(), vida = 2 * 60000;   // si falló, se vuelve a preguntar pronto
  try {
    const filas = await api('rpc/mt_tonos_listos', { cuerpo: { p_cancion: id } });
    tonos = new Map((filas || []).map((f) => [`${f.pista}|${f.semitonos}`, f.clave]));
    vida = 10 * 60000;
  } catch { /* se calcula en el equipo */ }
  tonosDeCancion.set(id, { hasta: Date.now() + vida, tonos });
  return tonos;
}
// Si la copia de este equipo tiene otros códigos de pista que el catálogo (es la de quien la creó), se traducen.
const paresDeCancion = new Map();   // id → { hasta, pares }
async function codigoDeCatalogo(cancion, pistaId) {
  let hay = paresDeCancion.get(cancion.id);
  if (!hay || hay.hasta < Date.now()) {
    const pares = (async () => {
      const [fila] = await api(`mt_canciones?select=tracks:datos->tracks&id=eq.${cancion.id}`);
      return emparejar(cancion.tracks, fila?.tracks || []);
    })();
    hay = { hasta: Date.now() + 2 * 60000, pares };
    paresDeCancion.set(cancion.id, hay);
  }
  try { return (await hay.pares)?.get(pistaId) || null; } catch { return null; }
}
export async function tonoPreparado(cancion, pistaId, semitonos) {
  if (!cancion?.id || !pistaId || !semitonos || !navigator.onLine) return null;
  const tonos = await tonosListos(cancion.id);
  if (!tonos.size) return null;
  let clave = tonos.get(`${pistaId}|${semitonos}`);
  if (!clave) {
    const otro = await codigoDeCatalogo(cancion, pistaId);
    clave = otro && tonos.get(`${otro}|${semitonos}`);
  }
  if (!clave) return null;
  try { return await conCupo(() => bajarArchivo(clave, { intentos: 2 })); } catch { return null; }
}

// A lo más unas pocas descargas a la vez: con 20 o más pistas juntas se pelean entre sí y todas van lentas.
const SIMULTANEAS = 8;
let libresBajada = SIMULTANEAS;
const esperaBajada = [];
async function conCupo(trabajo) {
  while (!libresBajada) await new Promise((ok) => esperaBajada.push(ok));
  libresBajada--;
  try { return await trabajo(); } finally { libresBajada++; esperaBajada.shift()?.(); }
}

// ---------- Subir (solo la cuenta maestra) ----------
// La canción la cargó otra cuenta en este mismo equipo: no es de la cuenta maestra, así que pasa por revisión.
export const deOtraCuenta = (c) => {
  const quien = String(c.derechos?.correo || '').trim().toLowerCase();
  return quien && quien !== String(correo() || '').trim().toLowerCase() ? c.derechos.correo : null;
};
// ¿Queda aprobada al subir? A mano, sí. Sola: se respeta lo que ya se decidió, y todo lo nuevo queda por revisar.
export const quedaAprobada = (previa, aMano) => !!aMano || (!!previa && String(previa.datos.revisada) !== 'false');

// Devuelve 'subida', 'revisar' (quedó esperando «Autorizar»), 'pendiente' (ya autorizada: sus cambios no suben solos,
// se preguntan al salir) o 'dejar' (no se tocó nada).
export async function subir(c, motor, avance, { aMano = false } = {}) {
  const sin = faltan(c);
  if (sin.length) throw new Error(`Falta: ${sin.join(', ')}`);
  if (c.arreglo?.length) throw new Error('Tiene partes repetidas solo para este equipo');
  if (await rol() !== 'admin') throw new Error('Solo la cuenta maestra puede subir al catálogo');

  const lista = await catalogo();
  const repetida = lista.find((x) => x.id !== c.id
    && plano(`${x.titulo}|${x.artista}|${x.version}`) === plano(`${c.titulo.trim()}|${c.artista.trim()}|${c.version || ''}`));
  if (repetida) throw new Error('Esa canción ya está en el catálogo');

  // Se enlaza con el artista y la canción de Keynonia, si existen con ese nombre.
  const artista = (await artistas()).find((a) => plano(a.nombre) === plano(c.artista.trim()));
  const hermanas = artista ? await api(`canciones?select=id,titulo&artista_id=eq.${artista.id}`) : [];
  const acordes = hermanas.find((x) => plano(x.titulo) === plano(c.titulo.trim()));

  // Si los audios ya están arriba, solo se actualiza la ficha.
  const [previa] = await api(`mt_canciones?select=datos,duracion&id=eq.${c.id}`);
  const autor = deOtraCuenta(c);
  // De otra cuenta, si ya llegó por el respaldo no se pisa; y lo que se decidió no autorizar no vuelve solo.
  if (!aMano && ((autor && previa && !c.firmaSubida) || (!previa && c.firmaSubida))) return 'dejar';
  const aprobada = quedaAprobada(previa, aMano);
  if (!aMano && aprobada) return 'pendiente';
  const arriba = new Map((previa?.datos.tracks || []).map((t) => [t.id, t]));
  const yaSubidos = c.tracks.every((t) => arriba.has(t.id));
  let audios, duracion;
  if (yaSubidos) {
    audios = c.tracks.map((t) => ({ size: arriba.get(t.id).bytes }));
    duracion = Number(previa.duracion);
  } else {
    if (!puedeComprimir()) throw new Error('Este navegador no puede comprimir audio; usa Chrome o Edge');
    audios = [];
    duracion = 0;
    for (const [i, t] of c.tracks.entries()) {
      avance(`Comprimiendo ${i + 1} de ${c.tracks.length}`);
      const a = await motor.decodificar(t);      // de a una, para no llenar la memoria
      duracion = Math.max(duracion, a.duration);
      audios.push(await comprimir(a));
    }
  }

  // Lo que solo importa en este equipo no viaja.
  const { nube, porEnviar, fichaLista, porSincronizar, firmaKeynonia, firmaSubida, kids, plan, arreglo, ...limpia } = sinOpciones(c);
  const { fila, archivos } = ficha({ ...limpia, artista_id: c.artista_id || artista?.id, cancion_id: c.cancion_id || acordes?.id }, audios, duracion);
  // A mano queda como la versión oficial: los faders en 0 dB, sonando igual (en una copia, sin tocar la de este equipo).
  if (aMano) fila.datos = normalizar(JSON.parse(JSON.stringify(fila.datos)));
  for (const k of ['tonoPedido', 'fueraSetList', 'aMano', 'guardarEn', 'respaldoSeguro']) delete fila.datos[k];   // cosas de este equipo
  if (aMano && previa) { if (previa.datos.tono === undefined) delete fila.datos.tono; else fila.datos.tono = previa.datos.tono; }
  if (fila.datos.slides === undefined && previa?.datos.slides) fila.datos.slides = previa.datos.slides;   // marcas llevadas al catálogo desde otra copia
  delete fila.datos.slidesCat;
  fila.datos.revisada = aprobada;
  // Quién la envió y de qué borrador viene se conservan; en una nueva de otra cuenta, se anota.
  for (const k of ['enviadoPor', 'desdeRespaldo', 'borradorDe']) if (previa?.datos[k] !== undefined) fila.datos[k] = previa.datos[k];
  if (autor && !fila.datos.enviadoPor) fila.datos.enviadoPor = autor;
  const porSubir = archivos.filter((a) => !yaSubidos || a.clave.includes('/portada.'));
  for (const [i, a] of porSubir.entries()) {
    avance(`Subiendo ${i + 1} de ${porSubir.length}`);
    // Un corte de red no debe botar toda la subida: cada archivo se intenta hasta 4 veces.
    for (let intento = 1; ; intento++) {
      try { await archivo(a.clave, { method: 'PUT', body: a.blob }); break; } catch (e) {
        if (intento === 4) throw e;
        await new Promise((ok) => setTimeout(ok, 3000 * intento));
      }
    }
  }
  await api('mt_canciones?on_conflict=id', { cuerpo: fila, headers: { prefer: 'resolution=merge-duplicates' } });
  return aprobada ? 'subida' : 'revisar';
}

// ---------- Borradores de quien envía una canción ----------
// Lo último que esa persona guardó de su canción (marcas, tempo, mezcla…; sin audio). La cuenta maestra los ve todos;
// los suyos propios no cuentan: aquí se busca lo de quien la envió.
export const borradorDe = async (id) => (await api(`mt_borradores?select=titulo,artista,datos,actualizado&id=eq.${id}&user_id=neq.${await usuarioId()}&order=actualizado.desc&limit=1`))[0] || null;
export const borradoresDe = async (ids) => (ids.length ? api(`mt_borradores?select=id,actualizado&id=in.(${ids.join(',')})&user_id=neq.${await usuarioId()}&order=actualizado.desc`) : []);

// Pone lo último del borrador sobre una fila del catálogo: marcas, tempo, mezcla… Los audios, quién la envió y si está
// aprobada no se tocan. Las pistas solo reciben sus datos (canal, nombre…): una pista nueva que no está en el respaldo no se inventa.
const LOCALES_BORRADOR = ['id', 'orden', 'portada', 'tracks', 'aMano', 'sinAudios', 'temporal', 'nube', 'porEnviar', 'fichaLista', 'porSincronizar', 'firmaKeynonia',
  'firmaSubida', 'kids', 'plan', 'arreglo', 'keynonia', 'marcasDe', 'tono', 'tonoPedido', 'seguir', 'cruce', 'revisada', 'enviadoPor', 'desdeRespaldo', 'borradorDe',
  'derechos', 'duracion', 'artista_id', 'cancion_id', 'etiquetas', 'respaldoSeguro', 'fueraSetList', 'guardarEn', 'firmaCatalogo', ...CAMPOS_REP];
export function aplicarBorrador(fila, borrador) {
  const cfg = traducir(borrador.datos || {}, fila.datos.tracks);
  const cols = {};
  if (/^[A-G][b#]?m?$/.test(cfg.tonalidad || '')) cols.tonalidad = cfg.tonalidad;
  if (cfg.bpm >= 20 && cfg.bpm <= 400) cols.bpm = Number(cfg.bpm);
  if (Number.isInteger(cfg.compas) && cfg.compas >= 2 && cfg.compas <= 12) cols.compas = cfg.compas;
  if (typeof cfg.version === 'string') cols.version = cfg.version.trim().slice(0, 80);
  const datos = { ...fila.datos };
  for (const [k, v] of Object.entries(cfg)) if (!LOCALES_BORRADOR.includes(k) && !['titulo', 'artista', 'version', 'tonalidad', 'bpm', 'compas'].includes(k)) datos[k] = v;
  const porId = new Map((cfg.tracks || []).map((t) => [t.id, t]));
  datos.tracks = (fila.datos.tracks || []).map((t) => {
    const { id: _i, clave: _c, bytes: _b, blob: _bl, ...nuevo } = porId.get(t.id) || {};
    const antes = { ...t };
    if (porId.has(t.id)) delete antes.base;   // su fader y su base van juntos
    return { ...antes, ...nuevo, id: t.id, clave: t.clave, bytes: t.bytes };
  });
  if ((cfg.mix || 'ajusteVol' in cfg) && !('baseVol' in cfg)) delete datos.baseVol;
  limpiarBases(datos);
  datos.borradorDe = borrador.actualizado;
  return { ...cols, datos };
}

// La cuenta maestra pide lo último que guardó quien envió la canción, mientras sigue por revisar.
export async function traerBorrador(id) {
  if (await rol() !== 'admin') throw new Error('Solo la cuenta maestra puede hacerlo');
  const [fila] = await api(`mt_canciones?select=datos&id=eq.${id}`);
  if (!fila) throw new Error('Esa canción ya no está en el catálogo');
  if (String(fila.datos.revisada) !== 'false') throw new Error('Esa canción ya está autorizada');
  const borrador = await borradorDe(id);
  if (!borrador) throw new Error('Quien la envió todavía no guardó cambios');
  await api(`mt_canciones?id=eq.${id}`, { method: 'PATCH', cuerpo: aplicarBorrador(fila, borrador) });
  return borrador.actualizado;
}

// Autorizar: la mezcla que quedó pasa a ser el «0 dB» de todos (faders en cero, sonando igual).
export async function aprobar(id) {
  const [fila] = await api(`mt_canciones?select=datos&id=eq.${id}`);
  const datos = fila && normalizar(JSON.parse(JSON.stringify(fila.datos)));
  const hecho = fila && await api(`mt_canciones?id=eq.${id}&select=id`, { method: 'PATCH', headers: { prefer: 'return=representation' }, cuerpo: { datos: { ...datos, revisada: true } } });
  if (!hecho?.length) throw new Error('No se pudo aprobar');
}

// ---------- Recibidas (solo la cuenta maestra) ----------
// Lo que otras personas guardaron «en la nube» llega a tu Drive como un .zip. Aquí se trae al catálogo como «por revisar»
// (solo tú lo ves) y, cuando lo apruebas, queda para todos. El .zip pasa a la carpeta «Recibidas» de tu Drive.
export const pendientesDrive = async () => (await llamarDrive({ accion: 'pendientes' })).archivos;

async function subirArchivo(clave, blob) {
  // Un corte de red no debe botar todo: cada archivo se intenta hasta 4 veces.
  for (let intento = 1; ; intento++) {
    try { return await archivo(clave, { method: 'PUT', body: blob }); } catch (e) {
      if (intento === 4) throw e;
      await new Promise((ok) => setTimeout(ok, 3000 * intento));
    }
  }
}

// Si el respaldo no trae carátula, se busca la de la misma canción (mismo artista y título) en Keynonia.
// Si Keynonia no la tiene o no responde, se usa una provisoria: la canción igual queda disponible para revisar.
async function portadaDeKeynonia(titulo, artista) {
  try {
    const a = (await artistas()).find((x) => plano(x.nombre) === plano(artista));
    if (a) {
      const c = (await api(`canciones?select=titulo,portada_url&artista_id=eq.${a.id}`)).find((x) => plano(x.titulo) === plano(titulo) && x.portada_url);
      if (c) {
        const r = await fetch(c.portada_url);
        const blob = r.ok ? await r.blob() : null;
        if (blob && /^image\/(jpeg|png|webp)$/.test(blob.type) && blob.size > 0 && blob.size < 20 * 1024 * 1024) return blob;
      }
    }
  } catch { /* sin portada de Keynonia: se usa la provisoria */ }
  return portadaPorDefecto(titulo, artista);
}

export async function recibir(item, avance) {
  if (await rol() !== 'admin') throw new Error('Solo la cuenta maestra puede revisar lo recibido');
  avance('Bajando de Drive');
  const res = await fetch(`${SUPABASE}/functions/v1/multipista-drive`, {
    method: 'POST', headers: { apikey: CLAVE, authorization: `Bearer ${await token()}`, 'content-type': 'application/json' },
    body: JSON.stringify({ accion: 'bajar', id: item.id }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `No se pudo bajar (${res.status})`);
  const entradas = await leerZip(await res.blob());
  // Lo que otra persona guardó «en la nube» trae su ficha; el respaldo automático trae el proyecto completo.
  const esRespaldo = !entradas.some((e) => e.nombre === 'ficha.json') && entradas.some((e) => e.nombre === 'proyecto.json');
  const { fila, archivos } = esRespaldo ? await armarDesdeRespaldo(entradas, item.de, { portadaDe: portadaDeKeynonia }) : await armarDesdeZip(entradas, item.de);
  if (esRespaldo) {
    // Los audios son los del respaldo, pero las marcas y la mezcla son lo último que esa persona guardó (si lo hay).
    const borrador = await borradorDe(fila.id).catch(() => null);
    if (borrador) {
      const { datos, ...cols } = aplicarBorrador(fila, borrador);
      Object.assign(fila, cols, { datos: { ...fila.datos, ...datos } });
    }
  }

  const lista = await catalogo();
  const clave = plano(`${fila.titulo}|${fila.artista}|${fila.version}`);
  const previa = lista.find((x) => x.id === fila.id);
  const igual = lista.find((x) => plano(`${x.titulo}|${x.artista}|${x.version}`) === clave);
  // Una canción ya aprobada (o la misma en otra fila) no se pisa. Si sigue «por revisar», la nueva versión la reemplaza.
  const reemplaza = previa && previa.revisada === 'false' && (!igual || igual.id === previa.id);
  if ((previa || igual) && !reemplaza) {
    await llamarDrive({ accion: 'archivar', id: item.id, md5: item.md5 });
    return { estado: 'repetida', titulo: fila.titulo };
  }

  // Se enlaza con el artista y la canción de Keynonia por nombre, no por lo que traiga el zip.
  const artista = (await artistas()).find((a) => plano(a.nombre) === plano(fila.artista));
  if (artista) {
    fila.artista_id = artista.id;
    const hermanas = await api(`canciones?select=id,titulo&artista_id=eq.${artista.id}`);
    fila.cancion_id = hermanas.find((x) => plano(x.titulo) === plano(fila.titulo))?.id || null;
  }

  try {
    for (const [i, a] of archivos.entries()) {
      avance(`Subiendo ${i + 1} de ${archivos.length}`);
      await subirArchivo(a.clave, a.blob);
    }
    await api('mt_canciones?on_conflict=id', { cuerpo: fila, headers: { prefer: 'resolution=merge-duplicates' } });
  } catch (e) {
    if (!previa) for (const a of archivos) await archivo(a.clave, { method: 'DELETE' }).catch(() => {});   // no dejar archivos sueltos
    throw e;
  }
  await llamarDrive({ accion: 'archivar', id: item.id, md5: item.md5 });
  return { estado: 'traida', titulo: fila.titulo, respaldo: esRespaldo };
}

// Quita del catálogo una canción que sigue «por revisar» (nunca una ya aprobada).
export async function descartar(id) {
  const [fila] = await api(`mt_canciones?select=datos,portada_key&id=eq.${id}`);
  if (!fila) return;
  if (String(fila.datos.revisada) !== 'false') throw new Error('Solo se descartan las canciones por revisar');
  for (const clave of [fila.portada_key, ...(fila.datos.tracks || []).map((t) => t.clave)]) {
    await archivo(clave, { method: 'DELETE' }).catch(() => {});
  }
  await api(`mt_canciones?id=eq.${id}`, { method: 'DELETE' });
}

// ---------- Descargar ----------
// Los audios quedan cifrados en este equipo y la canción funciona sin internet.
export async function descargar(id, orden, avance) {
  const [fila] = await api(`mt_canciones?select=*&id=eq.${id}`);
  if (!fila) throw new Error('Esa canción ya no está en el catálogo');
  const total = fila.datos.tracks.length;
  let hechas = 0;
  avance(`Descargando 0 de ${total}`, 0, total);
  const c = await cancionDe(fila, async (clave) => {
    const blob = await conCupo(() => bajarArchivo(clave));
    if (!clave.endsWith('.ogg')) return blob;
    const cerrado = await cerrar(blob);
    avance(`Descargando ${++hechas} de ${total}`, hechas, total);
    return cerrado;
  }, orden);
  return anotarHeredadas({ ...c, nube: true });
}
