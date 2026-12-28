// Lo que pasa entre una canción y la siguiente (pasar sola, transición cruzada, platillos finales y pad al finalizar)
// es del repertorio, no de la canción: se guarda en la nube por repertorio y todo el equipo lo ve igual.
// Mientras el repertorio está puesto, cada canción lleva sus opciones en estos campos; al cerrarlo se le quitan.
// Sin repertorio, valen solo en este Set List y en este equipo.
export const CAMPOS_REP = ['seguir', 'cruce', 'cruceTiempos', 'platillosFinales', 'padAlFinal', 'padModo'];

// Solo lo que está puesto: sin nada elegido es {}.
export function opcionesDe(c) {
  const o = {};
  if (c.seguir || c.cruce) o.seguir = true;
  if (c.cruce) { o.cruce = true; if (c.cruceTiempos > 0) o.cruceTiempos = Number(c.cruceTiempos); }
  if (c.platillosFinales) o.platillosFinales = true;
  if (c.padAlFinal) { o.padAlFinal = true; o.padModo = c.padModo === 'primera' ? 'primera' : 'siempre'; }
  return o;
}
const texto = (c) => JSON.stringify(opcionesDe(c));
// Deja la canción exactamente con esas opciones. Dice si cambió algo.
export function ponerOpciones(c, o) {
  const antes = texto(c);
  for (const k of CAMPOS_REP) delete c[k];
  Object.assign(c, opcionesDe(o || {}));
  return texto(c) !== antes;
}
export const sinOpciones = (c) => { const r = { ...c }; for (const k of CAMPOS_REP) delete r[k]; return r; };

const TABLA = 'mt_repertorio_opciones';
const AJUSTE = 'opciones-rep';

// repertorio(): el que está puesto. lugar(c): código de la canción en la iglesia. ocupada(c): se está cambiando ahora mismo.
export function crearOpcionesRep({ api, datos, canciones, repertorio, lugar, enLinea, bloqueado = () => false, ocupada = () => false, alCambiar = () => {}, avisar = () => {} }) {
  let pend = {};                  // repertorio → { canción: { o, modo } }: lo que falta subir (sobrevive a cerrar sin internet)
  let iniciado = false, callado = 0, subiendo = null, reloj = 0;
  const conocidas = new Map();    // «repertorio|canción» → opciones ya anotadas
  const clave = (r, c) => `${r.id}|${c.id}`;
  const persistir = () => datos.guardarAjuste(AJUSTE, { v: 1, pend });
  const guardarCallado = (c) => { callado++; try { return datos.guardar(c); } finally { callado--; } };   // sin que cuente como un cambio de la persona
  const esperando = (r, c) => pend[r.id]?.[lugar(c)] || pend[r.id]?.[`c:${c.id}`];

  // Cada vez que se guarda una canción: si cambiaron sus opciones, se anotan en el repertorio.
  function anotar(c) {
    const r = repertorio();
    if (!iniciado || callado || !r?.id || bloqueado() || !canciones().includes(c)) return;
    const k = clave(r, c), ahora = texto(c);
    if ((conocidas.get(k) ?? '{}') === ahora) return;
    conocidas.set(k, ahora);
    encolar(r, c);
    programar();
  }
  function encolar(r, c, modo) {
    const mi = lugar(c), p = (pend[r.id] ||= {});
    delete p[`c:${c.id}`];
    p[mi || `c:${c.id}`] = { o: opcionesDe(c), ...(modo && { modo }) };
    persistir();
  }
  function programar(ms = 700) { clearTimeout(reloj); reloj = setTimeout(() => subir().catch(() => {}), ms); }

  const leerFilas = async (id) => new Map((await api(`${TABLA}?select=cancion_id,datos&repertorio_id=eq.${id}`) || []).map((f) => [f.cancion_id, f.datos]));

  function subir() { return (subiendo ||= subirTodo().finally(() => { subiendo = null; })); }
  async function subirTodo() {
    if (!iniciado || !enLinea()) return;
    for (const [rid, lista] of Object.entries(pend)) {
      const r = repertorio();
      // Las que se agregaron recién todavía no tenían su código en la iglesia.
      if (r?.id === rid) for (const c of canciones()) {
        const k = `c:${c.id}`, mi = lugar(c);
        if (lista[k] && mi) { lista[mi] ||= lista[k]; delete lista[k]; }
      }
      // Lo que venía de antes, guardado en las canciones: solo si ese repertorio todavía no tiene nada armado.
      if (Object.values(lista).some((x) => x.modo === 'semilla')) {
        const hay = await leerFilas(rid);
        if (hay.size) for (const [k, x] of Object.entries(lista)) if (x.modo === 'semilla') delete lista[k];
      }
      let rechazado = false;
      for (const [mi, x] of Object.entries(lista)) {
        if (mi.startsWith('c:')) continue;
        try {
          await api(`${TABLA}?on_conflict=repertorio_id,cancion_id`, { cuerpo: { repertorio_id: rid, cancion_id: mi, datos: x.o },
            headers: { prefer: `resolution=${x.modo ? 'ignore' : 'merge'}-duplicates,return=minimal` } });
          if (lista[mi] === x) delete lista[mi];       // si se cambió de nuevo mientras subía, queda para la próxima
        } catch (e) {
          if (![400, 403, 409, 422].includes(e.estado)) { await persistir(); throw e; }   // sin red o sin sesión: se reintenta
          if (lista[mi] === x) delete lista[mi];
          if (e.estado === 403 && !x.modo) rechazado = true;
        }
      }
      if (!Object.keys(lista).length) delete pend[rid];
      await persistir();
      if (rechazado) {
        avisar('Solo el administrador o un delegado puede cambiar las transiciones del repertorio');
        await traer(true);
      }
    }
  }

  // Trae lo que armó el equipo para el repertorio puesto.
  async function traer(yaMismo = false) {
    const r = repertorio();
    if (!iniciado || !r?.id || !enLinea() || bloqueado()) return;
    const filas = await leerFilas(r.id);
    if (repertorio()?.id !== r.id || bloqueado()) return;
    let cambio = false;
    for (const c of [...canciones()]) {
      const mi = lugar(c);
      if (!mi || esperando(r, c) || (!yaMismo && ocupada(c))) continue;
      if (ponerOpciones(c, filas.get(mi))) { cambio = true; await guardarCallado(c); }
      conocidas.set(clave(r, c), texto(c));
    }
    if (cambio) alCambiar();
  }

  return {
    anotar, subir, traer,
    // Al partir. La primera vez, lo que estaba guardado en las canciones pasa al repertorio puesto y se borra de las demás.
    async iniciar() {
      const g = await datos.leerAjuste(AJUSTE).catch(() => null);
      pend = g?.pend || {};
      const r = repertorio();
      if (r?.id) for (const c of canciones()) conocidas.set(clave(r, c), texto(c));
      iniciado = true;
      if (g === undefined) {
        await this.soltar(canciones());
        this.sembrar('semilla');
        await persistir();
      } else if (!r?.id) await this.soltar(canciones());
    },
    // Lo que ya está elegido en este Set List pasa al repertorio que se acaba de crear o de usar.
    sembrar(modo = 'falta') {
      const r = repertorio();
      if (!r?.id) return;
      for (const c of canciones()) { conocidas.set(clave(r, c), texto(c)); if (texto(c) !== '{}') encolar(r, c, modo); }
      programar();
    },
    leer: (id) => leerFilas(id),
    // Al abrir un repertorio: cada canción toma lo suyo (y lo que aquí quedó sin subir manda). Sin poder leer, no se inventa nada.
    alAbrir(c, id, mi, filas, mismo) {
      const p = pend[id]?.[mi] || pend[id]?.[`c:${c.id}`];
      if (p && !p.modo) ponerOpciones(c, p.o); else if (filas) ponerOpciones(c, filas.get(mi) || p?.o); else if (!mismo) ponerOpciones(c, {});
      conocidas.set(`${id}|${c.id}`, texto(c));
    },
    // Quita las opciones de las canciones que no están en `menos`.
    async soltar(menos = []) {
      const fuera = new Set(menos.map((c) => c.id)), vivas = new Map(canciones().map((c) => [c.id, c]));
      for (const g of await datos.todas()) {
        const c = vivas.get(g.id) || g;
        if (fuera.has(c.id) || !CAMPOS_REP.some((k) => k in c || k in g)) continue;
        for (const k of CAMPOS_REP) delete c[k];
        await guardarCallado(c);
      }
    },
    soltarUna(c) {
      for (const k of CAMPOS_REP) delete c[k];
      const r = repertorio();
      if (r?.id) conocidas.set(clave(r, c), '{}');
    },
    // La canción salió del repertorio: si vuelve otro día, parte limpia.
    async quitar(id, mi) {
      if (pend[id]) { delete pend[id][mi]; await persistir(); }
      await api(`${TABLA}?repertorio_id=eq.${id}&cancion_id=eq.${mi}`, { method: 'DELETE' });
    },
    pendientes: () => Object.values(pend).reduce((n, x) => n + Object.keys(x).length, 0),
  };
}

// Al duplicar un repertorio, la copia sale con las mismas transiciones.
export async function copiarOpciones(api, de, a) {
  const filas = await api(`${TABLA}?select=cancion_id,datos&repertorio_id=eq.${de}`);
  if (filas?.length) await api(TABLA, { cuerpo: filas.map((f) => ({ ...f, repertorio_id: a })), headers: { prefer: 'return=minimal' } });
}
