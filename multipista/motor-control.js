// El motor cuando se maneja otro equipo: tiene la misma forma que el de verdad, pero no suena.
// Lo que la pantalla pregunta sale del último estado recibido; lo que la pantalla pide se manda como orden.
import { Motor } from './engine.js';
import { aDeslizador } from './escala.js';

const VACIO = { id: null, suena: false, dur: 0, cola: null, rep: null, una: null, baj: false, abajo: false, gr: [], nm: 1, ng: {}, nv: null, pad: false };
const MEZCLA = ['vol', 'mute', 'solo', 'pan'];
// Lo que se puede cambiar de una canción desde aquí (además de la mezcla y el tono).
export const CAMPOS = ['padNota', 'clickGen', 'guiaGen', 'seguir', 'cruce', 'cruceTiempos', 'platillosFinales', 'padAlFinal', 'padModo', 'ajusteVol', 'enBucle'];
const foto = (c) => ({
  mix: Object.fromEntries(Object.entries(c.mix || {}).map(([k, m]) => [k, Object.fromEntries(MEZCLA.map((x) => [x, m[x]]))])),
  tr: Object.fromEntries(c.tracks.map((t) => [t.id, Object.fromEntries(MEZCLA.map((x) => [x, t[x]]))])),
  campos: Object.fromEntries(CAMPOS.map((k) => [k, c[k]])), tono: c.tono || 0,
});

export class MotorControl extends Motor {
  constructor() {
    super();
    this.est = { ...VACIO };
    this.recibido = 0;         // cuándo llegó la posición
    this.base = new Map();     // canción → cómo está en el otro equipo
    this.tocado = new Map();   // «canción|qué|campo» → cuándo se movió aquí
    this.limites = new Map();
    this.pendiente = null;     // canción recién elegida, hasta que el otro equipo lo confirme
    this.orden = () => {};
    this.listo = true;
  }
  // Nada de audio: ni voces, ni clic, ni reloj.
  async cargarClic() {} async cargarGuia() {} prepararPlatillo() {} tick() {}

  recibir(e, pos) {
    const esperada = this.posicion();
    const mismo = this.est.id === e.id && this.est.suena === e.suena;
    this.est = { ...VACIO, ...e };
    this.seguirNiveles();
    // Diferencias mínimas son demoras de la red: no se corrige para que la línea corra pareja.
    if (!mismo || !e.suena || Math.abs(pos - esperada) > 0.12) { this.posRecibida = pos; this.recibido = performance.now(); }
    this.nivelesDe = performance.now();
    if (this.pendiente && (this.pendiente.id === e.id || performance.now() > this.pendiente.hasta)) this.pendiente = null;
  }
  get propia() { return !!this.est && !this.pendiente && this.cancion?.id === this.est.id; }

  // ---------- Lo que la pantalla pregunta ----------
  get sonando() { return !!this.est?.suena; } set sonando(v) {}
  get duracion() { return this.propia ? this.est.dur : 0; } set duracion(v) {}
  get enCola() { return this.propia ? this.est.cola : null; } set enCola(v) {}
  get bajada() { return !!this.est?.baj; } set bajada(v) {}
  get musicaAbajo() { return !!this.est?.abajo; } set musicaAbajo(v) {}
  get grupos() { return new Set(this.est?.gr); } set grupos(v) {}
  get repetir() { return this.propia ? this.est.rep : null; }
  set repetir(id) { if (this.listo && this.propia) { this.est.rep = id; this.orden('repetir', { id }); } }
  get repetirUna() { return this.propia ? this.est.una : null; }
  set repetirUna(id) { if (this.listo && this.propia) { this.est.una = id; this.orden('una', { id }); } }
  posicion() {
    if (!this.propia) return 0;
    return Math.max(0, Math.min(this.est.dur || Infinity, this.posRecibida + (this.est.suena ? (performance.now() - this.recibido) / 1000 : 0)));
  }
  nivel(v) { return performance.now() - this.nivelesDe < 700 ? (v || 0) / 50 : 0; }
  nivelPista(id) { const i = this.cancion?.tracks.findIndex((t) => t.id === id); return this.nivel(this.est.nv?.t[i]); }
  nivelCanal(ch) {
    let max = ch === 'click' ? this.nivel(this.est.nv?.c) : ch === 'guia' ? this.nivel(this.est.nv?.g) : 0;
    for (const t of this.cancion?.tracks || []) if (t.ch === ch) max = Math.max(max, this.nivelPista(t.id));
    return max;
  }
  nivelMaster() { return this.nivel(this.est.nv?.m); }
  nivelPad() { return this.nivel(this.est.nv?.p); }
  // El estado llega unas 5 veces por segundo: entre uno y otro el nivel avanza parejo, un instante atrasado.
  seguirNiveles() {
    const ahora = performance.now(), dura = Math.max(200, Math.min(450, (ahora - (this.nivelesDesde || 0)) * 1.25));
    this.nivelesDesde = ahora;
    this.suaves ||= new Map();
    const metas = { '': this.est.nm, ...Object.fromEntries([...this.suaves.keys()].filter((k) => k).map((k) => [k, 1])), ...this.est.ng };
    for (const [k, a] of Object.entries(metas)) {
      const de = this.suave(k);
      if (this.suaves.get(k)?.a !== a) this.suaves.set(k, { de, a, desde: ahora, dura });
    }
  }
  suave(k) {
    const s = this.suaves?.get(k);
    return s ? s.de + (s.a - s.de) * Math.min(1, (performance.now() - s.desde) / s.dura) : 1;
  }
  nivelMusica() { return this.suave(''); }
  nivelGrupo(id) { return this.suave(id); }
  grupoMoviendo() { return false; }
  firmaGrupo() { return [...(this.suaves?.keys() || [])].map((k) => `${k}:${this.suave(k).toFixed(3)}`).join('|'); }
  guiasCalladas() { return false; }
  // Las canciones están listas en el otro equipo: aquí no se descarga nada.
  enMemoria(c) { return { lista: c.listaAlla !== false, hechas: 0, total: 1 }; }
  lista() { return true; }
  async preparar() { return []; }
  async conTono() {}
  async oirTono() { return ''; }
  async aplicarRecortes() {}

  // ---------- Lo que la pantalla pide ----------
  async cargar(c) {
    this.cancion = c;
    if (this.est.id !== c.id) {
      this.pendiente = { id: c.id, hasta: performance.now() + 15000 };
      if (!this.est.suena) this.orden('cancion', { id: c.id });
    }
    return true;
  }
  async reproducir() { if (this.cancion) this.orden(...(this.propia ? ['play', {}] : ['cancion', { id: this.cancion.id, tocar: true }])); }
  pausar() { this.orden('pausa', {}); }
  detener() { this.orden('inicio', {}); }
  ir(t) { if (!this.sonando) this.orden('ir', { t }); }      // sonando, los saltos van por secciones
  empujar(n) { this.orden('empujar', { n }); }
  async pedirSeccion(id) { if (this.propia) this.orden('seccion', { cancion: this.cancion.id, id, si: this.est.cola !== id }); }
  alternarGrupo(g) { this.orden('grupo', { g, si: !this.est.gr.includes(g) }); }
  async alternarMusica() { this.orden('fade', { abajo: !this.est.abajo }); }
  armarBajada() { this.orden('platillo', { si: !this.est.baj }); }
  volumenGeneral(g) { if (this.listo) { this.tocado.set('master', performance.now()); this.seguido('master', () => this.orden('master', { v: aDeslizador(g) })); } }
  async cambiarTono() {}                                      // sale por guardar()
  aplicarMezcla() { if (this.listo && this.cancion) this.comparar(this.cancion); }

  // 12 veces por segundo como mucho, y siempre llega el último valor.
  seguido(clave, mandar) {
    const x = this.limites.get(clave) || { cuando: -1e9, t: 0 };
    this.limites.set(clave, x);
    clearTimeout(x.t);
    const ya = () => { x.cuando = performance.now(); mandar(); };
    const falta = 80 - (performance.now() - x.cuando);
    if (falta <= 0) ya(); else x.t = setTimeout(ya, falta);
  }
  reciente(clave) { return performance.now() - (this.tocado.get(clave) ?? -1e9) < 1500; }
  fijar(c) { this.base.set(c.id, foto(c)); }

  // La pantalla ya cambió su copia: se manda solo lo que quedó distinto del otro equipo.
  comparar(c) {
    const b = this.base.get(c.id);
    if (!b) return;
    const ahora = foto(c);
    for (const [que, orden, con] of [['mix', 'mezcla', 'ch'], ['tr', 'pista', 'id']]) {
      for (const [id, m] of Object.entries(ahora[que])) for (const k of MEZCLA) {
        const antes = b[que][id]?.[k];
        if (m[k] === antes || (!m[k] && !antes && k !== 'vol')) continue;
        (b[que][id] ||= {})[k] = m[k];
        const clave = `${c.id}|${id}|${k}`;
        this.tocado.set(clave, performance.now());
        const mandar = () => this.orden(orden, { cancion: c.id, [con]: id, k, v: k === 'vol' ? aDeslizador(m[k] ?? 1) : m[k] });
        if (k === 'vol' || k === 'pan') this.seguido(clave, mandar); else mandar();
      }
    }
    const campos = Object.fromEntries(CAMPOS.filter((k) => ahora.campos[k] !== b.campos[k]).map((k) => [k, ahora.campos[k] ?? null]));
    if (Object.keys(campos).length) {
      Object.assign(b.campos, ahora.campos);
      for (const k of Object.keys(campos)) this.tocado.set(`${c.id}|${k}`, performance.now());
      this.seguido(`${c.id}|campos`, () => this.orden('campos', { id: c.id, campos }));
    }
    if (ahora.tono !== b.tono) { b.tono = ahora.tono; this.tocado.set(`${c.id}|tono`, performance.now()); this.orden('tono', { id: c.id, v: ahora.tono }); }
  }
}
