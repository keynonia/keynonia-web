// El tempo de una canción. Casi siempre es uno solo (c.bpm). Si el proyecto de Ableton lo traía
// automatizado, c.tempos = [{ t, bpm }] dice desde qué segundo rige cada uno (el primero en t = 0).

// Con dos decimales, como lo muestra Ableton.
export const textoBpm = (n) => Number(n || 120).toFixed(2);

// El compás de la canción: número de arriba (compas) y figura de abajo (compasDen).
// Los pulsos son negras (el tempo está en negras, como en Ableton): un compás de num/den dura num·4/den pulsos,
// así 6/8 = 3 pulsos. Las canciones guardadas con 6 y sin figura se leen como 6/8, como las llama Keynonia.
export const COMPASES = ['2/4', '3/4', '4/4', '5/4', '6/4', '7/4', '3/8', '5/8', '6/8', '7/8', '9/8', '12/8'];
export const denDe = (c) => c?.compasDen || (c?.compas === 6 ? 8 : 4);
export const pulsosPorCompas = (c) => ((c?.compas || 4) * 4) / denDe(c);
export const textoCompas = (c) => `${c?.compas || 4}/${denDe(c)}`;
// Lo que se guarda en la canción al elegir un compás de la lista («6/8», o solo «6»).
export function datosCompas(v) {
  const [n, d] = String(v ?? '4/4').split('/').map((x) => parseInt(x, 10));
  const compas = n >= 2 && n <= 12 ? n : 4;
  return { compas, compasDen: [2, 4, 8, 16].includes(d) ? d : compas === 6 ? 8 : 4 };
}

export function rejilla(c) {
  const lista = c?.tempos?.length ? c.tempos : [{ t: 0, bpm: c?.bpm || 120 }];
  const tramos = [];
  for (const [i, x] of lista.entries()) {
    const antes = tramos[i - 1];
    tramos.push({ t: x.t, bpm: x.bpm, pulso: antes ? antes.pulso + ((x.t - antes.t) * antes.bpm) / 60 : 0 });
  }
  // El último tramo que ya empezó (búsqueda rápida: con rampas pueden ser cientos).
  const ultimo = (campo, v) => {
    let a = 0, b = tramos.length - 1;
    while (a < b) {
      const m = (a + b + 1) >> 1;
      if (tramos[m][campo] <= v + 1e-9) a = m; else b = m - 1;
    }
    return tramos[a];
  };
  const pulsoDe = (t) => { const x = ultimo('t', t); return x.pulso + ((t - x.t) * x.bpm) / 60; };
  const tiempoDe = (pulso) => { const x = ultimo('pulso', pulso); return x.t + ((pulso - x.pulso) * 60) / x.bpm; };
  // Cambios de compás: c.compases = [{ id, t, num, den }]. Un compás de num/den dura num·4/den pulsos (6/8 = 3 pulsos).
  // Cada cambio cae en una línea de compás del tramo anterior o, si se puso a mitad de compás, en un pulso o medio pulso.
  const base = c?.compas || 4;
  const tramosCompas = [{ pulso: 0, por: pulsosPorCompas(c), num: base, den: denDe(c) }];
  for (const m of [...(c?.compases || [])].sort((a, b) => a.t - b.t)) {
    const ant = tramosCompas[tramosCompas.length - 1];
    const p = pulsoDe(m.t);
    let pulso = ant.pulso + Math.round((p - ant.pulso) / ant.por) * ant.por;
    // Casi siempre cae en una línea de compás; si cae a mitad de compás, en el pulso o medio pulso más cercano.
    if (Math.abs(p - pulso) > 0.05) pulso = Math.round(p * 2) / 2;
    if (pulso <= ant.pulso + 1e-6) continue;
    tramosCompas.push({ pulso, por: (m.num * 4) / m.den, num: m.num, den: m.den, id: m.id, ritmo: m.ritmo });
  }
  const tramoDe = (p) => {
    let i = tramosCompas.length - 1;
    while (i > 0 && tramosCompas[i].pulso > p + 1e-6) i--;
    return i;
  };
  const inicioCompas = (p) => { const x = tramosCompas[tramoDe(p)]; return x.pulso + Math.floor((p - x.pulso) / x.por + 1e-9) * x.por; };
  // La línea de compás que sigue después del pulso p.
  const siguienteCompas = (p) => {
    const i = tramoDe(p), x = tramosCompas[i];
    const cand = x.pulso + (Math.floor((p - x.pulso) / x.por + 1e-9) + 1) * x.por;
    const sig = tramosCompas[i + 1];
    return sig && cand > sig.pulso - 1e-9 ? sig.pulso : cand;
  };
  return {
    pulsoDe,
    tiempoDe,
    bpmEn: (t) => ultimo('t', t).bpm,
    // La línea más cercana, contando de «cada» pulsos (un compás, o 1 para el pulso).
    cerca: (t, cada = 1) => tiempoDe(Math.round(pulsoDe(t) / cada) * cada),
    // Con cambios de compás: cuántos pulsos tiene el compás en ese pulso, dónde empieza, y la línea de compás más cercana.
    compases: tramosCompas,
    compasEn: (p) => tramosCompas[tramoDe(p)],
    porCompasEn: (p) => tramosCompas[tramoDe(p)].por,
    // En qué compás (desde 1) y en qué tiempo (desde 1) cae un pulso.
    numeroCompas: (p) => {
      let n = 0;
      for (const [i, x] of tramosCompas.entries()) {
        const hasta = Math.min(p, tramosCompas[i + 1]?.pulso ?? Infinity);
        if (hasta > x.pulso) n += Math.floor((hasta - x.pulso) / x.por + 1e-9);
      }
      return n + 1;
    },
    inicioCompas,
    siguienteCompas,
    // Los golpes del clic: uno por cada figura del compás (en x/8, uno por corchea) y siempre uno justo en cada línea de compás.
    // Al cambiar de compás el conteo parte de nuevo desde el 1, sin arrastrar el anterior.
    primerClick: (p) => {
      const i = tramoDe(p), x = tramosCompas[i], paso = 4 / x.den;
      const cand = x.pulso + Math.ceil((p - x.pulso) / paso - 1e-6) * paso;
      const sig = tramosCompas[i + 1];
      return sig && cand > sig.pulso + 1e-6 ? sig.pulso : cand;
    },
    siguienteClick: (p) => {
      const i = tramoDe(p + 1e-6), x = tramosCompas[i], paso = 4 / x.den;
      const cand = x.pulso + (Math.floor((p - x.pulso) / paso + 1e-6) + 1) * paso;
      const sig = tramosCompas[i + 1];
      return sig && cand > sig.pulso - 1e-6 ? sig.pulso : cand;
    },
    cercaCompas: (t) => {
      const p = pulsoDe(t), x = tramosCompas[tramoDe(p)];
      let cand = x.pulso + Math.round((p - x.pulso) / x.por) * x.por;
      const sig = tramosCompas[tramoDe(p) + 1];
      if (sig && cand > sig.pulso) cand = sig.pulso;
      return tiempoDe(Math.max(0, cand));
    },
  };
}

// Ritmo del clic: cuántos pulsos fuertes caen en cada compás. 1 = automático (solo el primero).
// Solo valen los que reparten el compás en partes iguales: en 6 pueden ser 2 (de a 3) o 3 (de a 2).
export const ritmosDe = (compas) => [1, ...[2, 3, 4].filter((n) => compas % n === 0 && n < compas)];
export const ritmoDe = (c) => (ritmosDe(c?.compas || 4).includes(c?.ritmo) ? c.ritmo : 1);
export const esFuerte = (pulso, compas, ritmo) => {
  const p = ((pulso % compas) + compas) % compas;
  return p % (compas / ritmo) === 0;
};
// Igual, pero siguiendo los cambios de compás de la rejilla.
// Un cambio de compás puede traer su propio ritmo (x.ritmo): rige desde ahí hasta el cambio siguiente; si no, vale el de la canción.
export const esFuerteEn = (pulso, rej, ritmo) => {
  const x = rej.compasEn(pulso + 1e-6), paso = 4 / x.den;
  ritmo = ritmosDe(x.num).includes(x.ritmo) ? x.ritmo : ritmo;
  const u = Math.round((pulso - rej.inicioCompas(pulso + 1e-6)) / paso);      // en qué golpe del compás va (0 = el primero)
  const r = x.num % ritmo === 0 ? ritmo : 1;
  return u % (x.num / r) === 0;
};
