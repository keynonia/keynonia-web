// Lee un proyecto de Ableton Live (.als): tempo, compás, locators, pistas de audio y notas MIDI.
// Un .als es un XML comprimido con gzip. Los tiempos vienen en pulsos (negras) y se pasan a segundos.

import { armarPista, aWav, esEntera, modoDe, retrasoMp3, segunPuntos } from './cortes-ableton.js';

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
  return { bpm: tramos[0].bpm, seg, quiebres: tramos.map((x) => x.b), tempos: tramos.length > 1 ? tramos.map(({ t, bpm }) => ({ t, bpm })) : null };
}

// Un clip de audio pasado a segundos: dónde suena y qué parte del archivo suena (ver cortes-ableton.js).
// Con Warp, el archivo se mide en pulsos y sus marcadores dicen a qué segundo corresponde cada pulso; sin Warp, en segundos.
function trozosDeClip(clip, seg, quiebres) {
  const ini = numero(clip, ':scope > CurrentStart') || 0, fin = numero(clip, ':scope > CurrentEnd');
  if (!(fin - ini > 1e-3) || valor(clip, ':scope > Disabled') === 'true') return [];
  const lazoIni = numero(clip, ':scope > Loop > LoopStart') || 0, lazoFin = numero(clip, ':scope > Loop > LoopEnd');
  const desde = lazoIni + (numero(clip, ':scope > Loop > StartRelative') || 0);
  const marcas = [...clip.querySelectorAll(':scope > WarpMarkers > WarpMarker')]
    .map((m) => [Number(m.getAttribute('BeatTime')), Number(m.getAttribute('SecTime'))]).sort((a, b) => a[0] - b[0]);
  const warp = valor(clip, ':scope > IsWarped') === 'true' && marcas.length > 1;
  const gan = numero(clip, ':scope > SampleVolume');
  const base = { gan: Number.isFinite(gan) ? gan : 1, entra: 0, sale: 0, tono: (numero(clip, ':scope > PitchCoarse') || 0) + (numero(clip, ':scope > PitchFine') || 0) / 100 };
  const entra = numero(clip, ':scope > Fades > FadeInLength') || 0, sale = numero(clip, ':scope > Fades > FadeOutLength') || 0;
  const trozos = [];
  if (!warp) {
    const t0 = seg(ini), t1 = seg(fin);
    trozos.push({ ...base, t0, t1, puntos: [[t0, desde], [t1, desde + t1 - t0]] });
  } else {
    const enArchivo = segunPuntos(marcas);
    const enBucle = valor(clip, ':scope > Loop > LoopOn') === 'true' && lazoFin - lazoIni > 1e-3;
    for (let b = ini, p = desde; b < fin - 1e-6 && trozos.length < 5000;) {
      const largo = enBucle ? Math.min(fin - b, lazoFin - p) : fin - b;
      if (!(largo > 1e-6)) { p = lazoIni; if (!(lazoFin > p)) break; continue; }
      const cortes = [b, b + largo, ...quiebres, ...marcas.map((m) => m[0] - p + b)].filter((x) => x >= b && x <= b + largo).sort((x, y) => x - y);
      trozos.push({ ...base, t0: seg(b), t1: seg(b + largo), puntos: cortes.map((x) => [seg(x), enArchivo(x - b + p)]) });
      b += largo;
      p = lazoIni;
    }
  }
  if (trozos.length) {
    trozos[0].entra = warp ? seg(ini + entra) - seg(ini) : entra;
    trozos.at(-1).sale = warp ? seg(fin) - seg(fin - sale) : sale;
  }
  return trozos;
}

// El archivo de audio que usa un clip. El peso sirve para distinguir dos archivos que se llaman igual.
function archivoDeClip(clip) {
  const ref = ':scope > SampleRef';
  const ruta = valor(clip, `${ref} > FileRef > Path`) || valor(clip, `${ref} > FileRef > RelativePath`) || valor(clip, `${ref} > FileRef > Name`) || '';
  return { ruta, archivo: base(ruta), bytes: numero(clip, `${ref} > FileRef > OriginalFileSize`) || 0,
    cuadros: numero(clip, `${ref} > DefaultDuration`) || 0, hz: numero(clip, `${ref} > DefaultSampleRate`) || 0 };
}

const MUY_LARGO = 20 * 60;   // segundos: un proyecto así trae varias canciones seguidas, no una

export async function leerAls(archivo) {
  const texto = await new Response(archivo.stream().pipeThrough(new DecompressionStream('gzip'))).text();
  const doc = new DOMParser().parseFromString(texto, 'application/xml');
  const set = doc.querySelector('Ableton > LiveSet');
  if (!set) throw new Error('no parece un proyecto de Ableton Live');

  const principal = set.querySelector(':scope > MainTrack, :scope > MasterTrack');
  const { bpm, seg, tempos, quiebres } = mapaDeTempo(principal);
  // Ableton guarda el compás como (numerador − 1) + 99 · log2(denominador). 201 = 4/4.
  const firma = numero(principal, 'TimeSignature > Manual');
  const compas = Number.isFinite(firma) ? (firma % 99) + 1 : 4;
  const compasDen = Number.isFinite(firma) ? 2 ** Math.floor(firma / 99) : 4;

  const locators = [...set.querySelectorAll(':scope > Locators > Locators > Locator')]
    .map((l) => ({ nombre: valor(l, ':scope > Name') || 'Sección', t: seg(numero(l, ':scope > Time')) }))
    .sort((a, b) => a.t - b.t);

  const pistas = [...set.querySelectorAll(':scope > Tracks > AudioTrack, :scope > Tracks > MidiTrack')];
  const audio = [];
  const archivos = new Map();   // ruta → archivo; una pista puede usar varios
  const midi = [];
  const avisos = [];
  for (const pista of pistas) {
    const nombre = nombreDe(pista);
    if (pista.tagName === 'AudioTrack') {
      const clips = [...pista.querySelectorAll('ArrangerAutomation > Events > AudioClip')];
      if (!clips.length) continue;
      const trozos = clips.flatMap((clip) => {
        const a = archivoDeClip(clip);
        if (!a.archivo) return [];
        const suyos = trozosDeClip(clip, seg, quiebres);
        if (suyos.length && !archivos.has(a.ruta)) archivos.set(a.ruta, a);
        return suyos.map((x) => ({ ...x, origen: archivos.get(a.ruta) }));
      });
      if (trozos.length) audio.push({ nombre, archivo: trozos[0].origen.archivo, trozos });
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
  // Varias canciones seguidas en un solo proyecto: no se arma (serían pistas enormes); se usa el primer audio de cada pista, completo.
  const largo = Math.max(0, ...audio.flatMap((a) => a.trozos.map((x) => x.t1))) > MUY_LARGO;
  if (largo) for (const a of audio) a.trozos = a.trozos.slice(0, 1);
  const usados = [...new Set(audio.flatMap((a) => a.trozos.map((x) => x.origen)))];
  return { bpm, tempos, compas, compasDen, locators, audio, archivos: usados, largo, midi, avisos };
}

// Entre archivos que se llaman igual gana el que pesa lo mismo que en el proyecto y, si no, el de la carpeta más parecida.
const minus = (x) => x.toLowerCase();
export function asignarAudios(audio, candidatos) {
  const partes = (r) => minus(r).split(/[\\/]/).filter(Boolean).reverse();
  for (const a of audio) {
    const suya = partes(a.ruta);
    const puntos = (c) => {
      const p = partes(c.ruta);
      let n = 0;
      while (n < p.length && p[n] === suya[n]) n++;
      return n + (a.bytes && c.f.size === a.bytes ? 100 : 0);
    };
    const mejor = candidatos.filter((c) => minus(c.f.name) === minus(a.archivo)).sort((x, y) => puntos(y) - puntos(x))[0];
    if (mejor) a.file = mejor.f;
  }
}

// Las pistas con la edición de Ableton. Las que no se cortaron ni se movieron usan su archivo original, sin rehacer nada.
// Devuelve [{ nombre, blob, archivo, armada, revisar }].
export async function armarDesdeAbleton(p, avance = () => {}) {
  const salida = [];
  let ultimo = null;          // el último archivo leído: varios pedazos seguidos suelen ser del mismo
  const leerArchivo = async (o, sr) => {
    if (ultimo?.o === o && ultimo.sr === sr) return ultimo.fuente;
    ultimo = null;            // se suelta antes de leer el siguiente, para no llenar la memoria
    const b = await new OfflineAudioContext(2, 1, sr).decodeAudioData(await o.file.arrayBuffer());
    const canales = Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, i) => b.getChannelData(i));
    ultimo = { o, sr, fuente: { canales, segundos: b.duration, retraso: retrasoMp3(o.archivo, o.cuadros, o.hz, b.duration) } };
    return ultimo.fuente;
  };
  // Un MP3 entero suena en Ableton 51 ms después que aquí. Si todas las pistas son así da igual; si están mezcladas
  // con WAV o con pistas cortadas hay que respetarlo, o quedarían corridas entre ellas.
  const esMp3 = (o) => /\.mp3$/i.test(o.archivo);
  const todoMp3 = p.audio.every((a) => a.trozos.length === 1 && esMp3(a.trozos[0].origen) && esEntera(a.trozos, a.trozos[0].origen.cuadros / a.trozos[0].origen.hz));
  for (const [i, pista] of p.audio.entries()) {
    const trozos = pista.trozos.filter((x) => x.origen.file);
    if (!trozos.length) continue;
    const { file, hz, cuadros } = trozos[0].origen;
    const original = { nombre: pista.nombre, archivo: file.name, blob: file, armada: false, revisar: '' };
    const dura = cuadros / hz;     // lo que dura el archivo según Ableton: si está entero, ni siquiera hay que leerlo
    if (p.largo || (trozos.length === 1 && pista.trozos.length === 1 && dura > 0 && (todoMp3 || !esMp3(trozos[0].origen)) && esEntera(trozos, dura))) { salida.push(original); continue; }
    avance(i, p.audio.length);
    const sr = hz >= 8000 && hz <= 96000 ? hz : 44100;
    const listos = [];
    for (const x of trozos) listos.push({ ...x, fuente: await leerArchivo(x.origen, sr) });
    if (pista.trozos.length === 1 && esEntera(listos, listos[0].fuente.segundos, listos[0].fuente.retraso)) { salida.push(original); continue; }
    const wav = aWav(armarPista(listos, sr), sr);
    salida.push({ ...original, blob: new File([wav], file.name.replace(/\.[a-z0-9]+$/i, '') + '.wav', { type: 'audio/wav' }), armada: true,
      revisar: listos.some((x) => modoDe(x) === 'estirado') ? 'velocidad cambiada' : '' });
  }
  ultimo = null;
  return salida;
}
