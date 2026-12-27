// Modo control: esta pantalla maneja otro equipo de la misma cuenta. Se decide al abrir y dura hasta elegir «este equipo».
// En este modo nada se guarda aquí ni en la nube: las canciones que se ven son copias en memoria de las del otro equipo.
export const CONTROL = (() => { try { return JSON.parse(sessionStorage.getItem('km-control')); } catch { return null; } })();
export const entrarControl = (equipo) => { sessionStorage.setItem('km-control', JSON.stringify(equipo)); location.reload(); };
export const salirControl = () => { sessionStorage.removeItem('km-control'); location.reload(); };
// Tareas de fondo que solo tienen sentido donde suena la música.
export const cada = CONTROL ? () => 0 : (f, ms) => setInterval(f, ms);
if (CONTROL) {
  // Última barrera: aunque algo lo intentara, no sale ninguna escritura a la nube. Solo se permite renovar la sesión.
  const original = window.fetch.bind(window);
  window.fetch = (que, op) => {
    const u = new URL(que?.url || que, location.href);
    return u.origin === location.origin || /^(blob|data):$/.test(u.protocol) || u.pathname.startsWith('/auth/v1/')
      ? original(que, op) : Promise.reject(new Error('manejando otro equipo'));
  };
}
