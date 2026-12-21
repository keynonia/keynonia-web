// Candado del Master (Set List y DAW): parte siempre cerrado, para que nadie mueva el volumen general sin querer.
// No se recuerda: cada vez que se abre el programa vuelve a estar puesto.
const MANDOS = '#master, .filaMaster input.vol, .filaMaster select';
const ICONO = (cerrado) => `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="${cerrado ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 7.6-1.7'}"/></svg>`;
let cerrado = true;

export function aplicarCandado() {
  for (const m of document.querySelectorAll(MANDOS)) m.disabled = cerrado;
  for (const b of document.querySelectorAll('.candado')) {
    if (b.dataset.cerrado === String(cerrado)) continue;
    b.dataset.cerrado = String(cerrado);
    b.innerHTML = ICONO(cerrado);
    b.title = cerrado ? 'Master bloqueado: toca para poder moverlo' : 'Master libre: toca para bloquearlo';
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(cerrado));
  }
}

export function crearCandado() {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'candado';
  b.onclick = (e) => { e.stopPropagation(); cerrado = !cerrado; aplicarCandado(); };
  return b;
}
