// Lo que suena de una pista desde un punto: va encadenando sus trozos, un poco antes de que toquen.
import { TROZO } from './listo.js';

const ADELANTE = 6;      // segundos que se dejan programados

export class Voz {
  // cuando: instante del audio en que debe sonar el punto «desde» (en segundos de la canción).
  constructor(motor, pista, desde, cuando, entrada) {
    this.motor = motor;
    this.ctx = motor.ctx;
    this.pista = pista;
    this.lista = pista.ver;          // se fija al empezar: un cambio de tono crea voces nuevas
    this.desde = desde;
    this.cuando = cuando;
    this.entrada = entrada;
    this.k = Math.floor(desde / TROZO);
    this.corte = Infinity;
    this.fuentes = new Set();
  }

  bombear() {
    const ahora = this.ctx.currentTime;
    let queda = false;
    while (this.k < this.lista.trozos.length) {
      const toca = this.cuando + (this.k * TROZO - this.desde);
      if (toca >= this.corte) break;
      if (toca > ahora + ADELANTE) { queda = true; break; }
      const t = this.motor.trozo(this.lista, this.pista.clips, this.k);
      if (!t.listo) { queda = true; break; }       // se vuelve a mirar en el próximo pulso
      if (t.buffer) this.programar(t.buffer, toca);
      this.k++;
    }
    if (!queda && !this.fuentes.size) this.motor.vivas.delete(this);
  }

  // Si el trozo llega tarde (o es el primero) entra ya empezado: nunca se corre del resto.
  programar(buffer, toca) {
    const sale = Math.max(toca, this.cuando, this.ctx.currentTime);
    const salto = sale - toca;
    if (salto >= buffer.duration || sale >= this.corte) return;
    const s = this.ctx.createBufferSource();
    s.buffer = buffer;
    s.connect(this.entrada);
    s.start(sale, Math.max(0, salto));
    if (this.corte < Infinity) s.stop(this.corte);
    this.fuentes.add(s);
    s.onended = () => this.fuentes.delete(s);
  }

  stop(cuando = 0) {
    this.corte = Math.min(this.corte, cuando || this.ctx.currentTime);
    for (const s of this.fuentes) { try { s.stop(this.corte); } catch { /* ya detenida */ } }
  }
}
