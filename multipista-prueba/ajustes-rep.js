// El volumen del pad y «Volumen parejo» del repertorio: el que lo prepara los deja listos y todo el equipo los recibe.
// Sin repertorio, o si el repertorio no tiene nada guardado, vale lo de este equipo; y lo del repertorio nunca lo pisa.
const TABLA = 'mt_repertorio_ajustes';
const AJUSTE = 'ajustes-rep';

export const limpiarAjustes = (d) => {
  const o = {};
  if (typeof d?.padVol === 'number' && d.padVol >= 0 && d.padVol <= 2) o.padVol = d.padVol;
  if (typeof d?.parejo === 'boolean') o.parejo = d.parejo;
  return o;
};
// La tabla todavía no está creada: todo sigue como antes, sin avisos.
export const sinTablaAjustes = (e) => e?.estado === 404 || /schema cache|does not exist/i.test(e?.message || '');

// equipo: { leer(): lo de este equipo · guardar(valores): dejarlo en este equipo · poner(valores): lo que se oye y se ve }.
// ocupado(): suena música o el pad, o se está moviendo el fader; en ese momento no se cambia nada.
export function crearAjustesRep({ api, datos, repertorio, equipo, enLinea, ocupado = () => false, espera = 700 }) {
  let guardados = {};       // repertorio → lo último que se supo de la nube (así al abrir sin internet también llega)
  let pend = {};            // repertorio → { o, modo }: lo que falta subir (sobrevive a cerrar sin internet)
  const propio = {};        // repertorio → { o, visto }: sin permiso, queda solo aquí hasta que el equipo cambie lo suyo
  let iniciado = false, sinTabla = false, subiendo = null, reloj = 0;
  const persistir = () => datos.guardarAjuste(AJUSTE, { v: 1, pend, guardados });
  const efectivo = () => {
    const rid = repertorio()?.id;
    return { ...equipo.leer(), ...(rid && !sinTabla ? { ...guardados[rid], ...propio[rid]?.o, ...pend[rid]?.o } : {}) };
  };
  function aplicar() { if (iniciado && !ocupado()) equipo.poner(efectivo()); }
  function programar() { clearTimeout(reloj); reloj = setTimeout(() => subir().catch(() => {}), espera); }

  function faltaTabla() {
    sinTabla = true;
    const x = pend[repertorio()?.id];
    if (x && !x.modo) equipo.guardar(x.o);
    pend = {};
    return persistir();
  }

  function subir() { return (subiendo ||= subirTodo().finally(() => { subiendo = null; })); }
  async function subirTodo() {
    if (!iniciado || !enLinea()) return;
    for (const [rid, x] of Object.entries(pend)) {
      try {
        await api(`${TABLA}?on_conflict=repertorio_id`, { cuerpo: { repertorio_id: rid, datos: x.o },
          headers: { prefer: `resolution=${x.modo ? 'ignore' : 'merge'}-duplicates,return=minimal` } });
        if (!x.modo) guardados[rid] = x.o;
      } catch (e) {
        if (sinTablaAjustes(e)) return faltaTabla();
        if (![400, 403, 409, 422].includes(e.estado)) throw e;   // sin red o sin sesión: se reintenta
        if (e.estado === 403 && !x.modo) {
          propio[rid] = { o: x.o, visto: JSON.stringify(guardados[rid] || {}) };
          if (!Object.keys(guardados[rid] || {}).length) equipo.guardar(x.o);   // el repertorio no tiene nada: es de este equipo
        }
      }
      if (pend[rid] === x) delete pend[rid];   // si se cambió de nuevo mientras subía, queda para la próxima
      await persistir();
    }
    if (Object.keys(pend).length) programar();
  }

  async function traer() {
    const rid = repertorio()?.id;
    if (!iniciado || !rid || !enLinea()) return;
    let filas;
    try { filas = await api(`${TABLA}?select=datos&repertorio_id=eq.${rid}`); } catch (e) {
      if (sinTablaAjustes(e)) await faltaTabla();
      return;
    }
    sinTabla = false;
    const d = limpiarAjustes(filas?.[0]?.datos);
    if (propio[rid] && JSON.stringify(d) !== propio[rid].visto) delete propio[rid];
    guardados[rid] = d;
    await persistir();
  }

  async function ponerAlDia() {
    await subir().catch(() => {});
    await traer().catch(() => {});
    aplicar();
  }

  return {
    async iniciar() {
      const g = await datos.leerAjuste(AJUSTE).catch(() => null);
      pend = g?.pend || {};
      guardados = g?.guardados || {};
      iniciado = true;
    },
    // La persona cambió algo. Dice si lo toma el repertorio (si no, va a los ajustes de este equipo).
    cambiar(campo, valor) {
      const rid = repertorio()?.id;
      if (!iniciado || !rid || sinTabla) return false;
      pend[rid] = { o: { ...limpiarAjustes(efectivo()), [campo]: valor } };
      persistir();
      programar();
      return true;
    },
    // Lo que ya está puesto aquí pasa al repertorio recién creado (o al que no tenía nada).
    sembrar() {
      const rid = repertorio()?.id;
      if (!iniciado || !rid || sinTabla || pend[rid]) return;
      pend[rid] = { o: limpiarAjustes(equipo.leer()), modo: 'falta' };
      persistir();
      programar();
    },
    aplicar, subir, traer, ponerAlDia,
    pendientes: () => Object.keys(pend).length,
  };
}

// Al duplicar un repertorio, la copia sale con los mismos ajustes.
export async function copiarAjustes(api, de, a) {
  const [f] = await api(`${TABLA}?select=datos&repertorio_id=eq.${de}`) || [];
  if (f) await api(TABLA, { cuerpo: { repertorio_id: a, datos: f.datos }, headers: { prefer: 'return=minimal' } });
}
