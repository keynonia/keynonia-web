// ASIO: solo existe en el programa de Windows (en el navegador, la tablet y el celular no).
import { ponerActivas } from './salidas.js';
import { CONTROL } from './modo.js';
const puente = CONTROL ? null : window.escritorioAsio;   // manejando otro equipo, la interfaz de este no se toca
const GUARDADA = 'km-asio';

// Qué salidas dejó activas el usuario en cada interfaz: { total, claves: ['p1', 'm3'…] }, o null si nunca eligió (todas).
const deInterfaz = (nombre) => `km-asio-salidas:${nombre}`;
export function salidasElegidas(nombre) {
  try {
    const g = JSON.parse(localStorage.getItem(deInterfaz(nombre)));
    return g?.total && Array.isArray(g.claves) ? g : null;
  } catch { return null; }
}
export const guardarSalidas = (nombre, total, claves) => localStorage.setItem(deInterfaz(nombre), JSON.stringify({ total, claves }));
// Los números de salida que ocupa cada clave: 'm3' → 3 · 'p3' → 3 y 4.
const cables = (claves) => [...new Set(claves.flatMap((c) => { const n = Number(c.slice(1)); return c[0] === 'm' ? [n] : [n, n + 1]; }))].sort((a, b) => a - b);
// La salida del Master queda siempre activa: sin ella no se oiría nada.
function clavesActivas(motor, nombre) {
  const g = salidasElegidas(nombre);
  if (!g) return null;
  const [, tipo, n] = /^([mp])(\d+)$/.exec(motor.salidaMaster || '') || [];
  const master = tipo && Number(n) + (tipo === 'p' ? 1 : 0) <= g.total ? tipo + Number(n) : 'p1';
  return [...new Set([...g.claves, master])];
}

// Salidas activas de un dispositivo que no es ASIO. null = todas (nunca eligió, o el dispositivo cambió de cantidad de salidas).
export function activasEn(motor, nombre) {
  const g = salidasElegidas(nombre);
  if (!g || g.total !== motor.salidas) return null;
  const claves = clavesActivas(motor, nombre);
  return { claves, numeros: cables(claves) };
}

export const hayAsio = () => !!puente;
export const asioGuardada = () => localStorage.getItem(GUARDADA) || '';
export const listarAsio = () => puente.listar();

const esperarPuerto = () => new Promise((bien, mal) => {
  const oir = (e) => {
    if (e.source !== window || e.data?.tipo !== 'asio-puerto' || !e.ports[0]) return;
    removeEventListener('message', oir);
    clearTimeout(reloj);
    bien(e.ports[0]);
  };
  const reloj = setTimeout(() => { removeEventListener('message', oir); mal(new Error('ASIO no respondió')); }, 9000);
  addEventListener('message', oir);
});

export async function ponerAsio(motor, nombre) {
  const puerto = esperarPuerto();
  puerto.catch(() => {});
  try {
    const claves = clavesActivas(motor, nombre);
    const info = await puente.abrir(nombre, motor.ctx.sampleRate, claves && cables(claves));
    ponerActivas(claves);
    await motor.usarAsio(info.salidas, await puerto, info.activas);
    localStorage.setItem(GUARDADA, nombre);
    return info;
  } catch (e) {
    await quitarAsio(motor, false);
    throw e;
  }
}

// olvidar = false: se vuelve al sonido normal, pero la próxima vez se intenta de nuevo con ASIO.
export async function quitarAsio(motor, olvidar = true) {
  if (olvidar) localStorage.removeItem(GUARDADA);
  ponerActivas(null);
  await motor.dejarAsio();
  await puente.cerrar().catch(() => {});
}

export const alCaerAsio = (hacer) => puente?.alCaer(hacer);
