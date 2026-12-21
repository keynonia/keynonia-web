// Caja fuerte de los audios descargados de la nube: se guardan cifrados en este equipo.
// La llave se crea aquí, no se puede sacar del navegador y no sirve en otro equipo.
// No es infalible (quien sepa programar puede escuchar lo que su equipo puede escuchar),
// pero no hay archivos de audio que copiar.
export const CERRADO = 'application/x-kmt';

let promesa = null;
function llave() {
  promesa ||= (async () => {
    const db = await new Promise((ok, no) => {
      const r = indexedDB.open('keynonia-multitracks-llave');
      r.onupgradeneeded = () => r.result.createObjectStore('llave');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    const pedir = (modo, accion) => new Promise((ok, no) => {
      const tx = db.transaction('llave', modo);
      const r = accion(tx.objectStore('llave'));
      tx.oncomplete = () => ok(r.result);
      tx.onabort = tx.onerror = () => no(tx.error);
    });
    const guardada = await pedir('readonly', (s) => s.get('audios'));
    if (guardada) return guardada;
    const nueva = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    // add no pisa: si otra pestaña la creó recién, se usa esa.
    await pedir('readwrite', (s) => s.add(nueva, 'audios')).catch(() => {});
    return pedir('readonly', (s) => s.get('audios'));
  })();
  return promesa;
}

export async function cerrar(blob) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const datos = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await llave(), await blob.arrayBuffer());
  return new Blob([iv, datos], { type: CERRADO });
}

// El audio listo para decodificar, esté cifrado o no.
export async function leer(blob) {
  const bytes = await blob.arrayBuffer();
  if (blob.type !== CERRADO) return bytes;
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(bytes, 0, 12) }, await llave(), new Uint8Array(bytes, 12));
}
