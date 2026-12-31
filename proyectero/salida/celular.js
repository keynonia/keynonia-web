const puenteCel = window.puente ?? (() => {
  let n = 0; const esperan = new Map(), oyen = []; addEventListener('message', e => { if (e.source !== parent || !e.data?.cel) return; const { cel, r, error, aviso } = e.data; if (cel === 'aviso') return oyen.forEach(f => f(...aviso)); const x = esperan.get(cel); esperan.delete(cel); if (x) error ? x[1](new Error(error)) : x[0](r); });
  return { celular: (o, id, x) => new Promise((si, no) => { esperan.set(++n, [si, no]); parent.postMessage({ celPide: n, o, id, x }, '*'); }), alCelular: f => oyen.push(f) };
})();
if (window.puente) {
  const marcos = new Map(), manda = (w, x) => w.postMessage(x, '*'), suelta = w => { for (const [id, n] of marcos.get(w) ?? []) for (let i = 0; i < n; i++) puente.celular('dejar', id).catch(() => {}); marcos.delete(w); };
  addEventListener('message', async e => {
    const d = e.data, w = e.source; if (!d?.celPide || !['lista', 'ver', 'dejar', 'clave'].includes(d.o) || ![...document.querySelectorAll('iframe')].some(f => f.contentWindow === w)) return; if (!marcos.has(w)) marcos.set(w, new Map());
    const m = marcos.get(w), id = d.id; if (d.o === 'ver') m.set(id, (m.get(id) ?? 0) + 1); if (d.o === 'dejar') { if (!m.get(id)) return; m.set(id, m.get(id) - 1); }
    try { manda(w, { cel: d.celPide, r: await puente.celular(d.o, id, d.x) }); } catch (f) { manda(w, { cel: d.celPide, error: f.message }); }
  });
  puente.alCelular((que, id, x) => { for (const [w, m] of marcos) if (w.closed) suelta(w); else if (que === 'cambio' || m.get(id)) manda(w, { cel: 'aviso', aviso: [que, id, x] }); });
}
const KCAM = 'kcam:', oyenCel = new Map(), celulares = async () => { try { return await puenteCel.celular('lista'); } catch { return []; } };
puenteCel.alCelular((que, id, x) => { if (que === 'cambio') { navigator.mediaDevices.dispatchEvent(new Event('devicechange')); return; } for (const f of oyenCel.get(id) ?? []) f(que, x); });
const celularDe = async f => { if (!f.aparato?.startsWith(KCAM) && !/^Proyectero Cam \d+$/.test(f.dispositivo ?? '')) return null; const l = await celulares(); return l.find(c => KCAM + c.id === f.aparato) ?? l.find(c => c.nombre === f.dispositivo) ?? { id: null }; };
async function flujoCelular(cel, f) {
  if (!cel.id || !cel.conectado) throw new DOMException('no está', 'NotFoundError');
  const pista = new MediaStreamTrackGenerator({ kind: 'video' }), escribe = pista.writable.getWriter(), flujo = new MediaStream([pista]), S = { decodificar: [], total: [], cuadros: [] }; let dec = null, cfg = null, espera = true, vive = true, quieta = false, vigia = 0, listo, falla, ultimo = 0; const entradas = new Map();
  const primera = new Promise((si, no) => { listo = si; falla = no; }), pide = () => puenteCel.celular('clave', cel.id).catch(() => {}), anota = (l, v) => { l.push(v); if (l.length > 90) l.shift(); }, hoy = () => performance.timeOrigin + performance.now();
  function sale(c) {
    const e = entradas.get(c.timestamp); entradas.delete(c.timestamp); if (!vive) return c.close(); const t = hoy(); ultimo = t; if (e) { anota(S.decodificar, t - e.llego); if (e.captura !== null) anota(S.total, t - e.captura); } S.cuadros.push(t); while (t - S.cuadros[0] > 2000) S.cuadros.shift();
    S.ancho = c.displayWidth; S.alto = c.displayHeight; escribe.write(c).catch(() => c.close()); if (quieta) { quieta = false; pista.dispatchEvent(new Event('unmute')); } listo?.(); listo = null;
  }
  function armar() { try { dec?.close(); } catch { /* ya cerrado */ } entradas.clear(); espera = true; dec = new VideoDecoder({ output: sale, error: e => { console.warn('Video del celular:', e.message); if (vive) { armar(); pide(); } } }); dec.configure({ codec: cfg.codec, codedWidth: cfg.ancho, codedHeight: cfg.alto, optimizeForLatency: true, rotation: cfg.giro }); }
  const oye = (que, x) => {
    if (que === 'config') { if (x && JSON.stringify([x.codec, x.ancho, x.alto, x.giro, [...x.csd]]) !== cfg?.firma) { cfg = { ...x, firma: JSON.stringify([x.codec, x.ancho, x.alto, x.giro, [...x.csd]]) }; armar(); } return; }
    if (que !== 'video' || !cfg) return; if (x.hueco && !x.clave) { espera = true; pide(); } if (dec.decodeQueueSize > 6 && !x.clave) { espera = true; pide(); }
    if (espera && !x.clave) return; espera = false; let datos = x.datos; if (x.clave) { datos = new Uint8Array(cfg.csd.length + x.datos.length); datos.set(cfg.csd); datos.set(x.datos, cfg.csd.length); }
    entradas.set(x.us, { llego: hoy(), captura: x.captura }); if (entradas.size > 60) entradas.delete(entradas.keys().next().value); try { dec.decode(new EncodedVideoChunk({ type: x.clave ? 'key' : 'delta', timestamp: x.us, data: datos })); } catch (e) { console.warn('Video del celular:', e.message); armar(); pide(); }
  };
  if (!oyenCel.has(cel.id)) oyenCel.set(cel.id, new Set()); oyenCel.get(cel.id).add(oye);
  const fin = () => { if (!vive) return; vive = false; clearInterval(vigia); oyenCel.get(cel.id)?.delete(oye); try { dec?.close(); } catch { /* ya cerrado */ } escribe.close().catch(() => {}); puenteCel.celular('dejar', cel.id).catch(() => {}); };
  vigia = setInterval(() => { if (!listo && !quieta && hoy() - ultimo > 1200) { quieta = true; pista.dispatchEvent(new Event('mute')); pide(); } }, 300);
  const parar = pista.stop.bind(pista); pista.stop = () => { fin(); parar(); }; const media = l => l.length ? [...l].sort((a, b) => a - b)[l.length >> 1] : null;
  pista.getSettings = () => ({ width: S.ancho, height: S.alto, frameRate: S.cuadros.length > 1 ? (S.cuadros.length - 1) / ((S.cuadros.at(-1) - S.cuadros[0]) / 1000) : cfg?.cps ?? 0 }); pista.getCapabilities = () => ({ width: { max: 1920 }, height: { max: 1080 }, frameRate: { max: 30 } }); pista.medidas = () => ({ retraso: media(S.total), decodificar: media(S.decodificar) });
  const tope = setTimeout(() => falla(new DOMException('sin imagen', 'NotFoundError')), 6000);
  try { oye('config', await puenteCel.celular('ver', cel.id, { ancho: f.ancho || 1920, alto: f.alto || 1080, cps: f.cps || 30 })); await primera; } catch (e) { pista.stop(); throw e; } finally { clearTimeout(tope); }
  return flujo;
}
