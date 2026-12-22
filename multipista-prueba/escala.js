// Escala de los faders: 10 rayas. El 0 dB está en la raya 8 y arriba llega hasta +6 dB.
// El deslizador va de 0 a 90 (cada raya son 10): 70 es 0 dB, 90 es +6 dB y 0 es silencio.
export const TOPE = 90;
export const CERO = 70;

export const aGanancia = (v) => (v <= 0 ? 0 : v <= CERO ? (v / CERO) ** 2 : 10 ** ((6 * (v - CERO)) / (TOPE - CERO) / 20));
export const aDeslizador = (g) => (g <= 0 ? 0 : g <= 1 ? CERO * Math.sqrt(g) : Math.min(TOPE, CERO + ((TOPE - CERO) * 20 * Math.log10(g)) / 6));

// Las canciones de antes partían los canales en 0,8: ahora parten en 0 dB. Lo que se movió a mano se respeta.
export function escalaNueva(c) {
  if (c.escala) return false;
  for (const m of Object.values(c.mix || {})) if (m.vol === 0.8) m.vol = 1;
  c.escala = 2;
  return true;
}

// El paneo se llena desde el centro hacia donde esté la perilla; al medio no se pinta nada.
export function pintarPaneo(pan) {
  const v = Number(pan.value);
  pan.style.setProperty('--desde', String((1 + Math.min(v, 0)) / 2));
  pan.style.setProperty('--hasta', String((1 + Math.max(v, 0)) / 2));
}

// Pico de lo que está sonando en un medidor (0 = silencio, 1 = a tope).
let muestras = new Float32Array(2048);
export function pico(medidor) {
  medidor.getFloatTimeDomainData(muestras);
  let max = 0;
  for (let i = 0; i < medidor.fftSize; i++) { const a = Math.abs(muestras[i]); if (a > max) max = a; }
  return max;
}
