// Conexión en vivo entre los Multipista abiertos con la misma cuenta (para manejar uno desde otro).
// Usa el canal privado «multipista-control:<usuario>» de Supabase Realtime: la base solo deja entrar a su dueño.
// Aquí no hay nada de la música: solo entrar, saber quién más está y pasar mensajes.
const LATIDO = 25000;
const REINTENTOS = [2000, 5000, 15000, 60000];

export function crearRed({ url, clave, ficha, usuario, correo, yo, alMensaje, alCambiar }) {
  let ws = null, tema = '', num = 0, entrada = '', unido = false, intento = 0;
  let deQuien = '', plazo = 0, latido = 0, sinRespuesta = false, ultimaFicha = '', turno = 0;
  const presentes = new Map();      // equipo → Map(ref → datos): el mismo equipo puede dar señal dos veces al reconectar

  const otros = () => [...presentes.entries()].filter(([id, m]) => id !== yo().id && m.size).map(([, m]) => [...m.values()].at(-1));
  const estado = () => ({ unido, otros: otros() });
  const mandar = (topic, event, payload, ref = String(++num)) => {
    if (ws?.readyState !== 1) return false;
    ws.send(JSON.stringify({ topic, event, payload, ref, join_ref: entrada || null }));
    return true;
  };

  function sumar(lista) {
    for (const [id, { metas = [] }] of Object.entries(lista || {})) {
      if (!presentes.has(id)) presentes.set(id, new Map());
      for (const { phx_ref: ref, ...datos } of metas) presentes.get(id).set(ref, datos);
    }
  }
  function restar(lista) {
    for (const [id, { metas = [] }] of Object.entries(lista || {})) {
      for (const m of metas) presentes.get(id)?.delete(m.phx_ref);
      if (!presentes.get(id)?.size) presentes.delete(id);
    }
  }

  function soltar() {
    clearInterval(latido); clearTimeout(plazo);
    const viejo = ws;
    ws = null; unido = false; entrada = ''; presentes.clear();
    if (viejo) { viejo.onclose = viejo.onmessage = viejo.onopen = viejo.onerror = null; try { viejo.close(); } catch { /* ya cerrado */ } }
  }
  function reintentar() {
    soltar();
    alCambiar(estado());
    plazo = setTimeout(conectar, REINTENTOS[Math.min(intento++, REINTENTOS.length - 1)]);
  }

  async function conectar() {
    soltar();
    deQuien = correo();
    if (!deQuien || !navigator.onLine) return alCambiar(estado());
    const este = ++turno;
    let id, f;
    try { [id, f] = [await usuario(), await ficha()]; } catch { if (este === turno) reintentar(); return; }
    if (este !== turno || deQuien !== correo()) return;
    tema = `realtime:multipista-control:${id}`;
    ultimaFicha = f;
    ws = new WebSocket(`${url}/realtime/v1/websocket?apikey=${encodeURIComponent(clave)}&vsn=1.0.0`);
    ws.onopen = () => {
      sinRespuesta = false;
      entrada = String(++num);
      mandar(tema, 'phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: yo().id, enabled: true }, private: true }, access_token: f }, entrada);
      latido = setInterval(() => {
        if (sinRespuesta) return reintentar();      // la conexión quedó muerta sin avisar (cambio de wifi, equipo dormido)
        sinRespuesta = true;
        mandar('phoenix', 'heartbeat', {});
        renovar();
      }, LATIDO);
    };
    ws.onclose = ws.onerror = reintentar;
    ws.onmessage = ({ data }) => {
      let m;
      try { m = JSON.parse(data); } catch { return; }
      sinRespuesta = false;
      if (m.topic !== tema) return;
      if (m.event === 'phx_reply' && m.ref === entrada) {
        if (m.payload?.status !== 'ok') { intento = REINTENTOS.length; return reintentar(); }   // la base no dejó entrar: insistir seguido no sirve
        unido = true; intento = 0;
        anunciar();
        return alCambiar(estado());
      }
      if (m.event === 'phx_close' || m.event === 'phx_error') return reintentar();
      if (m.event === 'presence_state') { presentes.clear(); sumar(m.payload); return alCambiar(estado()); }
      if (m.event === 'presence_diff') { sumar(m.payload.joins); restar(m.payload.leaves); return alCambiar(estado()); }
      if (m.event === 'broadcast') alMensaje(m.payload.event, m.payload.payload || {});
    };
  }

  // La sesión se renueva cada hora: el canal necesita la ficha nueva o la base lo cierra.
  async function renovar() {
    try {
      const f = await ficha();
      if (f !== ultimaFicha && mandar(tema, 'access_token', { access_token: f })) ultimaFicha = f;
    } catch { /* se intenta en el próximo latido */ }
  }

  const anunciar = () => mandar(tema, 'presence', { type: 'presence', event: 'track', payload: yo() });
  const difundir = (evento, carga) => unido && mandar(tema, 'broadcast', { type: 'broadcast', event: evento, payload: carga });

  addEventListener('online', () => { intento = 0; conectar(); });
  addEventListener('offline', () => { soltar(); alCambiar(estado()); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !unido) { intento = 0; conectar(); } });
  setInterval(() => { if (correo() !== deQuien) { intento = 0; conectar(); } }, 3000);   // entró, salió o cambió de cuenta
  conectar();
  return { difundir, anunciar, estado };
}
