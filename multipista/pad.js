// Pad de fondo. Dos modos con el mismo volumen y los mismos fundidos:
//  · ambiental: los pads grabados que vienen con la herramienta (pads/ambiental/<nota>.ogg)
//  · personalizado: una nota sintetizada (con quinta y octava) con ecualizador
export const NOTAS = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
export const ARCHIVOS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const RUTA = './pads/ambiental/';

export function crearPad(ctx, destino = ctx.destination) {
  const filtro = (type, frequency) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    return f;
  };
  const brillo = filtro('lowpass', 1800);
  const graves = filtro('lowshelf', 200);
  const medios = filtro('peaking', 900);
  const agudos = filtro('highshelf', 3500);
  const volumen = ctx.createGain();
  volumen.gain.value = 0.5;
  volumen.connect(destino);
  const medidor = ctx.createAnalyser();   // solo para dibujar cuánto suena
  medidor.fftSize = 1024;
  volumen.connect(medidor);
  brillo.connect(graves).connect(medios).connect(agudos).connect(volumen);

  let voz = null;          // lo que suena ahora: { env, parar(t) }
  let octava = 0;
  let nota = null;
  let modo = 'ambiental';
  let entrada = 2000;      // milisegundos de fundido al entrar
  let salida = 3000;       // milisegundos de fundido al salir
  let turno = 0;           // para ignorar una carga lenta si ya se pidió otra cosa
  const bajados = new Map();   // los pads ambientales ya descargados

  function soltar() {
    if (!voz) return;
    const { env, parar } = voz;
    const t = ctx.currentTime;
    // El volumen que lleva ahora se calcula aquí, con la misma rampa de entrada. No se usa cancelAndHoldAtTime: tras más de
    // un minuto con el pad prendido, el navegador lo resuelve mal y el pad se corta en seco en vez de bajar suave.
    const nivel = Math.max(0, Math.min(1, (t - env.entradaDesde) / env.entradaDur));
    env.gain.cancelScheduledValues(0);
    env.gain.setValueAtTime(nivel, t);
    env.gain.linearRampToValueAtTime(0, t + Math.max(0.01, salida / 1000));
    parar(t + salida / 1000 + 0.1);
    voz = null;
  }

  function entrar(env) {
    const t = ctx.currentTime;
    env.entradaDesde = t;
    env.entradaDur = Math.max(0.01, entrada / 1000);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(1, t + env.entradaDur);
  }

  function sintetizada(n) {
    const base = 130.8128 * 2 ** (n / 12 + octava);
    const env = ctx.createGain();
    const cuerpo = ctx.createGain();
    cuerpo.gain.value = 0.12;
    env.connect(cuerpo).connect(brillo);
    const osc = [[1, -7], [1, 7], [1.5, -4], [2, 5], [0.5, 0]].map(([m, desafine]) => {
      const o = ctx.createOscillator();
      o.type = m === 0.5 ? 'sine' : 'sawtooth';
      o.frequency.value = base * m;
      o.detune.value = desafine;
      o.connect(env);
      o.start();
      return o;
    });
    entrar(env);
    return { env, parar: (t) => osc.forEach((o) => o.stop(t)) };
  }

  async function bajar(n) {
    const archivo = ARCHIVOS[n];
    let url = bajados.get(archivo);
    if (!url) {
      // Se baja completo (unos 5 MB) para que, ya visto una vez, funcione también sin internet.
      const res = await fetch(`${RUTA}${archivo}.ogg`);
      if (!res.ok) throw new Error(`no está el pad ${archivo}`);
      url = URL.createObjectURL(await res.blob());
      bajados.set(archivo, url);
    }
    return url;
  }

  async function ambiental(n) {
    const url = await bajar(n);
    const audio = new Audio(url);
    audio.loop = true;
    const fuente = ctx.createMediaElementSource(audio);
    const env = ctx.createGain();
    env.gain.value = 0;
    fuente.connect(env).connect(volumen);
    await audio.play();
    entrar(env);
    return { env, parar: (t) => setTimeout(() => { audio.pause(); fuente.disconnect(); }, Math.max(0, (t - ctx.currentTime) * 1000)) };
  }

  async function sonar(n) {
    const mio = ++turno;
    const nueva = modo === 'ambiental' ? await ambiental(n) : sintetizada(n);
    if (mio !== turno) { nueva.parar(ctx.currentTime); return; }   // mientras cargaba, se pidió otra cosa
    soltar();
    voz = nueva;
  }

  return {
    // Enciende en esa nota o la apaga si ya suena en ella.
    async tocar(n) {
      await ctx.resume();
      if (n === nota) { this.parar(); } else { nota = n; await sonar(n); }
      return nota;
    },
    // Enciende o cambia a esa nota; si ya suena en ella, no hace nada.
    async poner(n) {
      await ctx.resume();
      if (n !== nota) { nota = n; await sonar(n); }
    },
    parar() { turno++; soltar(); nota = null; },
    activa: () => nota,
    guardar: (n) => bajar(n),     // deja un pad ambiental descargado
    medidor,
    modo(m) { if (m === modo) return; modo = m; if (nota !== null) sonar(nota).catch(() => {}); },
    fundidos(entradaMs, salidaMs) { entrada = entradaMs; salida = salidaMs; },
    octava(v) { octava = v; if (nota !== null && modo === "personalizado") sonar(nota).catch(() => {}); },
    volumen(v) { volumen.gain.setTargetAtTime(v, ctx.currentTime, 0.04); },
    brillo(v) { brillo.frequency.setTargetAtTime(v, ctx.currentTime, 0.04); },
    graves(v) { graves.gain.setTargetAtTime(v, ctx.currentTime, 0.04); },
    medios(v) { medios.gain.setTargetAtTime(v, ctx.currentTime, 0.04); },
    agudos(v) { agudos.gain.setTargetAtTime(v, ctx.currentTime, 0.04); },
  };
}
