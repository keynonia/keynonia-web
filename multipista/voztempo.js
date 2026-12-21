// Las pistas de una canción sonando con tempo cambiante: una sola pieza de audio (tempo-procesador.js) con una salida por pista.
// Imita a Voz (voz.js): el motor las maneja igual (bombear, stop, conFundido).
import { TROZO } from './listo.js';
import { invertirTabla } from './tempomapa.js';

const ADELANTE = 6;   // segundos que se dejan enviados al procesador

export class VozTempo {
  // reloj: de tempomapa.js. desde: segundo (del audio original); cuando: instante del audio en que suena.
  constructor(motor, pistas, desde, cuando, reloj, siempre) {
    this.motor = motor;
    this.ctx = motor.ctx;
    this.pistas = pistas;
    this.reloj = reloj;
    this.desde = desde;
    this.cuando = cuando;
    this.u0 = reloj.aNuevo(desde);
    this.frame = Math.round(cuando * this.ctx.sampleRate);
    this.enviados = pistas.map(() => new Set());
    this.piso = 0;
    this.fin = Infinity;
    this.ultimo = 0;
    this.nodo = new AudioWorkletNode(this.ctx, 'tempo', {
      numberOfInputs: 0, numberOfOutputs: pistas.length, outputChannelCount: pistas.map((p) => p.ver.canales),
      processorOptions: { canales: pistas.map((p) => p.ver.canales), acum: reloj.tabla, paso: reloj.paso, u0: this.u0, frame: this.frame, trozo: TROZO },
    });
    this.voces = pistas.map((p, i) => {
      const conFundido = !siempre.has(p.canal);
      let entrada = p.gain;
      if (conFundido) { entrada = motor.controlado(motor.mandoPlay); entrada.connect(p.gain); }
      this.nodo.connect(entrada, i, 0);
      const voz = {
        conFundido,
        stop: (c = 0) => this.parar(i, c),
        bombear: () => this.bombear(voz),
      };
      return voz;
    });
    for (const v of this.voces) motor.vivas.add(v);
    this.bombear(this.voces[0], true);
  }

  // Qué segundo del audio original suena en el instante t.
  origenEn(t) { return Math.max(this.desde, this.reloj.aOriginal(this.u0 + Math.max(0, t - this.cuando))); }

  bombear(voz, ya = false) {
    const ahora = this.ctx.currentTime;
    if (this.fin !== Infinity && ahora > this.fin + 0.3) {
      for (const v of this.voces) this.motor.vivas.delete(v);
      try { this.nodo.disconnect(); } catch { /* ya suelto */ }
      return;
    }
    if (voz !== this.voces[0] && !ya) return;
    if (this.fin !== Infinity) return;
    const desdeK = Math.max(0, Math.floor((this.origenEn(ahora) - 0.2) / TROZO));
    const hastaK = Math.floor((this.origenEn(ahora + ADELANTE) + 0.2) / TROZO);
    if (desdeK > this.piso) { this.nodo.port.postMessage({ tipo: 'soltar', hasta: desdeK }); this.piso = desdeK; for (const s of this.enviados) for (const k of s) if (k < desdeK) s.delete(k); }
    this.pistas.forEach((p, i) => {
      for (let k = desdeK; k <= hastaK && k < p.ver.trozos.length; k++) {
        if (this.enviados[i].has(k)) continue;
        const t = this.motor.trozo(p.ver, p.clips, k);
        if (!t.listo) continue;                       // se vuelve a mirar en el próximo pulso
        this.enviados[i].add(k);
        if (!t.buffer) continue;                      // trozo en silencio
        const canales = Array.from({ length: t.buffer.numberOfChannels }, (_, c) => t.buffer.getChannelData(c).slice());
        this.nodo.port.postMessage({ tipo: 'trozo', i, k, canales }, canales.map((c) => c.buffer));
      }
    });
  }

  parar(i, cuando = 0) {
    const t = cuando || this.ctx.currentTime;
    this.nodo.port.postMessage({ tipo: 'parar', i, frame: Math.round(t * this.ctx.sampleRate) });
    this.parados = (this.parados || new Set()).add(i);
    if (this.parados.size >= this.pistas.length) this.fin = Math.max(this.fin === Infinity ? 0 : this.fin, t);
  }
}
