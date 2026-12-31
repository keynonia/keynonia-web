(g => {
  const COLORES = { verde: '#1DB89A', azul: '#5B9DFF', naranja: '#E07A5F', rojo: '#E74C3C', morado: '#9B7FE8', amarillo: '#F1C40F', celeste: '#3498DB' }, TINTA = '#101116';
  const LISTA = [
    ['intro', 'Intro', 'I', 'verde', /^intro/, 'introduction introduccion', true], ['verso', 'Verso', 'V', 'azul', /^(verso|estrofa|verse)/, 'estrofa verse'],
    ['precoro', 'Pre-Coro', 'PC', 'naranja', /^pre ?(coro|chorus|estribillo)/, 'prechorus preestribillo'], ['coro', 'Coro', 'C', 'rojo', /^(coro|estribillo|chorus)/, 'chorus estribillo'],
    ['puente', 'Puente', 'P', 'morado', /^(puente|bridge)/, 'bridge'], ['interludio', 'Interludio', 'It', 'verde', /^(interludio|interlude|turnaround)/, 'interlude turnaround'],
    ['instrumental', 'Instrumental', 'Ins', 'verde', /^instrumental/, ''], ['refrain', 'Refrain', 'R', 'amarillo', /^(refrain|refran|tag)/, 'refran tag'],
    ['vamp', 'Vamp', 'Vp', 'amarillo', /^vamp/, '', true], ['repetir', 'Repetir', 'Rp', 'amarillo', /^(repetir|repite|repeat)/, 'repite repeat'],
    ['outro', 'Outro', 'O', 'verde', /^(outro|salida|out( |$))/, 'salida out', true], ['final', 'Final', 'F', 'verde', /^(final|ending|end( |$))/, 'ending end', true],
    ['post_coro', 'Post-Coro', 'PostC', 'naranja', /^post ?(coro|chorus|estribillo|c( |$))/, 'postchorus postestribillo postc'], ['solo', 'Solo', 'S', 'verde', /^solo/, ''],
    ['baje_intensidad', 'Baje Intensidad', 'Bi', 'verde', /^((baje|bajar|baja|subir|sube) intensidad|bajada|breakdown)/, 'bajaintensidad bajada breakdown'],
  ].map(([id, nombre, sigla, color, patron, otros, sinNumero = false]) => ({ id, nombre, sigla, color: COLORES[color], patron, otros: otros.split(' '), sinNumero }));
  const OTRO = { id: 'custom', nombre: 'Otro…', sigla: '+', color: COLORES.celeste };
  const plano = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), junto = t => plano(t).replace(/ /g, '');
  const ORDEN = [...LISTA].sort((a, b) => /^(precoro|post_coro)$/.test(b.id) - /^(precoro|post_coro)$/.test(a.id));
  const tipo = nombre => { const p = plano(nombre); return p ? ORDEN.find(x => x.patron.test(p)) ?? OTRO : null; };
  function oficial(nombre) {
    const t = String(nombre ?? '').replace(/\s+/g, ' ').trim(), m = /^(.*?)[\s-]*(\d+)?\s*(\(.*\))?\s*:?$/.exec(t), b = junto(m?.[1]), x = b && LISTA.find(q => junto(q.nombre) === b || q.otros.includes(b)); return x ? [x.nombre, m[2], m[3]].filter(Boolean).join(' ') : t || null;
  }
  g.Etiquetas = { LISTA, OTRO, TINTA, tipo, oficial };
})(typeof module === 'object' ? module.exports = {} : globalThis);
