// Copia de una canción en el Drive de Keynonia: los audios se comprimen como al subir al catálogo
// y viajan directo a Drive (la función multipista-drive solo entrega la dirección de subida).
// Queda en Keynonia / Multipista / «Artista – Título».zip (un solo archivo por canción).
import { llamarDrive } from './nube.js';
import { comprimir, puedeComprimir } from './comprimir.js';
import { ficha, faltan } from './nube/ficha.js';
import { subirAMiNube } from './nubepropia.js';
import { empaquetar } from './zip.js';

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function subirArchivo(carpeta, nombre, blob) {
  for (let intento = 1; ; intento++) {
    try {
      const d = await llamarDrive({ accion: 'sesion', carpeta, nombre, bytes: blob.size, tipo: blob.type || 'application/octet-stream' });
      const res = await fetch(d.url, { method: 'PUT', body: blob });
      if (!res.ok) throw new Error(`Drive respondió ${res.status}`);
      return d.carpetaUrl;
    } catch (e) {
      if (intento === 4) throw e;
      await esperar(3000 * intento);
    }
  }
}

const sinExtension = (n) => String(n || '').replace(/\.[a-z0-9]{2,4}$/i, '');

// Sube la canción a la nube del usuario y, a la vez, deja una copia en la de Keynonia (una sola acción).
// Si la copia a Keynonia falla, lo suyo queda guardado igual: se avisa y se puede repetir.
export async function guardarEnNube(c, motor, avance) {
  const { carpeta, lista } = await preparar(c, motor, avance);
  const propio = await subirAMiNube(carpeta, lista, avance);
  let copia = true;
  try { await copiarAKeynonia(carpeta, lista, avance); } catch { copia = false; }
  return { propio, copia };
}

async function copiarAKeynonia(carpeta, lista, avance) {
  if (!(await llamarDrive({ accion: 'estado' })).conectado) throw new Error('El respaldo todavía no está disponible');
  avance('Copia para Keynonia: empaquetando…');
  const zip = await empaquetar(lista);         // un solo archivo por canción: Keynonia / Multipista / «Artista – Título».zip
  avance('Copia para Keynonia: enviando…');
  await subirArchivo('', `${carpeta}.zip`, zip);
}

async function preparar(c, motor, avance) {
  const sin = faltan(c);
  if (sin.length) throw new Error(`Falta: ${sin.join(', ')}`);
  if (!puedeComprimir()) throw new Error('Este navegador no puede comprimir audio; usa Chrome, Edge o el programa de escritorio');

  const audios = [];
  let duracion = 0;
  for (const [i, t] of c.tracks.entries()) {
    avance(`Comprimiendo ${i + 1} de ${c.tracks.length}`);
    const a = await motor.decodificar(t);      // de a una, para no llenar la memoria
    duracion = Math.max(duracion, a.duration);
    audios.push(await comprimir(a));
  }
  // Lo que solo importa en este equipo no viaja.
  const { nube, porEnviar, fichaLista, porSincronizar, firmaKeynonia, firmaSubida, respaldoSeguro, kids, plan, arreglo, ...limpia } = c;
  const { fila, archivos } = ficha(limpia, audios, duracion);
  // Mismo orden que ficha(): primero las pistas, luego la carátula.
  const nombres = c.tracks.map((t, i) => `${String(i + 1).padStart(2, '0')} - ${sinExtension(t.name) || t.ch || 'Pista'}.ogg`);
  nombres.push(`Carátula.${archivos[c.tracks.length].clave.split('.').pop()}`);
  const lista = archivos.map((a, i) => ({ nombre: nombres[i], blob: a.blob }));
  lista.push({ nombre: 'ficha.json', blob: new Blob([JSON.stringify(fila)], { type: 'application/json' }) });

  return { carpeta: `${c.artista.trim()} – ${c.titulo.trim()}`, lista };
}

// Respaldo automático: se guarda en Keynonia / Multipista / Respaldos una copia de la canción (audios comprimidos,
// datos del proyecto y la declaración de derechos que aceptó la persona). Va aparte de la bandeja de «Recibidas».
// Solo se hace con la canción detenida: si empieza a sonar, se corta y se retoma más tarde.
export async function respaldarEnKeynonia(c, motor, quien, hayQuePausar = () => false, avance = () => {}) {
  avance('Conectando con Keynonia');
  if (!(await llamarDrive({ accion: 'estado' })).conectado) throw new Error('el respaldo todavía no está disponible');
  const comprime = puedeComprimir();
  const lista = [];
  let duracion = 0;
  for (const [i, t] of c.tracks.entries()) {
    if (hayQuePausar()) throw new Error('pausado');
    const base = `${String(i + 1).padStart(2, '0')} - ${sinExtension(t.name) || t.ch || 'Pista'}`;
    avance(`Comprimiendo audio ${i + 1} de ${c.tracks.length}`);
    if (comprime) {
      const a = await motor.decodificar(t);      // de a una, para no llenar la memoria
      duracion = Math.max(duracion, a.duration);
      lista.push({ nombre: `${base}.ogg`, blob: await comprimir(a) });
    } else lista.push({ nombre: `${base}${(t.name?.match(/\.[a-z0-9]{2,4}$/i) || [''])[0]}`, blob: t.blob });
  }
  if (hayQuePausar()) throw new Error('pausado');
  const sinBlobs = (k, v) => (v instanceof Blob || typeof v === 'function' ? undefined : v);
  const { tracks, nube, porEnviar, fichaLista, porSincronizar, firmaKeynonia, firmaSubida, kids, plan, arreglo, ...resto } = c;
  const proyecto = { ...resto, ...(duracion > 0 ? { duracion: Math.round(duracion * 100) / 100 } : {}), tracks: tracks.map((t) => ({ ...t })) };
  // La carátula viaja aparte (el proyecto no lleva archivos); así el respaldo se puede revisar con su imagen.
  const tipos = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  if (c.portada instanceof Blob && tipos[c.portada.type]) lista.push({ nombre: `Carátula.${tipos[c.portada.type]}`, blob: c.portada });
  lista.push({ nombre: 'proyecto.json', blob: new Blob([JSON.stringify(proyecto, sinBlobs)], { type: 'application/json' }) });
  lista.push({ nombre: 'derechos.json', blob: new Blob([JSON.stringify({ ...c.derechos, enviadoPor: quien }, null, 1)], { type: 'application/json' }) });
  avance('Empaquetando el respaldo');
  const zip = await empaquetar(lista);
  avance('Enviando el respaldo a Keynonia');
  const nombre = `${(c.artista || 'Sin artista').trim()} – ${(c.titulo || 'Sin título').trim()} [${String(c.id).slice(-6)}]`;
  await subirArchivo('Respaldos', `${nombre}.zip`, zip);
}
