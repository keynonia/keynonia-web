// Historial de cambios de cada canción: deshacer, rehacer y volver a cualquier punto anterior.
// Guarda solo la estructura (secciones, final, repeticiones, recortes, tempo), no los audios.
const MAXIMO = 40;

export function crearHistorial({ leer, escribir, alCambiar }) {
  const porCancion = new Map();

  const estadoDe = (c) => JSON.stringify({
    sections: c.sections || [], plan: c.plan ?? null, arreglo: c.arreglo ?? null, fin: c.fin ?? null,
    bpm: c.bpm, compas: c.compas, compasDen: c.compasDen, slides: c.slides?.length ? c.slides : undefined,
    clips: Object.fromEntries((c.tracks || []).filter((t) => t.clips).map((t) => [t.id, t.clips])),
  });

  const guardar = (c, h) => escribir(`historial-${c.id}`, { lista: h.lista, i: h.i }).catch(() => {});

  function describir(antes, despues) {
    const a = JSON.parse(antes), d = JSON.parse(despues), cosas = [];
    if (JSON.stringify(a.sections) !== JSON.stringify(d.sections)) {
      const n = d.sections.length - a.sections.length;
      cosas.push(n < 0 ? `Se quitaron ${-n} secciones` : n > 0 ? `Se agregaron ${n} secciones` : 'Secciones movidas o renombradas');
    }
    if (JSON.stringify(a.plan) !== JSON.stringify(d.plan)) cosas.push('Lista de secciones');
    if (a.fin !== d.fin) cosas.push('Final de la canción');
    if (JSON.stringify(a.slides) !== JSON.stringify(d.slides)) cosas.push('Marcas del proyectero');
    if (JSON.stringify(a.arreglo) !== JSON.stringify(d.arreglo)) cosas.push('Repetición');
    if (JSON.stringify(a.clips) !== JSON.stringify(d.clips)) cosas.push('Recorte de pistas');
    if (a.bpm !== d.bpm || a.compas !== d.compas || a.compasDen !== d.compasDen) cosas.push('Tempo');
    return cosas.join(' · ') || 'Cambio';
  }

  const de = (c) => porCancion.get(c.id);

  return {
    // Se llama al abrir o mirar una canción: deja anotado cómo está en ese momento.
    abrir(c) {
      if (de(c)) return;
      const e = estadoDe(c);
      const h = { lista: [{ t: Date.now(), e, que: 'Como estaba al abrir' }], i: 0 };
      porCancion.set(c.id, h);
      leer(`historial-${c.id}`).then((p) => {
        if (!p?.lista?.length || h.lista.length > 1) return;
        const i = p.lista[p.i] ? p.i : p.lista.length - 1;
        if (p.lista[i].e === e) { h.lista = p.lista; h.i = i; } else { h.lista = [...p.lista.slice(0, MAXIMO - 1), h.lista[0]]; h.i = h.lista.length - 1; h.lista[h.i].que = 'Cambio hecho fuera del editor'; }
        alCambiar?.(c);
      }).catch(() => {});
    },
    // Se llama cada vez que se guarda la canción: si la estructura cambió, es un punto nuevo.
    anotar(c) {
      const h = de(c);
      if (!h) return;
      const e = estadoDe(c);
      if (e === h.lista[h.i].e) return;
      h.lista.splice(h.i + 1);
      h.lista.push({ t: Date.now(), e, que: describir(h.lista[h.i].e, e) });
      if (h.lista.length > MAXIMO) h.lista.shift();
      h.i = h.lista.length - 1;
      guardar(c, h);
      alCambiar?.(c);
    },
    puedeDeshacer: (c) => !!de(c) && de(c).i > 0,
    puedeRehacer: (c) => !!de(c) && de(c).i < de(c).lista.length - 1,
    lista: (c) => (de(c) ? de(c).lista.map((p, k) => ({ ...p, actual: k === de(c).i })) : []),
    // Lleva la canción al punto k y devuelve su estado para aplicarlo.
    ir(c, k) {
      const h = de(c);
      if (!h || !h.lista[k]) return null;
      h.i = k;
      guardar(c, h);
      alCambiar?.(c);
      return JSON.parse(h.lista[k].e);
    },
    aplicar(c, estado) {
      c.sections = estado.sections;
      for (const [campo, v] of [['plan', estado.plan], ['arreglo', estado.arreglo], ['fin', estado.fin]]) {
        if (v === null || v === undefined) delete c[campo]; else c[campo] = v;
      }
      if (estado.slides) c.slides = estado.slides; else delete c.slides;
      c.bpm = estado.bpm;
      c.compas = estado.compas;
      if (estado.compasDen) c.compasDen = estado.compasDen; else delete c.compasDen;
      for (const t of c.tracks) {
        if (estado.clips[t.id]) t.clips = estado.clips[t.id]; else delete t.clips;
      }
    },
  };
}
