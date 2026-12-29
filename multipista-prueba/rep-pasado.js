// Un repertorio que pasó de «Actuales» a «Anteriores» se cierra solo, para que no quede tomado durante la semana.
export const hoy = (d = new Date()) => d.toLocaleDateString('sv');   // AAAA-MM-DD de aquí
export const esActual = (r, dia = hoy()) => !r?.fecha || r.fecha >= dia;
// Una vigilia que pasa la medianoche no se corta: se cierra desde las 6 de la mañana y con dos horas sin que suene nada.
export const DESCANSO = 2 * 3600e3, MADRUGADA = 6 * 3600e3;

// rep: el puesto. elegido: el anterior que se abrió a propósito. sono: cuándo sonó algo por última vez.
export const tocaCerrar = (rep, { elegido = null, sono = 0, ahora = Date.now(), dia = hoy(new Date(ahora - MADRUGADA)) } = {}) =>
  !!rep?.id && !esActual(rep, dia) && rep.id !== elegido && ahora - sono >= DESCANSO;
