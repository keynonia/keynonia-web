// Selección de pistas como en un DAW: clic elige una, Shift+clic el tramo completo,
// Ctrl+clic suma o quita. Lo que se cambie en una elegida se aplica a todas las elegidas.
export function crearSeleccion() {
  const elegidas = new Set();
  let ancla = null;
  return {
    tiene: (x) => elegidas.has(x),
    clic(x, orden, e) {
      if (e.shiftKey && orden.includes(ancla)) {
        const [a, b] = [orden.indexOf(ancla), orden.indexOf(x)].sort((m, n) => m - n);
        elegidas.clear();
        for (const y of orden.slice(a, b + 1)) elegidas.add(y);
        return;
      }
      if (e.ctrlKey || e.metaKey) {
        if (!elegidas.delete(x)) elegidas.add(x);
      } else {
        elegidas.clear();
        elegidas.add(x);
      }
      ancla = x;
    },
    // A quiénes afecta un cambio hecho en x.
    objetivos: (x) => (elegidas.has(x) ? [...elegidas] : [x]),
    limpiar() {
      elegidas.clear();
      ancla = null;
    },
  };
}
