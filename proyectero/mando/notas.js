(function (raiz, f) { const m = f(); if (typeof module === 'object' && module.exports) module.exports = m; else raiz.Notas = m; })(globalThis, () => {
  const ACCIONES = [['logoSi', 0, 'Logo'], ['logoNo', 1, 'Quitar logo'], ['negroSi', 2, 'Negro'], ['negroNo', 3, 'Quitar negro'], ['limpiarSi', 4, 'Limpiar'], ['limpiarNo', 5, 'Volver la letra'],
    ['listaAntes', 6, 'Elemento anterior'], ['listaSigue', 7, 'Elemento siguiente'], ['antes', 8, 'Diapositiva anterior'], ['sigue', 9, 'Diapositiva siguiente'], ['inicio', 10, 'Inicio de la canción'], ['repetir', 11, 'Inicio de la diapositiva'],
    ['pausar', 12, 'Pausar o seguir'], ['tocar', 13, 'Reproducir'], ['pausa', 14, 'Pausa'], ['lista', 15, 'Elemento N.º'], ['diapositiva', 16, 'Diapositiva N.º']];
  const deSiempre = () => Object.fromEntries(ACCIONES.map(([k, n]) => [k, n]));
  const ORDEN = { logoSi: ['capa', { cual: 'logo', si: true }], logoNo: ['capa', { cual: 'logo', si: false }], negroSi: ['capa', { cual: 'negro', si: true }], negroNo: ['capa', { cual: 'negro', si: false }], limpiarSi: ['capa', { cual: 'limpio', si: true }], limpiarNo: ['capa', { cual: 'limpio', si: false }],
    listaAntes: ['moverLista', { hacia: 'anterior' }], listaSigue: ['moverLista', { hacia: 'siguiente' }], antes: ['mover', { hacia: 'anterior' }], sigue: ['mover', { hacia: 'siguiente' }], inicio: ['extremo', { cual: 'inicio' }], repetir: ['repetirDiapositiva', {}], pausar: ['reproducir', { modo: 'cambiar' }], tocar: ['reproducir', { modo: 'si' }], pausa: ['reproducir', { modo: 'no' }] };
  function leer(datos, canal = 0) { const [s, nota, vel] = datos; return (s & 0xf0) === 0x90 && vel > 0 && (!canal || (s & 15) + 1 === canal) ? { nota, vel } : null; }
  function orden({ nota, vel }, notas) { const k = ACCIONES.find(([c]) => notas[c] === nota)?.[0]; return !k ? null : k === 'lista' ? ['numeroLista', { n: vel }] : k === 'diapositiva' ? ['numeroDiapositiva', { n: vel }] : ORDEN[k]; }
  function cambios(a, b, notas) {
    const r = [], n = (k, v = 127) => { if (Number.isInteger(notas[k])) r.push([notas[k], v]); }; if (!a) return r;
    const lugar = e => e.vivo?.clave ? e.lista.findIndex(x => x.clave === e.vivo.clave) + 1 : 0, nuevo = b.vivo && (b.vivo.clave !== a.vivo?.clave || b.vivo.item.titulo !== a.vivo?.item.titulo), l = lugar(b);
    if (nuevo && l && l < 128) n('lista', l); if (b.vivo && b.vivo.i < 127 && (nuevo ? b.vivo.i > 0 : b.vivo.i !== a.vivo.i)) n('diapositiva', b.vivo.i + 1);
    for (const [c, k] of [['logo', 'logo'], ['negro', 'negro'], ['limpio', 'limpiar']]) if (a[c] !== b[c]) n(k + (b[c] ? 'Si' : 'No')); return r;
  }
  return { ACCIONES, deSiempre, leer, orden, cambios };
});
