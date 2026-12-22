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

// Lee un .zip hecho por empaquetar() (sin compresión). Devuelve [{ nombre, blob }].
// Solo acepta lo que este mismo programa escribe: sin cifrado, sin ZIP64, sin compresión.
export async function leerZip(blob) {
  const MAX_ENTRADAS = 200;
  const cola = new Uint8Array(await blob.slice(Math.max(0, blob.size - 65557)).arrayBuffer());
  let fin = -1;
  for (let i = cola.length - 22; i >= 0; i--) {
    if (cola[i] === 0x50 && cola[i + 1] === 0x4b && cola[i + 2] === 5 && cola[i + 3] === 6) { fin = i; break; }
  }
  if (fin < 0) throw new Error('No es un archivo .zip válido');
  const v = new DataView(cola.buffer, fin);
  const total = v.getUint16(10, true), largoCentral = v.getUint32(12, true), inicioCentral = v.getUint32(16, true);
  if (total === 0xffff || largoCentral === 0xffffffff || inicioCentral === 0xffffffff) throw new Error('Zip demasiado grande');
  if (total > MAX_ENTRADAS) throw new Error('El zip trae demasiados archivos');
  if (inicioCentral + largoCentral > blob.size) throw new Error('El zip está incompleto');
  const central = new Uint8Array(await blob.slice(inicioCentral, inicioCentral + largoCentral).arrayBuffer());
  const c = new DataView(central.buffer);
  const decodificar = new TextDecoder('utf-8', { fatal: false });
  const salida = [];
  let p = 0;
  for (let k = 0; k < total; k++) {
    if (p + 46 > central.length || c.getUint32(p, true) !== 0x02014b50) throw new Error('El zip está dañado');
    const banderas = c.getUint16(p + 8, true), metodo = c.getUint16(p + 10, true);
    const comprimido = c.getUint32(p + 20, true), real = c.getUint32(p + 24, true);
    const n = c.getUint16(p + 28, true), extra = c.getUint16(p + 30, true), comentario = c.getUint16(p + 32, true);
    const desde = c.getUint32(p + 42, true);
    const nombre = decodificar.decode(central.subarray(p + 46, p + 46 + n));
    p += 46 + n + extra + comentario;
    if (nombre.endsWith('/')) continue;
    if (banderas & 1) throw new Error('El zip está cifrado');
    if (metodo !== 0 || comprimido !== real) throw new Error('El zip trae archivos comprimidos que este programa no abre');
    if (comprimido === 0xffffffff || desde === 0xffffffff) throw new Error('Zip demasiado grande');
    const local = new DataView(await blob.slice(desde, desde + 30).arrayBuffer());
    if (local.getUint32(0, true) !== 0x04034b50) throw new Error('El zip está dañado');
    const inicio = desde + 30 + local.getUint16(26, true) + local.getUint16(28, true);
    if (inicio + real > blob.size) throw new Error('El zip está incompleto');
    salida.push({ nombre, blob: blob.slice(inicio, inicio + real) });
  }
  return salida;
}
