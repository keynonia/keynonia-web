// Oye los avisos «letra» del proyectero por el canal público «mt-puesto-<organización>»: alguien cambió la letra de una canción.
// SOLO ESCUCHA, y solo mientras la vista Proyectero está abierta. El aviso no trae la letra: quien escucha la vuelve a leer de la base.
const LATIDO = 25000;

export function crearOido({ url, clave, alAviso, alUnirse = () => {}, Socket = globalThis.WebSocket, reintento = 3000 }) {
  let canal = null, ws = null, latido = 0, reloj = 0, n = 0;
  function soltar() {
    clearInterval(latido); clearTimeout(reloj);
    const w = ws;
    ws = null;
    if (w) { w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(); } catch { /* ya estaba cerrado */ } }
  }
  function conectar() {
    soltar();
    if (!canal) return;
    const tema = `realtime:${canal}`, w = ws = new Socket(`${url}/realtime/v1/websocket?apikey=${encodeURIComponent(clave)}&vsn=1.0.0`);
    let contesta = true;
    const caido = () => { soltar(); reloj = setTimeout(conectar, reintento); };
    const mandar = (topic, event, payload) => { const ref = String(++n); w.send(JSON.stringify({ topic, event, payload, ref, join_ref: event === 'phx_join' ? ref : null })); };
    w.onopen = () => {
      mandar(tema, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: false } });
      latido = setInterval(() => {
        if (!contesta) return caido();      // quedó muerta sin avisar (cambio de wifi, equipo dormido)
        contesta = false;
        try { mandar('phoenix', 'heartbeat', {}); } catch { caido(); }
      }, LATIDO);
    };
    w.onmessage = ({ data }) => {
      contesta = true;
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (m.topic !== tema) return;
      if (m.event === 'phx_reply') { if (m.payload?.status === 'ok') alUnirse(); }
      else if (m.event === 'phx_close' || m.event === 'phx_error') caido();
      else if (m.event === 'broadcast' && m.payload?.event === 'letra') alAviso(m.payload.payload || {});
    };
    w.onclose = w.onerror = caido;
  }
  return { oir(nuevo) { if (nuevo === canal) return; canal = nuevo; conectar(); } };
}
