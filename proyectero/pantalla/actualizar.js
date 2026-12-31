let actV = null, luegoV = null;
function pintarHuincha() {
  const h = $('#huincha'), x = actV, ver = !!x && x.estado !== 'nada' && (x.estado === 'bajando' || luegoV !== x.nueva); h.hidden = !ver; document.body.classList.toggle('conHuincha', ver); if (!ver) return;
  const b = (t, f, c = '') => { const n = el('button', { type: 'button', className: c, textContent: t }); n.onclick = intentar(() => f(n)); return n; }, luego = b('Después', () => { luegoV = x.nueva; pintarHuincha(); }, 'luego');
  const mal = !!x.error && x.estado === 'hay', firma = [x.estado, x.nueva, mal && x.error].join('|'); h.classList.toggle('falla', mal);
  if (h.dataset.f !== firma) { h.dataset.f = firma; h.replaceChildren(...(x.estado === 'bajando' ? [el('span'), el('i')] : x.estado === 'lista' ? [el('span', {}, el('b', { textContent: 'Actualización lista. ' }), 'El proyectero se cierra y se abre de nuevo.'), b('Instalar', instalarV), luego] : [el('span', {}, el('b', { textContent: mal ? x.error : 'Actualización disponible' }), mal ? '' : ' · versión ' + x.nueva), b(mal ? 'Intentar de nuevo' : 'Actualizar', actualizarV), luego])); }
  if (x.estado === 'bajando') { const p = Math.round((x.va ?? 0) * 100); $('span', h).textContent = `Bajando la actualización… ${p} %`; $('i', h).style.width = p + '%'; }
}
async function actualizarV() { luegoV = null; try { await puente.actualizar('bajar'); } catch { return; } if (E.mostrando || edita || $('dialog[open]')) return; await instalarV($('#huincha button')); }
async function instalarV(b) {
  if (edita) throw new Error('Primero guarda la canción que estás editando'); const r = await puente.actualizar('instalar');
  if (r.pantallas) { confirmar(b, 'Se está proyectando. Las pantallas se apagan mientras se instala, menos de un minuto.', 'Apagar e instalar', () => puente.actualizar('instalar', { si: true })); }
}
async function filaVersion() {
  const x = await puente.actualizar('estado'), f = abreF('Versión ' + x.version, 'oVersion', async b => { const v = $('b', b); v.textContent = 'Buscando…'; const y = await puente.actualizar('buscar').catch(() => null); luegoV = null; if (y) { actV = y; pintarHuincha(); } v.textContent = y?.nueva ? 'Hay una nueva: ' + y.nueva : !y || y.sinRed ? 'Sin internet' : 'Está al día'; }); $('b', f).textContent = x.nueva ? 'Hay una nueva: ' + x.nueva : 'Buscar actualización'; return f;
}
puente.alActualizar(x => { actV = x; pintarHuincha(); }); puente.actualizar('estado').then(x => { actV = x; pintarHuincha(); }).catch(() => {});
for (const q of ['online', 'offline']) addEventListener(q, () => puente.actualizar('buscar').catch(() => {}));
