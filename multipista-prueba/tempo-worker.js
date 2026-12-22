import { calcularPosiciones, aplicarPosiciones } from './estirar-tempo.js';

self.onmessage = ({ data }) => {
  if (data.tipo === 'posiciones') {
    const pos = calcularPosiciones(data.guia, data.sr, data.acum, data.paso, data.total);
    self.postMessage({ pos }, [pos.buffer]);
  } else {
    const salida = aplicarPosiciones(data.canales, data.sr, data.pos, data.total);
    self.postMessage({ canales: salida }, salida.map((s) => s.buffer));
  }
};
