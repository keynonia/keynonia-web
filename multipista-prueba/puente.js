// Cuenta al Puente (el de este computador) en qué sección va, para los aparatos de la red local.
// Por ahora solo cuando el multipista corre en este computador; en keynonia.com no se intenta.
const AQUI = ['localhost', '127.0.0.1'].includes(location.hostname);
const BASE = 'http://127.0.0.1:8123';

let ultimo = '';
export function contar(estado) {
  if (!AQUI) return;
  const texto = JSON.stringify(estado);
  if (texto === ultimo) return;
  ultimo = texto;
  fetch(`${BASE}/estado`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: texto })
    .catch(() => { ultimo = ''; });   // sin Puente no pasa nada
}

// La dirección que hay que abrir en los otros aparatos, o '' si no hay Puente o no hay red.
export async function direccion() {
  if (!AQUI) return '';
  try { return (await (await fetch(`${BASE}/direccion`)).json()).direcciones[0] || ''; } catch { return ''; }
}
