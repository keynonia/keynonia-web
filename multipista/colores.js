// Paleta de Keynonia y qué color le toca a cada tipo de sección.
export const PALETA = {
  verde: '#1DB89A', azul: '#5B9DFF', naranja: '#E07A5F', rojo: '#E74C3C',
  morado: '#9B7FE8', amarillo: '#F1C40F', celeste: '#3498DB', gris: '#8a8f98',
};

// Se compara sin tildes, guiones ni mayúsculas. El orden importa: pre y post antes que coro.
const REGLAS = [
  [/^pre ?(coro|chorus|estribillo)/, 'naranja'],
  [/^post ?(coro|chorus|estribillo)/, 'naranja'],
  [/^(coro|estribillo|chorus)/, 'rojo'],
  [/^(verso|estrofa|verse)/, 'azul'],
  [/^(puente|bridge)/, 'morado'],
  [/^(refrain|vamp|repetir|repite|tag)/, 'amarillo'],
  [/^(intro|interludio|interlude|instrumental|solo|outro|final|ending|salida|banda|(baje|bajar|baja|subir|sube) intensidad)/, 'verde'],
];

export const plano = (nombre) => String(nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export const colorDe = (nombre) => {
  const n = plano(nombre);
  return PALETA[REGLAS.find(([patron]) => patron.test(n))?.[1] || 'gris'];
};

// Color y lugar de cada instrumento (Set List y DAW). Las pistas se muestran siempre en este orden:
// click, guía, percusiones, guitarra acústica, eléctricas, piano, teclados, lo demás, bajos y voces.
const PASTEL = '#f7e29c';
export const COLOR_CANAL = {
  click: '#ffffff', guia: '#ffffff', bateria: '#e5534b', loop: '#e5534b', guitarra: '#f1c40f', piano: '#8ec7f7',
  teclas: '#4a7bdc', fondos: '#4a7bdc', metales: PASTEL, otros: PASTEL, bajo: '#c9a47c', voces: PASTEL,
};
const LUGAR = { click: 0, guia: 1, bateria: 2, loop: 3, guitarra: 5, piano: 6, teclas: 7, fondos: 8, metales: 9, otros: 10, bajo: 11, voces: 12 };

// La guitarra acústica se reconoce por el nombre («Acústica», «Acoustic», «AG 1»…); las demás son eléctricas.
const ACUSTICA = /ac[uú]st|acoustic|\ba\.?\s?g\.?(t|tr)?\s?\d*\b|\bac\b|\baco\b/i;
const esAcustica = (t) => t.ch === 'guitarra' && ACUSTICA.test(String(t.name || '').replace(/_/g, ' '));

export const colorPista = (t) => (esAcustica(t) ? PASTEL : COLOR_CANAL[t.ch] || PASTEL);
const lugar = (t) => (esAcustica(t) ? 4 : LUGAR[t.ch] ?? LUGAR.otros);
// Entre dos del mismo lugar se respeta el orden que ya tenían.
export const ordenarPistas = (pistas) => [...pistas].sort((a, b) => lugar(a) - lugar(b));
