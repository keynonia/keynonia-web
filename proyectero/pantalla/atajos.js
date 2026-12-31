let zonaT = null; const zonaDe = n => n?.closest?.('#lista .sub') ? 'sub' : n?.closest?.('#lista') ? 'lista' : n?.closest?.('#previa') ? 'previa' : n?.closest?.('#vivo') ? 'vivo' : n?.closest?.('#resultados') ? 'resultados' : null;
let conTab = false; document.addEventListener('keydown', e => { if (e.key === 'Tab') conTab = true; else if (e.key.startsWith('Arrow') || e.key.startsWith('Page')) conTab = false; }, true);
document.addEventListener('pointerdown', e => { conTab = false; zonaT = zonaDe(e.target) ?? zonaT; }, true); document.addEventListener('focusin', e => { if (conTab) zonaT = zonaDe(e.target) ?? zonaT; });
const COSA = '.item, .sub, .verso, .ficha, .renglon';
document.addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(e.key)) { if (!e.target.matches('input, textarea')) zonaT = 'lista'; return; }
  if (!['Enter', 'Delete'].includes(e.key) || e.ctrlKey || e.altKey || e.metaKey || edita || $('dialog[open]') || $('.ventanita:not(.alertas)') || e.target.closest('.ventanita') || e.target.matches('input, textarea, select, [contenteditable]')) return;
  if (e.key === 'Delete') { if (e.repeat) return; if (['lista', 'sub'].includes(zonaT) && !viendoReps && Van.de === null) { e.preventDefault(); sacar(zonaT === 'sub'); } return; }
  const n = e.target.closest('button, .item'), cosa = n?.matches(COSA) && zonaDe(n); if (n && conTab && !cosa) return; if (Van.de !== null || viendoReps && zonaT === 'lista') return;
  if (cosa && conTab && n.getAttribute('aria-current') !== 'true') { if (n.matches('.item, .sub, #previa *, .versiculo')) { e.preventDefault(); n.ondblclick?.({}); } return; }
  e.preventDefault(); if (e.repeat || zonaT === 'vivo' || !E?.previa) return;
  const v = $$('#resultados .versiculo[aria-current=true]'); if (zonaT === 'resultados' && !E.previa.clave && v.length === 1) return v[0].ondblclick({});
  orden('enVivo', { quieta: zonaT !== 'lista' });
});
function sacar(sub) {
  const x = E.lista.find(y => y.clave === E.previa?.clave), g = x && $$('#lista .grupo').find(y => y.dataset.clave === x.clave); if (!x || !g) return aviso('Primero toca lo que quieres quitar'); const i = E.previa.i, nodo = sub && $$('.sub', g)[i] || g.firstChild;
  const p = x.tipo === 'biblia' ? Pasajes.leer(x) : null, seguidos = p && !p.entero && p.vs.length > 1 && p.vs.every((v, k) => !k || v.n === p.vs[k - 1].n + 1); if (sub && nodo !== g.firstChild && x.tipo !== 'biblia') return aviso(`Para quitar «${x.titulo}», toca su título en la lista y aprieta Suprimir`);
  nodo.scrollIntoView({ block: 'nearest' }); const viva = E.vivo?.clave === x.clave ? ' Lo que está en vivo sigue en pantalla.' : '', pregunta = (t, b, hacer) => { confirmar(nodo, t + viva, b, hacer); $('.ventanita .peligro')?.focus(); };
  if (sub && seguidos) {
    const n = x.diapositivas.slice(0, i + 1).flatMap(d => d.versos).findLast(v => v.n != null).n, k = p.vs.findIndex(v => v.n === n), trozos = [p.vs.slice(0, k), p.vs.slice(k + 1)].filter(t => t.length), cita = t => `${p.nombre} ${p.capitulo}:${t[0].n}${t.length > 1 ? '-' + t.at(-1).n : ''}`;
    return pregunta(`¿Quitar ${p.nombre} ${p.capitulo}:${n}? ${trozos.length > 1 ? 'Quedan' : 'Queda'} ${trozos.map(cita).join(' y ')}.`, 'Quitar versículo', () => puente.orden('sinVerso', { clave: x.clave, titulo: x.titulo, sigue: p.vs[k + 1]?.n ?? p.vs[k - 1].n, items: trozos.map(t => ({ tipo: 'biblia', titulo: `${cita(t)} (${p.sigla})`, diapositivas: Pasajes.armar(p, enPartes(t)) })) }));
  }
  pregunta(`¿Quitar «${x.titulo}» de la lista?`, 'Quitar', async () => { const k = E.lista.findIndex(y => y.clave === x.clave), otro = E.lista[k + 1] ?? E.lista[k - 1]; await puente.orden('quitar', { clave: x.clave }); if (otro) await puente.orden('verDeLista', { clave: otro.clave }); zonaT = 'lista'; });
}
