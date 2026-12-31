const el = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };
const ALTO = 46, FILAS = 5;

function crearRueda(nodo, valores, alCambiar) {
  nodo.style.cssText = `height:${ALTO * FILAS}px;padding:${(ALTO * (FILAS - 1)) / 2}px 0`;
  nodo.replaceChildren(...valores.map((v) => { const it = el('div', { className: 'ruedaItem', role: 'option' }, el('b', { textContent: v })); it.dataset.v = v; return it; }));
  let cuadro = 0;
  const efecto = () => {
    const centro = nodo.scrollTop + (ALTO * FILAS) / 2;
    for (const it of nodo.children) {
      const d = (it.offsetTop + ALTO / 2 - centro) / ALTO, a = Math.abs(d);
      it.style.transform = `rotateX(${(-d * 26).toFixed(1)}deg) scale(${Math.max(0.55, 1 - a * 0.09).toFixed(3)})`;
      it.style.opacity = Math.max(0.22, 1 - a * 0.17).toFixed(2);
    }
  };
  const indice = () => Math.max(0, Math.min(valores.length - 1, Math.round(nodo.scrollTop / ALTO)));
  let fin = 0, ignorar = false;
  nodo.addEventListener('scroll', () => {
    cancelAnimationFrame(cuadro); cuadro = requestAnimationFrame(efecto);
    clearTimeout(fin);
    fin = setTimeout(() => { if (!ignorar) alCambiar?.(valores[indice()]); }, 120);
  });
  const irA = (i, suave = true) => nodo.scrollTo({ top: Math.max(0, Math.min(valores.length - 1, i)) * ALTO, behavior: suave ? 'smooth' : 'instant' });
  let acum = 0, ultima = 0, meta = 0;
  nodo.addEventListener('wheel', (e) => {
    e.preventDefault();
    const ahora = performance.now();
    if (ahora - ultima < 150) return;
    acum += e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
    if (Math.abs(acum) < 30) return;
    meta = (ahora - ultima < 450 ? meta : indice()) + Math.sign(acum);
    meta = Math.max(0, Math.min(valores.length - 1, meta));
    irA(meta); acum = 0; ultima = ahora;
  }, { passive: false });
  let arr = null;
  nodo.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !e.button) arr = { y: e.clientY, top: nodo.scrollTop, movio: false }; });
  const mover = (e) => {
    if (!arr) return;
    const dy = e.clientY - arr.y;
    if (!arr.movio && Math.abs(dy) < 4) return;
    if (!arr.movio) { arr.movio = true; nodo.classList.add('arrastrando'); }
    nodo.scrollTop = arr.top - dy;
  };
  window.addEventListener('pointermove', mover);
  const soltar = () => {
    if (!arr) return;
    const movio = arr.movio; arr = null; nodo.classList.remove('arrastrando');
    if (movio) { nodo.scrollTo({ top: indice() * ALTO, behavior: 'smooth' }); nodo.dataset.arrastro = '1'; setTimeout(() => delete nodo.dataset.arrastro, 50); }
  };
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
  nodo.addEventListener('click', (e) => { if (nodo.dataset.arrastro) return; const it = e.target.closest('.ruedaItem'); if (it) irA(valores.indexOf(valores.find((v) => String(v) === it.dataset.v))); });
  nodo.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); irA(indice() + (e.key === 'ArrowDown' ? 1 : -1)); }
  });
  return {
    poner(v) {
      ignorar = true;
      irA(Math.max(0, valores.indexOf(v)), false);
      efecto();
      setTimeout(() => { ignorar = false; }, 200);
    },
    valor: () => valores[indice()],
    indice,
    destruir: () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar); },
  };
}
