import { rejilla, textoBpm, pulsosPorCompas, textoCompas, denDe, COMPASES, ritmosDe } from './tempo.js';
import { pegar } from './compases.js';
// Vista DAW: cada pista en una fila horizontal, como la vista de arreglo de Ableton.
import { crearSeleccion } from './seleccion.js';
import { crearDawAuto } from './dawauto.js';
import { crearAlturas } from './alturas.js';
import { crearCandado, aplicarCandado } from './candado.js';
import { colorPista, ordenarPistas, PALETA } from './colores.js';
import { opcionesSalida, opcionesSalidaMaster } from './salidas.js';
import { nombreVisible } from './grupos.js';
import { estaApagada, desactivable } from './estructura.js';
import { TOPE, CERO, aGanancia, aDeslizador, pintarPaneo } from './escala.js';
const el = (tag, props = {}, ...hijos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos);
  return n;
};
const TONOS = { bateria: 8, bajo: 275, guitarra: 38, piano: 205, teclas: 185, fondos: 165, metales: 55, loop: 320, click: 0, guia: 100 };
const picosDe = new WeakMap();

// Máximos del audio en tramos fijos; se calculan una vez por pista.
function picos(buffer) {
  if (!picosDe.has(buffer)) {
    const d = buffer.getChannelData(0);
    const porSegundo = 40;
    const lista = new Float32Array(Math.ceil(buffer.duration * porSegundo));
    const paso = buffer.sampleRate / porSegundo;
    for (let i = 0; i < lista.length; i++) {
      let max = 0;
      for (let j = Math.floor(i * paso); j < (i + 1) * paso && j < d.length; j++) max = Math.max(max, d[j]);
      lista[i] = max;
    }
    picosDe.set(buffer, { lista, porSegundo });
  }
  return picosDe.get(buffer);
}

// El volumen del DAW se llena desde la izquierda hasta la perilla.
// El volumen se ve como en Ableton: un casillero con los decibeles, que se llena según el nivel.
export const pintarNivelDaw = (vol) => {
  vol.parentElement.style.setProperty('--hasta', String(vol.value / TOPE));
  const g = aGanancia(Number(vol.value)), db = 20 * Math.log10(g);
  const texto = g <= 0 ? '-∞' : Math.abs(db) < 0.05 ? '0.0' : (db > 0 ? '+' : '') + db.toFixed(1);
  vol.nextElementSibling.textContent = texto;
  vol.setAttribute('aria-valuetext', `${texto} dB`);
};
// Se cambia arrastrando (arriba o a la derecha sube): un toque suelto no mueve el nivel. Doble toque: 0 dB.
export const arrastrarNivel = (vol) => {
  const poner = (v) => {
    const antes = vol.value;
    vol.value = v;
    if (vol.value !== antes) vol.dispatchEvent(new Event('input'));
  };
  vol.onpointerdown = (e) => {
    if (e.button || vol.disabled) return;
    e.preventDefault();
    vol.focus();
    vol.setPointerCapture(e.pointerId);
    const x = e.clientX, y = e.clientY, v0 = Number(vol.value);
    vol.onpointermove = (ev) => poner(Math.round(v0 + (ev.clientX - x - (ev.clientY - y)) / 2));
    vol.onlostpointercapture = () => {
      vol.onpointermove = vol.onlostpointercapture = null;
      if (Number(vol.value) !== v0) vol.dispatchEvent(new Event('change'));
    };
  };
  vol.ondblclick = () => { poner(CERO); vol.dispatchEvent(new Event('change')); };
};

import { arrastrando } from './midiarchivos.js';
export function crearDaw({ alRecortar, motor, cancion, secciones, guardar, sigla, colorDe, editarSeccion, nuevaSeccion, mover: alMover, compasDe, bloqueado, midi, soltarMidi, quitarPistas, alApagar, salidaParaTodas, alargarSilencio, maxSilencio = 3600 }) {
  const caja = document.querySelector('#daw');
  const scroll = document.querySelector('#dawScroll');
  const filas = document.querySelector('#dawFilas');
  const cursor = document.querySelector('#dawCursor');
  let zoom = 1;
  let ancho = 0;
  let editando = false;
  const lineas = document.querySelector('#dawLineas');
  const botonEditar = document.querySelector('#editarSec');
  const ajuste = document.querySelector('#ajuste');
  const song_ = () => cancion();
  const botonTijera = document.querySelector('#tijera');
  const botonRestaurar = document.querySelector('#restaurarCortes');
  let cortando = false;
  let clipSel = null;      // un trozo elegido: { t: pista, a, b }
  let rango = null;        // una zona elegida arrastrando: { a, b, pistas }
  let notaSel = null;      // una nota MIDI elegida: { pista, nota }
  let sinClic = 0;         // justo después de arrastrar no cuenta como clic

  const tiempoEn = (x, c) => ((x - c.getBoundingClientRect().left) / ancho) * motor.duracion;
  // En modo edición las marcas caen justo en el compás (o en el pulso).
  function ajustar(t) {
    const song = cancion();
    const r = rejilla(song), porCompas = ajuste.value === 'compas';
    const ultimo = porCompas ? r.inicioCompas(r.pulsoDe(motor.duracion - 0.01)) : Math.floor(r.pulsoDe(motor.duracion - 0.01));
    return Math.max(0, Math.min(r.tiempoDe(ultimo), porCompas ? r.cercaCompas(t) : r.cerca(t, 1)));
  }

  function arrastrable(b, s, carrilRegla) {
    b.onpointerdown = (e) => {
      if (!editando || bloqueado()) return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      const x0 = e.clientX;
      const dx = x0 - (carrilRegla.getBoundingClientRect().left + (s.t / motor.duracion) * ancho);
      let t = null;
      b.onpointermove = (ev) => {
        if (t === null && Math.abs(ev.clientX - x0) < 5) return;
        t = ajustar(tiempoEn(ev.clientX - dx, carrilRegla));
        b.style.left = `${(t / motor.duracion) * 100}%`;
      };
      b.onpointercancel = () => pintar();
      b.onpointerup = () => {
        b.onpointermove = b.onpointerup = b.onpointercancel = null;
        if (t === null) editarSeccion(s); else alMover(s, t);
      };
    };
  }

  // Un cambio de compás en modo edición: se arrastra (cae en la línea de compás, o en un pulso si queda entre medio)
  // y, tocado sin arrastrar, abre un cuadro para cambiar su compás o eliminarlo.
  let menuCompas = null;
  const cerrarMenuCompas = () => { menuCompas?.remove(); menuCompas = null; };
  function abrirMenuCompas(m, b) {
    cerrarMenuCompas();
    const caja_ = b.getBoundingClientRect();
    const lista = el('select', { ariaLabel: 'Compás', className: 'selCompas' }, ...COMPASES.map((v) => el('option', { value: v, textContent: v })));
    lista.value = `${m.num}/${m.den}`;
    if (lista.value !== `${m.num}/${m.den}`) lista.prepend(el('option', { value: `${m.num}/${m.den}`, textContent: `${m.num}/${m.den}` })), lista.value = `${m.num}/${m.den}`;
    lista.onchange = () => { const [n, dd] = lista.value.split('/').map(Number); compasDe.cambiar(m, n, dd); cerrarMenuCompas(); pintar(); };
    const quitar = el('button', { className: 'tecla', type: 'button', textContent: 'Eliminar', onclick: () => { compasDe.quitar(m); cerrarMenuCompas(); pintar(); } });
    // Ritmo del clic solo de este compás (hasta el cambio siguiente); «Automático» usa el de la canción.
    const ritmo = el('select', { ariaLabel: 'Ritmo clic', className: 'selCompas' }, ...ritmosDe(m.num).map((n) => el('option', { value: n, textContent: n === 1 ? 'Automático' : `${n} pulsos` })));
    ritmo.value = ritmosDe(m.num).includes(m.ritmo) ? m.ritmo : 1;
    ritmo.onchange = () => { compasDe.ritmo(m, Number(ritmo.value)); cerrarMenuCompas(); pintar(); };
    menuCompas = el('div', { className: 'menuCompasDaw' }, el('b', { textContent: 'Cambio de compás' }), lista, el('b', { textContent: 'Ritmo clic' }), ritmo, quitar);
    document.body.append(menuCompas);
    menuCompas.style.left = `${Math.max(8, Math.min(innerWidth - menuCompas.offsetWidth - 8, caja_.left + caja_.width / 2 - menuCompas.offsetWidth / 2))}px`;
    menuCompas.style.top = `${caja_.bottom + 6}px`;
    setTimeout(() => document.addEventListener('pointerdown', function fuera(e) {
      if (menuCompas && !menuCompas.contains(e.target)) { cerrarMenuCompas(); document.removeEventListener('pointerdown', fuera, true); }
      else if (!menuCompas) document.removeEventListener('pointerdown', fuera, true);
    }, true));
  }
  function arrastrableCompas(b, m, carrilRegla) {
    b.onpointerdown = (e) => {
      if (!editando || bloqueado()) return;
      e.preventDefault();
      cerrarMenuCompas();
      b.setPointerCapture(e.pointerId);
      const x0 = e.clientX;
      const dx = x0 - (carrilRegla.getBoundingClientRect().left + (m.t / motor.duracion) * ancho);
      let t = null;
      b.onpointermove = (ev) => {
        if (t === null && Math.abs(ev.clientX - x0) < 5) return;
        const dur = motor.duracion;
        t = Math.max(0.05, Math.min(pegar(rejilla(cancion()), Math.max(0, tiempoEn(ev.clientX - dx, carrilRegla))), Math.max(0.05, dur - 0.05)));
        b.style.left = `${(t / dur) * 100}%`;
        b.classList.add('arrastrando');
      };
      b.onpointercancel = () => pintar();
      b.onpointerup = () => {
        b.onpointermove = b.onpointerup = b.onpointercancel = null;
        if (t === null) abrirMenuCompas(m, b); else { compasDe.mover(m, t); pintar(); }
      };
    };
  }

  function carril(clase = 'carril') {
    const c = el('div', { className: clase });
    c.style.width = `${ancho}px`;
    c.onclick = (e) => {
      if (performance.now() < sinClic) return;
      if (e.target.closest('button') || !motor.duracion || e.shiftKey || e.ctrlKey || e.metaKey) return;
      if (clipSel || rango) { clipSel = null; rango = null; marcarSeleccion(); }
      motor.ir(((e.clientX - c.getBoundingClientRect().left) / ancho) * motor.duracion);
    };
    return c;
  }

  function lienzo(alto, dibujar) {
    const c = el('canvas', { width: Math.min(Math.round(ancho), 12000), height: alto });
    dibujar(c.getContext('2d'), c.width, alto);
    return c;
  }

  function regla(song, dur) {
    const carrilRegla = carril();
    const r = rejilla(song), porCompas = pulsosPorCompas(song);
    const compas = (60 / (song.bpm || 120)) * porCompas;
    const cada = Math.max(1, Math.ceil(40 / ((compas / dur) * ancho)));
    for (let i = 0, p = 0; r.tiempoDe(p) < dur; i++, p = r.siguienteCompas(p)) {
      if (i % cada) continue;
      const n = el('span', { className: 'compas', textContent: i + 1 });
      n.style.left = `${(r.tiempoDe(p) / dur) * 100}%`;
      carrilRegla.append(n);
    }
    // Los cambios de compás de la canción, arriba de las marcas de sección: el de partida y cada cambio.
    const cambios = [...(song.compases || [])].sort((p, q) => p.t - q.t);
    if (cambios.length) {
      for (const m of [{ t: 0, num: song.compas || 4, den: denDe(song), id: 'inicio' }, ...cambios]) {
        const b = el('button', { className: 'cambioCompas', title: `Compás ${m.num}/${m.den}`, onclick: () => { if (!editando) motor.ir(m.t); } }, el('i'), el('small', { textContent: `${m.num}/${m.den}` }));
        if (m.id !== 'inicio') arrastrableCompas(b, m, carrilRegla); else b.classList.add('inicio');
        b.style.left = `${(m.t / dur) * 100}%`;
        carrilRegla.append(b);
      }
    }
    for (const s of secciones()) {
      const b = el('button', { className: 'locator', textContent: editando || ancho > 1400 ? s.name : sigla(s.name), title: s.name,
        onclick: () => { if (!editando) motor.pedirSeccion(s.id); } });
      arrastrable(b, s, carrilRegla);
      b.style.cssText = `left:${(s.t / dur) * 100}%;--c:${colorDe(s.name)}`;
      b.dataset.id = s.id;
      carrilRegla.append(b);
    }
    if (editando) {
      carrilRegla.onclick = (e) => {
        if (!e.target.closest('button')) nuevaSeccion(ajustar(tiempoEn(e.clientX, carrilRegla)));
      };
    }
    return el('div', { className: `fila regla${cambios.length ? ' conCompases' : ''}` }, carrilRegla, el('div', { className: 'cabeza' }, el('small', { textContent: `${textoBpm(song.bpm)} BPM${song.tempos ? ' (cambia)' : ''} · ${textoCompas(song)}` })));
  }

  // Botón de encendido: una pista apagada no suena ni se puede trabajar (en el Set List tampoco aparecen sus marcas MIDI).
  const encenderBtn = (pista) => el('button', { className: estaApagada(pista) ? 'encender' : desactivable(pista) ? 'encender on' : 'encender on fija', textContent: '⏻',
    title: !desactivable(pista) ? 'Interna de Keynonia: siempre activa' : pista.apagada ? 'Activar pista' : 'Desactivar pista',
    ariaLabel: `${pista.apagada ? 'Activar' : 'Desactivar'} pista ${pista.nombre || pista.name}`,
    onclick: (e) => {
      e.stopPropagation();
      if (!desactivable(pista)) {   // interna: siempre activa; si quedó guardada como apagada, se limpia
        if (pista.apagada) { delete pista.apagada; guardar(); alApagar?.(); pintar(); }
        return;
      }
      const valor = !pista.apagada;
      for (const p of seleccion.objetivos(pista)) { if (valor) p.apagada = true; else delete p.apagada; }
      motor.silenciarMidi();
      motor.aplicarMezcla();
      guardar();
      alApagar?.();
      pintar();
    } });
  // ---------- Color de las pistas MIDI ----------
  // 14 columnas por 5 filas, como el cuadro de colores de Ableton: 13 tonos y una columna de grises.
  const COLORES = (() => {
    const tonos = [350, 25, 42, 58, 75, 125, 155, 175, 195, 220, 250, 285, 320];
    const filas = [[75, 72], [95, 55], [60, 62], [45, 48], [50, 32]];
    const gris = [96, 76, 60, 42, 26];
    const hex = (h, s, l) => {
      s /= 100; l /= 100;
      const a = s * Math.min(l, 1 - l);
      const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); };
      return "#" + f(0) + f(8) + f(4);
    };
    return filas.map(([s, l], i) => [...tonos.map((h) => hex(h, s, l)), hex(0, 0, gris[i])]);
  })();
  let paleta = null;
  const cerrarPaleta = () => { paleta?.remove(); paleta = null; document.removeEventListener("pointerdown", fueraPaleta, true); document.removeEventListener("keydown", tecPaleta, true); };
  const fueraPaleta = (e) => { if (paleta && !paleta.contains(e.target) && !e.target.closest(".colorPista")) cerrarPaleta(); };
  const tecPaleta = (e) => { if (e.key === "Escape") cerrarPaleta(); };
  function abrirPaleta(pista, desde) {
    const igual = paleta?.dataset.de === desde;
    cerrarPaleta();
    if (igual) return;
    paleta = el("div", { id: "dawColores", role: "dialog", ariaLabel: "Color de la pista" });
    paleta.dataset.de = desde;
    for (const fila of COLORES) for (const hex of fila) {
      const b = el("button", { className: pista.color === hex ? "muestra actual" : "muestra", title: hex, ariaLabel: "Color " + hex, onclick: () => {
        for (const p of seleccion.objetivos(pista)) if (p.notas) p.color = hex;
        guardar();
        alApagar?.();
        cerrarPaleta();
        pintar();
      } });
      b.style.background = hex;
      paleta.append(b);
    }
    document.body.append(paleta);
    const r = document.querySelector("[data-color-de=\"" + desde + "\"]")?.getBoundingClientRect();
    const w = paleta.offsetWidth, h = paleta.offsetHeight;
    const x = Math.max(6, Math.min((r?.left ?? 20), innerWidth - w - 6));
    const y = Math.max(6, Math.min((r?.bottom ?? 40) + 6, innerHeight - h - 6));
    Object.assign(paleta.style, { left: x + "px", top: y + "px" });
    document.addEventListener("pointerdown", fueraPaleta, true);
    document.addEventListener("keydown", tecPaleta, true);
  }
  const colorBtn = (pista) => {
    const id = pista.nombre || pista.name;
    const b = el("button", { className: "colorPista", title: "Color de la pista", ariaLabel: "Color de la pista " + id, onclick: (e) => { e.stopPropagation(); abrirPaleta(pista, id); } }, el("i"));
    b.dataset.colorDe = id;
    b.querySelector("i").style.background = pista.color || PALETA.celeste;
    return b;
  };
  const quitarBtn = (pista) => el('button', { className: 'quitarPista', textContent: '✕', title: 'Quitar esta pista', ariaLabel: `Quitar pista ${pista.nombre || pista.name}`,
    onclick: (e) => { e.stopPropagation(); pedirQuitar(seleccion.tiene(pista) ? orden.filter((p) => seleccion.tiene(p)) : [pista]); } });
  async function pedirQuitar(lista) {
    if (!lista.length || !quitarPistas) return;
    const nombres = lista.map((p) => `«${p.nombre || nombreVisible(p)}»`).join(', ');
    if (!window.confirm(`¿Quitar ${lista.length === 1 ? 'la pista' : 'las pistas'} ${nombres} de esta canción?`)) return;
    seleccion.limpiar();
    notaSel = null;
    await quitarPistas(lista);
  }

  const seleccion = crearSeleccion();
  let orden = [];          // pistas en el mismo orden que las filas
  let deQuien = null;      // canción a la que pertenece la selección
  const marcar = () => {
    for (const f of filas.querySelectorAll('.fila:not(.regla)')) f.classList.toggle('elegida', seleccion.tiene(orden[f.dataset.i]));
  };
  function elegible(fila, pista) {
    fila.dataset.i = orden.indexOf(pista);
    fila.addEventListener('click', (e) => {
      if (performance.now() < sinClic || e.target.closest('button, input, select')) return;
      seleccion.clic(pista, orden, e);
      marcar();
    });
    return fila;
  }
  window.addEventListener('keydown', (e) => {
    if (caja.hidden || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const borrar = e.key === 'Delete' || e.key === 'Backspace' || e.key === 'Supr';
    if (e.key === 'Escape') { seleccion.limpiar(); marcar(); clipSel = null; rango = null; notaSel = null; marcarSeleccion(); pintar(); }
    else if (borrar && notaSel) {
      e.preventDefault();
      const { pista, nota } = notaSel;
      notaSel = null;
      pista.notas = pista.notas.filter((n) => n !== nota);
      motor.silenciarMidi();
      (pista.notas.length ? Promise.resolve() : quitarPistas?.([pista]) ?? Promise.resolve()).then(() => guardar()).then(pintar);
    }
    else if (borrar && (clipSel || rango)) { e.preventDefault(); suprimir(); }
    else if (borrar && orden.some((p) => seleccion.tiene(p))) { e.preventDefault(); pedirQuitar(orden.filter((p) => seleccion.tiene(p))); }
  });

  const largoDe = (p) => motor.pistas[cancion().tracks.indexOf(p)]?.completo.duration ?? motor.duracion;
  // Saca de una lista de trozos la zona [a, b]: lo que queda a los lados sigue existiendo.
  const sacar = (lista, a, b) => lista.flatMap((x) => {
    if (b <= x.a || a >= x.b) return [x];
    return [...(a > x.a + 0.01 ? [{ a: x.a, b: a }] : []), ...(b < x.b - 0.01 ? [{ a: b, b: x.b }] : [])];
  });
  async function aplicarListas(pistas, listas) {
    pistas.forEach((p, k) => {
      if (p.silencio) return;               // la pista de silencio no se corta: solo se estira
      const l = [...listas[k]].sort((x, y) => x.a - y.a);
      if (l.length === 1 && l[0].a <= 0.001 && l[0].b >= largoDe(p) - 0.001) delete p.clips; else p.clips = l;
    });
    clipSel = null;
    rango = null;
    await guardar();
    await alRecortar();
    pintar();
  }
  // Suprimir: el trozo elegido, o la zona marcada en las pistas que abarca.
  function suprimir() {
    if (clipSel) {
      const { t, a, b } = clipSel;
      return aplicarListas([t], [(t.clips || [{ a: 0, b: largoDe(t) }]).filter((x) => !(Math.abs(x.a - a) < 1e-6 && Math.abs(x.b - b) < 1e-6))]);
    }
    const { a, b, pistas } = rango;
    return aplicarListas(pistas, pistas.map((p) => sacar(p.clips || [{ a: 0, b: largoDe(p) }], a, b)));
  }
  function marcarSeleccion() {
    for (const c of filas.querySelectorAll('.recorte')) {
      const i = c._info;
      c.classList.toggle('elegido', !!clipSel && !!i && i.t === clipSel.t && Math.abs(i.a - clipSel.a) < 1e-6 && Math.abs(i.b - clipSel.b) < 1e-6);
    }
    for (const z of filas.querySelectorAll('.zona')) z.remove();
    if (!rango) return;
    for (const f of filas.querySelectorAll('.fila.audio')) {
      if (!rango.pistas.includes(orden[f.dataset.i])) continue;
      const z = el('div', { className: 'zona' });
      z.style.left = `${(rango.a / motor.duracion) * ancho}px`;
      z.style.width = `${((rango.b - rango.a) / motor.duracion) * ancho}px`;
      f.querySelector('.carril').append(z);
    }
  }
  const ajustarA = (seg) => {
    const song = cancion();
    const r = rejilla(song);
    return Math.max(0, Math.min(motor.duracion, !ajuste.hidden && ajuste.value === 'compas' ? r.cercaCompas(seg) : r.cerca(seg, 1)));
  };
  // Arrastrar sobre las pistas marca una zona (varias pistas si el arrastre baja o sube).
  filas.addEventListener('pointerdown', (e) => {
    if (cortando || e.button !== 0 || !e.target.closest('.fila.audio .carril') || e.target.closest('.asa, button')) return;
    const ref = filas.querySelector('.fila.audio .carril');
    const x0 = e.clientX, y0 = e.clientY;
    let activo = false;
    const mover = (ev) => {
      if (!activo && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      activo = true;
      const a = ajustarA(tiempoEn(Math.min(x0, ev.clientX), ref)), b = ajustarA(tiempoEn(Math.max(x0, ev.clientX), ref));
      const y1 = Math.min(y0, ev.clientY), y2 = Math.max(y0, ev.clientY);
      let pistas = [...filas.querySelectorAll('.fila.audio')].filter((f) => {
        const r = f.getBoundingClientRect();
        return r.bottom > y1 && r.top < y2;
      }).map((f) => orden[f.dataset.i]);
      if (pistas.length === 1 && seleccion.tiene(pistas[0])) pistas = orden.filter((p) => p.id && seleccion.tiene(p));
      clipSel = null;
      rango = b - a > 0.02 ? { a, b, pistas } : null;
      marcarSeleccion();
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      if (activo) sinClic = performance.now() + 250;
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
  });
  const conectadaApagada = (n) => midi.salidas().includes(n) && !midi.salidaActiva(n);

  // El nombre va en su propio cuadro, del color de la pista; los controles quedan en el cuadro de al lado.
  // Las pistas achicadas quedan en una fila delgada; se recuerda en este equipo.
  const plegadas = new Set(JSON.parse(localStorage.getItem('km-plegadas') || '[]'));
  const clavePlegada = (p) => p.id || p.nombre;
  const alturas = crearAlturas({ filas, alCambiar: () => auto.pintar() });
  const plegar = (pista) => {
    const si = !plegadas.has(clavePlegada(pista));
    for (const p of seleccion.objetivos(pista)) plegadas[si ? 'add' : 'delete'](clavePlegada(p));
    localStorage.setItem('km-plegadas', JSON.stringify([...plegadas]));
    for (const f of filas.querySelectorAll('.fila:not(.regla)')) f.classList.toggle('plegada', plegadas.has(clavePlegada(orden[f.dataset.i])));
    for (const f of filas.querySelectorAll('.fila:not(.regla)')) alturas.aplicar(f);
    auto.pintar();   // la línea se ajusta al nuevo alto
  };
  const cuadroNombre = (pista, nombre, color, ayuda = nombre) => {
    const flecha = el('button', { className: 'plegar', title: 'Achicar o agrandar la pista', ariaLabel: `Achicar o agrandar ${nombre}`,
      onclick: (e) => { e.stopPropagation(); plegar(pista); } });
    const c = el('div', { className: 'nombrePista', title: ayuda }, flecha, el('span', { textContent: nombre }));
    c.style.setProperty('--c', color);
    return c;
  };

  // El Master, al final: volumen (L y R si sale en estéreo) y salida. No se apaga, ni se calla, ni va en solo.
  const nivelMaster = () => motor.valorAuto('master', 'vol') ?? aDeslizador(motor.volBase ?? 1);
  const ladosMaster = () => (motor.nombreSalida('').startsWith('m') ? [['', null]] : [['L', 'l'], ['R', 'r']]);
  function pintarMaster() {
    for (const vol of filas.querySelectorAll('.filaMaster input.vol')) {
      const lado = vol.dataset.lado;
      const g = aGanancia(nivelMaster()) * (lado ? motor.lados[lado] : 1);
      const v = String(Math.round(aDeslizador(g)));
      if (vol.value !== v || !vol.nextElementSibling.textContent) { vol.value = v; pintarNivelDaw(vol); }
    }
  }
  function filaMaster() {
    const pista = carril();
    const cajas = ladosMaster().map(([letra, lado]) => {
      const vol = el('input', { type: 'range', className: 'vol', min: 0, max: TOPE, step: 1, ariaLabel: `Volumen Master ${letra}`.trim(), title: 'Volumen: arrastra · doble toque = 0 dB' });
      if (lado) vol.dataset.lado = lado;
      const cajaVol = el('label', { className: 'cajaVol' }, vol, el('output'));
      arrastrarNivel(vol);
      vol.oninput = () => {
        pintarNivelDaw(vol);
        // El fader Master del Set List queda en el lado más fuerte; la diferencia entre L y R se guarda aparte.
        const base = motor.volBase ?? 1;
        const efectivo = { l: base * motor.lados.l, r: base * motor.lados.r };
        const g = aGanancia(Number(vol.value));
        if (lado) efectivo[lado] = g; else efectivo.l = efectivo.r = g;
        const mayor = Math.max(efectivo.l, efectivo.r);
        motor.lados = mayor > 0 ? { l: efectivo.l / mayor, r: efectivo.r / mayor } : { l: 1, r: 1 };
        motor.pausarAuto('master', 'vol');
        motor.volumenGeneral(mayor);
        motor.aplicarLados();
        const fader = document.querySelector('#master');
        fader.value = aDeslizador(mayor);
      };
      return el('div', { className: 'ladoMaster' }, ...(letra ? [el('small', { textContent: letra })] : []), cajaVol);
    });
    const salida = el('select', { ariaLabel: 'Salida del Master', title: 'Por dónde sale el Master' },
      ...opcionesSalidaMaster(motor.salidas).map(([v, texto]) => el('option', { value: v, textContent: texto })));
    salida.value = [...salida.options].some((o) => o.value === motor.salidaMaster) ? motor.salidaMaster : '';
    salida.onchange = () => {
      motor.lados = { l: 1, r: 1 };
      motor.elegirSalidaMaster(salida.value);
      motor.aplicarLados();
      pintar();
    };
    const nombre = el('div', { className: 'nombrePista' }, el('span', { textContent: 'Master' }));
    nombre.style.setProperty('--c', PALETA.gris);
    return el('div', { className: 'filaMaster' }, pista,
      el('div', { className: 'cabeza' }, nombre, el('div', { className: 'controles' },
        crearCandado(), el('div', { className: 'ladosMaster' }, ...cajas), el('div', {}, salida))));
  }

  // Borde derecho de un proyecto MIDI: se estira hasta donde se quiera que dure. Si se llega al borde de la pantalla, sigue creciendo solo.
  function asaDeSilencio(t, caja, dur) {
    const texto = (s) => { const n = Math.round(s), h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60; return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(n % 60).padStart(2, '0')}`; };
    const cuanto = el('output', { className: 'duraMidi', textContent: texto(t.silencio) });
    const asa = el('div', { className: 'asa der larga', title: 'Arrastra para que dure más o menos', role: 'slider', ariaLabel: 'Duración del proyecto MIDI' });
    caja.classList.add('silencio');
    caja.append(cuanto, asa);
    asa.onclick = (e) => e.stopPropagation();
    asa.onpointerdown = (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      e.stopPropagation();
      asa.setPointerCapture(e.pointerId);
      const r = rejilla(cancion()), compas = pulsosPorCompas(cancion());
      const vista = scroll.getBoundingClientRect(), cabeza = parseFloat(getComputedStyle(document.querySelector('#daw')).getPropertyValue('--cabeza')) || 200;
      const borde = vista.right - cabeza - 12;
      let libre = t.silencio, x = e.clientX, nuevo = null, antes = performance.now(), sigue = true;
      const poner = () => {
        libre = Math.max(1, Math.min(maxSilencio, libre));
        nuevo = Math.max(r.tiempoDe(compas), Math.min(maxSilencio, r.tiempoDe(Math.round(r.pulsoDe(libre) / compas) * compas)));   // en compases enteros
        caja.style.width = `${(nuevo / dur) * ancho}px`;
        cuanto.textContent = texto(nuevo);
      };
      const crecer = () => {
        if (!sigue) return;
        const ahora = performance.now(), pasa = x - borde;
        if (pasa > 0 && nuevo !== null) { libre += ((ahora - antes) / 1000) * Math.max(4, libre * 0.25) * Math.min(1, pasa / 120); poner(); }
        antes = ahora;
        requestAnimationFrame(crecer);
      };
      asa.onpointermove = (ev) => {
        if (nuevo === null && Math.abs(ev.clientX - e.clientX) < 3) return;
        libre += ((ev.clientX - x) / ancho) * dur;
        x = ev.clientX;
        poner();
      };
      asa.onpointerup = asa.onpointercancel = () => {
        sigue = false;
        asa.onpointermove = asa.onpointerup = asa.onpointercancel = null;
        sinClic = performance.now() + 250;
        if (nuevo !== null && Math.abs(nuevo - t.silencio) > 0.01) alargarSilencio?.(t, nuevo);
      };
      requestAnimationFrame(crecer);
    };
  }

  function filaAudio(t, buffer, dur) {
    const pista = carril();
    const color = colorPista(t);
    const total = Math.min(buffer.duration, dur);
    const px = (seg) => (seg / dur) * ancho;
    const clips = t.clips || [{ a: 0, b: total }];

    function onda(a, b, fondo) {
      const w = Math.max(1, Math.min(Math.round(px(b - a)), 12000));
      const c = el('canvas', { width: w, height: 48 });
      const g = c.getContext('2d');
      g.fillStyle = fondo;
      const { lista, porSegundo } = picos(buffer);
      const desde = a * porSegundo, largo = (b - a) * porSegundo;
      for (let x = 0; x < w; x++) {
        let max = 0;
        for (let i = Math.floor(desde + (x / w) * largo); i < desde + ((x + 1) / w) * largo && i < lista.length; i++) max = Math.max(max, lista[i]);
        const alto = Math.max(1, Math.min(1, max) * 40);
        g.fillRect(x, (48 - alto) / 2, 1, alto);
      }
      return c;
    }

    // Lo recortado se ve apagado, para saber hasta dónde se puede volver a alargar.
    const fantasma = el('div', { className: 'fantasma' }, onda(0, total, color));
    fantasma.style.width = `${px(total)}px`;
    pista.append(fantasma);

    // Largo mínimo y límites de cada borde: no se pasa del vecino ni del audio original.
    const fijar = aplicarListas;
    const porLinea = () => (!ajuste.hidden && ajuste.value === 'compas' ? pulsosPorCompas(cancion()) : 1);
    const imantar = (seg, min, max) => {
      const r = rejilla(cancion()), cada = porLinea();
      const u = (cada * 60) / r.bpmEn(seg);
      if (Math.abs(seg - min) < u / 2) return min;
      if (Math.abs(seg - max) < u / 2) return max;
      return Math.max(min, Math.min(max, r.cerca(seg, cada)));
    };

    clips.forEach((cl, i) => {
      const caja = el('div', { className: 'recorte' }, onda(cl.a, cl.b, '#111214cc'));
      caja.style.cssText = `left:${px(cl.a)}px;width:${px(cl.b - cl.a)}px;background:${color}`;
      if (i === 0) caja.append(el('span', { textContent: nombreVisible(t) }));
      caja._info = { t, a: cl.a, b: cl.b };
      if (clipSel && clipSel.t === t && Math.abs(clipSel.a - cl.a) < 1e-6 && Math.abs(clipSel.b - cl.b) < 1e-6) caja.classList.add('elegido');
      caja.onclick = (e) => {
        if (t.silencio || cortando || performance.now() < sinClic || e.target.closest('.asa, .quitar')) return;
        e.stopPropagation();
        clipSel = { t, a: cl.a, b: cl.b };
        rango = null;
        marcarSeleccion();
      };
      if (t.silencio) { pista.append(caja); return asaDeSilencio(t, caja, dur); }
      for (const lado of ['izq', 'der']) {
        const asa = el('div', { className: `asa ${lado}`, title: 'Arrastra para achicar o alargar' });
        asa.onpointerdown = (e) => {
          e.preventDefault();
          e.stopPropagation();
          asa.setPointerCapture(e.pointerId);
          const lista = clips.map((x) => ({ ...x }));
          const min = lado === 'izq' ? lista[i - 1]?.b ?? 0 : cl.a + 0.05;
          const max = lado === 'izq' ? cl.b - 0.05 : lista[i + 1]?.a ?? total;
          let nuevo = null;
          // Bajando el dedo/ratón mientras se arrastra, el movimiento es diez veces más fino y sin imán.
          const inicioY = e.clientY;
          let x = e.clientX;
          let libre = lado === 'izq' ? cl.a : cl.b;
          asa.onpointermove = (ev) => {
            const fino = ev.clientY - inicioY > 24;
            libre += ((ev.clientX - x) / ancho) * dur * (fino ? 0.1 : 1);
            x = ev.clientX;
            libre = Math.max(min, Math.min(max, libre));
            nuevo = fino ? libre : imantar(libre, min, max);
            asa.classList.toggle('fina', fino);
            const a = lado === 'izq' ? nuevo : cl.a, b = lado === 'izq' ? cl.b : nuevo;
            caja.style.left = `${px(a)}px`;
            caja.style.width = `${px(b - a)}px`;
          };
          asa.onpointerup = asa.onpointercancel = () => {
            asa.onpointermove = asa.onpointerup = asa.onpointercancel = null;
            if (nuevo === null) return;
            lista[i][lado === 'izq' ? 'a' : 'b'] = nuevo;
            fijar([t], [lista]);
          };
        };
        asa.onclick = (e) => e.stopPropagation();
        caja.append(asa);
      }
      caja.append(el('button', { className: 'quitar', textContent: '✕', title: 'Quitar este trozo', ariaLabel: `Quitar trozo de ${t.name}`,
        onclick: (e) => { e.stopPropagation(); fijar([t], [clips.filter((_, k) => k !== i)]); } }));
      pista.append(caja);
    });
    if (rango && rango.pistas.includes(t)) {
      const z = el('div', { className: 'zona' });
      z.style.left = `${px(rango.a)}px`;
      z.style.width = `${px(rango.b - rango.a)}px`;
      pista.append(z);
    }

    // Con la tijera, tocar la pista la corta en ese punto (en todas las pistas elegidas si esta lo está).
    const irA = pista.onclick;
    pista.onclick = (e) => {
      if (!cortando || e.target.closest('button, .asa')) return irA(e);
      const objetivos = seleccion.objetivos(t).filter((p) => p.id && !p.silencio);
      const listas = objetivos.map((p) => (p.clips || [{ a: 0, b: motor.pistas[cancion().tracks.indexOf(p)]?.completo.duration ?? total }]).map((x) => ({ ...x })));
      const punto = imantar(tiempoEn(e.clientX, pista), 0, Infinity);
      let hecho = false;
      listas.forEach((l) => {
        const k = l.findIndex((x) => punto > x.a + 0.03 && punto < x.b - 0.03);
        if (k >= 0) { l.splice(k, 1, { a: l[k].a, b: punto }, { a: punto, b: l[k].b }); hecho = true; }
      });
      if (hecho) fijar(objetivos, listas);
    };

    const boton = (clave, letra, titulo) => el('button', {
      className: t[clave] ? `${clave} activo` : clave, textContent: letra, title: titulo, ariaLabel: `${titulo} ${t.name}`,
      onclick: () => {
        const valor = !t[clave];
        for (const p of seleccion.objetivos(t)) if (p.id || clave === 'mute') p[clave] = valor;
        motor.silenciarMidi();
        motor.aplicarMezcla();
        guardar();
        pintar();
      },
    });
    const vol = el('input', { type: 'range', className: 'vol', min: 0, max: TOPE, step: 1, ariaLabel: `Volumen ${t.name}`, title: 'Volumen: arrastra · doble toque = 0 dB' });
    vol.value = aDeslizador(t.vol ?? 1);
    const cajaVol = el('label', { className: 'cajaVol' }, vol, el('output'));
    pintarNivelDaw(vol);
    arrastrarNivel(vol);
    vol.dataset.vol = '';
    vol.de = t;
    vol.oninput = () => {
      for (const p of seleccion.objetivos(t)) if (p.id) p.vol = aGanancia(Number(vol.value));
      for (const f of filas.querySelectorAll('.fila:not(.regla)')) {
        const otro = f.querySelector('input[data-vol]');
        if (otro) { otro.value = aDeslizador(orden[f.dataset.i].vol ?? 1); pintarNivelDaw(otro); }
      }
      motor.pausarAuto(auto.clave(t, 'vol'), 'vol');   // tocado a mano mientras suena: la línea espera a que pares
      motor.aplicarMezcla();
    };
    vol.onchange = guardar;
    const salida = el('select', { ariaLabel: `Salida de ${t.name}`, title: 'Salida de audio' },
      ...opcionesSalida(motor.salidas, motor.salidaMaster).map(([v, texto]) => el('option', { value: v, textContent: texto })));
    if (t.salida && ![...salida.options].some((o) => o.value === t.salida)) {
      salida.append(el('option', { value: t.salida, textContent: `⚠ ${t.salida.slice(1)} (no está)` }));
    }
    salida.value = t.salida || '';
    salida.onchange = () => {
      const objetivos = [...seleccion.objetivos(t)];
      for (const p of objetivos) if (p.id) p.salida = salida.value;
      motor.aplicarMezcla();
      guardar();
      pintar();
      // Clic o guía: se pregunta si esa salida vale para todas las canciones.
      salidaParaTodas?.(objetivos.map((p) => p.ch), salida.value);
    };

    const lado = (v) => (Math.abs(v) < 0.03 ? 'C' : `${v < 0 ? 'L' : 'R'}${Math.round(Math.abs(v) * 100)}`);
    const pan = el('input', { type: 'range', className: 'pan', min: -1, max: 1, step: 0.05, ariaLabel: `Paneo ${t.name}`, title: 'Paneo (doble clic: centro)' });
    pan.value = t.pan || 0;
    pan.dataset.pan = '';
    pintarPaneo(pan);
    const cuanto = el('small', { textContent: lado(t.pan || 0) });
    const panear = (v) => {
      for (const p of seleccion.objetivos(t)) if (p.id) p.pan = v;
      for (const f of filas.querySelectorAll('.fila:not(.regla)')) {
        const otro = f.querySelector('input[data-pan]');
        if (!otro) continue;
        otro.value = orden[f.dataset.i].pan || 0;
        pintarPaneo(otro);
        otro.nextSibling.textContent = lado(orden[f.dataset.i].pan || 0);
      }
      motor.aplicarMezcla();
    };
    pan.oninput = () => panear(Number(pan.value));
    pan.onchange = guardar;
    pan.addEventListener('input', () => motor.pausarAuto(auto.clave(t, 'pan'), 'pan'));
    pan.ondblclick = () => { panear(0); guardar(); };

    return elegible(el('div', { className: `fila audio${plegadas.has(clavePlegada(t)) ? ' plegada' : ''}${t.mute ? ' muda' : ''}${estaApagada(t) ? ' apagada' : ''}` }, pista,
      el('div', { className: 'cabeza' }, cuadroNombre(t, nombreVisible(t), color), el('div', { className: 'controles' },
        el('div', { className: 'titulo' }, encenderBtn(t), quitarBtn(t)),
        el('div', {}, boton('mute', 'M', 'Silenciar'), boton('solo', 'S', 'Solo'), cajaVol),
        el('div', {}, salida, pan, cuanto)))), t);
  }

  function filaMidi(m, dur) {
    const pista = carril();
    const notas = m.notas.map((n) => n.nota);
    const baja = Math.min(...notas);
    const rango = Math.max(1, Math.max(...notas) - baja);
    pista.append(lienzo(48, (g, w, h) => {
      for (const n of m.notas) {
        g.fillStyle = notaSel?.nota === n ? '#fff' : (m.color || PALETA.celeste);
        g.fillRect((n.t / dur) * w, h - 8 - ((n.nota - baja) / rango) * (h - 14), Math.max(2, (n.dur / dur) * w), notaSel?.nota === n ? 7 : 4);
      }
    }));
    // Arrastrar una nota de lado la mueve por la rejilla; un toque la elige (Supr la quita).
    pista.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || e.target.closest('button, select')) return;
      const x0 = e.clientX - pista.getBoundingClientRect().left;
      let cerca = null, dist = 8;
      for (const n of m.notas) {
        const d = Math.abs((n.t / dur) * ancho + 2 - x0);
        if (d < dist) { dist = d; cerca = n; }
      }
      if (!cerca) return;
      e.stopPropagation();
      const t0 = cerca.t, xIni = e.clientX;
      let nuevo = t0, movio = false;
      const mueve = (ev) => {
        if (!movio && Math.abs(ev.clientX - xIni) < 4) return;
        movio = true;
        nuevo = ajustarFino(t0 + ((ev.clientX - xIni) / ancho) * motor.duracion);
        verDestino(nuevo);
      };
      const fin = async () => {
        document.removeEventListener('pointermove', mueve);
        document.removeEventListener('pointerup', fin);
        verDestino(null);
        sinClic = performance.now() + 250;
        if (movio) {
          cerca.t = nuevo;
          m.notas.sort((a, b) => a.t - b.t);
          motor.silenciarMidi();
          await guardar();
        } else notaSel = { pista: m, nota: cerca };
        pintar();
      };
      document.addEventListener('pointermove', mueve);
      document.addEventListener('pointerup', fin);
    }, true);
    const activas = midi.activas();
    // La salida guardada se muestra aunque ahora no esté disponible, para no perderla.
    const actualEnLista = activas.find((n) => n.toLowerCase() === (m.salida || '').toLowerCase());
    const salida = el('select', { ariaLabel: `Salida de ${m.nombre}`, title: 'Salida MIDI' },
      el('option', { value: '', textContent: 'Sin salida' }));
    salida.append(...midi.salidas().map((n) => el('option', { value: n, textContent: n })));
    // Sin permiso todavía no se conocen los puertos del computador.
    if (!midi.salidas().length) salida.append(el('option', { value: '*buscar', textContent: 'Buscar puertos MIDI…' }));
    // La pista de Keynonia sin salida propia sale por el puerto «keynonia»: se muestra así.
    const deKeynonia = !desactivable(m) && !m.salida ? midi.salidas().find((n) => /ke[yi]non[ií]a/i.test(n)) : null;
    const conectada = deKeynonia || midi.salidas().find((n) => n.toLowerCase() === (m.salida || '').toLowerCase());
    if (m.salida && !conectada) salida.append(el('option', { value: m.salida, textContent: `⚠ ${m.salida} (no conectada)` }));
    salida.value = conectada || m.salida || '';
    if (m.salida && conectada && !actualEnLista) salida.classList.add('apagada');
    salida.onchange = async () => {
      if (salida.value === '*buscar') { await midi.activar(); return pintar(); }
      motor.silenciarMidi();
      for (const p of seleccion.objetivos(m)) if (p.notas) p.salida = salida.value;
      if (conectadaApagada(m.salida)) midi.alternarSalida(m.salida);
      guardar();
      pintar();
    };
    const canal = el('select', { ariaLabel: `Canal de ${m.nombre}`, title: 'Canal MIDI', className: 'canal-midi' },
      ...Array.from({ length: 16 }, (_, i) => el('option', { value: i + 1, textContent: `Ch ${i + 1}` })));
    canal.value = m.canal || 1;
    canal.onchange = () => {
      motor.silenciarMidi();
      for (const p of seleccion.objetivos(m)) if (p.notas) p.canal = Number(canal.value);
      guardar();
      pintar();
    };
    const mudo = el('button', { className: m.mute ? 'mute activo' : 'mute', textContent: 'M', title: 'Silenciar', ariaLabel: `Silenciar ${m.nombre}`,
      onclick: () => {
        const valor = !m.mute;
        for (const p of seleccion.objetivos(m)) p.mute = valor;
        motor.silenciarMidi();
        motor.aplicarMezcla();
        guardar();
        pintar();
      } });
    // Entrada: un puerto que ya es salida no se puede escuchar (se oiría a sí mismo).
    const entrada = el('select', { ariaLabel: `Entrada de ${m.nombre}`, title: 'Entrada MIDI' },
      el('option', { value: '', textContent: 'Sin entrada' }));
    const disponibles = midi.entradas().filter((n) => !midi.salidaActiva(n));
    entrada.append(...disponibles.map((n) => el('option', { value: n, textContent: n })));
    if (!midi.salidas().length && !midi.entradas().length) entrada.append(el('option', { value: '*buscar', textContent: 'Buscar puertos MIDI…' }));
    if (m.entrada && !disponibles.includes(m.entrada)) entrada.append(el('option', { value: m.entrada, textContent: `⚠ ${m.entrada}` }));
    entrada.value = m.entrada || '';
    entrada.onchange = async () => {
      if (entrada.value === '*buscar') { await midi.activar(); return pintar(); }
      for (const p of seleccion.objetivos(m)) if (p.notas) p.entrada = entrada.value;
      if (m.entrada && !midi.entradaActiva(m.entrada)) midi.alternarEntrada(m.entrada);
      guardar();
      pintar();
    };
    const rotulo = (texto, clase) => el('b', { className: `rotulo-midi ${clase}`, textContent: texto });
    return elegible(el('div', { className: `fila midi${plegadas.has(clavePlegada(m)) ? ' plegada' : ''}${m.mute ? ' muda' : ''}${estaApagada(m) ? ' apagada' : ''}` }, pista,
      el('div', { className: 'cabeza' }, cuadroNombre(m, m.nombre, m.color || PALETA.celeste, `${m.nombre} · ${m.notas.length} notas`), el('div', { className: 'controles' },
        el('div', { className: 'titulo' }, encenderBtn(m), colorBtn(m), quitarBtn(m)),
        el('div', {}, rotulo('IN', 'entrada'), entrada),
        el('div', {}, rotulo('OUT', 'salida'), salida),
        el('div', {}, mudo, canal)))), m);
  }

  function pintar() {
    if (caja.hidden) return;
    const song = cancion();
    const dur = motor.duracion;
    // Mientras se carga otra canción no se dibujan pistas ajenas.
    if (!song || motor.cancion !== song || !dur) {
      filas.replaceChildren(el('p', { className: 'daw-vacio', textContent: song && song.tracks.length ? 'Cargando pistas…' : 'Esta canción no tiene pistas' }));
      lineas.replaceChildren();
      cursor.hidden = true;
      return;
    }
    const cabeza = parseFloat(getComputedStyle(caja).getPropertyValue('--cabeza')) || 200;
    ancho = Math.max(200, (scroll.clientWidth - cabeza) * zoom);
    const arriba = scroll.scrollTop;
    if (deQuien !== song) { seleccion.limpiar(); deQuien = song; }
    const pistas = ordenarPistas(song.tracks);
    orden = [...pistas, ...(song.midi || [])];
    filas.replaceChildren(regla(song, dur),
      ...pistas.map((t) => { const p = motor.pistas[song.tracks.indexOf(t)]; return filaAudio(t, p.completo || p.original, dur); }),
      ...(song.midi || []).map((m) => filaMidi(m, dur)),
      el('div', { className: 'huecoMaster' }), filaMaster());
    filas.querySelectorAll('.fila:not(.regla)').forEach((f, i) => alturas.preparar(f, clavePlegada(orden[f.dataset.i]), i ? ['arriba', 'abajo'] : ['abajo']));
    alturas.preparar(filas.querySelector('.filaMaster'), 'master', ['arriba']);
    pintarMaster();
    aplicarCandado();
    marcar();
    auto.pintar(orden);
    scroll.scrollTop = arriba;
    // Líneas de cada sección cruzando todas las pistas.
    lineas.replaceChildren(...secciones().map((s) => {
      const l = el('div');
      l.style.cssText = `left:${(s.t / dur) * ancho}px;--c:${colorDe(s.name)}`;
      return l;
    }));
    document.querySelector('#dawContenido').style.setProperty('--regla', song.compases?.length ? '78px' : '52px');
    rejilla_(song, dur);
    cursor.hidden = false;
  }

  const destino = el('div', { id: 'dawDestino', hidden: true });
  document.querySelector('#dawContenido').append(destino);
  const textoPosicion = (t) => {
    const song = cancion(), r = rejilla(song), p = r.pulsoDe(t);
    return `${r.numeroCompas(p)}.${Math.floor(p - r.inicioCompas(p) + 1e-9) + 1} · ${t.toFixed(2)} s`;
  };
  const verDestino = (t) => {
    destino.hidden = t === null;
    if (t === null) return;
    destino.style.left = `${(t / motor.duracion) * ancho}px`;
    destino.dataset.t = textoPosicion(t);
  };
  // El puntero está sobre la línea de tiempo: en qué segundo cae (ajustado a la rejilla).
  const tiempoDeVista = (x, y) => {
    const r = scroll.getBoundingClientRect();
    const c = filas.querySelector('.carril');
    if (!c || x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
    const cabeza = parseFloat(getComputedStyle(caja).getPropertyValue('--cabeza')) || 200;
    if (x > r.right - cabeza) return null;
    return ajustarFino(tiempoEn(x, c));
  };
  // Mientras se arrastra cerca del borde, la vista se desplaza sola.
  let giro = 0;
  const girar = () => { if (!giro) return; scroll.scrollLeft += giro; requestAnimationFrame(girar); };
  function destinoMidi(x, y) {
    if (x === null) { verDestino(null); giro = 0; return; }
    const r = scroll.getBoundingClientRect();
    const antes = giro;
    giro = x < r.left + 40 ? -14 : x > r.right - 240 && x < r.right ? 14 : 0;
    if (giro && !antes) requestAnimationFrame(girar);
    verDestino(tiempoDeVista(x, y));
  }
  const soltarEn = (x, y, item) => {
    const t = tiempoDeVista(x, y);
    if (t !== null) soltarMidi?.(t, item);
  };

  // Rejilla clara de fondo: compases, pulsos y, al acercar, mitades y cuartos de pulso.
  const rejillaCaja = document.querySelector('#dawRejilla');
  let pasoRejilla = 1;   // pulsos entre las líneas más finas que se ven
  // Pega un instante a la línea de rejilla más cercana de las que se ven (compás, pulso o sus divisiones).
  const ajustarFino = (t) => {
    const r = rejilla(cancion());
    const k = Math.round(r.pulsoDe(t) / pasoRejilla) * pasoRejilla;
    return Math.max(0, Math.min(r.tiempoDe(k), motor.duracion - 0.01));
  };
  function rejilla_(song, dur) {
    const r = rejilla(song), porCompas = pulsosPorCompas(song);
    const pxPulso = (ancho * (60 / (song.bpm || 120))) / dur;
    const sub = pxPulso >= 120 ? 4 : pxPulso >= 60 ? 2 : 1;
    const conPulsos = pxPulso >= 10;
    const cadaCompas = conPulsos ? 1 : Math.max(1, Math.ceil(14 / (pxPulso * porCompas)));
    const total = r.pulsoDe(dur);
    const frag = document.createDocumentFragment();
    const paso = conPulsos ? 1 / sub : porCompas * cadaCompas;
    pasoRejilla = paso;
    for (let k = 0, n = 0; n < 6000; k += paso, n++) {
      const t = r.tiempoDe(k);
      if (t >= dur) break;
      const esCompas = Math.abs(k - r.inicioCompas(k + 1e-6)) < 1e-6;
      const esPulso = Math.abs(k - Math.round(k)) < 1e-6;
      const i = el('i', { className: esCompas ? 'c' : esPulso ? 'p' : 's' });
      i.style.left = `${(t / dur) * ancho}px`;
      frag.append(i);
    }
    rejillaCaja.replaceChildren(frag);
    // El sombreado del fondo cambia cada 4 compases (más, si al alejar quedan muy angostos).
    const desde = r.tiempoDe(0);
    let bloque = ((r.tiempoDe(porCompas * 4) - desde) / dur) * ancho;
    while (bloque > 0 && bloque < 60) bloque *= 4;
    const fondo = document.querySelector('#dawContenido').style;
    fondo.setProperty('--bloque', `${bloque || 229}px`);
    fondo.setProperty('--desde', `${(desde / dur) * ancho}px`);
  }

  // Se llama en cada cuadro: mueve la línea de reproducción y la sigue si se sale de la vista.
  function mover(enSeccion) {
    if (caja.hidden || cursor.hidden || !motor.duracion) return;
    const x = (motor.posicion() / motor.duracion) * ancho;
    cursor.style.transform = `translateX(${x}px)`;
    auto.mover();
    pintarMaster();
    for (const b of filas.querySelectorAll('.locator')) {
      b.classList.toggle('activo', b.dataset.id === enSeccion);
      b.classList.toggle('cola', b.dataset.id === motor.enCola);
    }
    if (!motor.sonando || zoom === 1) return;
    const visible = ancho / zoom;
    if (x < scroll.scrollLeft || x > scroll.scrollLeft + visible - 20) scroll.scrollLeft = x - 40;
  }

  // Acercar o alejar manteniendo quieto el instante que está bajo el mouse (o el centro).
  let zoomPend = null;
  const acercar = (factor, x = null) => {
    const nuevo = Math.max(1, Math.min(64, zoom * factor));
    if (nuevo === zoom) return;
    const borde = scroll.getBoundingClientRect().left;
    const dentro = x === null ? scroll.clientWidth / 2 : x - borde;
    // Con la rueda llegan muchos pasos por segundo: se repinta una sola vez por cuadro (repintar todas las pistas bloquea la pantalla).
    if (!zoomPend) {
      zoomPend = { t: ancho ? (scroll.scrollLeft + dentro) / ancho : 0, dentro };
      const hacer = () => {
        if (!zoomPend) return;
        const { t, dentro: d } = zoomPend;
        zoomPend = null;
        pintar();
        scroll.scrollLeft = t * ancho - d;
      };
      requestAnimationFrame(hacer);
      setTimeout(hacer, 60);   // por si la pestaña está de fondo y el navegador no dibuja cuadros
    }
    zoom = nuevo;
  };
  // Ctrl (o Alt) + rueda del mouse: acerca o aleja la vista, sin agrandar la página del navegador.
  // El pellizco del panel táctil llega igual, en pasos chicos: por eso el acercamiento va según cuánto giró.
  caja.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey && !e.altKey) return;
    e.preventDefault();
    const giro = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 40 : 1);
    if (giro) acercar(1.25 ** -Math.max(-1, Math.min(1, giro / 100)), e.clientX);
  }, { passive: false });
  const auto = crearDawAuto({ caja, filas, boton: document.querySelector('#dawAuto'), cancion, motor, guardar, ajustar: (s) => ajustarFino(s), pintarNivel: pintarNivelDaw });
  botonEditar.onclick = () => {
    editando = !editando;
    botonEditar.classList.toggle('activo', editando);
    caja.classList.toggle('editando', editando);
    ajuste.hidden = !editando;
    pintar();
    return editando;
  };
  botonTijera.onclick = () => {
    cortando = !cortando;
    botonTijera.classList.toggle('activo', cortando);
    botonRestaurar.hidden = !cortando;
    caja.classList.toggle('tijera', cortando);
    if (cortando) ajuste.hidden = false; else ajuste.hidden = !editando;
  };
  botonRestaurar.onclick = async () => {
    const elegidas = song_().tracks.filter((p) => seleccion.tiene(p));
    for (const p of elegidas.length ? elegidas : song_().tracks) delete p.clips;
    await guardar();
    await alRecortar();
    pintar();
  };
  // Un archivo MIDI arrastrado desde la barra lateral cae en el compás donde se suelta.
  const esMidi = (e) => e.dataTransfer?.types.includes('application/x-km-midi');
  scroll.addEventListener('dragover', (e) => { if (esMidi(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  scroll.addEventListener('drop', (e) => {
    if (!esMidi(e)) return;
    e.preventDefault();
    const c = filas.querySelector('.carril');
    soltarMidi?.(c ? ajustarFino(tiempoEn(e.clientX, c)) : 0, arrastrando.archivo);
  });
  document.querySelector('#zoomMas').onclick = () => acercar(2);
  document.querySelector('#zoomMenos').onclick = () => acercar(0.5);
  window.addEventListener('resize', pintar);
  // Desde el otro equipo se está moviendo este volumen: se ve avanzar sin rearmar la pantalla.
  const nivelesDe = (o) => [...filas.querySelectorAll('input[data-vol]')].filter((x) => x.de === o);
  return { pintar, mover, destinoMidi, soltarEn, nivelesDe, pintarNivel: pintarNivelDaw };
}
