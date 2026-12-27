// Manejar un Multipista desde otro (como Spotify): se elige dónde suena y la pantalla de siempre maneja ese equipo.
//   · Quien suena («sede») manda su estado solo mientras alguien lo está manejando.
//   · Quien maneja abre la misma pantalla en modo control (modo.js + motor-control.js): no toca sus propias canciones.
// Las órdenes dicen cómo debe quedar («que suene», «sección X en cola»), no «aprieta el botón»: así una orden
// que llega tarde o repetida no hace lo contrario.
import { crearRed } from './remoto-red.js';
import { CONTROL, entrarControl, salirControl } from './modo.js';

const RENTA = 12000;          // sin señales del control por este rato, la sede deja de mandar
const CALLADO = 4000;         // sin noticias de la sede por este rato, se avisa que no hay conexión

const leer = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const anotar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
const esCelular = /Android/i.test(navigator.userAgent) || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600);
const base = (id) => id.split(':')[0];

export async function crearRemoto({ nube, sede, control, el, aviso }) {
  let id = leer('km-equipo');
  if (!id) { id = crypto.randomUUID(); anotar('km-equipo', id); }
  const yoId = `${id}:${Math.random().toString(36).slice(2, 7)}`;   // una segunda pestaña es otro lugar donde puede sonar
  const deFabrica = (await window.escritorioEquipo?.nombre().catch(() => '')) || (esCelular ? 'Celular' : /iPad|Tablet/i.test(navigator.userAgent) ? 'Tablet' : 'Computador (navegador)');
  const nombre = () => leer('km-equipo-nombre') || deFabrica;
  let red = null;
  let destino = CONTROL ? { ...CONTROL } : null;
  const yo = () => ({ id: yoId, nombre: nombre(), celular: esCelular, controla: destino?.id || null });

  // ---------- Sede: aquí suena ----------
  let quien = null;            // { id, nombre, hasta }: quien está manejando este equipo
  const nada = () => ({ estado: '', pos: 0, cuando: -1e9, partes: new Map() });
  let antes = nada();
  const vivo = () => quien && Date.now() < quien.hasta;
  const enviar = (evento, carga) => red.difundir(evento, { ...carga, de: yoId });
  function latir() {
    if (!vivo()) { quien = null; return; }
    const ahora = performance.now(), { pos, ...e } = sede.estado();
    const texto = JSON.stringify(e);
    const esperado = antes.pos + (e.suena ? (ahora - antes.cuando) / 1000 : 0);
    enviarPartes(sede.vivas());   // la mezcla de la canción que se está viendo: al mismo ritmo que el estado
    if (texto === antes.estado && Math.abs(pos - esperado) < 0.15 && ahora - antes.cuando < 1000) return;
    Object.assign(antes, { estado: texto, pos, cuando: ahora });
    enviar('estado', { e, pos });
  }
  // todo = al empezar o tras una orden que cambia algo; si no, se revisa de a una canción por vez para no frenar la pantalla.
  function latirLento(todo = false) { if (vivo()) enviarPartes(sede.partes(todo)); }
  function enviarPartes(partes) {
    for (const [clave, evento, carga] of partes) {
      const texto = JSON.stringify(carga);
      if (antes.partes.get(clave) === texto) continue;
      antes.partes.set(clave, texto);
      if (evento === 'ficha') antes.partes.delete(`m${carga.f.id}`);   // la mezcla siempre va (o vuelve a ir) después de sus datos
      enviar(evento, carga);
    }
  }
  if (!CONTROL) { setInterval(latir, 180); setInterval(() => latirLento(), 400); }

  // ---------- Mensajes ----------
  let ultimaNoticia = 0;
  function alMensaje(evento, m) {
    if (m.para && m.para !== yoId) return;
    if (evento === 'control' && m.para) {
      if (CONTROL) return enviar('dicho', { para: m.de, texto: `«${nombre()}» está manejando otro equipo` });
      const nuevo = quien?.id !== m.de || !vivo();
      if (nuevo) aviso(`«${m.nombre}» está manejando este equipo`, 5000);
      quien = { id: m.de, nombre: m.nombre, hasta: Date.now() + RENTA };
      if (nuevo || m.todo) { antes = nada(); latir(); latirLento(true); }
      return;
    }
    if (evento === 'fin' && m.para) { if (quien?.id === m.de) quien = null; return; }
    if (evento === 'orden' && m.para) {
      if (!vivo() || CONTROL) return;
      const hacer = Object.hasOwn(sede.ordenes, m.que) ? sede.ordenes[m.que] : null;
      if (!hacer) return enviar('dicho', { para: m.de, texto: 'Actualiza Multipista en los dos equipos' });
      Promise.resolve().then(() => hacer(m.con || {}))
        .then((texto) => { if (typeof texto === 'string') enviar('dicho', { para: m.de, texto }); if (!sede.seguidas.has(m.que)) { latir(); latirLento(true); } })
        .catch((e) => enviar('dicho', { para: m.de, texto: `No se pudo: ${e.message}` }));
      return;
    }
    if (evento === 'pide' && m.para) {
      if (vivo()) Promise.resolve(sede.pedido(m.que, m.cancion)).then((r) => r && enviar(m.que, r)).catch(() => {});
      return;
    }
    if (!destino || m.de !== destino.id) return;
    ultimaNoticia = Date.now();
    control.recibir(evento, m);
  }

  // ---------- Control ----------
  const enLinea = () => !!red?.estado().unido && Date.now() - ultimaNoticia < CALLADO;
  const saludar = (todo) => red.difundir('control', { de: yoId, para: destino.id, nombre: nombre(), todo });
  if (CONTROL) {
    setInterval(() => { if (red) saludar(Date.now() - ultimaNoticia > CALLADO); }, 4000);
    setInterval(() => control.conexion(enLinea(), destino.nombre), 500);
    addEventListener('pagehide', () => red?.difundir('fin', { de: yoId, para: destino.id }));
  }

  // ---------- Elegir dónde suena ----------
  const lista = el('div', { className: 'rmEquipos' });
  const campo = el('input', { type: 'text', maxLength: 30, ariaLabel: 'Nombre de este equipo' });
  campo.onchange = () => { anotar('km-equipo-nombre', campo.value.trim().slice(0, 30)); campo.value = nombre(); red.anunciar(); };
  const dialogo = el('dialog', { id: 'dEquipos' }, el('button', { className: 'cerrar', type: 'button', ariaLabel: 'Cerrar', textContent: '✕', onclick: () => dialogo.close() }),
    el('h3', { textContent: '¿Dónde suena?' }), lista, el('label', { className: 'rmNombre' }, 'Nombre de este equipo', campo));
  document.body.append(dialogo);
  function pintar() {
    const { unido, otros } = red.estado();
    const fila = (titulo, detalle, activo, onclick, disabled = false) => el('button', { type: 'button', className: `tecla${activo ? ' activo' : ''}`, disabled, onclick }, el('b', { textContent: titulo }), el('small', { textContent: detalle }));
    lista.replaceChildren(
      fila(`Este equipo (${nombre()})`, CONTROL ? 'Toca para que suene aquí' : 'Suena aquí', !CONTROL, () => (CONTROL ? salirControl() : dialogo.close())),
      ...otros.map((o) => fila(o.nombre, o.controla ? 'Está manejando otro equipo' : destino?.id === o.id ? 'Lo estás manejando' : 'Suena allá y se maneja desde aquí', destino?.id === o.id,
        () => (destino?.id === o.id ? dialogo.close() : entrarControl({ id: o.id, nombre: o.nombre })), !!o.controla)));
    if (!otros.length) lista.append(el('p', { className: 'mini', textContent: !nube.correo() ? 'Inicia sesión para ver tus otros equipos.' : unido ? 'Abre Multipista en el otro equipo con esta misma cuenta.' : 'Conectando…' }));
  }
  function abrir() { campo.value = nombre(); pintar(); if (!dialogo.open) dialogo.showModal(); }

  let saludado = false;
  function alCambiar({ unido, otros }) {
    if (!red) return;
    if (dialogo.open) pintar();
    if (!unido) saludado = false;
    if (CONTROL) {
      // La misma máquina volvió a abrir (o recargó) Multipista: se sigue con ella.
      const mismo = otros.find((o) => o.id === destino.id) || otros.find((o) => base(o.id) === base(destino.id) && !o.controla);
      if (mismo && (mismo.id !== destino.id || !saludado)) {
        const cambio = mismo.id !== destino.id;
        Object.assign(destino, { id: mismo.id, nombre: mismo.nombre });
        if (cambio) red.anunciar();
        saludado = true;
        saludar(true);
      }
      return;
    }
    // El celular pregunta una vez al abrir, si hay un computador disponible.
    if (esCelular && !sessionStorage.getItem('km-ofrecido') && otros.some((o) => !o.celular && !o.controla) && !document.querySelector('dialog[open]')) { sessionStorage.setItem('km-ofrecido', '1'); abrir(); }
  }
  red = crearRed({ ...nube.enVivo(), usuario: nube.usuarioId, correo: nube.correo, yo, alMensaje, alCambiar });
  return {
    abrir, enLinea,
    orden: (que, con) => { if (!enLinea()) return aviso(`Sin conexión con «${destino.nombre}»`); red.difundir('orden', { de: yoId, para: destino.id, que, con }); },
    pedir: (que, cancion) => red.difundir('pide', { de: yoId, para: destino.id, que, cancion }),
  };
}
