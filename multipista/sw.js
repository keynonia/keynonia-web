// Para que la app abra sin internet: siempre intenta la versiÃ³n nueva y, si no hay red, usa la guardada.
const CAJA_BASE = 'km-app-285';   // el número lo sube versionar.cjs
// La versión de pruebas (/multipista-prueba/) tiene su propia caja: las dos viven en el mismo sitio y no deben pisarse.
const PRUEBA = location.pathname.includes('/multipista-prueba/');
const PREFIJO = PRUEBA ? 'km-prueba-' : 'km-app-';
const CAJA = CAJA_BASE.replace('km-app-', PREFIJO);
const ARCHIVOS = ['./', 'index.html', 'estilo.css', 'app.js', 'version-nueva.js', 'remoto.js', 'remoto-red.js', 'modo.js', 'interfaces.js', 'motor-control.js', 'engine.js', 'datos.js', 'caja.js', 'nube.js', 'copia.js', 'nubepropia.js', 'zip.js', 'nube/ficha.js', 'nube/recibir.js', 'keynonia.js', 'estructura.js', 'repertorio.js', 'envivo.js', 'tono.js', 'registro.js', 'historial.js', 'proyectos.js', 'pistas.js', 'intensidad.js', 'clic/marcado.mp3', 'clic/tiempo.mp3', 'guia.js', 'midiarchivos.js', 'automatizacion.js', 'autodatos.js', 'mapamidi.js', 'compases.js', 'iconos-movil.js', 'delegado.js', 'puesto.js', 'partes.js', 'slides-datos.js', 'slides.js', 'letra-red.js', 'prueba.js', './difusion.js', 'repetidor.js', 'herencia-slides.js', 'rep-pasado.js', 'puente.js', './dawauto.js', './autovalor.js', './candado.js', './alturas.js', './asio.js', './asio-worklet.js', 'controlador.js', 'guia/1.wav', 'guia/2.wav', 'guia/3.wav', 'guia/4.wav', 'guia/5.wav', 'guia/6.wav', 'guia/7.wav', 'guia/baja-intensidad.wav', 'guia/coro-1.wav', 'guia/coro-2.wav', 'guia/coro-3.wav', 'guia/coro-4.wav', 'guia/coro.wav', 'guia/ending.wav', 'guia/exhortacion.wav', 'guia/instrumental.wav', 'guia/interludio.wav', 'guia/intro.wav', 'guia/outro.wav', 'guia/post-coro.wav', 'guia/pre-coro-1.wav', 'guia/pre-coro-2.wav', 'guia/pre-coro-3.wav', 'guia/pre-coro-4.wav', 'guia/pre-coro.wav', 'guia/puente-1.wav', 'guia/puente-2.wav', 'guia/puente-3.wav', 'guia/puente-4.wav', 'guia/puente.wav', 'guia/rap.wav', 'guia/refrain.wav', 'guia/repetir.wav', 'guia/solo.wav', 'guia/vamp.wav', 'guia/verso-1.wav', 'guia/verso-2.wav', 'guia/verso-3.wav', 'guia/verso-4.wav', 'guia/verso-5.wav', 'guia/verso-6.wav', 'guia/verso.wav',
  'comprimir.js', 'colores.js', 'pad.js', 'ableton.js', 'cortes-ableton.js', 'opciones-rep.js', 'base.js', 'ajustes-rep.js', 'daw.js', 'midi.js', 'midi-escritorio.js', 'seleccion.js', 'grupos.js', 'tonalidad.js',
  'salidas.js', 'escala.js', 'agarre.js', 'tempo.js', 'listo.js', 'voz.js', 'tono-worker.js', 'tempo-worker.js', 'tempo-procesador.js', 'platillo.js', 'platillo/entrada.mp3', 'platillo/finales.mp3', 'vendor/rubberband/rubberband.js', 'vendor/rubberband/rubberband.wasm', 'platillo-worker.js', 'voztempo.js', 'tempomapa.js', 'tempoprep.js', 'estirar-tempo.js'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  // Cada archivo se pide saltÃ¡ndose la memoria del navegador (que guarda 4 horas): asÃ­ una versiÃ³n nueva nunca queda con archivos viejos.
  e.waitUntil(caches.open(CAJA).then((c) => Promise.all(ARCHIVOS.map(async (a) => {
    const r = await fetch(a, { cache: 'reload' });
    if (!r.ok) throw new Error(a);
    await c.put(a, r);
  }))));
});
// Se borran las copias de versiones anteriores, para que nunca se mezcle una vieja con la nueva.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIJO) && k !== CAJA).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const limpia = url.origin + url.pathname;   // sin ?code=â€¦ del inicio de sesiÃ³n
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((res) => {   // siempre pregunta al servidor si cambiÃ³
    if (res.ok) {
      const copia = res.clone();
      e.waitUntil(caches.open(CAJA).then((c) => c.put(limpia, copia)));
    }
    return res;
  }).catch(async () => (await caches.match(limpia)) || Response.error()));
});
