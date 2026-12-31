let edita = null, movida = null, cuentaK = 0;
const { ETIQUETA, deTexto, repartir } = Letra;
const F_ = $('#editor'), nuevaK = d => ({ k: 'd' + ++cuentaK, etiqueta: d.etiqueta ?? null, lineas: [...(d.lineas ?? [])], ...(d.fondo ? { fondo: d.fondo } : {}), ...(d.fondoFalta ? { fondoFalta: d.fondoFalta } : {}), ...(d.seccion ? { seccion: d.seccion } : {}), ...(d.ids ? { ids: [...d.ids] } : {}) });
const cuantas = ls => ls.filter(l => l.trim()).length;
const sinK = s => ({ ...s, diapositivas: s.diapositivas.map(({ k, ...d }) => d) });
const cambio = () => !!edita && JSON.stringify(sinK(edita.s)) !== edita.inicio;
const fondoVisto = () => edita.s.fondo && edita.s.fondo.tipo !== 'nada' ? edita.s.fondo : D?.cancion ?? null;
const verD = i => laminaDe({ diapositivas: edita.s.diapositivas, fondo: fondoVisto(), tipo: 'cancion', letra: edita.s.letra, autor: edita.s.autor, derechos: edita.s.derechos }, i);
const lugarSel = () => Math.max(0, edita.s.diapositivas.findIndex(d => d.k === edita.sel));
const actual = () => edita.s.diapositivas[lugarSel()];

function anotarPaso(marca) {
  const h = edita.hist, ya = Date.now(); if (marca && h.marca === marca && ya - h.hora < 1200) { h.hora = ya; return; }
  h.push(JSON.stringify([edita.s, edita.sel])); if (h.length > 200) h.shift(); h.marca = marca; h.hora = ya; edita.fut.length = 0;
}
function trasCambio() { localStorage.setItem('borrador', JSON.stringify({ id: edita.id, ...(edita.como ? { como: edita.como } : {}), ...sinK(edita.s) })); pintarBotones(); }
function hacerPaso(f, foco) { anotarPaso(); f(edita.s.diapositivas); trasCambio(); pintarEditor(); if (foco) enfocar(foco); }
function volver(de, a) { if (!de.length) return; a.push(JSON.stringify([edita.s, edita.sel])); [edita.s, edita.sel] = JSON.parse(de.pop()); edita.hist.marca = null; trasCambio(); pintarEditor(); }
const deshacer = () => volver(edita.hist, edita.fut), rehacer = () => volver(edita.fut, edita.hist);
function pintarBotones() { $('#eDeshacer').disabled = !edita.hist.length; $('#eRehacer').disabled = !edita.fut.length; }

const bloque = k => $(`#eLista [data-k="${k}"]`);
function enfocar(donde) { const n = $(donde, bloque(edita.sel) ?? F_); if (n) { n.focus(); n.closest('[data-k]')?.scrollIntoView({ block: 'nearest' }); } }
function elegirD(k) { if (edita.sel === k) return; edita.sel = k; marcarD(); pintarGrande(); }
function marcarD() { $$('#eLista [data-k]').forEach(b => b.setAttribute('aria-current', b.dataset.k === edita.sel)); }

const ACC = {
  nueva() { hacerPaso(ds => { const n = nuevaK({}); ds.splice(lugarSel() + 1, 0, n); edita.sel = n.k; }, '.nombreD'); },
  duplicar() { hacerPaso(ds => { const n = nuevaK(actual()); ds.splice(lugarSel() + 1, 0, n); edita.sel = n.k; }); },
  quitar() { hacerPaso(ds => { const i = lugarSel(); ds.splice(i, 1); if (!ds.length) ds.push(nuevaK({})); edita.sel = ds[Math.min(i, ds.length - 1)].k; }); },
  mover(n) { hacerPaso(ds => { const i = lugarSel(), [x] = ds.splice(i, 1); ds.splice(i + n, 0, x); }); },
  dividir(en) { hacerPaso(ds => { const d = actual(), t = d.lineas.join('\n'), n = nuevaK({ seccion: d.seccion, lineas: t.slice(en).replace(/^\n/, '').split('\n') }); d.lineas = t.slice(0, en).replace(/\n$/, '').split('\n'); if (d.ids) { const q = Math.max(1, cuantas(d.lineas)); n.ids = d.ids.slice(q); d.ids = d.ids.slice(0, q); } ds.splice(lugarSel() + 1, 0, n); edita.sel = n.k; }, 'textarea'); },
  unir() { hacerPaso(ds => { const i = lugarSel(), a = ds[i - 1], d = ds[i]; if (a.ids || d.ids) a.ids = cuantas(a.lineas) || !cuantas(d.lineas) ? [...(a.ids ?? []), ...(d.ids ?? [])] : [...(d.ids ?? []), ...(a.ids ?? [])]; a.lineas = [...a.lineas, ...d.lineas]; a.etiqueta ??= d.etiqueta; ds.splice(i, 1); edita.sel = a.k; }); },
  repartir(n, todas) { hacerPaso(ds => { const i = lugarSel(), nuevas = ds.flatMap((d, j) => todas || j === i ? repartir(d, n).map((x, q, xs) => { const van = xs.slice(0, q).reduce((s, y) => s + cuantas(y.lineas), 0); return { ...x, seccion: d.seccion, fondo: d.fondo, fondoFalta: d.fondoFalta, ...(d.ids ? { ids: xs.length > 1 ? d.ids.slice(van, van + cuantas(x.lineas)) : d.ids } : {}) }; }).map((x, q) => q ? nuevaK(x) : { ...nuevaK(x), k: d.k }) : [d]); ds.splice(0, ds.length, ...nuevas); }); },
  nombrar(t) { hacerPaso(() => { actual().etiqueta = nombreEn(t); }); },
};
let cursor = null; // dónde estaba el cursor al abrir el menú, para «Dividir aquí»
const puedeDividir = () => cursor && cursor.k === edita.sel && cursor.en > 0 && cursor.en < actual().lineas.join('\n').length;
const REPARTO = todas => [[1, '1 línea'], [2, '2 líneas'], [4, '4 líneas'], [0, 'Una estrofa']].map(([n, t]) => ({ t, hacer: () => ACC.repartir(n, todas) }));
const menuD = () => { const i = lugarSel(), n = edita.s.diapositivas.length, en = cursor?.en; return [
  { t: 'Nueva diapositiva', hacer: ACC.nueva }, { t: 'Duplicar', hacer: ACC.duplicar }, { t: 'Nombre', v: actual().etiqueta || 'Sin nombre', lado: nombresD },
  { t: 'Subir', no: i ? '' : 'Ya es la primera', hacer: () => ACC.mover(-1) }, { t: 'Bajar', no: i < n - 1 ? '' : 'Ya es la última', hacer: () => ACC.mover(1) },
  { t: 'Dividir aquí', no: puedeDividir() ? '' : 'Pon el cursor en medio de la letra', hacer: () => ACC.dividir(en) }, { t: 'Unir con la anterior', no: i ? '' : 'Es la primera', hacer: ACC.unir },
  { t: 'Repartir', lado: () => REPARTO(false) }, { t: 'Eliminar', peligro: true, hacer: ACC.quitar }]; };
const nombreEn = t => { const o = Etiquetas.oficial(t); return edita.secciones?.find(s => Etiquetas.oficial(s.nombre) === o)?.nombre ?? o; };
function nombresD() {
  const ya = edita.s.diapositivas.map(d => Etiquetas.oficial(d.etiqueta) ?? ''), mia = Etiquetas.oficial(actual().etiqueta), tm = Etiquetas.tipo(mia);
  return [...Etiquetas.LISTA.map(x => {
    const max = Math.max(0, ...ya.map(e => new RegExp('^' + x.nombre + ' (\\d+)').exec(e)?.[1]).filter(Boolean).map(Number)), l = [x.nombre, ...Array.from({ length: Math.min(max + 1, 12) }, (_, i) => x.nombre + ' ' + (i + 1))];
    return { t: x.nombre, v: tm === x ? mia : '', elegida: tm === x, lado: () => l.map(t => ({ t, elegida: t === mia, hacer: () => ACC.nombrar(t) })) };
  }), { t: Etiquetas.OTRO.nombre, v: tm === Etiquetas.OTRO ? mia : '', elegida: tm === Etiquetas.OTRO, hacer: () => { edita.vista = 'letra'; pintarEditor(); enfocar('.nombreD'); $('.nombreD', bloque(edita.sel))?.select(); } }, { t: 'Sin nombre', elegida: !mia, hacer: () => ACC.nombrar(null) }];
}
function abrirMenuD(k, x, y) { elegirD(k); cerrar(); ventanita(menuD(), x, y, 'diapositiva'); }

const numeradas = () => edita.secciones ? Partes.acomodar(edita.s.diapositivas, edita.secciones) : edita.s.diapositivas;
const rotulo = (d, i) => numeroDe(d, i) + (d.etiqueta ? ' · ' + d.etiqueta : '');
function pintarColor() {
  const bs = $$('#eLista [data-k]'), ds = numeradas(); agrupar(bs, ds); if (bs.length !== ds.length) return;
  bs.forEach((b, i) => { const n = $('i', b); if (n) n.textContent = numeroDe(ds[i], i); else $('.franja', b).textContent = rotulo(ds[i], i); }); pintarCual(ds);
}
function pintarCual(ds = numeradas()) { const i = lugarSel(); $('#eCual').textContent = edita.secciones ? (ds.slice(0, i + 1).findLast(d => d.etiqueta)?.etiqueta ?? ds[i].seccion.nombre) + ' · ' + numeroDe(ds[i], i) : (i + 1) + ' de ' + ds.length; }
function bloqueLetra(d, i) {
  const n = el('input', { className: 'franja nombreD', value: d.etiqueta ?? '', placeholder: 'Nombre', ariaLabel: 'Nombre de la diapositiva ' + (i + 1), spellcheck: false });
  const t = el('textarea', { value: d.lineas.join('\n'), placeholder: 'Letra', rows: 1, spellcheck: true, ariaLabel: 'Letra de la diapositiva ' + (i + 1) }), num = el('i', { textContent: i + 1, title: 'Arrastra para mover', draggable: true });
  const b = el('div', { className: 'verso bloque' }, num, el('div', {}, n, t));
  const recordar = () => { cursor = { k: d.k, en: t.selectionStart }; };
  n.onfocus = t.onfocus = () => elegirD(d.k); t.onkeyup = t.onclick = t.onblur = recordar;
  n.oninput = () => { anotarPaso('n' + d.k); d.etiqueta = n.value.trim() || null; pintarColor(); pintarLado(); trasCambio(); };
  n.onchange = () => { const o = nombreEn(n.value); if (o === d.etiqueta) return; d.etiqueta = o; n.value = o ?? ''; pintarColor(); pintarLado(); trasCambio(); };
  n.onkeydown = v => { if (v.key === 'Enter') { v.preventDefault(); t.focus(); } };
  t.oninput = () => {
    anotarPaso('t' + d.k); let ls = t.value ? t.value.split('\n') : [];
    if (!d.etiqueta && ls.length > 1 && ETIQUETA.test(ls[0])) { const p = t.selectionStart - ls[0].length - 1; d.etiqueta = n.value = nombreEn(ls[0]); ls = ls.slice(1); t.value = ls.join('\n'); t.setSelectionRange(Math.max(0, p), Math.max(0, p)); pintarColor(); pintarLado(); if (!t.value) ls = []; }
    d.lineas = ls; recordar(); pintarColor(); pintarGrande(); trasCambio();
  };
  t.onkeydown = v => { if (v.key === 'Enter' && v.ctrlKey) { v.preventDefault(); recordar(); ACC.dividir(t.selectionStart); } };
  t.onpaste = v => {
    const p = deTexto(v.clipboardData.getData('text/plain')); if (p.length < 2) return; v.preventDefault();
    hacerPaso(ds => { const a = t.value.slice(0, t.selectionStart).replace(/\n$/, ''), z = t.value.slice(t.selectionEnd).replace(/^\n/, ''), nuevas = p.map(x => nuevaK({ ...x, etiqueta: nombreEn(x.etiqueta) })), i = ds.indexOf(d); if (z) nuevas.at(-1).lineas.push(...z.split('\n')); if (a || d.etiqueta) { d.lineas = a ? a.split('\n') : []; if (!a && !nuevas[0].etiqueta) { d.lineas = nuevas.shift().lineas; } ds.splice(i + 1, 0, ...nuevas); } else ds.splice(i, 1, ...nuevas); edita.sel = (nuevas.at(-1) ?? d).k; }, 'textarea');
  };
  return poner(b, d, num);
}
function bloqueLamina(d, i) {
  const f = el('div', { className: 'franja', textContent: '' }), b = el('div', { className: 'ficha bloque', tabIndex: 0, draggable: true }, verD(i), f);
  b.onclick = () => elegirD(d.k); b.onfocus = () => elegirD(d.k); b.ondblclick = () => { edita.vista = 'letra'; pintarEditor(); enfocar('textarea'); }; return poner(b, d, b);
}
function poner(b, d, asa) {
  b.dataset.k = d.k; b.addEventListener('pointerdown', () => elegirD(d.k)); b.oncontextmenu = v => { v.preventDefault(); abrirMenuD(d.k, v.clientX, v.clientY); };
  asa.ondragstart = v => { movida = d.k; v.dataTransfer.setData('text/plain', d.etiqueta || 'Diapositiva'); v.dataTransfer.effectAllowed = 'move'; }; asa.ondragend = () => { movida = null; $$('#eLista .antes, #eLista .despues').forEach(x => x.classList.remove('antes', 'despues')); }; return b;
}
const sitio = v => { const bs = $$('#eLista [data-k]'), lam = edita.vista === 'laminas', k = bs.findIndex(b => { const r = b.getBoundingClientRect(); return lam ? v.clientY < r.bottom && (v.clientX < r.left + r.width / 2 || v.clientY < r.top) : v.clientY < r.top + r.height / 2; }); return k < 0 ? bs.length : k; };

function pintarEditor() {
  const c = $('#eLista'), alto = c.scrollTop, lam = edita.vista === 'laminas'; if (!edita.s.diapositivas.some(d => d.k === edita.sel)) edita.sel = edita.s.diapositivas[0].k;
  c.className = 'rollo laminas ' + (lam ? 'pares' : 'renglones'); c.replaceChildren(...edita.s.diapositivas.map(lam ? bloqueLamina : bloqueLetra)); pintarColor(); $$('.textoL', c).forEach(ajustar); c.scrollTop = alto;
  $$('#editor [data-vista]').forEach(b => b.setAttribute('aria-selected', b.dataset.vista === edita.vista)); marcarD(); pintarGrande(); pintarBotones();
}
function pintarGrande() { const l = verD(lugarSel()); $('#eGrande').replaceChildren(l); $$('.textoL', l).forEach(ajustar); const m = $(`#eLista .ficha[data-k="${edita.sel}"] .textoL`); if (m) { m.replaceWith($('.textoL', verD(lugarSel()))); ajustar($(`#eLista .ficha[data-k="${edita.sel}"] .textoL`)); } pintarCual(); pintarLado(); }
function pintarLado() {
  $('#eNombre b').textContent = actual().etiqueta || 'Sin nombre'; const f = edita.s.fondo, nom = f => f.tipo === 'color' ? (f.color === '#000000' ? 'Negro' : 'Color') : f.titulo || 'Fondo'; $('#eFondo b').textContent = !f || f.tipo === 'nada' ? 'El de siempre' : nom(f); $('#eFondoD b').textContent = actual().fondo ? nom(actual().fondo) : 'El de la canción';
  letraE.pintar();
  for (const k of ['titulo', 'autor', 'derechos']) if (F_[k] !== document.activeElement || F_[k].value.trim() !== edita.s[k].trim()) F_[k].value = edita.s[k];
}

const COLORES = [['Blanco', '#ffffff'], ['Amarillo', '#ffe14d'], ['Naranjo', '#ffab40'], ['Celeste', '#7fd4ff'], ['Verde', '#8df08d'], ['Rosado', '#ff9ecb'], ['Negro', '#000000']];
const LLAVES = [['negrita', 'Negrita', true], ['cursiva', 'Cursiva', false], ['mayusculas', 'Mayúsculas', false], ['sombra', 'Sombra', true]];
let fuentes = null;
async function elegirFuente(b, c) {
  fuentes ??= [...new Set((await queryLocalFonts()).map(f => f.family))].sort((x, y) => x.localeCompare(y, 'es')); const ya = c.l()?.fuente ?? 'Tahoma';
  const v = alCostado(b, fuentes.map(t => ({ t, elegida: t === ya, hacer: () => c.poner('fuente', t) })), 'fuentes'); $$('.fila span', v).forEach(s => { s.style.fontFamily = JSON.stringify(s.textContent); }); $('.elegida', v)?.scrollIntoView({ block: 'center' });
}
const nombreColor = c => c ? COLORES.find(x => x[1] === c.toLowerCase())?.[0] ?? c : 'Ninguno';
function elegirColor(b, ya, poner) { alCostado(b, [...COLORES.map(([t, c]) => ({ t, elegida: c === ya?.toLowerCase(), hacer: () => poner(c) })), { t: 'Otro color', hacer: () => { const i = el('input', { type: 'color', className: 'otroColor', value: ya ?? '#ffffff', oninput: () => poner(i.value, 'color'), onchange: () => i.remove() }); b.after(i); i.click(); } }], 'color'); }
function filasLetra(c, p) {
  const l = () => c.l() ?? {}, tres = ops => ops.map(o => [o, may(o)]), nodos = [
    abreF('Tipo', p + 'Fuente', intentar(b => elegirFuente(b, c))), abreF('Tamaño', p + 'Tamano', b => elegirNumero(b, 'Tamaño', Array.from({ length: 33 }, (_, i) => 40 + i * 5), l().tamano ?? 100, x => x + ' %', x => c.poner('tamano', x, 'tamano'))),
    abreF('Color', p + 'Color', b => elegirColor(b, l().color ?? '#ffffff', (v, m) => c.poner('color', v, m))), abreF('Alinear', p + 'Alinear', b => entre(b, tres(['izquierda', 'centro', 'derecha']), l().alinear ?? 'centro', v => c.poner('alinear', v))), abreF('Lugar', p + 'Lugar', b => entre(b, tres(['arriba', 'centro', 'abajo']), l().lugar ?? 'centro', v => c.poner('lugar', v))),
    ...LLAVES.map(([k, t, si]) => llaveF(t, p + '_' + k, () => c.poner(k, !(l()[k] ?? si))))];
  const pintar = () => { const x = l(), pon = (i, v) => { $('b', nodos[i]).textContent = v; }; pon(0, x.fuente || 'Tahoma'); pon(1, (x.tamano ?? 100) + ' %'); pon(2, nombreColor(x.color ?? '#ffffff')); pon(3, may(x.alinear ?? 'centro')); pon(4, may(x.lugar ?? 'centro')); LLAVES.forEach(([k, , si], i) => $('.interruptor', nodos[5 + i]).setAttribute('aria-checked', x[k] ?? si)); };
  return { nodos, pintar };
}
const letraE = filasLetra({ l: () => letraDe(OP?.publico, 'cancion', edita.s.letra), poner(k, v, marca) { if (!edita) return; anotarPaso(marca); edita.s.letra = { ...edita.s.letra, [k]: v }; trasCambio(); edita.vista === 'laminas' ? pintarEditor() : pintarGrande(); } }, 'l');

async function elegirFondo(b, deUna) {
  cerrar(); const r = b.getBoundingClientRect(), v = el('div', { className: 'ventanita editor fondos' }), q = el('input', { placeholder: 'Buscar', type: 'search', className: 'buscaF' }), reja = el('div', { className: 'reja cuerpo' }), no = el('button', { type: 'button', className: 'accion', textContent: 'Cerrar' }), ne = el('button', { type: 'button', className: 'accion', textContent: 'Negro' });
  const usar = f => { cerrar(); hacerPaso(() => { if (!deUna) edita.s.fondo = f; else if (f) actual().fondo = f; else delete actual().fondo; }); }, ms = [...(await puente.camara('lista')).map(c => ({ titulo: c.nombre, camara: c.comoFondo })), ...(await leer('medios')).filter(m => m.archivo && !m.oculto && (m.tipo === 'video' || m.tipo === 'imagen'))];
  const listar = () => { const t = sinTilde(q.value); reja.replaceChildren(...ms.filter(m => sinTilde(m.titulo).includes(t)).map(m => { const x = el('button', { type: 'button', className: 'ficha', title: m.titulo }, nodo('div', 'lamina', capaFondo(m.camara ?? { tipo: 'imagen', medio: m.id })), el('small', { textContent: m.titulo })); x.onclick = () => usar(m.camara ?? { tipo: m.tipo, archivo: m.archivo, medio: m.id, titulo: m.titulo, proporcion: m.proporcion === 'auto' ? 'llenar' : m.proporcion, volumen: 0, repetir: true }); return x; })); };
  no.onclick = cerrar; ne.onclick = () => usar({ tipo: 'color', color: '#000000' }); q.oninput = listar; listar();
  const igual = el('button', { type: 'button', className: 'fila', textContent: 'Usar el de la canción', disabled: !actual().fondo }); igual.onclick = () => usar(null);
  v.append(el('div', { className: 'cabeza' }, no, el('b', { textContent: deUna ? 'Fondo de esta diapositiva' : 'Fondo' }), ne), ...(deUna ? [el('div', { className: 'cuerpo sinCrecer' }, igual)] : []), q, reja); document.body.append(v); v.style.left = Math.max(8, r.left - v.offsetWidth - 10) + 'px'; v.style.top = Math.max(8, Math.min(r.top, innerHeight - v.offsetHeight - 8)) + 'px'; q.focus();
}

function modoEditor(si) {
  document.body.classList.toggle('editando', si); F_.hidden = !si; if (si) return; edita = null; cursor = null; localStorage.removeItem('borrador'); F_.replaceChildren();
  if (E) { delete firmas.previa; pintar(E); } $$('main .textoL, #biblioteca .textoL').forEach(ajustar);
}
function abrirEditor(c, borrador, como = null) {
  cerrar(); const boton = (t, id, f, p = {}) => { const b = el('button', { type: 'button', className: 'accion', textContent: t, ...p }); if (id) b.id = id; b.onclick = f; return b; };
  const dato = (t, k) => { const n = el('input', { name: k, spellcheck: true }); n.oninput = () => { anotarPaso(k); edita.s[k] = n.value; trasCambio(); }; return el('label', { className: 'fila' }, el('span', { textContent: t }), n); };
  const abre = (t, id, f) => { const b = el('button', { type: 'button', id, className: 'fila abre' }, el('span', { textContent: t }), el('b')); b.onclick = () => f(b); return b; };
  const s = { titulo: c.titulo ?? '', autor: c.autor ?? '', derechos: c.derechos ?? '', fondo: c.fondo ?? null, letra: c.letra ?? null, ...(como?.modo === 'crear' ? DATOS_C : {}), diapositivas: (c.diapositivas?.length ? c.diapositivas : [{}]).map(nuevaK) };
  const secciones = [...new Map(s.diapositivas.filter(d => d.seccion).map(d => [d.seccion.id, d.seccion])).values()]; edita = { id: c.id ?? null, como, s, secciones: secciones.length || como?.modo === 'crear' ? secciones : null, sel: s.diapositivas[0].k, vista: 'letra', hist: [], fut: [], inicio: JSON.stringify(sinK(s)) };
  if (borrador) { const ds = borrador.diapositivas ?? deTexto(borrador.texto); edita.s = { ...s, ...Object.fromEntries(['titulo', 'autor', 'derechos', 'fondo', 'letra', 'portada', 'bpm', 'compas', 'tono', 'escala'].filter(k => borrador[k] !== undefined).map(k => [k, borrador[k]])), diapositivas: (ds.length ? ds : [{}]).map(nuevaK) }; edita.sel = edita.s.diapositivas[0].k; }
  if (E?.previa && E.previa.item.id === c.id && !borrador && edita.s.diapositivas[E.previa.i]) edita.sel = edita.s.diapositivas[E.previa.i].k;
  const no = boton('Cancelar', '', () => cambio() ? confirmar(no, 'Hay cambios sin guardar.', 'Descartar cambios', () => modoEditor(false)) : modoEditor(false));
  const pest = (t, v) => { const b = el('button', { type: 'button', className: 'pestana', textContent: t }); b.dataset.vista = v; b.onclick = () => { edita.vista = v; pintarEditor(); }; return b; };
  const lista = el('div', { id: 'eLista' }), mas = el('button', { type: 'button', className: 'tecla', id: 'eMas', onclick: ACC.nueva }, icono('mas'), el('span', { textContent: 'Diapositiva' })), rep = el('button', { type: 'button', className: 'tecla', title: 'Cuántas líneas por diapositiva, en toda la canción' }, icono('repartir'), el('span', { textContent: 'Repartir' })); rep.onclick = () => { cerrar(); const r = rep.getBoundingClientRect(); ventanita([{ nota: 'En toda la canción' }, ...REPARTO(true)], r.left, r.top - 250, 'repartir'); };
  lista.ondragover = v => { if (!movida) return; v.preventDefault(); const k = sitio(v), bs = $$('[data-k]', lista); bs.forEach((b, i) => { b.classList.toggle('antes', i === k); b.classList.toggle('despues', k === bs.length && i === k - 1); }); };
  lista.ondrop = v => { if (!movida) return; v.preventDefault(); const k = sitio(v), m = movida, de = edita.s.diapositivas.findIndex(d => d.k === m), a = de < k ? k - 1 : k; movida = null; if (a === de) return pintarEditor(); hacerPaso(ds => { const [x] = ds.splice(de, 1); ds.splice(a, 0, x); edita.sel = m; }); };
  const grande = el('div', { id: 'eGrande', title: 'Toca para escribir' }); grande.onclick = () => { if (edita.vista !== 'letra') { edita.vista = 'letra'; pintarEditor(); } enfocar('textarea'); };
  const lado = el('div', { className: 'ladoE' }, el('h4', { textContent: 'Diapositiva' }), abre('Nombre', 'eNombre', b => { const r = b.getBoundingClientRect(); cerrar(); ventanita(nombresD(), r.left - 266, r.top, 'nombres'); }), abre('Fondo', 'eFondoD', intentar(b => elegirFondo(b, true))), el('h4', { textContent: 'Canción' }), ...(como?.modo === 'crear' ? filasCrear(dato, abre) : [dato('Título', 'titulo'), dato('Autor', 'autor'), dato('Derechos', 'derechos')]), abre('Fondo', 'eFondo', intentar(b => elegirFondo(b, false))),
    el('h4', { textContent: 'Letra' }), ...letraE.nodos);
  const mio = como && c.tiene; if (c.edicion?.cambio && c.edicion.letra === como?.modo) lado.prepend(el('p', { className: 'nota', textContent: 'La letra cambió en Keynonia después de tu edición. Aquí se mantiene la tuya.' }));
  if (mio) { const q = el('button', { type: 'button', className: 'fila peligro', id: 'eQuitar', textContent: como.modo === 'siempre' ? 'Volver a la original' : como.modo === 'repertorio' ? 'Quitar cambios de este repertorio' : 'Quitar cambios de esta lista' }); q.onclick = () => confirmar(q, 'Se pierden tus cambios en esta canción.', q.textContent, async () => { await soltar(como, c); modoEditor(false); }); lado.append(q); }
  if (!como && c.propia) { const q = el('button', { type: 'button', className: 'fila peligro', id: 'eQuitar', textContent: c.nueva ? 'Eliminar canción' : 'Volver a la original' }); q.onclick = () => confirmar(q, c.nueva ? 'Se elimina del proyectero.' : 'Se pierden tus cambios en esta canción.', q.textContent, async () => { const x = await puente.cancion('quitar', c.id); olvidarCanciones(); if (x) await puente.orden('corregida', { item: await deCancion(c.id) }).catch(() => {}); modoEditor(false); await llenar(); }); lado.append(q); }
  F_.replaceChildren(el('div', { className: 'cabeza' }, el('span', {}, no, boton('Deshacer', 'eDeshacer', deshacer), boton('Rehacer', 'eRehacer', rehacer)), el('b', { textContent: c.id == null && !como ? 'Nueva canción' : TITULO_E[como?.modo] ?? 'Editar canción permanentemente' }), el('span', {}, ...(como?.modo === 'crear' ? [] : [boton('Aplicar', 'eAplicar', () => guardarCancion(false), { title: 'Guarda sin cerrar (Ctrl+S)' })]), el('button', { type: 'submit', className: 'accion', textContent: como?.modo === 'crear' ? 'Crear' : 'Guardar' }))),
    el('div', { className: 'tresE' }, el('div', { className: 'izqE' }, el('div', { className: 'pestE' }, pest('Letra', 'letra'), pest('Láminas', 'laminas')), lista, el('div', { className: 'pieE' }, mas, rep)), el('div', { className: 'centroE' }, grande, el('span', { id: 'eCual' }), divisor('letraE'), divisor('ladoE')), lado));
  modoEditor(true); $('#bVivo').disabled = true; pintarEditor(); if (borrador) trasCambio(); if (c.id == null) F_.titulo.focus(); else enfocar('textarea');
}
let guardando = false;
const guardarCancion = intentar(async cierra => {
  if (guardando) return; guardando = true;
  try {
    if (edita.como?.modo === 'crear') return await guardarNueva(); if (edita.como) return await guardarComo(cierra); const { diapositivas, ...x } = sinK(edita.s), enviado = JSON.stringify(sinK(edita.s)), nueva = edita.id === null, c = await puente.cancion('guardar', { id: edita.id, ...x, diapositivas }); olvidarCanciones(); edita.id = c.id; edita.inicio = enviado;
    const item = await deCancion(c.id); if (nueva) await puente.orden('ver', { item }); else await puente.orden('corregida', { item });
    if (cierra) modoEditor(false); else cambio() ? trasCambio() : localStorage.removeItem('borrador'); if (tab === 'canciones') await llenar(); aviso(E.vivo?.item.id === c.id ? 'Guardada. Presiona En vivo para mostrarla corregida.' : 'Guardada en el proyectero');
  } finally { guardando = false; }
});
F_.onsubmit = v => { v.preventDefault(); guardarCancion(true); };
const editar = intentar(async id => { if (cambio()) throw new Error('Primero guarda o cancela la canción que estás editando'); abrirEditor(await puente.leer('cancion', id)); });

const TITULO_E = { siempre: 'Editar canción permanentemente', repertorio: 'Editar solo para este repertorio', lista: 'Editar solo para esta lista', crear: 'Crear canción' };
const libre = () => { if (cambio()) throw new Error('Primero guarda o cancela la canción que estás editando'); };
const editarK = intentar(async (de, modo) => { libre(); abrirEditor(await puente.keynonia('paraEditar', { de, modo }), null, { modo, de }); });
const editarLista = intentar(async x => { libre(); abrirEditor({ ...x, diapositivas: x.sueltas ?? x.diapositivas, tiene: !!x.soloLista }, null, { modo: 'lista', clave: x.clave, item: { tipo: x.tipo, id: x.id, ...(x.keynonia ? { keynonia: x.keynonia, tituloOriginal: x.tituloOriginal ?? x.titulo } : {}) } }); });
function opcionesEditar(x) {
  const rep = !!x.keynonia?.repertorio; return [
    { t: rep ? 'Editar solo para este repertorio' : 'Editar solo para esta lista', hacer: () => rep ? editarK(x.keynonia, 'repertorio') : editarLista(x) },
    { t: 'Editar canción permanentemente', no: x.keynonia && !esAdmin() ? SOLO_ADMIN : '', hacer: () => x.keynonia ? editarK({ ...x.keynonia }, 'siempre') : editar(x.id) }];
}
$('#bEditar').onclick = () => { const p = E.previa, x = p.clave && E.lista.find(y => y.clave === p.clave); if (x) return abrir(opcionesEditar(x), $('#bEditar'), 'editar'); p.item.keynonia ? abrir(opcionesEditar(p.item).slice(1), $('#bEditar'), 'editar') : editar(p.item.id); };
async function deBorrador(b) { if (b.como.modo === 'crear') return {}; if (b.como.modo !== 'lista') return puente.keynonia('paraEditar', b.como); const x = E.lista.find(y => y.clave === b.como.clave && y.id === b.id); if (!x) b.como.clave = null; return x ? { ...x, diapositivas: x.sueltas ?? x.diapositivas } : { ...b.como.item, titulo: b.titulo, diapositivas: b.diapositivas }; }
async function soltar(como, c) {
  if (como.modo !== 'lista') return puente.keynonia('sinEditar', { de: como.de, modo: como.modo });
  const k = c.keynonia; await puente.lista('corregir', { clave: como.clave, soltar: true, item: k ? await conFondo(await puente.keynonia('cancion', { origen: k.origen, id: k.id })) : await deCancion(c.id) });
}
async function guardarComo(cierra) {
  const como = edita.como, s = sinK(edita.s), enviado = JSON.stringify(s); if (!s.titulo.trim()) throw new Error('Falta el título'); if (!s.diapositivas.some(d => d.lineas.some(l => l.trim()))) throw new Error('Falta la letra'); let t;
  if (como.modo === 'lista') {
    const item = { ...como.item, ...s, fondo: s.fondo ?? fondoVisto() }; if (como.clave) await puente.lista('corregir', { clave: como.clave, item }); else { await puente.orden('agregar', { item: { ...item, soloLista: true } }); como.clave = E.lista.at(-1)?.clave ?? null; } t = 'Guardada solo en esta lista';
  } else {
    const r = await puente.keynonia('editar', { de: como.de, modo: como.modo, datos: s }), tapada = como.modo === 'siempre' && E.lista.some(x => x.keynonia?.id === como.de.id && (x.soloLista || x.edicion?.nivel === 'repertorio'));
    t = como.modo === 'siempre' ? 'Guardada en Keynonia permanentemente' : 'Guardada en Keynonia solo para este repertorio'; if (!r.compartida) t = 'Quedó en este computador, todavía no en Keynonia: ' + (PORQUE[r.motivo] ?? 'falta subirla') + '. Se sigue intentando'; else if (tapada) t += '. Aquí se sigue viendo lo que editaste solo para este repertorio';
  }
  if (!edita) return; edita.inicio = enviado; const viva = E.vivo?.item.id === edita.id; if (cierra) modoEditor(false); else cambio() ? trasCambio() : localStorage.removeItem('borrador'); aviso(t + (viva ? '. Presiona En vivo para mostrarla' : ''));
}
$('#bNueva').onclick = intentar(async () => { libre(); await abrirCrear(); });
