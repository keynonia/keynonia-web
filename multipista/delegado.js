// Quién puede mandar los cambios de sección, igual que en Keynonia: el administrador y, además,
// la persona delegada (organizaciones.midi_global_delegado_id). Delegar suma a alguien; no le
// quita nada al administrador.
import * as nube from './nube.js';

let estado = { org: null, id: null, nombre: '', soy: false, admin: false, cargado: false };

// Lee de la nube el delegado y el rol propio en esa organización. Sin internet o sin sesión, deja el último dato.
export async function cargarDelegado(org) {
  if (!org || !nube.correo()) return estado;
  try {
    const yo = await nube.usuarioId();
    const [fila] = await nube.api(`organizaciones?select=midi_global_delegado_id&id=eq.${org}`);
    const [mio] = await nube.api(`miembros?select=rol&organizacion_id=eq.${org}&user_id=eq.${yo}`);
    const id = fila?.midi_global_delegado_id || null;
    let nombre = '';
    if (id) nombre = (await nube.api(`profiles?select=nombre&id=eq.${id}`))[0]?.nombre || '';
    estado = { org, id, nombre, soy: !!id && id === yo, admin: mio?.rol === 'administrador', cargado: true };
  } catch { /* sin internet: se queda con lo último que se supo */ }
  return estado;
}

export const delegado = () => estado;
export const hayDelegado = () => !!estado.id;
export const puedeMandar = () => estado.admin || estado.soy;
export const textoDelegado = () => (!estado.id ? 'Sin delegado' : estado.soy ? 'Tienes el control delegado' : `Delegado: ${estado.nombre || 'otra persona'}`);
