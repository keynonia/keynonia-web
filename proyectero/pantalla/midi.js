const MIDI = { acceso: null, aprende: null, ultimo: '', antes: null, deMidi: 0 };
const puertosDe = c => MIDI.acceso ? [...MIDI.acceso[c].values()].filter(p => p.state !== 'disconnected').map(p => p.name) : [];
function conectarMidi() {
  if (!MIDI.acceso || !E) return; const o = E.op.midi;
  for (const p of MIDI.acceso.inputs.values()) p.onmidimessage = o.entrada === '*' || o.entrada === p.name ? recibirMidi : null;
}
async function recibirMidi(ev) {
  const o = E.op.midi, n = Notas.leer(ev.data, o.canal); if (!n) return; MIDI.ultimo = `Nota ${n.nota}, velocidad ${n.vel}`; $$('.ultimaNota').forEach(x => { x.textContent = MIDI.ultimo; });
  if (MIDI.aprende) { const f = MIDI.aprende; MIDI.aprende = null; return f(n.nota); }
  const q = Notas.orden(n, o.notas); if (!q) return; MIDI.deMidi++; try { await orden(...q); } finally { MIDI.deMidi--; }
}
function avisarMidi(e) {
  const a = MIDI.antes; MIDI.antes = { lista: e.lista, vivo: e.vivo, logo: e.logo, negro: e.negro, limpio: e.limpio }; const o = e.op.midi; if (!o.salida || MIDI.deMidi || !MIDI.acceso) return; // lo que llegó por MIDI no se devuelve: evita vueltas sin fin
  const p = [...MIDI.acceso.outputs.values()].find(x => x.name === o.salida); if (!p) return; const c = o.canalSalida - 1;
  try { for (const [n, v] of Notas.cambios(a, MIDI.antes, o.notas)) { p.send([0x90 | c, n, v]); p.send([0x80 | c, n, 0], performance.now() + 60); } } catch (x) { aviso('No se pudo enviar MIDI: ' + x.message); }
}
let opMidi = '';
puente.alEstado(e => { avisarMidi(e); const f = JSON.stringify(e.op.midi); if (f !== opMidi) { opMidi = f; conectarMidi(); } });
(async () => { try { MIDI.acceso ??= await navigator.requestMIDIAccess(); MIDI.acceso.onstatechange = () => { conectarMidi(); if (P_.open && oTab === 'midi') pintarOpciones(true); }; conectarMidi(); } catch (e) { console.info('MIDI: ' + e.message); } })();

T_.midi = 'MIDI';
const fPuerto = (k, t, clase, extra) => { const o = O.midi, ps = puertosDe(clase), falta = o[k] && o[k] !== '*' && !ps.includes(o[k]), ops = [['', 'Ninguna'], ...extra, ...[...new Set(ps)].map(p => [p, p])]; const f = fEntre(o, k, t, ops); if (falta) $('b', f).textContent = o[k] + ' (no conectada)'; return f; };
const CANALES = Array.from({ length: 16 }, (_, i) => i + 1);
PAGINAS.midi = o => {
  const u = el('div', { className: 'fila' }, el('span', { textContent: 'Última nota recibida' }), el('b', { className: 'ultimaNota', textContent: MIDI.ultimo || 'Ninguna' }));
  const ex = abreF('Exportar para Ableton Live', 'oAbleton', intentar(async () => { const r = await puente.ableton(O.midi.notas); if (r) aviso('Guardado: ' + r); })); $('b', ex).textContent = E.lista.length ? 'Con las canciones de la lista' : '';
  return [h('Recibir'), fPuerto('entrada', 'Entrada', 'inputs', [['*', 'Todas']]), fNum(o, 'canal', 'Canal', [0, ...CANALES], x => x ? String(x) : 'Todos'), u, h('Enviar lo que cambia en vivo'), fPuerto('salida', 'Salida', 'outputs', []), fNum(o, 'canalSalida', 'Canal', CANALES, String), h('Notas'), ...Notas.ACCIONES.map(([k, , t]) => filaNota(o, k, t)), fMas('Copiar las notas', () => { navigator.clipboard.writeText(Notas.ACCIONES.map(([c, , t]) => `${t}\t${o.notas[c] ?? '-'}`).join('\r\n')); aviso('Notas copiadas'); }), fMas('Volver a las de EasyWorship', () => { o.notas = Notas.deSiempre(); }, true), h('Ableton Live'), ex];
};
function filaNota(o, k, t) {
  const f = abreF(t, '', b => {
    const poner = n => { for (const c in o.notas) if (c !== k && o.notas[c] === n) { o.notas[c] = null; aviso('La nota ' + n + ' era de «' + Notas.ACCIONES.find(x => x[0] === c)[2] + '» y quedó sin nota'); } o.notas[k] = n; cerrar(); redibujar(); };
    alCostado(b, [{ t: 'Aprender', hacer: () => { if (!E.op.midi.entrada) return aviso('Primero elige una entrada y toca Aplicar'); MIDI.aprende = poner; $('b', f).textContent = 'Toca la nota…'; } }, { t: 'Elegir número', hacer: () => elegirNumero(b, t, Array.from({ length: 128 }, (_, i) => i), o.notas[k] ?? 0, String, n => { o.notas[k] = n; $('b', f).textContent = n; }) }, { t: 'Quitar', peligro: true, no: o.notas[k] === null ? 'Ya no tiene nota' : '', hacer: () => { o.notas[k] = null; redibujar(); } }], 'nota');
  }); $('b', f).textContent = o.notas[k] ?? 'Sin nota'; return f;
}
P_.addEventListener('close', () => { MIDI.aprende = null; });
