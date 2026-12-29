// Avisa a Keynonia, por internet, en qué sección va la canción: el mismo aviso que hoy llega
// desde el DAW por MIDI (canal «repertorio-daw-<repertorio>», evento «midi», con la nota).
// Regla (la de Keynonia): mandan el administrador de la organización y la persona delegada.
import * as nube from './nube.js';
import * as delegacion from './delegado.js';
import { crearRepetidor } from './repetidor.js';

// La última orden, repetida mientras suena, por un canal que solo oye el proyectero.
const repetidor = crearRepetidor({ enviar: async (rep, carga) => {
  try {
    if (!nube.correo()) return;
    await alDia(rep.org);
    const d = delegacion.delegado();
    if (d.cargado && d.org === rep.org && delegacion.puedeMandar()) await nube.difundir(`mt-estado-${rep.id}`, 'estado', carga);
  } catch { /* sin internet: se intenta de nuevo en la próxima vuelta */ }
} });
export const latido = (rep) => repetidor.latido(rep);
export const sinSlide = () => repetidor.olvidar('slide');

const REFRESCO = 60000;      // cada cuánto se vuelve a mirar quién es el delegado
let ultimo = { org: null, hora: 0 };

// Para decir en pantalla si se está avisando o por qué no. Solo se repite cuando cambia.
let contar = () => {}, dicho = '';
export function alInformar(fn) { contar = fn; }
export function olvidar() { dicho = ''; }
export function informar(texto) {
  if (texto === dicho) return;
  dicho = texto;
  contar(texto);
}

async function alDia(org) {
  const d = delegacion.delegado();
  if (d.org === org && d.cargado && Date.now() - ultimo.hora < REFRESCO) return;
  ultimo = { org, hora: Date.now() };
  await delegacion.cargarDelegado(org);
}

// ¿Esta cuenta manda en esa organización? Falla si todavía no se pudo averiguar.
export async function manda(org) {
  if (!nube.correo()) return false;
  await alDia(org);
  const d = delegacion.delegado();
  if (!d.cargado || d.org !== org) throw new Error('sin conexión');
  return delegacion.puedeMandar();
}

// Sin repertorio de En Vivo (canción abierta desde Mis canciones): el aviso sale por un canal propio de esta cuenta,
// que Keynonia escucha al abrir una canción de Mis canciones. Solo lo oye quien tiene la misma sesión.
function avisarBiblioteca(nota, en) {
  setTimeout(async () => {
    try {
      const id = await nube.usuarioId();
      if (!id) return informar('Keynonia: sin sesión, no se pudo avisar');
      await nube.difundir(`daw-biblioteca-${id}`, 'midi', { note: nota });
      informar('Keynonia: avisando ✓');
    } catch (e) {
      informar(`Keynonia: no se pudo avisar (${e.message})`);
    }
  }, Math.max(0, en * 1000));
}

// `rep`: { id, org } del repertorio que se está tocando. `nota`: la nota MIDI de la sección.
// `en`: en cuántos segundos suena esa nota (para que llegue junto con el MIDI).
// `slides`: esa pasada de la sección tiene slides marcados; el proyectero espera la marca en vez de ir al slide 1.
// `cancion`: { cancion_id, mi_id, titulo, posicion } de la que suena, para quien se une a mitad de camino.
export function avisar(rep, nota, en = 0, slides = false, cancion = null) {
  if (!Number.isInteger(nota)) return;
  if (!nube.correo()) return informar('Keynonia: inicia sesión en Cuenta para avisar');
  if (!rep?.id || !rep.org) return avisarBiblioteca(nota, en);
  const listo = alDia(rep.org).catch(() => {});   // se averigua ya, para no atrasar el aviso
  setTimeout(async () => {
    // Con slides marcados mandan ellos; 120 y 122 (siguiente y anterior) no son un lugar de la canción.
    const orden = !slides && cancion && nota < 120 ? repetidor.anotar(rep, 'midi', { ...cancion, note: nota }) : null;
    try {
      await listo;
      const d = delegacion.delegado();
      if (!d.cargado || d.org !== rep.org) return informar('Keynonia: sin conexión, no se pudo avisar');
      if (!delegacion.puedeMandar()) return informar('Keynonia: no se avisa, solo el administrador o su delegado');
      await nube.difundir(`repertorio-daw-${rep.id}`, 'midi', { note: nota, ...(slides && { slides: true }), ...orden });
      informar('Keynonia: avisando los cambios ✓');
    } catch (e) {
      informar(`Keynonia: no se pudo avisar (${e.message})`);   // el MIDI local sigue funcionando
    }
  }, Math.max(0, en * 1000));
}

// Qué canción del Set List está abierta: «abre la canción N» (N = su número en el Set List, desde 1).
// Sale por el mismo canal que las notas (repertorio-daw-<repertorio>), con otro evento: «cancion».
// Lleva también el id de la canción en Keynonia, por si el orden de allá fuera distinto.
let revision = 0;
export function avisarCancion(rep, { posicion, total, cancionId, miId, titulo }) {
  if (!rep?.id || !rep.org || !nube.correo() || !Number.isInteger(posicion)) return;
  const datos = { posicion, total, cancion_id: cancionId || null, titulo: titulo || '' };
  const carga = { ...datos, rev: ++revision, de: 'multipista', ...repetidor.anotar(rep, 'cancion', { ...datos, mi_id: miId || null }) };
  (async () => {
    try {
      await alDia(rep.org);
      const dl = delegacion.delegado();
      if (!dl.cargado || dl.org !== rep.org || !delegacion.puedeMandar()) return;
      await nube.difundir(`repertorio-daw-${rep.id}`, 'cancion', carga);
    } catch (e) {
      informar(`Keynonia: no se pudo avisar la canción (${e.message})`);
    }
  })();
}

// El slide del proyectero que toca ahora. Usa el mismo contador que «cancion»: así allá se descarta lo que llegue atrasado.
export function avisarSlide(rep, { cancionId, miId, titulo, posicion, seccion, slide, texto, id }) {
  if (!rep?.id || !rep.org || !nube.correo()) return;
  const datos = { cancion_id: cancionId || null, mi_id: miId || null, titulo: titulo || '', seccion, slide, texto, ...(id && { id }) };
  const carga = { ...datos, rev: ++revision, de: 'multipista', ...repetidor.anotar(rep, 'slide', { ...datos, posicion: posicion || null }) };
  (async () => {
    try {
      await alDia(rep.org);
      const dl = delegacion.delegado();
      if (!dl.cargado || dl.org !== rep.org || !delegacion.puedeMandar()) return;
      await nube.difundir(`repertorio-daw-${rep.id}`, 'slide', carga);
    } catch (e) {
      informar(`Proyectero: no se pudo avisar el slide (${e.message})`);
    }
  })();
}
