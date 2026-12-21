// Enlace con las canciones de Keynonia: buscarlas y traer sus datos y secciones.
import { api, usuarioId, subirPortada } from './nube.js';
import { plano } from './colores.js';

let lista = null;
// Solo lo necesario para buscar (sin letras ni acordes).
export async function canciones() {
  lista ||= api('canciones?select=id,titulo,tono,escala,bpm,compas,portada_url,artista_id,artistas(nombre)&aprobada=eq.true&order=titulo')
    .then((l) => l.map((x) => ({ ...x, artista: x.artistas?.nombre || '' })))
    .catch((e) => { lista = null; throw e; });
  return lista;
}

// Las que calzan con el nombre de una canción de aquí ("Título - Artista - 122bpm - G").
export function parecidas(todas, c) {
  const nombre = plano(`${c.titulo} ${c.artista || ''}`);
  const solo = plano(c.titulo.split(' - ')[0]);
  return todas.filter((x) => {
    const t = plano(x.titulo);
    return t.length > 3 && (t === solo || ` ${nombre} `.includes(` ${t} `) || (solo.length > 5 && t.includes(solo)));
  }).sort((a, b) => Number(nombre.includes(plano(b.artista))) - Number(nombre.includes(plano(a.artista))));
}

// Se pide por la misma puerta que usa Keynonia, que cuida que nadie copie el catálogo completo.
export async function completa(id) {
  const r = await api('rpc/obtener_cancion_catalogo', { cuerpo: { p_id: id } });
  if (!r?.ok) throw new Error('Keynonia no entregó la canción ahora; prueba en un momento');
  return r.cancion;
}
// Para usar aquí no hacen falta la letra ni los acordes.
export const sinLetra = (lista) => lista.map(({ id, nombre, abreviacion, color, midiNote }) => ({ id, nombre, abreviacion, color, midiNote }));
export const secciones = async (id) => sinLetra((await completa(id)).datos?.secciones || []);

export const tonoDe = (x) => `${x.tono || ''}${/men|min/i.test(x.escala || '') && !/m$/.test(x.tono || '') ? 'm' : ''}`;

// La pista KEYNONIA toca la nota de cada sección: a veces avisa antes y repite justo al empezar.
// Por eso vale la última nota de la primera tanda seguida. Devuelve null donde no hay nota.
export function tiempos(lasSecciones, notas, compas) {
  const orden = [...notas].sort((a, b) => a.t - b.t);
  let desde = 0;
  return lasSecciones.map((s) => {
    let i = orden.findIndex((n, k) => k >= desde && n.nota === s.midiNote);
    if (i < 0) return null;
    while (orden[i + 1]?.nota === s.midiNote && orden[i + 1].t - orden[i].t <= compas * 1.5) i++;
    desde = i + 1;
    return orden[i].t;
  });
}

// ---------- Escribir en el catálogo (solo la cuenta maestra) ----------
const devolver = { prefer: 'return=representation' };

// Cambia solo las secciones; lo demás que tenga `datos` se queda.
export async function guardarSecciones(cancion, nuevas) {
  const filas = await api(`canciones?id=eq.${cancion.id}&select=id`, {
    method: 'PATCH', headers: devolver, cuerpo: { datos: { ...cancion.datos, secciones: nuevas } },
  });
  if (!filas?.length) throw new Error('Keynonia no dejó guardar esta canción');
  lista = null;
}

// Reemplaza la carátula de la canción en el catálogo de Keynonia y en las copias de todas las iglesias.
// Lo hace una función de la base de datos que solo deja pasar a la cuenta maestra.
export async function cambiarPortada(id, imagen) {
  const url = await subirPortada(imagen);
  const r = await api('rpc/mt_cambiar_portada_cancion', { cuerpo: { p_cancion_id: id, p_url: url } });
  lista = null;
  return { url, copias: r?.copias || 0 };
}

export async function crear({ titulo, artista, tono, escala, bpm, compas, portada, secciones: nuevas }) {
  lista = null;
  const iguales = (await canciones()).some((x) => plano(x.titulo) === plano(titulo) && plano(x.artista) === plano(artista));
  if (iguales) throw new Error('Esa canción ya está en Keynonia: enlázala con «Buscar en Keynonia»');
  const quien = await usuarioId();
  const conocidos = await api('artistas?select=id,nombre');
  let autor = conocidos.find((a) => plano(a.nombre) === plano(artista));
  autor ||= (await api('artistas?select=id,nombre', { headers: devolver, cuerpo: { nombre: artista, aprobado: true, creado_por: quien } }))[0];
  const portada_url = portada ? await subirPortada(portada) : null;
  const [creada] = await api('canciones?select=id', {
    headers: devolver,
    cuerpo: { titulo, artista_id: autor.id, tono, escala, bpm, compas, portada_url, datos: { secciones: nuevas }, aprobada: true, creada_por: quien },
  });
  lista = null;
  return { id: creada.id, artista_id: autor.id, artista: autor.nombre };
}
