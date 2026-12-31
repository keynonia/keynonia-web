const nodo = (tag, clase, ...hijos) => { const n = document.createElement(tag); if (clase) n.className = clase; n.append(...hijos); return n; };
const a64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const urlDe = a => a ? '/proyectero/medio/archivo/' + a64(a) : null;
const LETRA_MAX = 0.1157; // del alto, el mismo máximo que tienes en EasyWorship

function capaFondo(f, { quieto = true, sonido = false, aviso = false } = {}) {
  const c = nodo('div', 'fondoL'); if (!f || f.tipo === 'nada') return c;
  if (f.tipo === 'color') { c.style.background = f.color; return c; }
  if (f.tipo === 'camara') { if (!quieto) return camaraViva(f, { sonido, aviso }); if (f.mini) { const i = nodo('img'); i.style.objectFit = 'cover'; i.src = urlDe(f.mini); i.onerror = () => i.remove(); c.append(i); } else if (typeof icono === 'function') { c.classList.add('dibujoL'); c.append(icono(f.dibujo ?? 'camara')); } return c; } // quieta: su miniatura
  const cabe = { mantener: 'contain', estirar: 'fill' }[f.proporcion] ?? 'cover';
  if (f.tipo === 'imagen' || (quieto && (f.mini || f.medio))) {
    const i = nodo('img'); i.style.objectFit = cabe; i.loading = 'lazy'; i.decoding = 'async';
    i.onerror = () => i.remove(); i.src = quieto && f.medio ? '/proyectero/medio/mini/' + f.medio : urlDe(f.tipo === 'imagen' ? f.archivo ?? f.mini : f.mini) ?? ''; c.append(i);
  } else if (f.tipo === 'video' && f.archivo && quieto) { const v = nodo('video'); v.style.objectFit = cabe; v.muted = true; v.preload = 'metadata'; v.onerror = () => v.remove(); v.src = urlDe(f.archivo) + '#t=1'; c.append(v);
  } else if (f.tipo === 'video' && f.archivo && !quieto) {
    const v = nodo('video'); v.style.objectFit = cabe; v.autoplay = true; v.loop = f.repetir !== false; v.muted = !sonido; v.volume = (f.volumen ?? 100) / 100; v.onerror = () => v.remove(); v.src = urlDe(f.archivo); c.append(v);
  }
  return c;
}
const EJE = { izquierda: 'left', centro: 'center', derecha: 'right' }, LUGAR = { arriba: 'flex-start', centro: 'center', abajo: 'flex-end' };
const conAlfa = (c, o) => c + Math.round(o * 2.55).toString(16).padStart(2, '0'), haySombra = l => ['sombraColor', 'sombraAngulo', 'sombraDistancia', 'sombraDesenfoque', 'sombraOpacidad'].some(k => l[k] !== undefined);
const SOMBRA = { sombraColor: '#000000', sombraAngulo: 45, sombraDistancia: 5, sombraDesenfoque: 6, sombraOpacidad: 100 }, CONTORNO = { contornoColor: '#000000', contornoUnion: 'round', contornoTamano: 4, contornoOpacidad: 100 };
function vestir(n, l) {
  l ??= {}; const s = n.style, conC = l.contorno && l.contorno !== 'no', q = { ...SOMBRA, ...l }, r = q.sombraAngulo * Math.PI / 180, sombra = `${(Math.cos(r) * q.sombraDistancia / 100).toFixed(3)}em ${(Math.sin(r) * q.sombraDistancia / 100).toFixed(3)}em ${q.sombraDesenfoque / 100}em ${conAlfa(q.sombraColor, q.sombraOpacidad)}`;
  const fs = [l.fuente, 'Tahoma', ...(OP?.avanzado?.reemplazo ?? [])].filter(Boolean); s.fontFamily = fs.map(f => JSON.stringify(f)).join(', ') + ', sans-serif';
  if (l.color) s.color = l.color; if (l.negrita !== undefined) s.fontWeight = l.negrita ? 700 : 400; if (l.cursiva !== undefined) s.fontStyle = l.cursiva ? 'italic' : 'normal'; if (l.subrayado) { s.textDecoration = 'underline'; s.textUnderlineOffset = '.12em'; }
  if (l.mayusculas) s.textTransform = 'uppercase'; if (l.alinear) s.textAlign = EJE[l.alinear];
  if (l.sombra === false || conC) s.textShadow = 'none'; else if (haySombra(l)) s.textShadow = sombra; if (l.opacidad !== undefined) s.opacity = l.opacidad / 100;
  if (conC) { n.dataset.contorno = JSON.stringify({ ...CONTORNO, ...l, como: l.contorno, sombra: l.sombra === false ? '' : ` drop-shadow(${sombra})` }); }
}
let nFiltro = 0; const SVG = 'http://www.w3.org/2000/svg', parteF = (f, tag, at) => { const n = document.createElementNS(SVG, tag); for (const k in at) n.setAttribute(k, at[k]); f.append(n); return n; };
function contornar(raiz) {
  for (const n of [raiz, ...raiz.querySelectorAll('[data-contorno]')]) {
    if (!n.dataset.contorno) continue; const q = JSON.parse(n.dataset.contorno), px = parseFloat(getComputedStyle(n).fontSize) * q.contornoTamano / 100, id = 'cont' + ++nFiltro; n.querySelector(':scope > svg')?.remove();
    const svg = document.createElementNS(SVG, 'svg'); svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.cssText = 'position:absolute'; const f = parteF(svg, 'filter', { id, x: '-10%', y: '-30%', width: '120%', height: '160%', 'color-interpolation-filters': 'sRGB' });
    const crecer = (r, dentro, res) => {
      if (q.contornoUnion === 'miter') return parteF(f, 'feMorphology', { in: 'SourceAlpha', operator: dentro ? 'erode' : 'dilate', radius: r, result: res });
      const k = q.contornoUnion === 'bevel' ? 8 : 16; for (let i = 0; i < k; i++) { const g = i * 2 * Math.PI / k; parteF(f, 'feOffset', { in: 'SourceAlpha', dx: (Math.cos(g) * r).toFixed(2), dy: (Math.sin(g) * r).toFixed(2), result: res + 'o' }); parteF(f, 'feComposite', { in: res + 'o', in2: i ? res : 'SourceAlpha', operator: dentro ? 'in' : 'over', result: res }); }
    };
    const af = q.como === 'exterior' ? px : q.como === 'centro' ? px / 2 : 0, ad = px - af; if (af) crecer(af, false, 'fuera'); if (ad) crecer(ad, true, 'nucleo');
    parteF(f, 'feFlood', { 'flood-color': q.contornoColor, 'flood-opacity': q.contornoOpacidad / 100, result: 'tinta' }); parteF(f, 'feComposite', { in: 'tinta', in2: af ? 'fuera' : 'SourceAlpha', operator: 'in', result: 'borde0' }); parteF(f, 'feComposite', { in: 'borde0', in2: ad ? 'nucleo' : 'SourceAlpha', operator: 'out', result: 'borde' });
    const m = parteF(f, 'feMerge', {}); for (const x of ['SourceGraphic', 'borde']) parteF(m, 'feMergeNode', { in: x }); n.append(svg); n.style.filter = `url(#${id})` + q.sombra;
  }
}
function guardarBorde(n) { n.dataset.borde = n.dataset.contorno ?? ''; delete n.dataset.contorno; n.style.filter = ''; }
function bordear(n) {
  for (const x of n.children) { const px = getComputedStyle(x).fontSize, f = n.dataset.borde && n.dataset.borde + px; if (x.borde === f) continue; x.borde = f; x.querySelector(':scope > svg')?.remove(); x.style.filter = ''; delete x.dataset.contorno; if (f) { x.dataset.contorno = n.dataset.borde; contornar(x); } }
}
function decir(n, t) { let x = n.firstElementChild; if (!x) { x = nodo('span'); x.style.display = 'inline-block'; x.append(nodo('span')); n.replaceChildren(x); } if (x.firstElementChild.textContent !== t) x.firstElementChild.textContent = t; bordear(n); }
const PALABRAS = ['Dios', 'Señor', 'Jesús', 'Jesucristo', 'Cristo', 'Jehová', 'Espíritu Santo', 'Padre', 'Rey', 'Cordero', 'Salvador', 'Emanuel'];
const escapar = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function escribir(t, l) {
  if (l?.primera) t = t.replace(/^([^\p{L}]*)(\p{L})/u, (_, a, b) => a + b.toUpperCase());
  if (l?.conPalabras) for (const p of l.palabras ?? PALABRAS) t = t.replace(new RegExp('(?<!\\p{L})' + escapar(p) + '(?!\\p{L})', 'giu'), m => m === m.toUpperCase() && m.length > 1 ? m : p); return t;
}
const conFondoDe = (n, color, op) => { n.style.background = op ? conAlfa(color, op) : 'transparent'; };
const suelta = (o, k) => { const { tamano, alinear, lugar, opacidad, margIzq, margDer, margArr, margAba, ...b } = o?.base ?? {}; return { ...b, ...o?.[k] }; };
function vestirSuelto(n, l, medida) { vestir(n, l); n.style.fontSize = `calc(${medida} * ${(l.tamano ?? 100) / 100})`; }
let OP = null;
function pintarFranja(n, etiqueta) { const e = Etiquetas.tipo(etiqueta); n.style.removeProperty('--franja'); n.style.removeProperty('--tinta'); if (e) { n.style.setProperty('--franja', e.color); n.style.setProperty('--tinta', Etiquetas.TINTA); } }
const conLetra = d => d.lineas.some(l => l.trim());
const letraDe = (o, tipo, propia) => ({ ...o?.base, ...(tipo === 'biblia' ? o?.letraBiblia : o?.letra), ...propia });
function extraDe(o, x) {
  if (!o) return {}; const cancion = x.tipo === 'cancion', primera = x.primera ?? (x.diapositivas ? x.diapositivas.findIndex(conLetra) === x.i : true);
  return { parte: o.etiqueta && cancion, lParte: suelta(o, 'letraEtiqueta'), numeros: o.numeros, lNumeros: suelta(o, 'letraNumeros'), referencia: o.verReferencia ? o.referencia : 'no', lReferencia: suelta(o, 'letraReferencia'), sangria: o.sangria, espacio: o.espacio, soloReferencia: o.soloReferencia, completo: o.pasajeCompleto, corta: o.abreviar,
    derechos: o.derechos && cancion && (primera || o.derechosPrimera === false) ? [x.autor, x.derechos, o.licencia && 'Licencia ' + o.licencia].filter(Boolean).join(' · ') : '', lDerechos: suelta(o, 'letraDerechos') };
}
const refDe = (d, x) => (x.completo ? (x.corta ? d.pasajeCorto : d.pasaje) : x.corta ? d.refCorta : null) ?? d.referencia;
function renglones(lineas, l) { return lineas.map(t => { const p = nodo('p'); t = escribir(t, l) || '\u00a0'; if (l?.posicion) { const s = nodo('span', '', t); s.style.cssText = 'font-size:.6em;vertical-align:' + l.posicion; p.append(s); } else p.textContent = t; return p; }); }
function capaTexto(d, tipo, letra, extra = {}, hermanas) {
  const c = nodo('div', 'textoL' + (tipo === 'biblia' ? ' biblia' : '')); if (!d) return c; const l = letra ?? {}, x = extra, m = k => (l[k] ?? 4) + '%', biblia = tipo === 'biblia';
  c.style.inset = [m('margArr'), m('margDer'), m('margAba'), m('margIzq')].join(' '); c.dataset.alto = 1 - ((l.margArr ?? 4) + (l.margAba ?? 4)) / 100; c.dataset.escala = (l.tamano ?? 100) / 100; if (l.auto === false) c.dataset.fija = '1'; if (l.lugar) c.style.alignItems = LUGAR[l.lugar];
  const t = nodo('div', 'letraL'), v = nodo('div', 'versosL'); vestir(v, l); if (l.color) t.style.color = l.color; if (l.alinear) t.style.textAlign = EJE[l.alinear]; if (l.partir === false) t.style.whiteSpace = 'nowrap';
  if (!(biblia && x.soloReferencia)) {
    if (biblia && d.versos) { const p = nodo('p'); d.versos.forEach((q, i) => { if (i) p.append(' '); if (x.numeros && q.n) { const n = nodo('span', 'numL', String(q.n)); vestirSuelto(n, x.lNumeros, '.6em'); p.append(n, '\u00a0'); } p.append(escribir(q.texto, l)); }); if (l.posicion) { const s = nodo('span'); s.style.cssText = 'font-size:.6em;vertical-align:' + l.posicion; s.append(...p.childNodes); p.append(s); } v.append(p); } else v.append(...renglones(d.lineas, l)); t.append(v);
  }
  c.append(t); const mas = (texto, clase, antes, letraS, medida) => { if (!texto) return null; const n = nodo('p', clase, texto); vestirSuelto(n, letraS ?? {}, medida); antes ? t.prepend(n) : t.append(n); return n; };
  if (d.referencia && x.referencia !== 'no' && (x.referencia !== 'pasaje' || (d.ultima ?? true))) { const antes = x.referencia === 'antes', r = mas(refDe(d, x), 'refL', antes, x.lReferencia, '.62em'); if (x.sangria) r.style.paddingInline = '1.5em'; if (x.espacio) r.style.setProperty(antes ? 'margin-bottom' : 'margin-top', '1.3em', 'important'); }
  mas(x.parte && conLetra(d) && d.etiqueta, 'parteL', true, x.lParte, '.5em'); mas(x.derechos, 'refL', false, x.lDerechos, '.5em');
  if (l.igualar && l.auto !== false && !biblia && hermanas) { c.hermanas = hermanas.filter(h => h.some(q => q.trim())); c.letra = l; } return c;
}
const igualadas = new Map();
function ajustar(c) {
  const t = c.querySelector('.letraL'); if (!t || !c.clientHeight) return;
  const cabe = s => { t.style.fontSize = s + 'px'; return t.offsetHeight <= c.clientHeight && t.scrollWidth <= t.clientWidth + 1; }, tope = c.clientHeight / (c.dataset.alto || .92) * LETRA_MAX * (c.dataset.escala || 1);
  const mayor = tope => { let a = 1, b = tope; if (cabe(b)) return b; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (cabe(m)) a = m; else b = m; } return a; };
  let s = tope; if (!c.dataset.fija) s = mayor(tope);
  if (c.hermanas) { const k = JSON.stringify([c.hermanas, c.letra, c.clientWidth, c.clientHeight]), v = t.querySelector('.versosL'); let m = igualadas.get(k); if (m === undefined) { m = tope; const eran = [...v.childNodes]; for (const h of c.hermanas) { v.replaceChildren(...renglones(h, c.letra)); m = Math.min(m, mayor(m)); } v.replaceChildren(...eran); if (igualadas.size > 400) igualadas.clear(); igualadas.set(k, m); } s = Math.min(s, m); }
  t.style.fontSize = s + 'px'; contornar(t);
}
const lamina = (d, fondo, tipo, letra, extra, hermanas) => nodo('div', 'lamina', capaFondo(fondo), capaTexto(d, tipo, letra, extra, hermanas));
const laminaDe = (x, i, sinLetra) => { const o = OP?.publico; return lamina(sinLetra ? null : x.diapositivas[i], x.diapositivas[i]?.fondo ?? x.fondo, x.tipo, letraDe(o, x.tipo, x.letra), extraDe(o, { ...x, i }), x.diapositivas.map(d => d.lineas)); };
function partirVerso(v, o, letra, x, caja) {
  const c = capaTexto({ versos: [{ n: v.n, texto: v.texto }], lineas: [v.texto], etiqueta: null }, 'biblia', { ...letra, partir: true }, x), t = c.querySelector('.letraL'), p = c.querySelector('.versosL p'); caja.replaceChildren(c); if (!p) return [v.texto];
  t.style.fontSize = c.clientHeight / c.dataset.alto * LETRA_MAX * c.dataset.escala + 'px'; const alto = q => Math.round(q.offsetHeight / parseFloat(getComputedStyle(q).lineHeight)); if (alto(p) <= o.lineas) return [v.texto];
  const ps = v.texto.split(' '), w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); let ult = null; while (w.nextNode()) ult = w.currentNode; const vistas = ult.data.trim().split(/\s+/); if (vistas.length !== ps.length) return [v.texto];
  const spans = vistas.map(z => { const s = nodo('span', '', z); s.style.whiteSpace = 'nowrap'; return s; }), hueco = nodo('span', '', '\u00a0'), num = p.querySelector('.numL'); ult.replaceWith(...spans.flatMap(s => [s, ' ']), hueco); const mide = n => n.getBoundingClientRect().width, an = spans.map(mide), esp = mide(hueco), ini = num ? mide(num) + esp : 0; let W = t.clientWidth, r;
  for (let vez = 0; vez < 5; vez++, W *= .97) {
    const lineas = (i, j) => { let k = 1, a = i ? 0 : ini; for (let q = i; q < j; q++) { const con = a ? a + (q === 0 ? 0 : esp) + an[q] : an[q]; if (a && con > W) { k++; a = an[q]; } else a = con; } return k; }, lleno = (i, j) => { let a = 0; for (let q = i; q < j; q++) a += an[q] + esp; return a / (W * o.lineas); };
    r = Pasajes.trozos(ps, (i, j) => lineas(i, j) <= o.lineas, lleno).map(z => z.join(' '));
    if (r.every((z, i) => { const d = capaTexto({ versos: [{ n: i ? null : v.n, texto: z }], lineas: [z], etiqueta: null }, 'biblia', { ...letra, partir: true }, x); d.querySelector('.letraL').style.fontSize = t.style.fontSize; caja.replaceChildren(d); return alto(d.querySelector('.versosL p')) <= o.lineas; })) break;
  }
  return r;
}
function repartirPasaje(vs, o) {
  const caja = nodo('div', 'lamina'); caja.style.cssText = 'position:fixed;left:-3000px;top:0;width:960px;height:540px'; document.body.append(caja); const letra = letraDe(o, 'biblia'), x = { ...extraDe(o, { tipo: 'biblia', i: 0 }), completo: false };
  const cabe = versos => { const c = capaTexto({ versos, lineas: [versos.map(v => v.texto).join(' ')], referencia: 'Referencia 1:1', etiqueta: null }, 'biblia', letra, x), t = c.querySelector('.letraL'); caja.replaceChildren(c); t.style.fontSize = c.clientHeight / c.dataset.alto * LETRA_MAX * c.dataset.escala * o.minimo / 100 + 'px'; return t.offsetHeight <= c.clientHeight; };
  if (o.cortar && o.lineas) { const r = vs.flatMap(v => { const z = partirVerso(v, o, letra, x, caja); return z.map((texto, i) => [{ n: i ? null : v.n, v: v.n, texto, letra: z.length > 1 ? String.fromCharCode(97 + Math.min(i, 25)) : '' }]); }); caja.remove(); return r; }
  const r = []; for (const g of o.cortar ? vs.map(v => [v]) : [vs]) {
    if (!o.repartir || cabe(g)) { r.push(g); continue; }
    let act = []; for (const v of g) { let resto = v.texto.split(/\s+/), n = v.n; while (resto.length) { let a = 0, b = resto.length; while (a < b) { const m = Math.ceil((a + b) / 2); if (cabe([...act, { n, v: v.n, texto: resto.slice(0, m).join(' ') }])) a = m; else b = m - 1; } if (!a && act.length) { r.push(act); act = []; continue; } a ||= 1; act.push({ n, v: v.n, texto: resto.slice(0, a).join(' ') }); resto = resto.slice(a); n = null; if (resto.length) { r.push(act); act = []; } } } if (act.length) r.push(act);
  }
  caja.remove(); return r.map(g => g.map(q => ({ v: q.n, ...q })));
}
