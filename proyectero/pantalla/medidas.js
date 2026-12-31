const MEDIDAS = (() => { try { return JSON.parse(localStorage.getItem('medidas')) ?? {}; } catch { return {}; } })(), anchoDe = q => $(q)?.getBoundingClientRect().width ?? 0, altoDe = q => $(q)?.getBoundingClientRect().height ?? 0;
const natural = () => (anchoDe('#cVivo') - 24 - 12 - 64) * 9 / 16 + 25;
const LINEAS = {
  lista: { eje: 'x', s: 1, mide: () => anchoDe('#cLista'), entre: () => [220, innerWidth - 340 - anchoDe('#cVivo')] },
  vivo: { eje: 'x', s: -1, mide: () => anchoDe('#cVivo'), entre: () => [300, innerWidth - 340 - anchoDe('#cLista')] },
  abajo: { eje: 'y', s: -1, mide: () => altoDe('#biblioteca'), entre: () => [170, innerHeight - altoDe('header') - 250] },
  monitor: { eje: 'y', s: -1, siempre: true, mide: () => altoDe('.monitor'), entre: () => [Math.min(134, natural()), Math.min(natural(), altoDe('#cVivo') - altoDe('#cVivo h2') - 80)] },
  fuentes: { eje: 'x', s: 1, mide: () => anchoDe('#fuentes'), entre: () => [170, Math.min(460, innerWidth - 320 - anchoDe('#libros') - anchoDe('#capitulos'))] },
  libros: { eje: 'x', s: 1, mide: () => anchoDe('#libros'), entre: () => [130, 340] },
  capitulos: { eje: 'x', s: 1, mide: () => anchoDe('#capitulos'), entre: () => [64, 200] },
  letraE: { eje: 'x', s: 1, mide: () => anchoDe('.izqE'), entre: () => [280, innerWidth - 360 - anchoDe('.ladoE')] },
  ladoE: { eje: 'x', s: -1, mide: () => anchoDe('.ladoE'), entre: () => [250, Math.min(480, innerWidth - 360 - anchoDe('.izqE'))] },
};
const raizM = document.documentElement.style, ponerM = (k, v) => v == null ? raizM.removeProperty('--m-' + k) : raizM.setProperty('--m-' + k, Math.round(v) + 'px');
function acomodar(k) { const l = LINEAS[k], q = MEDIDAS[k]; if (q == null && !l.siempre) return ponerM(k, null); if (!l.mide()) return q == null || ponerM(k, q); const [a, b] = l.entre(); ponerM(k, Math.max(a, Math.min(q ?? natural(), Math.max(a, b)))); }
let relojM = 0; const letrasM = () => { clearTimeout(relojM); relojM = setTimeout(() => $$('.textoL').forEach(ajustar), 60); };
function acomodarTodo() { for (const k in LINEAS) ponerM(k, null); for (const k in LINEAS) acomodar(k); letrasM(); }
const guardarM = () => localStorage.setItem('medidas', JSON.stringify(MEDIDAS));
function cambiarM(k, v) { const [a, b] = LINEAS[k].entre(); MEDIDAS[k] = Math.round(Math.max(a, Math.min(v, Math.max(a, b)))); acomodar(k); if (k !== 'monitor') acomodar('monitor'); letrasM(); }
function normalM(k) { if (k) delete MEDIDAS[k]; else for (const x in MEDIDAS) delete MEDIDAS[x]; guardarM(); acomodarTodo(); }
function divisor(k) {
  const l = LINEAS[k], d = el('div', { className: 'divisor ' + l.eje, tabIndex: 0, title: 'Arrastra para cambiar el tamaño. Doble clic: tamaño normal' }); d.dataset.linea = k; d.setAttribute('role', 'separator'); d.setAttribute('aria-orientation', l.eje === 'x' ? 'vertical' : 'horizontal'); let de = null; const donde = e => l.eje === 'x' ? e.clientX : e.clientY;
  d.onpointerdown = e => { if (e.button) return; e.preventDefault(); cerrar(); d.setPointerCapture(e.pointerId); de = { p: donde(e), v: l.mide(), antes: MEDIDAS[k] }; d.classList.add('va'); document.body.classList.add('midiendo', l.eje); };
  d.onpointermove = e => { if (de && donde(e) !== de.p) { de.movio = true; cambiarM(k, de.v + (donde(e) - de.p) * l.s); } else if (de?.movio) cambiarM(k, de.v); };
  const fin = () => { if (!de) return; if (de.movio) guardarM(); de = null; d.classList.remove('va'); document.body.classList.remove('midiendo', l.eje); }; d.onpointerup = d.onlostpointercapture = d.onpointercancel = fin;
  d.ondblclick = () => normalM(k); d.oncontextmenu = e => { e.preventDefault(); cerrar(); ventanita([{ t: 'Tamaño normal', hacer: () => normalM(k) }, { t: 'Todas las zonas al tamaño normal', hacer: () => normalM() }], e.clientX, e.clientY, 'medidas'); };
  d.onkeydown = e => { const f = { x: { ArrowLeft: -16, ArrowRight: 16 }, y: { ArrowUp: -16, ArrowDown: 16 } }[l.eje][e.key]; if (!f) return; e.preventDefault(); e.stopPropagation(); cambiarM(k, l.mide() + f * l.s); guardarM(); }; return d;
}
$('#cLista').append(divisor('lista')); $('#cVivo').append(divisor('vivo')); $('#biblioteca').prepend(divisor('abajo')); $('.monitor').prepend(divisor('monitor')); for (const k of ['fuentes', 'libros', 'capitulos']) $('#' + k).after(divisor(k));
addEventListener('resize', acomodarTodo); acomodarTodo();
