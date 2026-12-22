// Alto de cada pista del DAW: se toma la flechita de arriba o de abajo y se estira. Doble clic = alto normal.
const GUARDADAS = 'km-alturas';
const MAXIMO = 600;
const HUECO = 164, HUECO_MINIMO = 12;   // el espacio sobre el Master: al crecer, el Master lo ocupa (crece hacia arriba)

export function crearAlturas({ filas, alCambiar }) {
  const altos = JSON.parse(localStorage.getItem(GUARDADAS) || '{}');
  const guardar = () => localStorage.setItem(GUARDADAS, JSON.stringify(altos));

  // El alto normal de cada tipo de pista lo pone el estilo: es también lo mínimo.
  function normal(fila) {
    const antes = fila.style.height;
    fila.style.height = '';
    const h = fila.offsetHeight;
    fila.style.height = antes;
    return h;
  }

  function aplicar(fila) {
    const alto = altos[fila.dataset.alto];
    fila.style.height = alto && !fila.classList.contains('plegada') ? `${alto}px` : '';
    if (!fila.classList.contains('filaMaster')) return;
    const hueco = filas.querySelector('.huecoMaster');
    if (hueco) hueco.style.height = `${Math.max(HUECO_MINIMO, HUECO - (fila.offsetHeight - normal(fila)))}px`;
  }

  // El que se desplaza hacia abajo cuando las pistas no caben.
  function corredor() {
    for (let n = filas; n; n = n.parentElement) if (n.scrollHeight > n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
    return null;
  }

  function tirador(fila, lado) {
    const t = document.createElement('div');
    t.className = `tiraAlto ${lado}`;
    t.title = 'Arrastra para agrandar la pista · doble clic = tamaño normal';
    t.innerHTML = '<svg viewBox="0 0 10 12" aria-hidden="true"><path d="M5 1 8.5 5h-7ZM5 11 1.5 7h7Z"/></svg>';
    t.onclick = (e) => e.stopPropagation();
    t.ondblclick = (e) => {
      e.stopPropagation();
      delete altos[fila.dataset.alto];
      guardar(); aplicar(fila); alCambiar();
    };
    t.onpointerdown = (e) => {
      if (e.button > 0 || fila.classList.contains('plegada')) return;
      e.preventDefault(); e.stopPropagation();
      const desde = fila.offsetHeight, minimo = normal(fila), y0 = e.clientY;
      const caja = corredor(), scroll0 = caja?.scrollTop || 0;
      const mover = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        const dy = (ev.clientY - y0) * (lado === 'arriba' ? -1 : 1);
        const alto = Math.round(Math.min(MAXIMO, Math.max(minimo, desde + dy)));
        altos[fila.dataset.alto] = alto;
        const antes = caja?.scrollHeight;
        aplicar(fila);
        // Tirando desde arriba, el borde de abajo se queda quieto: se corre la vista lo que creció.
        if (lado === 'arriba' && caja) caja.scrollTop = scroll0 + (caja.scrollHeight - antes);
        alCambiar();
      };
      const soltar = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        removeEventListener('pointermove', mover);
        removeEventListener('pointerup', soltar);
        removeEventListener('pointercancel', soltar);
        if (altos[fila.dataset.alto] <= minimo) delete altos[fila.dataset.alto];
        guardar();
      };
      addEventListener('pointermove', mover);
      addEventListener('pointerup', soltar);
      addEventListener('pointercancel', soltar);
    };
    return t;
  }

  // Al Master solo se le tira desde arriba; a la primera pista (el clic), solo desde abajo.
  function preparar(fila, clave, lados) {
    fila.dataset.alto = clave;
    fila.querySelector('.cabeza').append(...lados.map((lado) => tirador(fila, lado)));
    aplicar(fila);
  }

  return { preparar, aplicar };
}
