const Cat = { fondos: null, carpeta: '', ids: new Map() }, deId = (q, id) => '/proyectero/medio/' + q + '/' + encodeURIComponent(id);
const pesoDe = b => b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB', duraDe = s => s ? Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0') : '';
function conVida(b, src) {
  let r = 0; const caja = $('.lamina', b), fuera = () => { clearTimeout(r); const v = $('video.muestra', b); if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } };
  b.addEventListener('mouseenter', () => { fuera(); r = setTimeout(() => { const v = el('video', { className: 'muestra', loop: true, autoplay: true }); v.muted = true; v.onplaying = () => v.classList.add('va'); v.onerror = () => v.remove(); v.src = src; caja.append(v); }, 130); });
  b.addEventListener('mouseleave', fuera); return b;
}
const fotoDe = (id, q = 'fondo', si = () => null) => { const c = nodo('div', 'fondoL'), i = nodo('img'); Object.assign(i, { loading: 'lazy', decoding: 'async', draggable: false }); i.style.objectFit = 'cover'; i.onerror = () => { const x = si(); if (x) c.replaceWith(x); else i.remove(); }; i.src = deId(q, id); c.append(i); return c; };
const marcar = (b, f) => { b.classList.toggle('tengo', f.tengo); b.classList.toggle('baja', f.va !== null); b.style.setProperty('--va', Math.round((f.va ?? 0) * 100) + '%'); b.title = f.titulo + (f.tengo ? ' · Descargado' : ''); };
function fichaCatalogo(f) { const b = el('button', { type: 'button', className: 'ficha vivaF' }, nodo('div', 'lamina', fotoDe(f.id), nodo('i', 'marcaF')), el('small', { textContent: f.titulo })); b.dataset.fondo = f.id; marcar(b, f); b.onclick = () => verFondo(f.id); return f.tipo === 'video' ? conVida(b, deId('muestra', f.id)) : b; }
async function listaCatalogo(q) {
  try {
    if (!K.visto) await verCuenta(); if (!K.correo) return paraEntrar(); const r = await puente.fondo('lista'); Cat.fondos = r.fondos; Cat.ids = new Map(r.fondos.map(f => [f.id, f]));
    const p = sinTilde(q).split(/\s+/).filter(Boolean), cuantos = new Map(); for (const f of r.fondos) cuantos.set(f.carpeta, (cuantos.get(f.carpeta) ?? 0) + 1); if (!cuantos.has(Cat.carpeta)) Cat.carpeta = '';
    const l = r.fondos.filter(f => (!Cat.carpeta || f.carpeta === Cat.carpeta) && p.every(x => sinTilde(f.buscar).includes(x))), hijos = [];
    const cual = el('button', { type: 'button', className: 'tecla cualF', id: 'cualF', textContent: (Cat.carpeta || 'Todas las carpetas') + ' ▾' }); const ir = c => intentar(async () => { Cat.carpeta = c; await llenar(); });
    cual.onclick = () => abrir([{ t: 'Todas las carpetas', elegida: !Cat.carpeta, hacer: ir('') }, ...[...cuantos].map(([c, n]) => ({ t: `${c || 'Sin carpeta'} · ${n}`, elegida: c === Cat.carpeta, hacer: ir(c) }))], cual, 'carpetasF'); hijos.push(cual);
    let de = null; for (const f of l) { if (f.carpeta !== de && !Cat.carpeta) { de = f.carpeta; hijos.push(el('h5', { className: 'grupoF', textContent: de || 'Sin carpeta' })); } hijos.push(fichaCatalogo(f)); } if (!l.length) hijos.push(el('p', { className: 'vacio', textContent: 'No encontré nada.' }));
    return { n: l.length + (l.length === 1 ? ' fondo' : ' fondos') + (r.guardado ? ' · sin internet, lo último guardado' : ''), reja: true, hijos };
  } catch (e) { return { n: '', hijos: [], vacio: e.message }; }
}
async function listaMisFondos(q) {
  const p = sinTilde(q).split(/\s+/).filter(Boolean), t = await puente.fondo('mios'), l = t.filter(m => p.every(x => sinTilde(m.titulo).includes(x)));
  return { n: l.length + (l.length === 1 ? ' fondo' : ' fondos'), reja: true, vacio: t.length ? 'No encontré nada.' : 'Aquí quedan los fondos que descargues del Catálogo de fondos.', hijos: l.map(m => {
    const b = el('button', { type: 'button', className: 'ficha vivaF', title: m.titulo }, nodo('div', 'lamina', fotoDe(m.huella, 'mifondo', () => m.catalogo ? fotoDe(m.catalogo) : capaFondo({ ...comoFondo(m) }))), el('small', { textContent: m.titulo })); activar(b, async () => deMedio(m), undefined, comoFondo(m)); conQuitar(b, m, 'fondos'); return m.tipo === 'video' ? conVida(b, urlDe(m.archivo)) : b; }), alPoner: () => ponerBarra('fondos') };
}
let abiertoF = null; const Fd = $('#unFondo');
function verFondo(id) {
  const f = Cat.ids.get(id); if (!f) return; cerrar(); abiertoF = id; const m = nodo('div', 'grandeF', fotoDe(id)); if (f.tipo === 'video') { const v = el('video', { loop: true, autoplay: true }); v.muted = true; v.onplaying = () => v.classList.add('va'); v.onerror = () => v.remove(); v.src = deId('muestra', id); m.append(v); }
  const b = el('button', { type: 'button', className: 'tecla', id: 'bBajaF' }), x = el('button', { type: 'button', className: 'cierraF', textContent: '×', title: 'Cerrar' }); x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => Fd.close(); b.onclick = () => { const h = Cat.ids.get(id); if (h.tengo) return; if (h.va !== null) puente.fondo('cancelar', id); else bajarF(id); };
  document.body.append($('#aviso')); Fd.replaceChildren(m, el('div', { className: 'datosF' }, x, el('b', { textContent: f.titulo }), el('span', { textContent: f.carpeta }), el('span', { textContent: [duraDe(f.s), f.ancho >= 3800 ? '4K' : f.ancho >= 1900 ? 'Full HD' : f.ancho >= 1200 ? 'HD' : '', pesoDe(f.peso)].filter(Boolean).join(' · ') }), b)); botonF(); if (!Fd.open) Fd.showModal(); b.focus();
}
function botonF() { const f = Cat.ids.get(abiertoF), b = $('#bBajaF'); if (!f || !b) return; b.textContent = f.tengo ? '✓ Descargado' : f.va !== null ? `Cancelar · ${Math.round(f.va * 100)} %` : 'Descargar'; b.classList.toggle('listoF', f.tengo); b.classList.toggle('vaF', f.va !== null); b.style.setProperty('--va', Math.round((f.va ?? 0) * 100) + '%'); b.setAttribute('aria-disabled', f.tengo); }
async function bajarF(id) { try { await puente.fondo('descargar', id); const f = Cat.ids.get(id); aviso('«' + (f?.titulo ?? 'El fondo') + '» quedó en Mis fondos'); } catch (e) { if (!/cancelada/.test(e.message)) aviso(e.message); } }
puente.alFondo(f => { const x = Cat.ids.get(f.id); if (x) Object.assign(x, { tengo: f.tengo, va: f.va }); $$(`#resultados [data-fondo="${CSS.escape(f.id)}"]`).forEach(b => marcar(b, f)); if (f.id === abiertoF) botonF(); if (f.tengo && f.va === null) delete memoria['medios[]']; if (f.tengo && f.va === null && tab === 'medios' && F.medios === 'misfondos') llenar(); });
Fd.onclick = e => { if (e.target === Fd) Fd.close(); }; Fd.onclose = () => { abiertoF = null; document.body.append($('#aviso')); Fd.replaceChildren(); };

const NOMBRE_DE = { fondos: 'Mis fondos', video: 'Mis videos', audio: 'Audio', imagen: 'Mis imágenes' }, Van = { de: null, m: new Set(), ultimo: null };
const lugarAhora = () => tab === 'medios' ? F.medios === 'misfondos' ? 'fondos' : F.medios : null, fichasV = () => $$('#resultados [data-clave]');
function pintarVan() { for (const b of fichasV()) { const si = Van.de !== null && Van.m.has(b.dataset.clave); b.classList.toggle('elegidaV', si); if (Van.de !== null) b.setAttribute('aria-pressed', si); else b.removeAttribute('aria-pressed'); } $('#resultados').classList.toggle('eligiendo', Van.de !== null); const n = Van.m.size, c = $('#barraV b'), q = $('#bQuitarV'); if (c) { c.textContent = n === 1 ? '1 elegido' : n + ' elegidos'; q.disabled = !n; } }
function elegirVarios(de, clave) { $('#aviso').hidden = true; Van.de = de; Van.m = new Set(clave ? [clave] : []); Van.ultimo = clave ?? null; ponerBarra(de); }
function soltarVan() { Van.de = null; Van.m.clear(); Van.ultimo = null; $('#barraV')?.remove(); pintarVan(); }
function ponerBarra(de) {
  $('#barraV')?.remove(); if (Van.de !== null && Van.de !== de) { Van.de = null; Van.m.clear(); } if (Van.de === null) return pintarVan();
  const bot = (t, id, hacer) => { const b = el('button', { type: 'button', className: 'accion', id, textContent: t }); b.onclick = hacer; return b; };
  $('#resultados').append(el('div', { id: 'barraV' }, el('b'), bot('Todos', 'bTodosV', () => { const l = fichasV().map(b => b.dataset.clave), ya = l.every(k => Van.m.has(k)); for (const k of l) ya ? Van.m.delete(k) : Van.m.add(k); pintarVan(); }), bot('Quitar', 'bQuitarV', () => quitarDe(de, [...Van.m])), bot('Cancelar', 'bNoV', soltarVan))); pintarVan();
}
const quitarDe = intentar(async (de, cuales) => {
  const r = await puente.fondo('quitar', { de, cuales }), n = r.quitados.length, caja = $('#resultados'), y = caja.scrollTop; soltarVan(); delete memoria['medios[]']; if (lugarAhora() === de) { await llenar(); caja.scrollTop = y; }
  const l = r.nombres.map(x => x === 'el fondo de siempre' ? x : '«' + x + '»'), donde = !r.usan ? '' : n > 1 ? ` · ${r.usan === 1 ? '1 está puesto en una canción y ahí sigue' : r.usan + ' están puestos en canciones y ahí siguen'}` : l.length ? ` · Sigue puesto en ${l.slice(0, 2).join(' y ')}${l.length > 2 ? ' y ' + (l.length - 2) + ' más' : ''}` : ' · Sigue puesto donde ya lo usas';
  aviso((n === 1 ? 'Quitado de ' : n + ' quitados de ') + NOMBRE_DE[de] + donde, { t: 'Deshacer', hacer: () => volverDe(de, r.quitados) });
});
const volverDe = intentar(async (de, cuales) => { await puente.fondo('volver', { de, cuales }); delete memoria['medios[]']; if (lugarAhora() === de) { const c = $('#resultados'), y = c.scrollTop; await llenar(); c.scrollTop = y; } });
function conQuitar(b, m, de, sirve = true, otras = []) {
  const k = m.clave; b.dataset.clave = k;
  b.oncontextmenu = intentar(async v => { v.preventDefault(); cerrar(); const x = v.clientX, y = v.clientY; if (Van.de === de && Van.m.size) { if (!Van.m.has(k)) { Van.m.add(k); pintarVan(); } return ventanita([{ t: Van.m.size === 1 ? 'Quitar' : `Quitar los ${Van.m.size} elegidos`, peligro: true, hacer: () => quitarDe(de, [...Van.m]) }], x, y, 'quitar'); }
    const n = await puente.fondo('cuantos', de); cerrar(); ventanita([...(sirve ? [{ t: 'Agregar a la lista', hacer: intentar(async () => puente.orden('agregar', { item: await deMedio(m) })) }] : []), ...otras, { t: 'Elegir varios', hacer: () => elegirVarios(de, k) }, ...(n ? [{ t: 'Volver a poner lo quitado', v: String(n), hacer: () => volverDe(de, null) }] : []), { t: 'Quitar de ' + NOMBRE_DE[de], peligro: true, hacer: () => quitarDe(de, [k]) }], x, y, 'quitar'); });
  const elige = v => { if (Van.de !== de && !(v.ctrlKey || v.shiftKey)) return; v.preventDefault(); v.stopImmediatePropagation(); if (v.type !== 'click') return; if (Van.de !== de) elegirVarios(de); const l = fichasV().map(z => z.dataset.clave), i = l.indexOf(Van.ultimo), j = l.indexOf(k);
    if (v.shiftKey && i >= 0) for (const z of l.slice(Math.min(i, j), Math.max(i, j) + 1)) Van.m.add(z); else if (Van.m.has(k)) Van.m.delete(k); else Van.m.add(k); Van.ultimo = k; pintarVan(); };
  b.addEventListener('click', elige, true); b.addEventListener('dblclick', elige, true); return b;
}
addEventListener('keydown', v => { if (Van.de === null || $('dialog[open]') || v.target.matches('input, textarea')) return; if (v.key === 'Escape') { v.preventDefault(); v.stopImmediatePropagation(); if ($('.ventanita')) cerrar(); else soltarVan(); } else if (v.key === 'Delete' && Van.m.size) { v.preventDefault(); v.stopImmediatePropagation(); quitarDe(Van.de, [...Van.m]); } }, true);

const esImagen = f => /\.(jpe?g|png|gif|bmp|webp)$/i.test(f.name), traeArchivos = v => [...(v.dataTransfer?.types ?? [])].includes('Files'), enImagenes = () => tab === 'medios' && F.medios === 'imagen';
async function miniDe(f) { const m = await createImageBitmap(f), k = Math.min(1, 480 / Math.max(m.width, m.height)), c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(m.width * k)), height: Math.max(1, Math.round(m.height * k)) }), x = c.getContext('2d'); x.fillStyle = '#6b6d73'; x.fillRect(0, 0, c.width, c.height); x.drawImage(m, 0, 0, c.width, c.height); m.close(); return new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .82))).arrayBuffer()); }
async function agregarImagenes(archivos) {
  let n = 0, ya = 0; const malas = [], otras = archivos.filter(f => !esImagen(f)).length, l = archivos.filter(esImagen); if (!l.length) return aviso('Aquí van solo imágenes: JPG, PNG, WEBP, GIF o BMP');
  for (const f of l) { try { let foto; try { foto = await miniDe(f); } catch { throw new Error('dañada'); } const ruta = puente.rutaDe(f), r = await puente.fondo('agregarImagen', { nombre: f.name, ruta, datos: ruta ? null : new Uint8Array(await f.arrayBuffer()), foto }); if (r.ya) ya++; else n++; } catch { malas.push(f.name); } }
  delete memoria['medios[]']; if (enImagenes()) await llenar();
  aviso([n ? (n === 1 ? 'Imagen agregada' : n + ' imágenes agregadas') : '', ya ? (ya === 1 ? '1 ya estaba' : ya + ' ya estaban') : '', malas.length ? 'No se pudo abrir ' + (malas.length === 1 ? '«' + malas[0] + '»' : malas.length + ' imágenes') : '', otras ? (otras === 1 ? '1 archivo no es imagen' : otras + ' archivos no son imágenes') : ''].filter(Boolean).join(' · '));
}
function nombrarImagen(m, b) {
  cerrar(); const r = b.getBoundingClientRect(), n = el('input', { value: m.titulo, placeholder: 'Nombre', spellcheck: false }), v = el('div', { className: 'ventanita editor' }), mal = el('p', { className: 'nota mal', hidden: true }), no = el('button', { className: 'accion', textContent: 'Cancelar' }), si = el('button', { className: 'accion', textContent: 'Listo' });
  const listo = async () => { try { await puente.fondo('nombrarImagen', { huella: m.huella, titulo: n.value }); cerrar(); delete memoria['medios[]']; await llenar(); } catch (e) { mal.textContent = e.message; mal.hidden = false; } }; no.onclick = cerrar; si.onclick = listo; n.onkeydown = k => { if (k.key === 'Enter') listo(); };
  v.append(el('div', { className: 'cabeza' }, no, el('b', { textContent: 'Renombrar' }), si), el('div', { className: 'cuerpo' }, el('label', { className: 'fila' }, el('span', { textContent: 'Nombre' }), n), mal)); document.body.append(v); v.style.left = Math.max(8, Math.min(r.left, innerWidth - v.offsetWidth - 8)) + 'px'; v.style.top = Math.max(8, Math.min(r.top, innerHeight - v.offsetHeight - 90)) + 'px'; n.focus(); n.select();
}
async function listaMisImagenes(q) {
  const p = sinTilde(q).split(/\s+/).filter(Boolean), t = await puente.fondo('imagenes', true), l = t.filter(m => p.every(x => sinTilde(m.titulo).includes(x)));
  const mas = el('button', { type: 'button', className: 'ficha masCam', title: 'Agregar imágenes' }, nodo('div', 'lamina', icono('mas')), el('small', { textContent: t.length ? 'Agregar imágenes' : 'Arrastra imágenes aquí' })); mas.onclick = () => { const i = el('input', { type: 'file', multiple: true, accept: '.jpg,.jpeg,.png,.gif,.bmp,.webp' }); i.onchange = intentar(() => agregarImagenes([...i.files])); i.click(); };
  return { n: l.length + (l.length === 1 ? ' imagen' : ' imágenes'), reja: true, alPoner: () => ponerBarra('imagen'), hijos: [mas, ...l.map(m => {
    const b = el('button', { type: 'button', className: 'ficha vivaF imagenF', title: m.titulo }, nodo('div', 'lamina', m.ajena ? capaFondo(comoFondo(m)) : fotoDe(m.huella, 'mifondo', () => capaFondo({ ...comoFondo(m) }))), el('small', { textContent: m.titulo })); activar(b, async () => deMedio(m), undefined, comoFondo(m));
    return conQuitar(b, m, 'imagen', true, m.ajena ? [] : [{ t: 'Renombrar', hacer: () => nombrarImagen(m, b) }]);
  })] };
}
const zonaI = $('#resultados'), sobreI = v => { if ($('#presenta').open) return !Pr?.eligiendo && $('#presenta').contains(v.target) && agregarFotos; if (!zonaI.contains(v.target)) return null; if (enImagenes()) return agregarImagenes; if (tab !== 'presentaciones') return null; const p = v.target.closest('.carpetaP'); return p ? async l => { await editarP(p.dataset.p); await agregarFotos(l); } : l => l.some(f => esImagen(f) || esVideo(f)) ? nuevaP(l) : aviso(VAN); }, marcaI = s => { zonaI.classList.toggle('recibeI', !!s && !$('#presenta').open); $('#presenta').classList.toggle('recibeI', !!s && $('#presenta').open); };
addEventListener('dragover', v => { if (!traeArchivos(v) || arrastre) return; v.preventDefault(); const s = sobreI(v); v.dataTransfer.dropEffect = s ? 'copy' : 'none'; marcaI(s); }, true);
addEventListener('dragleave', v => { if (!v.relatedTarget) marcaI(null); }, true);
addEventListener('drop', v => { if (!traeArchivos(v) || arrastre) return; v.preventDefault(); const s = sobreI(v); marcaI(null); if (s) intentar(s)([...v.dataTransfer.files]); }, true);
