// Caja negra: guarda los últimos eventos y errores para poder explicar qué pasó si algo falla en vivo.
// Queda en este equipo (localStorage) y sobrevive a recargar la página.
const CLAVE = 'km-registro';
const MAXIMO = 400;
let filas = [];
try { filas = JSON.parse(localStorage.getItem(CLAVE) || '[]'); } catch { /* sin registro previo */ }
let pendiente = null;
// Se puede apagar desde Configuraciones; de fábrica queda encendido.
let activo = true;
try { activo = localStorage.getItem('km-registro-activo') !== '0'; } catch { /* sin almacenamiento */ }
export const registroActivo = () => activo;
export function ponerRegistro(si) {
  activo = !!si;
  try { localStorage.setItem('km-registro-activo', si ? '1' : '0'); } catch { /* sin almacenamiento */ }
}

export function registrar(tipo, detalle = '') {
  if (!activo) return;
  const hora = new Date().toISOString().replace('T', ' ').slice(0, 23);
  filas.push([hora, tipo, String(detalle?.stack || detalle).slice(0, 400)]);
  if (filas.length > MAXIMO) filas.splice(0, filas.length - MAXIMO);
  clearTimeout(pendiente);
  pendiente = setTimeout(() => { try { localStorage.setItem(CLAVE, JSON.stringify(filas)); } catch { /* lleno */ } }, 300);
}
export const registroEnTexto = () => filas.map((f) => f.join('  ')).join('\n');

addEventListener('error', (e) => registrar('ERROR', `${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
addEventListener('unhandledrejection', (e) => registrar('PROMESA', e.reason));
