// ASIO: solo existe en el programa de Windows (en el navegador, la tablet y el celular no).
const puente = window.escritorioAsio;
const GUARDADA = 'km-asio';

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
    const info = await puente.abrir(nombre, motor.ctx.sampleRate);
    await motor.usarAsio(info.salidas, await puerto);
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
  await motor.dejarAsio();
  await puente.cerrar().catch(() => {});
}

export const alCaerAsio = (hacer) => puente?.alCaer(hacer);
