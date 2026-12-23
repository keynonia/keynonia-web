import { cambiarTono } from './tono.js';

// Instrumentos: Rubber Band (motor fino, el mismo tipo de calidad que el modo Complex de Ableton).
// Si no carga por lo que sea, se usa el método propio (tono.js) y la canción suena igual, solo que con menos calidad.
let rb = null;
async function motorRubber() {
  rb ||= (async () => {
    const { RubberBandInterface } = await import('./vendor/rubberband/rubberband.js');
    const modulo = await WebAssembly.compile(await (await fetch(new URL('./vendor/rubberband/rubberband.wasm', import.meta.url))).arrayBuffer());   // sin depender del tipo MIME del servidor
    return RubberBandInterface.initialize(modulo);
  })();
  return rb;
}

const OPCIONES = 0x20000000;   // proceso sin tiempo real + motor «fino» (R3)
const OPCIONES_RAPIDO = 0x00000000;   // proceso sin tiempo real + motor «rápido» (R2): en el celular el fino tarda minutos por pista

async function conRubberBand(canales, sr, escala, rapido) {
  const api = await motorRubber();
  const C = canales.length, N = canales[0].length, BLOQUE = 8192;
  const st = api.rubberband_new(sr, C, rapido ? OPCIONES_RAPIDO : OPCIONES, 1, escala);
  api.rubberband_set_expected_input_duration(st, N);
  const arr = api.malloc(C * 4);
  const ptrs = canales.map((_, c) => { const p = api.malloc(BLOQUE * 4); api.memWritePtr(arr + c * 4, p); return p; });
  const salida = canales.map(() => new Float32Array(N));
  let w = 0;
  const poner = (r, n) => canales.forEach((x, c) => api.memWrite(ptrs[c], x.subarray(r, r + n)));
  const sacar = () => {
    for (;;) {
      const d = api.rubberband_available(st);
      if (d < 1) break;
      const n = api.rubberband_retrieve(st, arr, Math.min(BLOQUE, d));
      ptrs.forEach((p, c) => { const m = api.memReadF32(p, n); salida[c].set(m.subarray(0, Math.max(0, Math.min(n, N - w))), w); });
      w += n;
    }
  };
  try {
    for (let r = 0; r < N;) { const n = Math.min(BLOQUE, N - r); poner(r, n); r += n; api.rubberband_study(st, arr, n, r >= N ? 1 : 0); }
    for (let r = 0; r < N;) { const n = Math.min(BLOQUE, N - r); poner(r, n); r += n; api.rubberband_process(st, arr, n, r >= N ? 1 : 0); sacar(); }
    sacar();
  } finally {
    ptrs.forEach((p) => api.free(p));
    api.free(arr);
    api.rubberband_delete(st);
  }
  return salida;
}

self.onmessage = async ({ data: { canales, sr, razon, envelope, motor, rapido } }) => {
  let salida;
  if (motor === 'rubberband') {
    try { salida = await conRubberBand(canales, sr, razon, rapido); } catch (e) { console.warn('Rubber Band no disponible, se usa el método propio:', e?.message); }
  }
  salida ||= cambiarTono(canales, sr, razon, envelope);
  self.postMessage(salida, salida.map((s) => s.buffer));
};
