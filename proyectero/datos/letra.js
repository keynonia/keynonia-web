(g => {
  const ETIQUETA = /^\s*(verse|verso|chorus|coro|bridge|puente|pre-?chorus|pre-?coro|intro|ending|final|tag|slide|interlude|interludio|outro|instrumental|estrofa|title|blank|end|introduction|misc|repetir|vamp|refrain|solo|post-?\s?(?:chorus|coro)|pre coro|baj[ea] intensidad)\s*(\d+)?\s*(\(.*\))?\s*:?\s*$/i;
  const armar = lineas => { const e = ETIQUETA.test(lineas[0]) ? lineas[0].trim() : null; return { etiqueta: e, lineas: e ? lineas.slice(1) : lineas.slice() }; };
  const aTexto = ds => ds.map(d => [...(d.etiqueta ? [d.etiqueta] : []), ...d.lineas.map(l => l.trim() ? l : '_')].join('\n')).join('\n\n');
  function deTexto(t) {
    const s = []; let act = []; const fin = () => { if (act.length) s.push(armar(act)); act = []; };
    for (const l of String(t ?? '').replace(/\r\n?/g, '\n').split('\n')) l.trim() ? act.push(l.trim() === '_' ? '' : l) : fin();
    fin(); return s;
  }
  function repartir(d, n) {
    const g = []; if (n) { const l = d.lineas.filter(x => x.trim()); for (let i = 0; i < l.length; i += n) g.push(l.slice(i, i + n)); }
    else { let a = []; for (const l of [...d.lineas, '']) { if (l.trim()) a.push(l); else if (a.length) { g.push(a); a = []; } } }
    return g.length ? g.map((lineas, i) => ({ etiqueta: i ? null : d.etiqueta, lineas })) : [{ etiqueta: d.etiqueta, lineas: [...d.lineas] }];
  }
  g.Letra = { ETIQUETA, armar, aTexto, deTexto, repartir };
})(typeof module === 'object' ? module.exports = {} : globalThis);
