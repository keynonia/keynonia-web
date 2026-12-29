// Prepara una copia de la canción con el tempo automatizado: audio estirado (mismo tono) y todo lo demás recolocado.
import { versionConTempo, lineaTempo } from './tempomapa.js';
import { valorEn } from './autodatos.js';
import { leer, cerrar, CERRADO } from './caja.js';
import { comprimir, puedeComprimir } from './comprimir.js';

const wav16 = (canales, sr) => {
  const n = canales[0].length, c = canales.length, b = new ArrayBuffer(44 + n * c * 2), v = new DataView(b);
  const t = (o, s) => [...s].forEach((x, i) => v.setUint8(o + i, x.charCodeAt(0)));
  t(0, 'RIFF'); v.setUint32(4, 36 + n * c * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, c, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * c * 2, true); v.setUint16(32, c * 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, n * c * 2, true);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) v.setInt16(44 + (i * c + k) * 2, Math.max(-1, Math.min(1, canales[k][i])) * 32767, true);
  return new Blob([b], { type: 'audio/wav' });
};

export const faltaTempo = (c) => !c?.auto?.master?.tempo?.length;

// cancion: la canción de origen. Devuelve la copia (sin guardar). avance(0..1, texto); cancelado(): true si se pidió parar.
export async function prepararTempo({ cancion, ctx, avance = () => {}, cancelado = () => false }) {
  const pistas = cancion.tracks;
  if (!pistas.length) throw new Error('La canción no tiene audios');
  const parar = () => { if (cancelado()) throw new Error('cancelado'); };
  const worker = new Worker('./tempo-worker.js', { type: 'module' });
  const pedir = (msg, traspaso) => new Promise((ok, no) => {
    worker.onmessage = ({ data }) => ok(data);
    worker.onerror = (e) => no(new Error(e.message || 'Falló el estirado'));
    worker.postMessage(msg, traspaso);
  });
  try {
    const sr = ctx.sampleRate;
    const decodificar = async (t) => ctx.decodeAudioData(await leer(t.blob));
    // 1) Leer todas las pistas una vez: se arma la mezcla guía y se mide cuánto dura la canción.
    let largo = 0, guia = null;
    const parciales = [];
    for (const [i, t] of pistas.entries()) {
      parar();
      avance(0.02 + (0.28 * i) / pistas.length, `Leyendo ${i + 1} de ${pistas.length}`);
      const a = await decodificar(t);
      parciales.push(a.length);
      largo = Math.max(largo, a.length);
      const mono = a.getChannelData(0);
      if (!guia || guia.length < a.length) { const g = new Float32Array(a.length); if (guia) g.set(guia); guia = g; }
      for (let k = 0; k < a.length; k++) guia[k] += mono[k];
    }
    const duracion = largo / sr;
    const v = versionConTempo(cancion, duracion);
    const total = Math.ceil(v.duracion * sr);
    avance(0.32, 'Buscando los cortes');
    parar();
    const { pos } = await pedir({ tipo: 'posiciones', guia, sr, acum: v.reloj.tabla, paso: v.reloj.paso, total }, [guia.buffer]);
    // 2) Cada pista: leer, estirar con los mismos cortes y guardar.
    const comprime = puedeComprimir();
    const nuevas = [];
    for (const [i, t] of pistas.entries()) {
      parar();
      avance(0.35 + (0.63 * i) / pistas.length, `Estirando ${i + 1} de ${pistas.length}`);
      const a = await decodificar(t);
      const canales = Array.from({ length: a.numberOfChannels }, (_, c) => a.getChannelData(c).slice());
      const { canales: listos } = await pedir({ tipo: 'estirar', canales, sr, pos, total }, canales.map((c) => c.buffer));
      let blob;
      if (comprime) {
        const buf = ctx.createBuffer(listos.length, total, sr);
        listos.forEach((d, c) => buf.copyToChannel(d, c));
        blob = await comprimir(buf);
      } else blob = wav16(listos, sr);
      if (t.blob.type === CERRADO) blob = await cerrar(blob);   // lo protegido sigue protegido
      nuevas.push({ ...t, id: crypto.randomUUID(), blob, ...(t.clips ? { clips: t.clips.map((x) => ({ ...x, a: v.reloj.aNuevo(x.a), b: v.reloj.aNuevo(x.b) })) } : {}) });
    }
    // 3) La copia: lo mismo, con todo recolocado en el reloj nuevo.
    const copia = structuredClone({ ...cancion, tracks: [] });
    for (const k of ['nube', 'porEnviar', 'fichaLista', 'sinAudios', 'temporal']) delete copia[k];
    Object.assign(copia, {
      id: crypto.randomUUID(), orden: Date.now(), titulo: `${cancion.titulo} (tempo)`, aMano: true, tracks: nuevas,
      sections: v.sections, midi: v.midi, tempos: v.tempos, bpm: Math.round(valorEn(lineaTempo(cancion), 0) * 100) / 100,
    });
    if (cancion.fin > 0) copia.fin = v.reloj.aNuevo(cancion.fin);
    if (copia.lyrics) copia.lyrics = copia.lyrics.map((x) => (x.t === null ? x : { ...x, t: v.reloj.aNuevo(x.t) }));
    if (copia.slides) copia.slides = copia.slides.map((x) => ({ ...x, t: v.reloj.aNuevo(x.t) }));
    // Las demás automatizaciones van atadas a su sección: se recolocan igual.
    const { master, ...resto } = copia.auto || {};
    const secs = new Map(v.sections.map((s) => [s.id, s]));
    const dibujar = (canal) => Object.fromEntries(Object.entries(canal).map(([param, lista]) => [param, lista.map((p) => {
      const viejo = (cancion.sections || []).find((s) => s.id === p.s);
      const antes = viejo ? viejo.t + p.d : p.t, ahora = v.reloj.aNuevo(antes), s = secs.get(p.s);
      return { ...p, t: ahora, d: s ? ahora - s.t : ahora };
    })]));
    copia.auto = Object.fromEntries(Object.entries(resto).map(([id, canal]) => [id, dibujar(canal)]));
    if (master) { const { tempo, ...otros } = master; if (Object.keys(otros).length) copia.auto.master = dibujar(otros); }
    if (!Object.keys(copia.auto).length) delete copia.auto;
    avance(1, 'Lista');
    return copia;
  } finally {
    worker.terminate();
  }
}
