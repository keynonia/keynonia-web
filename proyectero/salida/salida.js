const $ = s => document.querySelector(s); let S = null, fFirma = null, tFirma = null, lFirma = null, vFirma = null, antes = {};
const X = t => ({ transform: t });
const EJES = { derecha: ['X', 1], izquierda: ['X', -1], abajo: ['Y', 1], arriba: ['Y', -1] }, NADA = { derecha: 'inset(0 0 0 100%)', izquierda: 'inset(0 100% 0 0)', arriba: 'inset(0 0 100% 0)', abajo: 'inset(100% 0 0 0)' };
function panal(n, lado) {
  const W = n.offsetWidth || innerWidth, H = n.offsetHeight || innerHeight, r = W / 14, dx = r * 1.5, dy = r * Math.sqrt(3), cs = []; for (let i = 0; i * dx <= W + r; i++) for (let j = 0; j * dy <= H + dy; j++) cs.push([i * dx, j * dy + (i % 2 ? dy / 2 : 0)]);
  const [e, s] = EJES[lado], pos = ([x, y]) => { const q = e === 'X' ? x / (W + r) : y / (H + dy); return Math.min(1, s > 0 ? 1 - q : q); }, cuadro = t => ({ clipPath: 'path("' + cs.map(p => { const k = Math.max(0, Math.min(1, (t * 1.6 - pos(p) * .6))) * r * 1.02; return Array.from({ length: 6 }, (_, a) => `${a ? 'L' : 'M'}${(p[0] + Math.cos(a * Math.PI / 3) * k).toFixed(1)} ${(p[1] + Math.sin(a * Math.PI / 3) * k).toFixed(1)}`).join('') + 'Z'; }).join('') + '")' }); return Array.from({ length: 9 }, (_, i) => cuadro(i / 8));
}
function pasos(tr, n) {
  const lado = tr.lado ?? 'derecha', [e, s] = EJES[lado], fuera = X(`translate${e}(${s * 100}%)`), otro = X(`translate${e}(${-s * 100}%)`), aqui = X(`translate${e}(0%)`), giro = e === 'X' ? 'Y' : 'X', g = e === 'X' ? s : -s, medio = e === 'X' ? '50vw' : '50vh', cubo = a => X(`perspective(200vw) translateZ(-${medio}) rotate${giro}(${a}deg) translateZ(${medio})`);
  const hoja = a => X(`perspective(200vw) translate${e}(${-s * 50}%) rotate${giro}(${a}deg) translate${e}(${s * 50}%)`);
  return { ninguna: [], fundido: [[{ opacity: 0 }, { opacity: 1 }], [{ opacity: 1 }, { opacity: 0 }]], cubrir: [[fuera, aqui], null], empujar: [[fuera, aqui], [aqui, otro]], descubrir: [null, [aqui, otro]], barrer: [[{ clipPath: NADA[lado] }, { clipPath: 'inset(0 0 0 0)' }], null], iris: [[{ clipPath: 'circle(0)' }, { clipPath: 'circle(75%)' }], null],
    caer: [[X('translateY(-100%)'), { ...X('translateY(0%)'), offset: .7 }, { ...X('translateY(-6%)'), offset: .85 }, X('translateY(0%)')], null], cubo: [[cubo(90 * g), cubo(0)], [cubo(0), cubo(-90 * g)]], pagina: [null, [hoja(0), hoja(-180 * g)]], hexagonos: [tr.tipo === 'hexagonos' && n ? panal(n, lado) : null, null] }[tr.tipo] ?? [];
}
const ENCIMA = ['descubrir', 'pagina'], FUNDE = pasos({ tipo: 'fundido' });
const mueve = (n, cuadros, tr) => { if (tr.tipo === 'cubo' || tr.tipo === 'pagina') n.style.backfaceVisibility = 'hidden'; return n.animate(cuadros, { duration: tr.ms, easing: `cubic-bezier(${(tr.entrada ?? 42) / 100}, 0, ${1 - (tr.salida ?? 42) / 100}, 1)`, fill: 'both' }); };
function cambiar(caja, nueva, tr, letra) {
  const viejas = [...caja.children].filter(v => !v.dataset.sale), [, sale] = tr.ms ? pasos(tr) : [];
  for (const v of viejas) v.dataset.sale = '1';
  const irse = () => { for (const v of viejas) { const p = sale ?? (letra || !nueva ? FUNDE[1] : null); if (!tr.ms || tr.tipo === 'ninguna') { v.remove(); continue; } if (ENCIMA.includes(tr.tipo)) v.style.zIndex = 1; if (p) mueve(v, p, tr).onfinish = () => v.remove(); else setTimeout(() => v.remove(), tr.ms + 60); } };
  if (!nueva) return irse(); nueva.style.position = 'absolute'; caja.append(nueva); if (letra) { ajustar(nueva); nueva.zona = zonaDe(nueva); } // se mide quieta, antes de que empiece a moverse
  let ya = false; const entrar = () => { if (ya) return; ya = true; nueva.style.visibility = ''; const entra = tr.ms ? pasos(tr, nueva)[0] : null; if (entra) mueve(nueva, entra, tr).onfinish = ev => ev.target.cancel(); irse(); };
  const v = nueva.querySelector('video'), m = nueva.querySelector('img'), espera = v ?? (m && !m.complete ? m : null); if (espera) { nueva.style.visibility = 'hidden'; for (const k of v ? ['playing', 'falla'] : ['load', 'error']) espera.addEventListener(k, entrar, { once: true }); setTimeout(entrar, 1500); } else entrar();
}
function zonaDe(capa) {
  const m = $('#marco').getBoundingClientRect(), w = document.createTreeWalker(capa, NodeFilter.SHOW_TEXT), r = document.createRange(), z = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  while (w.nextNode()) { if (!w.currentNode.data.trim()) continue; r.selectNodeContents(w.currentNode); for (const q of r.getClientRects()) { if (!q.width) continue; z.x0 = Math.min(z.x0, q.left - m.left); z.x1 = Math.max(z.x1, q.right - m.left); z.y0 = Math.min(z.y0, q.top - m.top); z.y1 = Math.max(z.y1, q.bottom - m.top); } } return z.x1 > z.x0 ? z : null;
}
function medidasBanda(z, forma, difusa) {
  const W = $('#marco').clientWidth, H = $('#marco').clientHeight, aire = H * .025, s = difusa ? H * .06 : 0, firme = rb => difusa ? Math.max(.76, rb / (rb + s)) : .996, orilla = H * .07, w = (z.x1 - z.x0) / 2, cx = (z.x0 + z.x1) / 2, lejos = s + 9; let a = z.y0 - aire, b = z.y1 + aire;
  const arriba = a < orilla, abajo = H - b < orilla; if (forma === 'franja') return { a: arriba ? -lejos : a, b: abajo ? H + lejos : b, s };
  if (forma === 'ovalo') { const ra = w * 1.25 + aire * 2, rb = ((z.y1 - z.y0) / 2 + aire * .4) / Math.sqrt(1 - (w / ra) ** 2), k = firme(rb); return { cx, cy: (z.y0 + z.y1) / 2, ra: ra / k, rb: rb / k, k: k * 100, s }; }
  const cuelga = arriba && !abajo, cy = cuelga ? 0 : abajo ? H : b, alto = cuelga ? b : cy - a, ra = w * 1.35 + aire * 2, rb = alto / Math.sqrt(1 - (w / ra) ** 2), k = firme(rb); return { cx, cy, ra: ra / k, rb: rb / k, k: k * 100, a: -lejos, b: cuelga || abajo ? H + lejos : b, s };
}
let bFirma = null, bVe = false, bReloj = 0;
function pintarBanda() {
  const n = $('#banda'), s = S, o = s.op, t = o.transiciones.diapositiva, q = s.cual === 'alterna' && o.detras ? { cancion: o.detrasCancion, biblia: o.detrasBiblia }[s.tipo] : null, z = [...$('#textos').children].findLast(x => !x.dataset.sale)?.zona, ve = !!(q && q.fondo !== 'no' && z && s.diapositiva), ms = t.tipo === 'ninguna' ? 0 : t.ms;
  if (ve) {
    clearTimeout(bReloj); const nace = n.hidden; n.hidden = false; n.style.setProperty('--t', (nace ? 0 : ms) + 'ms'); n.className = q.forma; for (const [k, v] of Object.entries(medidasBanda(z, q.forma, q.bordes === 'difuminados'))) n.style.setProperty('--' + k, v.toFixed(1) + (k === 'k' ? '%' : 'px'));
    const suyo = 'fondo1' in s ? s.fondo1 : s.fondo, f = q.fondo === 'color' ? { tipo: 'color', color: q.color } : suyo && suyo.tipo !== 'nada' ? suyo : { tipo: 'color', color: '#000000' }, { audio, audioId, volumen, mini, ...fijo } = f, k = JSON.stringify(fijo);
    if (k !== bFirma) { const primero = bFirma === null; bFirma = k; const capa = capaFondo(f, { quieto: false }), v = f.tipo === 'video' && capa.querySelector('video'); if (v && s.desde) v.addEventListener('loadedmetadata', () => { if (v.duration > 1) v.currentTime = (Date.now() - s.desde) / 1000 % v.duration; }, { once: true }); cambiar(n.firstElementChild, capa, primero ? { ...t, ms: 0 } : t); } // el video va a la par con el de la salida principal
  }
  const op = ve ? 1 - q.transparencia / 100 : 0; if (ve !== bVe || ve && +n.dataset.op !== op) { const de = +(getComputedStyle(n).opacity) * (bVe ? 1 : 0); n.dataset.op = op; bVe = ve; n.getAnimations().filter(a => !(a instanceof CSSTransition)).forEach(a => a.cancel()); n.style.opacity = op; const dura = s.limpio !== antes.limpio ? (o.transiciones.limpiar.tipo === 'ninguna' ? 0 : o.transiciones.limpiar.ms) : ms; if (dura) n.animate([{ opacity: de }, { opacity: op }], { duration: dura, easing: 'ease' }); if (!ve) { clearTimeout(bReloj); bReloj = setTimeout(() => { n.hidden = true; n.firstElementChild.replaceChildren(); bFirma = null; }, dura + 60); } }
}
function tapar(n, si, tr) {
  if (si === !n.classList.contains('fuera')) return; n.classList.toggle('fuera', !si); n.getAnimations().forEach(a => a.cancel()); if (!tr.ms || tr.tipo === 'ninguna') return;
  const [entra, sale] = pasos(tr, n); if (!si) n.classList.remove('fuera'); const a = mueve(n, (si ? entra : sale) ?? FUNDE[si ? 0 : 1], tr); a.onfinish = () => { n.classList.toggle('fuera', !si); a.cancel(); };
}

let cFirma = 'null'; function verCamara(f, ms) { const k = f ? JSON.stringify([f.dispositivo, f.aparato, f.ancho, f.alto, f.cps, f.proporcion]) : 'null'; if (k === cFirma) return; cFirma = k; relevo($('#camara'), f, ms); }

const dos = n => String(n).padStart(2, '0');
const MEDIDA = { 'h:mm': 'h:nn am/pm', 'h:mm:ss': 'h:nn:ss am/pm' };
const hora = (d, f) => { const h = d.getHours(), h12 = h % 12 || 12; return (MEDIDA[f] ?? f).replace(/am\/pm|HH|H|hh|h|nn|mm|ss/g, x => ({ 'am/pm': h < 12 ? 'am' : 'pm', HH: dos(h), H: h, hh: dos(h12), h: h12, nn: dos(d.getMinutes()), mm: dos(d.getMinutes()), ss: dos(d.getSeconds()) })[x]); };
function cuenta(d, intervalos, pasarse, formato = 'h:mm:ss') {
  const s = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(), seg = t => { const [h, m] = t.split(':'); return h * 3600 + m * 60; }, hoy = intervalos.filter(i => i.dia === d.getDay()).map(i => [seg(i.inicio), seg(i.fin) <= seg(i.inicio) ? 86400 : seg(i.fin)]).sort((a, b) => a[0] - b[0]);
  const ya = hoy.findLast(i => i[0] <= s), sig = hoy.find(i => i[0] > s), falta = sig ? sig[0] - s : Infinity; let q = null; if (ya && s <= ya[1]) q = ya[1] - s; else if (ya && pasarse && s - ya[1] <= Math.min(10800, falta)) q = ya[1] - s; else if (falta <= 10800) q = falta; if (q === null) return null;
  const a = Math.abs(q), H = Math.floor(a / 3600), M = Math.floor(a / 60), hm = H + ':' + dos(M % 60), t = formato === 'auto' ? (a < 60 ? hm + ':' + dos(a % 60) : hm) : formato === 'h:mm' ? hm : formato === 'm:ss' ? M + ':' + dos(a % 60) : hm + ':' + dos(a % 60); return { pasado: q < 0, texto: (q < 0 ? '-' : '') + t };
}
function relojes() {
  if (!S) return; guarderias(); const r = $('#reloj'), c = $('#cuenta'); if (S.cual !== 'musicos') { r.hidden = c.hidden = true; return; } const o = S.op, d = new Date(), v = o.cuenta ? cuenta(d, S.intervalos, o.pasarse, o.cuentaFormato) ?? (S.prueba ? { texto: '0:45:00' } : null) : null;
  r.hidden = !o.reloj; r.className = o.relojLugar; decir(r, hora(d, o.relojFormato === 'medida' ? o.relojMedida : o.relojFormato)); c.hidden = !v; c.className = o.cuentaLugar + (v?.pasado ? ' pasado' : ''); decir(c, v?.texto ?? '');
}
function vestirRelojes() { const o = S.op; for (const [id, k, f, medida] of [['#reloj', 'letraReloj', 'reloj', '7vh'], ['#cuenta', 'letraCuenta', 'cuenta', '7vh'], ['#sigue', 'letraSigue', 'sigue', '5.4vh'], ['#parte', 'letraEtiqueta', null, '5vh']]) { const n = $(id); n.removeAttribute('style'); delete n.dataset.contorno; vestirSuelto(n, { ...(o.base?.fuente && { fuente: o.base.fuente }), ...o[k] }, medida); guardarBorde(n); if (f) conFondoDe(n, o[f + 'Fondo'], o[f + 'Opacidad']); } }
setInterval(relojes, 250);

const PASO = { lenta: 9, 'media': 6, 'rápida': 3.5 }; let msj = { id: null, anim: null, turno: 0, firma: '' };
function pasar(desde) {
  const l = S.alertas.mensajes, caja = $('#mensaje'), o = S.op.alertas; msj.anim?.cancel(); msj.anim = null; if (!l.length || !o.mensaje) { msj.id = null; caja.hidden = true; caja.replaceChildren(); return; }
  const caj = $('#marco'), m = l[(l.findIndex(x => x.id === desde) + 1) % l.length], p = nodo('p', '', m.texto); msj.id = m.id; caja.hidden = false; caja.replaceChildren(p); bordear(caja); const w = p.offsetWidth, W = caj.clientWidth;
  msj.anim = p.animate([X(`translateX(${W}px)`), X(`translateX(${-w}px)`)], { duration: (W + w) / W * PASO[o.velocidad] * 1000, easing: 'linear', fill: 'both' }); msj.anim.onfinish = () => pasar(msj.id);
}
let gFirma = ''; function guarderias() { const o = S.op.alertas, a = S.alertas, ts = o.guarderia ? a.guarderia.filter((_, i) => !o.quitar || !a.desde?.[i] || Date.now() - a.desde[i] < o.quitar * 1000) : [], g = $('#guarderia'), f = ts.join('|'); if (f === gFirma) return; gFirma = f; g.hidden = !ts.length; g.replaceChildren(...ts.map(t => nodo('span', '', t))); bordear(g); }
function alertar() {
  const a = S.alertas, o = S.op.alertas, r = document.documentElement.style, g = $('#guarderia'), c = $('#mensaje'), tm = 6 * (o.letraMensaje?.tamano ?? 100) / 100; gFirma = null; guarderias(); g.className = o.guarderiaLugar ?? ''; c.className = o.mensajeLugar;
  for (const [n, k, f] of [[g, 'letraGuarderia', 'guarderia'], [c, 'letraMensaje', 'mensaje']]) { n.removeAttribute('style'); delete n.dataset.contorno; vestirSuelto(n, o[k] ?? {}, '6vh'); guardarBorde(n); n.style.textShadow = o[k] && haySombra(o[k]) ? n.style.textShadow : ''; conFondoDe(n, o[f + 'Fondo'] ?? '#000000', o[f + 'Opacidad'] ?? 0); }
  const choca = o.mensaje && a.mensajes.length && o.guarderiaLugar?.startsWith(o.mensajeLugar); g.style.margin = choca ? (o.mensajeLugar === 'abajo' ? '0 0 ' + tm * 1.6 + 'vh' : tm * 1.6 + 'vh 0 0') : '';
  const sube = S.cual === 'musicos' && o.mensaje && o.mensajeLugar === 'abajo' && a.mensajes.length ? tm * 1.6 + 'vh' : '0vh'; if (r.getPropertyValue('--sube') !== sube) { r.setProperty('--sube', sube); document.querySelectorAll('.textoL').forEach(ajustar); }
  const f = JSON.stringify([o.mensaje, o.velocidad, o.letraMensaje, S.op.margenes]), sigue = o.mensaje && a.mensajes.some(x => x.id === msj.id); if (!sigue || f !== msj.firma) { msj.firma = f; pasar(sigue ? a.mensajes.at(a.mensajes.findIndex(x => x.id === msj.id) - 1).id : null); } else if (a.turno !== msj.turno) pasar(msj.id); msj.turno = a.turno; bordear(c); bordear(g);
}

const recibir = f => window.puente ? puente.alSalida(f) : addEventListener('message', e => { if (e.source === parent && e.data?.cual) f(e.data); });
recibir(s => {
  S = s; const o = s.op, t = o.transiciones, medio = ['medio', 'presentacion'].includes(s.tipo), libre = s.cual === 'musicos' && !o.seguir, publico = s.cual === 'publico'; mg = o.margenes; document.body.classList.remove('publico', 'alterna', 'musicos'); document.body.classList.add(s.cual); document.body.classList.toggle('alfa', !!s.alfa); OP = { avanzado: { reemplazo: s.reemplazo } }; $('#marco').style.inset = `${mg.arr}% ${mg.der}% ${mg.aba}% ${mg.izq}%`;
  const conCamara = s.cual === 'alterna' && o.fondo === 'camara', f = publico || o.fondo === 'mismo' || (medio && s.cual === 'alterna' && o.medios) ? s.temas?.[s.tipo] ?? s.fondo : null; document.body.classList.toggle('sinCamara', !!s.prueba && conCamara); verCamara(conCamara && !s.prueba && !s.alfa ? s.camara : null, s.cambioCam ?? 0);
  const suelto = !medio && t.diapositiva.fijar === false && [s.titulo, s.i], deCam = f?.tipo === 'camara', { audio, audioId, volumen, mini, ...fijo } = f ?? {}, ff = JSON.stringify([deCam ? fijo : f, medio && s.titulo, suelto]), suena = medio && publico && !s.alfa && !s.prueba; if (ff !== fFirma) { fFirma = ff; cambiar($('#fondos'), f && f.tipo !== 'nada' ? capaFondo(f, { quieto: !!s.quieto && !deCam, sonido: suena, aviso: !!s.quieto }) : null, t.diapositiva); }
  if (s.tipo === 'presentacion' && !s.prueba && window.puente?.fin) { const v = $('#fondos > :not([data-sale]) video'); if (v && !v.dataset.oido) { v.dataset.oido = '1'; const a = f.archivo; v.addEventListener('ended', () => puente.fin(a)); } }
  if (deCam) $('#fondos > :not([data-sale])')?.sonar?.(suena ? f : null);
  if (medio) document.querySelectorAll('#fondos > :not([data-sale]) video').forEach(v => { if (v.srcObject) return; if (antes.vuelta !== undefined && s.vuelta !== antes.vuelta) v.currentTime = 0; if (s.pausa) v.pause(); else if (v.paused) v.play().catch(() => {}); });
  const d = s.cual === 'musicos' && s.tipo === 'biblia' && !o.biblia ? null : libre ? s.actual : s.diapositiva, letra = letraDe(o, s.tipo, publico ? s.letra : null);
  const extra = extraDe(o, s); if (s.cual === 'musicos') extra.parte = false; const todas = letra.igualar ? s.todas : null, tf = JSON.stringify([d, s.titulo, s.i, letra, extra, mg, todas, s.reemplazo]); if (tf !== tFirma) { tFirma = tf; cambiar($('#textos'), d ? capaTexto(d, s.tipo, letra, extra, todas) : null, s.limpio !== antes.limpio ? t.limpiar : t.diapositiva, true); }
  pintarBanda();
  const p = $('#parte'), q = $('#sigue'); if (s.cual === 'musicos') {
    const fv = JSON.stringify([o.base, o.letraReloj, o.letraCuenta, o.letraSigue, o.letraEtiqueta, o.relojFondo, o.relojOpacidad, o.cuentaFondo, o.cuentaOpacidad, o.sigueFondo, o.sigueOpacidad, s.reemplazo]); if (fv !== vFirma) { vFirma = fv; vestirRelojes(); }
    p.hidden = !(o.etiqueta && s.tipo === 'cancion' && s.actual?.etiqueta); decir(p, s.actual?.etiqueta ?? ''); pintarFranja(p, s.actual?.etiqueta);  const g = o.siguiente ? s.siguiente : null, conS = !!g; q.hidden = !conS;
    if (conS !== document.body.classList.contains('conSigue')) { document.body.classList.toggle('conSigue', conS); document.querySelectorAll('.textoL').forEach(ajustar); }
    if (g) q.replaceChildren(nodo('small', '', 'Sigue: ' + (g.titulo ? g.titulo : g.etiqueta || '')), ...g.lineas.filter(l => l.trim()).slice(0, o.dosLineas ? 2 : 1).map(l => nodo('p', '', l))); if (g) bordear(q);
  } else if (document.body.classList.contains('conSigue') || !p.hidden || !q.hidden) { p.hidden = q.hidden = true; document.body.classList.remove('conSigue'); } // la muestra de Configuraciones pasa de una pantalla a otra
  relojes(); alertar(); const camL = s.logo?.tipo === 'camara', verL = !libre && s.capa === 'logo' && !(publico && o.sinLogo), lf = JSON.stringify([s.logo, camL && verL]);
  if (lf !== lFirma) { lFirma = lf; const pone = () => $('#logo').replaceChildren(camL ? (verL ? camaraViva(s.logo, { suave: true, aviso: !!s.quieto }) : '') : capaFondo(s.logo, { quieto: !!s.quieto })); if (camL && !verL) setTimeout(() => lFirma === lf && pone(), t.logo.ms + 150); else pone(); }
  tapar($('#logo'), verL, t.logo); tapar($('#tapa'), !libre && s.capa === 'negro', t.negro); antes = s;
});
addEventListener('resize', () => { if (S) pasar(null); }); addEventListener('resize', () => { document.querySelectorAll('.textoL').forEach(c => { ajustar(c); c.zona = zonaDe(c); }); if (S) pintarBanda(); });
