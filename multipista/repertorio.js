// Los repertorios se guardan donde mismo los guarda Keynonia (y con las mismas reglas).
import { api, usuarioId } from './nube.js';
import * as keynonia from './keynonia.js';

const devolver = { prefer: 'return=representation' };
const escribir = async (ruta, method, cuerpo) => {
  const filas = await api(ruta, { method, headers: devolver, cuerpo });
  if (!filas?.length) throw new Error('Keynonia no dejó guardar');
  return filas[0];
};

export const delDia = (org, fecha) => api(`repertorios?select=id,titulo&organizacion_id=eq.${org}&fecha=eq.${fecha}`);

export async function crear(org, { titulo, fecha, horario, descripcion }) {
  const { id } = await escribir('repertorios?select=id', 'POST', {
    organizacion_id: org, titulo, fecha: fecha || null, horario: horario || null,
    descripcion: descripcion || null, creado_por: await usuarioId(),
  });
  return id;
}

export const copiaDeOrg = async (org, cancionId) =>
  (await api(`mis_canciones?select=id,datos&organizacion_id=eq.${org}&origen_cancion_id=eq.${cancionId}&limit=1`))[0] || null;

// Como «Agregar a mis canciones» de Keynonia: si la iglesia no la tiene, se copia del catálogo.
async function asegurarCopia(org, cancionId) {
  const ya = await copiaDeOrg(org, cancionId);
  if (ya) return ya.id;
  const o = await keynonia.completa(cancionId);
  const { id } = await escribir('mis_canciones?select=id', 'POST', {
    organizacion_id: org, origen_cancion_id: o.id, agregada_por: await usuarioId(),
    titulo: o.titulo, artista_id: o.artista_id, tono: o.tono, escala: o.escala,
    bpm: o.bpm, compas: o.compas, portada_url: o.portada_url, datos: o.datos,
  });
  await api('rpc/incrementar_descargas', { cuerpo: { cancion_id: cancionId } }).catch(() => {});
  return id;
}

export const filas = (repId) => api(`repertorio_canciones?select=id,cancion_id,orden,tono_override,cantante_miembro_id,datos_override&repertorio_id=eq.${repId}&order=orden`);

// lista: [{ cancionId (del catálogo), miId (copia de la iglesia), tono }] en el orden de aquí. Sin `tono`, no se toca. `mias`: lo que esta app puso antes;
// solo eso se puede quitar, así lo que alguien agregó desde Keynonia no se toca.
export async function sincronizar(org, repId, lista, mias = []) {
  const hay = await filas(repId);
  const puestas = [], usadas = new Set();
  // El tono de una canción con cantante solo lo cambia esa persona o el administrador.
  let yo;
  const puedeTono = async (fila) => {
    if (!fila.cantante_miembro_id) return true;
    yo ||= (await api(`miembros?select=id,rol&organizacion_id=eq.${org}&user_id=eq.${await usuarioId()}`))[0] || {};
    return yo.rol === 'administrador' || yo.id === fila.cantante_miembro_id;
  };
  for (const [orden, x] of lista.entries()) {
    const cancion = x.miId || await asegurarCopia(org, x.cancionId);
    puestas.push(cancion);
    const fila = hay.find((f) => f.cancion_id === cancion && !usadas.has(f.id));
    if (!fila) {
      await escribir('repertorio_canciones?select=id', 'POST', { repertorio_id: repId, cancion_id: cancion, orden, tono_override: x.tono ?? null });
      continue;
    }
    usadas.add(fila.id);
    const cambios = {};
    if (fila.orden !== orden) cambios.orden = orden;
    if (x.tono !== undefined && fila.tono_override !== x.tono && await puedeTono(fila)) cambios.tono_override = x.tono;
    if (Object.keys(cambios).length) await escribir(`repertorio_canciones?id=eq.${fila.id}&select=id`, 'PATCH', cambios);
  }
  for (const fila of hay) {
    if (mias.includes(fila.cancion_id) && !puestas.includes(fila.cancion_id)) {
      await escribir(`repertorio_canciones?id=eq.${fila.id}&select=id`, 'DELETE');
    }
  }
  return puestas;
}

// «Solo este repertorio»: el mismo lugar donde lo guarda Keynonia.
export const guardarSoloAqui = (filaId, secciones) =>
  escribir(`repertorio_canciones?id=eq.${filaId}&select=id`, 'PATCH', { datos_override: { secciones } });
export const guardarCopia = (id, datos) => escribir(`mis_canciones?id=eq.${id}&select=id`, 'PATCH', { datos });

// Al cambiar de cantante se limpia el tono: cada persona tiene el suyo, y la base pone el que esa tenga guardado.
export const asignarCantante = (filaId, miembro) => escribir(
  `repertorio_canciones?id=eq.${filaId}&select=tono_override,escala_override,cantante_id,cantante_miembro_id`, 'PATCH',
  { cantante_id: miembro?.user_id || null, cantante_miembro_id: miembro?.id || null, tono_override: null, escala_override: null });

// Sin `tono` se olvida el de esa persona para esa canción, como el «—» de Keynonia.
export async function tonoDeCantante(filaId, miembro, cancionId, tono, escala) {
  if (!tono) await api(`tonos_preferidos?user_id=eq.${miembro.user_id}&cancion_id=eq.${cancionId}`, { method: 'DELETE' });
  return escribir(`repertorio_canciones?id=eq.${filaId}&select=tono_override,escala_override,cantante_id,cantante_miembro_id`, 'PATCH',
    { cantante_id: miembro.user_id, tono_override: tono, escala_override: tono ? escala : null });
}

// Saca una canción del repertorio (solo su fila: la canción sigue existiendo en Keynonia).
export const quitar = (repId, cancionId) => escribir(`repertorio_canciones?repertorio_id=eq.${repId}&cancion_id=eq.${cancionId}&select=id`, 'DELETE');
