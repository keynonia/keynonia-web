// Archivos MIDI: leerlos, crearlos y tenerlos a mano en carpetas del computador (como la barra lateral de Ableton).
// Las carpetas se guardan como accesos directos: los archivos se quedan donde están.
import { rejilla } from './tempo.js';

// ---------- Leer y escribir archivos .mid ----------

// Devuelve las notas en «tics» (un tic = 1/ppq de negra), cada una con su canal (1 a 16).
export function analizarMidi(buffer) {
  const v = new DataView(buffer);
  let p = 0;
  const texto = (n) => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(v.getUint8(p++)); return s; };
  if (v.byteLength < 14 || texto(4) !== 'MThd') throw new Error('no parece un archivo MIDI');
  const largo = v.getUint32(p); p += 4;
  const pistas = v.getUint16(p + 2);
  const division = v.getUint16(p + 4);
  p += largo;
  if (division & 0x8000) throw new Error('este archivo MIDI cuenta el tiempo en cuadros y no se puede usar');
  const notas = [];
  let nombre = '';
  for (let k = 0; k < pistas && p + 8 <= v.byteLength; k++) {
    const marca = texto(4);
    const fin = Math.min(v.byteLength, p + 4 + v.getUint32(p));
    p += 4;
    if (marca !== 'MTrk') { p = fin; continue; }
    let tic = 0, estado = 0;
    const abiertas = new Map();
    const numero = () => { let n = 0, b; do { b = v.getUint8(p++); n = (n << 7) | (b & 0x7f); } while (b & 0x80 && p < fin); return n; };
    const cerrar = (canal, nota) => {
      const lista = abiertas.get(canal * 128 + nota);
      const abierta = lista?.shift();
      if (abierta) notas.push({ nota, vel: abierta.vel, canal: canal + 1, tic: abierta.tic, dur: Math.max(1, tic - abierta.tic) });
    };
    while (p < fin) {
      tic += numero();
      let b = v.getUint8(p);
      if (b === 0xff) {
        const tipo = v.getUint8(p + 1);
        p += 2;
        const n = numero();
        if (tipo === 0x03 && !nombre) { for (let i = 0; i < n; i++) nombre += String.fromCharCode(v.getUint8(p + i)); nombre = nombre.trim(); }
        p += n;
        if (tipo === 0x2f) break;
        continue;
      }
      if (b === 0xf0 || b === 0xf7) { p++; p += numero(); continue; }
      if (b & 0x80) { estado = b; p++; } else b = estado;   // sin byte de estado: repite el anterior
      const orden = estado & 0xf0, canal = estado & 0x0f;
      const datos = orden === 0xc0 || orden === 0xd0 ? 1 : 2;
      const d1 = v.getUint8(p), d2 = datos === 2 ? v.getUint8(p + 1) : 0;
      p += datos;
      if (orden === 0x90 && d2 > 0) {
        const clave = canal * 128 + d1;
        if (!abiertas.has(clave)) abiertas.set(clave, []);
        abiertas.get(clave).push({ tic, vel: d2 });
      } else if (orden === 0x80 || orden === 0x90) cerrar(canal, d1);
    }
    // Notas que nunca se apagaron: quedan cortas.
    for (const [clave, lista] of abiertas) for (const a of lista) notas.push({ nota: clave % 128, vel: a.vel, canal: Math.floor(clave / 128) + 1, tic: a.tic, dur: division / 8 });
    p = fin;
  }
  notas.sort((a, b) => a.tic - b.tic || a.nota - b.nota);
  return { ppq: division, notas, nombre };
}

// Pistas MIDI de una canción a partir del archivo, puestas desde el segundo t y siguiendo el tempo de la canción.
// Si el archivo usa varios canales, sale una pista por canal.
export function pistasDeMidi(midi, cancion, t, nombre, salida = '') {
  const r = rejilla(cancion);
  const base = r.pulsoDe(t);
  const canales = [...new Set(midi.notas.map((n) => n.canal))].sort((a, b) => a - b);
  return canales.map((canal) => ({
    nombre: canales.length > 1 ? `${nombre} (canal ${canal})` : nombre,
    salida, canal, mute: false, deArchivo: true,
    notas: midi.notas.filter((n) => n.canal === canal).map((n) => {
      const a = r.tiempoDe(base + n.tic / midi.ppq);
      return { nota: n.nota, vel: n.vel, t: a, dur: r.tiempoDe(base + (n.tic + n.dur) / midi.ppq) - a };
    }),
  }));
}

// Un archivo MIDI con una sola nota (un «comando», como los de EasyWorship).
export function escribirMidi({ nota, canal = 1, vel = 100, nombre = '' }) {
  const ppq = 480, dur = 120;
  const t = [];
  const pon = (...b) => t.push(...b);
  if (nombre) { const bytes = [...new TextEncoder().encode(nombre)]; pon(0, 0xff, 0x03, bytes.length, ...bytes); }
  pon(0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20);                 // 120 bpm
  pon(0, 0x90 | (canal - 1), nota, vel);
  pon(...numeroVariable(dur), 0x80 | (canal - 1), nota, 0);
  pon(0, 0xff, 0x2f, 0);
  const cabeza = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, ppq >> 8, ppq & 0xff];
  const largo = t.length;
  return new Uint8Array([...cabeza, 0x4d, 0x54, 0x72, 0x6b, (largo >>> 24) & 255, (largo >>> 16) & 255, (largo >>> 8) & 255, largo & 255, ...t]);
}
function numeroVariable(n) {
  const b = [n & 0x7f];
  while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80);
  return b;
}

const NOMBRES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
export const nombreDeNota = (n) => `${NOMBRES[n % 12]}${Math.floor(n / 12) - 1}`;

// ---------- Bibliotecas de comandos dentro de un proyecto de Ableton (.als) ----------
// EasyWorship entrega sus comandos como un proyecto de Ableton: cada clip es un comando de una nota
// (por ejemplo «Next Schedule», o «Slide #12» = la nota 16 con velocidad 12). Aquí se leen todos los clips, de la
// vista Sesión o del Arreglo, y se agrupan por pista. Es solo lectura: no se toca el proyecto.
export async function comandosDeAls(archivo) {
  const texto = await new Response(archivo.stream().pipeThrough(new DecompressionStream('gzip'))).text();
  const doc = new DOMParser().parseFromString(texto, 'application/xml');
  const valor = (nodo, ruta) => nodo.querySelector(ruta)?.getAttribute('Value');
  const grupos = [];
  for (const pista of doc.querySelectorAll('LiveSet > Tracks > MidiTrack')) {
    const nombre = valor(pista, ':scope > Name > UserName') || valor(pista, ':scope > Name > EffectiveName') || 'MIDI';
    const vistos = new Set(), comandos = [];
    for (const clip of pista.querySelectorAll('MidiClip')) {
      const notas = [];
      for (const kt of clip.querySelectorAll('Notes > KeyTracks > KeyTrack')) {
        const nota = Number(valor(kt, ':scope > MidiKey'));
        for (const n of kt.querySelectorAll('Notes > MidiNoteEvent')) {
          if (n.getAttribute('IsEnabled') === 'false' || !Number.isFinite(nota)) continue;
          notas.push({ nota, vel: Math.max(1, Math.min(127, Math.round(Number(n.getAttribute('Velocity')) || 100))), pulso: Number(n.getAttribute('Time')) || 0, dur: Number(n.getAttribute('Duration')) || 0 });
        }
      }
      if (!notas.length) continue;
      const nombreClip = valor(clip, ':scope > Name') || `Nota ${notas[0].nota}`;
      const clave = `${nombreClip}|${notas.map((n) => `${n.nota}:${n.vel}:${n.pulso}`).join()}`;
      if (vistos.has(clave)) continue;   // los clips repetidos se muestran una sola vez
      vistos.add(clave);
      comandos.push({ nombre: nombreClip, notas });
    }
    if (comandos.length) grupos.push({ nombre, comandos });
  }
  return grupos;
}

// Las notas de un comando puestas en la canción desde el segundo t. Un comando suele durar 0: se deja un instante.
export function notasDeComando(comando, cancion, t) {
  const r = rejilla(cancion), base = r.pulsoDe(t);
  return comando.notas.map((n) => {
    const a = r.tiempoDe(base + n.pulso);
    return { nota: n.nota, vel: n.vel, t: a, dur: Math.max(0.1, r.tiempoDe(base + n.pulso + n.dur) - a) };
  });
}

// ---------- Carpetas guardadas (accesos directos) ----------

export const hayCarpetas = () => typeof window.showDirectoryPicker === 'function';
const bd = () => new Promise((listo, falla) => {
  const a = indexedDB.open('keynonia-midi-carpetas', 1);
  a.onupgradeneeded = () => a.result.createObjectStore('carpetas', { keyPath: 'id' });
  a.onsuccess = () => listo(a.result);
  a.onerror = () => falla(a.error);
});
const pedido = (r) => new Promise((listo, falla) => { r.onsuccess = () => listo(r.result); r.onerror = () => falla(r.error); });

export async function carpetas() {
  const db = await bd();
  return (await pedido(db.transaction('carpetas').objectStore('carpetas').getAll())).sort((a, b) => a.id - b.id);
}
export async function agregarCarpeta() {
  const handle = await window.showDirectoryPicker({ id: 'km-midi', mode: 'readwrite' });
  for (const c of await carpetas()) if (await c.handle.isSameEntry(handle).catch(() => false)) return c;
  const db = await bd();
  const c = { id: Date.now(), nombre: handle.name, handle };
  await pedido(db.transaction('carpetas', 'readwrite').objectStore('carpetas').put(c));
  return c;
}
export async function quitarCarpeta(id) {
  const db = await bd();
  await pedido(db.transaction('carpetas', 'readwrite').objectStore('carpetas').delete(id));
}

// ¿Se puede leer (o escribir) en esa carpeta? Si pasó un tiempo, el navegador pide permiso otra vez.
export async function permiso(handle, escribir = false, pedir = false) {
  const modo = { mode: escribir ? 'readwrite' : 'read' };
  if ((await handle.queryPermission?.(modo)) === 'granted') return true;
  return pedir ? (await handle.requestPermission?.(modo)) === 'granted' : false;
}

// Archivos .mid de una carpeta y de sus subcarpetas (hasta 4 niveles), ordenados por nombre.
export async function listar(dir, nivel = 0) {
  const salida = [];
  for await (const h of dir.values()) {
    if (h.kind === 'directory') {
      if (nivel < 4 && !h.name.startsWith('.') && !/^backup$/i.test(h.name)) {
        const hijos = await listar(h, nivel + 1);
        if (hijos.length) salida.push({ tipo: 'carpeta', nombre: h.name, hijos });
      }
    } else if (/\.midi?$/i.test(h.name)) salida.push({ tipo: 'midi', nombre: h.name, handle: h });
    else if (/\.als$/i.test(h.name)) salida.push({ tipo: 'als', nombre: h.name, handle: h });
  }
  return salida.sort((a, b) => (a.tipo === b.tipo ? a.nombre.localeCompare(b.nombre, 'es', { numeric: true }) : a.tipo === 'carpeta' ? -1 : 1));
}

export async function leerArchivo(handle) {
  const midi = analizarMidi(await (await handle.getFile()).arrayBuffer());
  return midi;
}

export async function guardarArchivo(dir, nombre, bytes) {
  const limpio = nombre.replace(/[\\/:*?"<>|]/g, '').trim() || 'Comando';
  const archivo = await dir.getFileHandle(/\.midi?$/i.test(limpio) ? limpio : `${limpio}.mid`, { create: true });
  const w = await archivo.createWritable();
  await w.write(bytes);
  await w.close();
  return archivo;
}

// ---------- La lista de carpetas y archivos (barra lateral y ventana) ----------

// Arrastre con el puntero (mouse, dedo o lápiz): quien muestra el destino se engancha aquí.
export const puente = { mover: null, soltar: null };
let sinClicHasta = 0;
export const arrastrando = { archivo: null };   // el archivo que se está arrastrando

// opciones: { alElegir(archivo), arrastrable, fuente (para pruebas) }
export function pintarBiblioteca(caja, { alElegir, arrastrable = false, fuente = { carpetas, permiso, listar, agregar: agregarCarpeta, quitar: quitarCarpeta }, alCambiar = () => {} } = {}) {
  const el = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };
  const fila = (item, etiqueta, grupo = '') => {
    const b = el('button', { className: 'bibArchivo', title: etiqueta, onclick: () => { if (performance.now() > sinClicHasta) alElegir?.(item); } }, el('span', { textContent: '♪' }), el('span', { textContent: etiqueta }));
    b.dataset.texto = `${grupo} ${etiqueta}`.toLowerCase();
    if (arrastrable) {
      b.onpointerdown = (e) => {
        if (e.button > 0) return;
        const x0 = e.clientX, y0 = e.clientY;
        let fantasma = null;
        const mover = (ev) => {
          if (!fantasma) {
            if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
            arrastrando.archivo = item;
            fantasma = el('div', { className: 'bibFantasma', textContent: etiqueta });
            document.body.append(fantasma);
          }
          ev.preventDefault();
          fantasma.style.transform = `translate(${ev.clientX + 12}px, ${ev.clientY + 8}px)`;
          puente.mover?.(ev.clientX, ev.clientY);
        };
        const fin = (ev) => {
          document.removeEventListener('pointermove', mover);
          document.removeEventListener('pointerup', fin);
          document.removeEventListener('pointercancel', fin);
          if (!fantasma) return;
          fantasma.remove();
          sinClicHasta = performance.now() + 350;
          if (ev.type === 'pointerup') puente.soltar?.(ev.clientX, ev.clientY, item);
          puente.mover?.(null);
          arrastrando.archivo = null;
        };
        document.addEventListener('pointermove', mover);
        document.addEventListener('pointerup', fin);
        document.addEventListener('pointercancel', fin);
      };
    }
    return b;
  };
  const arbol = (items, nivel = 0) => items.map((x) => {
    if (x.tipo === 'als') {
      const d = el('details', { className: 'bibCarpeta' }, el('summary', { textContent: `${x.nombre.replace(/\.als$/i, '')} · comandos` }));
      d.dataset.als = '1';
      d.cargar = async () => {
        if (d.dataset.listo) return;
        d.dataset.listo = '1';
        const aviso = el('p', { className: 'nota', textContent: 'Leyendo…' });
        d.append(aviso);
        try {
          const grupos = await comandosDeAls(await x.handle.getFile());
          aviso.remove();
          if (!grupos.length) d.append(el('p', { className: 'nota', textContent: 'Este proyecto no tiene comandos MIDI.' }));
          for (const g of grupos) {
            const dg = el('details', { className: 'bibCarpeta' }, el('summary', { textContent: `${g.nombre} (${g.comandos.length})` }));
            dg.append(...g.comandos.map((c) => fila({ comando: c, grupo: g.nombre, nombre: c.nombre }, c.nombre, g.nombre)));
            d.append(dg);
          }
        } catch { aviso.textContent = 'No se pudo leer este proyecto.'; }
      };
      d.ontoggle = () => { if (d.open) d.cargar(); };
      return d;
    }
    if (x.tipo === 'carpeta') {
      const d = el('details', { className: 'bibCarpeta', open: nivel < 1 }, el('summary', { textContent: x.nombre }));
      d.append(...arbol(x.hijos, nivel + 1));
      return d;
    }
    return fila(x, x.nombre.replace(/\.midi?$/i, ''));
  });

  // Buscar entre todos los archivos y comandos (abre y lee los proyectos .als para poder buscar dentro).
  async function buscar(texto) {
    const q = texto.trim().toLowerCase();
    if (q) await Promise.all([...caja.querySelectorAll('details[data-als]')].map((d) => d.cargar()));
    for (const b of caja.querySelectorAll('.bibArchivo')) b.hidden = !!q && !b.dataset.texto.includes(q);
    const hojas = [...caja.querySelectorAll('details.bibCarpeta')].reverse();   // de adentro hacia afuera
    for (const d of hojas) {
      if (d.classList.contains('raiz')) continue;
      const hay = !!d.querySelector('.bibArchivo:not([hidden])');
      d.hidden = !!q && !hay;
      if (q && hay) d.open = true;
    }
  }

  async function pintar() {
    const lista = await fuente.carpetas().catch(() => []);
    const cabeza = el('div', { className: 'bibCabeza' }, el('b', { textContent: 'Carpetas MIDI' }),
      el('button', { className: 'bibMas', title: 'Agregar una carpeta', ariaLabel: 'Agregar una carpeta', textContent: '+', onclick: async () => {
        try { await fuente.agregar(); alCambiar(); await pintar(); } catch (e) { if (e?.name !== 'AbortError') alert(`No se pudo agregar la carpeta: ${e.message}`); }
      } }));
    const buscador = el('input', { className: 'bibBuscar', type: 'search', placeholder: 'Buscar…', ariaLabel: 'Buscar archivos', oninput: (e) => buscar(e.target.value) });
    const cuerpo = [];
    if (!hayCarpetas() && fuente.carpetas === carpetas) cuerpo.push(el('p', { className: 'nota', textContent: 'Para usar carpetas abre la herramienta en Chrome o Edge.' }));
    else if (!lista.length) cuerpo.push(el('p', { className: 'nota', textContent: 'Toca + y elige una carpeta con tus archivos MIDI.' }));
    for (const c of lista) {
      const quitar = el('button', { className: 'bibQuitar', title: 'Quitar acceso directo (no borra nada)', ariaLabel: `Quitar ${c.nombre}`, textContent: '✕', onclick: async (e) => { e.preventDefault(); await fuente.quitar(c.id); alCambiar(); pintar(); } });
      const d = el('details', { className: 'bibCarpeta raiz', open: true }, el('summary', {}, el('span', { textContent: c.nombre }), quitar));
      if (await fuente.permiso(c.handle)) {
        try {
          const items = await fuente.listar(c.handle);
          d.append(...(items.length ? arbol(items) : [el('p', { className: 'nota', textContent: 'No hay archivos MIDI aquí.' })]));
        } catch { d.append(el('p', { className: 'nota', textContent: 'No se pudo leer la carpeta.' })); }
      } else {
        d.append(el('button', { className: 'tecla activo', textContent: 'Dar acceso a esta carpeta', onclick: async () => { if (await fuente.permiso(c.handle, false, true)) pintar(); } }));
      }
      cuerpo.push(d);
    }
    caja.replaceChildren(cabeza, ...(lista.length ? [buscador] : []), ...cuerpo);
  }
  return { pintar };
}
