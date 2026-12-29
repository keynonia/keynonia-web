// Vista «Proyectero»: la línea de tiempo arriba y, abajo, los slides de la canción tal como están en el proyectero.
// Con «Editar» se marca, mientras suena, dónde empieza cada slide; al tocar, el proyectero los recibe dos tiempos antes.
import { componer, hallarMarca, numero, marcaDe, conIdentidad, ordenar, poner, vigente, adelante, seccionMarcada, traer, ediciones } from './slides-datos.js';
import { colorDe } from './colores.js';
import { crearOido } from './letra-red.js';
const CADA = 5000, COMPLETA = 60000;       // cada cuánto se vuelve a leer lo editado, y la letra entera

export function crearSlides({ $, el, api, completa, enVivo, datos, motor, cancion, lugar, aqui, mirando, reloj, guardar, aviso, sigla, tituloVisible, alAbrir, alCambiar }) {
  let abierta = false;
  let ds = [], de = null, estado = '';       // slides a la vista, de qué canción son y qué decir si no hay
  let edicion = null;                        // { c, marcas, sig, antes, pila }
  let ultimaPos = 0;
  let pedido = 0, visto = '', preguntando = false;
  let base = null, ocupado = false, otraVez = '', leida = 0;   // lo último leído de la base, para volver a leer solo lo que cambia

  const lista = () => (edicion ? edicion.marcas : ordenar(cancion()?.slides || []));
  const nombreDe = (i) => { for (let k = i; k >= 0; k--) if (ds[k].etiqueta) return ds[k].etiqueta; return ds[i]?.seccion?.nombre || ''; };
  const claveDe = (c, l) => `letra-slides-${l.org || 'catalogo'}-${l.rep || ''}-${c.cancion_id || l.copia || c.id}`;

  async function cargar() {
    const c = cancion(), n = ++pedido;
    ocupado = false; otraVez = '';
    if (!c) { ds = []; de = null; estado = 'Elige una canción en el Set List'; return pintar(); }
    if (de !== c.id) { ds = []; base = null; de = c.id; estado = 'Cargando la letra…'; pintar(); }
    const l = lugar(c);
    if (!c.cancion_id && !l.copia) { estado = 'Esta canción no está enlazada con Keynonia: no tiene letra'; return pintar(); }
    oido?.oir(l.org ? `mt-puesto-${l.org}` : null);
    let x = null, sinRed = false;
    ocupado = true;
    try {
      x = await traer({ api, completa }, { ...l, cancionId: c.cancion_id });
      if (x) datos.guardarAjuste(claveDe(c, l), x).catch(() => {});
    } catch { sinRed = true; x = await datos.leerAjuste(claveDe(c, l)).catch(() => null); }
    if (n !== pedido) return;
    ocupado = false;
    if (cancion() !== c) return;
    base = x && { ...x, c, org: l.org, rep: l.rep };
    leida = sinRed ? 0 : Date.now();
    cambiar(x ? componer(x).diapositivas : [], sinRed ? 'Sin internet y sin letra guardada de esta canción' : 'Esta canción no tiene letra en Keynonia');
    if (otraVez) releer(otraVez);
  }

  // Pone los slides nuevos. Si se está marcando, el próximo por marcar sigue siendo el mismo aunque haya cambiado de lugar.
  function cambiar(nuevos, siNoHay) {
    const sigue = edicion && edicion.sig >= 0 && ds[edicion.sig] ? marcaDe(ds[edicion.sig], 0) : null;
    ds = nuevos;
    estado = ds.length ? '' : siNoHay;
    if (edicion) {
      edicion.sig = sigue ? hallarMarca(ds, sigue) : -1;
      edicion.pila = edicion.pila.map((p) => ({ ...p, sig: null }));     // los números de antes ya no valen
      if (edicion.sig < 0) alMover();
    }
    pintar();
  }

  // Con la vista abierta: se vuelve a leer y se pinta solo si algo cambió. Sin internet se deja lo que hay.
  async function releer(que = 'ediciones') {
    if (!abierta) return;
    if (ocupado) { otraVez = que === 'todo' || otraVez === 'todo' ? 'todo' : que; return; }
    const c = cancion(), l = c && lugar(c);
    if (!c || !l.org || de !== c.id || (!c.cancion_id && !l.copia)) return;
    const n = ++pedido;
    ocupado = true; otraVez = '';
    try {
      const entera = que === 'todo' || !base?.clave || base.c !== c || base.org !== l.org || base.rep !== l.rep || Date.now() - leida > COMPLETA;
      const x = entera ? await traer({ api, completa }, { ...l, cancionId: c.cancion_id }) : { ...base, ...await ediciones({ api }, base) };
      if (n !== pedido || cancion() !== c) return;
      if (entera) leida = Date.now();
      if (x) {
        const nuevos = componer(x).diapositivas;
        const { clave, secciones, propias, siempre, repertorio } = x, guardada = { clave, secciones, propias, siempre, repertorio };
        base = { ...guardada, c, org: l.org, rep: l.rep };
        if (JSON.stringify(nuevos) !== JSON.stringify(ds)) {
          cambiar(nuevos, 'Esta canción no tiene letra en Keynonia');
          datos.guardarAjuste(claveDe(c, l), guardada).catch(() => {});
        }
      }
    } catch { /* se intenta en la próxima vuelta */ }
    finally { if (n === pedido) { ocupado = false; if (otraVez) releer(otraVez); } }
  }
  const oido = enVivo && crearOido({
    ...enVivo(),
    alUnirse: () => releer('todo'),      // por si algo cambió mientras no había conexión
    alAviso: ({ cancion_id, repertorio_id }) => { if (!base?.clave || (cancion_id === base.clave && (!repertorio_id || repertorio_id === base.rep))) releer(); },
  });
  setInterval(() => { if (abierta && !document.hidden && navigator.onLine) releer(); }, CADA);
  addEventListener('online', () => releer('todo'));
  addEventListener('focus', () => releer('todo'));

  function pintar() {
    if (!abierta) return;
    const c = cancion(), marcas = lista();
    $('#slTitulo').textContent = c ? tituloVisible(c) : '';
    $('#slDeshacer').hidden = $('#slBorrar').hidden = !edicion;
    if (edicion) { $('#slDeshacer').disabled = !edicion.pila.length; $('#slBorrar').disabled = !marcas.length; }
    $('#bEditar').classList.toggle('activo', !!edicion);
    $('#bEditar').textContent = edicion ? 'Listo' : 'Editar';
    document.body.classList.toggle('marcandoSlides', !!edicion);
    const tiempos = ds.map(() => []);
    const cual = marcas.map((m) => hallarMarca(ds, m));
    marcas.forEach((m, k) => { if (cual[k] >= 0) tiempos[cual[k]].push(m.t); });
    const hechos = tiempos.filter((t) => t.length).length;
    $('#slAviso').textContent = !ds.length ? '' : edicion && edicion.sig < 0 ? 'Llegaste al último slide: toca Listo' : `${hechos} de ${ds.length} marcados`;
    $('#slLista').replaceChildren(...(ds.length ? ds.map((d, i) => {
      const nombre = nombreDe(i), n = el('button', { type: 'button', className: 'slide', onclick: () => tocar(i) });
      n.style.setProperty('--c', colorDe(nombre));
      n.classList.toggle('continua', !d.etiqueta && i > 0);
      n.classList.toggle('conMas', i + 1 < ds.length && !ds[i + 1].etiqueta);
      const cuerpo = el('div');
      if (d.etiqueta) cuerpo.append(el('div', { className: 'franja', textContent: d.etiqueta }));
      cuerpo.append(...(d.lineas.length ? d.lineas : ['\u00a0']).map((l) => el('p', { textContent: l || '\u00a0' })));
      n.append(el('i', { textContent: numero(d, i) }), cuerpo, el('time', { textContent: tiempos[i].map(reloj).join(' · ') }));
      return n;
    }) : [el('p', { className: 'slVacio', textContent: estado })]));
    // Banderitas en la línea de tiempo.
    const dur = motor.duracion;
    $('#slMarcas').replaceChildren(...(mirando() || !dur ? [] : marcas).map((m, k) => {
      const i = cual[k], nombre = i >= 0 ? nombreDe(i) : '';
      const b = el('button', { type: 'button', className: 'slMarca', textContent: i >= 0 ? numero(ds[i], i) : '?', title: i >= 0 ? `${nombre} · slide ${numero(ds[i], i)}` : `Ese slide ya no está: «${m.texto}»`, onclick: (e) => menu(m, e.currentTarget) });
      b.style.cssText = `left:${(m.t / dur) * 100}%;--c:${i >= 0 ? colorDe(nombre) : '#8a8f98'}`;
      return b;
    }));
    pintarCabeza();
    visto = '';
    mover();
  }

  function pintarCabeza() {
    const i = edicion && ds.length ? edicion.sig : -1;
    $('#slCabeza').hidden = i < 0;
    if (i < 0) return;
    const nombre = nombreDe(i), n = numero(ds[i], i);
    $('#slCabeza').style.setProperty('--c', colorDe(nombre));
    $('#slCirculo').textContent = sigla(nombre);
    $('#slNombre').textContent = `${nombre} · slide ${n}`;
    $('#slMarcar').textContent = `Marcar slide ${n}`;
  }

  // Qué slide va encendido: marcando, el último que quedó marcado; tocando, el mismo que ve el proyectero.
  function mover() {
    if (!abierta) return;
    const c = cancion(), marcas = lista();
    let i = -1;
    if (c && !mirando()) {
      const t = aqui();
      const m = marcas[vigente(marcas, edicion ? t : motor.sonando ? adelante(c, t, motor.proximoSalto()) : t)];
      if (m) i = hallarMarca(ds, m);
    }
    const sig = edicion ? edicion.sig : -1, clave = `${i}|${sig}`;
    if (clave === visto) return;
    visto = clave;
    const nodos = $('#slLista').children;
    [...nodos].forEach((n, k) => { n.classList.toggle('aqui', k === i); n.classList.toggle('sigue', k === sig); });
    // Se desliza solo la lista, nunca la pantalla entera.
    const n = nodos[i] || nodos[sig], caja = $('#slLista');
    if (n) caja.scrollTo({ top: caja.scrollTop + n.getBoundingClientRect().top - caja.getBoundingClientRect().top - (caja.clientHeight - n.offsetHeight) / 2, behavior: 'smooth' });
  }

  function tocar(i) {
    if (edicion) { edicion.sig = i; pintarCabeza(); visto = ''; return mover(); }   // el próximo que se va a marcar
    const m = lista().find((x) => hallarMarca(ds, x) === i);
    if (m && !motor.sonando) motor.ir(m.t);
  }

  function marcar() {
    if (!edicion || edicion.sig < 0 || !ds.length) return;
    if (mirando()) return aviso('Está sonando otra canción: detenla para marcar esta');
    if (!motor.duracion) return aviso('Primero espera a que carguen los audios');
    guardarPaso();
    edicion.marcas = poner(edicion.marcas, marcaDe(ds[edicion.sig], aqui()));
    edicion.sig = edicion.sig + 1 < ds.length ? edicion.sig + 1 : -1;
    pintar();
  }
  const guardarPaso = () => edicion.pila.push({ marcas: edicion.marcas, sig: edicion.sig });
  function deshacer() {
    const p = edicion?.pila.pop();
    if (!p) return;
    Object.assign(edicion, p);
    if (p.sig === null) { edicion.sig = -1; alMover(); }     // la letra cambió desde entonces: sigue el que toca en la línea
    pintar();
  }
  // Al mover la canción a mano, sigue el slide que viene después del último marcado hasta ahí.
  function alMover() {
    if (!edicion || !ds.length) return;
    const m = edicion.marcas[vigente(edicion.marcas, aqui())], i = m ? hallarMarca(ds, m) : -1;
    edicion.sig = m && i < 0 ? edicion.sig : i + 1 < ds.length ? i + 1 : -1;
    pintarCabeza(); visto = ''; mover();
  }

  function menu(m, boton) {
    if (!edicion) { if (!motor.sonando) motor.ir(m.t); return; }
    const caja = $('#slMenu'), cerrar = () => { caja.hidden = true; };
    const fila = (texto, hacer) => el('button', { type: 'button', className: 'mpFila', textContent: texto, onclick: () => { cerrar(); hacer(); } });
    caja.replaceChildren(
      fila('Ir a esta marca', () => { motor.ir(m.t); alMover(); }),
      fila('Mover a la línea', () => { guardarPaso(); edicion.marcas = ordenar(edicion.marcas.map((x) => (x === m ? { ...m, t: aqui() } : x))); pintar(); }),
      fila('Eliminar marca', () => { guardarPaso(); edicion.marcas = edicion.marcas.filter((x) => x !== m); pintar(); }));
    caja.hidden = false;
    const b = boton.getBoundingClientRect();
    caja.style.left = `${Math.max(8, Math.min(innerWidth - caja.offsetWidth - 8, b.left - 20))}px`;
    caja.style.top = `${Math.max(8, Math.min(innerHeight - caja.offsetHeight - 8, b.bottom + 8))}px`;
  }
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#slMenu')) $('#slMenu').hidden = true; }, true);

  function editar() {
    const c = cancion();
    if (edicion) return terminar();
    if (!c || !ds.length) return aviso(estado || 'Esta canción no tiene slides');
    if (mirando()) return aviso('Está sonando otra canción: detenla para marcar esta');
    const marcas = conIdentidad(ds, ordenar(c.slides || []));      // queda guardada cuando se guarde un cambio
    edicion = { c, marcas, sig: 0, antes: JSON.stringify(marcas), pila: [] };
    alMover();
    pintar();
  }
  // «Listo»: pregunta si se guarda. Cerrar la pregunta sin elegir deja seguir marcando; si ya se cambió de canción, guarda.
  async function terminar({ obligado = false } = {}) {
    const e = edicion;
    if (!e || preguntando) return !e;
    if (JSON.stringify(e.marcas) !== e.antes) {
      const d = $('#dSlides');
      $('#slCancion').textContent = e.c.titulo;
      d.returnValue = '';
      preguntando = true;
      d.showModal();
      await new Promise((ok) => d.addEventListener('close', ok, { once: true }));
      preguntando = false;
      const r = d.returnValue || (obligado || cancion() !== e.c ? 'guardar' : '');
      if (!r) return false;
      if (r === 'guardar') {
        e.c.slides = e.marcas;   // vacía también se guarda: así se sabe que se borraron a propósito
        await guardar(e.c);
        aviso('Marcas guardadas', 2500);
      }
    }
    edicion = null;
    $('#slMenu').hidden = true;
    pintar();
    if (abierta && de !== cancion()?.id) cargar();
    return true;
  }

  async function abrir() {
    if (abierta) return;
    alAbrir();
    abierta = true;
    document.body.classList.add('slides');
    $('#proyectero').hidden = false;
    pintar();
    await cargar();
  }
  async function cerrar({ obligado = false } = {}) {
    if (!abierta) return;
    if (edicion && !(await terminar({ obligado }))) return;
    abierta = false;
    pedido++; ocupado = false; otraVez = '';
    oido?.oir(null);
    $('#slMenu').hidden = true;
    document.body.classList.remove('slides', 'marcandoSlides');
    $('#proyectero').hidden = $('#slCabeza').hidden = true;
    $('#slMarcas').replaceChildren();
    alCambiar();
  }

  $('#bProyectero').onclick = abrir;
  $('#slVolver').onclick = () => cerrar();
  $('#slMarcar').onclick = marcar;
  $('#slDeshacer').onclick = deshacer;
  $('#slBorrar').onclick = () => { guardarPaso(); edicion.marcas = []; edicion.sig = 0; alMover(); pintar(); };
  document.addEventListener('keydown', (e) => {
    if (!edicion || document.querySelector('dialog[open]')) return;
    const atras = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'z';
    if (e.key !== 'Enter' && !atras) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (atras) { if (!e.shiftKey) deshacer(); } else if (!e.repeat) marcar();
  }, true);

  return {
    abierta: () => abierta, editando: () => !!edicion, editar, cerrar, alMover,
    // La canción a la vista cambió o llegó algo nuevo de la nube.
    refrescar() {
      if (!abierta) return;
      if (edicion && edicion.c !== cancion()) return void terminar({ obligado: true });
      if (de !== (cancion()?.id ?? null)) return void cargar();
      pintar();
    },
    // En cada cuadro, junto con la onda.
    cuadro(x0, porSeg) {
      if (!abierta) return;
      const n = $('#slMarcas');
      n.style.width = `${motor.duracion * porSeg}px`;
      n.style.transform = `translateX(${-x0}px)`;
      // Un salto (tocar una sección, repetir) también deja listo el slide que sigue.
      const t = aqui();
      if (edicion && Math.abs(t - ultimaPos) > 1) alMover();
      ultimaPos = t;
      mover();
    },
  };
}

// Mientras suena, avisa el slide que toca, dos tiempos antes. Vale con la vista abierta o cerrada.
// `callar`: todavía no toca ninguna marca (antes de la primera, o al volver atrás).
export function crearAvisador({ motor, avisar, callar = () => {} }) {
  let ultimo = null;
  return (permitido) => {
    const c = motor.sonando && permitido ? motor.cancion : null;
    if (!c?.slides?.length) { if (ultimo) callar(); ultimo = null; return; }
    const t = adelante(c, motor.posicion(), motor.proximoSalto()), i = vigente(c.slides, t);
    // En una sección sin marcas, la última marca de la sección anterior ya no vale: manda el aviso de la sección.
    const ajena = i >= 0 && !seccionMarcada(c, t) && c.sections?.some((s) => s.t <= t + 0.05 && s.t > c.slides[i].t + 0.05);
    if (i < 0 || ajena) { if (ultimo) callar(); ultimo = null; return; }
    const m = c.slides[i], clave = `${c.id}|${m.t}|${m.seccion}|${m.slide}`;
    if (clave === ultimo) return;
    ultimo = clave;
    avisar(c, m);
  };
}
