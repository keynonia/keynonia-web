// Salidas por interfaz: cada interfaz recuerda sus salidas activas, la del Master y por dónde sale el clic, la guía y cada pista.
// Se guarda en este equipo y en la cuenta, así al conectar esa interfaz en cualquier computador vuelve todo como estaba.
// Cada dato lleva su hora: al juntar lo de dos equipos gana lo último que se cambió, canción por canción.
const LLAVE = 'km-interfaces';
export const SIN_NOMBRE = 'equipo';      // el navegador o el celular no dicen qué salida es: queda solo en este equipo
export const CUENTA = 'cuenta';           // lo que no es de ninguna interfaz: los pads guardados de la persona
const GENERALES = ['master', 'activas', 'click', 'guia', 'pads'];

// «2- M-Track Plus» y «(0763:2080)» cambian según el puerto USB: no son parte del nombre.
export const limpiarNombre = (n) => String(n || '').replace(/^(Default|Predeterminad[oa]|Communications|Comunicaciones)\s*-\s*/i, '')
  .replace(/\(\d+-\s*/g, '(').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)/gi, '').trim().slice(0, 180);

export function juntar(a = {}, b = {}) {
  const r = { canciones: {} };
  for (const k of GENERALES) { const x = (b[k]?.t || 0) > (a[k]?.t || 0) ? b[k] : a[k]; if (x) r[k] = x; }
  for (const id of new Set([...Object.keys(a.canciones || {}), ...Object.keys(b.canciones || {})])) {
    const x = a.canciones?.[id], y = b.canciones?.[id];
    r.canciones[id] = (y?.t || 0) > (x?.t || 0) ? y : x;
  }
  return r;
}
// Texto igual para contenido igual: la base no conserva el orden de los campos.
const orden = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, orden(x[k])])) : x);
const firma = (x) => JSON.stringify(orden(x));

const deCancion = (c) => ({ click: c.salidaClick || '', guia: c.salidaGuia || '', tr: Object.fromEntries((c.tracks || []).filter((t) => t.salida).map((t) => [t.id, t.salida])) });
const existe = (v, total) => { const [, tipo, n] = /^([mp])(\d+)$/.exec(v || '') || []; return tipo && Number(n) + (tipo === 'p' ? 1 : 0) <= total ? v : ''; };

export function crearInterfaces({ almacen = localStorage, ahora = Date.now } = {}) {
  let todas = {};
  try { todas = JSON.parse(almacen.getItem(LLAVE)) || {}; } catch { /* sin datos */ }
  let alCambiar = () => {};
  const guardar = () => { try { almacen.setItem(LLAVE, JSON.stringify(todas)); } catch { /* sin almacenamiento */ } };
  const de = (clave) => (todas[clave] ||= { canciones: {} });
  const cambio = (clave) => { guardar(); if (clave !== SIN_NOMBRE) alCambiar(); };

  // Lo que le toca a una canción en esta interfaz: lo que se eligió para ella; si no, lo general; si no, lo que traía y aquí exista.
  function para(clave, c, total) {
    const p = de(clave), e = p.canciones[c.id];
    if (e) return { click: e.click || '', guia: e.guia || '', tr: e.tr || {} };
    const b = c.salidasBase, r = { click: p.click?.v ?? existe(b.click, total), guia: p.guia?.v ?? existe(b.guia, total), tr: {} };
    for (const t of c.tracks || []) {
      const v = (t.ch === 'click' ? p.click?.v : t.ch === 'guia' ? p.guia?.v : undefined) ?? existe(b.tr[t.id], total);
      if (v) r.tr[t.id] = v;
    }
    return r;
  }

  return {
    tiene: (clave) => !!todas[clave],
    vacio: () => !Object.keys(todas).some((k) => k !== CUENTA),
    leer: (clave, k) => todas[clave]?.[k]?.v,
    poner(clave, k, v) { if (firma(de(clave)[k]?.v) === firma(v) && de(clave)[k]) return; de(clave)[k] = { v, t: ahora() }; cambio(clave); },
    // Primera vez que se ve: parte con lo que ya estaba puesto. Hora 1 = cualquier elección de verdad le gana.
    abrir(clave, inicial = {}) {
      const p = de(clave);
      for (const [k, v] of Object.entries(inicial)) if (!p[k] && v) p[k] = { v, t: 1 };
      guardar();
    },
    // El navegador por fin dijo el nombre: lo guardado sin nombre pasa a esa interfaz.
    nombrar(clave) { if (clave === SIN_NOMBRE || todas[clave] || !todas[SIN_NOMBRE]) return; todas[clave] = todas[SIN_NOMBRE]; delete todas[SIN_NOMBRE]; cambio(clave); },
    // Pone en la canción las salidas de esta interfaz. Devuelve true si algo cambió.
    acomodar(clave, c, total) {
      c.salidasBase ||= deCancion(c);
      const p = de(clave), r = para(clave, c, total);
      if (!p.canciones[c.id] && (r.click || r.guia || Object.keys(r.tr).length)) { p.canciones[c.id] = { t: 1, ...r }; cambio(clave); }
      const distinta = c.salidasEn !== clave || firma(deCancion(c)) !== firma({ ...r, tr: Object.fromEntries(Object.entries(r.tr).filter(([id]) => c.tracks?.some((t) => t.id === id))) });
      if (!distinta) return false;
      c.salidasEn = clave;
      c.salidaClick = r.click;
      c.salidaGuia = r.guia;
      for (const t of c.tracks || []) if ((t.salida || '') !== (r.tr[t.id] || '')) t.salida = r.tr[t.id] || '';
      return true;
    },
    // La canción se está guardando: si aquí se eligió otra salida, queda anotada para esta interfaz.
    anotar(clave, c, total) {
      if (c.salidasEn !== clave) return void this.acomodar(clave, c, total);
      const r = deCancion(c);
      if (firma(r) === firma(para(clave, c, total))) return;
      de(clave).canciones[c.id] = { t: ahora(), ...r };
      cambio(clave);
    },
    alCambiar(f) { alCambiar = f; },
    // filas = lo que hay en la cuenta. Devuelve lo que cambió aquí y lo que falta subir.
    mezclar(filas) {
      const traidas = [], subir = [];
      const nube = new Map(filas.map((f) => [f.interfaz, f.datos || {}]));
      for (const clave of new Set([...Object.keys(todas), ...nube.keys()])) {
        if (clave === SIN_NOMBRE) continue;
        const aqui = juntar(todas[clave]), alla = nube.get(clave), junto = juntar(todas[clave], alla);
        if (firma(junto) !== firma(aqui) || !todas[clave]) { todas[clave] = junto; traidas.push(clave); }
        if (!alla || firma(junto) !== firma(juntar(alla))) subir.push({ interfaz: clave, datos: junto });
      }
      if (traidas.length) guardar();
      return { traidas, subir };
    },
  };
}

// Mantiene igual la copia de la cuenta. Sin internet o sin sesión sigue funcionando con la de este equipo.
export function sincronizar({ interfaces, nube, alTraer }) {
  let reloj = 0, ocupado = false, otra = false, ultima = 0;
  async function ir() {
    if (!nube.correo() || !navigator.onLine) return;
    if (ocupado) { otra = true; return; }
    ocupado = true; ultima = Date.now();
    try {
      const { traidas, subir } = interfaces.mezclar(await nube.api('mt_interfaces?select=interfaz,datos'));
      if (traidas.length) alTraer(traidas);
      if (subir.length) await nube.api('mt_interfaces?on_conflict=user_id,interfaz', { cuerpo: subir, headers: { prefer: 'resolution=merge-duplicates,return=minimal' } });
    } catch (e) { console.warn('[interfaces]', e.message); } finally {
      ocupado = false;
      if (otra) { otra = false; pronto(); }
    }
  }
  const pronto = () => { clearTimeout(reloj); reloj = setTimeout(ir, 2500); };
  interfaces.alCambiar(pronto);
  addEventListener('online', pronto);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - ultima > 60000) ir(); });
  setInterval(() => { if (Date.now() - ultima > 300000) ir(); }, 60000);
  return ir();
}
