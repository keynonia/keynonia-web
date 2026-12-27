// La misma canción puede tener otros códigos (id) de pista en dos lugares: la copia de quien la creó y la del catálogo.
// Aquí se reconocen por nombre y grupo, y solo si no hay duda: ningún código en común, la misma cantidad y todas calzan
// una a una. Si alguien quitó, agregó o cambió pistas, no se adivina nada (devuelve null).
const seña = (t) => `${t.ch || ''}|${(t.name || '').trim().toLowerCase()}`;
export function emparejar(desde = [], hacia = []) {
  if (!desde.length || desde.length !== hacia.length) return null;
  const ids = new Set(hacia.map((t) => t.id));
  if (desde.some((t) => ids.has(t.id))) return null;
  const porSeña = new Map(hacia.map((t) => [seña(t), t.id]));
  if (porSeña.size !== hacia.length || new Set(desde.map(seña)).size !== desde.length) return null;
  if (!desde.every((t) => porSeña.has(seña(t)))) return null;
  return new Map(desde.map((t) => [t.id, porSeña.get(seña(t))]));
}
// La configuración con los códigos de «hacia» (también donde se nombran dentro, como en la automatización).
export function traducir(cfg, hacia) {
  const pares = emparejar(cfg?.tracks, hacia);
  if (!pares) return cfg;
  let texto = JSON.stringify(cfg);
  for (const [a, b] of pares) texto = texto.split(a).join(b);
  return JSON.parse(texto);
}
// Segundos de un WAV leyendo solo su encabezado; 0 si no es WAV.
export async function segundosWav(blob) {
  try {
    const v = new DataView(await blob.slice(0, 4096).arrayBuffer());
    const s = (i) => String.fromCharCode(v.getUint8(i), v.getUint8(i + 1), v.getUint8(i + 2), v.getUint8(i + 3));
    if (s(0) !== 'RIFF' || s(8) !== 'WAVE') return 0;
    let porSegundo = 0;
    for (let i = 12; i + 8 <= v.byteLength; i += 8 + v.getUint32(i + 4, true) + (v.getUint32(i + 4, true) % 2)) {
      if (s(i) === 'fmt ') porSegundo = v.getUint32(i + 16, true);
      if (s(i) === 'data') return porSegundo ? Math.min(v.getUint32(i + 4, true), blob.size - i - 8) / porSegundo : 0;
    }
  } catch { /* no se pudo leer */ }
  return 0;
}
