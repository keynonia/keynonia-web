const DATOS_C = { portada: '', bpm: '', compas: '', tono: '', escala: 'major' }, TONOS_C = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], NOMBRE_T = { C: 'Do', Db: 'Re♭', D: 'Re', Eb: 'Mi♭', E: 'Mi', F: 'Fa', 'F#': 'Fa♯', G: 'Sol', Ab: 'La♭', A: 'La', Bb: 'Si♭', B: 'Si' };
const tonoC = () => edita.s.tono ? `${NOMBRE_T[edita.s.tono]} (${edita.s.tono}${edita.s.escala === 'minor' ? 'm' : ''})` : 'Sin tonalidad';
async function abrirCrear() {
  if (!K.visto) await verCuenta(); if (!K.correo) throw new Error('Primero entra con tu cuenta de Keynonia, en Cuenta'); if (!esAdmin()) throw new Error(SOLO_ADMIN + ' crear canciones');
  abrirEditor({ diapositivas: [{ etiqueta: 'Verso 1' }] }, null, { modo: 'crear', id: crypto.randomUUID() });
}
async function mostrarMia(id) { C.nueva = id; F.canciones = 'mis'; localStorage.setItem('dondeCanciones', 'mis'); textos.canciones = ''; $('#busca').value = ''; await elegir('canciones'); $(`#resultados [data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center' }); }
$('#resultados').addEventListener('click', v => { if (C.nueva && v.target.closest('.renglon')) { C.nueva = null; $$('.recien').forEach(x => x.classList.remove('recien')); } });
function alEscribir(n, caja, que, filas) {
  let reloj, vuelta = 0; const ver = () => { clearTimeout(reloj); const mia = ++vuelta, t = n.value.trim(); if (t.length < 3) return caja.replaceChildren(); reloj = setTimeout(async () => { let l = []; try { l = await puente.keynonia(que, t); } catch { /* sin internet no se ofrece nada */ } if (mia === vuelta && caja.isConnected) caja.replaceChildren(...filas(l)); }, 250); };
  n.addEventListener('input', ver); setTimeout(() => n.value && ver());
}
function yaEsta(l) {
  const de = q => l.filter(x => x.de === q), grupo = (t, xs, boton, hacer) => xs.length ? [el('p', { className: 'nota', textContent: t }), ...xs.map(x => {
    const b = el('button', { type: 'button', className: 'accion', textContent: boton }); b.onclick = () => { const ir = intentar(async () => { b.disabled = true; try { await hacer(x); } finally { b.disabled = false; } }); edita.s.diapositivas.some(d => d.lineas.some(y => y.trim())) ? confirmar(b, 'Se descarta la letra que escribiste.', boton, ir) : ir(); };
    return el('div', { className: 'yaC' }, caratula(x.portada), el('div', { className: 'datosC' }, el('div', { className: 'nom', textContent: x.titulo }), el('span', { textContent: x.autor })), b);
  })] : [];
  return [...grupo('Ya está en Mis canciones', de('mis'), 'Ver', async x => { modoEditor(false); await mostrarMia(x.id); }), ...grupo('Ya está en el catálogo', de('catalogo'), 'Agregar', async x => { const r = await puente.keynonia('agregar', x.id); modoEditor(false); await mostrarMia(r.id); aviso('«' + x.titulo + '» ya está en Mis canciones'); }), ...(l.length ? [el('p', { className: 'nota', textContent: 'Si es otra versión, sigue creándola.' })] : [])];
}
const portadasC = {}; // lo que se ve de cada imagen elegida
function filasCrear(dato, abre) {
  const p = el('button', { type: 'button', id: 'cPortada', className: 'portadaC' }), pintarP = async () => { const a = edita?.s.portada; if (a && !portadasC[a]) try { portadasC[a] = (await puente.keynonia('verPortada', a)).ver; } catch { if (edita) edita.s.portada = ''; } const v = portadasC[edita?.s.portada]; p.replaceChildren(...(v ? [el('img', { src: v, alt: 'Portada' })] : [icono('canciones'), el('span', { textContent: 'Elegir portada' })])); };
  p.onclick = intentar(async () => { const r = await puente.keynonia('elegirPortada'); if (!r || !edita) return; anotarPaso(); portadasC[r.archivo] = r.ver; edita.s.portada = r.archivo; trasCambio(); pintarP(); }); setTimeout(pintarP);
  const t = dato('Título', 'titulo'), a = dato('Artista', 'autor'), ct = el('div', { className: 'cajaC', id: 'cYa' }), ca = el('div', { className: 'cajaC', id: 'cArtistas' }), na = $('input', a), bpm = dato('BPM', 'bpm'), compas = dato('Compás', 'compas');
  alEscribir($('input', t), ct, 'parecidas', yaEsta); $('input', bpm).inputMode = 'numeric'; $('input', compas).placeholder = '4/4';
  alEscribir(na, ca, 'artistas', l => l.some(x => x.nombre === na.value.trim()) ? [] : l.map(x => { const b = el('button', { type: 'button', className: 'fila', textContent: x.nombre }); b.onclick = () => { anotarPaso('autor'); edita.s.autor = na.value = x.nombre; trasCambio(); ca.replaceChildren(); }; return b; }));
  const tono = abre('Tonalidad', 'cTono', b => { const poner = (k, v) => () => { anotarPaso(); edita.s[k] = v; trasCambio(); $('b', b).textContent = tonoC(); }, r = b.getBoundingClientRect(); cerrar(); ventanita([{ t: 'Sin tonalidad', elegida: !edita.s.tono, hacer: poner('tono', '') }, ...TONOS_C.map(k => ({ t: NOMBRE_T[k], v: k, elegida: edita.s.tono === k, hacer: poner('tono', k) })), ...(edita.s.tono ? [{ t: edita.s.escala === 'minor' ? 'Cambiar a mayor' : 'Cambiar a menor', hacer: poner('escala', edita.s.escala === 'minor' ? 'major' : 'minor') }] : [])], r.left - 266, r.top - 260, 'tono'); }); setTimeout(() => { if (edita) $('b', tono).textContent = tonoC(); });
  return [p, t, ct, a, ca, el('h4', { textContent: 'Opcional' }), bpm, compas, tono, dato('Derechos', 'derechos')];
}
async function guardarNueva(artistaNuevo = false) {
  const s = sinK(edita.s), b = $('.cabeza [type=submit]', F_); b.disabled = true; b.textContent = 'Creando…';
  try {
    const r = await puente.keynonia('crear', { id: edita.como.id, datos: s, artistaNuevo });
    if (r.artistas) { const n = F_.autor.getBoundingClientRect(); cerrar(); ventanita([{ nota: '¿Es alguno de estos artistas?' }, ...r.artistas.map(t => ({ t, hacer: () => { edita.s.autor = F_.autor.value = t; trasCambio(); guardarCancion(true); } })), { t: 'No, crear «' + s.autor.trim() + '»', hacer: intentar(() => guardarNueva(true)) }], n.left - 60, n.bottom + 10, 'artistas'); return; }
    modoEditor(false); await mostrarMia(r.id); aviso('«' + s.titulo.trim() + '» quedó en Mis canciones' + (!r.compartida ? '. El reparto de los slides todavía se está guardando' : !r.avisado ? ', pero no salió el aviso para el catálogo' : ''));
  } finally { if (b.isConnected) { b.disabled = false; b.textContent = 'Crear'; } }
}
