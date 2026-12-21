// Puertos MIDI del computador. Las salidas se activan a mano, como en un DAW; qué está
// activado se guarda en este equipo, porque cada computador tiene puertos distintos.
const CLAVE = 'km-midi-puertos';

export function crearMidi(ctx, { alMensaje, alCambiar, alError }) {
  let acceso = null;
  let prefs = { salidas: [], salidasOff: [], entradasOff: [] };
  try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(CLAVE)) }; } catch { /* sin preferencias */ }
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(prefs)); } catch { /* sin almacenamiento */ } };
  const igual = (a, b) => a.toLowerCase() === b.toLowerCase();
  let avisado = false;

  function conectar() {
    for (const e of acceso.inputs.values()) e.onmidimessage = prefs.entradasOff.includes(e.name) || salidaActiva(e.name) ? null : (ev) => alMensaje(ev, e.name);
  }

  // El navegador pide permiso la primera vez.
  async function activar() {
    if (acceso) return true;
    if (!navigator.requestMIDIAccess) return false;
    try {
      acceso = await navigator.requestMIDIAccess();
    } catch {
      return false;
    }
    acceso.onstatechange = () => { conectar(); alCambiar(); };
    conectar();
    alCambiar();
    return true;
  }

  const salidas = () => (acceso ? [...acceso.outputs.values()].map((p) => p.name) : []);
  const entradas = () => (acceso ? [...acceso.inputs.values()].map((p) => p.name) : []);
  // Un puerto llamado Keynonia viene activado: es para lo que está.
  const salidaActiva = (nombre) => prefs.salidas.some((n) => igual(n, nombre))
    || (/ke[yi]non[ií]a/i.test(nombre) && !prefs.salidasOff.some((n) => igual(n, nombre)));
  const entradaActiva = (nombre) => !prefs.entradasOff.includes(nombre);

  // Puerto por donde sale una pista: debe estar conectado y activado.
  function puerto(nombre) {
    if (!acceso || !nombre || !salidaActiva(nombre)) return null;
    return [...acceso.outputs.values()].find((p) => igual(p.name, nombre)) || null;
  }

  // Convierte un instante del reloj de audio al reloj del MIDI, contando la demora de los parlantes.
  const marca = (cuando) => performance.now() + Math.max(0, cuando - ctx.currentTime + (ctx.outputLatency || 0)) * 1000;

  function enviar(salida, datos, cuando) {
    try { puerto(salida)?.send(datos, marca(cuando)); } catch (e) {
      // Antes se tragaba el error y no se sabía por qué no salía nada: ahora se avisa una vez.
      console.warn('MIDI: no se pudo enviar', salida, datos, e);
      if (!avisado) { avisado = true; alError?.(salida, e); }
    }
  }

  function alternarSalida(nombre) {
    if (salidaActiva(nombre)) {
      // Al desactivar, se apaga todo lo que haya quedado sonando en ese puerto.
      for (let c = 0; c < 16; c++) enviar(nombre, [0xb0 + c, 123, 0], ctx.currentTime);
      prefs.salidas = prefs.salidas.filter((n) => !igual(n, nombre));
      prefs.salidasOff.push(nombre);
    } else {
      prefs.salidas.push(nombre);
      prefs.salidasOff = prefs.salidasOff.filter((n) => !igual(n, nombre));
    }
    guardar();
    if (acceso) conectar();
  }

  function alternarEntrada(nombre) {
    prefs.entradasOff = entradaActiva(nombre) ? [...prefs.entradasOff, nombre] : prefs.entradasOff.filter((n) => n !== nombre);
    guardar();
    if (acceso) conectar();
  }

  // Lo que llega por una entrada sale al instante por la salida de la pista, en su canal.
  function reenviar(salida, canal, datos) {
    try { puerto(salida)?.send([(datos[0] & 0xf0) + canal - 1, ...datos.slice(1)]); } catch { /* puerto desconectado */ }
  }

  return {
    reenviar,
    activar, salidas, entradas, salidaActiva, entradaActiva, alternarSalida, alternarEntrada,
    activas: () => salidas().filter(salidaActiva),
    nota: (salida, canal, nota, vel, cuando) => enviar(salida, [0x90 + canal - 1, nota, vel], cuando),
    control: (salida, canal, numero, valor, cuando) => enviar(salida, [0xb0 + canal - 1, numero, valor], cuando),
    apagar: (salida, canal, nota, cuando) => enviar(salida, [0x80 + canal - 1, nota, 0], cuando),
  };
}
