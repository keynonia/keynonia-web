(g => {
  const cita = t => { const m = /^(.+) (\d+):(\d+)(?:-(\d+))? \(([^()]+)\)$/.exec(t ?? ''); return m && { nombre: m[1], capitulo: +m[2], desde: +m[3], hasta: +(m[4] ?? m[3]), sigla: m[5] }; };
  const capitulo = t => { const m = /^(.+) (\d+) \(([^()]+)\)$/.exec(t ?? ''); return m && { nombre: m[1], capitulo: +m[2], sigla: m[3], entero: true }; };
  const limpio = t => String(t ?? '').trim().split(/\s+/).join(' ');
  const versos = ds => { const r = []; for (const d of ds) for (const v of d.versos ?? []) if (v.n != null || !r.length) r.push({ n: v.n, texto: limpio(v.texto) }); else r.at(-1).texto += ' ' + limpio(v.texto); return r; };
  function leer(x) {
    if (x?.tipo !== 'biblia' || !x.diapositivas?.length || !x.diapositivas.every(d => d.versos?.length && !d.fondo)) return null; const c = cita(x.titulo) ?? capitulo(x.titulo), vs = versos(x.diapositivas); if (!c || vs.some(v => v.n == null)) return null;
    return { ...c, corto: /^(.+) \d+:\d+/.exec(x.diapositivas[0].refCorta ?? '')?.[1] ?? c.nombre, vs };
  }
  function armar({ nombre, corto, capitulo: c, sigla, entero }, partes) {
    const uno = (n, d, h, l = '') => `${n} ${c}:${d}${l}${h !== d ? '-' + h : ''}`, a = partes[0][0].v, z = partes.at(-1).at(-1).v, con = t => `${t} (${sigla})`;
    return partes.map((g, i) => { const d = g[0].v, h = g.at(-1).v, l = g.length === 1 ? g[0].letra : '', [p, q] = entero ? [d, h] : [a, z]; return { etiqueta: uno(nombre, d, h, l), lineas: [g.map(x => x.texto).join(' ')], versos: g.map(({ n, texto }) => ({ n, texto })), referencia: con(uno(nombre, d, h, l)), refCorta: con(uno(corto, d, h, l)), pasaje: con(uno(nombre, p, q)), pasajeCorto: con(uno(corto, p, q)), ultima: entero ? partes[i + 1]?.[0].v !== h : i === partes.length - 1 }; });
  }
  const sinDividir = x => { const p = leer(x); return p ? { ...x, diapositivas: armar(p, p.vs.map(v => [{ ...v, v: v.n }])) } : x; };
  const mismo = (a, b) => { if (a?.titulo !== b?.titulo) return false; const p = leer(a), q = leer(b); return !!p && !!q && JSON.stringify(p.vs) === JSON.stringify(q.vs); };
  const NEXO = /^(y|e|o|u|ni|que|para|porque|pues|como|cuando|donde|mas|pero|sino|según|segun|hasta|desde|con|sin|sobre|entre|por|en|a|de)$/i, FLOJA = /^(el|la|los|las|un|una|unos|unas|y|e|o|u|ni|a|al|de|del|en|con|por|para|que|se|no|lo|le|les|su|sus|mi|mis|tu|tus|te|me|os|nos|como|sin|más|muy|es)$/i;
  function costoCorte(antes, despues) { if (/[.!?…]["»”’')\]]*$/.test(antes)) return 0; if (/[;:]["»”’')\]]*$/.test(antes)) return 5; if (/[,—–]["»”’')\]]*$/.test(antes)) return 12; return (FLOJA.test(antes) ? 85 : NEXO.test(despues.replace(/^[¿¡"«“(]+/, '')) ? 38 : 62); }
  function trozos(ps, cabe, lleno) {
    const n = ps.length; if (!n || cabe(0, n)) return [ps.slice()]; const mejor = Array(n + 1).fill(Infinity), va = Array(n + 1).fill(n); mejor[n] = 0;
    for (let i = n - 1; i >= 0; i--) for (let j = i + 1; j <= n && (j === i + 1 || cabe(i, j)); j++) { const c = 100 + 70 * (1 - Math.min(1, lleno(i, j))) ** 2 + (j - i === 1 ? 150 : j - i === 2 ? 50 : 0) + (j < n ? costoCorte(ps[j - 1], ps[j]) : 0) + mejor[j]; if (c < mejor[i]) { mejor[i] = c; va[i] = j; } }
    const r = []; for (let i = 0; i < n; i = va[i]) r.push(ps.slice(i, va[i])); return r;
  }
  g.Pasajes = { cita, versos, leer, armar, sinDividir, mismo, trozos, limpio };
})(typeof module === 'object' ? module.exports = {} : globalThis);
