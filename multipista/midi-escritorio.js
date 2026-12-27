// En el programa de Windows, los puertos MIDI vienen de su propio puente (escritorio/midi-puente.cs), que se
// reconecta solo. Aquí se ven igual que los del navegador, para que el resto del programa no note la diferencia.
import { registrar } from './registro.js';

let acceso = null;
export async function accesoEscritorio(puente = window.escritorioMidi) {
  if (acceso) return acceso;
  const entradas = new Map(), salidas = new Map();
  const nuevo = { inputs: entradas, outputs: salidas, onstatechange: null, propio: true, reconectar: () => puente.reconectar() };

  let pedido = '';
  function usar() {
    const e = [...entradas.values()].filter((p) => p.onmidimessage).map((p) => p.id);
    const s = [...salidas.values()].filter((p) => p.usada).map((p) => p.id);
    const clave = JSON.stringify([e, s]);
    if (clave === pedido) return;
    pedido = clave;
    puente.usar(e, s);
  }
  let reloj = 0;                 // cuánto le lleva el reloj del puente al de esta página
  async function ajustarReloj() {
    let mejor = Infinity;
    for (let i = 0; i < 8; i++) {
      const a = performance.now(), r = await puente.reloj(), b = performance.now();
      if (b - a < mejor) { mejor = b - a; reloj = r - (a + b) / 2; }
    }
  }
  function poner(mapa, lista, entrada) {
    let cambio = false;
    const estan = new Set(lista.map((p) => p.id));
    for (const id of [...mapa.keys()]) if (!estan.has(id)) { mapa.delete(id); cambio = true; }
    for (const { id, n, a, e } of lista) {
      let p = mapa.get(id);
      if (!p) {
        cambio = true;
        p = { id, name: n, state: 'connected' };
        if (entrada) p.onmidimessage = null;
        else {
          p.usada = false;
          p.preparar = (si) => { p.usada = si; };
          p.send = (datos, cuando) => { if (!p.usada) { p.usada = true; usar(); } puente.enviar(id, [...datos], (cuando ?? performance.now()) + reloj); };
        }
        mapa.set(id, p);
      }
      if (p.abierto !== a || p.error !== e) cambio = true;
      p.abierto = a; p.error = e;
    }
    return cambio;
  }
  function llegaron(puertos) {
    const a = poner(entradas, puertos.entradas, true), b = poner(salidas, puertos.salidas, false);
    if (a || b) nuevo.onstatechange?.();
  }
  puente.alRecibir((id, datos) => entradas.get(id)?.onmidimessage?.({ data: datos }));
  puente.alCambiar(llegaron);
  puente.alAnotar((texto) => registrar('MIDI', texto));
  llegaron(await puente.abrir());
  await ajustarReloj();
  setInterval(ajustarReloj, 60000);
  nuevo.usar = usar;
  return (acceso = nuevo);
}
