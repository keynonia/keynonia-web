// Estira o encoge el tiempo del audio sin cambiar el tono (WSOLA), siguiendo un reloj que cambia con el tiempo.
// Primero se elige dónde se corta cada trocito usando una mezcla de todas las pistas; después esos mismos cortes
// se aplican a cada pista. Así todas quedan alineadas entre sí (la batería no se corre respecto del bajo).
import { invertirTabla } from './tempomapa.js';

const VENTANA = 0.06;   // segundos de cada trocito
const MARGEN = 0.015;   // cuánto se puede correr un trocito buscando el mejor empalme

const medidas = (sr) => {
  const N = Math.round(sr * VENTANA) & ~1;
  return { N, salto: N / 2, margen: Math.round(sr * MARGEN) };
};

export function calcularPosiciones(guia, sr, acum, paso, total) {
  const { N, salto, margen } = medidas(sr);
  const cuadros = Math.max(1, Math.floor((total - N) / salto) + 1);
  const pos = new Int32Array(cuadros);
  let anterior = 0;
  for (let k = 0; k < cuadros; k++) {
    const ideal = Math.round(invertirTabla(acum, paso, (k * salto) / sr) * sr);
    let mejor = ideal;
    if (k > 0) {
      const esperado = anterior + salto;
      let puntaje = -Infinity;
      for (let d = -margen; d <= margen; d += 2) {
        const c = ideal + d;
        if (c < 0) continue;
        let suma = 0;
        for (let i = 0; i < salto; i += 4) suma += (guia[c + i] || 0) * (guia[esperado + i] || 0);
        if (suma > puntaje) { puntaje = suma; mejor = c; }
      }
    }
    pos[k] = mejor;
    anterior = mejor;
  }
  return pos;
}

export function aplicarPosiciones(canales, sr, pos, total) {
  const { N, salto } = medidas(sr);
  const ventana = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  return canales.map((entrada) => {
    const salida = new Float32Array(total);
    for (let k = 0; k < pos.length; k++) {
      const p = pos[k], o = k * salto;
      for (let i = 0; i < N && o + i < total; i++) salida[o + i] += (entrada[p + i] || 0) * ventana[i];
    }
    return salida;
  });
}
