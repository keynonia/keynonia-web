// Mapa controlador MIDI: como en Ableton. Se activa el modo, se toca un control naranja de la pantalla
// y después se aprieta una tecla o se gira una perilla del controlador. Desde ahí ese control responde a él.
// Lo asignado se guarda en este equipo, porque cada computador y cada controlador son distintos.
import { TOPE } from './escala.js';
import { pintarNivelDaw, arrastrarNivel } from './daw.js';
const CLAVE = 'km-controlador';
const CLAVE_TOPES = 'km-controlador-topes';
// Faders de volumen: a estos se les puede poner un máximo.
const esVolumen = (clave) => /^rango:(Volumen |master$|faderPad$)/.test(clave);
const NOTAS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// Lo que no se mapea: los cuadros de diálogo, la propia ventana del mapa y los menús. El botón ≡ queda libre
// porque desde ahí se enciende y se apaga este modo.
const FUERA = 'dialog, #mapaPop, #mpLado, #mcBanner, #mcCapa, #menuVista, #bControlador, #bAjustes, #menuAjustes';

export function crearControlador({ aviso }) {
  let mapa = {};                       // «estado:dato» del controlador → clave del control en pantalla
  try { mapa = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { /* mapa vacío */ }
  // El botón ≡ y su menú se podían asignar antes: esas asignaciones se sueltan.
  for (const k of Object.keys(mapa)) if (/^boton:(bAjustes|ma[A-Z]\w*)$/.test(mapa[k])) delete mapa[k];
  let topes = {};                      // fader → hasta dónde llega con el controlador arriba (en la escala del fader)
  try { topes = JSON.parse(localStorage.getItem(CLAVE_TOPES)) || {}; } catch { /* sin topes */ }
  const topeDe = (clave) => (Number.isFinite(topes[clave]) ? Math.max(0, Math.min(TOPE, topes[clave])) : TOPE);
  function guardar() {
    const puestos = new Set(Object.values(mapa));
    for (const k of Object.keys(topes)) if (!puestos.has(k)) delete topes[k];      // sin asignación, su tope no queda dando vueltas
    try {
      localStorage.setItem(CLAVE, JSON.stringify(mapa));
      localStorage.setItem(CLAVE_TOPES, JSON.stringify(topes));
    } catch { /* sin almacenamiento */ }
  }
  let activo = false;
  let elegido = null;                  // clave del control que espera su tecla
  const anterior = {};                 // último valor de cada perilla, para detectar el golpe
  let capa = null, banner = null, reloj = 0;

  // «144:60» → «C4», «176:7» → «CC7», «192:3» → «Prog 3»; con el canal si no es el 1.
  function etiqueta(clave) {
    const [estado, dato] = clave.split(':').map(Number);
    const canal = (estado & 0x0f) + 1;
    const tipo = estado & 0xf0;
    const base = tipo === 0x90 ? `${NOTAS[dato % 12]}${Math.floor(dato / 12) - 1}` : tipo === 0xb0 ? `CC${dato}` : `Prog ${dato}`;
    return canal === 1 ? base : `${base}·${canal}`;
  }

  // La parte del control que de verdad se ve: recortada por las zonas con scroll donde vive (como la mezcla)
  // y sin contar lo que otro botón tapa. Si no se ve nada, no se pinta ni se puede mapear.
  function areaVisible(e) {
    const s = getComputedStyle(e);
    if (s.visibility === 'hidden' || s.display === 'none') return null;
    const r = e.getBoundingClientRect();
    let x0 = Math.max(0, r.left), y0 = Math.max(0, r.top), x1 = Math.min(innerWidth, r.right), y1 = Math.min(innerHeight, r.bottom);
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p);
      if (o.overflowX === 'visible' && o.overflowY === 'visible') continue;
      const pr = p.getBoundingClientRect();
      if (o.overflowX !== 'visible') { x0 = Math.max(x0, pr.left); x1 = Math.min(x1, pr.right); }
      if (o.overflowY !== 'visible') { y0 = Math.max(y0, pr.top); y1 = Math.min(y1, pr.bottom); }
    }
    if (x1 - x0 < 6 || y1 - y0 < 6) return null;
    const encima = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
    if (encima && !e.contains(encima) && !encima.contains(e) && !encima.closest('#mcCapa')) return null;   // lo tapa otro control
    return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 };
  }

  // Todo lo que se puede apretar o mover en la pantalla de ahora, con un nombre que no cambia.
  function candidatos() {
    const lista = [], vistos = new Set();
    const poner = (clave, nodo, tipo, nombre) => {
      if (!nodo || vistos.has(clave) || nodo.closest(FUERA)) return;
      const area = areaVisible(nodo);
      if (!area) return;
      vistos.add(clave);
      lista.push({ clave, el: nodo, tipo, nombre, area });
    };
    for (const nodo of document.querySelectorAll('button, input[type=range], input[type=checkbox]')) {
      const nombre = (nodo.getAttribute('aria-label') || nodo.title || nodo.textContent || '').trim();
      const id = nodo.id || nombre;
      if (!id || nodo.closest('#marcas, .cancion')) continue;
      const tipo = nodo.type === 'range' ? 'rango' : 'boton';
      poner(`${tipo}:${id}`, nodo, tipo, nombre || id);
    }
    [...document.querySelectorAll('#marcas > *')].forEach((m, i) => poner(`seccion:${i + 1}`, m.querySelector('.sigla') || m, 'boton', `Sección ${i + 1}`));
    [...document.querySelectorAll('.cancion')].forEach((m, i) => poner(`cancion:${i + 1}`, m, 'boton', `Canción ${i + 1}`));
    return lista;
  }
  const buscar = (clave) => candidatos().find((c) => c.clave === clave);
  const mensajeDe = (clave) => Object.keys(mapa).find((k) => mapa[k] === clave);

  // ---------- Lo que se ve en el modo ----------
  function pintar() {
    if (!activo || !capa) return;
    const lista = candidatos();
    capa.replaceChildren(...lista.map((c) => {
      const r = c.area;
      const msg = mensajeDe(c.clave);
      const caja = document.createElement('div');
      caja.className = `mcBox${msg ? ' asignado' : ''}${c.clave === elegido ? ' elegido' : ''}${c.tipo === 'rango' ? ' rango' : ''}`;
      Object.assign(caja.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      // Un control apagado (el Master con candado) no recibe toques: los recibe su cuadro.
      if (c.el.disabled) { caja.style.pointerEvents = 'auto'; caja.onpointerdown = () => elegir(c); }
      if (msg) {
        const chip = document.createElement('span');
        chip.textContent = etiqueta(msg);
        caja.append(chip);
      }
      return caja;
    }));
    const t = banner.querySelector('.mcTexto');
    t.textContent = elegido
      ? `Mueve una tecla o perilla para «${buscar(elegido)?.nombre || '…'}»`
      : 'Toca un control naranja';
    banner.querySelector('.mcQuitar').hidden = !(elegido && mensajeDe(elegido));
  }

  function crearPantalla() {
    capa = document.createElement('div');
    capa.id = 'mcCapa';
    banner = document.createElement('div');
    banner.id = 'mcBanner';
    const texto = document.createElement('span');
    texto.className = 'mcTexto';
    const quitar = document.createElement('button');
    quitar.className = 'tecla mcQuitar';
    quitar.textContent = 'Quitar';
    quitar.hidden = true;
    quitar.onclick = quitarAsignacion;
    const listo = document.createElement('button');
    listo.className = 'tecla activo mcListo';
    listo.textContent = 'Guardar configuración MIDI';
    listo.onclick = () => alternar(false);
    banner.append(texto, quitar, listo);
    document.body.append(capa, banner);
  }

  function quitarAsignacion() {
    const msg = elegido && mensajeDe(elegido);
    if (!msg) return;
    delete mapa[msg];
    guardar();
    aviso('Asignación quitada', 1800);
    pintar();
  }

  function elegir(c) {
    elegido = elegido === c.clave ? null : c.clave;
    pintar();
  }

  // Toda pulsación sobre un control naranja lo elige en vez de usarlo.
  const bloquear = (e) => {
    if (!activo || e.target.closest('#mcBanner, #bControlador, #bAjustes, #menuAjustes')) return;
    const c = candidatos().find((x) => x.el.contains(e.target));
    if (!c) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'click') elegir(c);
  };
  const EVENTOS = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'dblclick'];
  const teclas = (e) => {
    if (!activo || document.querySelector('dialog[open]')) return;      // en la ventana, las teclas son de ella
    if (e.key === 'Escape') { e.preventDefault(); alternar(false); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && elegido) { e.preventDefault(); quitarAsignacion(); }
  };

  function alternar(valor = !activo) {
    if (valor === activo) return;
    activo = valor;
    elegido = null;
    document.querySelector('#bControlador')?.classList.toggle('activo', activo);
    document.body.classList.toggle('mapeandoControlador', activo);
    if (activo) {
      if (!capa) crearPantalla();
      capa.hidden = banner.hidden = false;
      for (const t of EVENTOS) document.addEventListener(t, bloquear, true);
      document.addEventListener('keydown', teclas, true);
      addEventListener('resize', pintar);
      addEventListener('scroll', pintar, true);       // al deslizar la mezcla, los cuadros se mueven con ella
      reloj = setInterval(pintar, 400);
      pintar();
    } else {
      for (const t of EVENTOS) document.removeEventListener(t, bloquear, true);
      document.removeEventListener('keydown', teclas, true);
      removeEventListener('resize', pintar);
      removeEventListener('scroll', pintar, true);
      clearInterval(reloj);
      if (capa) capa.hidden = banner.hidden = true;
      guardar();
      aviso('Configuración MIDI guardada', 2500);
    }
  }

  // ---------- Ajustes MIDI: hasta qué volumen llega cada fader asignado ----------
  let ventana = null;
  const nodo = (tag, props, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };
  function nombreDe(clave) {
    const [, tipo, id] = /^(\w+):(.*)$/s.exec(clave);
    if (tipo === 'seccion') return `Sección ${id}`;
    if (tipo === 'cancion') return `Canción ${id}`;
    if (id === 'master') return 'Master';
    if (id === 'faderPad') return 'Pad';
    if (esVolumen(clave)) return id.replace(/^Volumen /, '').replace(/\.(wav|mp3|m4a|ogg|flac|aiff?)$/i, '');
    const e = document.getElementById(id);                 // los botones fijos se guardan por su id: se muestra su nombre
    return (e && (e.getAttribute('aria-label') || e.title || e.textContent).trim()) || id;
  }
  function ajustes() {
    if (ventana) return;
    elegido = null;
    const nuevos = {};
    const cerrar = () => { ventana?.remove(); ventana = null; };
    const lista = nodo('div', { className: 'mcLista' }), nota = nodo('p', { className: 'nota' });
    const guardarTodo = nodo('button', { className: 'tecla activo', type: 'button', textContent: 'Guardar seteo MIDI', onclick: () => {
      Object.assign(topes, nuevos);
      cerrar();
      alternar(false);                                     // guarda las asignaciones y los máximos, y termina
    } });
    function filaDe([msg, clave]) {
      const nombre = nombreDe(clave);
      const fila = nodo('div', { className: 'mcFila' }, nodo('span', { className: 'mcNombre', textContent: nombre, title: nombre }), nodo('small', { textContent: etiqueta(msg) }));
      fila.dataset.msg = msg;
      if (esVolumen(clave)) {
        const vol = nodo('input', { type: 'range', min: 0, max: TOPE, step: 1, title: 'Volumen máximo: arrastra para cambiarlo · doble toque = 0 dB' });
        vol.setAttribute('aria-label', `Volumen máximo de ${nombre}`);
        vol.value = nuevos[clave] ??= topeDe(clave);
        fila.append(nodo('label', { className: 'cajaVol' }, vol, nodo('output', {})));
        pintarNivelDaw(vol);
        arrastrarNivel(vol);
        vol.oninput = () => { nuevos[clave] = Number(vol.value); pintarNivelDaw(vol); };
      } else fila.append(nodo('i', { className: 'mcSinTope' }));
      const quitar = nodo('button', { className: 'mcBorrar', type: 'button', textContent: '✕', title: 'Borrar esta asignación', onclick: () => {
        delete mapa[msg];
        delete nuevos[clave];
        guardar();
        aviso(`«${nombre}» ya no tiene MIDI asignado`, 2500);
        llenar();
      } });
      quitar.setAttribute('aria-label', `Borrar la asignación de ${nombre}`);
      fila.append(quitar);
      return fila;
    }
    function llenar() {
      const todas = Object.entries(mapa);
      const orden = [...todas.filter(([, k]) => esVolumen(k)), ...todas.filter(([, k]) => !esVolumen(k))];   // primero los faders
      lista.replaceChildren(...(orden.length ? [nodo('div', { className: 'mcFila mcTitulos' }, nodo('span', { className: 'mcNombre', textContent: 'Control' }), nodo('small', { textContent: 'MIDI' }), nodo('i', { className: 'mcSinTope', textContent: 'Máximo' }), nodo('i', { className: 'mcBorrar' }))] : []), ...orden.map(filaDe));
      nota.textContent = 'Todavía no hay nada asignado. Toca un control naranja y mueve o aprieta algo en tu controlador.';
      nota.hidden = !!orden.length;
      guardarTodo.hidden = !orden.length;
    }
    llenar();
    ventana = nodo('dialog', { id: 'dAjustesMidi' },
      nodo('button', { className: 'cerrar', type: 'button', ariaLabel: 'Cerrar', textContent: '✕', onclick: () => ventana.close() }),
      nodo('h3', { textContent: 'Ajustes MIDI' }), nota, lista, guardarTodo);
    ventana.addEventListener('close', cerrar);              // con ✕ los máximos quedan como estaban
    document.body.append(ventana);
    ventana.showModal();
  }

  // ---------- Lo que llega del controlador ----------
  // Devuelve true si el mensaje era para el mapa, para que nada más lo use.
  function mensaje(estado, d1, d2) {
    const tipo = estado & 0xf0;
    if (tipo !== 0x90 && tipo !== 0xb0 && tipo !== 0xc0) return false;
    if (tipo === 0x90 && d2 === 0) return false;           // soltar una tecla
    const clave = `${estado}:${d1}`;
    if (activo) {
      if (ventana) {                                       // mover un fader del controlador muestra cuál es en la lista
        for (const f of ventana.querySelectorAll('.mcFila[data-msg]')) f.classList.toggle('esta', f.dataset.msg === clave);
        ventana.querySelector('.mcFila.esta')?.scrollIntoView({ block: 'nearest' });
        return true;
      }
      if (!elegido) return true;
      for (const k of Object.keys(mapa)) if (k === clave || mapa[k] === elegido) delete mapa[k];
      mapa[clave] = elegido;
      guardar();
      aviso(`Asignado: ${buscar(elegido)?.nombre || 'control'} ← ${etiqueta(clave)}`, 2500);
      elegido = null;
      pintar();
      return true;
    }
    const destino = mapa[clave];
    if (!destino) return false;
    const c = buscar(destino);
    if (!c) return true;                                   // ese control no está en esta pantalla
    if (c.tipo === 'rango') {
      if (tipo !== 0xb0) return true;
      const min = Number(c.el.min) || 0, max = esVolumen(destino) ? topeDe(destino) : Number(c.el.max) || 1;
      c.el.value = String(min + (d2 / 127) * (max - min));
      c.el.dispatchEvent(new Event('input', { bubbles: true }));
      c.el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    if (tipo === 0xb0) {                                   // una perilla como botón: actúa al pasar de la mitad
      const antes = anterior[clave] ?? 0;
      anterior[clave] = d2;
      if (!(d2 >= 64 && antes < 64)) return true;
    }
    c.el.click();
    return true;
  }

  return { alternar, ajustes, mensaje, activo: () => activo };
}
