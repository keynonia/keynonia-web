(() => {
  const b = $('#bControl'); if (!b || window.Web) { if (b) b.title = 'Solo en el programa instalado'; return; } // la versión web no puede abrir la red local
  b.disabled = false; b.dataset.menu = 'control'; let v = null, X = { piden: [], celulares: [] }, firma = '', late = null; const pide = intentar((o, id, x) => puente.control(o, id, x)), boton = (t, clase, hacer, dice) => { const n = el('button', { type: 'button', className: 'accion ' + clase, textContent: t }); if (dice) n.ariaLabel = dice; n.onclick = hacer; return n; };
  function pintar() {
    const a = $('#aviso'); if (!X.piden.length && a.textContent.includes('quiere conectarse')) a.hidden = true; // ya se contestó
    const n = X.piden.length, c = X.celulares.filter(x => x.conectado).length; $('span', b).textContent = n ? 'Control: aceptar' : c ? `Control (${c})` : 'Control'; b.classList.toggle('piden', n > 0); b.setAttribute('aria-pressed', c > 0);
    if (!v?.isConnected) return; const f = JSON.stringify(X); if (f === firma) return; firma = f; // solo se dibuja de nuevo si algo cambió: un botón no se mueve mientras lo aprietas
    v.replaceChildren(
      ...(n ? [el('h4', { textContent: 'Quieren conectarse' }), ...X.piden.map(p => el('div', { className: 'pideK' }, el('div', { className: 'quienK' }, el('b', { textContent: p.nombre }), el('small', { textContent: 'El celular debe mostrar este número' })), el('strong', { textContent: p.codigo }), el('div', { className: 'botonesA' }, boton('Aceptar', 'lleno si', () => pide('aceptar', p.id), 'Aceptar ' + p.nombre), boton('No', 'lleno', () => pide('rechazar', p.id), 'No aceptar ' + p.nombre))))] : []),
      el('h4', { textContent: 'Celulares' }), ...(X.celulares.length ? X.celulares.map(x => { const r = el('button', { type: 'button', className: 'fila abre celK' + (x.conectado ? ' si' : '') }, el('i'), el('span', { textContent: x.nombre }), el('b', { textContent: x.conectado ? 'Conectado' : 'Sin conexión' })); r.onclick = () => alLado([{ t: 'Cambiar nombre', hacer: () => nombrar(x) }, { t: 'Quitar', peligro: true, hacer: () => pide('quitar', x.id) }], r); return r; }) : [el('p', { className: 'nota', textContent: 'Todavía no hay ninguno.' })]),
      el('p', { className: 'nota', textContent: 'Para agregar uno, abre la app Proyectero en el celular, en el mismo Wi-Fi que este computador.' }));
  }
  function nombrar(x) {
    const n = el('input', { value: x.nombre, maxLength: 40, ariaLabel: 'Nombre' }), si = async () => { await pide('nombrar', x.id, n.value); abrirControl(); }, w = el('div', { className: 'ventanita editor' }, el('div', { className: 'cabeza' }, boton('Cancelar', '', () => abrirControl()), el('b', { textContent: 'Cambiar nombre' }), boton('Listo', '', si)), el('div', { className: 'cuerpo' }, el('label', { className: 'fila' }, el('span', { textContent: 'Nombre' }), n)));
    n.onkeydown = k => { if (k.key === 'Enter') si(); }; cerrar(); document.body.append(w); poner(w); n.focus(); n.select();
  }
  const poner = w => { const r = b.getBoundingClientRect(); w.style.left = Math.max(8, Math.min(r.left, innerWidth - w.offsetWidth - 8)) + 'px'; w.style.top = r.bottom + 10 + 'px'; };
  const mirar = () => { if (!v?.isConnected) { clearInterval(late); late = null; return; } puente.control('mirar').catch(() => {}); };
  async function abrirControl() { cerrar(); X = await puente.control('vista'); firma = ''; v = el('div', { className: 'ventanita lista control' }); v.dataset.clave = 'control'; document.body.append(v); pintar(); poner(v); b.setAttribute('aria-expanded', 'true'); mirar(); late ??= setInterval(mirar, 30000); }
  b.onclick = intentar(async () => { if (v?.isConnected) return cerrar(); await abrirControl(); });
  puente.alControl(x => { X = x; pintar(); }); puente.control('vista').then(x => { X = x; pintar(); }).catch(() => {});
})();
