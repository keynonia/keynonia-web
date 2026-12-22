// Lee un proyecto de Ableton Live (.als): tempo, compás, locators, pistas de audio y notas MIDI.
// Un .als es un XML comprimido con gzip. Los tiempos vienen en pulsos (negras) y se pasan a segundos.

const valor = (nodo, ruta) => nodo?.querySelector(ruta)?.getAttribute('Value');
const numero = (nodo, ruta) => Number(valor(nodo, ruta));
const nombreDe = (pista) => valor(pista, ':scope > Name > UserName') || valor(pista, ':scope > Name > EffectiveName') || 'Pista';
const base = (ruta) => (ruta || '').split(/[\\/]/).pop();

// Por dónde y en qué canal sale la pista en Ableton.
function ruteo(pista) {
  const r = pista.querySelector('DeviceChain > MidiOutputRouting');
  const externo = (valor(r, ':scope > Target') || '').startsWith('MidiOut/External');
  const canal = Number(/\d+/.exec(valor(r, ':scope > LowerDisplayString') || '')?.[0]) || 1;
  return { salida: externo ? valor(r, ':scope > UpperDisplayString') || '' : '', canal };
}

// Notas de un clip puestas en la línea de tiempo (en pulsos), repitiendo si el clip está en bucle.
function notasDeClip(clip) {
  const inicio = numero(clip, ':scope > CurrentStart') || 0;
  const fin = numero(clip, ':scope > CurrentEnd');
  const lazoIni = numero(clip, ':scope > Loop > LoopStart') || 0;
  const lazoFin = numero(clip, ':scope > Loop > LoopEnd');
  const enBucle = valor(clip, ':scope > Loop > LoopOn') === 'true';
  const sueltas = [];
  for (const kt of clip.querySelectorAll('Notes > KeyTracks > KeyTrack')) {
    const nota = numero(kt, ':scope > MidiKey');
    for (const n of kt.querySelectorAll('Notes > MidiNoteEvent')) {
      if (n.getAttribute('IsEnabled') === 'false') continue;
      sueltas.push({
        t: Number(n.getAttribute('Time')), dur: Number(n.getAttribute('Duration')),
        nota, vel: Math.max(1, Math.min(127, Math.round(Number(n.getAttribute('Velocity')) || 100))),
      });
    }
  }
  const salida = [];
  const hasta = Number.isFinite(fin) && fin > inicio ? fin : Infinity;
  let cursor = inicio;
  let desde = lazoIni + (enBucle ? numero(clip, ':scope > Loop > StartRelative') || 0 : 0);
  do {
    const tope = enBucle ? lazoFin : Infinity;
    for (const n of sueltas) {
      if (n.t < desde - 1e-6 || n.t >= tope) continue;
      const t = cursor + (n.t - desde);
      if (t < hasta - 1e-6) salida.push({ ...n, t, dur: Math.min(n.dur, hasta - t) });
    }
    cursor += tope - desde;
    desde = lazoIni;
  } while (enBucle && lazoFin > lazoIni && cursor < hasta && Number.isFinite(hasta));
  return salida;
}

// El tempo del máster puede venir automatizado. Devuelve cómo pasar de pulsos a segundos y, si cambia,
// la lista de tempos. Las rampas se cortan pulso a pulso, así cada pulso cae en su segundo exacto.
function mapaDeTempo(principal) {
  const manual = numero(principal, 'Tempo > Manual') || 120;
  const destino = principal?.querySelector('Tempo > AutomationTarget')?.getAttribute('Id');
  const sobre = [...(principal?.querySelectorAll('AutomationEnvelopes > Envelopes > AutomationEnvelope') || [])]
    .find((e) => valor(e, 'EnvelopeTarget > PointeeId') === destino);
  const puntos = [...(sobre?.querySelectorAll('Automation > Events > FloatEvent') || [])]
    .map((e) => ({ b: Number(e.getAttribute('Time')), v: Number(e.getAttribute('Value')) }))
    .filter((p) => Number.isFinite(p.b) && p.v > 0)
    .sort((x, y) => x.b - y.b);

  const tramos = [];       // { b: pulso, t: segundo, bpm }
  let t = 0, b = 0;
  const agregar = (hasta, va, vb) => {
    if (hasta - b < 1e-9) return;
    const dura = Math.abs(vb - va) < 1e-6 ? ((hasta - b) * 60) / va : (60 * (hasta - b) * Math.log(vb / va)) / (vb - va);
    const bpm = ((hasta - b) * 60) / dura;
    if (!tramos.length || Math.abs(tramos.at(-1).bpm - bpm) > 1e-6) tramos.push({ b, t, bpm });
    t += dura;
    b = hasta;
  };
  let previo = null;
  for (const p of puntos) {
    if (p.b <= 0) { previo = { b: 0, v: p.v }; continue; }   // lo de antes del inicio solo fija el valor de partida
    const de = previo || { b: 0, v: p.v };
    if (Math.abs(p.v - de.v) < 1e-6) agregar(p.b, de.v, de.v);
    else {
      const largo = p.b - de.b;
      const en = (x) => de.v + ((p.v - de.v) * (x - de.b)) / largo;
      while (b < p.b - 1e-9) {
        const sigue = Math.min(p.b, Math.floor(b + 1 + 1e-9));
        agregar(sigue, en(b), en(sigue));
      }
    }
    previo = p;
  }
  const fin = previo?.v || manual;
  if (!tramos.length || Math.abs(tramos.at(-1).bpm - fin) > 1e-6) tramos.push({ b, t, bpm: fin });
  const seg = (pulsos) => {
    let x = tramos[0];
    for (const y of tramos) { if (y.b > pulsos) break; x = y; }
    return x.t + ((pulsos - x.b) * 60) / x.bpm;
  };
  return { bpm: tramos[0].bpm, seg, tempos: tramos.length > 1 ? tramos.map(({ t, bpm }) => ({ t, bpm })) : null };
}

export async function leerAls(archivo) {
  const texto = await new Response(archivo.stream().pipeThrough(new DecompressionStream('gzip'))).text();
  const doc = new DOMParser().parseFromString(texto, 'application/xml');
  const set = doc.querySelector('Ableton > LiveSet');
  if (!set) throw new Error('no parece un proyecto de Ableton Live');

  const principal = set.querySelector(':scope > MainTrack, :scope > MasterTrack');
  const { bpm, seg, tempos } = mapaDeTempo(principal);
  // Ableton guarda el compás como (numerador − 1) + 99 · log2(denominador). 201 = 4/4.
  const firma = numero(principal, 'TimeSignature > Manual');
  const compas = Number.isFinite(firma) ? (firma % 99) + 1 : 4;
  const compasDen = Number.isFinite(firma) ? 2 ** Math.floor(firma / 99) : 4;

  const locators = [...set.querySelectorAll(':scope > Locators > Locators > Locator')]
    .map((l) => ({ nombre: valor(l, ':scope > Name') || 'Sección', t: seg(numero(l, ':scope > Time')) }))
    .sort((a, b) => a.t - b.t);

  const pistas = [...set.querySelectorAll(':scope > Tracks > AudioTrack, :scope > Tracks > MidiTrack')];
  const audio = [];
  const midi = [];
  const avisos = [];
  for (const pista of pistas) {
    const nombre = nombreDe(pista);
    if (pista.tagName === 'AudioTrack') {
      const clips = [...pista.querySelectorAll('ArrangerAutomation > Events > AudioClip')];
      if (!clips.length) continue;
      const ruta = valor(clips[0], 'SampleRef > FileRef > Path') || valor(clips[0], 'SampleRef > FileRef > RelativePath')
        || valor(clips[0], 'SampleRef > FileRef > Name') || '';
      const archivo = base(ruta);
      const inicio = seg(numero(clips[0], ':scope > CurrentStart') || 0);
      if (clips.length > 1 || inicio > 0.01) avisos.push(`${nombre}: tiene clips cortados o movidos; se usa el audio completo desde el inicio`);
      if (archivo) audio.push({ nombre, archivo, ruta });
    } else {
      const notas = [];
      for (const clip of pista.querySelectorAll('ArrangerAutomation > Events > MidiClip')) {
        if (valor(clip, ':scope > Disabled') !== 'true') notas.push(...notasDeClip(clip));
      }
      if (notas.length) {
        midi.push({
          nombre, ...ruteo(pista),
          mute: valor(pista, 'DeviceChain > Mixer > Speaker > Manual') === 'false',
          notas: notas.map((n) => ({ ...n, t: seg(n.t), dur: seg(n.t + n.dur) - seg(n.t) })).sort((a, b) => a.t - b.t),
        });
      }
    }
  }
  return { bpm, tempos, compas, compasDen, locators, audio, midi, avisos };
}
