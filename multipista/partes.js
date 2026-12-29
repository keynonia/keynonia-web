// De las secciones de Keynonia a los slides del proyectero. La base es una línea por slide; se agrupan de 1 a 4.
// Cada slide se identifica por canción + sección (id de Keynonia) + número, y el número parte de 1 en cada sección.
// Multipista debe contar las líneas con estas mismas reglas para que sus marcas calcen (ver DISENO.md).
(g => {
  const ACORDE = /^\(?[A-G](#|b)?(maj|min|m|M|dim|aug|sus|add)?\d*(sus\d?|add\d+|b\d+|#\d+)*(\/[A-G](#|b)?)?\)?$/;
  // Igual que la vista «solo letra» de Keynonia: fuera los acordes y los espacios repetidos.
  // Además se saltan guiones sueltos y acordes escritos sin corchetes, que no se cantan.
  function linea(cruda) {
    const l = String(cruda ?? '').replace(/\[[^\]]*\]/g, '').replace(/_+/g, '').replace(/\s+/g, ' ').trim();
    if (!/\p{L}/u.test(l) || INDICACION.test(l)) return ''; const p = l.split(' '); return (p.length > 1 || /[\d²]/.test(l)) && p.every(x => ACORDE.test(x.replace('²', '2')) || /^[-|/]+$/.test(x)) ? '' : l;
  }
  // Indicaciones para los músicos escritas como letra, por ejemplo «(Intro Guitarra)»: no se cantan.
  const INDICACION = /^\((intro|interludio|instrumental|solo|outro|final)( (de )?(guitarra|piano|teclado|bajo|bater[ií]a|sintetizador|instrumental))*\)$/i;
  const lineasDe = s => String(s?.contenido ?? '').split(/\r?\n/).map(linea).filter(Boolean);
  const tope = n => [1, 2, 3, 4].includes(n) ? n : 1;
  // El número que se ve: siempre seguido (1, 2, 3…) dentro de cada sección, tenga las líneas que tenga cada slide. Si se borra uno, el que sigue toma su lugar.
  // «slide» y «hasta» son otra cosa: qué líneas de la sección abarca. Se usan por dentro, para encontrar marcas y al agrupar.
  const contar = ds => { let n = 0; return ds.map(d => ({ ...d, n: n = d.slide === 1 ? 1 : n + 1 })); };
  // Identidad de cada línea: «sección#número» según nació en la canción. Viaja con ella al dividir, unir, mover o corregir, y se guarda con la edición:
  // así una marca de Multipista no se cambia de slide. Al que no trae (nuevo, copiado o de una edición antigua) se le pone una libre, siempre la misma.
  function conIds(ds) {
    const usados = new Set(), l = ds.map(d => { const ids = (Array.isArray(d.ids) ? d.ids : []).filter(x => typeof x === 'string' && x && !usados.has(x) && usados.add(x)); return { ...d, ids }; });
    for (const d of l) if (!d.ids.length) { let x = (d.seccion?.id ?? '') + '#' + (d.slide || 1); while (usados.has(x)) x += "'"; usados.add(x); d.ids = [x]; } return contar(l);
  }
  // grupo: { n: para toda la canción, secciones: { id: n } }
  function diapositivas(secciones, grupo) {
    return contar((Array.isArray(secciones) ? secciones : []).flatMap(s => {
      const seccion = { id: String(s.id ?? ''), nombre: String(s.nombre ?? '').trim() || 'Sección', nota: Number.isInteger(s.midiNote) ? s.midiNote : null }, ls = lineasDe(s), n = tope(grupo?.secciones?.[seccion.id] ?? grupo?.n);
      if (!ls.length) return [{ etiqueta: seccion.nombre, lineas: [], seccion, slide: 1, hasta: 1, ids: [seccion.id + '#1'] }]; // Intro, Interludio…: un slide vacío, el 1. Se proyecta solo el fondo
      const r = []; for (let i = 0; i < ls.length; i += n) r.push({ etiqueta: i ? null : seccion.nombre, lineas: ls.slice(i, i + n), seccion, slide: i + 1, hasta: Math.min(i + n, ls.length), ids: ls.slice(i, i + n).map((_, k) => seccion.id + '#' + (i + k + 1)) }); return r;
    }));
  }
  // Agrupar de nuevo lo que ya está armado, sin volver a pedir la letra.
  function reagrupar(ds, grupo) {
    const ss = []; for (const d of ds) { if (!ss.length || d.etiqueta || ss.at(-1).seccion.id !== d.seccion.id) ss.push({ seccion: d.seccion, nombre: d.etiqueta, ls: [] }); const ls = d.lineas.filter(l => l.trim()); ss.at(-1).ls.push(...(ls.length ? ls : [null]).map((l, k) => ({ l, fondo: d.fondo, id: d.ids?.[k] }))); }
    // El nombre y el fondo que tenía cada parte se mantienen. Un slide vacío queda aparte: nunca se junta ni se pierde.
    return conIds(ss.flatMap(s => {
      const n = tope(grupo?.secciones?.[s.seccion.id] ?? grupo?.n), r = [];
      s.ls.forEach(({ l, fondo, id }, i) => { const u = r.at(-1); if (l !== null && u?.lineas.length && u.lineas.length < n) { u.lineas.push(l); u.hasta = i + 1; if (id) u.ids.push(id); } else r.push({ etiqueta: i ? null : s.nombre ?? s.seccion.nombre, lineas: l === null ? [] : [l], seccion: s.seccion, slide: i + 1, hasta: i + 1, ids: id ? [id] : [], ...(fondo ? { fondo } : {}) }); }); return r;
    }));
  }
  // Única numeración: la usan la vista previa, el editor y lo que se guarda. Un slide con nombre empieza sección y parte de 1;
  // uno sin nombre sigue en la sección de arriba. Un slide vacío también cuenta uno.
  // Cada slide queda también en su sección de Keynonia, porque por ahí lo sigue Multipista.
  function acomodar(ds, secciones = []) {
    const igual = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase(), nueva = n => ({ id: 'x:' + n, nombre: n || 'Sección', nota: null }); let ult = null, antes = null, cuenta = 0;
    return conIds(ds.map(d => {
      const e = d.etiqueta, mia = d.seccion, otra = () => secciones.find(x => igual(x.nombre, e)) ?? nueva(e);
      // Cambiarle el nombre al comienzo de una sección no la cambia; ponerle nombre a un slide del medio empieza otra.
      const s = !e ? ult ?? mia ?? secciones[0] ?? nueva('') : mia && (mia.id !== antes || igual(e, mia.nombre)) ? mia : otra();
      if (e) cuenta = 0; ult = s; antes = mia?.id ?? s.id; const n = d.lineas.filter(l => l.trim()).length || 1, r = { ...d, seccion: s, slide: cuenta + 1, hasta: cuenta + n }; cuenta += n; return r;
    }));
  }
  const numero = (d, i) => d.seccion ? d.n || 1 : i + 1;
  // Dónde queda una marca: el grupo que contiene esa línea.
  const buscar = (ds, seccion, slide) => ds.findIndex(d => d.seccion?.id === seccion && Math.max(1, slide) <= Math.max(1, d.hasta));
  // Los slides de una canción, como quedan de verdad. Función única para el proyectero y Multipista.
  // Primero la original (secciones), encima lo permanente y encima lo del repertorio. «propias»: letra que los músicos cambiaron solo en ese
  // repertorio (datos_override.secciones); manda sobre la permanente. «siempre» y «repertorio»: columna «datos» de proyectero_ediciones, o null.
  // Los fondos salen como están guardados (nombre del archivo); cada programa los busca, o los ignora. «nivel»: de dónde salió la letra.
  function componer({ secciones, propias = null, siempre = null, repertorio = null }, grupo) {
    propias = Array.isArray(propias) ? propias : null; const base = propias ?? secciones, conocidas = new Map(diapositivas(base).map(d => [d.seccion.id, d.seccion]));
    let ds = diapositivas(base, grupo), nivel = null, edicion = null;
    for (const [n, e] of [['siempre', siempre], ['repertorio', repertorio]]) {
      if (!e) continue;
      if (Array.isArray(e.diapositivas) && e.diapositivas.some(conLetra) && !(n === 'siempre' && propias)) {
        nivel = n; edicion = e; ds = acomodar(e.diapositivas.filter(d => Array.isArray(d?.lineas)).map(d => ({ ...d, lineas: d.lineas.map(String) })), [...conocidas.values()]).map(d => ({ ...d, seccion: conocidas.get(d.seccion.id) ?? { ...d.seccion, nota: null }, fija: true })); // editada: sus identidades ya no cambian
      }
      if (e.todos) ds = ds.map(({ fondo, ...d }) => d);
    }
    return { diapositivas: ds, nivel, edicion };
  }
  const conLetra = d => Array.isArray(d?.lineas) && d.lineas.some(l => String(l).trim());
  // Dónde se muestra un slide marcado en Multipista. El texto decide si una sección está repetida o si la letra cambió de lugar.
  // Si trae «id», manda el slide que la tiene; en la letra original, que puede cambiar en Keynonia, gana el texto si está, una sola vez, en otro lado. Si el slide fue borrado: -1.
  function hallarMarca(ds, { seccion, slide, texto, id }) {
    const n = Math.max(1, slide | 0), t = String(texto ?? '').trim().toLowerCase(), l = ds.flatMap((d, i) => d.seccion?.id === seccion ? [{ i, d }] : []), lineas = d => conLetra(d) ? d.lineas.filter(x => x.trim()).map(x => x.trim().toLowerCase()) : [''];
    if (id) {
      const mio = ds.findIndex(d => d.ids?.includes(id)); if (mio >= 0 && (ds[mio].fija || !t || lineas(ds[mio]).includes(t))) return mio;
      const otras = t ? l.filter(({ d }) => lineas(d).includes(t)) : []; return otras.length === 1 ? otras[0].i : mio;
    }
    const justo = l.filter(({ d }) => n >= Math.max(1, d.slide) && n <= Math.max(1, d.hasta)); if (texto === undefined || texto === null) return justo[0]?.i ?? -1;
    const igual = justo.find(({ d }) => lineas(d)[n - Math.max(1, d.slide)] === t); if (igual) return igual.i;
    const otras = t ? l.filter(({ d }) => lineas(d).includes(t)) : []; return otras.length === 1 ? otras[0].i : justo[0]?.i ?? -1;
  }
  g.Partes = { componer, hallarMarca, linea, lineasDe, diapositivas, reagrupar, acomodar, numero, buscar };
})(typeof module === 'object' ? module.exports = {} : globalThis);
