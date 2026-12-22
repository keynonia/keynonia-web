// Averigua la tonalidad de una canción: primero por cómo se llama y, si no lo dice, escuchando el audio.
export const NOTAS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const BEMOL = { 'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', 'A#': 'Bb', 'E#': 'F', 'B#': 'C', 'Cb': 'B', 'Fb': 'E' };

// Un trozo del nombre que sea solo una nota: "G", "F#m", "Bb menor", "Tono D".
const TROZO = /^\s*(?:(?:[Kk]ey|[Tt]ono|[Tt]onalidad)\s*:?\s*)?([A-G])\s*(#|b|♯|♭)?\s*(m|min|minor|menor|maj|major|mayor)?\s*$/;
const BPM = /^\s*\d{2,3}([.,]\d+)?\s*bpm\s*$/i;
const SEPARADOR = /(\s*[-–—_|()[\]]+\s*)/;

function leer(trozo) {
  const m = TROZO.exec(trozo);
  if (!m) return null;
  const nota = m[1] + (m[2] === '♯' ? '#' : m[2] === '♭' ? 'b' : m[2] || '');
  return (BEMOL[nota] || nota) + (/^m(in|inor|enor)?$/.test(m[3] || '') ? 'm' : '');
}

// { tono, titulo }: el título sin la tonalidad ni los bpm, que se muestran aparte.
export function delNombre(nombre) {
  const limpio = String(nombre || '').replace(/\.(als|wav|mp3|m4a|ogg|flac|aif+)$/i, '')
    // "(G)" o "[122bpm]" pasan a ser un trozo más; "(En vivo)" se queda como está.
    .replace(/\s*[([]([^()[\]]*)[)\]]/g, (todo, dentro) => (leer(dentro) || BPM.test(dentro) ? ` - ${dentro}` : todo));
  const partes = limpio.split(SEPARADOR);
  let tono = '';
  // Se busca desde el final y nunca en el primer trozo (es el nombre de la canción).
  for (let i = partes.length - 1; i > 1; i -= 2) {
    if (BPM.test(partes[i])) partes.splice(i - 1, 2);
    else if (!tono && leer(partes[i])) { tono = leer(partes[i]); partes.splice(i - 1, 2); }
  }
  return { tono, titulo: partes.join('').replace(/[\s\-–—_|]+$/, '') };
}

// ---------- Por el audio ----------
const MAYOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MENOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let largo = 2; largo <= n; largo <<= 1) {
    const ang = (-2 * Math.PI) / largo;
    for (let i = 0; i < n; i += largo) {
      for (let k = 0; k < largo / 2; k++) {
        const c = Math.cos(ang * k), s = Math.sin(ang * k);
        const a = i + k, b = a + largo / 2;
        const x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
        re[b] = re[a] - x; im[b] = im[a] - y;
        re[a] += x; im[a] += y;
      }
    }
  }
}

function parecido(croma, perfil, tonica) {
  const mc = croma.reduce((s, v) => s + v) / 12, mp = perfil.reduce((s, v) => s + v) / 12;
  let arriba = 0, a = 0, b = 0;
  for (let i = 0; i < 12; i++) {
    const x = croma[(i + tonica) % 12] - mc, y = perfil[i] - mp;
    arriba += x * y; a += x * x; b += y * y;
  }
  return arriba / (Math.sqrt(a * b) || 1);
}

// audios: las pistas con notas (sin batería, click ni guía). Devuelve '' si no se oye nada.
export async function delAudio(audios) {
  if (!audios.length) return '';
  const hz = audios[0].sampleRate;
  const salto = Math.max(1, Math.round(hz / 11025));   // basta con las frecuencias graves y medias
  const N = 8192, fs = hz / salto;
  const datos = audios.map((a) => a.getChannelData(0));
  const largo = Math.max(...datos.map((d) => d.length));
  const ventanas = Math.min(160, Math.floor(largo / (N * salto)));
  const croma = new Array(12).fill(0);
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let v = 0; v < ventanas; v++) {
    const desde = Math.floor((v * (largo - N * salto)) / Math.max(1, ventanas - 1));
    for (let i = 0; i < N; i++) {
      let suma = 0;
      for (const d of datos) for (let k = 0; k < salto; k++) suma += d[desde + i * salto + k] || 0;
      re[i] = (suma / salto) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
      im[i] = 0;
    }
    fft(re, im);
    const esta = new Array(12).fill(0);
    for (let k = Math.ceil((55 * N) / fs); k < (2000 * N) / fs; k++) {
      const nota = 69 + 12 * Math.log2((k * fs) / N / 440);
      if (Math.abs(nota - Math.round(nota)) > 0.35) continue;   // entre dos notas: no cuenta
      esta[((Math.round(nota) % 12) + 12) % 12] += Math.hypot(re[k], im[k]);
    }
    const mayor = Math.max(...esta);
    if (mayor > 1) for (let i = 0; i < 12; i++) croma[i] += esta[i] / mayor;
    if (v % 20 === 19) await new Promise((r) => setTimeout(r));
  }
  if (!croma.some(Boolean)) return '';
  let mejor = '', puntaje = -2;
  for (let t = 0; t < 12; t++) {
    for (const [perfil, modo] of [[MAYOR, ''], [MENOR, 'm']]) {
      const p = parecido(croma, perfil, t);
      if (p > puntaje) { puntaje = p; mejor = NOTAS[t] + modo; }
    }
  }
  return mejor;
}
