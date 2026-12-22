// Comprime audio a Ogg Opus con el codificador del navegador (WebCodecs).
// El archivo guarda cuántas muestras sobran al principio y al final, así al abrirlo
// dura exactamente lo mismo que el original y las pistas no se desfasan.
export const HZ = 48000;
export const BLOQUE = 960;            // 20 ms
export const PAQUETES_POR_PAGINA = 50;

const CRC = Uint32Array.from({ length: 256 }, (_, i) => {
  let r = i << 24;
  for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
  return r >>> 0;
});

export function pagina(paquetes, granulo, serie, numero, tipo) {
  const tabla = [];
  for (const p of paquetes) {
    let n = p.length;
    for (; n >= 255; n -= 255) tabla.push(255);
    tabla.push(n);
  }
  const largo = 27 + tabla.length + paquetes.reduce((s, p) => s + p.length, 0);
  const bytes = new Uint8Array(largo);
  const v = new DataView(bytes.buffer);
  bytes.set([79, 103, 103, 83, 0, tipo]);   // "OggS"
  v.setBigUint64(6, BigInt(granulo), true);
  v.setUint32(14, serie, true);
  v.setUint32(18, numero, true);
  bytes[26] = tabla.length;
  bytes.set(tabla, 27);
  let pos = 27 + tabla.length;
  for (const p of paquetes) { bytes.set(p, pos); pos += p.length; }
  let crc = 0;
  for (const b of bytes) crc = ((crc << 8) ^ CRC[((crc >>> 24) ^ b) & 255]) >>> 0;
  v.setUint32(22, crc, true);
  return bytes;
}

export function cabeceras(canales, sobran, hzOriginal) {
  const head = new Uint8Array(19);
  const v = new DataView(head.buffer);
  head.set(new TextEncoder().encode('OpusHead'));
  head[8] = 1;
  head[9] = canales;
  v.setUint16(10, sobran, true);
  v.setUint32(12, hzOriginal, true);
  const tags = new Uint8Array(16);          // sin proveedor ni comentarios
  tags.set(new TextEncoder().encode('OpusTags'));
  return [head, tags];
}

// Remuestrea a 48 kHz (lo que usa Opus) y deja como máximo dos canales.
async function a48k(buffer) {
  const canales = Math.min(2, buffer.numberOfChannels);
  if (buffer.sampleRate === HZ && buffer.numberOfChannels === canales) return buffer;
  const off = new OfflineAudioContext(canales, Math.ceil(buffer.duration * HZ), HZ);
  const fuente = off.createBufferSource();
  fuente.buffer = buffer;
  fuente.connect(off.destination);
  fuente.start();
  return off.startRendering();
}

export const puedeComprimir = () => typeof AudioEncoder === 'function';

export async function comprimir(original, { bitrate = 192000, avance } = {}) {
  const buffer = await a48k(original);
  const canales = buffer.numberOfChannels;
  const paquetes = [];
  let sobran = 312;           // adelanto habitual de Opus; el codificador puede informar otro
  let fallo = null;
  const encoder = new AudioEncoder({
    output: (trozo, meta) => {
      const desc = meta?.decoderConfig?.description;
      if (desc) {
        const d = new Uint8Array(desc.buffer || desc, desc.byteOffset || 0, desc.byteLength);
        if (d.length >= 12) sobran = d[10] | (d[11] << 8);
      }
      const datos = new Uint8Array(trozo.byteLength);
      trozo.copyTo(datos);
      paquetes.push(datos);
    },
    error: (e) => { fallo = e; },
  });
  encoder.configure({ codec: 'opus', sampleRate: HZ, numberOfChannels: canales, bitrate });

  const total = buffer.length;
  const conCola = total + 2 * BLOQUE;   // silencio extra para que no se corte el final
  const origen = Array.from({ length: canales }, (_, c) => buffer.getChannelData(c));
  for (let desde = 0; desde < conCola; desde += BLOQUE) {
    const plano = new Float32Array(BLOQUE * canales);
    origen.forEach((datos, c) => plano.set(datos.subarray(desde, desde + BLOQUE), c * BLOQUE));
    const audio = new AudioData({
      format: 'f32-planar', sampleRate: HZ, numberOfFrames: BLOQUE, numberOfChannels: canales,
      timestamp: Math.round((desde / HZ) * 1e6), data: plano,
    });
    encoder.encode(audio);
    audio.close();
    if (encoder.encodeQueueSize > 100) {
      await new Promise((r) => setTimeout(r));
      avance?.(desde / conCola);
    }
    if (fallo) throw fallo;
  }
  await encoder.flush();
  encoder.close();
  if (fallo) throw fallo;

  const serie = Math.floor(Math.random() * 2 ** 32);
  const [head, tags] = cabeceras(canales, sobran, original.sampleRate);
  const paginas = [pagina([head], 0, serie, 0, 2), pagina([tags], 0, serie, 1, 0)];
  const fin = sobran + total;
  for (let i = 0; i < paquetes.length; i += PAQUETES_POR_PAGINA) {
    const grupo = paquetes.slice(i, i + PAQUETES_POR_PAGINA);
    const ultima = i + PAQUETES_POR_PAGINA >= paquetes.length;
    const granulo = ultima ? fin : Math.min(fin, (i + grupo.length) * BLOQUE);
    paginas.push(pagina(grupo, granulo, serie, paginas.length, ultima ? 4 : 0));
  }
  avance?.(1);
  return new Blob(paginas, { type: 'audio/ogg' });
}
