const V_ = $('#revisiones'), Rv = { datos: null, vista: 'pendientes', id: null, alcance: {} };
const cuandoR = t => new Date(t).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
async function verRevisiones() {
  const b = $('#bRevisiones'); b.hidden = !K.maestra; if (!K.maestra) { Rv.datos = null; if (V_.open) V_.close(); return; }
  try { Rv.datos = await puente.keynonia('revisiones'); Rv.error = ''; } catch (e) { Rv.error = e.message; } pintarCuantas(); if (V_.open) pintarRevisiones();
}
function pintarCuantas() { const b = $('#bRevisiones'), n = Rv.datos?.pendientes.length ?? 0; $('.cuantasR', b)?.remove(); if (n) b.append(el('i', { className: 'cuantasR', textContent: n })); }
setInterval(() => { if (K.maestra && !V_.open) verRevisiones(); }, 120000);
const slidesR = (t, ds) => el('div', { className: 'ladoR' }, el('h4', { textContent: `${t} · ${ds.length} slides` }), ...ds.map((d, i) => { const v = verso(d, i); v.disabled = true; return v; }));
async function pintarRevisiones() {
  const l = Rv.datos?.[Rv.vista] ?? [], x = l.find(y => y.id === Rv.id) ?? l[0] ?? null; Rv.id = x?.id ?? null;
  const vista = (k, t) => { const b = el('button', { type: 'button', textContent: t }); b.setAttribute('aria-pressed', Rv.vista === k); b.onclick = () => { Rv.vista = k; Rv.id = null; pintarRevisiones(); }; return b; };
  const izq = el('nav', { className: 'lado' }, el('div', { className: 'vistasR' }, vista('pendientes', 'Por revisar'), vista('revisadas', 'Revisadas')), ...(l.length ? l.map(y => { const b = el('button', { type: 'button', className: 'renglon conCaratula' }, caratula(y.portada), el('div', { className: 'datosC' }, el('div', { className: 'nom', textContent: y.titulo }), el('span', { textContent: y.correo || y.iglesia }), el('span', { textContent: y.iglesia + ' · ' + cuandoR(y.cuando) }))); b.setAttribute('aria-current', y === x); b.onclick = () => { Rv.id = y.id; pintarRevisiones(); }; return b; }) : [el('p', { className: 'vacio', textContent: Rv.error || (!Rv.datos ? 'Cargando…' : Rv.vista === 'pendientes' ? 'No hay cambios por revisar.' : 'Todavía no has revisado ninguno.') })]));
  const der = el('section', { className: 'contenido' }); $('.dos', V_).replaceChildren(izq, der); if (!x) return;
  const notas = []; if (x.distintas.length) notas.push('También cambió la letra en ' + x.distintas.join(', ') + '. Esa parte no se publica.');
  const pie = el('div', { className: 'pieR' }); der.append(el('div', { className: 'cabezaR' }, caratula(x.portada), el('div', { className: 'datosC' }, el('div', { className: 'nom', textContent: x.titulo }), el('span', { textContent: x.autor }))), pie, ...notas.map(t => el('p', { className: 'nota', textContent: t })), el('div', { className: 'dosR' }, slidesR('Antes', x.antes), slidesR('Después', x.despues)));
  if (x.resultado) { pie.append(el('span', { textContent: x.resultado === 'publicada' ? 'Publicada en el catálogo' : 'Descartada' })); return; }
  const cierra = async (que, t) => { await puente.keynonia(que, x.id); aviso(t); await verRevisiones(); }, boton = (t, f, c = '') => { const b = el('button', { type: 'button', className: 'accion' + c, textContent: t }); b.onclick = intentar(async () => { b.disabled = true; try { await f(b); } finally { b.disabled = false; } }); return b; };
  pie.append(boton('Publicar', async b => {
    const a = await puente.keynonia('alcance', x.id), n = q => q === 1 ? '1 iglesia' : q + ' iglesias';
    confirmar(b, `Queda en el catálogo para quien la agregue${a.llega ? `, y ahora le llega a ${n(a.llega)}` : ''}.${a.cambiaron ? ` ${n(a.cambiaron)[0].toUpperCase() + n(a.cambiaron).slice(1)} ya ${a.cambiaron === 1 ? 'cambió' : 'cambiaron'} sus slides: ahí no se toca nada.` : ''}`, 'Publicar', () => cierra('publicar', 'Publicada en el catálogo'));
  }), boton('Descartar', b => confirmar(b, 'No se publica. A esa iglesia no se le cambia nada.', 'Descartar', () => cierra('descartar', 'Descartada')), ' rojo'));
}
$('#bRevisiones').onclick = intentar(async () => {
  cerrar(); const x = el('button', { type: 'button', className: 'cerrar', textContent: '✕', ariaLabel: 'Cerrar' }); x.onclick = () => V_.close(); document.body.append($('#aviso'));
  V_.replaceChildren(x, el('h3', { textContent: 'Revisiones' }), el('div', { className: 'dos' }), $('#aviso')); Rv.id = null; Rv.vista = 'pendientes'; V_.showModal(); pintarRevisiones(); await verRevisiones();
});
V_.oncancel = v => { if ($('.ventanita', V_)) { v.preventDefault(); cerrar(); } }; V_.onclose = () => { cerrar(); document.body.append($('#aviso')); };
