// Mapa MIDI del Set List: marcas en la línea de tiempo que mandan MIDI al llegar a ese punto.
// Tipos de marca: Nota, Control o Programa (un archivo o comando de tus carpetas, que ya trae su propia nota).
// Cada marca vive dentro de una pista MIDI de la canción (la misma que se ve en el DAW), con su salida y su canal.
import { estaApagada } from './estructura.js';
const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };

const NOTAS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const OCTAVAS = Array.from({ length: 11 }, (_, i) => i - 2);   // -2 … 8, como en Ableton (60 = C3)
export const nombreMidi = (n) => `${NOTAS[n % 12]}${Math.floor(n / 12) - 2}`;
const TIPOS = { nota: 'Nota', cc: 'Control', programa: 'Programa' };

export function crearMapaMidi({ cancion, largo, aqui, imantar, midi, motor, guardar, aviso, biblioteca, leerArchivo, notasDeComando }) {
  let activo = false;
  let edicion = null;          // { pista, cue, t }
  let elegido = null;          // el programa escogido: { nombre, comando?, canal?, existente? }
  let ultimaPista = null;
  let marcadas = null;         // la canción cuyas marcas están dibujadas
  const capa = $('#mapaMarcas');
  const dialogo = $('#mapaPop');
  let ancla = null;
  const campo = (id) => $(`#${id}`);
  const tipo = () => campo('mmTipo').value;

  campo('mmCanal').append(...Array.from({ length: 16 }, (_, i) => el('option', { value: i + 1, textContent: `Canal ${i + 1}` })));
  campo('mmNota').append(...NOTAS.map((n, i) => el('option', { value: i, textContent: n })));
  campo('mmOct').append(...OCTAVAS.map((o) => el('option', { value: o, textContent: o })));

  const numero = () => {
    if (tipo() === 'nota') return Math.max(0, Math.min(127, (Number(campo('mmOct').value) + 2) * 12 + Number(campo('mmNota').value)));
    return Math.max(0, Math.min(127, Math.round(Number(campo('mmNum').value) || 0)));
  };
  const ponerNumero = (n) => {
    campo('mmNota').value = String(n % 12);
    campo('mmOct').value = String(Math.floor(n / 12) - 2);
    campo('mmNum').value = n;
    campo('mmValorTxt').textContent = nombreMidi(n);
    for (const s of [campo('mmNota'), campo('mmOct')]) s.selectedOptions[0]?.scrollIntoView({ block: 'nearest' });
  };

  // Según el tipo de marca cambian los campos que se ven.
  function verTipo() {
    const t = tipo();
    campo('mmProg').hidden = t !== 'programa';
    campo('mmCanalCaja').hidden = t === 'programa';          // el archivo ya trae su nota y su canal
    cerrarLado();
    campo('mmRuedas').hidden = t !== 'nota';
    campo('mmNumCaja').hidden = t !== 'cc';
    campo('mmVelCaja').hidden = t === 'programa';
    campo('mmVelRotulo').textContent = t === 'cc' ? 'Valor' : 'Velocidad';
    if (t === 'cc') campo('mmNumRotulo').textContent = 'Número de control';
    if (t !== 'programa') ponerNumero(numero());
    else verElegido();
  }
  campo('mmTipo').onchange = () => { verTipo(); if (tipo() === 'programa' && !elegido) { abrirLado(campo('mmArchivo'), campo('mmBibCaja')); bib.pintar(); } alinear(); };
  for (const id of ['mmNota', 'mmOct']) campo(id).onchange = () => { campo('mmNum').value = numero(); campo('mmValorTxt').textContent = nombreMidi(numero()); };
  campo('mmValorFila').onclick = () => { abrirLado(campo('mmValorFila'), campo('mmRuedasCaja')); ponerNumero(numero()); };

  // Salidas: las conocidas y la que ya tenía la pista aunque hoy no esté conectada.
  function llenarSalidas(actual = '') {
    const s = campo('mmSalida');
    s.replaceChildren(el('option', { value: '', textContent: 'Sin salida' }),
      ...midi.salidas().map((n) => el('option', { value: n, textContent: n })));
    if (!midi.salidas().length) s.append(el('option', { value: '*buscar', textContent: 'Buscar puertos MIDI…' }));
    if (actual && ![...s.options].some((o) => o.value === actual)) s.append(el('option', { value: actual, textContent: `⚠ ${actual} (no conectada)` }));
    s.value = actual || '';
  }
  campo('mmSalida').onchange = async () => {
    if (campo('mmSalida').value !== '*buscar') return;
    await midi.activar();
    llenarSalidas(midi.activas()[0] || '');
  };

  function llenarPistas(elegida) {
    const c = cancion();
    const p = campo('mmPista');
    p.replaceChildren(...(c.midi || []).map((m, i) => (estaApagada(m) ? null : el('option', { value: i, textContent: m.nombre }))).filter(Boolean),
      el('option', { value: '*nueva', textContent: '＋ Crear pista MIDI' }));
    p.value = elegida >= 0 ? String(elegida) : '*nueva';
    verPista();
  }
  function verPista() {
    const c = cancion(), v = campo('mmPista').value;
    const nueva = v === '*nueva';
    campo('mmNombreCaja').hidden = !nueva;
    alinear();
    const m = nueva ? null : c.midi[Number(v)];
    llenarSalidas(m ? m.salida : midi.activas()[0] || '');
    campo('mmCanal').value = m ? m.canal || 1 : campo('mmCanal').value || 1;
    campo('mmAviso').hidden = nueva;
  }
  campo('mmPista').onchange = verPista;

  // ---- Programa: un archivo o comando de las carpetas ----
  function verElegido() {
    campo('mmElegidoNombre').textContent = elegido ? elegido.nombre : 'Elegir…';
    if (elegido) cerrarLado();
    alinear();
  }
  async function usarElegido(item) {
    let notas;
    let canal = null;
    if (item.comando) notas = item.comando.notas;
    else {
      try {
        const m = await leerArchivo(item.handle);
        notas = m.notas.map((n) => ({ nota: n.nota, vel: n.vel, pulso: n.tic / m.ppq, dur: n.dur / m.ppq }));
        canal = m.notas[0]?.canal ?? null;
      } catch (e) { return aviso(`No se pudo leer: ${e.message}`, 5000); }
    }
    if (!notas.length) return aviso('Ese archivo no tiene notas', 4000);
    const nombre = (item.nombre || '').replace(/\.midi?$/i, '');
    elegido = { nombre, comando: { nombre, notas }, canal };
    if (!campo('mmDesc').value.trim()) campo('mmDesc').value = nombre;
    // Un comando de un proyecto (como «Goto Slide» de EasyWorship) ya sabe a qué pista va: se elige sola, o se propone crearla.
    if (item.grupo) {
      const lista = cancion().midi || [];
      const i = lista.findIndex((m) => !estaApagada(m) && m.nombre.trim().toLowerCase() === item.grupo.trim().toLowerCase());
      campo('mmPista').value = i >= 0 ? String(i) : '*nueva';
      verPista();
      if (i < 0) campo('mmNombre').value = item.grupo;
    }
    verElegido();
  }
  const bib = biblioteca($('#mmBibCaja'), { arrastrable: false, alElegir: usarElegido });
  campo('mmArchivo').onclick = () => { abrirLado(campo('mmArchivo'), campo('mmBibCaja')); bib.pintar(); };

  // Lo que se despliega sale hacia el lado, junto a la fila que lo abrió (nunca hacia abajo).
  const lado = el('div', { id: 'mpLado', hidden: true });
  document.body.append(lado);
  let ladoFila = null, ladoNodo = null;
  function posLado() {
    if (lado.hidden || !ladoFila) return;
    const p = dialogo.getBoundingClientRect(), f = ladoFila.getBoundingClientRect(), w = lado.offsetWidth, h = lado.offsetHeight;
    const derecha = p.right + 8 + w <= window.innerWidth - 8;
    lado.style.left = `${derecha ? p.right + 8 : Math.max(8, p.left - 8 - w)}px`;
    lado.style.top = `${Math.max(8, Math.min(window.innerHeight - h - 8, f.top - 6))}px`;
  }
  function cerrarLado() {
    if (ladoNodo) { ladoNodo.hidden = true; ladoNodo._casa?.append(ladoNodo); }
    ladoNodo = ladoFila = null;
    lado.hidden = true;
    lado.replaceChildren();
  }
  function abrirLado(fila, nodo) {
    const mismo = ladoNodo === nodo;
    cerrarLado();
    if (mismo) return;                 // tocar otra vez la misma fila lo cierra
    nodo._casa ??= nodo.parentElement;
    nodo.hidden = false;
    lado.append(nodo);
    ladoFila = fila; ladoNodo = nodo;
    lado.hidden = false;
    posLado();
  }
  // Las listas con flechita (tipo, pista, salida, canal) abren sus opciones al lado.
  function menuLista(sel) {
    if (ladoNodo && ladoNodo._sel === sel) return cerrarLado();   // tocar otra vez la misma fila la cierra
    const opciones = [...sel.options].map((o) => el('button', { type: 'button', className: o.value === sel.value ? 'mpOpcion actual' : 'mpOpcion', textContent: o.textContent,
      onclick: () => { cerrarLado(); sel.value = o.value; sel.dispatchEvent(new Event('change')); } }));
    const caja = el('div', { className: 'mpOpciones' }, ...opciones);
    caja._sel = sel;
    abrirLado(sel.closest('.mpFila'), caja);
  }
  for (const id of ['mmTipo', 'mmPista', 'mmSalida', 'mmCanal']) {
    const sel = campo(id);
    // Toda la fila abre la lista al lado; el desplegable del navegador no se usa nunca.
    sel.closest('.mpFila').addEventListener('click', (e) => { e.preventDefault(); menuLista(sel); });
    sel.addEventListener('mousedown', (e) => e.preventDefault());
    sel.addEventListener('keydown', (e) => { if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); menuLista(sel); } });
  }

  // La ventanita se abre junto a lo que se está editando, con una flechita que lo señala.
  function alinear() {
    if (dialogo.hidden || !ancla) return;
    const r = ancla.getBoundingClientRect(), ancho = dialogo.offsetWidth, alto = dialogo.offsetHeight;
    const derecha = r.right + 16 + ancho <= window.innerWidth - 8;
    const izquierda = r.left - 16 - ancho >= 8;
    const lado = derecha || !izquierda ? 'der' : 'izq';
    let left = lado === 'der' ? r.right + 14 : r.left - 14 - ancho;
    left = Math.max(8, Math.min(window.innerWidth - ancho - 8, left));
    const top = Math.max(8, Math.min(window.innerHeight - alto - 8, r.top + r.height / 2 - 36));
    dialogo.style.left = `${left}px`;
    dialogo.style.top = `${top}px`;
    dialogo.dataset.lado = lado;
    posLado();
    campo('mpFlecha').style.top = `${Math.max(16, Math.min(alto - 28, r.top + r.height / 2 - top - 6))}px`;
  }
  function cerrar() {
    cerrarLado();
    dialogo.hidden = true;
    ancla?.classList.remove('abierta');
    ancla = null;
  }
  document.addEventListener('pointerdown', (e) => {
    if (dialogo.hidden || dialogo.contains(e.target) || lado.contains(e.target) || e.target.closest('.mapaMarca, #mapaMas')) return;
    cerrar();
  }, true);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dialogo.hidden) cerrar(); });
  window.addEventListener('resize', alinear);

  async function abrir(t, existente = null, desde = null) {
    const c = cancion();
    if (!c) return aviso('Primero abre una canción');
    midi.activar().then(() => { if (!dialogo.hidden) llenarSalidas(campo('mmSalida').value); });
    const pista = existente ? existente.pista : null;
    const cue = existente ? existente.cue : null;
    edicion = { pista, cue, t: cue ? cue.t : t };
    const lista = c.midi || [];
    const indice = pista ? lista.indexOf(pista) : ultimaPista && lista.includes(ultimaPista) && !estaApagada(ultimaPista) ? lista.indexOf(ultimaPista) : lista.findIndex((m) => !estaApagada(m));
    campo('mmCanal').value = '1';
    llenarPistas(indice);
    campo('mmNombre').value = '';
    const t0 = cue?.origen === 'programa' ? 'programa' : cue?.tipo || 'nota';
    campo('mmTipo').value = t0;
    campo('mmVel').value = cue && t0 !== 'programa' ? cue.vel : 100;
    campo('mmDesc').value = cue?.desc || '';
    campo('mmNum').value = cue && t0 === 'cc' ? cue.nota : 0;
    campo('mmNota').value = '0'; campo('mmOct').value = '3';
    elegido = t0 === 'programa' ? { nombre: cue.desc || nombreMidi(cue.nota), existente: true } : null;
    verTipo();
    if (t0 !== 'programa') ponerNumero(cue ? cue.nota : 60);
    campo('mmTitulo').textContent = cue ? 'Editar mapa MIDI' : 'Nueva marca MIDI';
    cerrarLado();
    campo('mmEliminar').hidden = campo('mmAqui').hidden = !cue;
    campo('mmPosicion').textContent = `En ${edicion.t.toFixed(2)} s`;
    ancla?.classList.remove('abierta');
    ancla = desde;
    ancla?.classList.add('abierta');
    dialogo.hidden = false;
    alinear();
    if (t0 === 'programa' && !elegido) { abrirLado(campo('mmArchivo'), campo('mmBibCaja')); bib.pintar(); }
  }

  // Las notas que se guardan: una marca simple, o todas las notas del archivo elegido.
  function notasNuevas() {
    const t = tipo(), desc = campo('mmDesc').value.trim();
    const base = { t: edicion.t, dur: 0.1, ...(desc ? { desc } : {}) };
    if (t === 'programa') {
      if (elegido.existente) return [{ ...edicion.cue, ...base, desc: desc || edicion.cue.desc }];
      const c = cancion();
      return notasDeComando(elegido.comando, c, edicion.t).map((n) => ({ ...n, origen: 'programa', ...(desc ? { desc } : {}) }));
    }
    return [{ ...base, nota: numero(), vel: Math.max(t === 'cc' ? 0 : 1, Math.min(127, Math.round(Number(campo('mmVel').value) || 0))), ...(t === 'cc' ? { tipo: 'cc' } : {}) }];
  }

  async function guardarMarca() {
    if (tipo() === 'programa' && !elegido) return aviso('Elige un archivo de tus carpetas', 3500);
    const c = cancion();
    const nueva = campo('mmPista').value === '*nueva';
    const salida = campo('mmSalida').value === '*buscar' ? '' : campo('mmSalida').value;
    const canal = tipo() === 'programa' ? (nueva ? elegido.canal || 1 : c.midi[Number(campo('mmPista').value)].canal || 1) : Number(campo('mmCanal').value) || 1;
    let pista;
    if (nueva) {
      pista = { nombre: campo('mmNombre').value.trim() || 'Mapa MIDI', salida, canal, mute: false, notas: [] };
      c.midi = [...(c.midi || []), pista];
    } else {
      pista = c.midi[Number(campo('mmPista').value)];
      pista.salida = salida;
      if (tipo() !== 'programa') pista.canal = canal;
    }
    const nuevas = notasNuevas();
    if (edicion.cue && edicion.pista) {
      edicion.pista.notas = edicion.pista.notas.filter((n) => n !== edicion.cue);
      if (!edicion.pista.notas.length && edicion.pista !== pista) c.midi = c.midi.filter((m) => m !== edicion.pista);
    }
    pista.notas = [...pista.notas, ...nuevas].sort((a, b) => a.t - b.t);
    ultimaPista = pista;
    motor.silenciarMidi();
    cerrar();
    await guardar();
    reconstruir();
    aviso('Marca MIDI guardada', 2200);
  }
  async function eliminarMarca() {
    const c = cancion();
    const { pista, cue } = edicion;
    pista.notas = pista.notas.filter((n) => n !== cue);
    if (!pista.notas.length) c.midi = c.midi.filter((m) => m !== pista);
    motor.silenciarMidi();
    cerrar();
    await guardar();
    reconstruir();
    aviso('Marca MIDI eliminada', 2200);
  }

  async function probar() {
    if (!(await midi.activar())) return aviso('No se pudo usar MIDI en este navegador (usa Chrome y permite el acceso)', 6000);
    const salida = campo('mmSalida').value;
    if (!salida || salida === '*buscar' || !midi.salidaActiva(salida)) return aviso('Elige una salida MIDI activa para probar', 5000);
    if (tipo() === 'programa' && !elegido) return aviso('Elige un archivo de tus carpetas', 3500);
    const c = cancion();
    const nueva = campo('mmPista').value === '*nueva';
    const canal = tipo() === 'programa' ? (nueva ? elegido.canal || 1 : c.midi[Number(campo('mmPista').value)].canal || 1) : Number(campo('mmCanal').value) || 1;
    const ahora = motor.ctx.currentTime + 0.05;
    for (const n of notasNuevas()) {
      const cuando = ahora + (n.t - edicion.t);
      if (n.tipo === 'cc') midi.control(salida, canal, n.nota, n.vel, cuando);
      else { midi.nota(salida, canal, n.nota, n.vel, cuando); midi.apagar(salida, canal, n.nota, cuando + Math.max(0.15, n.dur)); }
    }
    aviso(`Enviado a ${salida}`, 2000);
  }

  campo('mmGuardar').onclick = guardarMarca;
  campo('mmEliminar').onclick = eliminarMarca;
  campo('mmProbar').onclick = probar;
  campo('mmCancelar').onclick = cerrar;
  campo('mmAqui').onclick = () => { edicion.t = imantar(aqui()); campo('mmPosicion').textContent = `En ${edicion.t.toFixed(2)} s`; };

  // ---- Marcas en la línea de tiempo ----
  function reconstruir() {
    const c = cancion();
    marcadas = c;
    capa.replaceChildren();
    if (!c) return;
    for (const pista of c.midi || []) {
      if (estaApagada(pista)) continue;     // una pista desactivada no se trabaja aquí
      for (const cue of pista.notas) {
        const clase = cue.origen === 'programa' ? 'programa' : cue.tipo || 'nota';
        const texto = clase === 'cc' ? `Control ${cue.nota} = ${cue.vel}` : `${nombreMidi(cue.nota)} · ${cue.vel}`;
        const b = el('button', { className: 'mapaMarca', title: `${pista.nombre} · ${TIPOS[clase]}: ${cue.desc || texto}`,
          ariaLabel: `Marca MIDI ${cue.desc || texto}`, onclick: (e) => { e.stopPropagation(); abrir(cue.t, { pista, cue }, e.currentTarget); } });
        b.onpointerdown = (e) => e.stopPropagation();
        b.dataset.t = cue.t;
        if (pista.color) b.style.setProperty('--col', pista.color);   // el triángulo lleva el color de su pista
        capa.append(b);
      }
    }
  }
  // Cada cuadro: las marcas siguen a la onda.
  function pintar(x0, porSegundo) {
    if (!activo) return;
    if (marcadas !== cancion()) reconstruir();
    for (const b of capa.children) b.style.left = `${Math.round(Number(b.dataset.t) * porSegundo - x0) + 1}px`;
  }

  function alternar(valor = !activo) {
    activo = valor;
    if (!activo) cerrar();
    $('#bMapaMidi').classList.toggle('activo', activo);
    $('#editor').classList.toggle('mapa', activo);
    capa.hidden = !activo;
    if (activo) reconstruir();
  }
  $('#bMapaMidi').onclick = () => alternar();
  $('#mapaMas').onclick = (e) => { e.stopPropagation(); if (!largo()) return aviso('Primero sube los audios'); abrir(imantar(aqui()), null, e.currentTarget); };

  return { alternar, pintar, activo: () => activo, reconstruir };
}
