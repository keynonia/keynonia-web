// Drive propio del usuario (por ahora Google Drive). El permiso se pide una vez y queda guardado en este equipo;
// la llave secreta de Google nunca está aquí: la función multipista-drive canjea y renueva el permiso.
// Orden en su Drive: Multipista / «Artista – Título» / archivos.
import { llamarDrive } from './nube.js';

const CLIENT_ID = '59685925326-5fg1kc9eibmcu756sd1m7m388phl3luc.apps.googleusercontent.com';
const VUELTA = location.origin + location.pathname;
const API = 'https://www.googleapis.com';
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

const guardada = () => { try { return JSON.parse(localStorage.getItem('km-drive')); } catch { return null; } };
export const conectada = () => !!guardada()?.refresco;
export const olvidar = () => localStorage.removeItem('km-drive');

// Lleva a Google a pedir el permiso (solo archivos que Multipista crea). Al volver, volverDeDrive() lo termina.
export function conectar() {
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: CLIENT_ID, redirect_uri: VUELTA, response_type: 'code', access_type: 'offline', prompt: 'consent select_account',
    scope: 'https://www.googleapis.com/auth/drive.file', state: 'km-drive',
  })}`);
}

export async function volverDeDrive() {
  const q = new URLSearchParams(location.search);
  if (q.get('state') !== 'km-drive') return false;
  const code = q.get('code'), error = q.get('error');
  history.replaceState(null, '', location.pathname);
  if (error || !code) throw new Error('No se conectó la nube');
  const d = await llamarDrive({ accion: 'canjear', code, vuelta: VUELTA });
  localStorage.setItem('km-drive', JSON.stringify({ refresco: d.refresco }));
  acceso = d.acceso; vence = Date.now() + d.segundos * 1000;
  return true;
}

let acceso = null, vence = 0;
async function token() {
  if (acceso && Date.now() < vence - 60000) return acceso;
  const g = guardada();
  if (!g?.refresco) throw new Error('Primero conecta tu nube');
  try {
    const d = await llamarDrive({ accion: 'renovar', refresco: g.refresco });
    acceso = d.acceso; vence = Date.now() + d.segundos * 1000;
  } catch (e) { olvidar(); throw e; }
  return acceso;
}

async function drive(ruta, opciones = {}) {
  const res = await fetch(`${API}${ruta}`, { ...opciones, headers: { authorization: `Bearer ${await token()}`, ...opciones.headers } });
  if (!res.ok) throw new Error(`Tu nube respondió ${res.status}`);
  return res;
}

const comilla = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
async function buscar(nombre, madre, carpeta) {
  const tipo = carpeta ? "mimeType='application/vnd.google-apps.folder' and " : "mimeType!='application/vnd.google-apps.folder' and ";
  const q = encodeURIComponent(`${tipo}name='${comilla(nombre)}' and '${madre}' in parents and trashed=false`);
  return (await (await drive(`/drive/v3/files?q=${q}&fields=files(id)&spaces=drive`)).json()).files?.[0]?.id || null;
}
async function carpeta(nombre, madre) {
  const hecha = await buscar(nombre, madre, true);
  if (hecha) return hecha;
  const res = await drive('/drive/v3/files?fields=id', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: nombre, mimeType: 'application/vnd.google-apps.folder', parents: [madre] }),
  });
  return (await res.json()).id;
}

// lista: [{ nombre, blob }]. Devuelve el enlace a la carpeta de la canción. Si un archivo ya estaba, se reemplaza.
export async function subirAMiNube(nombreCarpeta, lista, avance) {
  const limpio = nombreCarpeta.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim();
  const raiz = await carpeta('Multipista', 'root');
  const destino = await carpeta(limpio, raiz);
  for (const [i, a] of lista.entries()) {
    avance(`Tu nube: ${i + 1} de ${lista.length}`);
    for (let intento = 1; ; intento++) {
      try {
        const previo = await buscar(a.nombre, destino, false);
        const ini = await drive(previo ? `/upload/drive/v3/files/${previo}?uploadType=resumable` : '/upload/drive/v3/files?uploadType=resumable&fields=id', {
          method: previo ? 'PATCH' : 'POST',
          headers: { 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-type': a.blob.type || 'application/octet-stream', 'x-upload-content-length': String(a.blob.size) },
          body: JSON.stringify(previo ? {} : { name: a.nombre, parents: [destino] }),
        });
        const res = await fetch(ini.headers.get('Location'), { method: 'PUT', body: a.blob });
        if (!res.ok) throw new Error(`Tu nube respondió ${res.status}`);
        break;
      } catch (e) {
        if (intento === 4) throw e;
        await esperar(3000 * intento);
      }
    }
  }
  return `https://drive.google.com/drive/folders/${destino}`;
}
