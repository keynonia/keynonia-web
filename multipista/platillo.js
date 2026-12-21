// El platillo de la «bajada»: un platillo que va creciendo (como uno al revés) y termina en un crash justo en el cambio
// de sección. Se fabrica por cálculo, sin audios ni licencias. Un platillo real son muchos tonos metálicos que no encajan
// entre sí (no armónicos) más un siseo de aire: por eso suena «de metal» y no como ruido de radio.
// Las piezas se calculan una vez (en un worker, platillo-worker.js) y al apretar el botón solo se mezclan con la subida.
const PARCIALES = [1, 1.4471, 1.617, 1.9265, 2.5028, 2.6637, 3.31, 4.07];   // proporciones metálicas
const BASE = [1330, 1480];                                                   // cada canal con su base: da ancho
export const LARGO_BASE = 8;       // segundos de las piezas que se repiten (suben en bucle)
export const LARGO_CRASH = 3.6;    // segundos del golpe final

const pasaBajo = (fc, sr) => { const a = 1 - Math.exp((-2 * Math.PI * fc) / sr); let y = 0; return (x) => (y += a * (x - y)); };
const pasaAlto = (fc, sr) => { const l = pasaBajo(fc, sr); return (x) => x - l(x); };
const banda = (lo, hi, sr) => { const a = pasaAlto(lo, sr), a2 = pasaAlto(lo, sr), b = pasaBajo(hi, sr), b2 = pasaBajo(hi, sr); return (x) => b2(b(a2(a(x)))); };

// Cómo crece cada capa con u (0 al empezar la subida, 1 en el cambio). Lo usa el motor para dibujar las curvas de volumen.
export const curvas = {
  medio: (u) => Math.pow(u, 2.4) * 0.55 * 0.85,
  agudo: (u) => Math.pow(u, 2.4) * (0.15 + 0.9 * Math.pow(u, 1.6)) * 0.85,
  metal: (u) => Math.pow(u, 2.4) * 0.5 * (0.4 + Math.pow(u, 1.6)) * 0.85,
};

export function fabricarPiezas(sr) {
  const nB = Math.round(sr * LARGO_BASE), nC = Math.round(sr * LARGO_CRASH);
  const crear = (n) => [new Float32Array(n), new Float32Array(n)];
  const medio = crear(nB), agudo = crear(nB), metal = crear(nB), crash = crear(nC);
  let semilla = 987654321;
  const azar = () => ((semilla = (semilla * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  for (let c = 0; c < 2; c++) {
    // Para que la pieza se repita sin saltos, las frecuencias son múltiplos exactos de 1 / LARGO_BASE.
    const frec = PARCIALES.map((p) => Math.round(BASE[c] * p * LARGO_BASE) / LARGO_BASE);
    const fases = PARCIALES.map((_, k) => (k * 2.399 + c) % 6.283);
    const temblor = (t) => 0.65 + 0.12 * Math.sin(6.283 * (3 / LARGO_BASE) * t) + 0.12 * Math.sin(6.283 * (11 / LARGO_BASE) * t + 1) + 0.1 * Math.sin(6.283 * (37 / LARGO_BASE) * t + 2);
    const sonidoMetal = (t) => {
      let m = 0;
      for (let k = 0; k < PARCIALES.length; k++) m += Math.sin(6.283 * frec[k] * t + fases[k]) * (1 / (1 + k * 0.35));
      return m * 0.11 * temblor(t);
    };
    // Bucle: tres bandas de aire (medio, agudo) y los tonos metálicos.
    let bm = banda(2200, 6500, sr), ba = banda(6500, 15000, sr);
    for (let i = 0; i < nB; i++) { const x = azar(); medio[c][i] = bm(x); agudo[c][i] = ba(x); metal[c][i] = sonidoMetal(i / sr); }
    // Golpe final.
    bm = banda(2200, 6500, sr); ba = banda(6500, 15000, sr);
    const bg = banda(1200, 2600, sr);
    for (let i = 0; i < nC; i++) {
      const d = i / sr, x = azar();
      const ataque = Math.min(1, d / 0.004);
      const eAgudo = Math.exp(-d / 0.75), eMedio = Math.exp(-d / 1.5), eGrave = Math.exp(-d / 2.2), eMetal = Math.exp(-d / 1.9);
      crash[c][i] = ataque * (0.9 * ba(x) * eAgudo + 0.8 * bm(x) * eMedio + 0.3 * bg(x) * eGrave + 1.1 * sonidoMetal(d) * eMetal);
    }
    for (let i = 0; i < Math.round(sr * 0.3); i++) crash[c][nC - 1 - i] *= i / Math.round(sr * 0.3);
  }
  // Pico del golpe en 0.7; las capas de la subida con la misma escala.
  let pico = 0;
  for (const s of crash) for (let i = 0; i < nC; i++) pico = Math.max(pico, Math.abs(s[i]));
  const k = pico > 0 ? 0.7 / pico : 1;
  for (const grupo of [medio, agudo, metal, crash]) for (const s of grupo) for (let i = 0; i < s.length; i++) s[i] *= k;
  return { medio, agudo, metal, crash };
}
