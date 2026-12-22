import { fabricarPiezas } from './platillo.js';
self.onmessage = ({ data: sr }) => {
  const p = fabricarPiezas(sr);
  const lista = [];
  for (const g of Object.values(p)) for (const s of g) lista.push(s.buffer);
  self.postMessage({ sr, piezas: p }, lista);
};
