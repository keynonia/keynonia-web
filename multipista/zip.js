// Empaqueta archivos en un .zip sin comprimir (los audios .ogg ya vienen comprimidos), en el navegador.
// Abre en Windows, Mac y Linux. Nombres en UTF-8 (tildes y «–» incluidos).
const TABLA = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

async function crc32(blob) {
  let c = 0xffffffff;
  const lector = blob.stream().getReader();
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    for (let i = 0; i < value.length; i++) c = TABLA[(c ^ value[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

const u16 = (n) => new Uint8Array([n & 255, (n >>> 8) & 255]);
const u32 = (n) => new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]);

// lista: [{ nombre, blob }] → Blob application/zip
export async function empaquetar(lista) {
  const codificar = new TextEncoder();
  const partes = [], central = [];
  let posicion = 0;
  const ahora = new Date();
  const hora = (ahora.getHours() << 11) | (ahora.getMinutes() << 5) | (ahora.getSeconds() >> 1);
  const fecha = ((ahora.getFullYear() - 1980) << 9) | ((ahora.getMonth() + 1) << 5) | ahora.getDate();
  for (const { nombre, blob } of lista) {
    const n = codificar.encode(nombre);
    const crc = await crc32(blob);
    const local = [u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(hora), u16(fecha), u32(crc), u32(blob.size), u32(blob.size), u16(n.length), u16(0), n];
    central.push([u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(hora), u16(fecha), u32(crc), u32(blob.size), u32(blob.size), u16(n.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(posicion), n]);
    partes.push(...local, blob);
    posicion += local.reduce((s, p) => s + p.length, 0) + blob.size;
  }
  const inicioCentral = posicion;
  let largoCentral = 0;
  for (const c of central) { partes.push(...c); largoCentral += c.reduce((s, p) => s + p.length, 0); }
  partes.push(u32(0x06054b50), u16(0), u16(0), u16(lista.length), u16(lista.length), u32(largoCentral), u32(inicioCentral), u16(0));
  return new Blob(partes, { type: 'application/zip' });
}
