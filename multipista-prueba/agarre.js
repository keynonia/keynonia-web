// Faders y paneos solo se mueven tomando la perilla y arrastrando: tocar la línea no hace nada.
// (En estilo.css solo la perilla recibe el toque.) El arrastre es relativo: la perilla nunca salta.
// La fila de faders se desliza hacia el lado como en el celular, también con el mouse.
const CUALES = 'input.fader, input.pan, input.vol';
const UMBRAL = 4;          // píxeles antes de empezar a mover
let ultimo = null;         // para el doble toque en pantallas táctiles
let inercia = 0;           // el impulso que sigue después de soltar

const frenar = () => cancelAnimationFrame(inercia);
addEventListener('wheel', frenar, { capture: true, passive: true });
addEventListener('pointerdown', frenar, true);

// Corre la fila siguiendo al puntero y, si se suelta con impulso, sigue un poco sola.
function deslizar(fila) {
  const inicio = fila.scrollLeft;
  let antesX, antesT, velocidad = 0;   // píxeles por milisegundo
  return {
    mover(dx, ev) {
      fila.scrollLeft = inicio - dx;
      if (antesT !== undefined && ev.timeStamp > antesT) velocidad = 0.8 * ((ev.clientX - antesX) / (ev.timeStamp - antesT)) + 0.2 * velocidad;
      antesX = ev.clientX;
      antesT = ev.timeStamp;
    },
    soltar(ev) {
      if (antesT === undefined || ev.timeStamp - antesT > 80) return;   // se detuvo antes de soltar
      let v = -velocidad, donde = fila.scrollLeft, antes = performance.now();
      const paso = (ahora) => {
        const ms = Math.max(0, Math.min(40, ahora - antes));
        antes = ahora;
        donde += v * ms;
        fila.scrollLeft = donde;
        v *= 0.995 ** ms;
        if (Math.abs(v) > 0.03 && Math.abs(fila.scrollLeft - donde) < 2) inercia = requestAnimationFrame(paso);   // para en el borde
      };
      inercia = requestAnimationFrame(paso);
    },
  };
}

// El arrastre que termina en el mismo lugar no debe contar como clic (ni callar ni seleccionar nada).
function sinClic() {
  const comer = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
  addEventListener('click', comer, true);
  setTimeout(() => removeEventListener('click', comer, true), 0);
}

function seguir(e, mover, soltar) {
  const m = (ev) => { if (ev.pointerId === e.pointerId) mover(ev); };
  const s = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    removeEventListener('pointermove', m);
    removeEventListener('pointerup', s);
    removeEventListener('pointercancel', s);
    soltar(ev);
  };
  addEventListener('pointermove', m);
  addEventListener('pointerup', s);
  addEventListener('pointercancel', s);
}

// Sin esto el navegador haría su propio arrastre encima del nuestro.
document.addEventListener('touchstart', (e) => { if (e.target.matches?.(CUALES)) e.preventDefault(); }, { capture: true, passive: false });

document.addEventListener('pointerdown', (e) => {
  const mando = e.target;
  if (!mando.matches?.(CUALES) || e.button > 0 || mando.disabled) return;
  if (document.body.classList.contains('mapeandoControlador') && !mando.closest('dialog')) return;   // asignando MIDI no se mueve nada
  if (mando.closest('.cajaVol')) return;   // el casillero de decibeles del DAW tiene su propio arrastre
  e.preventDefault();
  const vertical = mando.classList.contains('fader');
  const caja = mando.getBoundingClientRect();
  const perilla = Number(getComputedStyle(mando).getPropertyValue('--perilla')) || 14;
  const recorrido = Math.max(1, (vertical ? caja.height : caja.width) - perilla);
  const min = Number(mando.min), max = Number(mando.max), paso = Number(mando.step) || 1;
  const desde = Number(mando.value), x0 = e.clientX, y0 = e.clientY;
  // Si el dedo va hacia el otro lado, no mueve el mando: corre la fila de faders.
  const fila = vertical ? mando.closest('#mezcla') : null;
  const corrida = fila && deslizar(fila);
  let gesto = null;        // 'mover' o 'correr'

  seguir(e, (ev) => {
    const dx = ev.clientX - x0, dy = ev.clientY - y0;
    const largo = vertical ? -dy : dx, ancho = vertical ? dx : dy;
    if (!gesto) {
      if (Math.max(Math.abs(largo), Math.abs(ancho)) < UMBRAL) return;
      gesto = Math.abs(largo) >= Math.abs(ancho) ? 'mover' : 'correr';
    }
    if (gesto === 'correr') { corrida?.mover(dx, ev); return; }
    const valor = Math.min(max, Math.max(min, desde + (largo / recorrido) * (max - min)));
    const antes = mando.value;
    mando.value = Math.round(valor / paso) * paso;
    if (mando.value !== antes) mando.dispatchEvent(new Event('input', { bubbles: true }));
  }, (ev) => {
    if (gesto === 'correr') corrida?.soltar(ev);
    if (gesto === 'mover' && Number(mando.value) !== desde) mando.dispatchEvent(new Event('change', { bubbles: true }));
    if (gesto || e.pointerType !== 'touch') return;
    // Dos toques seguidos en la perilla = doble clic (volver a 0 o al centro).
    if (ultimo?.mando === mando && ev.timeStamp - ultimo.t < 350) {
      ultimo = null;
      mando.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    } else ultimo = { mando, t: ev.timeStamp };
  });
}, true);

// Con el mouse: apretar en cualquier parte de la fila y mover hacia el lado la desliza.
// Con el dedo eso ya lo hace el navegador.
document.addEventListener('pointerdown', (e) => {
  const fila = e.target.closest?.('#mezcla');
  if (!fila || e.pointerType === 'touch' || e.button > 0 || e.target.matches('input, select')) return;
  e.preventDefault();      // que no se marque texto al arrastrar
  const x0 = e.clientX, corrida = deslizar(fila);
  let corriendo = false;
  seguir(e, (ev) => {
    const dx = ev.clientX - x0;
    if (!corriendo && Math.abs(dx) < UMBRAL) return;
    corriendo = true;
    corrida.mover(dx, ev);
  }, (ev) => {
    if (!corriendo) return;
    corrida.soltar(ev);
    sinClic();
  });
}, true);
