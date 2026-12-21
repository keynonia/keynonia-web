// Avisa a Keynonia, por internet, en qué sección va la canción: el mismo aviso que hoy llega
// desde el DAW por MIDI (canal «repertorio-daw-<repertorio>», evento «midi», con la nota).
// Regla (la de Keynonia): mandan el administrador de la organización y la persona delegada.
import * as nube from './nube.js';
import * as delegacion from './delegado.js';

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

// `rep`: { id, org } del repertorio que se está tocando. `nota`: la nota MIDI de la sección.
// `en`: en cuántos segundos suena esa nota (para que llegue junto con el MIDI).
export function avisar(rep, nota, en = 0) {
  if (!Number.isInteger(nota)) return;
  if (!nube.correo()) return informar('Keynonia: inicia sesión en Cuenta para avisar');
  if (!rep?.id || !rep.org) return informar('Keynonia: abre un repertorio de En Vivo para avisar');
  const listo = alDia(rep.org).catch(() => {});   // se averigua ya, para no atrasar el aviso
  setTimeout(async () => {
    try {
      await listo;
      const d = delegacion.delegado();
      if (!d.cargado || d.org !== rep.org) return informar('Keynonia: sin conexión, no se pudo avisar');
      if (!delegacion.puedeMandar()) return informar('Keynonia: no se avisa, solo el administrador o su delegado');
      await nube.difundir(`repertorio-daw-${rep.id}`, 'midi', { note: nota });
      informar('Keynonia: avisando los cambios ✓');
    } catch (e) {
      informar(`Keynonia: no se pudo avisar (${e.message})`);   // el MIDI local sigue funcionando
    }
  }, Math.max(0, en * 1000));
}
