// Repite la última orden que sigue vigente («va este slide», «va esta sección») mientras suena la música.
// Así, un proyectero que se abre tarde o recupera internet se pone al día sin esperar la próxima marca.
// La orden repetida lleva el mismo número: quien ya la cumplió no hace nada, y lo que se cambie allá a mano se respeta.
export const CADA = 2000;
export function crearRepetidor({ enviar, ahora = Date.now, sesion = Math.random().toString(36).slice(2, 12) }) {
  let n = 0, orden = null, hora = 0;
  return {
    // Se anota al mandar la orden, aunque ese envío falle: la repetición la recupera.
    anotar(rep, tipo, carga) {
      orden = { rep, carga: { ...carga, tipo, sesion, n: ++n, de: 'multipista' } };
      hora = ahora();
      return { sesion, n };
    },
    olvidar(tipo) { if (!tipo || orden?.carga.tipo === tipo) orden = null; },
    // `rep`: el repertorio que suena ahora, o null si no hay nada sonando.
    latido(rep) {
      if (!rep || (orden && orden.rep.id !== rep.id)) { orden = null; return; }
      if (!orden || ahora() - hora < CADA) return;
      hora = ahora();
      enviar(orden.rep, orden.carga);
    },
  };
}
