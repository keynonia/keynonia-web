// Estirado del tiempo EN VIVO (sin cambiar el tono) para todas las pistas de una canción a la vez.
// Es el mismo método que usa «Preparar» (WSOLA), pero va generando el sonido mientras suena:
//  - los cortes se eligen una vez, con la mezcla de todas las pistas, y se aplican igual a cada una
//    (así la batería y el bajo no se desfasan entre sí);
//  - la velocidad la manda una tabla (tempomapa.js): segundo del audio original → segundo de lo que se oye.
// Cada pista sale por su propia salida, para que sus faders, paneo y salida sigan funcionando igual.
const VENTANA = 0.06, MARGEN = 0.015;

function invertirTabla(acum, paso, u) {
  const n = acum.length - 1;
  if (u <= 0) return u;
  let a = 0, b = n;
  while (a < b - 1) { const m = (a + b) >> 1; if (acum[m] <= u) a = m; else b = m; }
  return (a + (u - acum[a]) / Math.max(1e-12, acum[a + 1] - acum[a])) * paso;
}

class Tempo extends AudioWorkletProcessor {
  constructor({ processorOptions: o }) {
    super();
    this.sr = sampleRate;
    this.canales = o.canales;                 // cuántos canales tiene cada pista
    this.acum = o.acum; this.paso = o.paso;   // la tabla del reloj
    this.u0 = o.u0;                           // segundo «de lo que se oye» donde está el punto de partida
    this.inicio = o.frame;                    // cuadro del audio en que empieza a sonar
    this.lenTrozo = Math.round(o.trozo * this.sr);
    this.N = Math.round(this.sr * VENTANA) & ~1;
    this.salto = this.N / 2;
    this.margen = Math.round(this.sr * MARGEN);
    this.L = this.N * 4;
    this.ventana = Float32Array.from({ length: this.N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / this.N));
    this.trozos = this.canales.map(() => new Map());
    this.anillo = this.canales.map((c) => Array.from({ length: c }, () => new Float32Array(this.L)));
    this.parada = this.canales.map(() => Infinity);
    this.gw = new Float32Array(this.N * 6);
    this.tmp = new Float32Array(this.N);
    this.sig = null; this.anterior = 0; this.primero = true;
    this.port.onmessage = ({ data }) => {
      if (data.tipo === 'trozo') this.trozos[data.i].set(data.k, data.canales);
      else if (data.tipo === 'soltar') { for (const m of this.trozos) for (const k of m.keys()) if (k < data.hasta) m.delete(k); }
      else if (data.tipo === 'parar') { for (let i = 0; i < this.parada.length; i++) if (data.i < 0 || data.i === i) this.parada[i] = Math.min(this.parada[i], data.frame); }
    };
  }

  // Copia (o suma) muestras de la pista i, canal c, desde el cuadro «ini»: lo que falta queda en silencio.
  leer(i, c, ini, cuantos, destino, sumar) {
    const m = this.trozos[i], len = this.lenTrozo;
    let hecho = 0;
    while (hecho < cuantos) {
      const idx = ini + hecho;
      if (idx < 0) { if (!sumar) destino[hecho] = 0; hecho++; continue; }
      const k = Math.floor(idx / len), dentro = idx - k * len;
      const t = m.get(k), n = Math.min(cuantos - hecho, len - dentro);
      if (!t) { if (!sumar) destino.fill(0, hecho, hecho + n); }
      else {
        const d = t[Math.min(c, t.length - 1)];
        const hasta = Math.min(n, d.length - dentro);
        if (sumar) for (let j = 0; j < hasta; j++) destino[hecho + j] += d[dentro + j];
        else { for (let j = 0; j < hasta; j++) destino[hecho + j] = d[dentro + j]; if (hasta < n) destino.fill(0, hecho + Math.max(0, hasta), hecho + n); }
      }
      hecho += n;
    }
  }

  sintetizar(k) {
    const { N, salto, margen, sr } = this;
    const u = this.u0 + (k * salto) / sr;
    const ideal = Math.round(invertirTabla(this.acum, this.paso, u) * sr);
    let mejor = ideal;
    if (!this.primero) {
      const esperado = this.anterior + salto;
      const lo = Math.max(0, Math.min(ideal - margen, esperado)), hi = Math.max(ideal + margen + salto, esperado + salto) + 1;
      const cuantos = hi - lo;
      if (cuantos > this.gw.length) this.gw = new Float32Array(cuantos);
      const gw = this.gw;
      gw.fill(0, 0, cuantos);
      for (let i = 0; i < this.canales.length; i++) this.leer(i, 0, lo, cuantos, gw, true);
      let puntaje = -Infinity;
      for (let d = -margen; d <= margen; d += 2) {
        const c = ideal + d;
        if (c < 0) continue;
        let suma = 0;
        for (let i = 0; i < salto; i += 4) suma += (gw[c + i - lo] || 0) * (gw[esperado + i - lo] || 0);
        if (suma > puntaje) { puntaje = suma; mejor = c; }
      }
    }
    const w = this.ventana, tmp = this.tmp, L = this.L, base = k * salto;
    for (let i = 0; i < this.canales.length; i++) {
      for (let c = 0; c < this.canales[i]; c++) {
        this.leer(i, c, mejor, N, tmp, false);
        const a = this.anillo[i][c];
        for (let j = 0; j < N; j++) a[(base + j) % L] += tmp[j] * (this.primero && j < salto ? 1 : w[j]);
      }
    }
    this.primero = false;
    this.anterior = mejor;
  }

  process(_, salidas) {
    const largo = salidas[0][0].length, f0 = currentFrame, { salto, L } = this;
    let vivas = false;
    for (let j = 0; j < largo; j++) {
      const f = f0 + j, n = f - this.inicio;
      if (n < 0) { vivas = true; continue; }
      if (this.sig === null) this.sig = Math.max(0, Math.floor(n / salto) - 1);
      const necesario = Math.floor(n / salto);
      while (this.sig <= necesario) this.sintetizar(this.sig++);
      const idx = n % L;
      for (let i = 0; i < this.canales.length; i++) {
        const quedan = this.parada[i] - f;
        if (quedan <= 0) { for (let c = 0; c < this.canales[i]; c++) this.anillo[i][c][idx] = 0; continue; }
        vivas = true;
        const g = quedan < 32 ? quedan / 32 : 1;
        for (let c = 0; c < this.canales[i]; c++) { const a = this.anillo[i][c]; salidas[i][c][j] = a[idx] * g; a[idx] = 0; }
      }
    }
    return vivas;
  }
}
registerProcessor('tempo', Tempo);
