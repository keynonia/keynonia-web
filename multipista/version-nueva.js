// La franja «Actualización disponible», solo en el programa de Windows (la web se actualiza sola).
// Misma forma que la huincha del Proyectero. Nada se baja ni se instala sin tocar el botón.
//  · Con música andando no aparece: espera un minuto de silencio, para no mover los botones en medio del culto.
//  · Si algo suena, nunca instala sola: queda «lista» y pregunta antes de cortar el sonido.
const SILENCIO = 60000;
const fila = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };

export function crearVersionNueva({ puente, franja, boton, sonando, impide, aviso, silencio = SILENCIO }) {
  if (!puente) return null;
  let x = null, luego = null, vista = null, pregunta = false, yendo = false, ultimoSonido = -Infinity;

  const tecla = (texto, hacer, clase = '') => { const b = fila('button', { type: 'button', className: clase, textContent: texto }); b.onclick = hacer; return b; };
  const despues = () => tecla('Después', () => { luego = x.nueva; pregunta = false; pintar(); }, 'luego');
  const callado = () => !sonando() && performance.now() - ultimoSonido > silencio;

  function pintar() {
    if (sonando()) ultimoSonido = performance.now();
    const hay = !!x && x.estado !== 'nada' && (x.estado === 'bajando' || luego !== x.nueva);
    if (hay && vista !== x.nueva && (x.estado === 'bajando' || callado())) vista = x.nueva;   // una vez a la vista se queda quieta
    const ver = hay && vista === x.nueva;
    if (!hay) vista = null;
    franja.hidden = !ver;
    if (!ver) { franja.dataset.f = ''; return; }
    if (x.estado !== 'lista' || !sonando()) pregunta = false;
    const mal = !!x.error && x.estado === 'hay';
    const firma = [x.estado, x.nueva, mal && x.error, pregunta, yendo].join('|');
    franja.classList.toggle('falla', mal);
    if (franja.dataset.f !== firma) {
      franja.dataset.f = firma;
      if (yendo) franja.replaceChildren(fila('span', { textContent: 'Instalando… Multipista se abre de nuevo solo.' }));
      else if (x.estado === 'bajando') franja.replaceChildren(fila('span'), fila('i'));
      else if (pregunta) franja.replaceChildren(fila('span', { textContent: 'Está sonando. La música se corta mientras se instala, menos de un minuto.' }), tecla('Detener e instalar', () => instalar(true)), tecla('Cancelar', () => { pregunta = false; pintar(); }, 'luego'));
      else if (x.estado === 'lista') franja.replaceChildren(fila('span', {}, fila('b', { textContent: 'Actualización lista. ' }), 'Multipista se cierra y se abre de nuevo.'), tecla('Instalar', () => instalar()), despues());
      else franja.replaceChildren(fila('span', {}, fila('b', { textContent: mal ? x.error : 'Actualización disponible' }), mal ? '' : ` · versión ${x.nueva}`), tecla(mal ? 'Intentar de nuevo' : 'Actualizar', actualizar), despues());
    }
    if (x.estado === 'bajando' && !yendo) {
      const p = Math.round((x.va ?? 0) * 100);
      franja.querySelector('span').textContent = `Bajando la actualización… ${p} %`;
      franja.querySelector('i').style.width = `${p}%`;
    }
  }
  async function actualizar() {
    luego = null;
    try { x = await puente.pedir('bajar'); } catch { return; }   // el motivo ya quedó escrito en la franja
    pintar();
    if (x.estado === 'lista' && !sonando() && !impide() && !document.querySelector('dialog[open]')) await instalar();
  }
  async function instalar(si = false) {
    const motivo = impide();
    if (motivo) return aviso(motivo, 5000);
    if (sonando() && !si) { pregunta = true; return pintar(); }
    yendo = true; pregunta = false; pintar();
    try { await puente.pedir('instalar'); } catch { yendo = false; pintar(); return aviso('No se pudo instalar. Inténtalo de nuevo.', 5000); }
    setTimeout(() => { yendo = false; pintar(); }, 10000);   // si algo impidió cerrar, vuelve el botón
  }
  async function buscar() {
    boton.disabled = true; boton.textContent = 'Buscando…';
    let y = null;
    try { y = await puente.pedir('buscar'); } catch { /* se dice abajo */ }
    boton.disabled = false;
    if (y) x = y;
    if (y && y.estado !== 'nada') { luego = null; vista = y.nueva; }   // la pidió: se muestra al tiro
    boton.textContent = y?.nueva ? `Hay una nueva: ${y.nueva}` : !y || y.sinRed ? 'Sin internet' : 'Está al día';
    pintar();
  }
  boton.hidden = false;
  boton.onclick = buscar;
  puente.alCambiar((y) => { x = y; pintar(); });
  puente.pedir('estado').then((y) => { x ??= y; pintar(); }).catch(() => {});
  for (const q of ['online', 'offline']) addEventListener(q, () => puente.pedir('buscar').catch(() => {}));
  setInterval(pintar, 1000);
  return { pintar };
}
