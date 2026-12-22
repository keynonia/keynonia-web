// Opciones de salida de audio según cuántos canales tenga el dispositivo.
// Para las pistas, el clic y la guía: «Master» siempre va primero (lo manda al Master, que decide por dónde sale)
// y 1-2 se puede elegir aparte.
export function opcionesSalida(n) {
  const lista = [['', 'Master'], ['p1', '1-2 estéreo']];
  for (let i = 3; i + 1 <= n; i += 2) lista.push([`p${i}`, `${i}-${i + 1} estéreo`]);
  for (let i = 1; i <= n; i++) lista.push([`m${i}`, `Solo ${i}`]);
  return lista;
}
// Para el propio Master: por dónde sale todo lo que no tiene salida propia. «1-2 estéreo» es la de siempre.
export function opcionesSalidaMaster(n) {
  const lista = [['', '1-2 estéreo']];
  for (let i = 3; i + 1 <= n; i += 2) lista.push([`p${i}`, `${i}-${i + 1} estéreo`]);
  for (let i = 1; i <= n; i++) lista.push([`m${i}`, `Solo ${i}`]);
  return lista;
}
