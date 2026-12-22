// Cambia el tono sin cambiar el tempo y, si se pide, conservando el timbre (los formantes).
//
// 1) WSOLA estira el audio y luego se remuestrea: el tono cambia, pero el timbre se corre junto con él
//    (una voz sube y suena a «ardilla»; un piano suena metálico).
// 2) Si `envelope` > 0, cada trozo se vuelve a pintar con el timbre del original: se mide la «envolvente»
//    espectral (LPC) del audio cambiado y la del original, y se cambia una por otra.
//
// `envelope` usa la misma escala que el parámetro Envelope de Ableton (8 a 128): cuanto más alto, más detalle
// se copia del timbre original. Voces: 128. Instrumentos melódicos: 8. Se traduce al orden del filtro LPC.

export const ENVELOPE_VOCES = 128;
export const ENVELOPE_INSTRUMENTOS = 8;
const ordenLpc = (envelope) => Math.round(8 + ((Math.max(8, Math.min(128, envelope)) - 8) * 40) / 120);

function estirar(canales, sr, razon) {
  const largo = canales[0].length;
  const N = Math.round(sr * 0.06) & ~1;
  const salto = N / 2;
  const margen = Math.round(sr * 0.015);
  const estirado = Math.ceil(largo * razon) + N;
  const ventana = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const guia = canales[0];
  const posiciones = [];
  let anterior = 0;

  for (let k = 0; k * salto + N <= estirado; k++) {
    const ideal = Math.round((k * salto) / razon);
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
    posiciones.push(mejor);
    anterior = mejor;
  }

  return canales.map((entrada) => {
    const largoAudio = new Float32Array(estirado);
    posiciones.forEach((p, k) => {
      for (let i = 0; i < N; i++) largoAudio[k * salto + i] += (entrada[p + i] || 0) * ventana[i];
    });
    const final = new Float32Array(largo);
    for (let i = 0; i < largo; i++) {
      const x = i * razon;
      const j = Math.floor(x);
      final[i] = largoAudio[j] + (largoAudio[j + 1] - largoAudio[j]) * (x - j) || 0;
    }
    return final;
  });
}

// Coeficientes del filtro de predicción lineal (a[0] = 1) por autocorrelación + Levinson-Durbin.
export function lpc(x, orden) {
  const n = x.length;
  const r = new Float64Array(orden + 1);
  for (let k = 0; k <= orden; k++) {
    let s = 0;
    for (let i = k; i < n; i++) s += x[i] * x[i - k];
    r[k] = s;
  }
  if (r[0] < 1e-9) return null;
  r[0] *= 1.0001;                                   // un poco de ruido blanco: mantiene el filtro estable
  for (let k = 1; k <= orden; k++) r[k] *= Math.exp(-0.5 * (0.002 * k) ** 2);   // ventana de lag
  const a = new Float64Array(orden + 1);
  const tmp = new Float64Array(orden + 1);
  a[0] = 1;
  let error = r[0];
  for (let i = 1; i <= orden; i++) {
    let acc = r[i];
    for (let j = 1; j < i; j++) acc += a[j] * r[i - j];
    const k = -acc / error;
    tmp.set(a);
    for (let j = 1; j < i; j++) a[j] = tmp[j] + k * tmp[i - j];
    a[i] = k;
    error *= 1 - k * k;
    if (error <= 0) return null;
  }
  return a;
}

// Devuelve `cambiado` con el timbre de `original` (los dos tienen el mismo largo y están alineados en el tiempo).
export function conservarTimbre(cambiado, original, sr, envelope) {
  const orden = ordenLpc(envelope);
  const N = Math.round(sr * 0.025) & ~1;            // ~25 ms
  const salto = N / 2;
  const cola = orden * 6;
  const ventana = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const salida = new Float32Array(cambiado.length + N + cola);
  const xs = new Float32Array(N), xo = new Float32Array(N);
  const e = new Float64Array(N + orden), y = new Float64Array(N + cola);

  for (let t = 0; t < cambiado.length; t += salto) {
    let energia = 0;
    for (let i = 0; i < N; i++) {
      xs[i] = (cambiado[t + i] || 0) * ventana[i];
      xo[i] = (original[t + i] || 0) * ventana[i];
      energia += xs[i] * xs[i];
    }
    const as = lpc(xs, orden), ao = lpc(xo, orden);
    if (!as || !ao || energia < 1e-9) {
      for (let i = 0; i < N; i++) salida[t + i] += xs[i];
      continue;
    }
    // Se «blanquea» con el timbre del audio cambiado y se pinta con el del original.
    for (let n = 0; n < N + orden; n++) {
      let s = 0;
      for (let j = 0; j <= orden; j++) { const k = n - j; if (k >= 0 && k < N) s += as[j] * xs[k]; }
      e[n] = s;
    }
    let energiaSalida = 0;
    for (let n = 0; n < N + cola; n++) {
      let s = n < N + orden ? e[n] : 0;
      for (let j = 1; j <= orden && j <= n; j++) s -= ao[j] * y[n - j];
      if (s < 1e-12 && s > -1e-12) s = 0;   // sin números casi cero, que frenan el cálculo
      y[n] = s;
      if (n < N) energiaSalida += s * s;
    }
    const ganancia = Math.max(0.1, Math.min(4, Math.sqrt(energia / (energiaSalida || 1))));
    for (let n = 0; n < N + cola; n++) salida[t + n] += y[n] * ganancia;
  }
  return salida.subarray(0, cambiado.length);
}

export function cambiarTono(canales, sr, razon, envelope = 0) {
  const cambiados = estirar(canales, sr, razon);
  if (!envelope) return cambiados;
  return cambiados.map((c, i) => conservarTimbre(c, canales[i], sr, envelope).slice());
}
