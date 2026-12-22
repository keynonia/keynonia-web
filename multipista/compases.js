// Cambios de compás en la línea de tiempo. El botón «Compás» abre dos ruedas (arriba y abajo de la fracción);
// el «+» de la línea blanca deja una marca ▼ ahí, y desde ese punto la canción sigue en ese compás
// (la rejilla, el clic y la guía de voz la siguen: ver tempo.js).
import { rejilla } from './tempo.js';
const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };

const ALTO = 46, FILAS = 5;
const NUMEROS = Array.from({ length: 16 }, (_, i) => i + 1);
const DENOMINADORES = [2, 4, 8, 16];

// Una rueda de valores como la de la tonalidad (candado de maleta). Devuelve { poner, valor }.
export function crearRueda(nodo, valores, alCambiar) {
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
  // Rueda del mouse: un valor por giro.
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
  // Con el mouse también se arrastra.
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

// La línea de compás más cercana; si el toque queda lejos de una, el pulso o medio pulso más cercano (un cambio a mitad de compás).
export const pegar = (r, t) => {
  const barra = r.cercaCompas(t), fino = r.cerca(t, 0.5);
  return Math.abs(r.pulsoDe(barra) - r.pulsoDe(t)) <= 0.25 ? barra : fino;
};
export function crearCompases({ cancion, largo, aqui, guardar, aviso, alActivar, alCambiar, alRitmo }) {
  let activo = false;
  let abierto = null;        // la marca que se está editando (o null si es para una nueva)
  let lugar = null;          // dónde se va a dejar la marca nueva (se fija al apretar el «+»)
  let menuDe = null;         // la marca tocada (menú Mover / Eliminar)
  let moviendo = null;       // la marca que espera su nuevo lugar: el «+» la deja en la línea blanca
  let sel = { num: 4, den: 4 };   // el compás elegido en las ruedas (se recuerda aunque el panel se cierre)
  const capa = $('#compasMarcas'), panel = $('#compasPop');
  const ruedaNum = crearRueda($('#compasNum'), NUMEROS, () => leer());
  const ruedaDen = crearRueda($('#compasDen'), DENOMINADORES, () => leer());
  let construida = null;

  const lista = () => cancion()?.compases || [];
  const texto = (m) => `${m.num}/${m.den}`;

  function leer() {
    if (panel.hidden) return;
    sel = { num: ruedaNum.valor(), den: ruedaDen.valor(), fijado: true };
    $('#compasTitulo').textContent = texto(sel);
    if (!abierto) return;
    abierto.num = sel.num;
    abierto.den = sel.den;
    $('#compasTitulo').textContent = texto(abierto);
    guardar();
    alCambiar?.();
    reconstruir();
  }

  function reconstruir() {
    construida = cancion();
    capa.replaceChildren(...[...lista()].sort((a, b) => a.t - b.t).map((m) => {
      const b = el('button', { className: 'compasMarca', type: 'button', title: `Compás ${texto(m)}` }, el('i'), el('small', { textContent: texto(m) }));
      b.dataset.t = m.t;
      b.dataset.id = m.id;
      b.classList.toggle('elegida', m === menuDe || m === moviendo);
      // En pointerdown: la onda captura el puntero y se tragaría el clic.
      b.onpointerdown = (e) => {
        e.stopPropagation(); e.preventDefault();
        if (moviendo === m) return arrastrar(e, m, b);     // en blanco: se agarra y se lleva
        if (activo || $('#visor').classList.contains('editando')) abrirMenu(m, b);
      };
      b.onclick = (e) => e.stopPropagation();
      return b;
    }));
  }

  // Cada cuadro: las marcas siguen a la onda.
  let vista = { x0: 0, ps: 1 };
  // Del toque en pantalla al segundo de la canción, en la línea de compás más cercana.
  const tiempoDeX = (clientX) => {
    const r = rejilla(cancion());
    const t = (clientX - capa.getBoundingClientRect().left - 1 + vista.x0) / vista.ps;
    return Math.max(0.05, Math.min(pegar(r, Math.max(0, t)), Math.max(0.05, largo() - 0.05)));
  };
  function soltarMarca(m, t) {
    const c = cancion();
    moviendo = null;
    c.compases = lista().filter((x) => x === m || Math.abs(x.t - t) > 0.02);
    m.t = t;
    c.compases.sort((a, b) => a.t - b.t);
    guardar();
    alCambiar?.();
    reconstruir();
  }
  // Arrastrar la marca en blanco: sigue al dedo de línea en línea y al soltar queda gris.
  function arrastrar(e, m, b) {
    let t = m.t;
    const mover = (ev) => { t = tiempoDeX(ev.clientX); b.dataset.t = t; };
    const fin = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', fin);
      window.removeEventListener('pointercancel', fin);
      soltarMarca(m, t);
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', fin);
    window.addEventListener('pointercancel', fin);
  }
  // Con una marca en blanco, tocar la onda la lleva ahí (a la línea de compás más cercana).
  window.addEventListener('pointerdown', (e) => {
    if (!moviendo || !e.target.closest?.('#visor') || e.target.closest('.compasMarca, #compasMas, #asaFin, button')) return;
    e.stopPropagation(); e.preventDefault();
    soltarMarca(moviendo, tiempoDeX(e.clientX));
  }, true);
  function pintar(x0, porSegundo) {
    vista = { x0, ps: porSegundo };
    const hay = lista().length > 0;
    capa.hidden = !hay && !activo;
    if (capa.hidden) return;
    if (construida !== cancion() || capa.children.length !== lista().length) reconstruir();
    for (const b of capa.children) b.style.left = `${Math.round(Number(b.dataset.t) * porSegundo - x0) + 1}px`;
    if (activo && !panel.hidden) ponerPanel();
  }

  function ponerPanel() {
    const b = $('#compasMas').getBoundingClientRect();
    const ancho = panel.offsetWidth || 260;
    panel.style.left = `${Math.max(8, Math.min(innerWidth - ancho - 8, b.left + b.width / 2 - ancho / 2))}px`;
    panel.style.top = `${b.bottom + 12}px`;
    panel.style.setProperty('--flecha', `${Math.max(16, Math.min(ancho - 16, b.left + b.width / 2 - parseFloat(panel.style.left)))}px`);
  }

  function abrir(marca = null) {
    abierto = marca;
    const c = cancion();
    const r = rejilla(c);
    const base = marca || (activo && sel.fijado ? sel : r.compasEn(r.pulsoDe(Math.max(0, aqui()))));
    sel = { num: base.num, den: base.den, fijado: !!marca || sel.fijado };
    panel.hidden = false;
    ponerPanel();
    ruedaNum.poner(base.num);
    ruedaDen.poner(base.den);
    $('#compasTitulo').textContent = `${base.num}/${base.den}`;
    reconstruir();
  }
  function cerrarMenu() {
    $('#compasMenu').hidden = true;
    if (menuDe) { menuDe = null; reconstruir(); }
  }
  function abrirMenu(m, boton) {
    const b = boton.getBoundingClientRect();   // antes de repintar: las marcas se vuelven a crear
    cerrar();
    moviendo = null;
    menuDe = m;
    const menu = $('#compasMenu');
    menu.hidden = false;
    $('#compasRitmoValor').textContent = `${m.ritmo ? `${m.ritmo} pulsos` : 'Automático'} ›`;
    const ancho = menu.offsetWidth;
    menu.style.left = `${Math.max(8, Math.min(innerWidth - ancho - 8, b.left + b.width / 2 - ancho / 2))}px`;
    menu.style.top = `${b.bottom + 8}px`;
    reconstruir();
  }
  function cerrar() {
    panel.hidden = true;
    abierto = null;
    reconstruir();
  }

  function alternar(valor = !activo) {
    activo = valor;
    if (activo) { alActivar?.(); sel = { ...sel, fijado: false }; }
    if (!activo) { cerrarMenu(); moviendo = null; }
    $('#editor').classList.toggle('compas', activo);
    $('#bCompas').classList.toggle('activo', activo);
    if (!activo) cerrar();
  }

  // «Compás» solo muestra el «+»; el cuadro con las ruedas sale al apretar el «+».
  $('#bCompas').onclick = () => { cerrarMenu(); moviendo = null; cerrar(); alternar(!activo); };
  $('#compasListo').onclick = () => {
    const c = cancion();
    if (!c || lugar == null) return cerrar();
    const { num, den } = sel;
    const marca = { id: crypto.randomUUID?.() || String(Date.now()), t: lugar, num, den };
    c.compases = [...lista().filter((m) => Math.abs(m.t - lugar) > 0.02), marca].sort((a, b) => a.t - b.t);
    guardar();
    alCambiar?.();
    cerrar();
  };
  $('#compasEliminar').onclick = () => {
    const c = cancion();
    if (!menuDe || !c) return;
    c.compases = lista().filter((m) => m !== menuDe);
    if (!c.compases.length) delete c.compases;
    guardar();
    alCambiar?.();
    cerrarMenu();
    reconstruir();
  };
  // «Ritmo clic ›»: el ritmo del clic solo para este compás (hasta el cambio siguiente); la lista la abre app.js.
  $('#compasRitmo').onclick = () => { if (menuDe) alRitmo?.(menuDe, $('#compasRitmo')); };
  $('#compasMover').onclick = () => {
    moviendo = menuDe;
    cerrarMenu();
    reconstruir();
    aviso('Arrástrala, o toca la línea donde va', 5000);
  };
  // «+»: deja la marca en la línea de compás más cercana a la línea blanca, con el compás que muestran las ruedas.
  $('#compasMas').onclick = (e) => {
    e.stopPropagation();
    const c = cancion();
    if (!c || !largo()) return aviso('Primero sube los audios');
    const r = rejilla(c);
    const t = Math.max(0, Math.min(pegar(r, aqui()), Math.max(0, largo() - 0.05)));
    if (t < 0.05) return aviso('Aquí empieza la canción: usa el compás de la canción', 4000);
    if (moviendo) return soltarMarca(moviendo, t);
    cerrarMenu();
    lugar = t;
    abrir(null);
  };
  document.addEventListener('pointerdown', (e) => {
    if (!$('#compasMenu').hidden && !$('#compasMenu').contains(e.target) && !e.target.closest('.compasMarca')) cerrarMenu();
    if (!activo || panel.hidden || panel.contains(e.target) || e.target.closest('#bCompas, #compasMas, .compasMarca')) return;
    // tocar fuera deja el panel cerrado, pero el modo sigue para poder poner el «+»
    cerrar();
  }, true);

  // Sin canción en pantalla (se quitó del Set List o todavía carga otra): las marcas de la anterior no se quedan pegadas.
  function limpiar() {
    if (!capa.children.length && capa.hidden) return;
    capa.replaceChildren();
    capa.hidden = true;
    construida = null;
    menuDe = null;
    $('#compasMenu').hidden = true;
  }
  return { alternar, pintar, activo: () => activo, reconstruir, limpiar };
}
