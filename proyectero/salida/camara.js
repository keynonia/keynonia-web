const RUIDO_NO = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, FALLAS_CAM = { NotFoundError: 'falta', OverconstrainedError: 'falta', NotAllowedError: 'permiso' };
const DICE_CAM = { abriendo: 'Conectando la cámara…', falta: 'La cámara no está conectada', ocupada: 'Otro programa está usando la cámara', permiso: 'Windows no deja usar la cámara', quieta: 'La cámara dejó de mandar imagen' };
async function aparatoDe(clase, id, nombre, primero) {
  const l = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === clase && !['default', 'communications'].includes(d.deviceId)), d = l.find(x => id && x.deviceId === id && (!nombre || x.label === nombre)) ?? l.find(x => nombre && x.label === nombre) ?? (primero ? l[0] : null);
  if (!d) throw new DOMException('no está', 'NotFoundError'); return d;
}
const abiertasCam = new Map(), claveCam = f => JSON.stringify([f.dispositivo, f.aparato, f.ancho, f.alto, f.cps]);
function tomarCam(f) {
  const k = claveCam(f); let x = abiertasCam.get(k); if (x?.flujo && !x.flujo.active) { abiertasCam.delete(k); x = null; }
  if (!x) { x = { usos: 0, flujo: null }; x.lista = (async () => { const cel = await celularDe(f); if (cel) return x.flujo = await flujoCelular(cel, f); const d = await aparatoDe('videoinput', f.aparato, f.dispositivo, f.primera); return x.flujo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { deviceId: { exact: d.deviceId }, width: { ideal: f.ancho || 1920 }, height: { ideal: f.alto || 1080 }, ...(f.cps ? { frameRate: { ideal: f.cps } } : {}) } }); })(); x.lista.catch(() => { if (abiertasCam.get(k) === x) abiertasCam.delete(k); }); abiertasCam.set(k, x); }
  x.usos++; let mia = true; return { lista: x.lista, soltar() { if (!mia) return; mia = false; setTimeout(() => { if (--x.usos) return; if (abiertasCam.get(k) === x) abiertasCam.delete(k); x.lista.then(s => s.getTracks().forEach(t => t.stop()), () => {}); }, 800); } };
}
function relevo(caja, f, ms = 0) {
  for (const v of [...caja.children]) if (!f || !v.puesta) v.remove(); if (!f) return null; const hay = [...caja.children], n = camaraViva(f, { suave: !hay.length }); caja.append(n); if (!hay.length) { n.puesta = true; return n; }
  n.style.opacity = 0; n.video.addEventListener('playing', () => { if (!n.isConnected) return; n.puesta = true; n.style.opacity = ''; const fin = () => hay.forEach(v => v.remove()); if (ms) n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'linear' }).onfinish = fin; else fin(); }, { once: true }); return n;
}
function camaraViva(f, { sonido = false, aviso = false, suave = false } = {}) {
  const c = nodo('div', 'fondoL camL'), v = nodo('video'), dice = aviso ? nodo('p', 'diceCam') : null; v.autoplay = v.muted = v.playsInline = true; v.style.objectFit = { mantener: 'contain', estirar: 'fill' }[f.proporcion] ?? 'cover'; c.append(v); if (dice) c.append(dice);
  let vive = true, toma = null, reloj = 0, tarde = suave, turno = 0, micro = null, oye = sonido && f.audio ? { audio: f.audio, audioId: f.audioId, volumen: f.volumen } : null, vezO = 0; const nace = performance.now(); const pista = () => v.srcObject?.getVideoTracks()[0];
  const estado = e => { if (c.dataset.estado === e) return; c.dataset.estado = e; if (dice) { dice.textContent = DICE_CAM[e] ?? ''; dice.hidden = !DICE_CAM[e]; } c.dispatchEvent(new CustomEvent('camara', { bubbles: true, detail: e })); };
  const suelta = () => { toma?.soltar(); toma = null; }, luego = t => { clearTimeout(reloj); reloj = setTimeout(conectar, t); };
  async function conectar() {
    clearTimeout(reloj); if (!vive) return; const mio = ++turno; suelta(); const t = toma = tomarCam(f);
    try {
      const s = await t.lista; if (!vive || mio !== turno) return; const p = s.getVideoTracks()[0];
      p.addEventListener('ended', () => { if (vive && mio === turno) { tarde = true; estado('falta'); v.srcObject = null; luego(700); } }); p.addEventListener('mute', () => vive && mio === turno && estado('quieta')); p.addEventListener('unmute', () => vive && mio === turno && v.videoWidth && estado('viva'));
      v.srcObject = s; v.play().catch(() => {});
    } catch (e) { if (!vive || mio !== turno) return; suelta(); tarde = true; estado(FALLAS_CAM[e.name] ?? 'ocupada'); v.dispatchEvent(new Event('falla')); luego(2500); }
  }
  v.addEventListener('playing', () => { estado('viva'); if (tarde || performance.now() - nace > 1450) { tarde = suave; v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 }); } });
  async function oir() {
    if (!vive || !oye) return; const mio = ++vezO, soy = () => vive && mio === vezO; try { const d = await aparatoDe('audioinput', oye.audioId, oye.audio), s = await navigator.mediaDevices.getUserMedia({ video: false, audio: { deviceId: { exact: d.deviceId }, ...RUIDO_NO } }); if (!soy()) return s.getTracks().forEach(t => t.stop()); micro = nodo('audio'); micro.autoplay = true; micro.volume = (oye.volumen ?? 100) / 100; micro.srcObject = s; c.append(micro); s.getAudioTracks()[0].addEventListener('ended', () => { if (!soy()) return; micro?.remove(); micro = null; setTimeout(() => soy() && oir(), 1500); }); micro.play().catch(() => {}); }
    catch { if (soy()) setTimeout(() => soy() && oir(), 4000); }
  }
  const callar = () => { vezO++; micro?.srcObject?.getTracks().forEach(t => t.stop()); micro?.remove(); micro = null; };
  function sonar(g) { const n = g?.audio ? { audio: g.audio, audioId: g.audioId, volumen: g.volumen } : null, igual = n && oye && n.audio === oye.audio && n.audioId === oye.audioId; if (!n && !oye) return; oye = n; if (igual) { if (micro) micro.volume = (n.volumen ?? 100) / 100; } else { callar(); oir(); } }
  const cambio = () => { if (vive && !pista()) conectar(); }; navigator.mediaDevices.addEventListener('devicechange', cambio);
  let estuvo = false, vueltas = 0; const vigia = setInterval(() => { if (c.isConnected) { estuvo = true; return; } if (!estuvo && ++vueltas < 25) return; fin(); }, 400);
  function fin() { if (!vive) return; vive = false; clearInterval(vigia); clearTimeout(reloj); navigator.mediaDevices.removeEventListener('devicechange', cambio); suelta(); v.srcObject = null; callar(); }
  Object.assign(c, { video: v, pista, soltar: fin, sonar, micro: () => micro }); estado('abriendo'); conectar(); oir(); return c;
}
