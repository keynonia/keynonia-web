let D = null, tab = 'estudio', X = null, eligiendo = null, grupoVe = null, CELS = []; const F = {}, memoria = {}, leer = async () => null, llenar = async () => {};
const manda = intentar((o, x) => puente.estudio(o, x)), camDe = id => X?.camaras.find(c => c.id === id), fichas = new Map(), claveF = c => claveCam(c.comoFondo) + c.comoFondo.proporcion;

function fichaCam(c) {
  const l = nodo('div', 'lamina'), n = nodo('b', 'numC'), t = nodo('span', 'nombreC'), s = nodo('span', 'estadoC'), que = nodo('i', 'queC'), b = el('button', { type: 'button', className: 'camE' }, l, nodo('div', 'pieC', n, t, s)); l.append(que);
  const f = { b, n, t, s, que, l, k: '', viva: null }; b.dataset.id = c.id;
  b.onclick = () => { if (eligiendo) { const g = X.grupos.find(g => g.id === eligiendo); return manda('grupo', { orden: 'poner', id: eligiendo, camara: c.id, si: !g.camaras.includes(c.id) }); } if (c.id !== X.alAire) manda('siguiente', c.id); };
  b.ondblclick = () => { if (!eligiendo) alAire(c.id); };
  b.oncontextmenu = v => { v.preventDefault(); const h = camDe(c.id); cerrar(); if (h) ventanita(menuE(h, b), v.clientX, v.clientY, 'camE'); }; return f;
}
function alAire(id) { const f = fichas.get(id); if (!f || id === X.alAire) return; if (f.viva?.dataset.estado !== 'viva') return aviso('Esa cámara todavía no tiene imagen'); manda('alAire', id); }
function menuE(c, b) {
  return [{ t: 'Mandar al aire', no: c.id === X.alAire ? 'Ya está al aire' : '', hacer: () => alAire(c.id) }, { t: 'Renombrar', hacer: () => pedirNombre(b, 'Nombre de la cámara', c.nombre, n => puente.camara('guardar', { id: c.id, nombre: n })) }, { t: 'Editar', hacer: intentar(() => editarCamara(c)) },
    ...(X.grupos.length ? [{ t: 'Grupos', lado: () => X.grupos.map(g => { const ya = g.camaras.includes(c.id); return { t: g.nombre, elegida: ya, hacer: () => manda('grupo', { orden: 'poner', id: g.id, camara: c.id, si: !ya }) }; }) }] : []), ...(esCel(c) ? [{ t: 'Vincular de nuevo', hacer: intentar(() => vincularCel(c)) }] : []),
    { t: 'Eliminar', peligro: true, hacer: () => confirmar(b, esCel(c) ? `Se elimina «${c.nombre}» y ese celular queda desvinculado. Para usarlo otra vez hay que escanear de nuevo.` : `Se elimina «${c.nombre}» de tus cámaras.`, 'Eliminar cámara', () => puente.camara('quitar', c.id)) }];
}
function pedirNombre(b, titulo, valor, guardar) {
  cerrar(); const r = b.getBoundingClientRect(), n = el('input', { value: valor, maxLength: 40, placeholder: 'Nombre', spellcheck: false }), listo = intentar(async () => { if (!n.value.trim()) return n.focus(); await guardar(n.value.trim()); cerrar(); }), no = el('button', { type: 'button', className: 'accion', textContent: 'Cancelar' }), si = el('button', { type: 'button', className: 'accion', textContent: 'Listo' }), v = el('div', { className: 'ventanita editor' }, el('div', { className: 'cabeza' }, no, el('b', { textContent: titulo }), si), el('div', { className: 'cuerpo' }, el('label', { className: 'fila' }, el('span', { textContent: 'Nombre' }), n)));
  no.onclick = cerrar; si.onclick = listo; n.onkeydown = k => { if (k.key === 'Enter') listo(); }; document.body.append(v); v.style.left = Math.max(8, Math.min(r.left, innerWidth - v.offsetWidth - 8)) + 'px'; v.style.top = Math.max(8, Math.min(r.top + 40, innerHeight - v.offsetHeight - 8)) + 'px'; n.focus(); n.select();
}
const mas = el('button', { type: 'button', className: 'camE masE' }, nodo('div', 'lamina', icono('mas')), nodo('div', 'pieC', nodo('span', 'nombreC', 'Agregar cámara'))); mas.onclick = () => agregarCam(mas);
function pintarCamaras() {
  const caja = $('#camaras'), g = X.grupos.find(g => g.id === (eligiendo ?? grupoVe)), l = [...X.camaras].sort((a, b) => a.numero - b.numero);
  for (const [id, f] of fichas) if (!camDe(id)) { f.b.remove(); fichas.delete(id); }
  for (const c of l) {
    let f = fichas.get(c.id); if (!f) fichas.set(c.id, f = fichaCam(c)); const k = claveF(c); if (f.k !== k) { f.k = k; f.viva?.remove(); f.viva = camaraViva({ ...c.comoFondo, audio: null }, { aviso: true }); f.l.prepend(f.viva); }
    const aire = c.id === X.alAire, sig = c.id === X.siguiente; f.n.textContent = c.numero; f.t.textContent = f.b.title = c.nombre; f.b.classList.toggle('aire', aire); f.b.classList.toggle('apagada', aire && !X.encendida); f.b.classList.toggle('sig', sig); f.que.textContent = aire ? 'Al aire' : sig ? 'Siguiente' : ''; f.que.hidden = !aire && !sig;
    f.b.classList.toggle('dentro', !!eligiendo && !!g?.camaras.includes(c.id)); f.b.hidden = !eligiendo && !!g && !g.camaras.includes(c.id);
  }
  const van = [...l.map(c => fichas.get(c.id).b), mas]; if (van.some((b, i) => caja.children[i] !== b)) caja.append(...van); mas.hidden = !!eligiendo; caja.classList.toggle('eligiendoE', !!eligiendo); caja.style.setProperty('--n', Math.max(3, Math.min(6, van.filter(b => !b.hidden).length)));
}

function pintarGrupos() {
  if (grupoVe && !X.grupos.some(g => g.id === grupoVe)) grupoVe = null; if (eligiendo && !X.grupos.some(g => g.id === eligiendo)) eligiendo = null;
  const ficha = (id, t) => { const b = el('button', { type: 'button', className: 'pestana', textContent: t }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', grupoVe === id); b.onclick = () => { grupoVe = id; eligiendo = null; pintarE(); }; if (id) b.oncontextmenu = v => { v.preventDefault(); const g = X.grupos.find(g => g.id === id); cerrar(); ventanita([{ t: 'Elegir cámaras', hacer: () => { grupoVe = eligiendo = id; pintarE(); } }, { t: 'Renombrar', hacer: () => pedirNombre(b, 'Nombre del grupo', g.nombre, n => puente.estudio('grupo', { orden: 'nombrar', id, nombre: n })) }, { t: 'Eliminar', peligro: true, hacer: () => confirmar($('#grupos'), `Se elimina el grupo «${g.nombre}». Sus cámaras no se borran.`, 'Eliminar grupo', () => puente.estudio('grupo', { orden: 'quitar', id })) }], v.clientX, v.clientY, 'grupoE'); }; return b; };
  const n = el('button', { type: 'button', className: 'accion', id: 'bGrupo', textContent: '+ Grupo' }); n.onclick = () => pedirNombre(n, 'Grupo nuevo', '', async t => { const id = await puente.estudio('grupo', { orden: 'crear', nombre: t }); grupoVe = eligiendo = id; pintarE(); });
  $('#grupos').replaceChildren(ficha(null, 'Todas'), ...X.grupos.map(g => ficha(g.id, g.nombre)), n);
  const g = X.grupos.find(g => g.id === (eligiendo ?? grupoVe)), b = $('#barraG'); b.hidden = !g || !eligiendo && !!g.camaras.length; if (b.hidden) return; const a = el('button', { type: 'button', className: 'accion', id: 'bElegir', textContent: eligiendo ? 'Listo' : 'Elegir cámaras' }); a.onclick = () => { eligiendo = eligiendo ? null : g.id; pintarE(); }; b.replaceChildren(el('span', { textContent: eligiendo ? `Toca las cámaras que van en «${g.nombre}»` : `«${g.nombre}» todavía no tiene cámaras` }), a);
}

let kSig = ''; const marcoA = $('#vAire iframe'); marcoA.onload = () => { marcoA.listo = marcoA.src !== ''; mandarA(); }; marcoA.src = '/proyectero/salida/salida.html'; function mandarA() { if (marcoA.listo && X?.aire) marcoA.contentWindow.postMessage(X.aire, '*'); }
function pintarVisores() {
  const s = camDe(X.siguiente), a = camDe(X.alAire), k = s ? claveF(s) : '', l = $('#vSiguiente .lamina'); if (k !== kSig) { kSig = k; $('.camL', l)?.remove(); if (s) l.prepend(camaraViva({ ...s.comoFondo, audio: null }, { aviso: true })); } $('.diceV', l).hidden = !!s;
  const nom = c => c ? c.numero + ' · ' + c.nombre : ''; $('#vSiguiente b').textContent = nom(s); $('#vAire b').textContent = nom(a) + (X.encendida ? '' : (a ? ' · ' : '') + 'pantalla apagada'); $('#vSiguiente').classList.toggle('sig', !!s); $('#vAire').classList.toggle('aire', X.encendida); mandarA();
  $('#bCambiar').disabled = !s; for (const b of $$('#modo button')) b.setAttribute('aria-pressed', b.dataset.tipo === X.cambio.tipo); const m = $('#bMs'); m.textContent = (X.cambio.ms / 1000).toLocaleString('es') + ' s'; m.style.visibility = X.cambio.tipo === 'fundido' ? '' : 'hidden';
  const p = $('#bSalida'); p.setAttribute('aria-pressed', X.encendida); $('span', p).textContent = X.encendida ? 'Salida encendida' : X.monitor === null ? 'Elegir monitor' : 'Salida apagada';
}
$('#bCambiar').onclick = () => X.siguiente && alAire(X.siguiente); for (const b of $$('#modo button')) b.onclick = () => manda('transicion', { ...X.cambio, tipo: b.dataset.tipo });
$('#bMs').onclick = v => entre(v.currentTarget, [200, 400, 700, 1000, 1500, 2000].map(n => [n, (n / 1000).toLocaleString('es') + ' s']), X.cambio.ms, ms => manda('transicion', { ...X.cambio, ms }));
$('#bSalida').dataset.menu = ''; $('#bSalida').onclick = v => { const b = v.currentTarget, q = X.monitores.map(m => ({ t: m.nombre, v: X.usan[m.id] ? 'Lo usa ' + X.usan[m.id] : m.medida, elegida: X.monitor === m.id, no: X.usan[m.id] ? 'Ese monitor ya muestra ' + X.usan[m.id] : '', hacer: intentar(() => puente.pantalla('encender', 'alterna', m.id)) }));
  abrir([...q, { t: 'Ninguno', elegida: X.monitor === null, hacer: intentar(() => puente.pantalla('apagar', 'alterna')) }, { nota: 'Muestra la cámara al aire con la letra encima. Al encenderla se encienden también las otras pantallas que tengas elegidas.' }], b, 'salidaE'); const w = $('.ventanita[data-clave=salidaE]'); if (w) { const r = b.getBoundingClientRect(); w.style.width = '330px'; w.style.left = Math.max(8, r.right - 330) + 'px'; } };

async function pintarCels() {
  if (!X) return; if (X.camaras.some(esCel)) CELS = await celulares(); for (const c of X.camaras) {
    const f = fichas.get(c.id); if (!f) continue; const s = f.s; if (!esCel(c)) { s.textContent = ''; continue; } const x = CELS.find(y => KCAM + y.id === c.aparato), m = x?.medidas ?? {}; if (!x?.conectado) { s.replaceChildren(nodo('em', 'malC', x ? 'No conectada' : 'Hay que vincularla')); continue; }
    s.replaceChildren(nodo('em', '', x.via === 'cable' ? 'Cable' : 'Wi-Fi'), ...(m.bateria != null ? [nodo('em', m.bateria <= 20 && !m.cargando ? 'malC' : '', m.bateria + ' %')] : []), ...(m.calor ? [nodo('em', m.calor >= 45 ? 'malC' : '', m.calor + '°')] : []));
  }
}
setInterval(pintarCels, 2000); puente.alCelular(que => { if (que === 'cambio') pintarCels(); });

function pintarE() { if (!X) return; pintarGrupos(); pintarCamaras(); pintarVisores(); pintarCels(); }
let kE = ''; puente.alEstudio(x => { const { aire, ...y } = x, k = JSON.stringify(y); X = x; if (k === kE) return mandarA(); kE = k; pintarE(); }); puente.alAviso(aviso);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('.ventanita')) { e.preventDefault(); cerrar(); } else if (eligiendo) { eligiendo = null; pintarE(); } return; }
  if (!X || e.repeat || e.ctrlKey || e.altKey || e.metaKey || $('dialog[open]') || e.target.matches('input, textarea') || e.target.closest('.ventanita') || eligiendo) return;
  if (/^[1-9]$/.test(e.key)) { e.preventDefault(); const c = X.camaras.find(c => c.numero === +e.key); if (c) alAire(c.id); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (X.siguiente) alAire(X.siguiente); }
}, true);
puente.estudio('inicio');
