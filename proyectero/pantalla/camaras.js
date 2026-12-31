const Q_ = $('#camara'), delPc = async clase => (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === clase && d.label && !['default', 'communications'].includes(d.deviceId));
const deCel = c => ({ kind: 'videoinput', label: c.nombre, deviceId: KCAM + c.id, groupId: '', cel: c }), aparatos = async clase => [...await delPc(clase), ...clase === 'videoinput' ? (await celulares()).filter(c => c.conectado).map(deCel) : []], esCel = x => !!x?.aparato?.startsWith(KCAM);
const T_USO = [['auto', 'Automático'], ['fondo', 'Fondo'], ['frente', 'Principal']], T_PROP = [['auto', 'Automática'], ['mantener', 'Mantener'], ['estirar', 'Estirar'], ['llenar', 'Llenar']], T_DIBUJO = [['camara', 'Cámara'], ['mezcladora', 'Mezcladora'], ['dvd', 'DVD'], ['reproductor', 'Otro reproductor']];
const TAMANOS = [[0, 0, 'Automática'], [3840, 2160, '4K 2160p'], [2560, 1440, '2K 1440p'], [1920, 1080, 'HD 1080p'], [1280, 720, 'HD 720p'], [1280, 960, '1280×960'], [960, 540, '960×540'], [640, 480, '640×480'], [640, 360, '640×360']], CUADROS = [0, 60, 50, 30, 25, 24, 15];
const nombreT = (l, v) => l.find(x => x[0] === v)?.[1] ?? '', deCamara = c => ({ tipo: 'medio', titulo: c.nombre, fondo: c.comoFrente, diapositivas: [{ etiqueta: null, lineas: [] }] });
const mandaCam = intentar(async (o, x) => { const r = await puente.camara(o, x); delete memoria['temas[]']; delete memoria['porDefecto[]']; leer('porDefecto').then(d => { D = d; }).catch(() => {}); if (tab === 'medios' || tab === 'temas') await llenar(); return r; });

async function listaCamaras(q) {
  const t = sinTilde(q), todas = await puente.camara('lista'), cs = (await aparatos('videoinput')).map(d => d.label), r = todas.filter(c => sinTilde(c.nombre).includes(t));
  const mas = el('button', { type: 'button', className: 'ficha masCam', title: 'Agregar cámara' }, nodo('div', 'lamina', icono('mas')), el('small', { textContent: 'Agregar cámara' })); mas.onclick = () => agregarCam(mas);
  return { n: r.length === 1 ? '1 cámara' : r.length + ' cámaras', reja: true, hijos: [...r.map(c => {
    const l = nodo('div', 'lamina', capaFondo(c.comoFondo)), b = el('button', { type: 'button', className: 'ficha', title: c.nombre }, l, el('small', { textContent: c.nombre })); if (!cs.includes(c.dispositivo)) l.append(nodo('i', 'faltaCam', 'No conectada'));
    activar(b, async () => deCamara(c), undefined, c.comoFondo); b.oncontextmenu = intentar(async v => { v.preventDefault(); const { clientX, clientY } = v, hoy = (await puente.camara('lista')).find(x => x.id === c.id); cerrar(); if (hoy) ventanita(menuCamara(hoy, b), clientX, clientY, 'camara'); }); return b;
  }), mas] };
}
function menuCamara(c, b) {
  const pon = x => () => mandaCam('guardar', { id: c.id, ...x }), tema = (k, t) => ({ t, elegida: c.temas.includes(k), hacer: async () => { const va = !c.temas.includes(k); if (await mandaCam('guardar', { id: c.id, temas: va ? [...c.temas, k] : c.temas.filter(x => x !== k) })) aviso(va ? `Quedó en Temas › ${t}` : `Ya no está en Temas › ${t}`); } });
  return [
    { t: 'Agregar cámara', hacer: () => agregarCam(b) }, { t: 'Editar', hacer: intentar(() => editarCamara(c)) }, ...(esCel(c) ? [{ t: 'Vincular de nuevo', hacer: intentar(() => vincularCel(c)) }] : []),
    { t: 'Usar como', v: nombreT(T_USO, c.uso), lado: () => [...T_USO.map(([k, t]) => ({ t, elegida: c.uso === k, hacer: pon({ uso: k }) })), { nota: 'Automático: sola se ve entera y con sonido. Detrás de una letra llena la pantalla y va en silencio.' }] },
    { t: 'Proporción', v: nombreT(T_PROP, c.proporcion), lado: () => T_PROP.map(([k, t]) => ({ t, elegida: c.proporcion === k, hacer: pon({ proporcion: k }) })) },
    ...(c.audio ? [{ t: 'Silenciar', elegida: c.mudo, hacer: pon({ mudo: !c.mudo }) }] : []),
    { t: 'Copiar a tema', lado: () => [tema('cancion', 'Canción'), tema('biblia', 'Biblia')] },
    { t: 'Usar como logo', elegida: c.logo, hacer: async () => { await mandaCam('logo', c.logo ? null : c.id); aviso(c.logo ? 'El logo volvió a ser el de siempre' : 'El botón Logo muestra esta cámara'); } },
    { t: 'Usar en la salida alternativa', elegida: c.alterna, hacer: async () => { const con = await mandaCam('alterna', c.id); if (!c.alterna && con !== undefined) aviso(con ? 'La salida alternativa muestra esta cámara' : 'Lista. Falta elegir el monitor de la salida alternativa'); } },
    { t: 'Eliminar', peligro: true, hacer: () => confirmar(b, esCel(c) ? `Se elimina «${c.nombre}» y ese celular queda desvinculado. Para usarlo otra vez hay que escanear de nuevo.` : `Se elimina «${c.nombre}» de tus cámaras. Donde ya está en la lista sigue funcionando.`, 'Eliminar cámara', () => mandaCam('quitar', c.id)) },
  ];
}
navigator.mediaDevices.addEventListener('devicechange', () => { if (tab === 'medios' && F.medios === 'camara') llenar(); if (Q_.open) pintarCam(); });

const agregarCam = intentar(async b => {
  const [todos, ya] = await Promise.all([celulares(), puente.camara('lista')]), libres = todos.filter(c => !ya.some(y => y.aparato === KCAM + c.id)); cerrar();
  entreFilas(b, [{ t: 'Cámara normal', hacer: intentar(() => editarCamara()) }, ...libres.map(c => ({ t: c.nombre, v: c.conectado ? c.modelo : 'No conectada', no: c.conectado ? '' : 'Abre Proyectero Cam en ese celular', hacer: intentar(() => editarCamara(null, c)) })), ...(window.Web ? [] : [{ t: 'Proyectero Cam', hacer: intentar(() => vincularCel()) }]), { nota: window.Web ? 'Para usar un celular con Proyectero Cam hace falta el programa instalado.' : 'Proyectero Cam usa un celular Android como cámara, por Wi-Fi o por cable.' }]);
});
function entreFilas(b, filas) { const r = b.getBoundingClientRect(); ventanita(filas, r.left + 20, r.top + 20, 'agregarCam'); }
let VC = null; // la cámara que se está vinculando
async function vincularCel(c = null) {
  const p = await puente.celular('vincular', c ? c.aparato.slice(KCAM.length) : null); cerrar(); VC = { de: c };
  const q = qrcode(0, 'M'); q.addData(p.qr); q.make(); const n = q.getModuleCount(), k = Math.floor(272 / (n + 8)), l = el('canvas', { id: 'kQr', width: (n + 8) * k, height: (n + 8) * k, ariaLabel: 'Código QR' }), g = l.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, l.width, l.height); g.fillStyle = '#000'; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * k, (y + 4) * k, k, k);
  const no = el('button', { type: 'button', className: 'accion', id: 'kNo', textContent: 'Cancelar' }), x = el('button', { type: 'button', className: 'cerrar', textContent: '✕', ariaLabel: 'Cerrar' }); no.onclick = x.onclick = () => Q_.close();
  document.body.append($('#aviso')); Q_.replaceChildren(x, el('h3', { textContent: c ? 'Vincular de nuevo «' + c.nombre + '»' : 'Agregar Proyectero Cam' }), el('div', { className: 'vincularCam' }, l, el('div', {}, el('p', { textContent: 'Abre Proyectero Cam en el celular y apunta a este código.' }), el('p', { className: 'nota', textContent: 'O escribe este PIN en el celular:' }), el('b', { id: 'kPin', textContent: p.pin.slice(0, 3) + ' ' + p.pin.slice(3) }), el('p', { className: 'nota', textContent: 'El celular y este computador deben estar en la misma red.' }))), el('div', { className: 'pie' }, no, el('span')));
  if (!Q_.open) Q_.showModal();
}
puente.alCelular(intentar(async (que, id, x) => {
  if (que !== 'vinculo' || !VC) return; const de = VC.de; if (x.error) { Q_.close(); return aviso(x.error === 'vencido' ? 'El código venció. Vuelve a agregar la cámara.' : 'Hubo muchos PIN equivocados. Vuelve a agregar la cámara.'); }
  VC = null; await new Promise(si => { Q_.addEventListener('close', () => setTimeout(si), { once: true }); Q_.close(); }); if (de) return aviso('«' + de.nombre + '» quedó vinculada'); const c = (await celulares()).find(y => y.id === x.id); if (c) await editarCamara(null, c);
}));

let KM = null; // la cámara que se está editando
const susVideos = async cel => (await aparatos('videoinput')).filter(d => !!d.cel === cel);
async function editarCamara(c = null, celular = null) {
  const cel = !!celular || esCel(c), [vs, as, ya] = await Promise.all([susVideos(cel), aparatos('audioinput'), puente.camara('lista')]); cerrar();
  KM = { x: c ? { ...c } : { nombre: '', dispositivo: '', aparato: '', ancho: 0, alto: 0, cps: 0, proporcion: 'auto', audio: '', audioId: '', volumen: 100, mudo: false, uso: 'auto', dibujo: null, mini: null }, nueva: !c, cel, foto: null, vs, as, pest: 'video', tope: null, puso: '' };
  if (celular) ponerCam(deCel(celular)); else if (!c) { const d = vs.find(d => !ya.some(y => y.dispositivo === d.label)) ?? vs[0]; if (d) ponerCam(d); } KM.inicio = firmaCam();
  const boton = (t, id, f) => { const b = el('button', { type: 'button', className: 'accion', id, textContent: t }); b.onclick = f; return b; }, x = el('button', { type: 'button', className: 'cerrar', textContent: '✕', ariaLabel: 'Cerrar' }), no = boton('Cancelar', 'kNo', () => salirCam(no)); x.onclick = () => salirCam(no);
  const n = el('input', { id: 'kNombre', value: KM.x.nombre, maxLength: 80, placeholder: 'Nombre', spellcheck: false }); n.oninput = () => { KM.x.nombre = n.value; }; n.onkeydown = v => { if (v.key === 'Enter') $('#kListo').click(); };
  document.body.append($('#aviso')); Q_.replaceChildren(x, el('h3', { textContent: c ? 'Editar cámara' : 'Agregar cámara' }), el('div', { className: 'cuerpoCam' },
    el('div', { className: 'verCam' }, el('div', { className: 'lamina', id: 'kVer' }), el('p', { className: 'infoCam', id: 'kInfo' }), el('div', { className: 'miniCam' }, el('div', { className: 'lamina', id: 'kMini' }), el('div', {}, boton('Tomar foto', 'kFoto', () => { const f = fotoCam(); if (!f) return aviso('Todavía no hay imagen de la cámara'); KM.foto = f; KM.x.dibujo = null; pintarCam(); }), boton('Elegir imagen', 'kImagen', intentar(async () => { const f = await puente.camara('elegirFoto'); if (f && KM) { KM.foto = f; KM.x.dibujo = null; pintarCam(); } })), boton('Dibujo', 'kDibujo', v => entre(v.currentTarget, T_DIBUJO, KM.x.dibujo, k => { KM.x.dibujo = k; KM.foto = null; pintarCam(); }))))),
    el('div', { className: 'datosCam' }, el('label', { className: 'fila' }, el('span', { textContent: 'Nombre' }), n), el('div', { className: 'pestCam', role: 'tablist' }, ...[['video', 'Video'], ['sonido', 'Sonido']].map(([k, t]) => { const b = el('button', { type: 'button', className: 'pestana', textContent: t }); b.dataset.k = k; b.setAttribute('role', 'tab'); b.onclick = () => { cerrar(); KM.pest = k; pintarCam(); }; return b; })), el('div', { id: 'kFilas' }))),
    el('div', { className: 'pie' }, no, boton('Listo', 'kListo', guardarCam)));
  Q_.showModal(); pintarCam(); if (KM.nueva) { n.focus(); n.select(); }
}
const firmaCam = () => JSON.stringify([KM.x, KM.foto]);
function ponerCam(d) {
  const x = KM.x; x.dispositivo = d.label; x.aparato = d.deviceId; x.ancho = x.alto = x.cps = 0; KM.tope = null; if (!x.nombre.trim() || x.nombre === KM.puso) { x.nombre = KM.puso = d.label; const n = $('#kNombre'); if (n) n.value = d.label; }
  const base = t => sinTilde(t).replace(/^.*?\((.+)\).*$/, '$1').replace(/webcam|camera|camara|micro(phone|fono)?|audio|virtual|\W/g, ''), a = KM.as.find(a => a.groupId && a.groupId === d.groupId) ?? KM.as.find(a => base(a.label) && base(a.label) === base(d.label)); x.audio = a?.label ?? ''; x.audioId = a?.deviceId ?? '';
}
function fotoCam() { const v = $('#kVer video'); if (!v?.videoWidth || $('#kVer .camL').dataset.estado !== 'viva') return null; const k = Math.min(1, 640 / v.videoWidth), c = el('canvas', { width: Math.round(v.videoWidth * k), height: Math.round(v.videoHeight * k) }); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .86); }
const encaje = () => KM.x.proporcion !== 'auto' ? KM.x.proporcion : KM.x.uso === 'fondo' ? 'llenar' : 'mantener';
async function pintarCam() {
  if (!KM) return; const mio = KM; [mio.vs, mio.as] = await Promise.all([susVideos(mio.cel), aparatos('audioinput')]); if (KM !== mio) return; const x = KM.x, ver = $('#kVer'), hay = KM.vs.some(d => d.label === x.dispositivo);
  const f = JSON.stringify([x.dispositivo, x.aparato, x.ancho, x.alto, x.cps]); if (f !== KM.viendo) {
    KM.viendo = f; if (!x.dispositivo) ver.replaceChildren(nodo('p', 'diceCam', KM.vs.length ? 'Elige una cámara' : 'No encontré ninguna cámara conectada')); else { const c = camaraViva({ ...x, proporcion: encaje() }, { aviso: true }); c.addEventListener('camara', () => infoCam(c)); ver.replaceChildren(c); infoCam(c); if (KM.cel) { const r = setInterval(() => c.isConnected ? infoCam(c) : clearInterval(r), 1000); } }
  }
  const v = $('video', ver); if (v) v.style.objectFit = { mantener: 'contain', estirar: 'fill' }[encaje()] ?? 'cover';
  $('#kMini').replaceChildren(KM.foto ? nodo('div', 'fondoL', el('img', { src: KM.foto, alt: '' })) : capaFondo({ tipo: 'camara', dibujo: x.dibujo, mini: x.dibujo ? null : x.comoFondo?.mini ?? null })); $$('.pestCam .pestana', Q_).forEach(b => b.setAttribute('aria-selected', b.dataset.k === KM.pest));
  const fila = (t, id, valor, g, no) => { const b = abreF(t, id, g); $('b', b).textContent = valor; b.disabled = !!no; return b; }, cambia = o => { Object.assign(x, o); pintarCam(); }, nota = t => el('p', { className: 'nota', textContent: t }), T = KM.tope, largo = T && ((a, h) => a > T.w || h > T.h);
  const video = () => [
    fila('Cámara', 'kCamara', x.dispositivo ? x.dispositivo + (hay ? '' : ' (no conectada)') : 'Ninguna', b => KM.vs.length ? entre(b, KM.vs.map(d => [d.deviceId, d.label]), KM.vs.find(d => d.deviceId === x.aparato)?.deviceId ?? KM.vs.find(d => d.label === x.dispositivo)?.deviceId, id => { ponerCam(KM.vs.find(d => d.deviceId === id)); pintarCam(); }) : aviso('No encontré ninguna cámara conectada'), KM.cel),
    fila('Resolución', 'kTamano', TAMANOS.find(t => t[0] === x.ancho && t[1] === x.alto)?.[2] ?? `${x.ancho}×${x.alto}`, b => alCostado(b, TAMANOS.map(([a, h, t]) => ({ t, elegida: a === x.ancho && h === x.alto, no: largo?.(a, h) ? 'Esta cámara no llega a esa resolución' : '', hacer: () => cambia({ ancho: a, alto: h }) })), 'entre'), !x.dispositivo),
    fila('Cuadros por segundo', 'kCps', x.cps ? String(x.cps) : 'Automáticos', b => alCostado(b, CUADROS.map(n => ({ t: n ? String(n) : 'Automáticos', elegida: n === x.cps, no: T && n > T.c + .5 ? 'Esta cámara no llega a esa velocidad' : '', hacer: () => cambia({ cps: n }) })), 'entre'), !x.dispositivo),
    fila('Proporción', 'kProporcion', nombreT(T_PROP, x.proporcion), b => entre(b, T_PROP, x.proporcion, v => cambia({ proporcion: v }))), fila('Usar como', 'kUso', nombreT(T_USO, x.uso), b => entre(b, T_USO, x.uso, v => cambia({ uso: v }))),
    nota({ auto: 'Sola se ve entera y con sonido. Detrás de una letra llena la pantalla y va en silencio.', fondo: 'Siempre llena la pantalla y va en silencio.', frente: 'Se ve entera, también detrás de una letra. Suena solo cuando va sola.' }[x.uso])];
  const mudo = llaveF('Silenciar', 'kMudo', () => cambia({ mudo: !x.mudo })); $('.interruptor', mudo).setAttribute('aria-checked', x.mudo); $('.interruptor', mudo).disabled = !x.audio;
  const sonido = () => [fila('Sonido de', 'kAudio', x.audio ? x.audio + (KM.as.some(d => d.label === x.audio) ? '' : ' (no conectado)') : 'Ninguno', b => entre(b, [['', 'Ninguno'], ...KM.as.map(d => [d.deviceId, d.label])], x.audio ? KM.as.find(d => d.deviceId === x.audioId)?.deviceId ?? KM.as.find(d => d.label === x.audio)?.deviceId : '', id => cambia({ audio: KM.as.find(d => d.deviceId === id)?.label ?? '', audioId: id }))),
    fila('Volumen', 'kVolumen', x.volumen + ' %', b => elegirNumero(b, 'Volumen', Array.from({ length: 21 }, (_, i) => i * 5), Math.round(x.volumen / 5) * 5, n => n + ' %', n => { x.volumen = n; $('#kVolumen b').textContent = n + ' %'; }), !x.audio || x.mudo), mudo, ...(x.audio ? [el('div', { className: 'nivelCam' }, el('i', { id: 'kNivel' }))] : []), nota(x.audio ? 'La barra se mueve con lo que oye. Aquí no suena, para que no se acople: se oye al mandarla en vivo.' : 'Esta cámara va sin sonido.')];
  $('#kFilas').replaceChildren(...(KM.pest === 'video' ? video() : sonido())); medirCam(KM.pest === 'sonido' && x.audio ? x : null);
}
function infoCam(c) {
  if (!KM || !c.isConnected && c.parentNode !== $('#kVer')) return; const p = c.dataset.estado === 'viva' ? c.pista() : null, i = $('#kInfo'); if (!p) { i.textContent = ''; return; }
  const s = p.getSettings(), q = p.getCapabilities?.() ?? {}; i.textContent = `${s.width}×${s.height} · ${Math.round(s.frameRate)} cuadros por segundo`; if (p.medidas) { const m = p.medidas(); celulares().then(l => { const x = l.find(y => KCAM + y.id === KM?.x.aparato); if (x?.via && p.readyState === 'live') i.textContent += ` · ${x.via === 'cable' ? 'Cable' : 'Wi-Fi'}${m.retraso === null ? '' : ` · ${Math.round(m.retraso)} ms`}`; }); } if (q.width?.max) { KM.tope = { w: q.width.max, h: q.height.max, c: q.frameRate?.max ?? 1000 }; }
  if (!KM.foto && !KM.x.dibujo && !KM.x.mini) setTimeout(() => { if (KM && !KM.foto && !KM.x.dibujo && !KM.x.mini) { const era = firmaCam() === KM.inicio; KM.foto = fotoCam(); KM.sola = KM.foto; if (era) KM.inicio = firmaCam(); pintarCam(); } }, 500); // la primera miniatura se toma sola
}
let mide = null; async function medirCam(x) {
  const k = x ? x.audio + x.audioId : ''; if ((mide?.k ?? '') === k) return; const era = mide; mide = null; era?.parar?.(); if (!x) return; const yo = mide = { k };
  try { const d = await aparatoDe('audioinput', x.audioId, x.audio), s = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: d.deviceId }, ...RUIDO_NO } }), a = new AudioContext(); yo.parar = () => { s.getTracks().forEach(t => t.stop()); a.close(); }; if (mide !== yo) return yo.parar();
    a.resume(); const n = a.createAnalyser(), b = new Float32Array(1024); a.createMediaStreamSource(s).connect(n); (function va() { if (mide !== yo) return; n.getFloatTimeDomainData(b); let m = 0; for (const y of b) m = Math.max(m, Math.abs(y)); const i = $('#kNivel'); if (i) i.style.width = Math.max(0, Math.min(100, (20 * Math.log10(m || 1e-6) + 60) / .6)) + '%'; requestAnimationFrame(va); })();
  } catch { if (mide === yo) { mide = null; aviso('No pude escuchar ese micrófono'); } }
}
const guardarCam = intentar(async () => {
  const x = KM.x; if (!x.nombre.trim()) { $('#kNombre').focus(); throw new Error('Falta el nombre'); } if (!x.dispositivo) throw new Error('Falta elegir la cámara'); const foto = KM.foto ?? (!x.mini && !x.dibujo ? fotoCam() : null), b = $('#kListo'); b.disabled = true;
  try { await puente.camara('guardar', { ...Object.fromEntries(['nombre', 'dispositivo', 'aparato', 'ancho', 'alto', 'cps', 'proporcion', 'audio', 'audioId', 'volumen', 'mudo', 'uso', 'dibujo'].map(k => [k, x[k]])), id: KM.nueva ? null : x.id, ...(foto && !x.dibujo ? { foto } : {}) }); } finally { b.disabled = false; }
  F.medios = 'camara'; Q_.close(); delete memoria['temas[]']; if (tab === 'medios') await llenar();
});
function salirCam(b) { if (!KM || firmaCam() === KM.inicio) return Q_.close(); const r = b.getBoundingClientRect(); cerrar(); ventanita([{ nota: 'Hay cambios sin guardar.' }, { t: 'Descartar cambios', peligro: true, hacer: () => Q_.close() }], r.left, r.top - 110, 'confirmar'); }
Q_.oncancel = v => { v.preventDefault(); if ($('.ventanita', Q_)) cerrar(); else salirCam($('#kNo')); };
Q_.onclose = () => { if (VC) { VC = null; puente.celular('cancelar').catch(() => {}); } cerrar(); medirCam(null); $('#kVer .camL')?.soltar(); KM = null; document.body.append($('#aviso')); Q_.replaceChildren(); };
