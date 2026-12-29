// Las secciones de aquí convertidas al formato de Keynonia, sin perder letra ni acordes.
// Todo es cálculo: no lee ni escribe en ninguna parte.
import { plano } from './colores.js';

// Los mismos tipos, abreviaciones y colores que ofrece Keynonia.
const TIPOS = [
  ['intro', 'Intro', 'I', 'green'], ['verso', 'Verso', 'V', 'blue'], ['precoro', 'Pre-Coro', 'PC', 'orange'],
  ['post_coro', 'Post-Coro', 'PostC', 'orange'], ['coro', 'Coro', 'C', 'red'], ['puente', 'Puente', 'P', 'purple'],
  ['interludio', 'Interludio', 'It', 'green'], ['instrumental', 'Instrumental', 'Ins', 'green'], ['refrain', 'Refrain', 'R', 'yellow'],
  ['vamp', 'Vamp', 'Vp', 'yellow'], ['repetir', 'Repetir', 'Rp', 'yellow'], ['outro', 'Outro', 'O', 'green'],
  ['final', 'Final', 'F', 'green'], ['solo', 'Solo', 'S', 'green'], ['baje_intensidad', 'Baje Intensidad', 'Bi', 'green'],
];
const junto = (texto) => plano(texto || '').replace(/[^a-z0-9]/g, '');
const CONTEO = /^(conteo|cuenta|count|countin|countoff|comienzo|inicio)\d*$/;
// Ableton suele traer los nombres en inglés; en Keynonia van en español.
const INGLES = {
  verse: 'Verso', chorus: 'Coro', prechorus: 'Pre-Coro', postchorus: 'Post-Coro', bridge: 'Puente',
  ending: 'Final', end: 'Final', interlude: 'Interludio', turnaround: 'Interludio', breakdown: 'Baje Intensidad',
};
export function castellano(nombre) {
  const numero = /\d+\s*$/.exec(nombre)?.[0].trim() || '';
  const traducido = INGLES[junto(nombre.replace(/\d+\s*$/, ''))];
  return traducido ? [traducido, numero].filter(Boolean).join(' ') : nombre;
}
const RESERVADAS = [120, 122];   // en Keynonia: canción siguiente y anterior

export const esConteo = (nombre) => CONTEO.test(junto(nombre));

export function tipoDe(nombre) {
  const numero = /\d+\s*$/.exec(nombre)?.[0].trim() || '';
  const base = junto(nombre.replace(/\d+\s*$/, ''));
  const t = TIPOS.find((x) => junto(x[1]) === base);
  return t ? { tipo: t[0], abreviacion: `${t[2]}${numero}`, color: t[3] }
    : { tipo: 'custom', abreviacion: `${nombre.trim().slice(0, 2).toUpperCase()}${numero}`, color: 'sky' };
}

export const conLetra = (s) => !!(`${s.contenido || ''}${s.dm || ''}`).trim();

// Empareja en orden por nombre (la subsecuencia común más larga).
function porNombre(a, b) {
  const igual = (i, j) => junto(a[i].name) === junto(castellano(b[j].nombre));
  const n = a.length, m = b.length;
  const largo = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) largo[i][j] = igual(i, j) ? largo[i + 1][j + 1] + 1 : Math.max(largo[i + 1][j], largo[i][j + 1]);
  }
  const pares = [];
  for (let i = 0, j = 0; i < n && j < m;) {
    if (igual(i, j)) pares.push([i++, j++]);
    else if (largo[i + 1][j] >= largo[i][j + 1]) i++;
    else j++;
  }
  return pares;
}

// locales: secciones de aquí [{ id, name, t, kid? }]. actuales: las de Keynonia.
// borrarConLetra: si las que desaparecen y tienen letra o acordes también se borran.
// adivinar: si se toma como cambio de nombre una sección nueva que cae en el hueco de otra.
export function planear(locales, actuales = [], { borrarConLetra = false, conservar, adivinar = true } = {}) {
  const aqui = [...locales].sort((a, b) => a.t - b.t).filter((s) => !CONTEO.test(junto(s.name)))
    .map((s) => ({ ...s, name: castellano(s.name) }));
  const pareja = new Array(aqui.length).fill(-1);
  const usada = new Set();
  // 1. Las que ya sabemos cuáles son.
  aqui.forEach((s, i) => {
    const j = actuales.findIndex((x, k) => !usada.has(k) && s.kid && x.id === s.kid);
    if (j >= 0) { pareja[i] = j; usada.add(j); }
  });
  // 2. Las que calzan por nombre y orden.
  const libresA = aqui.map((_, i) => i).filter((i) => pareja[i] < 0);
  const libresB = actuales.map((_, j) => j).filter((j) => !usada.has(j));
  for (const [i, j] of porNombre(libresA.map((i) => aqui[i]), libresB.map((j) => actuales[j]))) {
    pareja[libresA[i]] = libresB[j];
    usada.add(libresB[j]);
  }
  // 3. Un cambio de nombre: en el mismo hueco hay tantas sueltas aquí como allá.
  for (let i = 0, desde = -1; adivinar && i <= aqui.length; i++) {
    if (i < aqui.length && pareja[i] < 0) continue;
    let inicio = i;
    while (inicio > 0 && pareja[inicio - 1] < 0) inicio--;
    const hasta = i < aqui.length ? pareja[i] : actuales.length;
    const sueltas = actuales.map((_, j) => j).filter((j) => j > desde && j < hasta && !usada.has(j));
    if (sueltas.length === i - inicio) sueltas.forEach((j, k) => { pareja[inicio + k] = j; usada.add(j); });
    if (i < aqui.length) desde = pareja[i];
  }

  const notas = new Set(actuales.map((s) => s.midiNote));
  const ids = new Set(actuales.map((s) => s.id));
  const notaLibre = () => {
    for (let n = 24; n < 128; n++) if (!notas.has(n) && !RESERVADAS.includes(n)) { notas.add(n); return n; }
    return 24;
  };
  const idLibre = (base) => {
    let id = base, n = 2;
    while (ids.has(id)) id = `${base}_${n++}`;
    ids.add(id);
    return id;
  };

  const nuevas = [], renombradas = [];
  const secciones = aqui.map((s, i) => {
    const antes = actuales[pareja[i]];
    if (!antes) {
      nuevas.push(s.name);
      const t = tipoDe(s.name);
      return { id: idLibre(`${t.tipo}_${s.id}`), tipo: t.tipo, nombre: s.name, abreviacion: t.abreviacion, contenido: '', dm: '', midiNote: notaLibre(), color: t.color };
    }
    if (junto(castellano(antes.nombre)) === junto(s.name)) return antes;
    renombradas.push([antes.nombre, s.name]);
    return { ...antes, ...tipoDe(s.name), nombre: s.name };
  });
  const enlaces = aqui.map((s, i) => [s.id, secciones[i].id]);
  const marcas = aqui.map((s, i) => ({ t: s.t, nota: secciones[i].midiNote }));
  // El comienzo (conteo antes de la primera sección) toca la nota de la Intro, C0, para que
  // Keynonia ya esté ahí. No es una sección allá, y un conteo del final no manda nada.
  const intro = secciones.find((s) => junto(s.nombre).startsWith('intro'))?.midiNote ?? 24;
  const primera = aqui[0]?.t ?? Infinity;
  marcas.unshift(...locales.filter((s) => CONTEO.test(junto(s.name)) && s.t < primera).map((s) => ({ t: s.t, nota: intro })));

  const quitadas = actuales.filter((_, j) => !usada.has(j));
  const conservadas = quitadas.filter((x) => (!borrarConLetra && conLetra(x)) || conservar?.(x));
  // Las que se conservan vuelven a quedar detrás de la que tenían antes.
  for (const s of conservadas) {
    const previas = new Set(actuales.slice(0, actuales.indexOf(s)).map((x) => x.id));
    let donde = 0;
    secciones.forEach((x, i) => { if (previas.has(x.id)) donde = i + 1; });
    secciones.splice(donde, 0, s);
  }
  const reordenadas = JSON.stringify(secciones.map((s) => s.id)) !== JSON.stringify(actuales.map((s) => s.id));
  return {
    secciones, enlaces, marcas, nuevas, renombradas,
    quitadas: quitadas.filter((s) => !conservadas.includes(s)).map((s) => s.nombre),
    conLetra: quitadas.filter(conLetra).map((s) => s.nombre),
    hayCambios: reordenadas || renombradas.length > 0,
  };
}

// La pista interna para Keynonia: en cada sección toca su nota, la misma que tiene (o tendrá) allá.
// No se guarda ni se ve: sale de las secciones, así que moverlas la mueve sola.
export const ES_KEYNONIA = /ke[yi]non[ií]a/i;
// La nota 120 (canción siguiente) la manda la app solo con «Pasar a la siguiente» activado,
// así que se quita de cualquier pista KEYNONIA que venga de Ableton.
const SIGUIENTE = 120;

// La misma regla de Keynonia: sirve cualquier puerto cuyo nombre contenga «keynonia»
// («keynonia» en Windows, «IAC Driver keynonia» en Mac). Los mal escritos, solo si no hay otro.
export const puertoKeynonia = (nombres) => nombres.find((n) => n.toLowerCase().includes('keynonia'))
  || nombres.find((n) => ES_KEYNONIA.test(n));
// Las pistas de Keynonia son internas del ecosistema: no se pueden desactivar nunca.
export const desactivable = (p) => !ES_KEYNONIA.test(p?.name ?? p?.nombre ?? '');
export const estaApagada = (p) => !!p?.apagada && desactivable(p);
export function pistasMidi(cancion, salida) {
  const suyas = (cancion.midi || []).map((m) => (ES_KEYNONIA.test(m.name ?? m.nombre ?? '')
    ? { ...m, apagada: false, salida: m.salida || salida, notas: m.notas.filter((n) => n.nota !== SIGUIENTE) } : m));   // sin salida propia, va por el puerto de Keynonia
  const guia = suyas.find((m) => ES_KEYNONIA.test(m.name ?? m.nombre ?? ''));
  // Si trae su pista KEYNONIA y todavía no está enlazada, se respeta la que trae.
  if (guia && !cancion.keynonia) return suyas;
  const { marcas } = planear(cancion.sections || [], cancion.keynonia?.secciones || []);
  if (!marcas.length) return suyas;
  const extra = (guia?.notas || []).filter((n) => RESERVADAS.includes(n.nota));
  return [...suyas.filter((m) => m !== guia), {
    name: 'KEYNONIA', interna: true, canal: guia?.canal || 1, salida: salida || guia?.salida, mute: !!guia?.mute,
    notas: extra,
    marcas: marcas.filter((m) => Number.isInteger(m.nota)),
  }];
}

// Cuándo avisar a Keynonia: siempre la sección que estará sonando `adelanto` segundos después,
// siguiendo el salto que venga (bucle, sección pedida o remix). Así un salto no anuncia la
// sección que no va a sonar, y al partir o saltar se avisa enseguida dónde se está.
// Devuelve lo que hay que mandar entre `desde` y `hasta` (segundos de la canción).
export function avisos(marcas, { desde, hasta, salto, adelanto, ultima }) {
  const salta = salto && salto.a !== null && salto.a !== undefined;
  const queSuena = (p) => {
    let x = p + adelanto + 0.001;
    if (salto && x >= salto.en) {
      if (!salta) return null;                        // se acaba: no hay nada que anunciar
      x = salto.a + (x - salto.en);
    }
    let marca = null;
    for (const m of marcas) if (m.t <= x && (!marca || m.t >= marca.t)) marca = m;
    return marca;
  };
  const puntos = [desde, ...marcas.map((m) => m.t - adelanto), ...(salta ? [salto.en - adelanto] : [])]
    .filter((p) => p >= desde && p < hasta).sort((a, b) => a - b);
  const envios = [];
  for (const p of puntos) {
    const marca = queSuena(p);
    const clave = marca && `${marca.t}|${marca.nota}`;
    if (!marca || clave === ultima) continue;
    envios.push({ en: p, nota: marca.nota, t: marca.t });   // t: dónde empieza la sección anunciada
    ultima = clave;
  }
  return { envios, ultima };
}

// Cuáles secciones de Keynonia ya tienen marca aquí, aunque se hayan escrito corto («V1», «int», «Coro»).
// Compara por tipo y número; sin número, cuenta en orden de aparición.
const TIPOS_CORTOS = { v: 'verso', verse: 'verso', c: 'coro', chorus: 'coro', int: 'interludio', i: 'intro', p: 'puente', bridge: 'puente', o: 'outro', f: 'final', estribillo: 'refrain' };
function tipoYNumero(nombre) {
  const n = String(nombre).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const m = /^([a-z]+?)\s*(\d+)?(\b|$)/.exec(n.replace(/[^a-z0-9 ]/g, ' ').trim());
  if (!m) return { tipo: n, num: null };
  return { tipo: TIPOS_CORTOS[m[1]] || m[1], num: m[2] ? Number(m[2]) : null };
}
// Para cada marca de aquí, qué número de sección de Keynonia es (por tipo y número).
export function indicesPorNombre(locales, deKeynonia) {
  const contar = (nombres) => {
    const vistos = new Map();
    return nombres.map((nombre) => {
      const { tipo, num } = tipoYNumero(nombre);
      const k = num ?? (vistos.get(tipo) || 0) + 1;
      vistos.set(tipo, Math.max(vistos.get(tipo) || 0, k));
      return `${tipo}#${k}`;
    });
  };
  const ordenadas = [...locales].sort((x, y) => x.t - y.t);
  const claves = contar(ordenadas.map((x) => x.name));
  const deK = new Map(contar(deKeynonia.map((x) => x.nombre)).map((c, k) => [c, k]));
  return new Map(ordenadas.map((x, i) => [x.id, deK.get(claves[i])]).filter(([, k]) => k !== undefined));
}
export const cubiertasPorNombre = (locales, deKeynonia) => new Set(indicesPorNombre(locales, deKeynonia).values());
