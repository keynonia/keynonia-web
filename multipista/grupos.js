// A qué grupo va cada pista según cómo se llama. El orden de las reglas importa
// ("Voz guía" es guía, "Alto Sax" es metal, "Synth Bass" es bajo, "Drum Loop" es percusión).
const REGLAS = [
  ['guia', /gu[ií]a|guide|\bcues?\b/i],
  ['click', /click|metr[oó]nom/i],
  ['metales', /metal|brass|trompet|tromb|\bsax|horns?\b/i],
  ['voces', /voz|voces|voice|vox|vocal|choir|\bcoros?\b|\bbgvs?\b|\bbvs?\b|back(ing)? ?voc|soprano|\balto\b|contralto|\btenor|bar[ií]tono/i],
  ['loop', /loop|perc|shaker|pander|tamb|clap|palmas|conga|bongo/i],
  ['bateria', /bater[ií]a|drum|kick|snare|hi.?hat|\btoms?\b|overhead|cymbal|platillo|bombo|caja\b/i],
  ['bajo', /bajo|bass/i],
  ['piano', /piano/i],
  ['teclas', /\bkeys?\b|keyboard|tecla|[oó]rgan|rhodes|wurl/i],   // órganos, keys, rhodes…: aparte del piano
  ['guitarra', /guit|gtr|ac[uú]st|el[eé]ctric|acoustic|electric|\b[ae]\.?g\.?\s?\d*\b/i],
  ['fondos', /fondo|\bpads?\b|string|cuerda|synth|sinte|atmos|ambient|orquest|orchestr|cello|violin/i],
];

// Primero el nombre de la pista; el del archivo solo si el primero no dice nada.
// Lo que se ve como nombre de la pista: el click y la guía siempre se llaman CLICK y GUIA, aunque el archivo traiga el tempo u otro texto.
export const nombreVisible = (t) => (t.ch === 'click' ? 'CLICK' : t.ch === 'guia' ? 'GUIA' : t.name);

export function grupoDe(nombre, archivo = '') {
  for (const texto of [nombre, archivo]) {
    const limpio = String(texto || '').replace(/_/g, ' ');
    const regla = REGLAS.find(([, patron]) => patron.test(limpio));
    if (regla) return regla[0];
  }
  return 'otros';
}
