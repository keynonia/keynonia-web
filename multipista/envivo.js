// Los repertorios, con la misma pinta que «En Vivo» de Keynonia.
const nodo = (tag, className, ...hijos) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  n.append(...hijos.filter((h) => h !== null && h !== undefined && h !== ''));
  return n;
};
const dibujo = (d) => {
  const n = nodo('i', 'kx-icono');
  n.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${d}</svg>`;
  return n;
};
const NOTAS = '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>';
const CALENDARIO = '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>';
const RELOJ = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>';
const MICRO = '<path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/>';

const canciones = (r) => [...r.repertorio_canciones].sort((a, b) => a.orden - b.orden).filter((x) => x.mis_canciones);
const foto = (url, clase) => {
  const caja = nodo('div', clase);
  if (url) caja.append(Object.assign(document.createElement('img'), { src: url, alt: '' }));
  return caja;
};
const fecha = (f, formato) => new Date(`${f}T12:00:00`).toLocaleDateString('es-CL', formato);
const hoy = () => new Date().toLocaleDateString('sv');   // AAAA-MM-DD de aquí

let vista = 'actuales';

// «abierto»: el repertorio puesto en el Set List; aquí se ve cuál es y se cierra.
export function pintarRepertorios(caja, repertorios, opciones) {
  const { abrir, crear, abierto } = opciones;
  const actual = (r) => !r.fecha || r.fecha >= hoy();
  const lista = repertorios.filter((r) => actual(r) === (vista === 'actuales'));
  lista.sort((a, b) => (vista === 'actuales' ? 1 : -1) * String(a.fecha || '').localeCompare(String(b.fecha || '')));
  const pestana = (id, texto) => {
    const b = nodo('button', vista === id ? 'kx-tab activo' : 'kx-tab', texto);
    b.onclick = () => { vista = id; pintarRepertorios(caja, repertorios, opciones); };
    return b;
  };
  const nuevo = nodo('button', 'kx-crear', '＋ Crear Repertorio');
  nuevo.onclick = crear;
  let delegados = null;
  if (opciones.delegados) {
    delegados = nodo('button', 'kx-crear kx-delegados', 'Designar delegados');
    delegados.type = 'button';
    delegados.onclick = opciones.delegados;
  }
  caja.replaceChildren(
    nodo('div', 'kx-cabeza', nodo('h2', '', 'Repertorio En Vivo'), nodo('p', '', 'Crea y gestiona los repertorios de tu servicio')),
    nodo('div', 'kx-barra', nodo('div', 'kx-botones', nuevo, delegados), nodo('div', 'kx-tabs', pestana('actuales', 'Actuales'), pestana('anteriores', 'Anteriores'))),
    ...(lista.length ? lista.map((r) => {
      const suyas = canciones(r);
      const item = nodo('button', 'kx-item',
        nodo('div', 'kx-mosaico', ...[0, 1, 2, 3].map((i) => foto(suyas[i]?.mis_canciones.portada_url, 'kx-celda'))),
        nodo('div', 'kx-datos',
          nodo('div', 'kx-titulo', r.titulo),
          nodo('div', 'kx-cuantas', dibujo(NOTAS), `${suyas.length} canci${suyas.length === 1 ? 'ón' : 'ones'}`),
          nodo('div', 'kx-meta',
            nodo('span', '', dibujo(CALENDARIO), r.fecha ? fecha(r.fecha, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha'),
            nodo('span', '', dibujo(RELOJ), r.horario || 'Sin hora')),
          r.descripcion ? nodo('div', 'kx-desc', r.descripcion) : null));
      item.onclick = () => abrir(r);
      let fila = item;
      if (opciones.menu) {
        const mas = nodo('button', 'kx-mas', '⋯');
        mas.type = 'button';
        mas.title = 'Opciones';
        mas.setAttribute('aria-label', `Opciones de ${r.titulo}`);
        mas.onclick = (e) => { e.stopPropagation(); opciones.menu(mas, r); };
        fila = nodo('div', 'kx-filarep', item, mas);
      }
      if (r.id !== abierto?.id) return fila;
      item.classList.add('puesto');
      const cerrar = nodo('button', 'kx-cerrar', '✕ Cerrar');
      cerrar.onclick = abierto.cerrar;
      return nodo('div', 'kx-puesto', fila, nodo('div', 'kx-estado', nodo('span', '', abierto.estado), cerrar));
    }) : [nodo('p', 'kx-vacio', !repertorios.length ? 'No hay repertorios creados' : `No hay repertorios ${vista}`)]),
  );
}

const MAYORES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const persona = (m) => m?.apodo || m?.profiles?.nombre || 'Sin nombre';

// Una ventana con botones grandes para elegir.
function elegir(titulo, clase, opciones) {
  const d = nodo('dialog', 'kx-elegir');
  const x = nodo('button', 'cerrar', '✕');
  x.onclick = () => d.close();
  d.append(x, nodo('h3', '', titulo), nodo('div', clase, ...opciones.map(([texto, hacer, activa]) => {
    const b = nodo('button', activa ? 'tecla activo' : 'tecla', texto);
    b.onclick = () => { d.close(); hacer(); };
    return b;
  })));
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}

// «yo»: mi ficha en esta organización. Como en Keynonia: el administrador pone quién canta; el tono, esa persona o el administrador.
export function pintarRepertorio(caja, r, miembros, { volver, usar, asignar, tono, yo }) {
  const atras = nodo('button', 'kx-atras', '‹ En Vivo');
  atras.onclick = volver;
  const abrir = nodo('button', 'kx-crear kx-ancho', 'Abrir aquí');
  abrir.onclick = () => usar(null);
  const admin = yo?.rol === 'administrador';
  const cantantes = miembros.filter((m) => !m.tipo || m.tipo === 'cantante');
  const boton = (clase, hacer, ...hijos) => {
    const b = nodo('button', `${clase} kx-cambia`, ...hijos);
    b.onclick = (e) => { e.stopPropagation(); hacer(); };
    return b;
  };
  caja.replaceChildren(
    nodo('div', 'kx-vista-cabeza', atras,
      nodo('div', 'kx-titulo', r.titulo),
      nodo('div', 'kx-fecha', [r.fecha && fecha(r.fecha, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }), r.horario].filter(Boolean).join(' · ')),
      r.descripcion ? nodo('div', 'kx-desc', r.descripcion) : null),
    abrir,
    nodo('div', 'kx-fila kx-rotulos', nodo('span', '', ''), nodo('span', '', 'Canciones'), nodo('span', '', 'Canta'), nodo('span', '', 'Tonalidad cantante')),
    ...canciones(r).map((x) => {
      const m = x.mis_canciones;
      const quien = miembros.find((p) => p.id === x.cantante_miembro_id);
      const nombre = x.cantante_miembro_id ? persona(quien) : '—';
      const canta = admin
        ? boton('kx-canta', () => elegir(`¿Quién canta «${m.titulo}»?`, 'kx-nombres', [
          ['— Sin cantante', () => asignar(x, null), !x.cantante_miembro_id],
          ...cantantes.map((p) => [persona(p), () => asignar(x, p), p.id === x.cantante_miembro_id]),
        ]), dibujo(MICRO), nombre)
        : nodo('span', 'kx-canta', dibujo(MICRO), nombre);
      const menor = (x.escala_override || m.escala) === 'minor';
      const suTono = quien && (admin || quien.id === yo?.id)
        ? boton('kx-tono', () => elegir(`Tono de ${persona(quien)} · «${m.titulo}»`, 'kx-tonos',
          ['', ...MAYORES.map((t) => (menor ? `${t}m` : t))].map((t) => [t || '—', () => tono(x, quien, t || null), t === (x.tono_override || '')])), x.tono_override || '—')
        : nodo('span', 'kx-tono', x.tono_override || '—');
      const fila = nodo('div', 'kx-fila',
        foto(m.portada_url, 'kx-foto'),
        nodo('div', 'kx-datos', nodo('div', 'kx-cancion', m.titulo), nodo('div', 'kx-artista', m.artistas?.nombre || m.artista_nombre || '')),
        canta, suTono);
      fila.onclick = () => usar(m.id);
      return fila;
    }),
  );
}
