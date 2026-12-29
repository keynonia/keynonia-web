// Cuenta a la iglesia qué repertorio está puesto aquí, para que el proyectero abra, cambie y cierre junto con Multipista.
// Queda guardado en «mt_repertorio_puesto» (una fila por iglesia) y además se avisa por «mt-puesto-<organización>», sin datos:
// quien escucha lee la fila, que solo pueden escribir el administrador o el delegado.
// Cerrar el programa no cierra el repertorio: se cierra cuando se saca del Set List.
const RECIENTE = 12 * 3600e3;   // al partir con un repertorio de antes, no se le quita el lugar a otro que se puso hace poco

export function crearPuesto({ api, difundir, manda, ahora = Date.now, reintento = 3000 }) {
  let hecho = null, cedido = null, mio = null, partio = false, ocupado = false, espera = 0;
  const clave = (e) => (e ? [e.org, e.rep, e.cancion || '', e.filas || ''].join('|') : '');
  const fila = (org) => `mt_repertorio_puesto?organizacion_id=eq.${org}`;
  async function cerrar({ org, rep }) {
    if (!await manda(org)) return;
    await api(`${fila(org)}&repertorio_id=eq.${rep}`, { method: 'PATCH', cuerpo: { abierto: false, cancion_id: null }, headers: { prefer: 'return=minimal' } });
    await difundir(`mt-puesto-${org}`, 'puesto', {});
  }
  async function poner(e) {
    if (!await manda(e.org)) return false;
    await api('mt_repertorio_puesto?on_conflict=organizacion_id', { cuerpo: { organizacion_id: e.org, repertorio_id: e.rep, cancion_id: e.cancion || null, abierto: true }, headers: { prefer: 'resolution=merge-duplicates,return=minimal' } });
    await difundir(`mt-puesto-${e.org}`, 'puesto', {});
    return true;
  }
  // e: { org, rep, cancion (la copia de la iglesia), filas (cambia al agregar, sacar u ordenar) } o null si no hay repertorio.
  async function mirar(e) {
    if (ocupado || ahora() < espera || (partio && clave(e) === hecho)) return;
    if (cedido && cedido === clave(e && { ...e, filas: '' })) return;   // el de otro equipo sigue hasta que aquí se use este
    cedido = null;
    ocupado = true;
    try {
      if (!partio && e) {
        const [otra] = await api(`${fila(e.org)}&select=repertorio_id,abierto,actualizado`);
        if (otra?.abierto && otra.repertorio_id !== e.rep && ahora() - Date.parse(otra.actualizado) < RECIENTE) { partio = true; cedido = clave({ ...e, filas: '' }); return; }
      }
      if (mio && (!e || e.org !== mio.org)) { await cerrar(mio); mio = null; }
      if (e && await poner(e)) mio = { org: e.org, rep: e.rep };
      partio = true;
      hecho = clave(e);
    } catch { espera = ahora() + reintento; }   // sin internet: se intenta de nuevo, siempre con lo último
    finally { ocupado = false; }
  }
  // Al cerrarse solo uno pasado, se avisa aunque este equipo recién haya partido. Solo cierra ese: si hay otro puesto, no lo toca.
  mirar.cerrar = async (r) => { await cerrar(r); if (mio?.rep === r.rep) mio = null; };
  return mirar;
}
