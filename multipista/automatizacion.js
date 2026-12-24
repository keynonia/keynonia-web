// Automatización del Set List: una línea de puntos rojos sobre la onda para que el volumen, el paneo
// o el sonido (on/off) de un canal cambien solos mientras suena la canción. Mismo estilo que el Mapa MIDI.
import { PARAMS, puntosAbs, valorEn, ligar } from './autodatos.js';
import { aDeslizador, pintarPaneo } from './escala.js';
import { menuPunto, PRESION_LARGA } from './autovalor.js';
const $ = (s) => document.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const el = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };
const MARGEN = 16;
const TOPE_TEMPO = 0.15;   // el tempo solo puede cambiar ±15 % del original (lo que se probó que suena natural)
const NOMBRE = { ...PARAMS, tempo: 'Tempo' };

export function crearAutomatizacion({ cancion, largo, aqui, motor, guardar, aviso, alActivar, alDb, alPreparar }) {
  let modo = null;          // null (ninguno), 'mixer' o 'tempo'
  let param = 'vol';
  let canal = null;         // el fader elegido: id del canal o 'master'
  let puntos = [];          // { p, t, v } del control que se está editando
  let elegido = null;
  let vistaDe = null;       // { cancion, canal, param } de lo dibujado
  let x0 = 0, porSeg = 1;
  const capa = $('#autoCapa'), banner = $('#autoBanner'), panel = $('#autoPop'), lado = $('#autoLado');
  const bandaAmbar = svg('rect', { class: 'auBanda ambar' }), bandaVerde = svg('rect', { class: 'auBanda verde' });
  const linea = svg('polyline', { class: 'auLinea' });
  capa.append(bandaAmbar, bandaVerde, linea);

  const activo = () => modo !== null;
  const nombreCanal = (id) => (id === 'master' ? 'Master' : $(`#mezcla [data-canal="${id}"] .nombre`)?.textContent?.trim() || id);

  // ---- Valores y alturas ----
  const alto = () => capa.clientHeight || 1;
  function yDe(v) {
    const H = alto(), m = H / 2 - MARGEN;
    if (param === 'pan') return H / 2 - v * m;
    if (param === 'tempo') { const b = bpmBase(); return H / 2 - ((v - b) / b / TOPE_TEMPO) * m; }
    if (param === 'on') return H / 2 + (v ? -1 : 1) * m * 0.55;
    return v <= 70 ? H / 2 + (1 - v / 70) * m : H / 2 - ((Math.min(90, v) - 70) / 20) * m;
  }
  function vDe(y) {
    const H = alto(), m = H / 2 - MARGEN;
    const k = Math.max(-1, Math.min(1, (H / 2 - y) / m));   // 1 arriba, -1 abajo
    if (param === 'pan') return Math.round(k * 20) / 20;
    if (param === 'tempo') { const b = bpmBase(); return Math.round(b * (1 + k * TOPE_TEMPO) * 10) / 10; }
    if (param === 'on') return k >= 0 ? 1 : 0;
    return Math.round(k >= 0 ? 70 + k * 20 : 70 + k * 70);
  }
  const bpmBase = () => cancion()?.bpm || 120;
  function base() {
    const c = cancion();
    if (param === 'tempo') return bpmBase();
    if (param === 'on') return 1;
    if (canal === 'master') return aDeslizador(motor.volBase ?? 1);
    const m = c?.mix?.[canal];
    return param === 'pan' ? m?.pan || 0 : aDeslizador(m?.vol ?? 1);
  }
  const lista = (crear = false) => {
    const c = cancion();
    if (!c || !canal) return null;
    if (!crear) return c.auto?.[canal]?.[param] || null;
    c.auto ||= {};
    c.auto[canal] ||= {};
    return (c.auto[canal][param] ||= []);
  };

  // ---- Puntos ----
  function reconstruir() {
    const c = cancion();
    vistaDe = { c, canal, param };
    for (const n of [...capa.querySelectorAll('.auPunto, .auEtiqueta')]) n.remove();
    puntos = [];
    elegido = null;
    const l = c && canal ? lista() : null;
    if (!l) return;
    puntos = puntosAbs(c, l).map((q) => {
      const nodo = svg('circle', { class: 'auPunto', r: 7 });
      const etiqueta = svg('text', { class: 'auEtiqueta' });
      const punto = { p: q.p, t: q.t, v: q.v, nodo, etiqueta };
      capa.append(etiqueta);
      nodo.addEventListener('pointerdown', (e) => empezar(e, punto));
      nodo.addEventListener('dblclick', (e) => { e.stopPropagation(); quitar(punto); });
      capa.append(nodo);
      return punto;
    });
  }

  // Guarda el punto en su sitio y deja la línea ordenada.
  async function fijar(punto) {
    Object.assign(punto.p, ligar(cancion(), punto.t), { v: punto.v });
    const l = lista();
    l.sort((a, b) => puntosAbs(cancion(), [a])[0].t - puntosAbs(cancion(), [b])[0].t);
    puntos.sort((a, b) => a.t - b.t);
    await guardar();
  }
  // Clic derecho (o mantener apretado): escribir el valor exacto o quitar el punto.
  const abrirMenu = (punto, x, y) => menuPunto(x, y, { param, v: punto.v, bpm: bpmBase(),
    alPoner: async (v) => { punto.v = v; await fijar(punto); reconstruir(); },
    alQuitar: () => quitar(punto) });

  function empezar(e, punto) {
    e.stopPropagation();
    e.preventDefault();
    elegir(punto);
    if (e.button === 2) return abrirMenu(punto, e.clientX, e.clientY);
    if (e.button) return;
    let movio = false;
    const px = e.clientX, y0 = e.clientY, altura = yDe(punto.v), v0 = punto.v;
    const mueve = (ev) => {
      if (!movio && Math.hypot(ev.clientX - px, ev.clientY - y0) < 4) return;
      movio = true;
      clearTimeout(larga);
      const r = capa.getBoundingClientRect();
      punto.t = Math.max(0, Math.min(largo(), (ev.clientX - r.left + x0) / porSeg));
      // El valor cambia según cuánto se sube o baja desde donde estaba: moverlo de lado no lo toca.
      punto.v = Math.abs(ev.clientY - y0) < 4 ? v0 : vDe(altura + ev.clientY - y0);
    };
    const soltar = () => {
      clearTimeout(larga);
      window.removeEventListener('pointermove', mueve);
      window.removeEventListener('pointerup', fin);
      window.removeEventListener('pointercancel', fin);
    };
    const fin = () => { soltar(); if (movio) fijar(punto); };
    const larga = setTimeout(() => { soltar(); abrirMenu(punto, px, y0); }, PRESION_LARGA);
    window.addEventListener('pointermove', mueve);
    window.addEventListener('pointerup', fin);
    window.addEventListener('pointercancel', fin);
  }
  capa.addEventListener('contextmenu', (e) => e.preventDefault());
  function elegir(punto) {
    elegido = punto;
    for (const q of puntos) q.nodo.classList.toggle('elegido', q === punto);
  }

  async function quitar(punto) {
    const l = lista();
    if (!l) return;
    l.splice(l.indexOf(punto.p), 1);
    if (!l.length) { delete cancion().auto[canal][param]; if (!Object.keys(cancion().auto[canal]).length) delete cancion().auto[canal]; }
    await guardar();
    reconstruir();
  }
  window.addEventListener('keydown', (e) => {
    if (!elegido || !canal || !['Delete', 'Backspace'].includes(e.key) || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    e.preventDefault();
    quitar(elegido);
  });

  // El «+» de la línea: un punto nuevo donde está la línea de edición, con el valor que ya tiene la línea ahí.
  async function agregar() {
    const c = cancion();
    if (!c || !canal) return;
    if (!largo()) return aviso('Primero sube los audios');
    const t = Math.max(0, Math.min(largo(), aqui()));
    if (puntos.some((q) => Math.abs(q.t - t) < 0.03)) return aviso('Ya hay un punto ahí', 2000);
    const actual = puntos.length ? valorEn(puntos, t, param === 'on') : null;
    const l = lista(true);
    l.push({ ...ligar(c, t), v: actual ?? base() });
    await guardar();
    reconstruir();
    elegir(puntos.find((q) => Math.abs(q.t - t) < 0.03) || null);
  }
  $('#autoMas').onclick = (e) => { e.stopPropagation(); agregar(); };

  // ---- Dibujo ----
  function pintar(nx0, nps) {
    x0 = nx0; porSeg = nps;
    if (!activo() || !canal) return;
    const c = cancion();
    if (!vistaDe || vistaDe.c !== c || vistaDe.canal !== canal || vistaDe.param !== param || (lista()?.length || 0) !== puntos.length) reconstruir();
    const w = capa.clientWidth;
    const xDe = (t) => t * porSeg - x0;
    const trazo = [];
    if (!puntos.length) {
      const y = yDe(base());
      trazo.push([0, y], [w, y]);
      linea.classList.add('vacia');
    } else {
      linea.classList.remove('vacia');
      const escalon = param === 'on';
      trazo.push([-10, yDe(puntos[0].v)]);
      puntos.forEach((q, i) => {
        if (escalon && i) trazo.push([xDe(q.t), yDe(puntos[i - 1].v)]);
        trazo.push([xDe(q.t), yDe(q.v)]);
      });
      trazo.push([w + 10, yDe(puntos[puntos.length - 1].v)]);
    }
    linea.setAttribute('points', trazo.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '));
    for (const q of puntos) {
      q.nodo.setAttribute('cx', xDe(q.t).toFixed(1));
      q.nodo.setAttribute('cy', yDe(q.v).toFixed(1));
      q.etiqueta.setAttribute('x', (xDe(q.t) + 11).toFixed(1));
      q.etiqueta.setAttribute('y', (yDe(q.v) - 10).toFixed(1));
      q.etiqueta.textContent = param === 'tempo' ? `${q.v.toFixed(1)} BPM` : '';
    }
    // El tempo muestra su margen: verde (casi no se nota) y ámbar (se nota, pero suena natural).
    const H = alto(), m = H / 2 - MARGEN;
    bandaAmbar.style.display = bandaVerde.style.display = param === 'tempo' ? '' : 'none';
    for (const [b, k] of [[bandaAmbar, 1], [bandaVerde, 8 / 15]]) {
      b.setAttribute('x', 0); b.setAttribute('width', w);
      b.setAttribute('y', (H / 2 - m * k).toFixed(1)); b.setAttribute('height', (2 * m * k).toFixed(1));
    }
    // El fader elegido se marca en azul.
    for (const n of document.querySelectorAll('#mezcla [data-canal], #canalMaster')) {
      const id = n.id === 'canalMaster' ? 'master' : n.dataset.canal;
      n.classList.toggle('autoElegido', id === canal);
    }
  }

  // ---- Elegir fader ----
  const canalDe = (t) => {
    const n = t?.closest?.('#mezcla [data-canal], #canalMaster');
    if (!n || t.closest('.candado')) return null;
    return n.id === 'canalMaster' ? 'master' : n.dataset.canal;
  };
  function elegirCanal(id) {
    if (param === 'pan' && id === 'master') return aviso('El Master no tiene paneo', 2500);
    canal = id;
    reconstruir();
    pintarBanner();
    pintarPanel();
  }
  // Con la automatización puesta, tocar un fader solo lo elige (no lo mueve): así no se desajusta nada sin querer.
  for (const tipo of ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick']) {
    document.addEventListener(tipo, (e) => {
      if (!activo()) return;
      const id = canalDe(e.target);
      if (!id) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (tipo !== 'pointerdown') return;
      if (modo === 'tempo') return aviso('El tempo es solo del Master', 2500);
      elegirCanal(id);
    }, true);
  }

  function pintarBanner() {
    banner.hidden = !activo();
    banner.textContent = param === 'tempo' ? `Tempo (${bpmBase()} original)` : canal ? `${PARAMS[param]} · ${nombreCanal(canal)}` : 'Selecciona uno de los faders';
    banner.classList.toggle('esperando', !canal);
  }

  // ---- Panel ----
  let ladoFila = null;
  function cerrarLado() { lado.hidden = true; lado.replaceChildren(); ladoFila = null; }
  function colocar(nodo, ancla, orden) {
    nodo.hidden = false;
    const r = ancla.getBoundingClientRect(), w = nodo.offsetWidth, h = nodo.offsetHeight, VW = innerWidth, VH = innerHeight;
    let sitio = null, left = 0, top = 0;
    for (const o of orden) {
      if (o === 'izq' && r.left - 14 - w >= 8) { sitio = o; left = r.left - 14 - w; top = r.top + r.height / 2 - h / 2; break; }
      if (o === 'der' && r.right + 14 + w <= VW - 8) { sitio = o; left = r.right + 14; top = r.top + r.height / 2 - h / 2; break; }
      if (o === 'arr' && r.top - 14 - h >= 8) { sitio = o; left = r.left + r.width / 2 - w / 2; top = r.top - 14 - h; break; }
    }
    if (!sitio) { sitio = 'arr'; left = r.left + r.width / 2 - w / 2; top = r.top - 14 - h; }
    left = Math.max(8, Math.min(VW - w - 8, left));
    top = Math.max(8, Math.min(VH - h - 8, top));
    nodo.style.left = `${left}px`;
    nodo.style.top = `${top}px`;
    nodo.dataset.lado = sitio;
    const fl = nodo.querySelector('.auFlecha');
    if (fl) {
      fl.style.top = `${Math.max(14, Math.min(h - 26, r.top + r.height / 2 - top - 6))}px`;
      fl.style.left = `${Math.max(14, Math.min(w - 26, r.left + r.width / 2 - left - 6))}px`;
    }
  }
  const alinear = () => { if (!panel.hidden) { colocar(panel, $('#bAuto'), ['izq', 'arr']); if (ladoFila) colocar(lado, ladoFila, ['izq', 'der', 'arr']); } };
  function abrirLado(fila, opciones, actual, alElegir) {
    if (ladoFila === fila) return cerrarLado();
    lado.replaceChildren(el('div', { className: 'mpOpciones' }, ...opciones.map(([v, texto]) => el('button', {
      type: 'button', className: v === actual ? 'mpOpcion actual' : 'mpOpcion', textContent: texto,
      onclick: () => { cerrarLado(); alElegir(v); },
    }))));
    ladoFila = fila;
    colocar(lado, fila, ['izq', 'der', 'arr']);
  }
  function pintarPanel() {
    $('#auTipoTxt').textContent = modo === 'tempo' ? 'Tempo (BPM master)' : modo ? 'Mixer' : 'Ninguno';
    $('#auParam').hidden = modo !== 'mixer';
    $('#auPreparar').hidden = true;   // ya no hace falta: el tempo suena al instante
    $('#auParamTxt').textContent = PARAMS[param] || '';
    $('#bAuto').classList.toggle('activo', activo());
    $('#editor').classList.toggle('auto', activo() && !!canal);
    capa.toggleAttribute('hidden', !activo());
    alinear();
  }
  function ponerModo(m) {
    modo = m;
    if (m === 'tempo') { param = 'tempo'; canal = 'master'; }
    else { if (param === 'tempo') param = 'vol'; canal = null; }
    if (m) alActivar?.();
    // (antes avisaba «no usar en vivo»: ahora el tempo suena al instante)
    reconstruir();
    pintarBanner();
    pintarPanel();
  }
  $('#auTipo').onclick = () => abrirLado($('#auTipo'), [['', 'Ninguno'], ['mixer', 'Mixer'], ['tempo', 'Tempo (BPM master)']], modo || '', (v) => ponerModo(v || null));
  $('#auParam').onclick = () => abrirLado($('#auParam'), Object.entries(PARAMS), param, (v) => {
    param = v;
    if (v === 'pan' && canal === 'master') canal = null;
    reconstruir();
    pintarBanner();
    pintarPanel();
  });
  function abrir() {
    if (!panel.hidden) return cerrarPanel();
    panel.hidden = false;
    alinear();
  }
  function cerrarPanel() { cerrarLado(); panel.hidden = true; }
  $('#bAuto').onclick = (e) => { e.stopPropagation(); abrir(); };
  $('#auCerrar').onclick = cerrarPanel;
  $('#auPreparar').onclick = () => { cerrarPanel(); alPreparar?.(); };
  $('#autoAvisoOk').onclick = () => { $('#autoAviso').hidden = true; };
  document.addEventListener('pointerdown', (e) => {
    if (panel.hidden || panel.contains(e.target) || lado.contains(e.target) || e.target.closest('#bAuto')) return;
    cerrarPanel();
  }, true);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) cerrarPanel(); });
  window.addEventListener('resize', alinear);

  function alternar(valor) {
    if (valor === false && activo()) { ponerModo(null); }
    if (valor === false) cerrarPanel();
  }

  // ---- Mientras suena: los faders se mueven solos; al parar vuelven a lo suyo ----
  let siguiendo = false;
  const nodoDe = (id) => (id === 'master' ? $('#canalMaster') : $(`#mezcla [data-canal="${id}"]`));
  setInterval(() => {
    const c = cancion();
    const hay = c?.auto && Object.keys(c.auto).length;
    if (hay && motor.sonando && motor.cancion === c) {
      siguiendo = true;
      for (const id of Object.keys(c.auto)) {
        const nodo = nodoDe(id);
        if (!nodo) continue;
        const v = motor.valorAuto(id, 'vol');
        if (v != null) { const f = nodo.querySelector('.fader'); if (f) f.value = v; }
        const p = motor.valorAuto(id, 'pan');
        if (p != null) { const f = nodo.querySelector('.pan'); if (f) { f.value = p; pintarPaneo(f); } }
        nodo.classList.toggle('autoApagado', motor.valorAuto(id, 'on') === 0);
      }
      alDb?.();
    } else if (siguiendo) {
      siguiendo = false;
      for (const nodo of document.querySelectorAll('.autoApagado')) nodo.classList.remove('autoApagado');
      for (const nodo of document.querySelectorAll('#mezcla [data-canal], #canalMaster')) {
        const id = nodo.id === 'canalMaster' ? 'master' : nodo.dataset.canal;
        const m = c?.mix?.[id];
        const f = nodo.querySelector('.fader');
        // Cada fader vuelve a SU volumen: las tiras por pista (que también llevan data-canal del grupo) a el de la pista, no al del grupo.
        if (f) f.value = id === 'master' ? aDeslizador(motor.volBase ?? 1) : nodo.pista ? aDeslizador(nodo.pista.vol ?? 1) : m ? aDeslizador(m.vol) : f.value;
        const pa = nodo.querySelector('.pan');
        if (pa && m) { pa.value = m.pan || 0; pintarPaneo(pa); }
      }
      alDb?.();
      document.dispatchEvent(new Event('km-faders'));   // la pantalla de niveles vuelve a dibujar todos los faders con la música y los grupos
    }
  }, 50);
  // Tocar un fader a mano mientras suena pausa esa línea hasta que pares.
  document.addEventListener('input', (e) => {
    if (!motor.sonando) return;
    const t = e.target;
    if (t.id === 'master') return motor.pausarAuto('master', 'vol');
    const n = t.closest?.('#mezcla [data-canal]');
    if (!n) return;
    if (t.matches('.fader')) motor.pausarAuto(n.dataset.canal, 'vol');
    else if (t.matches('.pan')) motor.pausarAuto(n.dataset.canal, 'pan');
  }, true);

  return { pintar, activo, alternar };
}
