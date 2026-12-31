let D = null, E = null, tab = 'canciones', turno = 0;
const B = { version: null, ubica: null, desde: null, versiculos: [] }, F = { canciones: (localStorage.getItem('dondeCanciones') === 'propias' ? 'mis' : localStorage.getItem('dondeCanciones')) || 'catalogo', medios: localStorage.getItem('dondeMedios') || 'video', temas: 'cancion' }, memoria = {}; if (['fondos', 'misfondos', 'misimagenes'].includes(F.canciones)) F.canciones = 'catalogo'; // los fondos y las imágenes viven en Multimedia
const orden = intentar((o, d) => puente.orden(o, d));


const guardar = intentar(async o => { await puente.lista(o); });
const MENUS = {
  lista: () => [{ t: 'Nueva', hacer: () => guardar('nueva') }, { t: 'Abrir', hacer: () => guardar('abrir') }, { t: 'Repertorios de Keynonia', hacer: () => verReps() }, { t: 'Guardar', hacer: () => guardar('guardar') }, { t: 'Guardar como', hacer: () => guardar('guardarComo') },
    { t: 'Pasar al siguiente tras En vivo', elegida: E.avanzar, hacer: () => orden('avanzar', { si: !E.avanzar }) }],
  pantalla: () => [{ t: E.mostrando ? 'Apagar las pantallas' : 'Encender las pantallas', peligro: E.mostrando, no: Object.values(E.pantallas).some(p => p.monitor !== null) ? '' : 'Primero elige un monitor abajo', hacer: () => puente.pantalla('mostrar', !E.mostrando) }, ...(E.mostrando && E.escondida ? [{ t: 'Volver a mostrar todas', hacer: () => puente.pantalla('mostrar', true) }] : []), ...Object.keys(E.pantallas).map(c => ({ t: E.pantallas[c].nombre, v: nombreMonitor(c), lado: () => monitoresDe(c) }))],
};
const nombreMonitor = (c, id = E.pantallas[c].monitor) => id === null ? 'Ninguno' : id === 'medida' ? 'A medida' : E.monitores.find(m => m.id === id)?.nombre ?? (E.pantallas[c].falta ? 'No conectado' : 'Elegido');
const monitoresDe = c => { const p = E.pantallas[c], de = m => Object.keys(E.pantallas).find(k => k !== c && E.pantallas[k].monitor === m.id); return [
  ...E.monitores.map(m => ({ t: m.nombre, v: de(m) ? 'Lo usa ' + E.pantallas[de(m)].nombre : m.medida, elegida: p.monitor === m.id, hacer: intentar(async () => { await puente.pantalla('encender', c, m.id); if (m.principal) aviso('Alt+Tab trae el proyectero adelante. Esc esconde la pantalla.'); }) })),
  { t: 'Ninguno', elegida: p.monitor === null, hacer: intentar(() => puente.pantalla('apagar', c)) }, { nota: 'Más opciones en Configuraciones.' }]; };
$$('[data-menu]').forEach(b => b.onclick = () => abrir(MENUS[b.dataset.menu](), b, b.dataset.menu));
$('#bCam').onclick = intentar(() => puente.estudio('abrir')); $('#bGuardar').onclick = () => guardar('guardar'); $('#bVivo').onclick = () => orden('enVivo');
$('#bDetras').onclick = intentar(async () => { const a = E.op.alterna; await puente.pantalla('detras', !a.detras); if (!a.detras && a.detrasCancion.fondo === 'no' && a.detrasBiblia.fondo === 'no') aviso('Elige el fondo en Configuraciones › Salida alternativa › Canción'); });
$$('[data-tapa]').forEach(b => b.onclick = () => orden(b.dataset.tapa)); $$('[data-paso]').forEach(b => b.onclick = () => orden('mover', { hacia: b.dataset.paso }));

function agrupar(nodos, ds) {
  if (nodos.length !== ds.length) return; let et = null;
  nodos.forEach((n, i) => { et = ds[i].etiqueta || et; pintarFranja(n, ds[i].referencia ? null : et); n.classList.toggle('continua', !!et && !ds[i].etiqueta); n.classList.toggle('conMas', !!et && i + 1 < ds.length && !ds[i + 1].etiqueta); });
}
const VISTAS = { previa: localStorage.getItem('vista') || 'renglones' }; VISTAS.vivo = localStorage.getItem('vistaVivo') || VISTAS.previa;
const NOMBRES = { renglones: 'Letra', s: 'Láminas pequeñas', m: 'Láminas medianas', g: 'Láminas grandes' };
for (const [z, b, guarda] of [['previa', '#bVista', 'vista'], ['vivo', '#bVistaVivo', 'vistaVivo']]) $(b).onclick = () => abrir(Object.entries(NOMBRES).map(([k, n]) => ({ t: n, elegida: VISTAS[z] === k, hacer: () => { localStorage.setItem('vistaVivo', VISTAS.vivo); VISTAS[z] = k; localStorage.setItem(guarda, k); pintar(E); } })), $(b), guarda);

const firmas = {}, abiertos = new Set();
const numeroDe = (d, i) => d.rango ?? Partes.numero(d, i);
const SLIDES = ['1 slide', '2 slides', '3 slides', '4 slides'], opcionesAgrupar = x => SLIDES.map((t, i) => ({ t, elegida: (x.juntos ?? 1) === i + 1, hacer: intentar(() => puente.keynonia('agrupar', { clave: x.clave, n: i + 1 })) }));
function verso(d, i) {
  const b = el('button', { className: 'verso' }), c = el('div'); b.append(el('i', { textContent: numeroDe(d, i) }), c);
  if (d.etiqueta) c.append(el('div', { className: 'franja', textContent: d.etiqueta }));
  c.append(...(d.lineas.length ? d.lineas : ['\u00a0']).map(l => el('p', { textContent: l || '\u00a0' }))); return b;
}
function laminas(caja, x, alTocar, vacio, alDoble) {
  const VISTA = VISTAS[caja.id], letra = VISTA === 'renglones' && !['medio', 'presentacion'].includes(x?.item.tipo), f = VISTA + (x ? JSON.stringify(x.item) : ''); if (firmas[caja.id] !== f) {
    firmas[caja.id] = f; caja.className = 'rollo laminas ' + (letra ? 'renglones' : VISTA === 'renglones' && x?.item.tipo === 'presentacion' ? 'm' : VISTA);
    caja.replaceChildren(...(x ? x.item.diapositivas.map((d, i) => { const b = letra ? verso(d, i) : el('button', { className: 'ficha' }, caja.id === 'previa' && x.item.tipo === 'medio' && x.item.fondo?.tipo === 'camara' ? nodo('div', 'lamina', capaFondo(x.item.fondo, { quieto: false, aviso: true })) : laminaDe(x.item, i), el('small', { textContent: `${numeroDe(d, i)}${d.etiqueta ? ' · ' + d.etiqueta : ''}` })); b.onclick = () => alTocar(i); if (alDoble) b.ondblclick = () => alDoble(i); return b; }) : [el('p', { className: 'vacio', textContent: vacio })]));
    if (x) agrupar([...caja.children], x.item.diapositivas); $$('.textoL', caja).forEach(ajustar);
  }
  if (x) [...caja.children].forEach((b, i) => { const va = i === x.i; if (va && b.getAttribute('aria-current') !== 'true') b.scrollIntoView({ block: 'nearest' }); b.setAttribute('aria-current', va); });
}
function mandarAire() {
  const m = $('#monitor'); let f = m.firstElementChild; if (!f) { f = el('iframe', { src: '/proyectero/salida/salida.html', title: 'Lo que está saliendo', tabIndex: -1 }); f.onload = () => { f.listo = true; mandarAire(); }; m.append(f); }
  if (f.listo && E?.aire) f.contentWindow.postMessage(E.aire, '*');
}
function pintar(e) {
  OP = e.op; const fo = JSON.stringify({ ...e.op, alterna: { ...e.op.alterna, camara: '' } }); if (firmas.op !== fo) { for (const k in firmas) delete firmas[k]; firmas.op = fo; OP = e.op; const sinB = !OP.publico.biblia; $('[data-tab=biblia]').hidden = sinB; if (sinB && tab === 'biblia') elegir('canciones'); delete memoria['porDefecto[]']; if (D) leer('porDefecto').then(d => { D = d; }).catch(() => {}); }
  E = e; $('#tLista').textContent = (e.nombre || 'Lista del culto') + (e.cambiada ? ' •' : '');
  laminas($('#previa'), e.previa, i => orden('diapositivaPrevia', { i }), 'Toca una canción para verla aquí.', async i => { await orden('diapositivaPrevia', { i }); orden('enVivo', { quieta: true }); }); laminas($('#vivo'), e.vivo, i => orden('diapositivaVivo', { i }), 'Nada en vivo.');
  $('#tPrevia').textContent = e.previa?.item.titulo ?? ''; $('#tVivo').textContent = e.vivo?.item.titulo ?? '';
  $('#nVivo').textContent = e.vivo ? `${e.vivo.i + 1} de ${e.vivo.item.diapositivas.length}` : ''; $('#bVivo').disabled = !e.previa || !!edita;
  for (const [k, v] of [['logo', e.logo], ['negro', e.negro], ['limpiar', e.limpio]]) $(`[data-tapa=${k}]`).setAttribute('aria-pressed', v);
  { const b = $('#bDetras'), a = e.op.alterna; b.disabled = a.monitor === null; b.title = b.disabled ? 'Fondo detrás de la letra: se usa con la salida alternativa' : 'Fondo detrás de la letra, en la salida alternativa'; b.setAttribute('aria-pressed', !b.disabled && a.detras); }
  const enc = Object.values(e.pantallas).filter(p => p.encendida).length; $('#bPantalla').setAttribute('aria-pressed', enc > 0); $('#bPantalla span').textContent = enc > 1 ? enc + ' pantallas encendidas' : enc ? 'Pantalla encendida' : 'Pantallas apagadas'; $('#bPantalla').classList.toggle('apagadas', !enc); $('#monitor').classList.toggle('apagadas', !enc && !!e.vivo);
  $('#monitor').classList.toggle('alAire', enc > 0);
  const fm = JSON.stringify(e.aire); if (firmas.m !== fm) { firmas.m = fm; mandarAire(); }
  $('#bEditar').hidden = !!edita || e.previa?.item.tipo !== 'cancion'; $('#bAgrupar').hidden = !!edita || !e.previa?.clave || e.previa.item.tipo !== 'cancion'; pintarLista(e);
}
let viendoReps = null; const claves = e => 'r' + e.lista.map(x => x.clave).join(); // mientras se miran los repertorios; se cierra solo si la lista cambia
function pintarLista(e) {
  { const b = JSON.stringify([e.lista.filter(x => x.tipo === 'biblia'), e.previa?.clave ? null : e.previa?.item.tipo === 'biblia' && e.previa.item, e.op.publico, e.op.avanzado.reemplazo]); if (firmas.biblia !== b) { firmas.biblia = b; redividir(e); } }
  const caja = $('#lista'), f = JSON.stringify([e.lista, [...abiertos]]); if (viendoReps) { if (viendoReps === claves(e)) return; viendoReps = null; }
  if (firmas.lista !== f) {
    firmas.lista = f; const alto = caja.scrollTop;
    caja.replaceChildren(...(e.lista.length ? e.lista.map((x, i) => {
      const con = x.diapositivas.length > 1, ab = con && abiertos.has(x.clave);
      const t = el('button', { className: 'abrir', textContent: con ? '›' : '', disabled: !con, ariaLabel: 'Ver diapositivas' }); t.setAttribute('aria-expanded', ab);
      t.onclick = ev => { ev.stopPropagation(); ab ? abiertos.delete(x.clave) : abiertos.add(x.clave); pintarLista(E); }; t.ondblclick = ev => ev.stopPropagation();
      const b = el('div', { className: 'item', draggable: true, tabIndex: 0 }, t, laminaDe(x, 0), el('div', {}, el('span', { className: 'nom', textContent: x.titulo }), el('small', { textContent: [x.tipo === 'presentacion' && x.segundos ? 'Sola cada ' + segs(x.segundos).replace(/ segundos?/, ' s') : '', x.nota].filter(Boolean).join(' · ') || 'notas' })), el('i', { className: 'punto', title: 'En vivo' }));
      const ver = () => orden('verDeLista', { clave: x.clave }); b.onclick = ver; b.ondblclick = async () => { await ver(); orden('enVivo'); };
      b.oncontextmenu = v => { v.preventDefault(); cerrar(); ventanita([...(x.tipo === 'cancion' ? [{ t: 'Editar', lado: () => opcionesEditar(x) }, { t: 'Agrupar slides', v: SLIDES[(x.juntos ?? 1) - 1], lado: () => opcionesAgrupar(x) }] : []), ...(x.presentacion ? [{ t: 'Editar', hacer: intentar(() => editarP(x.presentacion)) }] : []), ...(x.tipo === 'biblia' && Pasajes.cita(x.titulo) ? [{ t: 'Agregar más versículos', hacer: intentar(() => formVersiculos(x, b)) }] : []), ...(x.tipo === 'presentacion' ? [filaSegundos({ id: x.presentacion, clave: x.clave, segundos: x.segundos, titulo: x.titulo }, b)] : []), { t: 'Nota', v: x.nota, hacer: () => editarNota(x, b) }, { t: 'Quitar', peligro: true, hacer: () => orden('quitar', { clave: x.clave }) }], v.clientX, v.clientY, 'item'); };
      b.ondragstart = v => { arrastre = { clave: x.clave }; v.dataTransfer.setData('text/plain', x.titulo); v.dataTransfer.effectAllowed = 'move'; }; b.ondragend = finArrastre;
      const g = el('div', { className: 'grupo' }, b); g.dataset.clave = x.clave;
      if (ab) { g.append(...x.diapositivas.map((d, k) => { const c = el('div'), s = el('button', { className: 'sub' }, laminaDe(x, k), c); if (d.etiqueta) c.append(el('div', { className: 'franja', textContent: d.etiqueta })); c.append(el('p', { textContent: d.lineas[0] || '' })); s.onclick = () => orden('verDeLista', { clave: x.clave, i: k }); s.ondblclick = async () => { await orden('verDeLista', { clave: x.clave, i: k }); orden('enVivo', { quieta: true }); }; return s; })); agrupar([...g.children].slice(1), x.diapositivas); }
      return g;
    }) : [el('p', { className: 'vacio', textContent: 'Arrastra una canción hasta aquí, o tócala dos veces.' }), alVivo()]));
    $$('.textoL', caja).forEach(ajustar); caja.scrollTop = alto;
  }
  for (const g of $$('.grupo', caja)) { const mio = e.previa?.clave === g.dataset.clave; g.firstChild.setAttribute('aria-current', mio); $('.punto', g).hidden = e.vivo?.clave !== g.dataset.clave; $$('.sub', g).forEach((s, k) => s.setAttribute('aria-current', mio && e.previa.i === k)); }
}
function editarNota(x, b) {
  cerrar(); const r = b.getBoundingClientRect(), n = el('input', { value: x.nota || '', placeholder: 'Escribe una nota' }), v = el('div', { className: 'ventanita editor' }), listo = () => { cerrar(); orden('anotar', { clave: x.clave, nota: n.value }); };
  const no = el('button', { className: 'accion', textContent: 'Cancelar' }), si = el('button', { className: 'accion', textContent: 'Listo' }); no.onclick = cerrar; si.onclick = listo; n.onkeydown = k => { if (k.key === 'Enter') listo(); };
  v.append(el('div', { className: 'cabeza' }, no, el('b', { textContent: 'Nota' }), si), el('div', { className: 'cuerpo' }, el('label', { className: 'fila' }, el('span', { textContent: 'Nota' }), n)));
  document.body.append(v); v.style.left = Math.min(r.right + 10, innerWidth - v.offsetWidth - 8) + 'px'; v.style.top = Math.min(r.top, innerHeight - v.offsetHeight - 8) + 'px'; n.focus();
}

let arrastre = null;
const zona = $('#cLista'), quitarMarcas = () => { $('#lista').classList.remove('recibe'); $$('.encima').forEach(g => g.classList.remove('encima')); $$('.grupo.antes').forEach(g => g.classList.remove('antes')); };
function finArrastre() { arrastre = null; quitarMarcas(); }
const destino = y => { const gs = $$('#lista .grupo'), k = gs.findIndex(g => { const r = g.getBoundingClientRect(); return y < r.top + r.height / 2; }); return k < 0 ? gs.length : k; };
const recibeFondo = x => !!x && !['medio', 'presentacion'].includes(x.tipo);
function encima(v) {
  if (!arrastre?.fondo) return null; const g = v.target.closest?.('.grupo'); if (!g || !recibeFondo(E.lista.find(x => x.clave === g.dataset.clave))) return null;
  const r = g.firstChild.getBoundingClientRect(), borde = r.height * .2; return v.clientY < r.top + borde || (g.childElementCount === 1 && v.clientY > r.bottom - borde) ? null : g;
}
const correr = y => { const l = $('#lista'), r = l.getBoundingClientRect(); if (y < r.top + 36) l.scrollTop -= 14; else if (y > r.bottom - 36) l.scrollTop += 14; };
zona.ondragover = v => { if (!arrastre) return; v.preventDefault(); correr(v.clientY); v.dataTransfer.dropEffect = arrastre.crear ? 'copy' : 'move'; const s = encima(v); quitarMarcas(); if (s) return s.classList.add('encima'); const k = destino(v.clientY); $('#lista').classList.toggle('recibe', k >= E.lista.length); $$('#lista .grupo').forEach((g, i) => g.classList.toggle('antes', i === k)); };
zona.ondragleave = v => { if (!zona.contains(v.relatedTarget)) quitarMarcas(); };
zona.ondrop = intentar(async v => {
  if (!arrastre) return; v.preventDefault(); const a = arrastre, s = encima(v), k = destino(v.clientY); finArrastre(); if (s) return puente.orden('fondoDe', { clave: s.dataset.clave, fondo: a.fondo });
  if (a.crear) return puente.orden('agregar', { item: await a.crear(), en: k });
  const de = E.lista.findIndex(x => x.clave === a.clave), al = de < k ? k - 1 : k; if (de >= 0 && de !== al) await puente.orden('reordenar', { clave: a.clave, a: al });
});

const previa = $('#cPrevia');
previa.ondragover = v => { if (!arrastre?.fondo || !recibeFondo(E.previa?.item)) return; v.preventDefault(); v.dataTransfer.dropEffect = 'copy'; previa.classList.add('encima'); };
previa.ondragleave = v => { if (!previa.contains(v.relatedTarget)) quitarMarcas(); };
previa.ondrop = intentar(async v => { if (!arrastre?.fondo || !recibeFondo(E.previa?.item)) return; v.preventDefault(); const { fondo } = arrastre, clave = E.previa.clave; finArrastre(); await (clave ? puente.orden('fondoDe', { clave, fondo }) : puente.orden('fondoPrevia', { fondo })); });

const leer = async (q, ...p) => memoria[q + JSON.stringify(p)] ??= await puente.leer(q, ...p);
const fondoBiblia = async () => (await leer('porDefecto')).biblia;
const comoFondo = m => ({ tipo: m.tipo, archivo: m.archivo, medio: m.id, titulo: m.titulo, proporcion: m.proporcion === 'auto' ? 'llenar' : m.proporcion, volumen: 0, repetir: true }); // de fondo: llena la pantalla, se repite y va sin sonido
const deMedio = m => ({ tipo: 'medio', titulo: m.titulo, fondo: { tipo: m.tipo, archivo: m.archivo, medio: m.id, proporcion: m.proporcion === 'auto' ? 'mantener' : m.proporcion, volumen: m.mudo ? 0 : m.volumen, repetir: false }, diapositivas: [{ etiqueta: null, lineas: [] }] });
async function deCancion(id) { const c = await puente.leer('cancion', id); if (!c.diapositivas.length) throw new Error('«' + c.titulo + '» no tiene letra guardada'); return { tipo: 'cancion', id: c.id, titulo: c.titulo, fondo: c.fondo && c.fondo.tipo !== 'nada' ? c.fondo : (await leer('porDefecto')).cancion, letra: c.letra ?? null, autor: c.autor, derechos: c.derechos, diapositivas: c.diapositivas }; }
async function deBiblia(vs, nombre, version = B.version, entero = false) {
  const v = (await leer('versiones')).find(x => x.id === version), l = (await leer('libros', version)).find(x => x.nombre === nombre), c = vs[0].capitulo, a = vs[0].versiculo, z = vs.at(-1).versiculo;
  return { tipo: 'biblia', titulo: `${nombre} ${c}${entero ? '' : ':' + a + (z !== a ? '-' + z : '')} (${v.sigla})`, fondo: await fondoBiblia(), diapositivas: Pasajes.armar({ nombre, corto: l?.sigla || nombre, capitulo: c, sigla: v.sigla, entero }, enPartes(vs.map(x => ({ n: x.versiculo, texto: Pasajes.limpio(x.texto) })))) };
}
const repartidos = new Map(); function enPartes(vs) { const o = OP.publico, k = JSON.stringify([vs, letraDe(o, 'biblia'), extraDe(o, { tipo: 'biblia', i: 0 }), o.cortar, o.lineas, o.repartir, o.minimo, OP.avanzado?.reemplazo]); if (!repartidos.has(k)) { if (repartidos.size > 300) repartidos.clear(); repartidos.set(k, repartirPasaje(vs, o)); } return repartidos.get(k); }
function redividir(e) {
  const f = d => JSON.stringify([d.etiqueta, d.versos, d.referencia, d.refCorta, d.pasaje, d.pasajeCorto, !!d.ultima]), uno = (x, clave) => { const p = Pasajes.leer(x); if (!p) return; const d = Pasajes.armar(p, enPartes(p.vs)); if (d.map(f).join() !== x.diapositivas.map(f).join()) puente.orden('dividido', { clave, titulo: x.titulo, diapositivas: d }).catch(() => {}); };
  for (const x of e.lista) uno(x, x.clave); if (e.previa && !e.previa.clave) uno(e.previa.item, null);
}
function versiculo(b, crear, capitulo) {
  b.classList.add('versiculo'); b.title = 'Doble clic para proyectar'; b.ondblclick = intentar(async ev => { const item = await crear(ev); await puente.orden('ver', !ev.shiftKey && OP.publico.cortar ? await capitulo() : { item }); await puente.orden('enVivo'); });
  const m = el('span', { className: 'masK', textContent: '+', title: 'Agregar a la lista' }); m.setAttribute('role', 'button'); m.setAttribute('aria-label', 'Agregar a la lista'); m.ondblclick = v => v.stopPropagation();
  m.onclick = intentar(async v => { v.stopPropagation(); if (m.classList.contains('ya')) return; await puente.orden('agregar', { item: await b.elegidos() }); m.classList.add('ya'); m.textContent = '✓'; setTimeout(() => { m.classList.remove('ya'); m.textContent = '+'; }, 1200); }); b.append(m); return b;
}
function anchoCita(bs) { const b = bs[0]?.querySelector('b'); if (!b) return; const x = document.createElement('canvas').getContext('2d'); x.font = getComputedStyle(b).font; const w = Math.ceil(Math.max(...bs.map(r => x.measureText(r.querySelector('b').textContent).width))) + 2; for (const r of bs) r.style.setProperty('--cita', w + 'px'); }
function activar(b, crear, arrastrar, fondo) { b.onclick = intentar(async ev => { $$('#resultados [aria-current=true]').forEach(x => x.setAttribute('aria-current', 'false')); b.setAttribute('aria-current', 'true'); await puente.orden('ver', { item: await crear(ev) }); }); b.ondblclick = intentar(async ev => { await puente.orden('agregar', { item: await crear(ev) }); }); b.draggable = true; b.ondragstart = v => { arrastre = { crear: () => (arrastrar ?? crear)({}), fondo }; v.dataTransfer.setData('text/plain', b.textContent); v.dataTransfer.effectAllowed = 'copy'; }; b.ondragend = finArrastre; return b; }
const PISTA = { canciones: 'Título, autor o parte de la letra', biblia: 'Juan 3:16, o palabras del versículo', medios: 'Buscar', temas: 'Buscar', presentaciones: 'Buscar una presentación' };
const CLASES = { medios: [['video', 'Mis videos'], ['imagen', 'Mis imágenes'], ['audio', 'Audio'], ['camara', 'Cámaras']], temas: [['cancion', 'Canción'], ['biblia', 'Biblia'], ['presentacion', 'Presentación']] };
const deFondos = () => ['fondos', 'misfondos'].includes(F.medios), deKeynonia = () => ['catalogo', 'mis'].includes(F.canciones), carpetaDe = k => k.startsWith('carpeta:') ? k.slice(8) : null;
const arbol = { proyectero: localStorage.getItem('arbolProyectero') !== 'no', otros: localStorage.getItem('arbolOtros') === 'si', fondos: localStorage.getItem('arbolFondos') !== 'no' }, C = { lista: [], cuantas: {} };
const leerCarpeta = id => memoria['carpeta' + id] ??= puente.carpeta('canciones', id).then(r => { C.cuantas[id] = r.canciones.length; return r; }, e => { delete memoria['carpeta' + id]; C.cuantas[id] = null; throw e; });
const olvidarCanciones = () => { for (const k in memoria) if (k === 'canciones[]' || k.startsWith('carpeta')) delete memoria[k]; };
async function verCarpetas() { C.lista = await puente.carpeta('lista'); if (arbol.otros) for (const c of C.lista) if (c.ruta) leerCarpeta(c.id).catch(() => {}).finally(() => tab === 'canciones' && pintarColumnas()); }
const LISTAS = {
  async canciones(q) {
    if (deKeynonia()) return deLibreria(F.canciones, q); const id = carpetaDe(F.canciones), p = sinTilde(q).split(/\s+/).filter(Boolean); let t, vacio, mas = '';
    if (id) { try { const x = await leerCarpeta(id); t = x.canciones; vacio = x.aviso || 'Esta carpeta no tiene canciones.'; if (x.malos) mas = ` · ${x.malos === 1 ? '1 archivo no se pudo' : x.malos + ' archivos no se pudieron'} leer`; if (x.lleno) mas += ' · carpeta muy grande, faltan archivos'; } catch (e) { return { n: '', hijos: [], vacio: e.message }; } } else return deLibreria('mis', q);
    const r = t.filter(c => p.every(x => c.buscar.includes(x)));
    return { n: r.length + (r.length === 1 ? ' canción' : ' canciones') + mas, vacio: q && t.length ? 'No encontré nada aquí.' : vacio, hijos: r.map(c => {
      const b = activar(el('button', { className: 'renglon' }, icono('canciones'), el('div', { className: 'nom', textContent: c.titulo }), el('span', { textContent: c.autor }), ...(c.propia ? [el('span', { textContent: c.nueva ? 'Creada aquí' : 'Corregida' })] : [])), () => deCancion(c.id));
      b.oncontextmenu = v => { v.preventDefault(); cerrar(); ventanita([{ t: 'Editar', hacer: () => editar(c.id) }, { t: 'Agregar a la lista', hacer: intentar(async () => puente.orden('agregar', { item: await deCancion(c.id) })) }], v.clientX, v.clientY, 'cancion'); }; return b;
    }) };
  },
  async biblia(q) {
    if (!B.version) return { n: '', hijos: [], vacio: 'Este computador no tiene Biblias. Agrega una a la izquierda.' };
    const p = await leer('pasaje', B.version, q || (await leer('libros', B.version))[0].nombre + ' 1'); let vs, nom; B.ubica = p?.versiculos.length ? { nombre: p.nombre, capitulo: p.capitulo } : null;
    if (p?.versiculos.length) { vs = (await leer('pasaje', B.version, `${p.nombre} ${p.capitulo}`)).versiculos; nom = () => p.nombre; } else if (q.trim().length > 2) { vs = await leer('buscar', B.version, q); nom = v => v.nombre; } else return { n: '', hijos: [] };
    const bs = vs.map(v => { const elegidos = () => { const s = vs.filter((_, k) => bs[k].getAttribute('aria-current') === 'true'); return deBiblia(s.includes(v) ? s : [v], nom(v)); }, crear = ev => {
      const i = vs.indexOf(v); let a = i, z = i; if (ev.shiftKey && p && B.desde !== null && B.lista === vs) [a, z] = [Math.min(B.desde, i), Math.max(B.desde, i)]; else B.desde = i; B.lista = vs; for (let k = a; k <= z; k++) bs[k].setAttribute('aria-current', 'true'); return deBiblia(vs.slice(a, z + 1), nom(v)); };
      const b = activar(el('button', { className: 'renglon' }, el('b', { textContent: `${nom(v)} ${v.capitulo}:${v.versiculo}` }), el('em', { textContent: v.texto })), crear, elegidos); b.elegidos = elegidos; return versiculo(b, crear, async () => { const item = await deBiblia((await leer('pasaje', B.version, `${nom(v)} ${v.capitulo}`)).versiculos, nom(v), B.version, true); return { item, i: Math.max(0, item.diapositivas.findIndex(d => d.versos[0].n === v.versiculo)) }; }); });
    return { n: vs.length + ' versículos', hijos: bs, alPoner: () => { anchoCita(bs); if (p?.desde) { const k = vs.findIndex(v => v.versiculo === p.desde); if (k >= 0) { bs[k].scrollIntoView({ block: 'start' }); B.desde = k; B.lista = vs; for (const v of vs) if (v.versiculo >= p.desde && v.versiculo <= p.hasta) bs[vs.indexOf(v)].setAttribute('aria-current', 'true'); } } } };
  },
  async medios(q) { const otra = { fondos: listaCatalogo, misfondos: listaMisFondos, imagen: listaMisImagenes, camara: listaCamaras }[F.medios]; if (otra) return otra(q); const t = sinTilde(q), r = (await leer('medios')).filter(m => m.tipo === F.medios && !m.fuera && sinTilde(m.titulo).includes(t)); return { n: r.length + ' elementos', reja: true, alPoner: () => ponerBarra(F.medios), hijos: r.map(m => { const no = !m.archivo || m.tipo === 'audio', l = nodo('div', 'lamina', capaFondo({ tipo: 'imagen', medio: m.id })), b = el('button', { className: 'ficha' + (no ? ' falta' : ''), title: no ? 'En construcción' : m.titulo }, l, el('small', { textContent: m.titulo })); return conQuitar(no ? b : activar(b, async () => deMedio(m), undefined, comoFondo(m)), m, F.medios, !no); }) }; },
  async temas(q) { const t = sinTilde(q), r = (await leer('temas')).filter(m => m.clase === F.temas && sinTilde(m.titulo).includes(t)); return { n: r.length + ' temas', reja: true, hijos: r.map(m => { const falta = 'archivo' in m.fondo && !m.fondo.archivo, b = el('button', { className: 'ficha' + (falta ? ' falta' : ''), title: falta ? `Falta el archivo «${m.fondo.titulo}»` : m.titulo }, lamina({ lineas: ['Letra de', 'la canción'] }, m.fondo), el('small', { textContent: m.titulo })); b.onclick = intentar(async () => { if (falta) throw new Error(b.title); if (!E.previa) throw new Error('Primero toca una canción y luego el tema'); if (E.previa.item.tipo === 'medio') throw new Error('Un video o imagen no lleva tema'); if (E.previa.item.tipo === 'presentacion') throw new Error('Una presentación no lleva tema'); await puente.orden('fondoPrevia', { fondo: m.fondo }); }); return b; }), letras: true }; },
};
const llenar = intentar(async () => {
  $('#bNueva').hidden = tab !== 'canciones'; $('#busca').placeholder = tab === 'medios' ? deFondos() ? 'Buscar un fondo: nubes, oro, cruz…' : F.medios === 'imagen' ? 'Buscar una imagen por su nombre' : PISTA.medios : PISTA[tab]; const mio = ++turno, caja = $('#resultados'), r = await LISTAS[tab]($('#busca').value); if (mio !== turno) return;
  caja.classList.toggle('reja', !!r.reja); caja.replaceChildren(...(r.hijos.length ? r.hijos : [el('p', { className: 'vacio', textContent: r.vacio ?? 'No encontré nada.' })])); caja.scrollTop = 0; $('#cuenta').textContent = r.n; if (r.letras) $$('.textoL', caja).forEach(ajustar); r.alPoner?.(); await pintarColumnas();
});
const textos = {};
async function elegir(t) {
  textos[tab] = $('#busca').value; tab = t; cerrar(); $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t)); $('#busca').placeholder = PISTA[t]; $('#busca').value = textos[t] ?? '';
  await llenar();
}
$$('[data-tab]').forEach(b => b.onclick = () => elegir(b.dataset.tab));
const opcionC = (texto, elegida, hacer, ic, dato) => { const b = el('button', { type: 'button', className: 'fuente', title: texto }, ...(ic ? [icono(ic)] : []), el('span', { textContent: texto })); if (dato !== undefined) b.append(el('b', { textContent: dato })); b.setAttribute('role', 'option'); b.setAttribute('aria-selected', elegida); b.onclick = intentar(hacer); return b; };
const dibujada = {}; function columna(id, firma, hacer) { const c = $(id); if (dibujada[id] === firma) return; dibujada[id] = firma; const y = c.scrollTop, hijos = hacer(); c.replaceChildren(...hijos); c.scrollTop = y; const s = $('[aria-selected=true]', c); if (s) { const r = s.getBoundingClientRect(), q = c.getBoundingClientRect(); if (r.top < q.top || r.bottom > q.bottom) s.scrollIntoView({ block: 'center' }); } }
const buscarPasaje = t => { $('#busca').value = t; B.desde = null; return llenar(); };
async function cambiarVersion(id) {
  const antes = B.version ? await leer('libros', B.version) : [], u = B.ubica, n = u ? antes.findIndex(x => x.nombre === u.nombre) : -1, era = antes[n]; B.version = id; B.desde = null;
  const ls = await leer('libros', id), nuevo = era && (ls.find(x => sinTilde(x.otro || '') === sinTilde(era.otro || '')) ?? ls.find(x => sinTilde(x.nombre) === sinTilde(era.nombre))), q = $('#busca').value; if (nuevo && q.trim()) $('#busca').value = nuevo.nombre + ' ' + (q.match(/\d+\s*(?:[:.]\s*\d+(?:\s*-\s*\d+)?)?\s*$/)?.[0].trim() ?? u.capitulo); await llenar();
}
function editarCarpeta(c, que, b) {
  cerrar(); const ruta = que === 'ruta', r = b.getBoundingClientRect(), n = el('input', { value: c[que], placeholder: ruta ? 'Pega aquí la ruta' : 'Nombre', spellcheck: false }), v = el('div', { className: 'ventanita editor' + (ruta ? ' ancha' : '') }), mal = el('p', { className: 'nota mal', hidden: true });
  const listo = async () => { try { mal.hidden = true; const x = await puente.carpeta(ruta ? 'apuntar' : 'nombrar', { id: c.id, [que]: n.value }); cerrar(); C.lista = C.lista.map(y => y.id === x.id ? x : y); if (ruta) { delete memoria['carpeta' + c.id]; delete C.cuantas[c.id]; F.canciones = 'carpeta:' + c.id; localStorage.setItem('dondeCanciones', F.canciones); $('#busca').value = ''; await llenar(); } else await pintarColumnas(); } catch (e) { mal.textContent = e.message; mal.hidden = false; } };
  const no = el('button', { className: 'accion', textContent: 'Cancelar' }), si = el('button', { className: 'accion', textContent: 'Listo' }); no.onclick = cerrar; si.onclick = listo; n.onkeydown = k => { if (k.key === 'Enter') listo(); };
  const cuerpo = el('div', { className: 'cuerpo' }, el('label', { className: 'fila' }, el('span', { textContent: ruta ? 'Ruta' : 'Nombre' }), n)); if (ruta) { const q = el('button', { type: 'button', className: 'fila abre' }, el('span', { textContent: 'Buscar carpeta' })); q.onclick = intentar(async () => { const x = await puente.carpeta('elegir', n.value); if (x) { n.value = x; await listo(); } }); cuerpo.append(q); }
  cuerpo.append(mal); v.append(el('div', { className: 'cabeza' }, no, el('b', { textContent: ruta ? c.nombre : 'Renombrar' }), si), cuerpo); document.body.append(v); v.style.left = Math.min(r.right + 10, innerWidth - v.offsetWidth - 8) + 'px'; v.style.top = Math.min(r.top, innerHeight - v.offsetHeight - 90) + 'px'; n.focus(); n.select();
}
const raiz = (k, n, ic, dentro) => { const b = opcionC(n, !arbol[k] && dentro, async () => { arbol[k] = !arbol[k]; localStorage.setItem({ proyectero: 'arbolProyectero', otros: 'arbolOtros', fondos: 'arbolFondos' }[k], arbol[k] ? 'si' : 'no'); await pintarColumnas(); if (k === 'otros' && arbol.otros) await verCarpetas(); }, ic); b.classList.add('raizA'); b.setAttribute('aria-expanded', arbol[k]); return b; };
async function pintarColumnas() {
  const t = tab, biblia = t === 'biblia', vs = biblia ? await leer('versiones') : [], ls = biblia && B.version ? await leer('libros', B.version) : []; if (t !== tab) return;
  if (biblia) columna('#fuentes', 'b' + B.version + JSON.stringify(vs), () => [...vs.map(v => { const b = opcionC(v.nombre, v.id === B.version, () => cambiarVersion(v.id), null, v.sigla); if (v.propia) b.oncontextmenu = q => { q.preventDefault(); cerrar(); ventanita(menuBiblia(v, b), q.clientX, q.clientY, 'biblia'); }; return b; }), botonBiblia()]);
  else if (t === 'canciones') columna('#fuentes', JSON.stringify([F.canciones, arbol, C, firmaCuenta()]), () => {
    const ir = k => () => { if (carpetaDe(k)) delete memoria['carpeta' + carpetaDe(k)]; F.canciones = k; localStorage.setItem('dondeCanciones', k); return llenar(); }, hija = (k, n, ic, dato) => { const b = opcionC(n, F.canciones === k, ir(k), ic, dato); b.classList.add('hija'); return b; };
    const carpeta = c => { const b = hija('carpeta:' + c.id, c.nombre, 'carpeta', c.ruta ? C.cuantas[c.id] ?? undefined : undefined); b.title = c.ruta || 'Sin ruta'; b.oncontextmenu = v => { v.preventDefault(); cerrar(); ventanita([{ t: 'Editar ruta', hacer: () => editarCarpeta(c, 'ruta', b) }, { t: 'Renombrar', hacer: () => editarCarpeta(c, 'nombre', b) }], v.clientX, v.clientY, 'carpeta'); }; return b; };
    return [raiz('proyectero', 'Proyectero', 'proyectero', !carpetaDe(F.canciones)), ...(arbol.proyectero ? [el('h4', { className: 'libreria hija' }, icono('libreria'), 'Librería'), hija('catalogo', 'Catálogo', 'keynonia'), hija('mis', 'Mis canciones', 'canciones')] : []), ...(window.Web ? [] : [raiz('otros', 'Otros', 'carpeta', !!carpetaDe(F.canciones))]), ...(arbol.otros && !window.Web ? C.lista.map(carpeta) : []), ...filaCuenta()];
  });
  else if (t === 'medios') columna('#fuentes', JSON.stringify([t, F.medios, arbol.fondos]), () => {
    const ir = (k, n, ic, clase) => { const b = opcionC(n, F.medios === k, () => { F.medios = k; localStorage.setItem('dondeMedios', k); $$('#fuentes [aria-selected=true]').forEach(x => x.setAttribute('aria-selected', 'false')); b.setAttribute('aria-selected', 'true'); return llenar(); }, ic); if (clase) b.classList.add(clase); return b; };
    return [raiz('fondos', 'Proyectero', 'proyectero', deFondos()), ...(arbol.fondos ? [ir('fondos', 'Catálogo de fondos', 'fondos', 'hija'), ir('misfondos', 'Mis fondos', 'medios', 'hija')] : []), el('hr', { className: 'separaC' }), ...CLASES.medios.map(([k, n]) => ir(k, n, k === 'video' ? 'medios' : k))];
  });
  else if (t === 'presentaciones') columna('#fuentes', t, () => [opcionC('Mis presentaciones', true, () => llenar(), 'presentaciones')]);
  else columna('#fuentes', t + F[t], () => CLASES[t].map(([k, n]) => opcionC(n, F[t] === k, () => { F[t] = k; return llenar(); }, { video: 'medios', cancion: 'canciones', presentacion: 'presentaciones' }[k] ?? k)));
  $('#libros').hidden = $('#capitulos').hidden = !biblia; if (!biblia) return; const u = B.ubica, l = ls.find(x => x.nombre === u?.nombre), caps = l ? await leer('capitulos', B.version, l.n) : []; if (t !== tab || u !== B.ubica) return;
  columna('#libros', B.version + (l?.n ?? ''), () => ls.map(x => opcionC(x.nombre, x === l, () => buscarPasaje(x.nombre + ' 1'))));
  columna('#capitulos', B.version + (l?.n ?? '') + ':' + (u?.capitulo ?? ''), () => caps.map(c => opcionC(String(c), u.capitulo === c, () => buscarPasaje(l.nombre + ' ' + c))));
}
let espera = 0; $('#busca').oninput = () => { clearTimeout(espera); espera = setTimeout(llenar, 120); };

const TECLAS = {
  ArrowRight: ['mover', { hacia: 'siguiente' }], n: ['mover', { hacia: 'siguiente' }], ' ': ['mover', { hacia: 'siguiente' }], ArrowLeft: ['mover', { hacia: 'anterior' }], p: ['mover', { hacia: 'anterior' }], Backspace: ['mover', { hacia: 'anterior' }],
  Home: ['extremo', { cual: 'inicio' }], End: ['extremo', { cual: 'final' }], ArrowDown: ['elegirLista', { hacia: 'siguiente' }], ArrowUp: ['elegirLista', { hacia: 'anterior' }], PageDown: ['moverLista', { hacia: 'siguiente' }], PageUp: ['moverLista', { hacia: 'anterior' }],
  c: ['saltar', { grupo: 'coro' }], v: ['saltar', { grupo: 'verso' }], b: ['saltar', { grupo: 'puente' }], i: ['saltar', { grupo: 'intro' }], r: ['saltar', { grupo: 'precoro' }], e: ['saltar', { grupo: 'final' }], t: ['saltar', { grupo: 'refrain' }], s: ['saltar', { grupo: 'solo' }],
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('.ventanita')) e.preventDefault(); return cerrar(); } const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (e.ctrlKey && k === 's') { e.preventDefault(); if ($('dialog[open]')) return; return edita ? guardarCancion(false) : guardar('guardar'); }
  if ($('dialog[open]')) return;
  if (edita) { if (e.ctrlKey && (k === 'z' || k === 'y')) { e.preventDefault(); k === 'y' || e.shiftKey ? rehacer() : deshacer(); } return; } if (e.target.matches('input, textarea') || e.altKey || e.metaKey) return;
  if (e.ctrlKey) { const o = { b: 'negro', c: 'limpiar', l: 'logo' }[k]; if (o) { e.preventDefault(); orden(o); } return; }
  if (e.target.closest('.ventanita')) return; if (TECLAS[k]) { e.preventDefault(); orden(...TECLAS[k]); }
});
addEventListener('resize', () => $$('.textoL').forEach(ajustar));
puente.alEstado(pintar); puente.alAviso(aviso);
intentar(async () => { if (document.readyState === 'loading') await new Promise(r => addEventListener('DOMContentLoaded', r)); D = await leer('porDefecto'); pintar(await puente.inicio()); const v = await leer('versiones'); B.version = v.find(x => x.id === 'RVR')?.id ?? v[0]?.id; await verCarpetas().catch(() => {}); await elegir('canciones'); cuentaAlAbrir(); let bo = null; try { bo = JSON.parse(localStorage.getItem('borrador')); } catch { /* sin borrador */ } if (bo) { const c = bo.como ? await deBorrador(bo) : bo.id == null ? {} : await puente.leer('cancion', bo.id); if (c) { abrirEditor(c, bo, bo.como); aviso('Recuperé la canción que estabas editando'); } } window.listoYa = true; })();
