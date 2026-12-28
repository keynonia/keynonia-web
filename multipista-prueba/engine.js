import { pesoOido, intensidad } from './intensidad.js';
import { segundosWav } from './pistas.js';
import { avisos } from './estructura.js';
import { ENVELOPE_VOCES } from './tono.js';
import { registrar } from './registro.js';
import { leer, CERRADO } from './caja.js';
import { escalaNueva, pico, aGanancia } from './escala.js';
import { puntosAbs, valorEn, hayAuto } from './autodatos.js';
import { crearReloj } from './tempomapa.js';
import { VozTempo } from './voztempo.js';
import { curvas } from './platillo.js';
import { TROZO, ENV, leerPista, guardarPista, leerTrozo, borrarPistas } from './listo.js';
import { Voz } from './voz.js';
import { rejilla, ritmoDe, esFuerteEn } from './tempo.js';
import { delAudio, NOTAS } from './tonalidad.js';
import { VOCES, eventosGuia } from './guia.js';
// Motor de audio: reproduce las pistas sincronizadas, mezcla, saltos de sección y click.
export const CANALES = [
  ['click', 'Click'], ['guia', 'Guía'], ['bateria', 'Batería'], ['loop', 'Loop'], ['guitarra', 'Guitarra'], ['piano', 'Piano'], ['teclas', 'Teclas'],
  ['fondos', 'Fondos'], ['metales', 'Metales'], ['otros', 'Otros'], ['bajo', 'Bajo'], ['voces', 'Voces'],
];
// La batería, el click y la guía no se transponen al cambiar el tono.
const FUNDIDO = 0.5;   // segundos que tarda en entrar o salir la música con play y pausa
export const SIN_TONO = new Set(['bateria', 'loop', 'click', 'guia']);   // loop = percusión
// El click y la guía siguen sonando cuando se baja la música.
export const SIEMPRE = new Set(['click', 'guia']);
const SEGUNDOS = 5;
const ADELANTO_CLIC = 0.45;   // segundos que se agendan por adelantado el clic y la guía (antes 0,15: un tirón de la pantalla los cortaba)
export const CIMA_FINAL = 2.65;   // en «Platillos Finales», segundo donde el platillo llega a su punto más alto
// Trozos del comienzo de cada canción que quedan siempre en memoria, para que entre al instante.
const POCA_MEMORIA = (navigator.deviceMemory || 4) <= 4;
const CABEZA = POCA_MEMORIA ? 1 : 2;
const TOPE_SUELTOS = POCA_MEMORIA ? 200e6 : 500e6;     // lo demás que se ha leído hace poco
// En el celular cada pista decodificada pesa mucho (una pista larga pasa de 100 MB): se convierte de a una.
const ES_CELULAR = /Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && matchMedia('(pointer: coarse)').matches);
// En el celular se convierten 2 a la vez si tiene núcleos de sobra (3 a la vez lo dejaba sin memoria); si no, una.
const PISTAS_A_LA_VEZ = ES_CELULAR ? ((navigator.hardwareConcurrency || 4) >= 6 ? 2 : 1) : 3;
const VENTANA_CORTA = 0x00100000;   // Rubber Band con ventana corta: ~1,6 veces más rápido (se usa en el celular, menos en el bajo)
const ESPERA_PISTA = 90000;           // si una pista normal no termina en este tiempo, se corta y se vuelve a intentar
const ESPERA_TONO = 20 * 60000;       // cambiar el tono de una pista larga tarda más, sobre todo en el celular

export const mezclaInicial = () =>
  Object.fromEntries(CANALES.map(([id]) => [id, { vol: 1, mute: false, solo: false, pan: 0 }]));

// Un proyecto solo MIDI no trae audio: lleva una pista de puro silencio, que le da su duración.
export const soloMidi = (c) => !!c?.tracks?.length && c.tracks.every((t) => t.silencio > 0);
const SONORIDAD = -19.5;   // dB, como los siente el oído: a este nivel quedan todas las canciones con «Volumen parejo»
const PLATILLO_BAJO_BATERIA = 4;   // dB: el momento más fuerte del platillo queda esto por debajo de la batería

export class Motor {
  constructor() {
    this.ctx = new AudioContext();
    // Tempo cambiante en vivo: solo canciones con línea de tempo (las demás suenan como siempre).
    this.reloj = null;
    this.tempoListo = false;
    this.tempoModulo = (this.ctx.audioWorklet?.addModule(new URL('./tempo-procesador.js', import.meta.url)) || Promise.reject(new Error('sin AudioWorklet')))
      .then(() => { this.tempoListo = true; return true; }).catch((e) => { registrar('TEMPO', `sin tempo en vivo: ${e.message}`); return false; });
    this.autoPausa = new Set();
    this.prepararPlatillo();   // automatizaciones que se tocaron a mano mientras sonaba
    this.vivas = new Set();   // todas las fuentes de audio que suenan, para no dejar ninguna suelta
    this.ctx.onstatechange = () => registrar('AUDIO', `estado del audio: ${this.ctx.state}`);
    // Un solo mando para el volumen Master y otro para bajar/subir la música, aunque haya muchas salidas.
    const mando = () => { const c = this.ctx.createConstantSource(); c.offset.value = 1; c.start(); return c; };
    this.mandoMaster = mando();
    this.mandoMusica = mando();
    this.musica = this.controlado(this.mandoMusica);   // efectos (platillo), siguen a la música
    const gain = this.ctx.createGain();                // metrónomo generado
    const pan = this.ctx.createStereoPanner();
    gain.connect(pan);
    const gGuia = this.ctx.createGain();               // guía propia: nombres de sección y conteo
    const pGuia = this.ctx.createStereoPanner();
    gGuia.connect(pGuia);
    this.canal = { click: { gain, pan, medidor: this.medidor(gain, 2048) }, guia: { gain: gGuia, pan: pGuia, medidor: this.medidor(gGuia, 2048) } };   // golpes cortos: se escucha un tramo más largo para no perderlos
    this.voces = {};      // clave → audio de la voz
    this.durVoz = {};     // clave → segundos que dura
    this.vozSonando = []; // lo que está sonando o por sonar de la guía
    this.clicsAgendados = new Set();   // los golpes de clic ya agendados (para callarlos si se pausa o se salta)
    this.medidorMaster = this.medidor();   // recibe todo lo que sale por los buses
    this.pistas = [];
    this.memoria = new Map();       // canción → versiones preparadas (una por tono)
    this.trozos = new Map();        // trozos de audio en memoria
    this.sueltos = 0;
    this.turnoFila = { libres: PISTAS_A_LA_VEZ, espera: [] };   // cuántas pistas se convierten a la vez
    // Señal inaudible permanente: así la interfaz de audio no se duerme tras un rato en silencio
    // y el comienzo del play no se pierde mientras despierta.
    this.despierto = this.ctx.createConstantSource();
    this.despierto.offset.value = 1e-5;
    this.despierto.start();
    this.despierto.connect(this.ctx.destination);
    this.salidaMaster = localStorage.getItem('km-salidaMaster') || '';   // por dónde sale lo que no tiene salida propia
    this.lados = { l: 1, r: 1 };     // nivel de cada lado del Master
    this.parejo = localStorage.getItem('km-parejo') !== '0';   // volumen parejo entre canciones
    this.fondo = this.ctx.createGain();   // el pad: sale por donde el Master, sin depender de su fader
    this.prepararSalidas();
    this.reiniciar();
    this.cargarClic();
    this.cargarGuia();
    setInterval(() => this.tick(), 25);
  }

  // El clic propio: dos sonidos, el marcado (pulso fuerte) y el de tiempo (los demás).
  // Los archivos traen un silencio antes del golpe: se mide para que suene justo en el pulso.
  async cargarClic() {
    this.clic = {};
    for (const nombre of ['marcado', 'tiempo']) {
      try {
        const b = await this.ctx.decodeAudioData(await (await fetch(new URL(`./clic/${nombre}.mp3`, import.meta.url))).arrayBuffer());
        const d = b.getChannelData(0);
        let pico = 0;
        for (let i = 0; i < d.length; i++) pico = Math.max(pico, Math.abs(d[i]));
        let golpe = 0;
        while (golpe < d.length && Math.abs(d[golpe]) < pico * 0.02) golpe++;
        this.clic[nombre] = { b, antes: golpe / b.sampleRate };
      } catch { /* sin el archivo suena el tono simple */ }
    }
  }

  // Las voces de la guía (carpeta guia/): nombres de sección y números del conteo. Cada archivo ya viene recortado.
  async cargarGuia() {
    await Promise.all(VOCES.map(async (clave) => {
      try {
        const b = await this.ctx.decodeAudioData(await (await fetch(new URL(`./guia/${clave}.wav`, import.meta.url))).arrayBuffer());
        this.voces[clave] = b;
        this.durVoz[clave] = b.duration;
      } catch { /* esa voz no suena */ }
    }));
  }

  // Ganancia manejada por un mando común.
  controlado(mando) {
    const g = this.ctx.createGain();
    g.gain.value = 0;
    mando.connect(g.gain);
    return g;
  }

  // Para dibujar cuánto suena: escucha un punto de la cadena sin cambiar nada.
  medidor(desde, tramo = 1024) {
    const m = this.ctx.createAnalyser();
    m.fftSize = tramo;
    desde?.connect(m);
    return m;
  }

  nivelPista(id) {
    const p = this.pistas.find((x) => x.id === id);
    if (!p) return 0;
    // Con el clic (o la guía) propio, la pista de la canción está callada y su fader manda el propio: se muestra ese.
    if (this.usaPropio(p.canal)) return p.callada ? 0 : pico(this.canal[p.canal].medidor);
    return pico(p.medidor);
  }

  usaPropio(canal) { return (canal === 'click' && !!this.cancion?.clickGen) || (canal === 'guia' && !!this.cancion?.guiaGen); }

  nivelCanal(canal) {
    let max = canal === 'click' ? pico(this.canal.click.medidor) : canal === 'guia' ? pico(this.canal.guia.medidor) : 0;
    for (const p of this.pistas) if (p.canal === canal) max = Math.max(max, pico(p.medidor));
    return max;
  }

  nivelMaster() { return pico(this.medidorMaster); }

  // Cuenta las salidas físicas del dispositivo y deja lista la conexión a cada una.
  prepararSalidas() {
    let destino = this.ctx.destination;
    if (this.asio) {                       // con ASIO todo sale hacia la interfaz, no por Windows
      destino = this.asio.nodo;
      this.salidas = this.asio.canales;
    } else {
      this.salidas = Math.min(32, Math.max(2, destino.maxChannelCount || 2));
      try {
        destino.channelCount = this.salidas;
        destino.channelCountMode = 'explicit';
        destino.channelInterpretation = 'discrete';
      } catch { /* se queda en estéreo */ }
    }
    this.union?.disconnect();
    for (const par of this.buses || []) { par[1].disconnect(); if (!par[0].endsWith('*')) this.mandoMaster.disconnect(par[1].gain); }
    this.union = this.ctx.createChannelMerger(this.asio ? this.asio.mapa.length : this.salidas);
    this.union.connect(destino);
    this.buses = new Map();
    this.porLado = new Map();   // salida estéreo → sus volúmenes L y R
    for (const p of this.pistas) { p.panner.disconnect(); this.conectarPista(p); }
    this.conectarClick();
    this.conectarGuia();
    this.musica.disconnect();
    this.musica.connect(this.salidaA(''));
    this.fondo.disconnect();
    this.fondo.connect(this.salidaA('', true));
  }

  // Por dónde sale el clic propio: si manda la pista de click de la canción, por la salida que ella tenga.
  claveClic() {
    const c = this.cancion;
    const pista = c?.clickGen && c.tracks.find((x) => x.ch === 'click' && x.salida);
    return pista ? pista.salida : c?.salidaClick || '';
  }

  conectarClick() {
    this.salidaClick = this.claveClic();
    this.canal.click.pan.disconnect();
    this.canal.click.pan.connect(this.salidaA(this.salidaClick, this.aparte(this.salidaClick)));
  }

  // Por dónde sale la guía propia: igual que el clic, por la salida de la pista de guía de la canción si la tiene.
  claveGuia() {
    const c = this.cancion;
    const pista = c?.guiaGen && c.tracks.find((x) => x.ch === 'guia' && x.salida);
    return pista ? pista.salida : c?.salidaGuia || '';
  }

  conectarGuia() {
    this.salidaGuia = this.claveGuia();
    this.canal.guia.pan.disconnect();
    this.canal.guia.pan.connect(this.salidaA(this.salidaGuia, this.aparte(this.salidaGuia)));
  }

  // '' = estéreo 1-2 · 'm3' = solo la salida 3 · 'p3' = estéreo 3-4. Si no existe aquí, va a 1-2.
  // ¿Sale por cables distintos a los del Master? Entonces el clic y la guía no suben ni bajan con él.
  aparte(clave) {
    const cables = (nombre) => { const n = Number(nombre.slice(1)); return nombre[0] === 'm' ? new Set([n]) : new Set([n, n + 1]); };
    const master = cables(this.nombreSalida(''));
    return !Array.from(cables(this.nombreSalida(clave))).some((c) => master.has(c));
  }

  conectarPista(p) {
    const libre = (p.canal === 'click' || p.canal === 'guia') && this.aparte(p.salida);
    p.panner.connect(this.salidaA(p.salida, libre));
  }

  // Conecta a la salida física n. Con ASIO solo viajan las activas: lo que va a una apagada no suena
  // (no se manda al Master, para que un clic no termine en los parlantes).
  unir(nodo, n) {
    const i = this.asio ? this.asio.mapa.indexOf(n) : (this.activasWin && !this.activasWin.has(n) ? -1 : n - 1);
    if (i >= 0) nodo.connect(this.union, 0, i);
  }

  salidaA(clave, libre = false) {
    const fisica = this.nombreSalida(clave);
    const nombre = libre ? `${fisica}*` : fisica;
    const tipo = fisica[0], n = Number(fisica.slice(1));
    if (!this.buses.has(nombre)) {
      const bus = libre ? this.ctx.createGain() : this.controlado(this.mandoMaster);
      bus.channelCount = tipo === 'm' ? 1 : 2;
      bus.channelCountMode = 'explicit';
      if (tipo === 'm') {
        this.unir(bus, n);
      } else {
        const partes = this.ctx.createChannelSplitter(2);
        bus.connect(partes);
        const l = this.ctx.createGain(), r = this.ctx.createGain();
        partes.connect(l, 0);
        partes.connect(r, 1);
        this.unir(l, n);
        this.unir(r, n + 1);
        this.porLado.set(nombre, { l, r });
      }
      if (!libre) bus.connect(this.medidorMaster);
      this.buses.set(nombre, bus);
      this.aplicarLados();
    }
    return this.buses.get(nombre);
  }

  // Qué salida física es una clave: la que no dice nada (o no existe aquí) va por la del Master.
  nombreSalida(clave) {
    const existe = (c) => {
      const [, tipo, n] = /^([mp])(\d+)$/.exec(c || '') || [];
      return tipo && Number(n) + (tipo === 'p' ? 1 : 0) <= this.salidas ? tipo + Number(n) : null;
    };
    return existe(clave) || existe(this.salidaMaster) || 'p1';
  }

  // L y R del Master solo tocan la salida estéreo por la que él sale.
  aplicarLados() {
    const principal = this.nombreSalida('');
    for (const [nombre, { l, r }] of this.porLado) {
      l.gain.setTargetAtTime(nombre === principal ? this.lados.l : 1, this.ctx.currentTime, 0.01);
      r.gain.setTargetAtTime(nombre === principal ? this.lados.r : 1, this.ctx.currentTime, 0.01);
    }
  }

  ponerSalidaMaster(clave) {
    this.salidaMaster = clave;
    localStorage.setItem('km-salidaMaster', clave);
    this.prepararSalidas();
  }

  async usarDispositivo(id) {
    if (this.asio) return;   // con ASIO, la salida de Windows no se usa
    await this.ctx.setSinkId(id);
    this.activasWin = null;   // cada dispositivo tiene sus propias salidas activas: la app pone las suyas enseguida
    this.prepararSalidas();
  }

  // Salidas activas fuera de ASIO (MME/DirectX, navegador, tablet, celular): lo que va a una apagada queda mudo.
  // numeros = números de salida (1, 2, 3…) · sin lista, todas.
  ponerActivasWin(numeros) {
    this.activasWin = numeros?.length ? new Set(numeros) : null;
    this.prepararSalidas();
  }

  // ASIO (programa de Windows): el audio va al proceso de la interfaz y Windows queda sin usarse.
  // canales = cuántas salidas tiene la interfaz · activas = cuáles están en uso (sin lista, todas).
  async usarAsio(canales, puerto, activas) {
    const mapa = activas?.length ? activas : Array.from({ length: canales }, (_, i) => i + 1);
    await this.ctx.audioWorklet.addModule(new URL('./asio-worklet.js', import.meta.url));
    const nodo = new AudioWorkletNode(this.ctx, 'asio-envio', { numberOfInputs: 1, numberOfOutputs: 0,
      channelCount: mapa.length, channelCountMode: 'explicit', channelInterpretation: 'discrete', processorOptions: { canales: mapa.length } });
    nodo.port.postMessage({ puerto }, Array.of(puerto));
    await this.ctx.setSinkId({ type: 'none' });
    this.asio?.nodo.port.postMessage({ fin: true });
    this.asio = { nodo, canales, mapa };
    this.prepararSalidas();
  }

  async dejarAsio() {
    if (!this.asio) return;
    this.asio.nodo.port.postMessage({ fin: true });
    this.asio = null;
    this.aplicarMezcla();   // antes de volver a Windows, para que el clic y la guía ya estén callados
    try { await this.ctx.setSinkId(localStorage.getItem('km-salida') || ''); } catch { await this.ctx.setSinkId(''); }
    this.prepararSalidas();
  }

  volumenGeneral(v) {
    this.volBase = v;
    this.aplicarMaster();
  }

  // El volumen general: lo que marca el fader, o la automatización si la hay.
  aplicarMaster() {
    const base = this.volBase ?? 1;
    const vol = this.valorAuto('master', 'vol');
    const on = this.valorAuto('master', 'on');
    const g = on === 0 ? 0 : vol != null ? aGanancia(vol) : base;
    this.mandoMaster.offset.setTargetAtTime(g, this.ctx.currentTime, 0.01);
  }

  // Automatización: el valor que manda ahora (según dónde va la canción), o null si ese control no tiene línea.
  // Si lo tocas a mano mientras suena, esa línea se pausa hasta que pares.
  valorAuto(canal, param) {
    const c = this.cancion;
    const lista = c?.auto?.[canal]?.[param];
    if (!lista?.length || !this.sonando || this.autoPausa.has(canal + ":" + param)) return null;
    return valorEn(puntosAbs(c, lista), this.posicion(), param === "on");
  }
  pausarAuto(canal, param) { if (this.cancion?.auto?.[canal]?.[param]?.length) this.autoPausa.add(canal + ":" + param); }

  reiniciar() {
    // Se sueltan las pistas de la canción anterior.
    // Se desconectan un poco después, para que alcancen a bajar suave.
    const viejas = this.pistas;
    setTimeout(() => {
      for (const p of viejas) {
        p.panner.disconnect();
        if (!SIEMPRE.has(p.canal)) this.mandoMusica.disconnect(p.fade.gain);
      }
    }, (this.salidaLarga || FUNDIDO) * 1000 + 150);
    this.salidaLarga = 0;
    this.cancion = null;
    this.pistas = [];          // {canal, original, buffer}
    this.fuentes = [];
    this.sonando = false;
    this.pos = 0;
    this.duracion = 0;
    this.enCola = null;        // sección pedida por el usuario
    this.repetir = null;       // sección en bucle
    this.grupos = new Set();   // grupos de «solo» prendidos ('o' y/o 'b')
    this.rampasGrupo = new Map();
    this.repetirUna = null;    // sección que se repite una sola vez (después se apaga sola)
    this.remixActivo = false;
    this.remixIdx = 0;
    this.finEn = null;
    this.soltarEfectos();
    this.restaurarMusica();
    this.silenciarMidi();
  }

  // ---------- Canciones listas ----------
  // Cada canción se convierte una sola vez y queda en el disco; aquí solo se tiene a mano su comienzo.
  clave(cancion) {
    return cancion.tracks.map((t) => `${t.id}:${t.blob?.size || 0}${t.silencio ? `s${t.silencio}` : ''}`).join() + (cancion.arreglo?.length ? `|${JSON.stringify(cancion.arreglo)}` : '');
  }

  enMemoria(cancion, semitonos = cancion.tono || 0) {
    const e = this.memoria.get(cancion.id);
    return e?.clave === this.clave(cancion) ? e.versiones.get(semitonos) || null : null;
  }

  lista(cancion) { return !!this.enMemoria(cancion)?.lista; }

  // Suelta de la memoria lo de una canción (lo del disco queda).
  olvidar(id) {
    this.memoria.delete(id);
    this.soltarTrozos(`${id}|`);
  }

  // La canción se eliminó: también se borra del disco.
  borrar(id) {
    this.olvidar(id);
    return borrarPistas(id).catch(() => {});
  }

  soltarTrozos(prefijo) {
    for (const [k, t] of this.trozos) {
      if (!k.startsWith(prefijo)) continue;
      if (!t.fijo && t.listo) this.sueltos -= t.bytes;
      this.trozos.delete(k);
    }
  }

  // Como mucho tres pistas convirtiéndose a la vez; la canción que se está abriendo pasa primero.
  async conTurno(urgente, tarea) {
    const fila = this.turnoFila;
    if (!fila.libres) await new Promise((ok) => fila.espera.push({ ok, urgente }));
    else fila.libres--;
    try {
      return await tarea();
    } finally {
      // Pasa primero una pista de la canción que se está abriendo, aunque haya quedado en la fila antes de abrirla.
      const i = fila.espera.findIndex((x) => x.urgente());
      const sigue = fila.espera.splice(i >= 0 ? i : 0, 1)[0];
      if (sigue) sigue.ok(); else fila.libres++;
    }
  }

  async decodificar(track) {
    if (track.silencio) return this.ctx.createBuffer(1, Math.max(1, Math.round(track.silencio * this.ctx.sampleRate)), this.ctx.sampleRate);
    return this.compactar(await this.ctx.decodeAudioData(await leer(track.blob)));
  }

  claveDePista(cancion, t, semitonos) {
    const semi = SIN_TONO.has(t.ch) ? 0 : semitonos;
    // El timbre se conserva distinto en las voces: por eso el canal cuenta si hay cambio de tono.
    return `${cancion.id}|${t.id}|${t.blob.size}|${semi}${semi ? (t.ch === 'voces' ? 'v' : 'rb') : ''}|${this.ctx.sampleRate}|${cancion.arreglo?.length ? JSON.stringify(cancion.arreglo) : ''}`;
  }

  // Pide el tono ya preparado (hecho de antemano en el computador de Matías). Si no existe, falla o no se puede leer,
  // devuelve null y la pista se calcula en este equipo, como siempre.
  async tonoPreparado(cancion, t, semi) {
    if (!semi || !this.proveedorTonos) return null;
    try {
      const blob = await this.proveedorTonos(cancion, t, semi);
      if (!blob) return null;
      const audio = await this.ctx.decodeAudioData(await leer(blob));
      const mio = t.blob?.type === CERRADO ? 0 : await segundosWav(t.blob);
      if (mio && Math.abs(mio - audio.duration) > 1) throw new Error('es de otro audio');   // aquí hay un audio distinto al del catálogo
      return this.compactar(audio);
    } catch (e) {
      registrar('TONO', `el tono preparado de ${t.name || t.id} no sirvió (${e?.message || e}); se calcula en este equipo`);
      return null;
    }
  }

  // Pista de silencio: no ocupa disco ni memoria, solo tiene largo.
  pistaSilencio(cancion, t) {
    const sr = this.ctx.sampleRate, puntos = Math.ceil(t.silencio * ENV);
    return { clave: `${cancion.id}|${t.id}|silencio${t.silencio}`, sr, cuadros: Math.round(t.silencio * sr), canales: 1, ganancia: 1, cifrada: false,
      trozos: Array(Math.ceil(t.silencio / TROZO)).fill(null), pico: new Float32Array(puntos), rms: new Float32Array(puntos), datos: new Blob([]) };
  }

  async pistaLista(cancion, t, semitonos, urgente, cuenta = { preparado: 0, dispositivo: 0 }) {
    if (t.silencio) return this.pistaSilencio(cancion, t);
    const clave = this.claveDePista(cancion, t, semitonos);
    const hecha = await leerPista(clave);
    if (hecha) return hecha;
    // Si una pista se queda trabada (pasa en celulares con poca memoria), se corta, se libera el turno y se reintenta:
    // así nunca queda la barra pegada para siempre.
    let ultimo;
    for (let intento = 1; intento <= 3; intento++) {
      const inicio = Date.now();
      try {
        const plazo = (SIN_TONO.has(t.ch) ? 0 : semitonos) ? ESPERA_TONO : ESPERA_PISTA;
        const hecha = await this.conTurno(urgente, () => Promise.race([
          (async () => {
            registrar('PISTA', `empieza ${t.name || t.id} (${Math.round((t.blob?.size || 0) / 1e3)} KB) intento ${intento}`);
            const semi = SIN_TONO.has(t.ch) ? 0 : semitonos;
            let audio = null;
            if (semi) {
              this.etapa = `${t.name || t.id}: buscando el tono preparado`;
              const hecho = await this.tonoPreparado(cancion, t, semi);
              if (hecho) {
                audio = this.armar(hecho, cancion.arreglo);
                this.etapa = `${t.name || t.id}: tono preparado`;
                cuenta.preparado++;
              }
            }
            const preparado = !!audio;
            if (!audio) {
              this.etapa = `${t.name || t.id}: leyendo`;
              const bytes = await leer(t.blob);
              this.etapa = `${t.name || t.id}: decodificando`;
              audio = this.armar(this.compactar(await this.ctx.decodeAudioData(bytes)), cancion.arreglo);
            }
            // El repintado del timbre va solo en las voces: en instrumentos metía un ruido agudo, como parlante roto.
            if (semi && !preparado) {
              const nombre = t.name || t.id;
              cuenta.dispositivo++;
              this.etapa = `${nombre}: cambiando el tono con tu dispositivo`;
              const opciones = ES_CELULAR ? (t.ch === 'bajo' ? 0 : VENTANA_CORTA) : undefined;
              const cambio = this.transponer(audio, semi, t.ch === 'voces' ? ENVELOPE_VOCES : 0, t.ch !== 'voces', opciones, (f) => { this.etapa = `${nombre}: cambiando el tono con tu dispositivo ${Math.round(f * 100)} %`; });
              audio = null;   // el original ya no se necesita: se libera su memoria mientras se calcula el nuevo
              audio = await cambio;
            }
            this.etapa = `${t.name || t.id}: guardando`;
            const pista = await guardarPista(clave, audio, t.blob.type === CERRADO);
            registrar('PISTA', `lista ${t.name || t.id} en ${Math.round((Date.now() - inicio) / 100) / 10} s`);
            return pista;
          })(),
          new Promise((_, no) => setTimeout(() => { this.cortarTono(); no(new Error('La pista tardó demasiado')); }, plazo)),
        ]));
        return hecha;
      } catch (e) {
        ultimo = e;
        registrar('PISTA', `falló ${t.name || t.id} en «${this.etapa}» (intento ${intento}): ${e?.message || e}`);
        navigator.storage?.estimate?.().then((s) => registrar('ESPACIO', `usado ${Math.round(s.usage / 1e6)} MB de ${Math.round(s.quota / 1e6)} MB`)).catch(() => {});
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    throw new Error(`No se pudo preparar la pista «${t.name || t.id}» (${this.etapa || 'sin dato'}): ${ultimo?.message || ultimo}`);
  }

  version(cancion, semitonos, avance, urgente = false) {
    let e = this.memoria.get(cancion.id);
    if (e?.clave !== this.clave(cancion)) {
      if (e) this.soltarTrozos(`${cancion.id}|`);
      e = { clave: this.clave(cancion), versiones: new Map() };
      this.memoria.set(cancion.id, e);
    }
    let v = e.versiones.get(semitonos);
    if (!v) {
      const tracks = [...cancion.tracks];
      v = { hechas: 0, total: tracks.length, lista: false, urgente: false, oyentes: new Set(), pistas: null, cuenta: { preparado: 0, dispositivo: 0 }, camino: null };
      e.versiones.set(semitonos, v);
      navigator.storage?.persist?.().catch(() => {});      // que el navegador no borre las canciones para hacer espacio
      navigator.storage?.estimate?.().then((s) => registrar('ESPACIO', `al empezar «${cancion.titulo}»: usado ${Math.round(s.usage / 1e6)} MB de ${Math.round(s.quota / 1e6)} MB`)).catch(() => {});
      v.promesa = Promise.all(tracks.map(async (t) => {
        const pista = await this.pistaLista(cancion, t, semitonos, () => v.urgente, v.cuenta);
        v.hechas++;
        for (const f of v.oyentes) f(v.hechas, v.total);
        return pista;
      })).then(async (pistas) => {
        v.pistas = pistas;
        // De dónde salió el tono: «preparado» (de antemano), «dispositivo» (calculado aquí) o «mixto». Sin dato si todo estaba ya guardado.
        v.camino = v.cuenta.preparado && v.cuenta.dispositivo ? 'mixto' : v.cuenta.preparado ? 'preparado' : v.cuenta.dispositivo ? 'dispositivo' : null;
        if (v.camino) registrar('TONO', `${cancion.titulo || cancion.id} en ${semitonos > 0 ? '+' : ''}${semitonos}: ${v.cuenta.preparado} pistas preparadas, ${v.cuenta.dispositivo} calculadas aquí`);
        for (const [i, p] of pistas.entries()) if (!SIEMPRE.has(tracks[i].ch) && !tracks[i].silencio) p.peso = await pesoOido(p).catch(() => 1);
        v.completos = pistas.map((p) => this.dibujo(p));
        await Promise.all(pistas.flatMap((p, i) => Array.from({ length: Math.min(CABEZA, p.trozos.length) },
          (_, k) => this.trozo(p, tracks[i].clips, k, true).promesa)));
        v.lista = true;
        v.oyentes.clear();
        // Se quedan el tono actual y el anterior; los demás se borran para no llenar el disco.
        for (const semi of [...e.versiones.keys()]) {
          if (e.versiones.size <= 2 || semi === semitonos || !e.versiones.get(semi).lista) continue;
          for (const p of e.versiones.get(semi).pistas) if (!pistas.some((x) => x.clave === p.clave)) this.soltarTrozos(`${p.clave}#`);
          e.versiones.delete(semi);
        }
        const todas = [...e.versiones.values()];
        if (todas.every((x) => x.lista)) borrarPistas(cancion.id, new Set(todas.flatMap((x) => x.pistas.map((p) => p.clave)))).catch(() => {});
        return v;
      });
      v.promesa.catch(() => { if (e.versiones.get(semitonos) === v) e.versiones.delete(semitonos); });
    }
    if (urgente) v.urgente = true;
    if (avance && !v.lista) v.oyentes.add(avance);
    return v.promesa;
  }

  // Deja la canción lista y entrega el dibujo de cada pista (para las ondas).
  async preparar(cancion, avance) {
    return (await this.version(cancion, cancion.tono || 0, avance)).completos;
  }

  // Cuántos segundos suena música entre esos dos puntos (el clic y la guía no cuentan).
  // Sirve para no tomar en cuenta secciones marcadas sobre silencio. Sin cómo saberlo, se da por llena.
  segundosSonando(desde, hasta) {
    const musica = this.pistas.filter((p) => !SIEMPRE.has(p.canal) && p.original?.pico);
    if (!musica.length) return hasta - desde;
    let sonando = 0;
    for (let i = Math.max(0, Math.floor(desde * ENV)), b = Math.floor(hasta * ENV); i < b; i++) {
      if (musica.some((p) => Math.abs(p.original.pico[i] || 0) > 0.02)) sonando++;
    }
    return sonando / ENV;
  }

  // Lo que se necesita para dibujar una pista, con la forma de un audio pequeño.
  dibujo(pista, pico = pista.pico, rms = pista.rms) {
    return { sampleRate: ENV, length: pico.length, duration: pista.cuadros / pista.sr, numberOfChannels: 1, pico, rms, getChannelData: () => pico };
  }

  // ---------- Trozos en memoria ----------
  trozo(pista, clips, k, fijo = false) {
    const clave = `${pista.clave}#${k}#${clips ? JSON.stringify(clips) : ''}`;
    let t = this.trozos.get(clave);
    if (t) {
      if (!t.fijo) { this.trozos.delete(clave); this.trozos.set(clave, t); }   // el usado pasa al final de la fila
      return t;
    }
    t = { listo: false, buffer: null, bytes: 0, fijo };
    this.trozos.set(clave, t);
    t.promesa = leerTrozo(pista, k).then((canales) => {
      if (canales) {
        t.buffer = this.ctx.createBuffer(pista.canales, canales[0].length, pista.sr);
        canales.forEach((d, c) => { this.enmascarar(d, pista.sr, k * TROZO * pista.sr, pista.cuadros, clips); t.buffer.copyToChannel(d, c); });
        t.bytes = canales[0].length * pista.canales * 4;
      }
      t.listo = true;
      if (!t.fijo && this.trozos.get(clave) === t) this.sueltos += t.bytes;
      for (const [otra, x] of this.trozos) {
        if (this.sueltos <= TOPE_SUELTOS) break;
        if (x.fijo || !x.listo || x === t) continue;
        this.sueltos -= x.bytes;
        this.trozos.delete(otra);
      }
    }).catch((e) => {
      if (this.trozos.get(clave) === t) this.trozos.delete(clave);
      registrar('TROZO', e);
    });
    return t;
  }

  // Deja en memoria lo que se va a necesitar para sonar desde «desde». Devuelve null si ya está todo.
  pedir(pistas, desde) {
    const faltan = [];
    const k = Math.floor(Math.max(0, desde) / TROZO);
    for (const p of pistas) {
      for (let i = k; i < Math.min(k + 2, p.ver.trozos.length); i++) {
        const t = this.trozo(p.ver, p.clips, i);
        if (!t.listo) faltan.push(t.promesa);
      }
    }
    return faltan.length ? Promise.all(faltan) : null;
  }

  // Para averiguar la tonalidad escuchando: las pistas con notas, sumadas y reducidas.
  async oirTono(cancion) {
    const semitonos = cancion.tono || 0;
    const v = await this.version(cancion, semitonos);
    const notas = v.pistas.filter((_, i) => cancion.tracks[i] && !SIN_TONO.has(cancion.tracks[i].ch));
    if (!notas.length) return '';
    const paso = 4, sr = this.ctx.sampleRate;
    const mezcla = new Float32Array(Math.ceil(Math.max(...notas.map((p) => p.cuadros)) / paso));
    for (const p of notas) {
      for (let k = 0; k < p.trozos.length; k++) {
        const canales = await leerTrozo(p, k);
        if (!canales) continue;
        const d = canales[0], base = (k * TROZO * sr) / paso;
        for (let i = 0; i + paso <= d.length; i += paso) mezcla[base + i / paso] += (d[i] + d[i + 1] + d[i + 2] + d[i + 3]) / paso;
      }
    }
    const oida = await delAudio([{ sampleRate: sr / paso, getChannelData: () => mezcla }]);
    if (!oida || !semitonos) return oida;
    // Se escuchó la versión ya cambiada de tono: se descuenta para saber la del audio.
    const menor = /m$/.test(oida);
    return NOTAS[(NOTAS.indexOf(oida.replace(/m$/, '')) - semitonos + 24) % 12] + (menor ? 'm' : '');
  }

  // Repeticiones: cada una mete una copia de un trozo (ini–fin) en el punto «en», sin saltos.
  armar(audio, ops) {
    for (const { en, ini, fin, quitar } of ops || []) {
      const sr = audio.sampleRate, n = audio.length;
      if (quitar) {   // se corta el trozo [ini, fin) y lo que sigue queda pegado
        const a = Math.min(n, Math.round(ini * sr)), b = Math.min(n, Math.round(fin * sr));
        if (b <= a) continue;
        const salida = this.ctx.createBuffer(audio.numberOfChannels, n - (b - a), sr);
        const rampa = Math.min(128, a, n - b);
        for (let c = 0; c < audio.numberOfChannels; c++) {
          const origen = audio.getChannelData(c), destino = salida.getChannelData(c);
          destino.set(origen.subarray(0, a), 0);
          destino.set(origen.subarray(b), a);
          for (let i = 0; i < rampa; i++) { destino[a - 1 - i] *= i / rampa; destino[a + i] *= i / rampa; }   // sin chasquido en la unión
        }
        audio = salida;
        continue;
      }
      const e = Math.min(n, Math.round(en * sr)), a = Math.min(n, Math.round(ini * sr)), b = Math.min(n, Math.round(fin * sr));
      if (b <= a) continue;
      const salida = this.ctx.createBuffer(audio.numberOfChannels, n + (b - a), sr);
      const rampa = Math.min(128, (b - a) >> 1);
      for (let c = 0; c < audio.numberOfChannels; c++) {
        const origen = audio.getChannelData(c), destino = salida.getChannelData(c);
        destino.set(origen.subarray(0, e), 0);
        destino.set(origen.subarray(a, b), e);
        destino.set(origen.subarray(e), e + (b - a));
        for (let i = 0; i < rampa; i++) {   // unas milésimas de fundido para que las uniones no chasqueen
          destino[e + i] *= i / rampa;
          destino[e + (b - a) - 1 - i] *= i / rampa;
        }
      }
      audio = salida;
    }
    return audio;
  }

  // Recortes de una pista: solo suenan los tramos [a, b] (en segundos); el resto queda en silencio, sin mover nada de lugar.
  // «inicio» es el primer cuadro del pedazo que se está recortando y «total» el largo de la pista.
  enmascarar(datos, sr, inicio, total, clips) {
    if (!clips) return datos;
    const lista = [...clips].sort((x, y) => x.a - y.a);
    const tramos = lista.map(({ a, b }, n) => ({
      i: Math.max(0, Math.round(a * sr)), f: Math.min(total, Math.round(b * sr)),
      pegadoIzq: n > 0 && Math.abs(lista[n - 1].b - a) < 1e-4,   // dos trozos pegados suenan continuos
      pegadoDer: n < lista.length - 1 && Math.abs(lista[n + 1].a - b) < 1e-4,
    })).filter((x) => x.f > x.i);
    const callar = (a, b) => datos.fill(0, Math.max(0, Math.min(datos.length, a - inicio)), Math.max(0, Math.min(datos.length, b - inicio)));
    let hasta = 0;          // lo que ya se revisó, para callar los huecos
    for (const x of tramos) {
      callar(hasta, x.i);
      hasta = Math.max(hasta, x.f);
      const rampa = Math.min(128, (x.f - x.i) >> 1);
      for (let k = 0; k < rampa; k++) {   // fundidos mínimos para que el corte no chasquee
        const izq = x.i + k - inicio, der = x.f - 1 - k - inicio;
        if (x.i > 0 && !x.pegadoIzq && izq >= 0 && izq < datos.length) datos[izq] *= k / rampa;
        if (x.f < total && !x.pegadoDer && der >= 0 && der < datos.length) datos[der] *= k / rampa;
      }
    }
    callar(hasta, Infinity);
    return datos;
  }

  // El dibujo de una pista con sus recortes.
  recortar(audio, clips) {
    if (!clips) return audio;
    const uno = (d) => this.enmascarar(d.slice(), ENV, 0, d.length, clips);
    return this.dibujo({ cuadros: audio.duration * ENV, sr: ENV }, uno(audio.pico), uno(audio.rms));
  }

  // Largo de la canción: el de la pista que más dura, contando solo lo que queda tras los recortes.
  duracionDe(cancion, audios) {
    return Math.max(0, ...audios.map((a, i) => {
      const clips = cancion.tracks[i]?.clips;
      return clips ? Math.min(a.duration, Math.max(0, ...clips.map((x) => x.b))) : a.duration;
    }));
  }

  // Después de cambiar recortes: se vuelve a leer con los cortes nuevos.
  async aplicarRecortes() {
    const c = this.cancion;
    if (!c) return;
    if (this.sonando) this.pausar();
    this.pistas.forEach((p, i) => {
      p.clips = c.tracks[i]?.clips;
      p.original = this.recortar(p.completo, p.clips);
      this.soltarTrozos(`${p.ver.clave}#`);
    });
    this.duracion = this.duracionDe(c, this.pistas.map((p) => p.completo));
    this.medida = this.medirCancion();
    this.aplicarMezcla();
    await this.pedir(this.pistas, this.pos);
  }

  // Un audio "estéreo" con los dos lados idénticos se guarda como mono: la mitad de memoria, mismo sonido.
  compactar(audio) {
    if (audio.numberOfChannels !== 2) return audio;
    const a = audio.getChannelData(0), b = audio.getChannelData(1);
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-4) return audio;
    const mono = this.ctx.createBuffer(1, audio.length, audio.sampleRate);
    mono.copyToChannel(a, 0);
    return mono;
  }

  conTono(cancion, semitonos) { return this.version(cancion, semitonos || 0); }

  async cargar(cancion, avance) {
    this.detener();
    const turno = (this.turno = (this.turno || 0) + 1);
    const v = await this.version(cancion, cancion.tono || 0, (h, n) => { if (turno === this.turno) avance?.(h, n); }, true);
    if (turno !== this.turno) return false;   // se eligió otra canción mientras cargaba
    this.reiniciar();
    this.cancion = cancion;
    escalaNueva(cancion);
    this.pistas = cancion.tracks.map((t, i) => {
      const gain = this.ctx.createGain();
      const fade = SIEMPRE.has(t.ch) ? this.ctx.createGain() : this.controlado(this.mandoMusica);
      fade.channelCount = 2;              // un audio mono suena igual de fuerte que uno estéreo
      fade.channelCountMode = 'explicit';
      const panner = this.ctx.createStereoPanner();
      gain.connect(fade).connect(panner);
      return { id: t.id, canal: t.ch, ver: v.pistas[i], clips: t.clips, completo: v.completos[i], original: this.recortar(v.completos[i], t.clips),
        gain, fade, panner, salida: null, medidor: this.medidor(fade) };
    });
    this.duracion = this.duracionDe(cancion, v.completos);
    this.medida = this.medirCancion();
    this.aplicarMezcla();
    await this.pedir(this.pistas, this.pos);
    return turno === this.turno;
  }

  // Cuán fuerte suena la música de la canción tal como viene (sin clic ni guía y sin mirar los faders).
  // Los silencios y las partes muy suaves no cuentan, para que no engañen la medida.
  sonoridad(musica = this.pistas.filter((p) => !SIEMPRE.has(p.canal) && p.original?.rms), peso = () => 1) {
    const largo = Math.max(0, ...musica.map((p) => p.original.rms.length));
    const fuerzas = [];
    let cima = 0;
    for (let i = 0; i < largo; i++) {
      let fuerza = 0, alto = 0;
      for (const p of musica) { fuerza += ((p.original.rms[i] || 0) * peso(p)) ** 2; alto += ((p.original.pico[i] || 0) * peso(p)) ** 2; }
      cima = Math.max(cima, alto);
      if (fuerza > 1e-6) fuerzas.push(fuerza);
    }
    const media = (l) => l.reduce((a, b) => a + b, 0) / l.length;
    if (!fuerzas.length) return null;
    const corte = media(fuerzas) / 10;
    return { db: 10 * Math.log10(media(fuerzas.filter((x) => x >= corte))), cima: 10 * Math.log10(cima) };
  }

  // Cuán fuerte se siente la música de esta canción, con los faders de sus pistas como están ahora: una voz casi apagada
  // no hace creer que la canción suena fuerte. Los faders de grupo no cuentan: moverlos es una decisión de quien toca.
  medirCancion() {
    const pistas = this.pistas.filter((p) => !SIEMPRE.has(p.canal) && p.original?.rms).map((p) => {
      const t = this.cancion.tracks.find((x) => x.id === p.id);
      return { rms: p.original.rms, pico: p.original.pico, peso: p.ver.peso || 1, vol: t?.mute || t?.apagada ? 0 : t?.vol ?? 1 };
    }).filter((p) => p.vol > 0);
    return intensidad(pistas);
  }

  // Lo que se le sube o baja a la música de esta canción. Se sube solo hasta donde no sature.
  gananciaPareja() {
    const propio = this.cancion?.ajusteVol || 0;       // lo que se le puso a mano en ⋮: vale siempre
    if (!this.parejo || !this.medida) return 10 ** (propio / 20);
    let db = Math.max(-18, Math.min(6, SONORIDAD - this.medida.db));
    if (db > 0) db = Math.min(db, Math.max(0, -2.5 - this.medida.cima));
    return 10 ** ((db + propio) / 20);
  }

  // A qué nivel suena la batería de esta canción, con sus faders y el volumen parejo. Sin batería, se estima con toda la música.
  nivelBateria() {
    const c = this.cancion;
    if (!c) return null;
    const musica = this.pistas.filter((p) => !SIEMPRE.has(p.canal) && p.original?.rms);
    const bateria = musica.filter((p) => p.canal === 'bateria');
    const volumen = (p) => (c.tracks.find((t) => t.id === p.id)?.vol ?? 1) * (c.mix?.[p.canal]?.vol ?? 1);
    const medida = this.sonoridad(bateria.length ? bateria : musica, volumen);
    if (!medida) return null;
    return medida.db + 20 * Math.log10(this.gananciaPareja()) - (bateria.length ? 0 : 6);
  }

  // El momento más fuerte de un audio corto (ventanas de 0,4 s), en dB. Se mide una sola vez.
  cimaDe(audio) {
    this.cimas ||= new WeakMap();
    if (!this.cimas.has(audio)) {
      const d = audio.getChannelData(0), ventana = Math.max(1, Math.round(audio.sampleRate * 0.4));
      let mayor = 0;
      for (let a = 0; a < d.length; a += ventana >> 1) {
        let suma = 0;
        const b = Math.min(d.length, a + ventana);
        for (let i = a; i < b; i++) suma += d[i] * d[i];
        mayor = Math.max(mayor, suma / ventana);
      }
      this.cimas.set(audio, 10 * Math.log10(mayor || 1e-12));
    }
    return this.cimas.get(audio);
  }

  // Volumen de un platillo grabado: acompaña a la batería, no se destaca. Nunca más fuerte que el «tope».
  nivelPlatillo(audio, tope = 2.4) {
    const bateria = this.nivelBateria();
    if (bateria == null) return tope / 3;
    return Math.min(tope, 10 ** ((bateria - PLATILLO_BAJO_BATERIA - this.cimaDe(audio)) / 20));
  }

  aplicarMezcla() {
    if (!this.cancion) return;
    const pareja = this.gananciaPareja();
    this.apuntarGrupos();
    const mix = this.cancion.mix;
    const haySolo = Object.values(mix).some((m) => m.solo);
    const t0 = this.ctx.currentTime;
    const poner = (param, v) => param.setTargetAtTime(v, t0, 0.01);
    // Nivel del canal (Batería, Click…) según la vista Set List y los efectos.
    const nivelDe = (id) => {
      const m = mix[id];
      const av = this.valorAuto(id, 'vol');
      let nivel = m.mute || (haySolo && !m.solo) || this.valorAuto(id, 'on') === 0 ? 0 : av != null ? aGanancia(av) : m.vol;
      nivel *= this.nivelGrupo(id);   // solo de grupo: lo que no es del grupo baja o sube poco a poco
      // Si falla ASIO todo cae a los parlantes de Windows: el clic y la guía no deben oírse ahí.
      if ((id === 'click' || id === 'guia') && this.guiasCalladas?.()) nivel = 0;
      return nivel;
    };
    const porId = new Map(this.cancion.tracks.map((t) => [t.id, t]));
    const hayPistaSolo = this.cancion.tracks.some((t) => t.solo && !t.apagada);
    let delClic = null;   // los controles de la pista de click, cuando mandan el clic propio
    let delGuia = null;   // y los de la pista de guía, cuando manda la guía propia
    for (const p of this.pistas) {
      const t = porId.get(p.id);
      if (!t) continue;
      // La pista puede tener sus propias líneas (se dibujan en el DAW): mandan sobre su volumen y suman al paneo.
      const suVol = this.valorAuto(t.id, 'vol');
      const suPan = this.valorAuto(t.id, 'pan') ?? (t.pan || 0);
      const propio = t.apagada || t.mute || (hayPistaSolo && !t.solo) || this.valorAuto(t.id, 'on') === 0 ? 0 : suVol != null ? aGanancia(suVol) : t.vol ?? 1;   // «apagada»: la pista está desactivada
      p.callada = !propio;
      if (this.cancion.clickGen && p.canal === 'click') {
        poner(p.gain.gain, 0);   // la pista de la canción se calla
        delClic = { nivel: Math.max(delClic?.nivel ?? 0, propio), pan: suPan };
        continue;
      }
      if (this.cancion.guiaGen && p.canal === 'guia') {
        poner(p.gain.gain, 0);
        delGuia = { nivel: Math.max(delGuia?.nivel ?? 0, propio), pan: suPan };
        continue;
      }
      poner(p.gain.gain, nivelDe(p.canal) * propio * (SIEMPRE.has(p.canal) ? 1 : pareja));
      poner(p.panner.pan, Math.max(-1, Math.min(1, (this.valorAuto(p.canal, 'pan') ?? mix[p.canal].pan) + suPan)));
      if (p.salida !== (t.salida || '')) {
        p.salida = t.salida || '';
        p.panner.disconnect();
        this.conectarPista(p);
      }
    }
    poner(this.canal.click.gain.gain, nivelDe('click') * (delClic?.nivel ?? 1));
    poner(this.canal.click.pan.pan, Math.max(-1, Math.min(1, (this.valorAuto('click', 'pan') ?? mix.click.pan) + (delClic?.pan || 0))));
    if (this.salidaClick !== this.claveClic()) this.conectarClick();
    poner(this.canal.guia.gain.gain, nivelDe('guia') * (delGuia?.nivel ?? 1));
    poner(this.canal.guia.pan.pan, Math.max(-1, Math.min(1, (this.valorAuto('guia', 'pan') ?? mix.guia.pan) + (delGuia?.pan || 0))));
    if (this.salidaGuia !== this.claveGuia()) this.conectarGuia();
  }

  // El reloj del tempo cambiante, o null si la canción no tiene línea de tempo.
  claveReloj(c) {
    const l = c?.auto?.master?.tempo;
    if (!l?.length || !this.tempoListo || this.pistas.length > 32 || !this.duracion) return '';
    return JSON.stringify([l, (c.sections || []).map((s) => [s.id, s.t]), c.bpm, c.tempos, this.duracion]);
  }
  relojDe(c) {
    const clave = this.claveReloj(c);
    this.relojClave = clave;
    if (!clave) return (this.relojCache = null);
    if (clave !== this.relojCacheClave || !this.relojCache) { this.relojCacheClave = clave; this.relojCache = crearReloj(c, this.duracion); }
    return this.relojCache;
  }

  // Instante del audio en que suena el segundo t de la canción.
  aCtx(t) {
    return this.reloj ? this.inicioCtx + (this.reloj.aNuevo(t) - this.u0) : this.inicioCtx + (t - this.inicioPos);
  }

  posicion() {
    if (!this.sonando) return this.pos;
    const pasado = Math.max(0, this.ctx.currentTime - this.inicioCtx);
    return this.reloj ? this.reloj.aOriginal(this.u0 + pasado) : this.inicioPos + pasado;
  }

  // La música entra y sale con un fundido corto. Click y guía son exactos, para que la banda cuente bien.
  crearFuentes(desde, cuando) {
    const sr = this.ctx.sampleRate;
    const punto = Math.round(desde * sr) / sr, instante = Math.round(cuando * sr) / sr;   // justo en una muestra
    if (this.reloj && this.pistas.length) {
      try {
        const lista = this.pistas.filter((p) => punto < p.ver.cuadros / p.ver.sr);
        return new VozTempo(this, lista, punto, instante, this.reloj, SIEMPRE).voces;
      } catch (e) {
        registrar('TEMPO', `no se pudo estirar en vivo: ${e.message}`);
        this.reloj = null;
      }
    }
    return this.pistas.filter((p) => punto < p.ver.cuadros / p.ver.sr).map((p) => {
      let entrada = p.gain;
      const conFundido = !SIEMPRE.has(p.canal);
      if (conFundido) {
        entrada = this.controlado(this.mandoPlay);
        entrada.connect(p.gain);
      }
      const voz = new Voz(this, p, punto, instante, entrada);
      voz.conFundido = conFundido;
      this.vivas.add(voz);
      voz.bombear();
      return voz;
    });
  }

  anclar(desde, cuando) {
    this.inicioCtx = cuando;
    this.inicioPos = desde;
    this.u0 = this.reloj ? this.reloj.aNuevo(desde) : desde;
    this.midiDesde = desde;   // hasta dónde ya se enviaron notas MIDI
    this.guiaDesde = desde;   // y hasta dónde ya se programaron voces de la guía
    this.guiaDicho = null;    // el último nombre de sección que se anunció (y para cuál cambio)
    { const rj = rejilla(this.cancion); this.pulso = rj.primerClick(rj.pulsoDe(desde)); }
  }

  async reproducir(subida = FUNDIDO) {
    if (!this.cancion || this.sonando) return;
    // Dos órdenes seguidas de play (doble toque, tecla y botón) no pueden arrancar la canción dos veces.
    if (this.arrancando) return registrar('PLAY', 'ignorado: ya estaba arrancando');
    this.arrancando = true;
    try {
      await this.arrancar(subida);
    } finally {
      this.arrancando = false;
    }
  }

  async arrancar(subida) {
    this.subida = subida;
    await this.ctx.resume();
    await this.tempoModulo;
    if (!this.cancion || this.sonando) return;
    if (this.pos >= this.fin) this.pos = 0;
    this.reloj = this.relojDe(this.cancion);
    const pistas = this.pistas;
    await this.pedir(pistas, this.pos);
    if (pistas !== this.pistas || !this.cancion || this.sonando) return;
    registrar('PLAY', `${this.cancion.titulo} desde ${this.pos.toFixed(2)} s, tono ${this.cancion.tono || 0}`);
    const cuando = this.ctx.currentTime + 0.05;
    this.mandoPlay = this.ctx.createConstantSource();
    this.mandoPlay.offset.value = 0;
    this.mandoPlay.offset.setValueAtTime(0, cuando);
    this.mandoPlay.offset.linearRampToValueAtTime(1, cuando + subida);
    this.mandoPlay.start();
    this.entrada = cuando;
    this.fuentes = this.crearFuentes(this.pos, cuando);
    this.anclar(this.pos, cuando);
    this.sonando = true;
  }

  silenciarFuentes(cuando = 0) {
    for (const f of this.fuentes) { try { f.stop(cuando); } catch { /* ya detenida */ } }
    this.callarGuia(cuando);
    this.callarClics(cuando);
  }

  // Corta las voces de la guía (con una caída mínima para que no suene un golpe).
  callarGuia(cuando = this.ctx.currentTime) {
    const t = Math.max(cuando, this.ctx.currentTime);
    for (const { f, g } of this.vozSonando) {
      try { g.gain.setTargetAtTime(0, t, 0.004); f.stop(t + 0.03); } catch { /* ya detenida */ }
    }
    this.vozSonando = [];
  }

  // Deja que lo que suena se apague de a poco, para que la siguiente entre encima.
  soltarDeAPoco(segundos) {
    if (!this.sonando) return;
    const saliendo = { fuentes: this.fuentes.filter((f) => f.conFundido), mando: this.mandoPlay };
    this.salidaLarga = segundos;
    this.pausar(segundos);
    this.saliendo = saliendo;
  }

  // Corta lo que todavía se estaba apagando de la canción anterior.
  cortarSaliente() {
    if (!this.saliendo) return;
    const t = this.ctx.currentTime;
    const { fuentes, mando } = this.saliendo;
    mando.offset.cancelAndHoldAtTime?.(t);
    mando.offset.linearRampToValueAtTime(0, t + FUNDIDO);
    for (const f of fuentes) { try { f.stop(t + FUNDIDO); } catch { /* ya detenida */ } }
    this.saliendo = null;
  }

  pausar(bajada = FUNDIDO) {
    if (!this.sonando) return;
    if (bajada === FUNDIDO) this.cortarSaliente();
    this.pos = Math.min(this.posicion(), this.duracion);
    const t = this.ctx.currentTime;
    const mando = this.mandoPlay;
    // Se fija el volumen que lleva en este instante y desde ahí baja. Sin ese punto, el navegador
    // calcula la bajada desde el final de la subida y, si pasó rato, el corte suena en seco.
    const nivel = Math.max(0, Math.min(1, (t - this.entrada) / this.subida));
    mando.offset.cancelScheduledValues(t);
    mando.offset.setValueAtTime(nivel, t);
    mando.offset.linearRampToValueAtTime(0, t + bajada);
    for (const f of this.fuentes) { try { f.stop(f.conFundido ? t + bajada : 0); } catch { /* ya detenida */ } }
    mando.stop(t + bajada + 0.1);
    this.silenciarMidi();
    this.callarGuia();
    this.callarClics();
    this.sonando = false;
    this.finEn = null;
    this.soltarEfectos();
    this.soltarFinales();
    registrar('PAUSA', `en ${this.pos.toFixed(2)} s`);
    // Lo que sonara fuera de la lista (no debería existir) también se apaga: pausar siempre calla todo.
    const sueltas = [...this.vivas].filter((f) => !this.fuentes.includes(f) && !this.saliendo?.fuentes.includes(f));
    if (sueltas.length) registrar('SUELTAS', `${sueltas.length} fuentes fuera de lista, apagadas`);
    for (const f of sueltas) { try { f.stop(t + bajada); } catch { /* ya detenida */ } }
  }

  // Botón de pánico: corta ya todo lo que suene, sin fundidos.
  silencioTotal() {
    registrar('SILENCIO', `corte total, ${this.vivas.size} fuentes`);
    for (const f of this.vivas) { try { f.stop(); } catch { /* ya detenida */ } }
    this.vivas.clear();
    try { this.mandoPlay?.stop(); } catch { /* ya detenido */ }
    this.soltarFinales(true);
    this.fuentes = [];
    this.saliendo = null;
    this.pos = Math.min(this.posicion(), this.duracion);
    this.sonando = false;
    this.finEn = null;
    this.silenciarMidi();
    this.callarGuia();
    this.callarClics();
    this.soltarEfectos();
  }

  // Dónde termina la canción: el final que se haya puesto, o el del audio si no se puso ninguno.
  get fin() {
    const f = this.cancion?.fin;
    return f > 0 ? Math.min(f, this.duracion) : this.duracion;
  }

  // La canción llegó sola a su final (no es lo mismo que tocar detener).
  terminar() {
    this.detener();
    this.alTerminar?.();
  }

  detener() {
    this.pausar();
    this.pos = 0;
    this.enCola = null;
    this.remixIdx = 0;
  }

  // Sonando, el cambio se agenda 50 ms más adelante sin cortar el audio.
  ir(t) {
    const destino = Math.max(0, Math.min(t, this.duracion));
    if (this.sonando) registrar('SALTO', `a ${destino.toFixed(2)} s`);
    // En remix, si el usuario se mueve a otra sección, el orden sigue desde ahí.
    if (this.remixActivo) {
      const id = this.seccionEn(destino)?.id;
      const orden = this.cancion.remix;
      if (orden[this.remixIdx] !== id && orden.includes(id)) this.remixIdx = orden.indexOf(id);
    }
    const turno = (this.turnoIr = (this.turnoIr || 0) + 1);
    if (!this.sonando) { this.pos = destino; this.pedir(this.pistas, destino); return; }
    const pistas = this.pistas;
    const saltar = () => {
      if (turno !== this.turnoIr || pistas !== this.pistas || !this.sonando) return;
      const cuando = this.ctx.currentTime + 0.05;
      this.finEn = null;
      this.silenciarFuentes(cuando);
      this.silenciarMidi(cuando);
      this.soltarFinales();
      this.reloj = this.relojDe(this.cancion);
      this.fuentes = this.crearFuentes(destino, cuando);
      this.anclar(destino, cuando);
    };
    // Lo que suena sigue hasta que el destino esté leído (unas centésimas).
    const falta = this.pedir(pistas, destino);
    if (falta) return falta.then(saltar);
    saltar();
  }

  // Adelanta (+1) o atrasa (−1) la secuencia un tiempo, para cuadrarla con la banda.
  empujar(tiempos) {
    const desfase = this.sonando ? 0.05 : 0;
    const r = rejilla(this.cancion);
    this.ir(r.tiempoDe(r.pulsoDe(this.posicion() + desfase) + tiempos));
  }

  // Solo de las pistas marcadas con "o" o con "b": queda puesto hasta que se vuelva a apretar el botón (o se pause).
  // Se pueden tener los dos grupos prendidos a la vez: suena lo que es de cualquiera de los dos.
  alternarGrupo(g) {
    if (!this.sonando) return;
    if (this.grupos.has(g)) this.grupos.delete(g); else this.grupos.add(g);
    this.aplicarMezcla();   // cada canal sube o baja solo, en 5 s, desde donde esté
  }

  // El platillo de la bajada se calcula una vez, aparte (platillo-worker.js), y queda como audios en memoria.
  prepararPlatillo() {
    // El platillo de verdad (grabado en Ableton: 4 compases, sube 2 y cae en el compás 3). Si falta, queda el calculado.
    fetch(new URL('./platillo/entrada.mp3', import.meta.url)).then((x) => x.arrayBuffer()).then((x) => this.ctx.decodeAudioData(x))
      .then((b) => { this.platilloReal = b; }).catch((e) => registrar('PLATILLO', `sin el platillo real: ${e.message}`));
    // «Platillos finales»: suena entre una canción y la siguiente y no se corta al cambiar.
    fetch(new URL('./platillo/finales.mp3', import.meta.url)).then((x) => x.arrayBuffer()).then((x) => this.ctx.decodeAudioData(x))
      .then((b) => { this.platilloFinal = b; }).catch((e) => registrar('PLATILLO', `sin los platillos finales: ${e.message}`));
    try {
      const w = new Worker(new URL('./platillo-worker.js', import.meta.url), { type: 'module' });
      w.onmessage = ({ data: { sr, piezas } }) => {
        this.platillo = {};
        for (const [nombre, canales] of Object.entries(piezas)) {
          const b = this.ctx.createBuffer(2, canales[0].length, sr);
          canales.forEach((d, c) => b.copyToChannel(d, c));
          this.platillo[nombre] = b;
        }
        w.terminate();
      };
      w.onerror = () => w.terminate();
      w.postMessage(this.ctx.sampleRate);
    } catch (e) { registrar('PLATILLO', `sin platillo nuevo: ${e.message}`); }
  }

  // Platillos finales: su punto más alto cae en el instante t (segundos de la canción) de la transición. Va directo a la salida,
  // sin pasar por la música ni por las pistas, así que sigue sonando aunque la canción cambie.
  // Con `desde` (la sección Final o Ending), el platillo empieza justo ahí; `t` sigue siendo el momento de la transición.
  platilloFinales(t, desde = null) {
    const b = this.platilloFinal;
    if (!b || !this.sonando) return false;
    this.soltarFinales(true);
    const ahora = this.ctx.currentTime;
    const inicio = desde == null ? this.aCtx(t) - CIMA_FINAL : this.aCtx(desde);
    const f = this.ctx.createBufferSource(), g = this.ctx.createGain();
    f.buffer = b;
    g.gain.value = this.nivelPlatillo(b);
    f.connect(g).connect(this.salidaA(''));
    if (inicio >= ahora) f.start(inicio); else f.start(ahora, Math.min(b.duration - 0.1, ahora - inicio));   // si ya va tarde, entra por la mitad
    this.finales = { f, g, trans: this.aCtx(t) };
    this.finalesPara = this.inicioCtx;
    f.onended = () => { if (this.finales?.f === f) this.finales = null; try { g.disconnect(); } catch { /* ya suelto */ } };
    registrar('PLATILLOS', desde == null ? `finales: punto más alto en ${t.toFixed(2)} s` : `finales: empiezan en ${desde.toFixed(2)} s, transición en ${t.toFixed(2)} s`);
    return true;
  }
  finalesArmados() { return !!this.finales && this.finalesPara === this.inicioCtx; }
  // Si se pausa, salta o cambia algo lejos del punto más alto, se apaga. Cerca de él (la transición misma) sigue sonando.
  soltarFinales(duro = false) {
    const x = this.finales;
    if (!x) return;
    const t = this.ctx.currentTime;
    if (!duro && t >= x.trans - 0.6 && t <= x.trans + 1.5) return;   // la transición misma: no se corta
    x.g.gain.cancelScheduledValues(0);
    x.g.gain.setValueAtTime(x.g.gain.value, t);
    x.g.gain.linearRampToValueAtTime(0, t + 0.08);
    try { x.f.stop(t + 0.1); } catch { /* ya terminó */ }
    this.finales = null;
  }

  // El platillo grabado: su punto más alto (mitad del audio) cae justo en el cambio de sección, y la caída sigue sonando después.
  // Está hecho a 107.8 BPM; se acelera o frena un poco para seguir el tempo de la canción.
  platilloReal_(t, largo, fin) {
    const b = this.platilloReal, BPM_BASE = 107.77;
    const bpm = rejilla(this.cancion).bpmEn(fin) * (this.reloj?.rapidez?.(fin) ?? 1);
    const rapidez = Math.max(0.85, Math.min(1.2, bpm / BPM_BASE));
    const cima = b.duration / 2 / rapidez;                 // segundos desde que empieza hasta el punto más alto
    const inicio = t + largo - cima;
    const f = this.ctx.createBufferSource(), g = this.ctx.createGain();
    f.buffer = b;
    f.playbackRate.value = rapidez;
    g.gain.value = this.nivelPlatillo(b);                  // según la batería de la canción
    f.connect(g).connect(this.musica);
    // Si se aprieta con menos de dos compases, entra por la mitad: llega igual al punto más alto en el cambio.
    if (inicio >= t) f.start(inicio); else f.start(t, (t - inicio) * rapidez);
    f.stop(t + largo + cima + 0.3);
    return { fuente: f, fuentes: [f], fin: t + largo, inicio: t, largo };
  }

  // Un platillo que sube y cae en un crash justo en el cambio de sección.
  platilloBajada(t, largo) {
    const p = this.platillo, fuentes = [];
    const capas = [['medio', curvas.medio], ['agudo', curvas.agudo], ['metal', curvas.metal]];
    const bus = this.ctx.createGain();
    bus.gain.value = 0.9;
    bus.connect(this.musica);
    for (const [nombre, curva] of capas) {
      const f = this.ctx.createBufferSource(), g = this.ctx.createGain();
      f.buffer = p[nombre];
      f.loop = true;
      const puntos = new Float32Array(256);
      for (let i = 0; i < 256; i++) puntos[i] = curva(i / 255);
      g.gain.setValueAtTime(0, t);
      g.gain.setValueCurveAtTime(puntos, t, largo);
      g.gain.setValueAtTime(0, t + largo + 0.005);
      f.connect(g).connect(bus);
      f.start(t);
      f.stop(t + largo + 0.01);
      fuentes.push(f);
    }
    const golpe = this.ctx.createBufferSource();
    golpe.buffer = p.crash;
    golpe.connect(bus);
    golpe.start(t + largo);
    fuentes.push(golpe);
    return { fuentes, fin: t + largo, inicio: t, largo };
  }

  // Bajada: las pistas marcadas con "o" se quedan, las demás bajan, y sube un platillo hasta el cambio de sección.
  armarBajada() {
    if (!this.sonando) return;
    if (this.bajada) { this.soltarBajada(); return; }   // volver a apretarla solo apaga la bajada, no toca el solo de grupo
    const sec = this.seccionEn(this.posicion());
    const fin = sec ? this.finDe(sec) : this.fin;
    const t = this.ctx.currentTime;
    const largo = Math.max(0.5, this.aCtx(fin) - t);     // segundos de audio hasta el cambio (cuenta el tempo cambiante)
    if (this.platilloReal) {
      this.bajada = this.platilloReal_(t, largo, fin);
      this.bajada.seccion = sec?.id;
      this.aplicarMezcla();
      return;
    }
    if (this.platillo) {
      this.bajada = this.platilloBajada(t, largo);
      this.bajada.seccion = sec?.id;
      this.aplicarMezcla();
      return;
    }
    const ruido = this.ctx.createBuffer(1, Math.ceil(this.ctx.sampleRate * (largo + 1.5)), this.ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const fuente = this.ctx.createBufferSource();
    const filtro = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    fuente.buffer = ruido;
    filtro.type = 'highpass';
    filtro.frequency.value = 6000;
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + largo);
    gain.gain.exponentialRampToValueAtTime(0.001, t + largo + 1.5);
    fuente.connect(filtro).connect(gain).connect(this.musica);
    fuente.start(t);
    this.bajada = { fuente, fuentes: [fuente], fin: t + largo, inicio: t, largo };
    this.bajada.seccion = sec?.id;
    this.aplicarMezcla();
  }

  // Cada efecto se suelta por su cuenta: el solo de grupo y la bajada no se afectan entre sí.
  soltarGrupo() {
    if (!this.grupos.size && !this.rampasGrupo.size) return;
    this.grupos.clear();
    this.rampasGrupo.clear();
    this.aplicarMezcla();
  }

  // La bajada se acaba sola al llegar al cambio (o al volver a empezar el bucle): el platillo termina de sonar solo.
  // duro = false: se deja de seguir esa bajada, pero el platillo termina de sonar solo (saltos de sección, grupos…).
  soltarBajada(duro = true) {
    if (!this.bajada) return;
    if (duro && this.ctx.currentTime < this.bajada.fin - 0.1) {
      for (const f of this.bajada.fuentes) { try { f.stop(); } catch { /* ya terminó */ } }
    }
    this.bajada = null;
    this.aplicarMezcla();
  }

  // Pausar, detener o saltar: se sueltan los dos.
  soltarEfectos() {
    this.soltarBajada();
    this.soltarGrupo();
  }

  // Solo de grupo: nivel (1 = normal, 0 = en silencio) de lo que NO es del grupo, moviéndose en 5 s como «Bajar música».
  // La velocidad es siempre la misma (todo el recorrido en 5 s): si falta poco, llega pronto, aunque se toque muchas veces.
  nivelDeRampa(r) { return r.de + (r.a - r.de) * (r.dura ? Math.max(0, Math.min(1, (this.ctx.currentTime - r.desde) / r.dura)) : 1); }
  // Cada canal lleva su propia rampa: baja a 0 si no es de ningún grupo prendido y sube a 1 si es de alguno (o si no hay ninguno).
  // Las rampas solo las mueve el motor (desde aplicarMezcla); la pantalla nada más las lee.
  apuntarGrupos() {
    const ahora = this.ctx.currentTime;
    for (const id of Object.keys(this.cancion?.mix || {})) {
      if (SIEMPRE.has(id)) continue;
      const meta = !this.grupos.size || [...this.grupos].some((g) => this.cancion.mix[id]?.[g]) ? 1 : 0;
      const r = this.rampasGrupo.get(id);
      if ((r ? r.a : 1) !== meta) {
        const de = r ? this.nivelDeRampa(r) : 1;
        this.rampasGrupo.set(id, { de, a: meta, desde: ahora, dura: SEGUNDOS * Math.abs(meta - de) });
      } else if (r && meta === 1 && ahora >= r.desde + r.dura) this.rampasGrupo.delete(id);
    }
  }
  nivelGrupo(id) {
    const r = this.rampasGrupo.get(id);
    return r ? this.nivelDeRampa(r) : 1;
  }
  // ¿Queda algo por aplicar? Mientras se mueve, y una vez más al llegar arriba para dejar el volumen completo.
  grupoMoviendo() {
    for (const r of this.rampasGrupo.values()) if (r.a === 1 || this.ctx.currentTime < r.desde + r.dura + 0.1) return true;
    return false;
  }
  // Para saber si hay que volver a dibujar los faders.
  firmaGrupo() {
    // El nivel de cada canal: con varios moviéndose a la vez, mirar uno solo dejaba los otros sin redibujar.
    const niveles = [...this.rampasGrupo].map(([id, r]) => `${id}:${this.nivelDeRampa(r).toFixed(3)}`);
    return `${[...this.grupos].join('')}|${niveles.join(',')}`;
  }

  // Nivel de la música ahora mismo: 1 arriba, 0 abajo.
  nivelMusica() {
    const { de, a, desde } = this.rampa;
    return de + (a - de) * Math.max(0, Math.min(1, (this.ctx.currentTime - desde) / SEGUNDOS));
  }

  // Baja la música en 5 segundos, o la sube si ya iba hacia abajo. Click y guía no se tocan.
  async alternarMusica() {
    await this.ctx.resume();
    const t = this.ctx.currentTime;
    const de = this.nivelMusica();
    this.musicaAbajo = !this.musicaAbajo;
    const a = this.musicaAbajo ? 0 : 1;
    const nivel = this.mandoMusica.offset;
    nivel.cancelScheduledValues(t);
    nivel.setValueAtTime(de, t);
    nivel.linearRampToValueAtTime(a, t + SEGUNDOS);
    this.rampa = { de, a, desde: t };
  }

  restaurarMusica() {
    this.musicaAbajo = false;
    this.rampa = { de: 1, a: 1, desde: 0 };
    this.mandoMusica.offset.cancelScheduledValues(this.ctx.currentTime);
    this.mandoMusica.offset.setValueAtTime(1, this.ctx.currentTime);
  }

  secciones() {
    return [...(this.cancion?.sections || [])].sort((a, b) => a.t - b.t);
  }

  seccionEn(t) {
    return this.secciones().filter((s) => s.t <= t + 0.01).pop() || null;
  }

  finDe(sec) {
    const sig = this.secciones().find((s) => s.t > sec.t);
    return sig ? sig.t : this.fin;
  }

  // Parado salta al tiro; sonando espera a que termine la sección actual.
  async pedirSeccion(id) {
    const destino = this.secciones().find((s) => s.id === id);
    if (!destino) return;
    this.remixIdx = Math.max(0, (this.cancion.remix || []).indexOf(id));
    if (!this.sonando) { this.pos = destino.t; this.pedir(this.pistas, destino.t); return; }
    this.enCola = this.enCola === id ? null : id;
  }

  async usarRemix(activo) {
    this.remixActivo = activo;
    this.remixIdx = 0;
    this.finEn = null;
    const primera = this.secciones().find((s) => s.id === this.cancion?.remix?.[0]);
    if (activo && primera) await this.ir(primera.t);
  }

  proximoSalto() {
    const actual = this.seccionEn(this.posicion());
    const porId = (id) => this.secciones().find((s) => s.id === id);
    const en = actual ? this.finDe(actual) : this.secciones()[0]?.t ?? this.fin;
    if (this.enCola && porId(this.enCola)) return { en, a: porId(this.enCola).t, tipo: 'cola' };
    if (this.repetirUna && actual?.id === this.repetirUna) return { en, a: actual.t, tipo: 'bucle', una: true };
    if (this.repetir && actual?.id === this.repetir) return { en, a: actual.t, tipo: 'bucle' };
    if (this.remixActivo && actual) {
      const sig = porId(this.cancion.remix[this.remixIdx + 1]);
      return sig ? { en, a: sig.t, tipo: 'remix' } : { en, a: null, tipo: 'fin' };
    }
    // Proyecto MIDI en bucle: al llegar al final vuelve al comienzo.
    if (this.cancion?.enBucle && en >= this.fin - 1e-6 && soloMidi(this.cancion)) return { en: this.fin, a: 0, tipo: 'bucle', entera: true };
    return null;
  }

  tick() {
    this.apagarNotas();
    for (const v of this.vivas) v.bombear();
    if (!this.sonando) {
      // Al parar, la mezcla vuelve a lo que marcan los faders.
      if (this.autoViva) { this.autoViva = false; this.autoPausa.clear(); this.aplicarMezcla(); this.aplicarMaster(); }
      return;
    }
    const ahora = this.posicion();
    if (hayAuto(this.cancion)) {
      const ms = performance.now();
      if (ms - (this.ultAuto || 0) > 45) { this.ultAuto = ms; this.autoViva = true; this.aplicarMezcla(); this.aplicarMaster(); }
    }
    // El solo de grupo mueve los volúmenes poco a poco: se actualiza mientras dura el fundido.
    if (this.rampasGrupo.size && this.grupoMoviendo()) {
      const ms = performance.now();
      if (ms - (this.ultGrupo || 0) > 40) { this.ultGrupo = ms; this.aplicarMezcla(); }
    }
    if (this.finEn !== null && ahora >= this.finEn) { this.terminar(); return; }
    if (performance.now() - (this.ultReloj || 0) > 250) {
      this.ultReloj = performance.now();
      if (this.claveReloj(this.cancion) !== (this.relojClave || '') && this.finEn === null) this.ir(ahora + 0.05);   // se movió la línea de tempo
    }
    if (this.bajada && (this.ctx.currentTime >= this.bajada.fin || this.seccionEn(ahora)?.id !== this.bajada.seccion)) this.soltarBajada(false);   // la bajada, hasta el cambio
    const salto = this.ctx.currentTime >= this.inicioCtx ? this.proximoSalto() : null;
    this.salto = salto;
    if (salto?.a != null) this.pedir(this.pistas, salto.a);   // el destino del salto, leído con tiempo
    this.programarMidi(ahora, salto ? salto.en : this.fin);
    if (salto && salto.en - ahora < 0.15) {
      const cuando = this.aCtx(salto.en);
      if (salto.tipo === 'fin') {
        this.finEn = salto.en;
        this.silenciarFuentes(cuando);
        return;
      }
      this.silenciarFuentes(cuando);
      this.fuentes = this.crearFuentes(salto.a, cuando);
      this.anclar(salto.a, cuando);
      if (salto.una) { this.repetirUna = null; this.alRepetirUna?.(); }   // ya volvió una vez: sigue la canción
      if (salto.tipo === 'cola') this.enCola = null;
      if (salto.tipo === 'remix') this.remixIdx++;
      return;
    }
    if (ahora >= this.fin) { this.terminar(); return; }
    if (this.cancion.clickGen) this.programarClick(ahora, salto ? salto.en : this.fin);
    if (this.cancion.guiaGen) this.programarGuia(ahora, salto ? salto.en : this.fin);
  }

  // Envía las notas MIDI que caen en los próximos 150 ms, sin pasar de un salto.
  programarMidi(ahora, limite) {
    const hasta = Math.min(ahora + 0.15, limite);
    if (hasta <= this.midiDesde) return;
    for (const m of this.midiDe?.(this.cancion) ?? this.cancion.midi ?? []) {
      if (!this.midi || m.mute || m.apagada) continue;
      // Sin salida MIDI no suena nada, pero igual se avisa (por internet) a quien escuche.
      if (!m.salida && !this.alNotaMidi) continue;
      for (const n of m.notas) {
        if (n.t < this.midiDesde - 1e-4 || n.t >= hasta - 1e-4) continue;
        const on = this.aCtx(n.t);
        // Marcas del mapa MIDI: un control se envía una sola vez, sin «apagar».
        if (n.tipo === 'cc') { if (m.salida) this.midi.control(m.salida, m.canal, n.nota, n.vel, on); continue; }
        this.alNotaMidi?.(m, n.nota, on - this.ctx.currentTime);
        if (!m.salida) continue;
        const off = Math.max(on + 0.01, this.aCtx(Math.min(n.t + n.dur, limite)) - 0.005);
        this.midi.nota(m.salida, m.canal, n.nota, n.vel, on);
        this.abiertas.push({ salida: m.salida, canal: m.canal, nota: n.nota, on, off });
      }
      // La pista de las secciones avisa un golpe de clic antes de cada cambio.
      if (m.marcas) {
        const { envios, ultima } = avisos(m.marcas, {
          desde: this.midiDesde, hasta, salto: this.salto, adelanto: 60 / rejilla(this.cancion).bpmEn(this.posicion()), ultima: this.avisada,
        });
        for (const { en, nota } of envios) {
          const on = this.aCtx(en);
          this.alNotaMidi?.(m, nota, on - this.ctx.currentTime);
          if (!m.salida) continue;
          this.midi.nota(m.salida, m.canal, nota, 100, on);
          this.abiertas.push({ salida: m.salida, canal: m.canal, nota, on, off: on + 0.1 });
        }
        this.avisada = ultima;
      }
    }
    this.midiDesde = hasta;
  }

  apagarNotas() {
    if (!this.abiertas?.length) return;
    const limite = this.ctx.currentTime + 0.15;
    this.abiertas = this.abiertas.filter((n) => {
      if (n.off > limite) return true;
      this.midi.apagar(n.salida, n.canal, n.nota, n.off);
      return false;
    });
  }

  // Al pausar, detener o saltar no puede quedar ninguna nota pegada.
  silenciarMidi(cuando = this.ctx.currentTime) {
    for (const n of this.abiertas || []) this.midi.apagar(n.salida, n.canal, n.nota, Math.max(cuando, n.on + 0.01));
    this.abiertas = [];
    this.avisada = null;      // al pausar o saltar a mano se vuelve a avisar dónde se está
  }

  programarClick(ahora, limite) {
    const r = rejilla(this.cancion);
    const ritmo = this.cancion.ritmo || 1;   // se lee en cada pulso: cambiarlo suena enseguida
    while (r.tiempoDe(this.pulso) < Math.min(ahora + ADELANTO_CLIC, limite)) {
      const cuando = this.aCtx(r.tiempoDe(this.pulso));
      if (cuando >= this.ctx.currentTime) {
        const fuerte = esFuerteEn(this.pulso, r, ritmo);
        const sonido = this.clic?.[fuerte ? 'marcado' : 'tiempo'];
        if (sonido) {
          const f = this.ctx.createBufferSource();
          f.buffer = sonido.b;
          f.connect(this.canal.click.gain);
          const inicio = cuando - sonido.antes;
          f.start(Math.max(inicio, this.ctx.currentTime), Math.max(0, this.ctx.currentTime - inicio));
          this.agendarClic(f);
        } else {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.frequency.value = fuerte ? 1600 : 1000;
          g.gain.setValueAtTime(0.5, cuando);
          g.gain.exponentialRampToValueAtTime(0.001, cuando + 0.05);
          o.connect(g).connect(this.canal.click.gain);
          o.start(cuando);
          o.stop(cuando + 0.06);
          this.agendarClic(o);
        }
      }
      this.pulso = r.siguienteClick(this.pulso);
    }
  }

  // Con el clic agendado por adelantado, pausar o saltar tiene que callar también los golpes que aún no suenan.
  agendarClic(f) {
    this.clicsAgendados.add(f);
    f.onended = () => this.clicsAgendados.delete(f);
  }
  callarClics(cuando = 0) {
    for (const f of this.clicsAgendados) { try { f.stop(cuando); } catch { /* ya detenido */ } }
    this.clicsAgendados.clear();
  }

  // Programa las voces de la guía que caen en los próximos 150 ms: el nombre de la sección que viene y el conteo.
  programarGuia(ahora, limite) {
    const hasta = Math.min(ahora + 0.15, limite);
    if (hasta <= this.guiaDesde) return;
    const modo = this.cancion.conteo === 'cada' ? 'cada' : 'inicio';
    const salto = this.salto?.a != null ? this.salto : null;   // si se pidió otra sección, se anuncia esa
    const eventos = eventosGuia(this.cancion, rejilla(this.cancion), this.durVoz, modo, salto);
    for (const e of eventos) {
      if (e.t < this.guiaDesde - 1e-4 || e.t >= hasta - 1e-4) continue;
      this.tocarVoz(e.clave, e.t);
      if (e.para !== undefined && !/^\d$/.test(e.clave)) this.guiaDicho = { para: e.para, clave: e.clave };
    }
    // Si se pidió el salto cuando ya había pasado la hora de anunciarla, se dice ahora (si todavía cabe antes del cambio).
    const nueva = salto && eventos.find((e) => e.destino);
    if (nueva && nueva.t < this.guiaDesde - 1e-4 && !(this.guiaDicho?.para === nueva.para && this.guiaDicho.clave === nueva.clave)
      && this.guiaDesde + (this.durVoz[nueva.clave] || 0) + 0.05 <= nueva.limite) {
      this.tocarVoz(nueva.clave, this.guiaDesde);
      this.guiaDicho = { para: nueva.para, clave: nueva.clave };
    }
    this.guiaDesde = hasta;
  }

  // Una voz de la guía a la hora t de la canción.
  tocarVoz(clave, t) {
    const b = this.voces[clave];
    const cuando = this.aCtx(t);
    if (!b || cuando < this.ctx.currentTime) return;
    // Si la voz anterior aún suena (tempos muy rápidos), se baja un instante antes para que no se encimen.
    for (const v of this.vozSonando) {
      if (v.fin > cuando) { v.g.gain.setValueAtTime(1, Math.max(cuando - 0.008, 0)); v.g.gain.linearRampToValueAtTime(0, cuando + 0.004); v.f.stop(cuando + 0.01); v.fin = cuando; }
    }
    const f = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    f.buffer = b;
    f.connect(g).connect(this.canal.guia.gain);
    f.start(cuando);
    const voz = { f, g, fin: cuando + b.duration };
    this.vozSonando.push(voz);
    f.onended = () => { this.vozSonando = this.vozSonando.filter((x) => x !== voz); };
  }

  async cambiarTono(semitonos) {
    const turno = (this.turnoTono = (this.turnoTono || 0) + 1);
    const pistas = this.pistas;
    if (!this.cancion) return;
    const v = await this.version(this.cancion, semitonos, null, true);
    if (turno !== this.turnoTono || pistas !== this.pistas) return;
    pistas.forEach((p, i) => { p.ver = v.pistas[i]; });
    this.caminoTono = v.camino;
    if (this.sonando) await this.ir(this.posicion() + 0.05);
    else await this.pedir(pistas, this.pos);
  }

  // envelope: cuánto del timbre original se conserva (voces 128, instrumentos 8, como en Ableton).
  // Detiene los cambios de tono que quedaron andando (para que un intento cortado no siga gastando el procesador).
  cortarTono() { for (const w of this.obreros || []) w.terminate(); this.obreros?.clear(); }

  transponer(buffer, semitonos, envelope = 0, finoRubber = false, opciones, alAvance) {
    const largo = buffer.length, sr = buffer.sampleRate;
    const canales = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i).slice());
    return new Promise((listo, falla) => {
      const w = new Worker('./tono-worker.js', { type: 'module' });
      (this.obreros ||= new Set()).add(w);
      // Si el cálculo no avisa nada en 90 segundos, está trabado: se corta para reintentar en vez de esperar de más.
      let vigilante;
      let espera = finoRubber ? 90000 : 600000;   // el método propio (voces) no avisa su avance: se le da más margen
      const vigilar = () => { clearTimeout(vigilante); vigilante = setTimeout(() => { w.terminate(); this.obreros.delete(w); falla(new Error('El cambio de tono se quedó detenido')); }, espera); };
      const fin = () => { clearTimeout(vigilante); w.terminate(); this.obreros.delete(w); };
      vigilar();
      w.onmessage = (e) => {
        if (!Array.isArray(e.data)) { if (e.data.respaldo) espera = 600000; vigilar(); if (e.data.progreso != null) alAvance?.(e.data.progreso); return; }
        fin();
        const salida = this.ctx.createBuffer(e.data.length, largo, sr);
        e.data.forEach((datos, i) => salida.copyToChannel(datos, i));
        listo(salida);
      };
      w.onerror = (err) => { fin(); falla(err); };
      w.postMessage({ canales, sr, razon: 2 ** (semitonos / 12), envelope, motor: finoRubber ? 'rubberband' : '', rapido: ES_CELULAR, opciones }, canales.map((c) => c.buffer));
    });
  }
}
