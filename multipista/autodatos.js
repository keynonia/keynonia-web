// Datos de las automatizaciones (sin pantalla): los usa el motor para sonar y el editor para dibujar.
// c.auto = { canal: { vol: [punto], pan: [punto], on: [punto] } }   (canal «master» = volumen general)
// Un punto va atado a una sección: { s: id de sección, d: segundos desde su comienzo, t: respaldo, v: valor }.
// Así, si la sección se repite o se mueve, su automatización va con ella.
export const PARAMS = { vol: 'Volumen', pan: 'Paneo', on: 'Sonido On/Off' };

// Los tiempos reales de los puntos, en orden.
export function puntosAbs(c, lista) {
  const sec = c.sections || [];
  return lista
    .map((p) => {
      const s = p.s ? sec.find((x) => x.id === p.s) : null;
      return { p, t: s ? s.t + p.d : p.t, v: p.v };
    })
    .sort((a, b) => a.t - b.t);
}

// Valor de la línea en el segundo t. «Sonido» es escalonado: manda el último punto.
export function valorEn(pts, t, escalon = false) {
  if (!pts.length) return null;
  if (t <= pts[0].t) return pts[0].v;
  for (let i = 1; i < pts.length; i++) {
    if (t < pts[i].t) {
      const a = pts[i - 1], b = pts[i];
      return escalon ? a.v : a.v + ((b.v - a.v) * (t - a.t)) / Math.max(1e-6, b.t - a.t);
    }
  }
  return pts[pts.length - 1].v;
}

// Ata un segundo a la sección en que cae.
export function ligar(c, t) {
  const s = [...(c.sections || [])].filter((x) => x.t <= t + 0.001).sort((a, b) => a.t - b.t).pop();
  return s ? { s: s.id, d: t - s.t, t } : { s: null, d: t, t };
}

export const hayAuto = (c) => !!c?.auto && Object.values(c.auto).some((o) => Object.values(o).some((l) => l?.length));
