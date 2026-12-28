// Arma una pista tal como quedó en la vista Arreglo de Ableton: cada clip cortado, movido o estirado en su lugar.
// Aquí solo están los números (sin pantalla). Un «trozo» es un clip ya pasado a segundos:
//   { t0, t1 }  dónde suena en la canción
//   puntos      [[segundo de la canción, segundo del archivo], …] siguiendo el Warp y los cambios de tempo
//   gan, entra, sale   volumen y fundidos del clip
import { calcularPosiciones, aplicarPosiciones } from './estirar-tempo.js';

const RECTO = 0.002;        // corrimiento máximo (s) para copiar el audio tal cual, sin estirar
const CASI = 0.005;         // hasta 0,5 % de diferencia se ajusta la velocidad: no se nota y las pistas quedan calzadas
const RETRASO_MP3 = 2257;   // muestras de silencio que el MP3 trae al inicio: Ableton las cuenta y el navegador las quita

export function modoDe({ puntos }) {
  const [[t0, s0]] = puntos;
  if (puntos.every(([t, s]) => Math.abs(s - s0 - (t - t0)) < RECTO)) return 'recto';
  for (let i = 1; i < puntos.length; i++) {
    const dt = puntos[i][0] - puntos[i - 1][0];
    if (dt > 1e-6 && Math.abs((puntos[i][1] - puntos[i - 1][1]) / dt - 1) > CASI) return 'estirado';
  }
  return 'casi';
}

// Lo que el navegador le quitó al inicio de un MP3, en segundos.
export function retrasoMp3(archivo, cuadrosAbleton, hzAbleton, segundos) {
  if (!/\.mp3$/i.test(archivo) || !(cuadrosAbleton > 0) || !(hzAbleton > 0)) return 0;
  const quitadas = cuadrosAbleton - segundos * hzAbleton;
  return quitadas > 1000 ? Math.min(quitadas, RETRASO_MP3) / hzAbleton : 0;
}

// ¿La pista es el archivo entero, desde el inicio y sin tocar? Entonces se usa el original, sin rehacer nada.
export function esEntera(trozos, segundos, retraso = 0) {
  if (trozos.length !== 1) return false;
  const [x] = trozos;
  return x.t0 < RECTO && Math.abs(x.puntos[0][1] - retraso) < RECTO && modoDe(x) === 'recto'
    && !(x.entra > 0.02) && !(x.sale > 0.02) && x.t1 >= segundos - 0.05;
}

// trozos: con `fuente` = { canales: [Float32Array], retraso }, todas a `sr`. Devuelve los canales de la pista.
export function armarPista(trozos, sr) {
  const lista = trozos.filter((x) => x.fuente && x.t1 - x.t0 > 1e-4).sort((a, b) => a.t0 - b.t0);
  const total = Math.max(1, ...lista.map((x) => Math.round(x.t1 * sr)));
  const n = Math.max(1, ...lista.map((x) => x.fuente.canales.length));
  const salida = Array.from({ length: n }, () => new Float32Array(total));
  const mayor = Math.max(...lista.map((x) => x.gan || 0)) || 1;   // se conserva la diferencia de volumen entre los pedazos
  lista.forEach((x, k) => {
    const i0 = Math.max(0, Math.round(x.t0 * sr)), i1 = Math.min(total, Math.round(x.t1 * sr)), largo = i1 - i0;
    if (largo <= 0) return;
    const { canales, retraso = 0 } = x.fuente;
    const puntos = x.puntos.map(([t, s]) => [t - i0 / sr, s - retraso]);
    const pedazos = leer(canales, puntos, modoDe(x), sr, largo);
    // Dos pedazos seguidos del mismo audio suenan continuos; en los demás cortes, un fundido mínimo para que no chasquee.
    const sigue = (a, b) => a && b && a.fuente === b.fuente && Math.abs(a.t1 - b.t0) < 1e-3
      && Math.abs(a.puntos.at(-1)[1] - b.puntos[0][1]) < 1e-3;
    const minimo = Math.min(128, largo >> 1);
    const entra = Math.min(largo, sigue(lista[k - 1], x) ? 0 : Math.max(i0 ? minimo : 0, Math.round((x.entra || 0) * sr)));
    const sale = Math.min(largo, sigue(x, lista[k + 1]) ? 0 : Math.max(minimo, Math.round((x.sale || 0) * sr)));
    const g = (x.gan || 0) / mayor;
    salida.forEach((d, c) => {
      const p = pedazos[Math.min(c, pedazos.length - 1)];
      for (let i = 0; i < largo; i++) {
        let v = p[i] * g;
        if (i < entra) v *= i / entra;
        if (largo - 1 - i < sale) v *= (largo - 1 - i) / sale;
        d[i0 + i] += v;
      }
    });
  });
  return salida;
}

function leer(canales, puntos, modo, sr, largo) {
  if (modo === 'recto') {
    const de = Math.round((puntos[0][1] - puntos[0][0]) * sr);
    return canales.map((d) => {
      const s = new Float32Array(largo);
      const a = Math.max(0, -de), b = Math.min(largo, d.length - de);
      if (b > a) s.set(d.subarray(de + a, de + b), a);
      return s;
    });
  }
  const fuenteEn = segunPuntos(puntos);
  if (modo === 'casi') {
    return canales.map((d) => {
      const s = new Float32Array(largo);
      const en = segunPuntos(puntos);
      for (let i = 0; i < largo; i++) {
        const x = en(i / sr) * sr, j = Math.floor(x), f = x - j;
        const a = d[j - 1] || 0, b = d[j] || 0, c = d[j + 1] || 0, e = d[j + 2] || 0;
        s[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - e + f * (3 * (b - c) + e - a)));
      }
      return s;
    });
  }
  // Estirado de verdad: el mismo estirador del tempo. Recibe «segundo del archivo → segundo de la canción».
  const desde = fuenteEn(0), hasta = fuenteEn(largo / sr), paso = 0.01;
  const margen = Math.max(0, Math.ceil(desde * sr));
  const parte = canales.map((d) => {
    const s = new Float32Array(Math.max(1, Math.ceil((hasta - desde + 0.2) * sr)));
    const a = Math.round(desde * sr);
    const trozo = d.subarray(Math.max(0, a), Math.max(0, Math.min(d.length, a + s.length)));
    s.set(trozo, Math.max(0, Math.min(s.length - trozo.length, margen - a)));
    return s;
  });
  const inverso = segunPuntos(puntos.map(([t, s]) => [s - desde, t]));
  const acum = Float64Array.from({ length: Math.ceil((hasta - desde) / paso) + 2 }, (_, i) => inverso(i * paso));
  const guia = parte.length > 1 ? parte[0].map((v, i) => v + parte[1][i]) : parte[0];
  return aplicarPosiciones(parte, sr, calcularPosiciones(guia, sr, acum, paso, largo), largo);
}

// Función por tramos rectos; fuera de los puntos sigue con la pendiente del borde. Pensada para leerse hacia adelante.
export function segunPuntos(puntos) {
  const p = puntos.filter((q, i) => !i || q[0] - puntos[i - 1][0] > 1e-9);
  if (p.length < 2) return (x) => p[0][1] + (x - p[0][0]);
  let k = 0;
  return (x) => {
    while (k > 0 && x < p[k][0]) k--;
    while (k < p.length - 2 && x >= p[k + 1][0]) k++;
    return p[k][1] + ((x - p[k][0]) * (p[k + 1][1] - p[k][1])) / (p[k + 1][0] - p[k][0]);
  };
}

export function aWav(canales, sr) {
  const n = canales.length, largo = canales[0].length;
  const buf = new ArrayBuffer(44 + largo * n * 2), v = new DataView(buf);
  const texto = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  texto(0, 'RIFF'); v.setUint32(4, buf.byteLength - 8, true); texto(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, n, true); v.setUint32(24, sr, true);
  v.setUint32(28, sr * n * 2, true); v.setUint16(32, n * 2, true); v.setUint16(34, 16, true);
  texto(36, 'data'); v.setUint32(40, largo * n * 2, true);
  const d = new Int16Array(buf, 44);
  for (let c = 0; c < n; c++) for (let i = 0, o = c, s = canales[c]; i < largo; i++, o += n) d[o] = Math.max(-32768, Math.min(32767, Math.round(s[i] * 32768)));
  return buf;
}
