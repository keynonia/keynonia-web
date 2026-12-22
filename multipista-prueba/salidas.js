// Opciones de salida de audio según cuántos canales tenga el dispositivo.
// Si el Master sale por otro lado, la opción de siempre se llama «Master» y 1-2 se puede elegir aparte.
export function opcionesSalida(n, master = '') {
  const lista = master ? [['', 'Master'], ['p1', '1-2 estéreo']] : [['', '1-2 estéreo']];
  for (let i = 3; i + 1 <= n; i += 2) lista.push([`p${i}`, `${i}-${i + 1} estéreo`]);
  for (let i = 1; i <= n; i++) lista.push([`m${i}`, `Solo ${i}`]);
  return lista;
}
