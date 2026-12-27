// Manejar un Multipista desde otro (como Spotify): el celular muestra lo que tiene el computador y manda las órdenes;
// la música suena solo en el computador. Los dos con la misma cuenta.
//   · Quien suena («sede») manda su estado solo mientras alguien lo está manejando.
//   · Quien maneja («control») no toca sus propias canciones ni su motor: esta pantalla es aparte.
// Las órdenes dicen cómo debe quedar («que suene», «sección X en cola»), no «aprieta el botón»: así una orden
// que llega tarde o repetida no hace lo contrario.
import { crearRed } from './remoto-red.js';
import { TOPE, aGanancia } from './escala.js';
import { colorDe } from './colores.js';

const RENTA = 12000;          // sin señales del control por este rato, la sede deja de mandar
const CALLADO = 4000;         // sin noticias de la sede por este rato, el control se bloquea
const PX = 14;                // ancho de un segundo en la línea de secciones
const MIRAR = 5000;           // igual que en la app: mirar otra canción mientras suena una

const leer = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const anotar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
const deAndroid = /Android/i.test(navigator.userAgent);
const esCelular = deAndroid || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600);

export async function crearRemoto({ nube, sede, el, iconos, sigla, reloj, aviso, alControlar }) {
  let id = leer('km-equipo');
  if (!id) { id = crypto.randomUUID(); anotar('km-equipo', id); }
  // Una segunda pestaña del mismo navegador es otro lugar donde puede sonar.
  const pestana = `${id}:${Math.random().toString(36).slice(2, 7)}`;
  const deFabrica = (await window.escritorioEquipo?.nombre().catch(() => '')) || (esCelular ? 'Celular' : /iPad|Tablet/i.test(navigator.userAgent) ? 'Tablet' : 'Computador (navegador)');
  const nombre = () => leer('km-equipo-nombre') || deFabrica;

  let destino = null;          // { id, nombre }: el equipo que se está manejando desde aquí
  let red = null;
  const yo = () => ({ id: pestana, nombre: nombre(), celular: esCelular, controla: destino?.id || null });

  // ---------- Sede: aquí suena ----------
  let control = null;          // { id, nombre, hasta }
  let antes = { estado: '', lista: '', mezcla: '', pos: 0, cuando: 0, onda: '' };
  const vivo = () => control && Date.now() < control.hasta;
  const enviar = (evento, carga) => red.difundir(evento, { ...carga, de: pestana });

  function latir() {
    if (!vivo()) { if (control) { control = null; } return; }
    const ahora = performance.now();
    const { pos, ...e } = sede.estado();
    const texto = JSON.stringify(e);
    const esperado = antes.pos + (e.suena ? (ahora - antes.cuando) / 1000 : 0);
    if (texto !== antes.estado || Math.abs(pos - esperado) > 0.15 || ahora - antes.cuando > 1000) {
      Object.assign(antes, { estado: texto, pos, cuando: ahora });
      enviar('estado', { e, pos });
    }
  }
  function latirLento() {
    if (!vivo()) return;
    for (const que of ['lista', 'mezcla', 'onda']) {
      const carga = sede[que]();
      const texto = JSON.stringify(carga);
      if (texto === antes[que]) continue;
      antes[que] = texto;
      enviar(que, { [que]: carga });
    }
  }
  setInterval(latir, 120);
  setInterval(latirLento, 400);

  // ---------- Mensajes ----------
  let ultimaNoticia = 0;
  function alMensaje(evento, m) {
    if (m.para && m.para !== pestana) return;
    if (evento === 'control' && m.para) {
      if (destino) return enviar('dicho', { para: m.de, texto: `«${nombre()}» está manejando otro equipo`, fin: true });
      const nuevo = control?.id !== m.de || !vivo();
      if (nuevo) aviso(`«${m.nombre}» está manejando este equipo`, 5000);
      control = { id: m.de, nombre: m.nombre, hasta: Date.now() + RENTA };
      if (nuevo || m.todo) { antes = { estado: '', lista: '', mezcla: '', pos: 0, cuando: 0, onda: '' }; latirLento(); latir(); }
      return;
    }
    if (evento === 'fin' && m.para) { if (control?.id === m.de) control = null; return; }
    if (evento === 'orden' && m.para) {
      if (!vivo() || destino) return;
      const hacer = Object.hasOwn(sede.ordenes, m.que) ? sede.ordenes[m.que] : null;
      if (!hacer) return enviar('dicho', { para: m.de, texto: 'Actualiza Multipista en los dos equipos' });
      Promise.resolve().then(() => hacer(m.con || {}))
        .then((texto) => { if (typeof texto === 'string') enviar('dicho', { para: m.de, texto }); latir(); latirLento(); })
        .catch((e) => enviar('dicho', { para: m.de, texto: `No se pudo: ${e.message}` }));
      return;
    }
    if (evento === 'pideFoto' && m.para) {
      sede.foto(m.cancion).then((foto) => foto && enviar('foto', { cancion: m.cancion, foto })).catch(() => {});
      return;
    }
    // Lo que llega de la sede que se está manejando.
    if (!destino || m.de !== destino.id) return;
    ultimaNoticia = Date.now();
    if (evento === 'estado') { est = m.e; posRecibida = m.pos; cuandoPos = performance.now(); pintarEstado(); }
    if (evento === 'lista') { lista = m.lista; pintarCanciones(); pintarLinea(); }
    if (evento === 'mezcla') { mezcla = m.mezcla; pintarMezcla(); }
    if (evento === 'onda') { onda = m.onda; dibujarOnda(); }
    if (evento === 'foto') { fotos.set(m.cancion, m.foto); pintarCanciones(); }
    if (evento === 'dicho') { decir(m.texto); if (m.fin) salir(); }
  }

  // ---------- Control: la pantalla ----------
  let est = null, lista = [], mezcla = null, onda = null, posRecibida = 0, cuandoPos = 0;
  let vista = null, vistaHasta = 0, porGrupos = false, toque = { id: null, cuando: 0 }, linea = '', ultimoCorrido = 0;
  const fotos = new Map(), pedidas = new Set();
  const orden = (que, con) => { if (!enLinea()) return decir('Sin conexión con el otro equipo'); red.difundir('orden', { de: pestana, para: destino.id, que, con }); };
  const enLinea = () => !!destino && red.estado().unido && Date.now() - ultimaNoticia < CALLADO;
  const posicion = () => (est ? Math.min(est.dur || Infinity, posRecibida + (est.suena ? (performance.now() - cuandoPos) / 1000 : 0)) : 0);
  const cancion = (x) => lista.find((c) => c.id === x);
  const mirada = () => (vista && performance.now() < vistaHasta && vista !== est?.id && cancion(vista) ? vista : est?.id);

  const boton = (clase, icono, titulo, onclick) => {
    const b = el('button', { className: `tecla ${clase}`, type: 'button', title: titulo, ariaLabel: titulo, onclick });
    if (iconos[icono]) b.innerHTML = iconos[icono]; else b.textContent = icono;
    return b;
  };
  const bSalir = boton('rmSalir', '', 'Elegir dónde suena', () => abrirEquipos());
  const bpm = el('div', { className: 'tecla rmDato' }, el('b'), el('small'));
  const tiempo = el('div', { className: 'tecla rmDato rmTiempo' }, el('b', { textContent: '00:00' }), el('small', { textContent: '00:00' }));
  const bPad = boton('', 'PAD', 'Pad de fondo', () => orden('pad', { si: !est?.pad }));
  const bInicio = boton('', 'inicio', 'Volver al inicio', () => orden('inicio'));
  const bPlay = boton('rmPlay', 'play', 'Reproducir', () => orden(est?.suena ? 'pausa' : 'play'));
  const bFade = boton('', 'bajar', 'Bajar o subir la música', () => orden('fade', { abajo: !est?.abajo }));
  const cabeza = el('header', {}, el('div', { className: 'grupo' }, bSalir, bpm, tiempo, bPad), el('div', { className: 'grupo centro' }, bInicio, bPlay, bFade),
    el('div', { className: 'grupo' }, boton('', '−1', 'Atrasar 1 tiempo', () => orden('empujar', { n: -1 })), boton('', '+1', 'Adelantar 1 tiempo', () => orden('empujar', { n: 1 }))));
  const cajaCanciones = el('div', { className: 'rmCanciones' });
  const lienzo = el('canvas'), bandas = el('div', { className: 'rmBandas' }), cursor = el('i', { className: 'rmCursor' });
  const largoLinea = el('div', { className: 'rmLargo' }, lienzo, bandas, cursor);
  const visor = el('div', { className: 'rmVisor' }, largoLinea);
  const secActual = () => { const p = posicion(); return [...(cancion(est?.id)?.secs || [])].filter((s) => s.t <= p + 0.01).pop(); };
  const conSeccion = (que, puesta) => () => { const s = secActual(); if (!s) return decir('Marca una sección primero'); orden(que, { id: puesta() === s.id ? null : s.id }); };
  const bVista = boton('rmVista', 'faders', 'Ver los faders', () => { caja.classList.toggle('rmFaders'); pintarVista(); });
  const bGrupos = boton('', 'Grupos', 'Ver los faders por grupo', () => { porGrupos = !porGrupos; bGrupos.classList.toggle('activo', porGrupos); pintarMezcla(); });
  const bBucle = boton('', 'bucle', 'Repetir la sección que suena', conSeccion('repetir', () => est?.rep));
  const bUna = boton('', 'unaVez', 'Repetir la sección una sola vez', conSeccion('una', () => est?.una));
  const bPlatillo = boton('', 'platillo', 'Transición con platillos', () => orden('platillo', { si: !est?.baj }));
  const bG1 = boton('', 'grupo1', 'Solo Grupo 1', () => orden('grupo', { g: 'o', si: !est?.gr.includes('o') }));
  const bG2 = boton('', 'grupo2', 'Solo Grupo 2', () => orden('grupo', { g: 'b', si: !est?.gr.includes('b') }));
  const tonoTxt = el('b', { textContent: '—' });
  const deTono = (d) => () => { const c = cancion(est?.id); if (c) orden('tono', { id: c.id, v: c.semi + d }); };
  const tono = el('div', { className: 'rmTono' }, boton('', '−', 'Bajar medio tono', deTono(-1)), tonoTxt, boton('', '+', 'Subir medio tono', deTono(1)));
  const lateral = el('div', { className: 'rmLateral' }, bVista, bBucle, bUna, bPlatillo, bG1, bG2, tono, bGrupos);
  const consola = el('div', { className: 'rmMezcla' });
  const corte = el('p', { className: 'rmCorte', role: 'status', hidden: true });
  const mensaje = el('p', { className: 'rmMensaje', role: 'status' });
  const caja = el('section', { id: 'remoto', hidden: true, ariaLabel: 'Manejando otro equipo' }, cabeza, corte, cajaCanciones, el('div', { className: 'rmCuerpo' }, visor, consola, lateral), mensaje);
  document.body.append(caja);

  const decir = (texto) => { mensaje.textContent = texto; clearTimeout(decir.t); decir.t = setTimeout(() => (mensaje.textContent = ''), 4000); };
  function pintarVista() {
    const f = caja.classList.contains('rmFaders');
    bVista.innerHTML = f ? iconos.espectro : iconos.faders;
    bVista.title = bVista.ariaLabel = f ? 'Ver las secciones' : 'Ver los faders';
  }

  function pintarCanciones() {
    const ver = mirada();
    const corrido = cajaCanciones.scrollLeft;
    cajaCanciones.replaceChildren(...lista.map((c, i) => {
      const foto = c.url || fotos.get(c.id);
      if (c.foto && !foto && !pedidas.has(c.id)) { pedidas.add(c.id); red.difundir('pideFoto', { de: pestana, para: destino.id, cancion: c.id }); }
      const portada = el('span', { className: 'portada', textContent: foto ? '' : c.t });
      portada.style.setProperty('--h', (i * 67 + 205) % 360);
      if (foto) portada.style.backgroundImage = `url(${JSON.stringify(foto)})`;
      return el('button', { type: 'button', className: `cancion${c.id === ver ? ' activo' : ''}${est?.suena && c.id === est.id && ver !== c.id ? ' suena' : ''}`, onclick: () => tocarCancion(c) },
        portada, el('span', { className: 'numero', textContent: String(i + 1) }), el('span', { className: 'pie' }, el('span', { textContent: c.t }), el('b', { textContent: c.tono ? ` (${c.tono})` : '' })));
    }));
    if (!lista.length) cajaCanciones.append(el('p', { className: 'rmVacio', textContent: 'El otro equipo no tiene canciones en el Set List' }));
    cajaCanciones.scrollLeft = corrido;
    const c = cancion(ver);
    tonoTxt.textContent = c ? c.tono || (c.semi > 0 ? `+${c.semi}` : c.semi) : '—';
  }
  // Igual que en la app: sin música, un toque la abre; con música, un toque la mira y el doble toque la pone a sonar.
  function tocarCancion(c) {
    const doble = toque.id === c.id && performance.now() - toque.cuando < 450;
    toque = { id: doble ? null : c.id, cuando: performance.now() };
    if (doble) { vista = null; return orden('cancion', { id: c.id, tocar: true }); }
    if (!est?.suena) return orden('cancion', { id: c.id });
    if (c.id === est.id) { vista = null; refrescar(); return; }
    vista = c.id; vistaHasta = performance.now() + MIRAR;
    decir('Doble toque para ponerla a sonar');
    refrescar();
  }
  const refrescar = () => { pintarCanciones(); pintarLinea(); };

  function pintarLinea() {
    const c = cancion(mirada());
    const dur = c ? c.dur || (c.id === est?.id && est.dur) || 0 : 0;
    const clave = JSON.stringify([c?.id, dur, c?.secs]);
    if (clave !== linea) {
      if (JSON.parse(linea || '[]')[0] !== c?.id) ultimoCorrido = 0;
      linea = clave;
      largoLinea.style.width = `${dur * PX}px`;
      bandas.replaceChildren(...(dur ? c.secs : []).map((s, i) => {
        const fin = c.secs[i + 1]?.t ?? dur;
        const sec = (x) => () => {
          if (c.id !== est?.id) return decir('Doble toque en la canción para ponerla a sonar');
          if (x === 'seccion') return orden(x, { cancion: c.id, id: s.id, si: est.cola !== s.id });
          orden(x, { id: est[x === 'repetir' ? 'rep' : 'una'] === s.id ? null : s.id });
        };
        const ir = el('button', { type: 'button', className: 'rmIr', ariaLabel: `Ir a ${s.n}`, onclick: sec('seccion') }, el('span', { className: 'sigla', textContent: sigla(s.n) }), el('small', { textContent: s.n }));
        const rep = el('button', { type: 'button', className: 'repetir', title: `Repetir ${s.n}`, ariaLabel: `Repetir ${s.n}`, onclick: sec('repetir') });
        rep.innerHTML = iconos.bucle;
        const b = el('div', { className: 'banda' }, ir, rep);
        b.style.cssText = `left:${s.t * PX}px;width:${(fin - s.t) * PX}px;--c:${colorDe(s.n)}`;
        b.dataset.id = s.id;
        return b;
      }));
      dibujarOnda();
    }
    marcarBandas();
  }
  function marcarBandas() {
    const suya = mirada() === est?.id, aqui = suya ? secActual()?.id : null;
    for (const b of bandas.children) {
      b.classList.toggle('activo', b.dataset.id === aqui);
      b.classList.toggle('cola', suya && b.dataset.id === est.cola);
      b.classList.toggle('repite', suya && b.dataset.id === est.rep);
      b.classList.toggle('repiteUna', suya && b.dataset.id === est.una);
    }
    cursor.hidden = !suya;
  }
  function dibujarOnda() {
    const c = cancion(mirada());
    const alto = Math.max(1, visor.clientHeight), ancho = Math.min(8000, Math.round((c?.dur || 0) * PX));
    lienzo.width = ancho || 1; lienzo.height = alto;
    if (!c || onda?.id !== c.id || !ancho) return;
    const g = lienzo.getContext('2d'), n = onda.v.length, paso = ancho / n;
    g.fillStyle = '#ffffff40';
    for (let i = 0; i < n; i++) { const h = (parseInt(onda.v[i], 36) / 35) * alto * 0.8; g.fillRect(i * paso, (alto - h) / 2, Math.max(1, paso - 0.6), h); }
  }

  // Faders: lo que se está moviendo aquí no se pisa con lo que llega de vuelta.
  const tocados = new Map();
  const limitadas = new Map();
  function seguido(clave, mandar) {       // 12 veces por segundo como mucho, y siempre llega el último valor
    const x = limitadas.get(clave) || { cuando: 0, t: 0 };
    limitadas.set(clave, x);
    clearTimeout(x.t);
    const falta = 80 - (performance.now() - x.cuando);
    const ya = () => { x.cuando = performance.now(); mandar(); };
    if (falta <= 0) ya(); else x.t = setTimeout(ya, falta);
  }
  const textoDb = (v) => { const g = aGanancia(Number(v)); if (g <= 0) return '-∞'; const d = 20 * Math.log10(g); return Math.abs(d) < 0.05 ? '0.0' : (d > 0 ? '+' : '') + d.toFixed(1); };
  function tira(clave, titulo, color, m, mandar, conBotones = true) {
    const f = el('input', { type: 'range', className: 'fader', min: 0, max: TOPE, step: 1, ariaLabel: `Volumen ${titulo}` });
    const db = el('output', { className: 'dbLectura' });
    f.value = m.vol; db.textContent = textoDb(m.vol);
    f.oninput = () => { tocados.set(clave, performance.now()); db.textContent = textoDb(f.value); seguido(clave, () => mandar('vol', Number(f.value))); };
    const b = (k, letra, clase, t) => el('button', { type: 'button', className: `${clase}${m[k] ? ' activo' : ''}`, textContent: letra, title: t, ariaLabel: `${t} ${titulo}`, onclick: () => mandar(k, !m[k]) });
    const canal = el('div', { className: 'canal' }, ...(conBotones ? [el('div', { className: 'botonera' }, b('mute', 'M', 'mute', 'Silenciar'), b('solo', 'S', 'solo', 'Solo'))] : []),
      el('div', { className: 'recorrido' }, f, db), el('span', { className: 'nombre', textContent: titulo, title: titulo }));
    canal.style.setProperty('--c', color);
    canal.dataset.clave = clave;
    return canal;
  }
  let masterLibre = false, repintar = 0;
  function pintarMezcla() {
    if (!mezcla) return consola.replaceChildren();
    // Con el dedo puesto en un fader no se rearma la fila: se perdería el arrastre.
    clearTimeout(repintar);
    if ([...tocados.values()].some((t) => performance.now() - t < 700)) { repintar = setTimeout(pintarMezcla, 750); return; }
    const corrido = consola.querySelector('.rmFila')?.scrollLeft || 0;
    const c = mezcla.id;
    const tiras = porGrupos
      ? mezcla.gr.map((g) => tira(`g:${g.id}`, g.n, g.c, g, (k, v) => orden('mezcla', { cancion: c, ch: g.id, k, v })))
      : mezcla.tr.map((t) => tira(`t:${t.id}`, t.n, t.c, t, (k, v) => orden('pista', { cancion: c, id: t.id, k, v })));
    const interruptor = (que, texto) => { const b = boton(mezcla[que] ? 'activo' : '', texto, texto, () => orden(que, { si: !mezcla[que] })); return b; };
    const fila = el('div', { className: 'rmFila' }, el('div', { className: 'rmPropios' }, interruptor('clic', 'Metrónomo'), interruptor('guia', 'Guía propia')), ...tiras);
    const master = tira('master', 'Master', '#fff', { vol: est?.master ?? 70 }, (_, v) => orden('master', { v }), false);
    const f = master.querySelector('.fader');
    f.disabled = !masterLibre;
    const candado = el('button', { type: 'button', className: `rmCandado${masterLibre ? ' abierto' : ''}`, textContent: masterLibre ? '🔓' : '🔒', ariaLabel: masterLibre ? 'Bloquear el Master' : 'Desbloquear el Master', onclick: () => { masterLibre = !masterLibre; pintarMezcla(); } });
    master.prepend(candado);
    const derecha = [master];
    if (est?.pad) derecha.unshift(tira('pad', 'Pad', '#1DB89A', { vol: est.padVol }, (_, v) => orden('padVol', { v }), false));
    consola.replaceChildren(fila, ...derecha);
    fila.scrollLeft = corrido;
  }

  let anterior = {};
  function pintarEstado() {
    const cambio = (k) => anterior[k] !== est[k];
    bPlay.innerHTML = iconos[est.suena ? 'stop' : 'play'];
    bPlay.title = bPlay.ariaLabel = est.suena ? 'Pausar' : 'Reproducir';
    bPlay.classList.toggle('sonando', est.suena);
    bFade.innerHTML = iconos[est.abajo ? 'subir' : 'bajar'];
    bFade.classList.toggle('rmAlerta', est.abajo);
    bPad.classList.toggle('rmVerde', est.pad);
    bBucle.classList.toggle('activo', !!est.rep);
    bUna.classList.toggle('activo', !!est.una);
    bPlatillo.classList.toggle('activo', est.baj);
    bG1.classList.toggle('activo', est.gr.includes('o'));
    bG2.classList.toggle('activo', est.gr.includes('b'));
    bpm.firstElementChild.textContent = est.bpm;
    bpm.lastElementChild.textContent = est.compas;
    tiempo.lastElementChild.textContent = reloj(Math.min(est.fin || Infinity, est.dur || 0));
    if (cambio('carga') || cambio('aviso')) { const t = est.carga || est.aviso; if (t) decir(t); }
    if (cambio('id') || cambio('suena')) refrescar();
    if (cambio('dur')) pintarLinea();
    if (cambio('pad')) pintarMezcla();
    for (const [clave, v] of [['master', est.master], ['pad', est.padVol]]) {
      const f = consola.querySelector(`[data-clave=${clave}] .fader`);
      if (f && performance.now() - (tocados.get(clave) || -1e9) > 700) { f.value = v; f.parentElement.querySelector('.dbLectura').textContent = textoDb(v); }
    }
    anterior = { ...est };
    marcarBandas();
  }

  let correr = 0;
  function cuadro() {
    if (!destino) return;
    correr = requestAnimationFrame(cuadro);
    const p = posicion();
    tiempo.firstElementChild.textContent = reloj(p);
    if (vista && performance.now() >= vistaHasta) { vista = null; refrescar(); }
    if (est && mirada() === est.id) {
      cursor.style.transform = `translateX(${p * PX}px)`;
      if (performance.now() - ultimoCorrido > 4000) visor.scrollLeft = p * PX - visor.clientWidth * 0.25;
      marcarBandas();
    }
    const cortado = !enLinea();
    if (corte.hidden === cortado) {
      corte.hidden = !cortado;
      caja.classList.toggle('rmSinRed', cortado);
      if (cortado) corte.textContent = `Sin conexión con «${destino.nombre}». Buscándolo…`;
    }
  }
  for (const g of ['pointerdown', 'wheel', 'touchmove']) visor.addEventListener(g, () => { ultimoCorrido = performance.now(); }, { passive: true });
  new ResizeObserver(() => { if (destino) dibujarOnda(); }).observe(visor);

  const pedir = (todo) => destino && red.difundir('control', { de: pestana, para: destino.id, nombre: nombre(), todo });
  setInterval(() => pedir(!!destino && Date.now() - ultimaNoticia > CALLADO), 4000);

  function manejar(otro) {
    if (destino) red.difundir('fin', { de: pestana, para: destino.id });
    destino = { id: otro.id, nombre: otro.nombre };
    est = mezcla = onda = null; lista = []; anterior = {}; linea = ''; vista = null; masterLibre = false;
    fotos.clear(); pedidas.clear(); tocados.clear();
    ultimaNoticia = Date.now();
    alControlar(true);
    bSalir.textContent = `📱▸ ${otro.nombre}`;
    caja.hidden = false;
    pintarVista(); refrescar(); pintarMezcla();
    red.anunciar();
    pedir(true);
    cancelAnimationFrame(correr);
    correr = requestAnimationFrame(cuadro);
  }
  function salir() {
    if (!destino) return;
    red.difundir('fin', { de: pestana, para: destino.id });
    destino = null;
    caja.hidden = true;
    red.anunciar();
    alControlar(false);
  }

  // Manejando otro equipo, el teclado no debe hacer sonar este.
  addEventListener('keydown', (e) => {
    if (!destino || document.querySelector('dialog[open]')) return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) orden(est?.suena ? 'pausa' : 'play'); }
    e.stopImmediatePropagation();
  }, true);
  addEventListener('pagehide', () => { if (destino) red.difundir('fin', { de: pestana, para: destino.id }); });

  // ---------- Elegir dónde suena ----------
  const listaEquipos = el('div', { className: 'rmEquipos' });
  const campo = el('input', { type: 'text', maxLength: 30, ariaLabel: 'Nombre de este equipo' });
  campo.onchange = () => { anotar('km-equipo-nombre', campo.value.trim().slice(0, 30)); campo.value = nombre(); red.anunciar(); };
  const cerrar = el('button', { className: 'cerrar', type: 'button', ariaLabel: 'Cerrar', textContent: '✕', onclick: () => dialogo.close() });
  const dialogo = el('dialog', { id: 'dEquipos' }, cerrar, el('h3', { textContent: '¿Dónde suena?' }), listaEquipos, el('label', { className: 'rmNombre' }, 'Nombre de este equipo', campo));
  document.body.append(dialogo);
  function pintarEquipos() {
    const { unido, otros } = red.estado();
    const fila = (titulo, detalle, activo, onclick, disabled = false) => el('button', { type: 'button', className: `tecla${activo ? ' activo' : ''}`, disabled, onclick }, el('b', { textContent: titulo }), el('small', { textContent: detalle }));
    listaEquipos.replaceChildren(
      fila(`Este equipo (${nombre()})`, destino ? 'Toca para que suene aquí' : 'Suena aquí', !destino, () => { salir(); dialogo.close(); }),
      ...otros.map((o) => fila(o.nombre, o.controla ? 'Está manejando otro equipo' : destino?.id === o.id ? 'Lo estás manejando' : 'Suena allá y se maneja desde aquí', destino?.id === o.id, () => { dialogo.close(); if (destino?.id !== o.id) manejar(o); }, !!o.controla)));
    if (!otros.length) listaEquipos.append(el('p', { className: 'mini', textContent: !nube.correo() ? 'Inicia sesión para ver tus otros equipos.' : unido ? 'Abre Multipista en el otro equipo con esta misma cuenta.' : 'Conectando…' }));
  }
  function abrirEquipos() { campo.value = nombre(); pintarEquipos(); if (!dialogo.open) dialogo.showModal(); }

  let ofrecido = false;
  function alCambiar({ otros }) {
    if (!red) return;
    if (dialogo.open) pintarEquipos();
    if (destino && !otros.some((o) => o.id === destino.id)) {
      // La misma máquina volvió a abrir (o recargó) Multipista: se sigue con ella.
      const vuelto = otros.find((o) => o.id.split(':')[0] === destino.id.split(':')[0] && !o.controla);
      if (vuelto) manejar(vuelto);
    }
    // El celular pregunta una vez al abrir, si hay un computador disponible.
    if (esCelular && !ofrecido && !destino && otros.some((o) => !o.celular && !o.controla) && !document.querySelector('dialog[open]')) { ofrecido = true; abrirEquipos(); }
  }
  red = crearRed({ ...nube.enVivo(), usuario: nube.usuarioId, correo: nube.correo, yo, alMensaje, alCambiar });
  return { abrir: abrirEquipos, controlando: () => !!destino };
}
