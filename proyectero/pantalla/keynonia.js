const K = { correo: null, orgs: [], org: null, visto: false, ocupado: false, sinRed: false, vencida: false };
const firmaCuenta = () => [K.correo, K.org, K.visto, textoGuardado()].join('|');
const PORQUE = { red: 'sin internet', sesion: 'entra de nuevo en Cuenta', falla: 'Keynonia no lo aceptó' };
const textoGuardado = (g = E?.guardado) => !g ? '' : !g.faltan ? 'Cambios guardados en Keynonia' : (g.faltan === 1 ? '1 cambio sin subir' : g.faltan + ' cambios sin subir') + (g.motivo ? ': ' + PORQUE[g.motivo] : '');
let gAntes = null; puente.alEstado(e => {
  const g = e.guardado, t = textoGuardado(g); if (t === gAntes?.t) return; const a = gAntes; gAntes = { t, faltan: g?.faltan ?? 0, motivo: g?.motivo };
  if (g && a?.faltan && !g.faltan) aviso('Tus cambios ya quedaron guardados en Keynonia'); else if (g?.motivo && g.motivo !== a?.motivo) aviso(t); if (tab === 'canciones') pintarColumnas();
});
async function verCuenta() { Object.assign(K, { sinRed: false, vencida: false, maestra: false }, await puente.keynonia('estado'), { visto: true }); verRevisiones(); }
const entrarK = intentar(async () => {
  if (K.ocupado) return; K.ocupado = true; llenar(); if (viendoReps) pintarReps(); aviso('Sigue en tu navegador para entrar con Google');
  try { Object.assign(K, { sinRed: false, vencida: false }, await puente.keynonia('entrar'), { visto: true }); verRevisiones(); } finally { K.ocupado = false; if (tab === 'canciones') llenar(); if (viendoReps) verReps(); }
});
function paraEntrar() {
  const b = el('button', { type: 'button', className: 'tecla', id: 'bEntrar', textContent: K.ocupado ? 'Abrir el navegador otra vez' : 'Entrar con Google' });
  b.onclick = () => { K.ocupado = false; entrarK(); };
  return { n: '', hijos: [el('div', { className: 'entrar' }, el('p', { textContent: K.ocupado ? 'Termina de entrar en tu navegador y vuelve aquí.' : 'Entra con la misma cuenta que usas en Keynonia.' }), b)] };
}
const conFondo = async c => { if (!c.diapositivas.length) throw new Error('«' + c.titulo + '» no tiene letra en Keynonia'); return { ...c, tipo: 'cancion', fondo: c.fondo ?? (await leer('porDefecto')).cancion }; };
function caratula(ruta) {
  const c = el('div', { className: 'caratula' }, icono('canciones')); if (!ruta) return c;
  const i = el('img', { alt: '', loading: 'lazy', decoding: 'async', draggable: false }); i.onload = () => c.classList.add('lista'); i.onerror = () => i.remove(); i.src = '/proyectero/medio/portada/' + encodeURIComponent(ruta); c.append(i); return c;
}
async function deLibreria(cual, q) {
  try {
    if (!K.visto) await verCuenta(); if (!K.correo) return paraEntrar();
    const r = await puente.keynonia(cual), p = sinTilde(q).split(/\s+/).filter(Boolean), l = r.canciones.filter(c => p.every(x => c.buscar.includes(x)));
    return { n: l.length + ' canciones' + (r.guardado ? ' · sin internet, lo último guardado' : ''), vacio: q ? 'No encontré nada.' : 'Todavía no hay canciones aquí.', hijos: l.map(c => {
      const crear = async () => conFondo(await puente.keynonia('cancion', { origen: c.origen, id: c.id }));
      const b = activar(el('button', { className: 'renglon conCaratula' + (C.nueva === c.id ? ' recien' : '') }, caratula(c.portada), el('div', { className: 'datosC' }, el('div', { className: 'nom', textContent: c.titulo }), el('span', { textContent: c.autor }))), crear); b.dataset.id = c.id;
      const mia = c.origen === 'mis' ? c.id : c.mia; if (c.origen === 'catalogo') b.append(masMis(c));
      b.oncontextmenu = v => { v.preventDefault(); cerrar(); ventanita([mia ? { t: 'Editar slides', no: esAdmin() ? '' : SOLO_ADMIN, hacer: () => editarK({ origen: 'mis', id: mia, repertorio: null }, 'siempre') } : { t: 'Agregar a Mis canciones', no: esAdmin() ? '' : SOLO_ADMIN, hacer: () => traerK(c, $('.masK', b)) }, { t: 'Agregar a la lista', hacer: intentar(async () => puente.orden('agregar', { item: await crear() })) }], v.clientX, v.clientY, 'cancion'); }; return b;
    }) };
  } catch (e) { K.visto = K.visto && K.sinRed; return { n: '', hijos: [], vacio: e.message }; }
}
const pintarMas = (m, mia) => { m.classList.toggle('ya', !!mia); m.textContent = mia ? '✓' : '+'; m.title = mia ? 'Ya está en Mis canciones' : esAdmin() ? 'Agregar a Mis canciones' : SOLO_ADMIN; m.classList.toggle('no', !mia && !esAdmin()); m.setAttribute('aria-label', m.title); };
function masMis(c) { const m = el('span', { className: 'masK' }); m.setAttribute('role', 'button'); pintarMas(m, c.mia); m.onclick = v => { v.stopPropagation(); if (!c.mia) traerK(c, m); }; m.ondblclick = v => v.stopPropagation(); return m; }
const trayendo = new Set(), traerK = intentar(async (c, m) => {
  if (!esAdmin()) throw new Error(SOLO_ADMIN); if (trayendo.has(c.id)) return; trayendo.add(c.id); m?.classList.add('va');
  try { const r = await puente.keynonia('agregar', c.id); c.mia = r.id ?? c.id; if (m) pintarMas(m, c.mia); aviso(r.nueva ? '«' + c.titulo + '» ya está en Mis canciones' : 'Ya la tenías en Mis canciones'); } finally { trayendo.delete(c.id); m?.classList.remove('va'); }
});
const esAdmin = () => K.orgs.find(o => o.id === K.org)?.rol === 'administrador', SOLO_ADMIN = 'Solo un administrador de tu iglesia puede';
function filaCuenta() {
  if (!K.visto) return []; if (!K.correo) return [el('h4', { textContent: 'Cuenta' }), opcionC('Entrar con Google', false, () => { K.ocupado = false; return entrarK(); }, 'opciones')];
  const o = K.orgs.find(x => x.id === K.org), b = opcionC(o?.nombre ?? K.correo, false, () => abrir([{ nota: K.correo }, ...K.orgs.map(x => ({ t: x.nombre, elegida: x.id === K.org, hacer: intentar(async () => { await puente.keynonia('organizacion', x.id); await verCuenta(); await llenar(); }) })),
    { t: 'Salir de Keynonia', peligro: true, hacer: intentar(async () => { await puente.keynonia('salir'); Object.assign(K, { correo: null, orgs: [], org: null, maestra: false }); verRevisiones(); await llenar(); }) }], b, 'cuenta'), 'opciones');
  b.dataset.menu = 'cuenta'; const t = textoGuardado(); return [el('h4', { textContent: 'Cuenta' }), b, ...(t ? [el('p', { className: 'guardadoK' + (E.guardado.motivo ? ' falta' : ''), textContent: t })] : [])];
}
const R = { datos: null, vista: 'actuales', elegido: null, error: '' };
function alVivo() { const b = el('button', { type: 'button', className: 'tecla', textContent: 'Repertorios' }); b.onclick = () => verReps(); return el('div', { className: 'alVivo' }, icono('envivo'), el('span', { textContent: 'En vivo' }), b); }
const cerrarReps = () => { viendoReps = null; delete firmas.lista; pintarLista(E); };
async function verReps() {
  viendoReps = claves(E); delete firmas.lista; Object.assign(R, { datos: null, elegido: null, error: '' }); pintarReps();
  try { if (!K.visto) await verCuenta(); if (K.correo) R.datos = await puente.keynonia('repertorios'); } catch (e) { K.visto = false; R.error = e.message; } if (viendoReps) pintarReps();
}
const fechaDe = f => f ? new Date(f + 'T12:00:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha';
const trazoR = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };
const NOTAS_R = 'M9 18V5l12-2v13M3 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0M15 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0', DIA_R = 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM16 2v4M8 2v4M3 10h18', HORA_R = 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v5l3 3';
function unRep(r) {
  const b = el('button', { type: 'button', className: 'rep' },
    el('div', { className: 'mosaico' }, ...[0, 1, 2, 3].map(i => el('div', {}, ...(r.portadas[i]?.startsWith('https://') ? [el('img', { src: r.portadas[i], alt: '' })] : [])))),
    el('div', { className: 'datosR' }, el('b', { textContent: r.titulo }), el('span', {}, trazoR(NOTAS_R), r.canciones + (r.canciones === 1 ? ' canción' : ' canciones')), el('div', {}, el('span', {}, trazoR(DIA_R), fechaDe(r.fecha)), el('span', {}, trazoR(HORA_R), r.horario || 'Sin hora')), ...(r.descripcion ? [el('em', { textContent: r.descripcion })] : [])));
  const mio = R.elegido === r.id; b.setAttribute('aria-expanded', mio); b.onclick = () => { R.elegido = mio ? null : r.id; pintarReps(); }; if (!mio) return [b];
  const a = el('button', { type: 'button', className: 'abrirAca', textContent: r.canciones ? 'Abrir acá' : 'No tiene canciones', disabled: !r.canciones }); a.onclick = intentar(async () => { await puente.lista('deKeynonia', r.id); }); return [b, a];
}
function pintarReps() {
  const caja = $('#lista'), v = el('button', { type: 'button', className: 'volverR', textContent: '‹ Lista del culto' }); v.onclick = cerrarReps; let dentro;
  if (R.error) dentro = [el('p', { className: 'vacio', textContent: R.error })];
  else if (K.visto && !K.correo) dentro = paraEntrar().hijos;
  else if (!R.datos) dentro = [el('p', { className: 'vacio', textContent: 'Cargando repertorios…' })];
  else {
    const p = (id, t) => { const b = el('button', { type: 'button', textContent: t }); b.setAttribute('aria-pressed', R.vista === id); b.onclick = () => { R.vista = id; R.elegido = null; pintarReps(); }; return b; }, l = R.datos[R.vista];
    dentro = [el('div', { className: 'vistasR' }, p('actuales', 'Actuales'), p('anteriores', 'Anteriores')), ...(R.datos.guardado ? [el('p', { className: 'vacio', textContent: 'Sin internet: lo último guardado.' })] : []), ...(l.length ? l.flatMap(unRep) : [el('p', { className: 'vacio', textContent: 'No hay repertorios ' + R.vista + '.' })])];
  }
  caja.replaceChildren(el('div', { className: 'reps' }, v, ...dentro));
}
$('#bAgrupar').onclick = () => { const x = E.lista.find(y => y.clave === E.previa?.clave); if (x) abrir(opcionesAgrupar(x), $('#bAgrupar'), 'agrupar'); };
async function cuentaAlAbrir() {
  try { await verCuenta(); } catch { K.visto = false; }
  if (!K.visto || K.sinRed) setTimeout(cuentaAlAbrir, 15000);
  if (tab === 'canciones') { if (deKeynonia()) await llenar(); else await pintarColumnas(); }
  if (K.vencida) aviso('Tu sesión de Keynonia terminó. Entra de nuevo en Cuenta.');
  if (K.org) for (const x of ['mis', 'repertorios']) puente.keynonia(x).catch(() => {}); // se dejan listas las canciones y los repertorios
}
