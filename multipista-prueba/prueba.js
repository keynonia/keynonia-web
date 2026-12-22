// La versión de pruebas (keynonia.com/multipista-prueba/) es la misma aplicación, pero solo la pueden usar estas cuentas.
// Las demás ven un aviso y nada más: aunque lleguen al enlace, no pueden usar nada.
export const esPrueba = /\/multipista-prueba(\/|$)/.test(location.pathname);
export const CUENTAS_PRUEBA = ['matias.keynonia@gmail.com', 'matias.vrsantiago@gmail.com', 'matias.molina.zamora@gmail.com'];
export const puedeProbar = (correo) => CUENTAS_PRUEBA.includes(String(correo || '').trim().toLowerCase());

// Una cinta naranja que no se puede confundir con la versión real; y que los buscadores no la listen.
export function marcarPrueba() {
  document.title = 'Multipista · PRUEBA';
  const meta = document.createElement('meta');
  meta.name = 'robots'; meta.content = 'noindex';
  document.head.append(meta);
  const cinta = document.createElement('div');
  cinta.textContent = 'PRUEBA';
  cinta.setAttribute('aria-hidden', 'true');
  cinta.style.cssText = 'position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:99998;padding:0 12px;border-radius:0 0 8px 8px;background:#ff7a00;color:#000;font:800 10px/14px system-ui,sans-serif;letter-spacing:.14em;pointer-events:none';
  document.body.append(cinta);
}

// Pantalla de aviso para una cuenta que no puede probar: tapa todo y no deja usar nada.
export function bloquearPrueba(correo, cambiarCuenta) {
  for (const n of document.body.children) n.inert = true;
  const caja = document.createElement('div');
  caja.id = 'bloqueoPrueba';
  caja.style.cssText = 'position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:24px;background:#0b0b0d;color:#f2f2f2;font:16px/1.5 system-ui,sans-serif;text-align:center';
  const dentro = document.createElement('div');
  dentro.style.cssText = 'max-width:420px;display:flex;flex-direction:column;gap:14px;align-items:center';
  const t = (tag, texto, css = '') => { const e = document.createElement(tag); e.textContent = texto; e.style.cssText = css; return e; };
  const boton = (texto, css, hacer) => { const b = t('button', texto, `padding:12px 22px;border:0;border-radius:12px;font:600 15px system-ui,sans-serif;cursor:pointer;${css}`); b.onclick = hacer; return b; };
  const ir = boton('Ir a Multipista', 'background:#2f6df6;color:#fff', () => location.assign('../multipista/'));
  const otra = boton('Entrar con otra cuenta', 'background:#26262b;color:#f2f2f2', cambiarCuenta);
  dentro.append(
    t('h2', 'Multipista · versión de pruebas', 'margin:0;font-size:22px'),
    t('p', 'Esta versión es privada: solo la usan quienes la están probando.', 'margin:0'),
    t('p', `Entraste con ${correo}.`, 'margin:0;color:#9a9aa3;font-size:14px'),
    ir, otra,
    t('small', '«Entrar con otra cuenta» también cierra tu sesión en Multipista.', 'color:#9a9aa3'));
  caja.append(dentro);
  document.body.append(caja);
}
