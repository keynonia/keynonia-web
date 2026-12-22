// Automatización en el DAW: con el botón encendido, cada pista de audio muestra dos desplegables
// (Mixer → Volumen, Paneo o Sonido) y su línea roja de puntos sobre el audio.
// Un toque en la línea pone un punto, se arrastra para moverlo y con doble toque (o clic derecho) se quita.
import { PARAMS, puntosAbs, valorEn, ligar } from './autodatos.js';
import { TOPE, CERO, aDeslizador, pintarPaneo } from './escala.js';
import { menuPunto, cerrarValor, textoValor as texto, PRESION_LARGA } from './autovalor.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const el = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };
const MARGEN = 6;

export function crearDawAuto({ caja, filas, boton, cancion, motor, guardar, ajustar, pintarNivel }) {
  let activo = false;
  const elegidos = new Map();   // pista → { modo: 'mixer' | '', param }
  let elegido = null;           // el punto marcado: { t, param, p }
  let ultimoToque = { p: null, ms: 0 };
  let siguiendo = false;

  const MASTER = { id: 'master', ch: 'master' };
  const bpm = () => cancion()?.bpm || 120;
  const vistaDe = (t) => elegidos.get(t.id) || { modo: 'mixer', param: 'vol' };
  // Si el canal ya tiene línea (hecha en el Set List), se ve y se edita esa; si no, la línea es solo de esta pista.
  const clave = (t, param) => (cancion()?.auto?.[t.ch]?.[param]?.length ? t.ch : t.id);
  const lista = (t, param) => cancion()?.auto?.[clave(t, param)]?.[param] || [];
  const base = (t, param) => {
    if (param === 'on') return 1;
    if (param === 'tempo') return bpm();
    if (t === MASTER) return aDeslizador(motor.volBase ?? 1);
    const m = clave(t, param) === t.ch ? cancion().mix?.[t.ch] : t;
    return param === 'pan' ? m?.pan || 0 : aDeslizador(m?.vol ?? 1);
  };
  function yDe(param, v, H) {
    const m = H / 2 - MARGEN;
    if (param === 'pan') return H / 2 - v * m;
    if (param === 'tempo') return H / 2 - ((v - bpm()) / bpm() / 0.15) * m;
    if (param === 'on') return H / 2 + (v ? -1 : 1) * m * 0.7;
    return v <= CERO ? H / 2 + (1 - v / CERO) * m : H / 2 - ((Math.min(TOPE, v) - CERO) / (TOPE - CERO)) * m;
  }
  function vDe(param, y, H) {
    const m = H / 2 - MARGEN;
    const k = Math.max(-1, Math.min(1, (H / 2 - y) / m));
    if (param === 'pan') return Math.round(k * 20) / 20;
    if (param === 'tempo') return Math.round(bpm() * (1 + k * 0.15) * 10) / 10;
    if (param === 'on') return k >= 0 ? 1 : 0;
    return Math.round(k >= 0 ? CERO + k * (TOPE - CERO) : CERO + k * CERO);
  }

  async function quitar(t, param, p) {
    const c = cancion(), k = clave(t, param), l = c.auto?.[k]?.[param];
    if (!l) return;
    l.splice(l.indexOf(p), 1);
    if (!l.length) { delete c.auto[k][param]; if (!Object.keys(c.auto[k]).length) delete c.auto[k]; }
    elegido = null;
    await guardar();
    pintar();
  }

  // ---- La línea de una pista ----
  function dibujar(capa, t, param) {
    const c = cancion(), dur = motor.duracion;
    const w = capa.parentElement.clientWidth, H = capa.parentElement.clientHeight;
    if (!w || !H || !dur) return;
    const xDe = (s) => (s / dur) * w;
    const pts = puntosAbs(c, lista(t, param));
    const trazo = [];
    if (!pts.length) trazo.push([0, yDe(param, base(t, param), H)], [w, yDe(param, base(t, param), H)]);
    else {
      trazo.push([0, yDe(param, pts[0].v, H)]);
      pts.forEach((q, i) => {
        if (param === 'on' && i) trazo.push([xDe(q.t), yDe(param, pts[i - 1].v, H)]);
        trazo.push([xDe(q.t), yDe(param, q.v, H)]);
      });
      trazo.push([w, yDe(param, pts.at(-1).v, H)]);
    }
    const linea = svg('polyline', { class: pts.length ? 'auLinea' : 'auLinea vacia', points: trazo.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ') });
    const nodos = pts.map((q) => {
      const n = svg('circle', { class: elegido?.p === q.p ? 'auPunto elegido' : 'auPunto', r: 5, cx: xDe(q.t).toFixed(1), cy: yDe(param, q.v, H).toFixed(1) });
      n.addEventListener('pointerdown', (e) => empezar(e, capa, t, param, q.p));
      const nombre = svg('title');
      nombre.textContent = texto(param, q.v);
      n.append(nombre);
      return n;
    });
    capa.replaceChildren(linea, ...nodos);
  }

  async function fijar(t, param) {
    const c = cancion();
    lista(t, param).sort((a, b) => puntosAbs(c, [a])[0].t - puntosAbs(c, [b])[0].t);
    await guardar();
  }
  // Clic derecho (o mantener apretado): escribir el valor exacto o quitar el punto.
  const menuDe = (t, param, p, x, y) => menuPunto(x, y, { param, v: p.v, bpm: bpm(),
    alPoner: async (v) => { p.v = v; await fijar(t, param); pintar(); },
    alQuitar: () => quitar(t, param, p) });

  // Toque sobre la pista (punto nuevo, sobre la línea) o sobre un punto (moverlo).
  function empezar(e, capa, t, param, p) {
    e.stopPropagation();
    e.preventDefault();
    cerrarValor();
    if (e.button === 2) { if (p) menuDe(t, param, p, e.clientX, e.clientY); return; }
    if (e.button) return;
    const c = cancion(), dur = motor.duracion;
    const r = capa.getBoundingClientRect();
    const segundo = (x) => Math.max(0, Math.min(dur, ajustar(((x - r.left) / r.width) * dur)));
    let nuevo = false;
    if (p && ultimoToque.p === p && performance.now() - ultimoToque.ms < 400) { ultimoToque = { p: null, ms: 0 }; quitar(t, param, p); return; }
    if (!p) {
      // El punto nace donde ya va la línea: tocar no cambia el nivel, para eso después se sube o se baja.
      const donde = segundo(e.clientX);
      const pts = puntosAbs(c, lista(t, param));
      const v = valorEn(pts, donde, param === 'on') ?? base(t, param);
      const k = clave(t, param);
      c.auto ||= {};
      c.auto[k] ||= {};
      p = { ...ligar(c, donde), v };
      (c.auto[k][param] ||= []).push(p);
      nuevo = true;
    }
    ultimoToque = { p, ms: performance.now() };
    elegido = { t, param, p };
    const aviso = el('div', { className: 'dawAutoValor' });
    document.body.append(aviso);
    const mostrar = (x, y) => {
      aviso.textContent = texto(param, p.v);
      aviso.style.left = `${x + 12}px`;
      aviso.style.top = `${y - 28}px`;
    };
    const x0 = e.clientX, y0 = e.clientY, v0 = p.v, altura = yDe(param, p.v, r.height);
    let movio = false;
    const mueve = (ev) => {
      if (!movio && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
      movio = true;
      clearTimeout(larga);
      // De lado cambia el momento; el valor, solo según cuánto se sube o baja desde donde estaba.
      Object.assign(p, ligar(c, segundo(ev.clientX)), { v: Math.abs(ev.clientY - y0) < 4 ? v0 : vDe(param, altura + ev.clientY - y0, r.height) });
      dibujar(capa, t, param);
      mostrar(ev.clientX, ev.clientY);
    };
    const soltar = () => {
      clearTimeout(larga);
      window.removeEventListener('pointermove', mueve);
      window.removeEventListener('pointerup', fin);
      window.removeEventListener('pointercancel', fin);
      aviso.remove();
    };
    const fin = async () => {
      soltar();
      if (!movio && !nuevo) return;
      if (movio) ultimoToque = { p: null, ms: 0 };
      await fijar(t, param);
    };
    const larga = setTimeout(async () => {
      soltar();
      if (nuevo) await fijar(t, param);
      menuDe(t, param, p, x0, y0);
    }, PRESION_LARGA);
    window.addEventListener('pointermove', mueve);
    window.addEventListener('pointerup', fin);
    window.addEventListener('pointercancel', fin);
    dibujar(capa, t, param);
    mostrar(x0, y0);
  }
  // ---- Desplegables ----
  const menu = el('div', { id: 'dawAutoMenu', hidden: true });
  document.body.append(menu);
  const cerrarMenu = () => { menu.hidden = true; menu.replaceChildren(); };
  function abrirMenu(ancla, opciones, actual, alElegir) {
    menu.replaceChildren(el('div', { className: 'mpOpciones' }, ...opciones.map(([v, nombre]) => el('button', {
      type: 'button', className: v === actual ? 'mpOpcion actual' : 'mpOpcion', textContent: nombre,
      onclick: () => { cerrarMenu(); alElegir(v); },
    }))));
    menu.hidden = false;
    const r = ancla.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.left - menu.offsetWidth - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(innerHeight - menu.offsetHeight - 8, r.top))}px`;
  }
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target)) cerrarMenu(); }, true);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cerrarMenu();
    if (!activo || caja.hidden || !elegido || !['Delete', 'Backspace'].includes(e.key) || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    e.preventDefault();
    e.stopImmediatePropagation();   // se borra el punto, no la pista elegida
    quitar(elegido.t, elegido.param, elegido.p);
  }, true);
  // Tocar otra cosa suelta el punto marcado.
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('.dawAutoCapa')) elegido = null; }, true);

  function desplegable(nombre, opciones, actual, alElegir) {
    const b = el('button', { type: 'button', className: 'dawDesplegable', ariaLabel: nombre }, el('span', { textContent: opciones.find(([v]) => v === actual)[1] }));
    b.onclick = (e) => { e.stopPropagation(); abrirMenu(b, opciones, actual, alElegir); };
    return b;
  }

  // Se llama después de dibujar las filas (y al achicarlas): pone los desplegables y las líneas.
  function pintar(orden) {
    if (orden) ultimoOrden = orden;
    cerrarMenu();
    for (const n of filas.querySelectorAll('.dawAutoCapa, .dawAutoSel')) n.remove();
    if (!activo) return;
    for (const fila of filas.querySelectorAll('.fila.audio, .filaMaster')) {
      const t = fila.classList.contains('filaMaster') ? MASTER : ultimoOrden[fila.dataset.i];
      if (!t) continue;
      const { modo, param } = vistaDe(t);
      const opciones = t === MASTER ? [['vol', PARAMS.vol], ['on', PARAMS.on], ['tempo', 'Tempo (BPM)']] : Object.entries(PARAMS);
      const poner = (cambio) => { elegidos.set(t.id, { modo, param, ...cambio }); elegido = null; pintar(); };
      fila.querySelector('.nombrePista').append(el('div', { className: 'dawAutoSel' },
        desplegable('Qué automatizar', [['mixer', 'Mixer'], ['', 'Ninguno']], modo, (v) => poner({ modo: v })),
        ...(modo ? [desplegable('Control', opciones, param, (v) => poner({ param: v }))] : [])));
      if (!modo) continue;
      const capa = svg('svg', { class: 'dawAutoCapa' });
      capa.addEventListener('pointerdown', (e) => empezar(e, capa, t, param, null));
      capa.addEventListener('click', (e) => e.stopPropagation());
      capa.addEventListener('contextmenu', (e) => e.preventDefault());
      fila.querySelector('.carril').append(capa);
      dibujar(capa, t, param);
    }
  }
  let ultimoOrden = [];

  // Mientras suena, el volumen y el paneo de cada pista siguen su línea; al parar vuelven a lo suyo.
  function mover() {
    const c = cancion();
    const sigue = !!c?.auto && motor.sonando && motor.cancion === c;
    if (!sigue && !siguiendo) return;
    siguiendo = sigue;
    for (const fila of filas.querySelectorAll('.fila.audio')) {
      const t = ultimoOrden[fila.dataset.i];
      if (!t) continue;
      const vol = fila.querySelector('input.vol'), pan = fila.querySelector('input.pan');
      const v = (sigue ? motor.valorAuto(clave(t, 'vol'), 'vol') : null) ?? aDeslizador(t.vol ?? 1);
      if (vol && Number(vol.value) !== Math.round(v)) { vol.value = v; pintarNivel(vol); }
      const p = (sigue ? motor.valorAuto(clave(t, 'pan'), 'pan') : null) ?? (t.pan || 0);
      if (pan && Math.abs(Number(pan.value) - p) > 0.02) { pan.value = p; pintarPaneo(pan); }
    }
  }

  boton.onclick = () => {
    activo = !activo;
    elegido = null;
    boton.classList.toggle('activo', activo);
    boton.setAttribute('aria-pressed', String(activo));
    caja.classList.toggle('automatizando', activo);
    pintar();
  };

  return { pintar, mover, clave };
}
