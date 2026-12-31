import { CONTROL, cada } from './modo.js';   // primero: en modo control bloquea las escrituras
import { MotorControl, CAMPOS } from './motor-control.js';
import { Motor, CANALES, SIEMPRE, SIN_TONO, mezclaInicial, CIMA_FINAL, soloMidi } from './engine.js';
import { crearHistorial } from './historial.js';
import { crearProyectos } from './proyectos.js';
import { crearInterfaces, sincronizar, limpiarNombre, SIN_NOMBRE, CUENTA } from './interfaces.js';
import { faltan } from './nube/ficha.js';
import * as datos from './datos.js';
import { crearPad, NOTAS } from './pad.js';
import { armarDesdeAbleton, asignarAudios, leerAls } from './ableton.js';
import { crearDaw } from './daw.js';
import { crearMapaMidi } from './mapamidi.js';
import { crearCompases, crearRueda, pegar } from './compases.js';
import { ESPECTRO, FADERS } from './iconos-movil.js';
import * as delegacion from './delegado.js';
import { crearOpcionesRep } from './opciones-rep.js';
import { crearAjustesRep } from './ajustes-rep.js';
import * as difusion from './difusion.js';
import { crearPuesto } from './puesto.js';
import { crearSlides, crearAvisador } from './slides.js';
import { seccionMarcada } from './slides-datos.js';
import { mismoAudio } from './herencia-slides.js';
import { esActual, tocaCerrar, hoy as hoyEs } from './rep-pasado.js';
import { alRepetir, alCortar } from './slides-datos.js';
import * as puenteRed from './puente.js';
import { crearAutomatizacion } from './automatizacion.js';
import { prepararTempo, faltaTempo } from './tempoprep.js';
import { puente as puenteMidi, pintarBiblioteca, leerArchivo, analizarMidi, pistasDeMidi, notasDeComando, escribirMidi, guardarArchivo, carpetas as carpetasMidi, permiso as permisoMidi, nombreDeNota, arrastrando } from './midiarchivos.js';
import { crearMidi } from './midi.js';
import { crearSeleccion } from './seleccion.js';
import { grupoDe, nombreVisible } from './grupos.js';
import { COLOR_CANAL, colorPista, ordenarPistas } from './colores.js';
import { crearCandado, aplicarCandado } from './candado.js';
import { crearVersionNueva } from './version-nueva.js';
import { hayAsio, asioGuardada, listarAsio, ponerAsio, quitarAsio, alCaerAsio, salidasElegidas, guardarSalidas, activasEn } from './asio.js';
import { delNombre } from './tonalidad.js';
import { colorDe, plano } from './colores.js';
import { opcionesSalida, opcionesSalidaMaster, ponerActivas } from './salidas.js';
import './agarre.js';
import { rejilla, textoBpm, ritmosDe, ritmoDe, COMPASES, datosCompas, pulsosPorCompas, textoCompas } from './tempo.js';
import { TOPE, CERO, aGanancia, aDeslizador, escalaNueva, pico, pintarPaneo } from './escala.js';
import * as nube from './nube.js';
import { guardarEnNube, respaldarEnKeynonia } from './copia.js';
import * as nubePropia from './nubepropia.js';
import * as keynonia from './keynonia.js';
import * as rep from './repertorio.js';
import { pintarRepertorios, pintarRepertorio } from './envivo.js';
import { registrar, registroEnTexto, registroActivo, ponerRegistro } from './registro.js';
import { crearControlador } from './controlador.js';
import { crearRemoto } from './remoto.js';
import { esPrueba, puedeProbar, marcarPrueba, bloquearPrueba } from './prueba.js';
import { planear, pistasMidi, estaApagada, puertoKeynonia, esConteo, cubiertasPorNombre, indicesPorNombre } from './estructura.js';

// Versión de pruebas: solo ciertas cuentas. Si hay una sesión de otra, se muestra el aviso y no corre nada más.
if (esPrueba) {
  marcarPrueba();
  if (nube.correo() && !puedeProbar(nube.correo())) {
    bloquearPrueba(nube.correo(), () => { nube.salir(); location.reload(); });
    await new Promise(() => {});
  }
}

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...hijos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos);
  return n;
};
const reloj = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const aviso = (texto, ms = 3000) => {
  $('#aviso').textContent = texto;
  clearTimeout(aviso.t);
  if (ms) aviso.t = setTimeout(() => ($('#aviso').textContent = ''), ms);
};

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONOS = {
  play: svg('<path class="relleno" d="M7 4l13 8-13 8z"/>'),
  pausa: svg('<path class="relleno" d="M6 4h4v16H6zM14 4h4v16h-4z"/>'),
  stop: svg('<rect class="relleno" x="5" y="5" width="14" height="14" rx="2"/>'),
  opciones: svg('<path d="M5 6h14M5 12h14M5 18h14" stroke-width="3"/>'),
  ajustes: svg('<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'),
  bucle: svg('<path d="M17 3l4 4-4 4M21 7H8a5 5 0 0 0-5 5M7 21l-4-4 4-4M3 17h13a5 5 0 0 0 5-5"/>'),
  unaVez: svg('<path d="M9 14 4 9l5-5M4 9h10.500a5.500 5.500 0 0 1 0 11H11"/>'),
  grupo1: svg('<path d="M6.500 16.500a7 7 0 0 1 0-9M17.500 7.500a7 7 0 0 1 0 9"/><path class="relleno" d="M11 9.200l1.800-1.200h.700v8.200h-1.400v-6.200l-1.100.8z" stroke="none"/>'),
  grupo2: svg('<path d="M6.500 16.500a7 7 0 0 1 0-9M17.500 7.500a7 7 0 0 1 0 9"/><text x="12" y="16.200" text-anchor="middle" font-size="10.500" font-weight="700" fill="currentColor" stroke="none">2</text>'),
  antena: svg('<circle cx="12" cy="12" r="2"/><path d="M7.500 16.500a6.500 6.500 0 0 1 0-9M16.500 7.500a6.500 6.500 0 0 1 0 9"/>'),
  ondas: svg('<path d="M3 10v4M7 6v12M11 3v18M15 7v10M19 10v4"/>'),
  bateria: svg('<ellipse cx="12" cy="13" rx="7" ry="3"/><path d="M5 13v5c0 4 14 4 14 0v-5M3 4l7 7M21 4l-7 7"/>'),
  platillo: svg('<ellipse cx="12" cy="8" rx="6.500" ry="2.200"/><path d="M9.500 6.800a2.500 2 0 0 1 5 0M12 10.200V16M12 16l-5 5M12 16l5 5M12 16v5M4.500 5.500a3 3 0 0 0 0 5M2.800 4.500a5 5 0 0 0 0 7M19.500 5.500a3 3 0 0 1 0 5M21.200 4.500a5 5 0 0 1 0 7"/>'),
  inicio: svg('<path d="M6 5v14M19 5l-9 7 9 7z"/>'),
  bajar: svg('<path d="M4 4v16h16C11 18 6 13 4 4z"/>'),
  subir: svg('<path d="M20 4v16H4c9-2 14-7 16-16z"/>'),
  computador: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
  nube: svg('<path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5z"/><path d="M12 11v5M9.5 13.5 12 11l2.5 2.5"/>'),
  ableton: svg('<path d="M4 6v12M8 6v12M12 6v12M16 6v12" /><path d="M16 18h4M16 14h4M16 10h4M16 6h4"/>'),
  carpeta: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  vistas: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>'),
  setlist: svg('<rect x="3" y="4" width="5" height="6" rx="1"/><rect x="10" y="4" width="5" height="6" rx="1"/><rect x="17" y="4" width="4" height="6" rx="1"/><path d="M5 14v6M10 13v7M15 14v6M20 13v7"/>'),
  daw: svg('<path d="M3 6h11M7 10h14M3 14h8M10 18h11"/>'),
  // El mismo de la pestaña «En Vivo» de Keynonia.
  vivo: '<svg aria-hidden="true" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><g transform="translate(0,512)scale(0.1,-0.1)" fill="currentColor" stroke="none"><path d="M985 4212c-42-20-163-149-260-278-222-294-368-640-432-1022-26-152-26-552 0-704 78-461 261-842 572-1191 64-72 96-100 130-112 143-55 274 105 189 231-15 21-54 68-88 104-265 282-444 677-495 1090-14 109-14 351 0 460 51 413 230 808 495 1090 34 36 73 83 88 104 87 129-57 294-199 228zM4025 4223c-35-9-87-54-101-89-33-79-13-136 85-239 232-244 412-590 479-920 32-152 42-255 42-415 0-160-10-263-42-415-67-327-249-678-474-915-29-30-64-73-78-94-84-126 47-286 189-231 33 12 65 40 126 107 311 347 495 728 576 1193 25 145 25 558 0 707-78 461-261 842-572 1191-102 114-150 139-230 120zM1575 3601c-73-44-228-248-305-400-51-102-95-231-122-354-31-147-31-427 0-574 55-255 175-492 342-676 74-80 103-97 168-97 87 0 154 67 154 154 0 56-8 70-96 172-186 216-271 446-271 734 0 288 85 518 271 734 88 102 96 116 96 172 0 88-67 154-156 154-32 0-62-7-81-19zM3380 3597c-46-30-72-78-72-131 0-56 8-70 96-172 186-216 271-447 271-734-1-289-85-518-271-734-88-102-96-116-96-172 0-87 67-154 154-154 65 0 94 17 168 97 167 184 287 421 342 676 31 147 31 427 0 574-42 194-110 355-220 519-71 104-172 218-213 239-43 23-120 19-159-8zM2274 3181c-55-25-111-76-137-125-22-40-22-47-22-496 0-449 0-456 22-496 24-45 76-95 125-120 45-23 144-29 194-12 79 28 716 401 760 445 99 100 99 266 0 366-28 28-154 106-377 234-185 106-352 200-372 208-50 21-143 19-193-4z"/></g></svg>',
  // Los de la barra de Keynonia.
  libreria: '<svg aria-hidden="true" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M0 0 C1.53 -0 3.07 -0.01 4.6 -0.02 C8.8 -0.03 12.99 -0.03 17.19 -0.02 C21.72 -0.01 26.26 -0.03 30.79 -0.04 C39.66 -0.05 48.54 -0.06 57.41 -0.05 C64.62 -0.05 71.84 -0.05 79.05 -0.05 C80.59 -0.05 80.59 -0.05 82.16 -0.05 C84.25 -0.06 86.34 -0.06 88.43 -0.06 C107.99 -0.07 127.56 -0.07 147.13 -0.06 C165.02 -0.05 182.91 -0.06 200.8 -0.08 C219.19 -0.11 237.57 -0.12 255.95 -0.11 C266.27 -0.11 276.58 -0.11 286.9 -0.13 C295.68 -0.14 304.46 -0.14 313.24 -0.12 C317.72 -0.12 322.2 -0.11 326.68 -0.13 C330.78 -0.14 334.88 -0.14 338.99 -0.12 C340.47 -0.12 341.95 -0.12 343.43 -0.13 C359.33 -0.23 370.83 3.86 382.51 14.7 C392.08 24.82 395.22 36.37 395.14 49.99 C395.15 51.68 395.15 51.68 395.16 53.4 C395.17 57.16 395.17 60.91 395.16 64.67 C395.17 67.37 395.17 70.07 395.18 72.77 C395.2 79.33 395.2 85.9 395.19 92.46 C395.19 97.8 395.19 103.13 395.2 108.47 C395.2 109.23 395.2 109.99 395.2 110.78 C395.2 112.32 395.2 113.87 395.2 115.42 C395.22 129.9 395.21 144.39 395.2 158.88 C395.19 172.11 395.2 185.35 395.23 198.58 C395.25 212.19 395.26 225.8 395.25 239.41 C395.25 247.05 395.25 254.68 395.27 262.31 C395.29 268.81 395.29 275.31 395.27 281.8 C395.26 285.11 395.26 288.43 395.27 291.74 C395.29 295.34 395.27 298.93 395.26 302.53 C395.27 303.57 395.28 304.6 395.29 305.66 C395.15 319.46 389.7 330.16 380.44 340.14 C369.08 350.89 356.63 352.84 341.51 352.78 C339.98 352.78 338.44 352.79 336.91 352.79 C332.71 352.81 328.52 352.8 324.32 352.79 C319.79 352.79 315.25 352.8 310.72 352.81 C301.85 352.83 292.98 352.83 284.1 352.83 C276.89 352.82 269.68 352.82 262.46 352.83 C260.92 352.83 260.92 352.83 259.35 352.83 C257.26 352.83 255.17 352.83 253.09 352.83 C233.52 352.85 213.95 352.84 194.38 352.83 C176.49 352.82 158.6 352.83 140.71 352.86 C122.33 352.88 103.94 352.89 85.56 352.89 C75.24 352.88 64.93 352.88 54.61 352.9 C45.83 352.92 37.05 352.92 28.27 352.9 C23.79 352.89 19.31 352.89 14.84 352.9 C10.73 352.92 6.63 352.91 2.52 352.89 C1.04 352.89 -0.44 352.89 -1.92 352.9 C-17.82 353.01 -29.31 348.91 -40.99 338.08 C-50.57 327.96 -53.71 316.41 -53.63 302.79 C-53.64 301.66 -53.64 300.53 -53.65 299.37 C-53.66 295.62 -53.66 291.86 -53.65 288.11 C-53.65 285.41 -53.66 282.7 -53.67 280 C-53.69 273.44 -53.69 266.88 -53.68 260.32 C-53.68 254.98 -53.68 249.64 -53.68 244.3 C-53.69 243.54 -53.69 242.78 -53.69 242 C-53.69 240.45 -53.69 238.9 -53.69 237.36 C-53.71 222.87 -53.7 208.38 -53.69 193.9 C-53.68 180.66 -53.69 167.43 -53.72 154.19 C-53.74 140.58 -53.75 126.97 -53.74 113.36 C-53.74 105.73 -53.74 98.1 -53.76 90.46 C-53.77 83.97 -53.77 77.47 -53.76 70.97 C-53.75 67.66 -53.75 64.35 -53.76 61.04 C-53.77 57.44 -53.76 53.84 -53.75 50.24 C-53.76 49.21 -53.76 48.18 -53.77 47.11 C-53.64 33.32 -48.19 22.62 -38.93 12.64 C-27.57 1.88 -15.12 -0.07 0 0 Z M-17.18 38.14 C-21.44 44.85 -21.54 51.15 -21.51 58.89 C-21.51 59.93 -21.51 60.98 -21.52 62.05 C-21.53 65.55 -21.52 69.04 -21.52 72.54 C-21.52 75.05 -21.53 77.56 -21.53 80.07 C-21.55 86.17 -21.55 92.27 -21.55 98.37 C-21.54 103.34 -21.55 108.3 -21.55 113.26 C-21.55 113.97 -21.55 114.67 -21.55 115.4 C-21.55 116.84 -21.56 118.27 -21.56 119.71 C-21.57 133.17 -21.57 146.64 -21.56 160.1 C-21.55 172.4 -21.57 184.71 -21.58 197.01 C-21.6 209.66 -21.61 222.31 -21.61 234.95 C-21.61 242.05 -21.61 249.14 -21.62 256.24 C-21.64 262.91 -21.63 269.59 -21.62 276.26 C-21.62 278.71 -21.62 281.15 -21.63 283.6 C-21.64 286.95 -21.63 290.29 -21.62 293.63 C-21.63 294.6 -21.63 295.56 -21.64 296.56 C-21.59 302.92 -21.1 309.82 -16.97 314.98 C-9.66 321.65 -0.33 320.68 8.9 320.65 C10.35 320.65 11.8 320.66 13.25 320.66 C17.24 320.67 21.22 320.67 25.2 320.66 C29.49 320.66 33.79 320.67 38.08 320.68 C46.5 320.69 54.91 320.69 63.32 320.69 C70.16 320.69 77 320.69 83.84 320.69 C84.81 320.69 85.78 320.7 86.79 320.7 C88.76 320.7 90.74 320.7 92.72 320.7 C111.26 320.71 129.81 320.71 148.35 320.7 C165.31 320.7 182.27 320.71 199.24 320.73 C216.66 320.75 234.07 320.76 251.49 320.75 C261.27 320.75 271.05 320.75 280.83 320.77 C289.15 320.78 297.48 320.78 305.8 320.77 C310.05 320.76 314.29 320.76 318.54 320.77 C322.43 320.78 326.32 320.78 330.21 320.77 C331.61 320.76 333.02 320.77 334.42 320.77 C346.56 321.04 346.56 321.04 357.33 316.11 C363.21 309.74 363.05 302.02 363.02 293.89 C363.02 292.84 363.02 291.8 363.03 290.72 C363.04 287.23 363.03 283.73 363.03 280.24 C363.03 277.73 363.04 275.22 363.05 272.71 C363.06 266.61 363.06 260.5 363.06 254.4 C363.06 249.44 363.06 244.48 363.06 239.52 C363.06 238.45 363.06 238.45 363.06 237.37 C363.07 235.94 363.07 234.5 363.07 233.06 C363.08 219.6 363.08 206.14 363.07 192.68 C363.07 180.37 363.08 168.07 363.1 155.76 C363.11 143.11 363.12 130.47 363.12 117.82 C363.12 110.73 363.12 103.63 363.13 96.54 C363.15 89.86 363.14 83.19 363.13 76.52 C363.13 74.07 363.13 71.62 363.14 69.17 C363.15 65.83 363.14 62.49 363.13 59.14 C363.14 58.18 363.14 57.21 363.15 56.22 C363.1 49.85 362.62 42.96 358.48 37.8 C351.18 31.13 341.84 32.1 332.61 32.13 C331.16 32.12 329.71 32.12 328.26 32.12 C324.28 32.11 320.3 32.11 316.32 32.11 C312.02 32.11 307.72 32.11 303.43 32.1 C295.02 32.08 286.6 32.08 278.19 32.09 C271.35 32.09 264.51 32.09 257.67 32.08 C256.7 32.08 255.73 32.08 254.72 32.08 C252.75 32.08 250.77 32.08 248.79 32.08 C230.25 32.06 211.7 32.07 193.16 32.07 C176.2 32.08 159.24 32.07 142.28 32.05 C124.86 32.03 107.44 32.02 90.02 32.02 C80.24 32.03 70.46 32.02 60.68 32.01 C52.36 32 44.03 32 35.71 32.01 C31.46 32.01 27.22 32.02 22.97 32 C19.08 31.99 15.19 32 11.3 32.01 C9.9 32.01 8.49 32.01 7.09 32 C-6.17 31.7 -6.17 31.7 -17.18 38.14 Z " transform="translate(85.24435424804688,127.61231994628906)"/><path fill="currentColor" d="M0 0 C1.28 -0.01 2.55 -0.02 3.87 -0.03 C5.28 -0.02 6.68 -0.01 8.09 -0 C9.6 -0.01 11.1 -0.02 12.6 -0.02 C16.73 -0.04 20.85 -0.03 24.98 -0.02 C29.43 -0.01 33.88 -0.02 38.33 -0.04 C47.04 -0.05 55.76 -0.05 64.47 -0.04 C71.56 -0.03 78.64 -0.03 85.72 -0.03 C86.73 -0.03 87.74 -0.03 88.78 -0.03 C90.82 -0.04 92.87 -0.04 94.92 -0.04 C114.12 -0.05 133.32 -0.04 152.52 -0.01 C169 0 185.47 0 201.95 -0.02 C221.08 -0.04 240.21 -0.05 259.35 -0.04 C261.38 -0.03 263.42 -0.03 265.46 -0.03 C266.97 -0.03 266.97 -0.03 268.5 -0.03 C275.58 -0.03 282.66 -0.03 289.73 -0.04 C298.35 -0.05 306.97 -0.05 315.6 -0.03 C320 -0.02 324.39 -0.01 328.79 -0.03 C332.82 -0.04 336.85 -0.03 340.87 -0.01 C342.33 -0.01 343.79 -0.01 345.25 -0.02 C347.23 -0.03 349.21 -0.02 351.19 0 C352.29 0 353.39 0 354.52 0 C359.47 0.81 362.58 3.43 365.97 7 C368.37 12.17 368.35 16.9 367.59 22.5 C365.28 27.48 362.3 29.79 357.59 32.5 C354.52 33 354.52 33 351.19 33.01 C349.91 33.02 348.64 33.03 347.32 33.04 C345.91 33.03 344.5 33.02 343.09 33.01 C341.59 33.02 340.09 33.02 338.59 33.03 C334.46 33.05 330.34 33.04 326.21 33.03 C321.76 33.02 317.31 33.03 312.86 33.04 C304.15 33.06 295.43 33.06 286.71 33.04 C279.63 33.04 272.55 33.03 265.46 33.04 C264.46 33.04 263.45 33.04 262.41 33.04 C260.36 33.04 258.32 33.04 256.27 33.04 C237.07 33.06 217.87 33.04 198.67 33.02 C182.19 33 165.71 33.01 149.23 33.02 C130.1 33.05 110.97 33.05 91.84 33.04 C89.8 33.04 87.76 33.04 85.72 33.04 C84.22 33.04 84.22 33.04 82.68 33.04 C75.61 33.03 68.53 33.04 61.46 33.05 C52.83 33.06 44.21 33.06 35.59 33.04 C31.19 33.02 26.79 33.02 22.39 33.03 C18.37 33.05 14.34 33.04 10.31 33.02 C8.86 33.01 7.4 33.02 5.94 33.03 C3.96 33.04 1.98 33.02 0 33.01 C-1.1 33.01 -2.2 33.01 -3.33 33 C-8.28 32.2 -11.39 29.57 -14.78 26 C-17.18 20.84 -17.16 16.1 -16.41 10.5 C-13.13 3.44 -7.73 0 0 0 Z " transform="translate(80.40625,79.49663543701172)"/><path fill="currentColor" d="M0 0 C1.64 -0.01 1.64 -0.01 3.32 -0.02 C6.99 -0.03 10.66 -0.02 14.33 -0.01 C16.96 -0.02 19.6 -0.02 22.23 -0.03 C28.63 -0.05 35.04 -0.04 41.44 -0.03 C46.65 -0.02 51.86 -0.02 57.06 -0.03 C57.81 -0.03 58.55 -0.03 59.31 -0.03 C60.82 -0.03 62.32 -0.03 63.83 -0.03 C77.95 -0.04 92.07 -0.03 106.18 -0.01 C118.3 0.01 130.41 0 142.52 -0.01 C156.59 -0.03 170.66 -0.04 184.72 -0.03 C186.22 -0.03 187.72 -0.03 189.22 -0.03 C190.33 -0.03 190.33 -0.03 191.46 -0.03 C196.66 -0.02 201.86 -0.03 207.06 -0.04 C214.06 -0.05 221.06 -0.04 228.06 -0.02 C230.63 -0.01 233.2 -0.01 235.77 -0.02 C239.28 -0.03 242.78 -0.02 246.29 0 C247.31 -0.01 248.33 -0.02 249.38 -0.03 C255.16 0.04 258.59 0.59 263.14 4.51 C266.77 8.33 267.45 11.39 267.64 16.51 C267.45 21.63 266.77 24.69 263.14 28.51 C257.71 33.18 253.12 33.08 246.29 33.02 C245.19 33.02 244.1 33.03 242.97 33.03 C239.3 33.05 235.63 33.04 231.96 33.03 C229.33 33.03 226.69 33.04 224.06 33.05 C217.66 33.06 211.25 33.06 204.84 33.05 C199.64 33.04 194.43 33.04 189.22 33.04 C188.48 33.04 187.74 33.04 186.98 33.05 C185.47 33.05 183.97 33.05 182.46 33.05 C168.34 33.06 154.22 33.05 140.11 33.03 C127.99 33.01 115.88 33.01 103.77 33.03 C89.7 33.05 75.63 33.06 61.57 33.05 C60.07 33.05 58.57 33.04 57.06 33.04 C55.96 33.04 55.96 33.04 54.83 33.04 C49.63 33.04 44.43 33.04 39.23 33.05 C32.23 33.07 25.23 33.06 18.23 33.03 C15.66 33.03 13.09 33.03 10.52 33.04 C7.01 33.05 3.51 33.04 0 33.02 C-1.02 33.02 -2.04 33.03 -3.09 33.04 C-8.87 32.98 -12.3 32.42 -16.86 28.51 C-20.48 24.69 -21.17 21.63 -21.36 16.51 C-21.17 11.39 -20.48 8.33 -16.86 4.51 C-11.42 -0.16 -6.83 -0.06 0 0 Z " transform="translate(132.85546875,31.4920654296875)"/></svg>',
  cuenta: '<svg aria-hidden="true" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><g transform="translate(0,512)scale(0.1,-0.1)" fill="currentColor"><path d="M2366 4679c-141-21-316-83-443-156-517-302-756-900-589-1475 156-536 657-909 1221-911 338-1 640 118 882 347 460 435 534 1140 173 1660-200 288-522 488-864 535-89 13-294 12-380 0zM2248 1910c-757-59-1387-290-1734-635-115-113-156-172-184-264-75-240 93-492 376-565 55-14 255-16 1856-16 1783 0 1794 0 1868 21 97 26 160 61 229 125 131 121 179 282 131 435-28 92-69 151-184 264-324 322-877 539-1576 620-158 19-625 27-782 15z"/></g></svg>',
  midi: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v8M12 5v8M16 5v8M6 13v6M10 13v6M14 13v6M18 13v6"/>'),
  candado: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
};
for (const n of document.querySelectorAll('[data-icono]')) n.innerHTML = ICONOS[n.dataset.icono];
let bloqueado = false;
const TIPOS = ['Comienzo', 'Intro', 'Verso', 'Verso 1', 'Verso 2', 'Verso 3', 'Estrofa', 'Pre-Coro', 'Coro', 'Estribillo', 'Post-Coro', 'Puente',
  'Interludio', 'Instrumental', 'Solo', 'Banda', 'Refrain', 'Vamp', 'Repetir', 'Subir intensidad', 'Baje Intensidad', 'Outro', 'Final'];
const SIGLAS = { 'pre coro': 'PC', 'post coro': 'POC', instrumental: 'INST', interludio: 'INT', salida: 'OUT', outro: 'OUT', final: 'FIN',
  'subir intensidad': 'SI', 'baje intensidad': 'BI', refrain: 'RF', vamp: 'VP', repetir: 'REP' };
const sigla = (nombre) => SIGLAS[plano(nombre)]
  || nombre.split(/[\s-]+/).filter(Boolean).map((p) => (/^\d+$/.test(p) ? p : p[0].toUpperCase())).join('');

const TONALIDADES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const tonalidadSonando = (c) => {
  const m = /^([A-G]b?)(m?)$/.exec(c.tonalidad || '');
  if (!m) return '';
  return TONALIDADES[(TONALIDADES.indexOf(m[1]) + (c.tono || 0) + 120) % 12] + m[2];
};
const urlPortadas = new WeakMap();
const urlPortada = (blob) => {
  if (!urlPortadas.has(blob)) urlPortadas.set(blob, URL.createObjectURL(blob));
  return urlPortadas.get(blob);
};

const motor = CONTROL ? new MotorControl() : new Motor();
motor.proveedorTonos = (cancion, t, semi) => nube.tonoPreparado(cancion, t.id, semi);
const pad = !CONTROL ? crearPad(motor.ctx, motor.fondo) : {   // manejando otro equipo, el pad suena allá
  activa: () => (motor.est.pad ? 0 : null), async poner() { motor.orden('pad', { si: true }); }, parar() { motor.orden('pad', { si: false }); },
  volumen(v) { motor.tocado.set('pad', performance.now()); motor.seguido('pad', () => motor.orden('padVol', { v: aDeslizador(v) })); },
  async guardar() {}, async tocar() {}, modo() {}, fundidos() {}, octava() {}, brillo() {}, graves() {}, medios() {}, agudos() {},
};
let canciones = [];
let actual = null;
let picos = [];

const MAX_SILENCIO = 3 * 3600;          // lo más que puede durar un proyecto MIDI
const guardar = () => actual && datos.guardar(actual);
// Mientras se mueve un fader se guarda una sola vez, al quedarse quieto: guardar en cada paso lo ponía lento.
let porGuardar = null, relojGuardar = 0;
function soltarGuardado() {
  clearTimeout(relojGuardar);
  const c = porGuardar;
  porGuardar = null;
  if (c && (c === actual || canciones.includes(c))) datos.guardar(c).catch(() => {});
}
function guardarPronto() {
  if (CONTROL || !actual) return guardar();       // manejando otro equipo, cada paso se manda al tiro
  if (porGuardar && porGuardar !== actual) soltarGuardado();
  porGuardar = actual;
  clearTimeout(relojGuardar);
  relojGuardar = setTimeout(soltarGuardado, 300);
}
addEventListener('pagehide', soltarGuardado);
document.addEventListener('visibilitychange', () => { if (document.hidden) soltarGuardado(); });

// Historial: deshacer, rehacer y volver a un punto anterior de la canción que se mira.
const historial = crearHistorial({
  leer: (k) => datos.leerAjuste(k),
  escribir: (k, v) => datos.guardarAjuste(k, v),
  alCambiar: (c) => { if (c.id === actual?.id) pintarHistorial(); },
});
datos.alGuardarCancion((c) => historial.anotar(c));
function pintarHistorial() {
  for (const b of document.querySelectorAll('.hDeshacer')) b.disabled = !actual || !historial.puedeDeshacer(actual);
  for (const b of document.querySelectorAll('.hRehacer')) b.disabled = !actual || !historial.puedeRehacer(actual);
}
async function volverA(k) {
  const c = actual;
  if (!c) return;
  const estado = historial.ir(c, k);
  if (!estado) return;
  historial.aplicar(c, estado);
  await datos.guardar(c);
  motor.enCola = null;
  picosGuardados.delete(c.id);
  await elegir(c, { cargar: true });
  pintarHistorial();
}
const deshacer = () => actual && historial.puedeDeshacer(actual) && volverA(historial.lista(actual).findIndex((p) => p.actual) - 1);
const rehacer = () => actual && historial.puedeRehacer(actual) && volverA(historial.lista(actual).findIndex((p) => p.actual) + 1);
function abrirHistorial() {
  if (!actual) return;
  const lista = historial.lista(actual);
  const hora = (t) => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  $('#histLista').replaceChildren(...lista.map((p, k) => el('li', {}, el('button', {
    className: p.actual ? 'tecla activo' : 'tecla',
    onclick: async () => { $('#dHistorial').close(); if (!p.actual) await volverA(k); },
  }, el('b', { textContent: p.actual ? `${p.que}  ✓ (ahora)` : p.que }), el('small', { textContent: hora(p.t) })))).reverse());
  $('#dHistorial').showModal();
}
for (const b of document.querySelectorAll('.hDeshacer')) b.onclick = deshacer;
for (const b of document.querySelectorAll('.hRehacer')) b.onclick = rehacer;
for (const b of document.querySelectorAll('.hLista')) b.onclick = abrirHistorial;
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.shiftKey) { e.preventDefault(); deshacer(); }
  else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); rehacer(); }
});

// Lo que el programa acomoda solo no cuenta como un cambio de la persona (no se le pregunta a la cuenta maestra).
const sinPreguntar = (c, cambiar) => (CONTROL ? cambiar() : proyectos.automatico(c, cambiar));

// ---------- Canciones ----------
// Una sola vez por canción: lo que había quedado en Loop o Fondos pasa a su grupo correcto.
function reagrupar(c, guardar = true) {
  if (c.grupos >= 3) return;
  for (const t of c.tracks) {
    const nuevo = grupoDe(t.name, t.blob.name);
    if (c.grupos !== 2 && (t.ch === 'loop' || (t.ch === 'fondos' && nuevo === 'voces'))) t.ch = nuevo;
    if (t.ch === 'piano' && nuevo === 'teclas') t.ch = 'teclas';   // órganos y keys salen del piano al grupo Teclas
  }
  c.grupos = 3;
  if (guardar) datos.guardar(c);
}
// Barra de avance sobre la línea de tiempo. null la esconde.
const cargas = new Map();   // lo que se está bajando: canción → { hechas, total }
let ultimaCarga = null;   // para escribir, junto a la barra, qué pista y qué paso se está haciendo
function progreso(hechas, total, texto) {
  ultimaCarga = typeof hechas === 'number' && hechas >= 0 && !texto ? { hechas, total } : null;
  if (hechas === -1) return esperando(texto);
  for (const caja of document.querySelectorAll('.carga')) {
    caja.hidden = hechas === null;
    if (hechas === null) continue;
    caja.querySelector('span').textContent = texto || `Cargando pistas ${hechas} de ${total}`;
    caja.querySelector('span').classList.remove('puntitos');
    caja.querySelector('progress').value = total ? hechas / total : 0;
  }
}
setInterval(() => {
  if (!ultimaCarga || !motor.etapa) return;
  for (const caja of document.querySelectorAll('.carga:not([hidden])')) caja.querySelector('span').textContent = `Cargando pistas ${ultimaCarga.hechas} de ${ultimaCarga.total} · ${motor.etapa}`;
}, 600);
// Espera sin avance conocido: el texto al medio, con puntitos y la barra andando.
function esperando(texto) {
  for (const caja of document.querySelectorAll('.carga')) {
    caja.hidden = false;
    const t = caja.querySelector('span');
    t.textContent = texto;
    t.classList.add('puntitos');
    caja.querySelector('progress').removeAttribute('value');
  }
}

// ---------- Mirar una canción mientras suena otra ----------
// `actual` es la que se ve; `motor.cancion`, la que suena. Un toque solo mira (y a los 5 segundos
// sin tocar nada vuelve a la que suena); doble toque la pone a sonar.
const VOLVER_A_LOS = 5000;
let cursor = 0;            // el punto elegido en la que se está mirando
let porCargar = null;      // la que está entrando al motor
let ultimoGesto = 0;
const mirando = () => motor.sonando && !!motor.cancion && !!actual && actual !== motor.cancion;
const aqui = () => (mirando() ? cursor : motor.posicion());
const largo = () => (mirando() ? picosGuardados.get(actual.id)?.dur || 0 : motor.duracion);

async function ver(c) {
  actual = c;
  acomodarCancion(c);
  historial.abrir(c);
  pintarHistorial();
  c.mix = { ...mezclaInicial(), ...c.mix };
  sinPreguntar(c, () => { escalaNueva(c); reagrupar(c); });
  cursor = 0;
  ultimoGesto = performance.now();
  huincha.hasta = 0;
  picos = picosGuardados.get(c.id)?.lista || [];
  progreso(null);
  pintarTodo();
  if (!picos.length && c.tracks.length) {
    const forma = await picosDeCancion(c).catch(() => []);
    if (actual !== c) return;
    picos = forma;
    pintarTodo();
  }
}
const volver = () => { if (actual !== motor.cancion && motor.cancion) { abrirPanel(null); return ver(motor.cancion); } };
for (const gesto of ['pointerdown', 'keydown', 'wheel', 'input']) {
  addEventListener(gesto, () => { ultimoGesto = performance.now(); }, { capture: true, passive: true });
}
setInterval(() => {
  if (!actual || !motor.cancion || actual === motor.cancion || porCargar === actual) return;
  // Si la que sonaba se detuvo o se acabó, la que se está mirando queda lista para tocarse.
  if (!motor.sonando) return elegir(actual);
  if (performance.now() - ultimoGesto < VOLVER_A_LOS) return;
  if (document.querySelector('dialog[open]') || document.activeElement?.matches('input:not([type=range]):not([type=checkbox]), textarea, select')) return;
  volver();
}, 400);

let toque = { id: null, cuando: 0 };
async function tocarTarjeta(c) {
  const doble = toque.id === c.id && performance.now() - toque.cuando < 450;
  toque = { id: doble ? null : c.id, cuando: performance.now() };
  if (c.temporal) return;   // todavía se está preparando
  if (!doble || !c.tracks.length) return elegir(c);
  if (motor.sonando && motor.cancion === c) return;
  await elegir(c, { cargar: true });
  if (motor.cancion === c) motor.reproducir();
}

// `cargar`: la mete al motor aunque haya otra sonando (se corta).
async function elegir(c, { cargar = false } = {}) {
  if (c.fueraSetList) { delete c.fueraSetList; datos.guardar(c).catch(() => {}); }   // vuelve al Set List
  const yaEsta = motor.cancion === c && motor.pistas.map((p) => p.id).join() === c.tracks.map((t) => t.id).join();
  if (!cargar && motor.sonando && motor.cancion && (c !== motor.cancion || yaEsta)) return ver(c);
  actual = c;
  porCargar = c;
  traerMarcas(c);
  c.mix = { ...mezclaInicial(), ...c.mix };   // canciones guardadas antes de existir un canal
  historial.abrir(c);
  pintarHistorial();
  if (c.tono > TONO_MAX) c.tono -= 12;        // +6 y −6 son la misma nota
  sinPreguntar(c, () => reagrupar(c));
  // Regla del sistema: si el audio empieza antes de la primera sección, siempre hay un «Comienzo» en 0.
  if (sinPreguntar(c, () => [escalaNueva(c), asegurarComienzo(c)].some(Boolean))) datos.guardar(c).catch(() => {});
  pintarTodo();
  // La barra solo aparece si la canción todavía no está en memoria.
  const enCurso = motor.enMemoria(c);
  if (c.tracks.length && !enCurso?.lista) progreso(enCurso?.hechas || 0, c.tracks.length);
  else progreso(null);
  picos = picosGuardados.get(c.id)?.lista || [];
  try {
    if (!(await motor.cargar(c, progreso))) return;   // ya se eligió otra: sigue su barra
    // La carga no termina hasta tener dibujada la onda: así, al terminar, todo está listo.
    if (picosGuardados.get(c.id)?.clave !== motor.clave(c)) esperando('Dibujando la onda');
    const forma = await picosDeCancion(c);
    if (actual !== c) return;
    picos = forma;
  } catch (e) {
    registrar('CARGA', e);
    aviso(e?.message?.startsWith('No se pudo preparar') ? e.message : 'No se pudo leer uno de los audios de esta canción', 9000);
  } finally {
    if (porCargar === c) porCargar = null;
  }
  progreso(null);
  pintarTodo();
  precargar();
  if (actual === c) verificarTono(c).catch(() => {});
}

async function nuevaCancion(titulo = `Canción ${canciones.length + 1}`) {
  const c = datos.cancionNueva(titulo, Date.now());
  c.aMano = true;
  canciones.push(c);
  await datos.guardar(c);
  await elegir(c);
}

function vecina(d) {
  const i = canciones.indexOf(actual) + d;
  if (canciones[i]) elegir(canciones[i]);
}

// ---------- Derechos y respaldo ----------
// Antes de cargar cualquier audio, la persona declara que tiene derecho y acepta la copia de respaldo en Keynonia.
// Sin aceptar no se carga nada. La declaración queda en la canción y viaja dentro de su respaldo.
const TEXTO_DERECHOS = 'Declaro tener derecho sobre los audios que subo y acepto que se suba una copia a la base de respaldo de Keynonia.';
let aceptacion = null;
function pedirDerechos() {
  const d = $('#dDerechos'), ok = $('#derechosOk'), si = $('#derechosSi');
  if (d.open) return Promise.resolve(false);
  ok.checked = false; si.disabled = true;
  return new Promise((listo) => {
    let acepto = false;
    ok.onchange = () => { si.disabled = !ok.checked; };
    si.onclick = () => { if (ok.checked) { acepto = true; d.close(); } };
    $('#derechosNo').onclick = () => d.close();
    d.addEventListener('close', () => {
      if (acepto) aceptacion = { en: new Date().toISOString(), texto: TEXTO_DERECHOS, correo: nube.correo() || '' };
      listo(acepto);
    }, { once: true });
    d.showModal();
  });
}
// Los audios solo se muestran cuando su respaldo ya está en Keynonia: se comprimen, se envían y recién entonces se cargan.
// Si el envío falla, no se carga ningún audio.
async function respaldarAntes(c) {
  if (!nube.correo()) throw new Error('entra con tu cuenta (+ → Nube) para cargar audios');
  if (!navigator.onLine) throw new Error('sin internet: los audios se suben a Keynonia antes de cargarse');
  if (motor.sonando) throw new Error('detén la música para cargar audios');
  esperando('Preparando el respaldo');
  try { await respaldarEnKeynonia(c, motor, nube.correo(), () => false, esperando); }
  finally { progreso(null); }
}
// Copia lo hecho en `d` sobre `c`, incluso lo que se quitó.
function aplicar(c, d) {
  for (const k of Object.keys(c)) if (!(k in d)) delete c[k];
  Object.assign(c, d);
}
// Al crear una canción nueva se elige dónde queda guardada.
const dondeGuardar = () => document.querySelector('input[name="guardarEn"]:checked')?.value || 'nube';
async function despuesDeCrear(c, donde) {
  c.guardarEn = donde;
  datos.guardar(c).catch(() => {});
  if (donde === 'nube') return abrirFichaNube('nube');   // la misma ventana de «Guardar en la nube»: carátula, artista y una casilla
  await abrirFicha(c);
  aviso('Guardada solo en este dispositivo: la verás únicamente aquí. Para tener un archivo: ≡ → Configuraciones → Descargar canción', 12000);
}
// La canción queda con su declaración; si se le agregaron audios, hay que respaldarla de nuevo.
function marcarDerechos(c) {
  if (!aceptacion) return;
  c.derechos = aceptacion;
  delete c.respaldoSeguro;
}

// ---------- Pistas ----------
async function agregarPistas(archivos, canal) {
  if (!archivos.length) return false;
  const creada = !actual;
  if (!actual) await nuevaCancion();
  const nuevas = [...archivos].map((f) => ({ id: datos.nuevoId(), ch: canal || grupoDe(f.name), name: f.name, blob: f }));
  const antes = actual.tracks, conAudio = antes.filter((t) => !t.silencio);   // con audios de verdad, el silencio de un proyecto MIDI sobra
  try {
    await respaldarAntes({ ...actual, tracks: [...conAudio, ...nuevas], derechos: aceptacion });
  } catch (e) {
    if (creada) await eliminar(actual, true);
    aviso(`No se cargaron los audios: ${e.message}`, 10000);
    return false;
  }
  if (!actual.tracks.length && !$('#nuevaTono').value) delete actual.tonoAudioOk;
  actual.tracks = [...conAudio, ...nuevas];
  marcarDerechos(actual);
  actual.respaldoSeguro = Date.now();   // ya está en Keynonia
  try {
    await guardar();
  } catch {
    actual.tracks = antes;
    aviso('No hay espacio para guardar esos audios en este equipo', 6000);
    return false;
  }
  await elegir(actual);
  sugerirRespaldo();
  return true;
}

const canalesElegidos = crearSeleccion();
const ORDEN_CANALES = CANALES.map(([id]) => id);
function marcarCanales() {
  for (const n of document.querySelectorAll('[data-canal]')) n.classList.toggle('elegida', canalesElegidos.tiene(n.dataset.canal));
}
// Los faders de los otros canales seleccionados se mueven junto con el que se está arrastrando.
function seguirFaders(origen) {
  for (const n of document.querySelectorAll('[data-canal]')) {
    const id = n.dataset.canal;
    if (id === origen || !canalesElegidos.tiene(id)) continue;
    n.querySelector('.fader').value = aDeslizador(actual.mix[id].vol * (SIEMPRE.has(id) || n.closest('#tiras') ? 1 : motor.nivelMusica()));
  }
}
function canalElegible(nodo, id) {
  nodo.dataset.canal = id;
  nodo.addEventListener('click', (e) => {
    if (e.target.closest('button, input, label, select, .recorrido, .edicion')) return;
    canalesElegidos.clic(id, ORDEN_CANALES, e);
    marcarCanales();
  });
  return nodo;
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { canalesElegidos.limpiar(); marcarCanales(); } });

// Tocar cualquier parte de un canal (fader, M, S, paneo…) lo deja elegido, en azul, para saber que se trabaja en ese.
// Si nadie lo toca, se suelta solo a los 10 segundos.
let relojElegidos = 0;
function repintarElegidos() {
  for (const n of document.querySelectorAll('[data-canal]')) n.classList.toggle('elegida', n.pista ? pistasElegidas.tiene(n.pista) : canalesElegidos.tiene(n.dataset.canal));
}
function soltarElegidosPronto() {
  clearTimeout(relojElegidos);
  relojElegidos = setTimeout(() => { pistasElegidas.limpiar(); canalesElegidos.limpiar(); repintarElegidos(); }, 10000);
}
document.addEventListener('pointerdown', (e) => {
  const n = e.target.closest?.('[data-canal]');
  if (!n || !n.closest('#mezcla, #tiras')) return;
  // El clic en una zona vacía lo maneja la selección de siempre (Ctrl y Shift); lo demás elige solo este canal.
  if (e.target.closest('button, input, label, select, .recorrido, .edicion')) {
    if (n.pista) { if (!pistasElegidas.tiene(n.pista)) { pistasElegidas.limpiar(); pistasElegidas.clic(n.pista, [], {}); } }
    else if (!canalesElegidos.tiene(n.dataset.canal)) { canalesElegidos.limpiar(); canalesElegidos.clic(n.dataset.canal, ORDEN_CANALES, {}); }
    repintarElegidos();
  }
  soltarElegidosPronto();
}, true);
document.addEventListener('input', (e) => { if (e.target.closest?.('[data-canal]')) soltarElegidosPronto(); });

// Todos los faders usan la misma escala. Doble clic: vuelve a 0 dB.
function nuevoFader(ganancia, ariaLabel) {
  const fader = el('input', { type: 'range', className: 'fader', min: 0, max: TOPE, step: 1, ariaLabel });
  fader.value = aDeslizador(ganancia);
  fader.ondblclick = () => { fader.value = CERO; fader.oninput?.(); fader.onchange?.(); };
  return fader;
}

// Al Editar, arriba de cada fader aparece una pantallita con los decibeles: 0.0 en la línea, y sigue al fader.
const textoDb = (v) => {
  const g = aGanancia(Number(v));
  if (g <= 0) return "-∞";
  const db = 20 * Math.log10(g);
  return Math.abs(db) < 0.05 ? "0.0" : (db > 0 ? "+" : "") + db.toFixed(1);
};
function ponerLecturasDb() {
  for (const f of document.querySelectorAll("#mezcla .fader, #canalMaster .fader, #canalPad .fader")) {
    const caja = f.closest(".recorrido");
    if (!caja) continue;
    let lec = caja.querySelector(".dbLectura");
    if (!lec) { lec = document.createElement("output"); lec.className = "dbLectura"; caja.append(lec); }
    const txt = textoDb(f.value);
    if (lec.textContent !== txt) lec.textContent = txt;   // sin escribir de más: el observador no debe dispararse a sí mismo
  }
}
document.addEventListener("input", (e) => {
  if (!e.target.matches?.(".fader")) return;
  const lec = e.target.closest(".recorrido")?.querySelector(".dbLectura");
  if (lec) lec.textContent = textoDb(e.target.value);
});
new MutationObserver((muts) => { if (muts.some((m) => !m.target.closest?.('.dbLectura') && !(m.target.classList?.contains('dbLectura')))) ponerLecturasDb(); }).observe(document.querySelector("#consola"), { childList: true, subtree: true });
document.addEventListener("dblclick", (e) => { if (e.target.matches?.(".fader")) setTimeout(ponerLecturasDb, 0); });
// Las pantallitas de los canales se ven solo mientras se toca o se mueve un fader, y todas a la vez.
{
  let apagar = 0, apretado = false;
  const mostrar = () => { document.querySelector("#consola")?.classList.add("verDb"); clearTimeout(apagar); if (!apretado) apagar = setTimeout(() => document.querySelector("#consola")?.classList.remove("verDb"), 5000); };
  const esFader = (e) => !!e.target.closest?.("#mezcla");   // cualquier parte de la regleta: faders, botones, fondo
  document.addEventListener("pointerdown", (e) => { if (esFader(e)) { apretado = true; mostrar(); } }, true);
  window.addEventListener("pointerup", () => { if (apretado) { apretado = false; mostrar(); } }, true);
  window.addEventListener("pointercancel", () => { apretado = false; mostrar(); }, true);
  document.addEventListener("wheel", (e) => { if (esFader(e)) mostrar(); }, { capture: true, passive: true });
  document.addEventListener("input", (e) => { if (esFader(e)) mostrar(); }, true);
  document.addEventListener("scroll", (e) => { if (e.target.id === "mezcla") mostrar(); }, true);   // al deslizar la regleta de lado
  document.addEventListener("touchmove", (e) => { if (esFader(e)) mostrar(); }, { capture: true, passive: true });
}
ponerLecturasDb();

// Los dos botones de arriba de cada fader: M (silencio) a la izquierda y S (solo) a la derecha.
const botonera = (mute, solo) => el('div', { className: 'botonera' }, mute, solo);

// Paneo y salida de audio: aparecen bajo el nombre al Editar.
function edicion(nombre, { pan, salida, alPanear, alSalir }) {
  const paneo = el('input', { type: 'range', className: 'pan', min: -1, max: 1, step: 0.05, title: 'Paneo (doble clic: centro)', ariaLabel: `Paneo ${nombre}` });
  paneo.value = pan;
  pintarPaneo(paneo);
  paneo.oninput = () => { pintarPaneo(paneo); alPanear(Number(paneo.value)); };
  paneo.onchange = () => { guardar(); pintarPistas(); daw?.pintar(); };
  paneo.ondblclick = () => { paneo.value = 0; paneo.oninput(); paneo.onchange(); };
  const sale = el('select', { title: 'Por dónde sale', ariaLabel: `Salida de ${nombre}` },
    ...opcionesSalida(motor.salidas, motor.salidaMaster).map(([v, texto]) => el('option', { value: v, textContent: texto.replace(' estéreo', '').replace('Solo ', '') })));
  if (salida === null) sale.append(el('option', { value: '*', textContent: 'Varias', disabled: true }));
  else if (salida && ![...sale.options].some((o) => o.value === salida)) sale.append(el('option', { value: salida, textContent: `⚠ ${salida.slice(1)}` }));
  sale.value = salida ?? '*';
  sale.onchange = () => { alSalir(sale.value); motor.aplicarMezcla(); guardar(); daw?.pintar(); };
  return el('div', { className: 'edicion' }, el('div', { className: 'paneo' }, el('small', { textContent: 'L' }), paneo, el('small', { textContent: 'R' })), sale);
}

// Tiras del panel Pistas: aquí están silencio, grupos, paneo y archivos de cada canal.
function controles(id, nombre) {
  const m = actual?.mix[id] || { vol: 1, mute: false, solo: false, pan: 0 };
  // Si el canal está seleccionado, el cambio va a todos los seleccionados.
  const cambiar = (k, v) => {
    if (!actual) return;
    for (const x of canalesElegidos.objetivos(id)) actual.mix[x][k] = v;
    if (k === 'vol') seguirFaders(id);
    motor.aplicarMezcla();
    if (k === 'vol' || k === 'pan') guardarPronto(); else guardar();
  };
  const boton = (k, letra, titulo, clase = '', icono = '') => {
    const b = el('button', {
      textContent: letra, title: titulo, ariaLabel: `${titulo} ${nombre}`, className: `${clase} ${m[k] ? 'activo' : ''}`,
      onclick: () => { cambiar(k, !m[k]); pintarMezcla(); pintarPistas(); },
    });
    if (icono) b.innerHTML = ICONOS[icono];   // los grupos llevan el mismo dibujo que sus botones de afuera
    return b;
  };
  const fader = nuevoFader(m.vol, `Volumen ${nombre}`);
  fader.oninput = () => cambiar('vol', aGanancia(Number(fader.value)));
  fader.onchange = () => { pintarMezcla(); pintarPistas(); };
  return { m, cambiar, boton, fader: el('div', { className: 'recorrido' }, fader) };
}

function pintarPistas() {
  $('#tiras').replaceChildren(...CANALES.map(([id, nombre]) => {
    const { m, cambiar, boton, fader } = controles(id, nombre);
    const pan = el('input', { type: 'range', className: 'pan', min: -1, max: 1, step: 0.1, title: 'Izquierda / derecha (doble clic: centro)', ariaLabel: `Paneo ${nombre}` });
    pan.value = m.pan;
    pintarPaneo(pan);
    pan.oninput = () => { cambiar('pan', Number(pan.value)); for (const x of $('#tiras').querySelectorAll('.pan')) pintarPaneo(x); };
    pan.ondblclick = () => { pan.value = 0; pan.oninput(); };
    const archivos = (actual?.tracks || []).filter((t) => t.ch === id).map((t) => Object.assign(el('div', { className: 'archivo' },
      el('span', { className: 'asaPista', role: 'button', ariaLabel: `Mover ${t.name}`, title: 'Arrastrar a otro lugar o grupo', textContent: '⠿', onpointerdown: (e) => arrastrarPista(e, t) }),
      el('span', { textContent: t.name, title: t.name }),
      el('button', { textContent: '✕', ariaLabel: `Quitar ${t.name}`, onclick: async () => {
        actual.tracks = actual.tracks.filter((x) => x !== t);
        await guardar();
        elegir(actual);
      } })), { pista: t }));
    const entrada = el('input', { type: 'file', accept: 'audio/*', multiple: true, hidden: true });
    entrada.onchange = async () => {
      const f = [...entrada.files];
      entrada.value = '';
      if (f.length && await pedirDerechos()) agregarPistas(f, id);
    };
    const tira = el('div', { className: 'tira' }, el('span', { textContent: nombre }), fader,
      el('div', { className: 'botones' }, boton('mute', 'M', 'Silenciar'), boton('solo', 'S', 'Solo'), boton('o', '1', 'Grupo 1', '', 'grupo1'), boton('b', '2', 'Grupo 2', '', 'grupo2')),
      pan, ...archivos, el('label', { className: 'tecla' }, 'Subir', entrada));
    tira.dataset.grupo = id;
    return canalElegible(tira, id);
  }));
  marcarCanales();
}

// Arrastrar una pista desde ⠿: cambia su lugar dentro del grupo o la lleva a otro grupo. Queda guardado.
function arrastrarPista(e, t) {
  if (e.button || document.querySelector('.archivo.vuela')) return;
  e.preventDefault();
  e.stopPropagation();
  const caja = $('#tiras');
  const fila = e.currentTarget.closest('.archivo');
  const r = fila.getBoundingClientRect();
  const dx = e.clientX - r.left, dy = e.clientY - r.top;
  const copia = fila.cloneNode(true);
  copia.classList.add('vuela');
  copia.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px`;
  document.body.append(copia);
  fila.classList.add('hueco2');
  const panel = caja.closest('.panel') || caja;
  let destino = null;
  const mover = (ev) => {
    copia.style.left = `${ev.clientX - dx}px`;
    copia.style.top = `${ev.clientY - dy}px`;
    const pb = panel.getBoundingClientRect();
    if (ev.clientY > pb.bottom - 50) panel.scrollTop += 14;
    if (ev.clientY < pb.top + 50) panel.scrollTop -= 14;
    if (ev.clientX > pb.right - 50) panel.scrollLeft += 14;
    if (ev.clientX < pb.left + 50) panel.scrollLeft -= 14;
    if (!fila.isConnected) return;
    const tira = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('#tiras .tira');
    if (!tira) return;
    destino?.classList.remove('destino');
    destino = tira;
    tira.classList.add('destino');
    const filas = [...tira.querySelectorAll('.archivo')].filter((f) => f !== fila);
    const siguiente = filas.find((f) => ev.clientY < f.getBoundingClientRect().top + f.offsetHeight / 2);
    const ancla = siguiente || tira.querySelector('label.tecla');
    if (fila.parentElement === tira && fila.nextElementSibling === ancla) return;
    const antes = new Map([...caja.querySelectorAll('.archivo')].map((f) => [f, f.getBoundingClientRect().top]));
    tira.insertBefore(fila, ancla);
    for (const [f, arriba] of antes) {   // las demás filas se corren con una pequeña animación
      if (f === fila) continue;
      f.getAnimations().forEach((a) => a.cancel());
      const salto = arriba - f.getBoundingClientRect().top;
      if (salto) f.animate([{ transform: `translateY(${salto}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
    }
  };
  const soltar = async () => {
    window.removeEventListener('pointermove', mover);
    window.removeEventListener('pointerup', soltar);
    window.removeEventListener('pointercancel', soltar);
    destino?.classList.remove('destino');
    if (fila.isConnected) {
      const fin = fila.getBoundingClientRect();
      copia.classList.add('aterriza');
      copia.style.left = `${fin.left}px`;
      copia.style.top = `${fin.top}px`;
      await new Promise((listo) => setTimeout(listo, 170));
    }
    copia.remove();
    fila.classList.remove('hueco2');
    if (!fila.isConnected) return;
    const nuevas = [];
    for (const tira of caja.querySelectorAll('.tira')) {
      for (const f of tira.querySelectorAll('.archivo')) if (f.pista) nuevas.push([f.pista, tira.dataset.grupo]);
    }
    const igual = nuevas.length === actual.tracks.length && nuevas.every(([x, g], i) => x === actual.tracks[i] && x.ch === g);
    if (igual) return;
    const cambioGrupo = nuevas.some(([x, g]) => x.ch !== g);
    if (cambioGrupo && motor.sonando && motor.cancion === actual) {
      aviso('Pausa la canción para llevar una pista a otro grupo', 4000);
      pintarPistas();
      return;
    }
    for (const [x, g] of nuevas) x.ch = g;
    actual.tracks = nuevas.map(([x]) => x);
    await guardar();
    if (cambioGrupo) await elegir(actual); else { pintarMezcla(); pintarPistas(); }
  };
  window.addEventListener('pointermove', mover);
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
}

// ---------- Mezcla ----------
// Por defecto un fader por pista; con el botón Grupos, un fader por grupo.
let verGrupos = false;
let nivelPintado = null;
let mezclaDe = null;
const pistasElegidas = crearSeleccion();

// Los tres puntitos del clic (solo al editar): abren las opciones de ritmo.
function puntosRitmo() {
  return el('button', { className: 'puntosRitmo', textContent: '⋮', title: 'Ritmo del clic', ariaLabel: 'Ritmo del clic', onclick: (e) => { e.stopPropagation(); abrirRitmo(e.currentTarget); } });
}
// Los tres puntitos de la guía (solo al editar): abren las opciones de conteo.
function puntosConteo() {
  return el('button', { className: 'puntosRitmo', textContent: '⋮', title: 'Conteo de la guía', ariaLabel: 'Conteo de la guía', onclick: (e) => { e.stopPropagation(); abrirConteo(e.currentTarget); } });
}
// Las listas de compás (ajustes, ficha y envío) ofrecen todos los compases: número y figura.
for (const s of ['#compas', '#nCompas', '#eCompas']) $(s).replaceChildren(...COMPASES.map((t) => new Option(t, t)));
function ponerCompas(sel, c) {
  const t = textoCompas(c), lista = $(sel);
  if (![...lista.options].some((o) => o.value === t)) lista.add(new Option(t, t));
  lista.value = t;
}

function abrirRitmo(ancla) {
  if (!actual) return;
  // Todo el dato en una sola línea, en gris: BPM · compás · nota original
  $('#ritmoInfo').textContent = [`${textoBpm(bpmVivo())} BPM`, compasAqui(), actual.tonalidad && `Original ${actual.tonalidad}`].filter(Boolean).join(' · ');
  const ahora = ritmoDe(actual);
  abrirOpciones(ancla, 'Ritmo click', ritmosDe(actual.compas || 4).map((n) => ({
    texto: n === 1 ? 'Automático' : `${n} pulsos`,
    puesto: n === ahora,
    alElegir: () => { if (n === 1) delete actual.ritmo; else actual.ritmo = n; },
  })));
}
// Ritmo del clic solo de un cambio de compás: rige desde esa marca hasta la siguiente. «Automático» = el de la canción.
function abrirRitmoCompas(m, ancla) {
  if (!actual) return;
  $('#ritmoInfo').textContent = `Compás ${m.num}/${m.den} · hasta el cambio siguiente`;
  const ahora = ritmosDe(m.num).includes(m.ritmo) ? m.ritmo : 1;
  abrirOpciones(ancla, 'Ritmo click', ritmosDe(m.num).map((n) => ({
    texto: n === 1 ? 'Automático' : `${n} pulsos`,
    puesto: n === ahora,
    alElegir: () => { if (n === 1) delete m.ritmo; else m.ritmo = n; compasCues?.reconstruir(); },
  })));
}
function abrirConteo(ancla) {
  if (!actual) return;
  const cada = actual.conteo === 'cada';
  abrirOpciones(ancla, 'Conteo', [
    { texto: 'Solo al inicio', puesto: !cada, alElegir: () => { delete actual.conteo; } },
    { texto: 'Antes de cada sección', puesto: cada, alElegir: () => { actual.conteo = 'cada'; } },
  ]);
}
function abrirOpciones(ancla, titulo, opciones) {
  const menu = $('#popRitmo');
  $('#ritmoTitulo').textContent = titulo;
  $('#ritmoOpciones').replaceChildren(...opciones.map((o) => el('button', {
    className: 'tecla',
    onclick: () => { o.alElegir(); guardar(); menu.hidePopover(); },
  }, el('span', { textContent: o.texto }), el('span', { className: o.puesto ? 'ticket puesto' : 'ticket', textContent: '✓' }))));
  menu.showPopover();
  const r = ancla.getBoundingClientRect();
  menu.style.left = `${Math.max(8, Math.min(r.right + 8, window.innerWidth - menu.offsetWidth - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(r.top, window.innerHeight - menu.offsetHeight - 8))}px`;
}

// La casilla del metrónomo (o de la guía propia); al editar lleva encima el círculo con los tres puntitos.
function casillaClic(id = 'click') {
  const casilla = casillaMetronomo(id);
  return editor ? el('span', { className: 'casillaClic' }, id === 'guia' ? puntosConteo() : puntosRitmo(), casilla) : casilla;
}

function casillaMetronomo(id = 'click') {
  const guia = id === 'guia';
  const nombre = guia ? 'Guía propia' : 'Metrónomo';
  const metro = el('input', { type: 'checkbox', checked: !!actual?.[guia ? 'guiaGen' : 'clickGen'], title: nombre, ariaLabel: nombre });
  metro.onchange = () => metronomo(metro.checked, guia ? 'guiaGen' : 'clickGen');
  return metro;
}

// Si todas las pistas del grupo están calladas una por una, su M también se ve roja y las vuelve a abrir.
function muteDeGrupo(id, nombre, boton) {
  const suyas = actual?.tracks.filter((t) => t.ch === id) || [];
  const b = boton('mute', 'M', 'Silenciar', 'mute');
  if (!actual?.mix[id].mute && suyas.length && suyas.every((t) => t.mute)) {
    b.classList.add('activo');
    b.onclick = () => { for (const t of suyas) t.mute = false; motor.aplicarMezcla(); guardar(); pintarMezcla(); daw?.pintar(); };
  }
  return b;
}

function tiraDeGrupo([id, nombre]) {
  const { m, cambiar, boton, fader } = controles(id, nombre);
  const hay = actual?.tracks.some((t) => t.ch === id) || (id === 'click' && actual?.clickGen) || (id === 'guia' && actual?.guiaGen);
  const etiqueta = el('span', { className: 'nombre', textContent: nombreVisible({ ch: id, name: nombre }) });
  if (id === 'click' || id === 'guia') etiqueta.append(casillaClic(id));
  const canal = el('div', { className: hay ? 'canal' : 'canal vacio' }, botonera(muteDeGrupo(id, nombre, boton), boton('solo', 'S', 'Solo', 'solo')), fader, etiqueta);
  if (editor && actual) {
    const suyas = actual.tracks.filter((t) => t.ch === id);
    const salidas = new Set(suyas.map((t) => t.salida || ''));
    if (id === 'click' && actual.clickGen) salidas.add(actual.salidaClick || '');
    if (id === 'guia' && actual.guiaGen) salidas.add(actual.salidaGuia || '');
    canal.append(edicion(nombre, {
      pan: m.pan,
      salida: salidas.size > 1 ? null : [...salidas][0] ?? '',
      alPanear: (v) => cambiar('pan', v),
      alSalir: (v) => {
        for (const x of canalesElegidos.objetivos(id)) {
          for (const t of actual.tracks) if (t.ch === x) t.salida = v;
          if (x === 'click') actual.salidaClick = v;
          if (x === 'guia') actual.salidaGuia = v;
        }
        pintarMezcla();
        salidaParaTodas([...canalesElegidos.objetivos(id)], v);
      },
    }));
  }
  canal.style.setProperty('--c', COLOR_CANAL[id]);
  return canalElegible(canal, id);
}

// Una pista que no suena (silenciada, o fuera de un solo) se ve apagada.
function apagada(t) {
  const m = actual.mix[t.ch];
  const grupoSolo = Object.values(actual.mix).some((x) => x.solo);
  return m.mute || t.mute || (grupoSolo && !m.solo) || (actual.tracks.some((x) => x.solo) && !t.solo);
}

function tiraDePista(t, orden) {
  const nombre = nombreVisible(t).replace(/^\d+\s*-\s*/, '').replace(/\.(wav|mp3|m4a|ogg|flac|aiff?)$/i, '');
  const cambiar = (k, v) => {
    for (const p of pistasElegidas.objetivos(t)) p[k] = v;
    motor.aplicarMezcla();
    if (k === 'vol' || k === 'pan') guardarPronto(); else guardar();
  };
  const grupo = actual.mix[t.ch];
  const muda = !!(t.mute || grupo.mute);
  const mute = el('button', { textContent: 'M', title: 'Silenciar', className: muda ? 'mute activo' : 'mute', ariaLabel: `Silenciar ${nombre}`,
    onclick: () => {
      // Si estaba callada por su grupo, se abre solo esta: las otras del grupo siguen calladas.
      if (muda && grupo.mute) {
        for (const x of actual.tracks) if (x.ch === t.ch) x.mute = true;
        grupo.mute = false;
      }
      cambiar('mute', !muda);
      pintarMezcla(); pintarPistas(); daw?.pintar();
    } });
  const solo = el('button', { textContent: 'S', title: 'Solo', className: t.solo ? 'solo activo' : 'solo', ariaLabel: `Solo ${nombre}`,
    onclick: () => { cambiar('solo', !t.solo); pintarMezcla(); daw?.pintar(); } });
  const fader = nuevoFader(t.vol ?? 1, `Volumen ${nombre}`);
  fader.oninput = () => {
    cambiar('vol', aGanancia(Number(fader.value)));
    for (const n of $('#mezcla').children) {
      const otra = n.pista;
      if (otra && otra !== t && pistasElegidas.tiene(t) && pistasElegidas.tiene(otra)) n.querySelector('.fader').value = fader.value;
    }
  };
  fader.onchange = () => daw?.pintar();
  const etiqueta = el('span', { className: 'nombre', textContent: nombre, title: nombre });
  if (t === orden.find((x) => x.ch === 'click')) etiqueta.prepend(casillaClic());
  if (t === orden.find((x) => x.ch === 'guia')) etiqueta.prepend(casillaClic('guia'));
  const canal = el('div', { className: apagada(t) ? 'canal apagada' : 'canal' }, botonera(mute, solo), el('div', { className: 'recorrido' }, fader), etiqueta);
  if (editor) {
    const corrido = () => actual.mix[t.ch].pan;
    canal.append(edicion(nombre, {
      pan: Math.max(-1, Math.min(1, corrido() + (t.pan || 0))),
      salida: t.salida || '',
      alPanear: (v) => cambiar('pan', v - corrido()),
      alSalir: (v) => {
        const objetivos = [...pistasElegidas.objetivos(t)];
        for (const p of objetivos) p.salida = v;
        pintarMezcla();
        // Pista de clic o de guía: se pregunta si esa salida vale para todas las canciones.
        salidaParaTodas(objetivos.map((p) => p.ch), v);
      },
    }));
  }
  canal.style.setProperty('--c', colorPista(t));
  canal.pista = t;
  canal.dataset.canal = t.ch;
  canal.classList.toggle('elegida', pistasElegidas.tiene(t));
  canal.addEventListener('click', (e) => {
    if (e.target.closest('button, input, label, select, .recorrido, .edicion')) return;
    pistasElegidas.clic(t, orden, e);
    for (const n of $('#mezcla').children) n.classList.toggle('elegida', !!n.pista && pistasElegidas.tiene(n.pista));
  });
  return canal;
}

// Salida del Master en el Set List (solo al Editar): por dónde sale todo lo que no tiene salida propia.
function pintarSalidaMaster() {
  const sale = $('#salidaMaster');
  sale.replaceChildren(...opcionesSalidaMaster(motor.salidas).map(([v, texto]) => el('option', { value: v, textContent: texto.replace(' estéreo', '').replace('Solo ', '') })));
  sale.value = [...sale.options].some((o) => o.value === motor.salidaMaster) ? motor.salidaMaster : '';
}
$('#salidaMaster').onchange = (e) => {
  motor.lados = { l: 1, r: 1 };
  motor.elegirSalidaMaster(e.target.value);
  motor.aplicarLados();
  pintarMezcla();
  daw?.pintar();
};
// Clic o guía: se pregunta si esa salida vale para todas las canciones. La pregunta sale al instante, sin esperar al disco
// (antes esperaba a leer todas las canciones guardadas y, con el equipo ocupado, aparecía mucho después y repetida). Nunca hay dos.
let preguntaSalida = null;
function salidaParaTodas(tipos, valor) {
  if (CONTROL) return;
  tipos = [...new Set([tipos].flat())].filter((x) => x === 'click' || x === 'guia');
  if (!tipos.length) return;
  preguntaSalida?.close();
  const nombre = tipos.map((x) => (x === 'click' ? 'los clics' : 'las guías')).join(' y ');
  const Nombre = nombre[0].toUpperCase() + nombre.slice(1);
  const texto = (opcionesSalida(motor.salidas).find(([v]) => v === valor) || [valor, valor])[1];
  const poner = (c) => {
    acomodarCancion(c);
    for (const t of c.tracks || []) if (tipos.includes(t.ch)) t.salida = valor;
    if (tipos.includes('click')) c.salidaClick = valor;
    if (tipos.includes('guia')) c.salidaGuia = valor;
  };
  const aplicar = async () => {
    d.close();
    if (interfaz) for (const x of tipos) interfaces.poner(interfaz, x, valor);   // y las canciones que se agreguen después
    const vivas = [...new Set([...canciones, actual, motor.cancion])].filter(Boolean);
    vivas.forEach(poner);                 // las del Set List cambian al tiro
    motor.aplicarMezcla();
    pintarMezcla();
    daw?.pintar();
    aviso(`${Nombre} de todas las canciones salen por «${texto}»`, 5000);
    for (const c of vivas) await datos.guardar(c).catch(() => {});
    for (const c of await datos.todas().catch(() => [])) {      // y las que no están en el Set List, por detrás
      if (vivas.some((x) => x.id === c.id) || canciones.some((x) => x.id === c.id)) continue;
      poner(c);
      await datos.guardar(c).catch(() => {});
    }
  };
  const d = dialogoRep(`¿Aplicar esta salida a ${tipos.length > 1 ? 'todos los clics y las guías' : tipos[0] === 'click' ? 'todos los clics' : 'todas las guías'}?`,
    el('p', { textContent: `${Nombre} de todas las canciones saldrían por «${texto}».` }),
    el('button', { className: 'tecla activo', type: 'button', textContent: 'Sí, en todas las canciones', onclick: aplicar }),
    el('button', { className: 'tecla', type: 'button', textContent: 'Solo esta canción', onclick: () => d.close() }));
  d.classList.add('grande');
  preguntaSalida = d;
  d.addEventListener('close', () => { if (preguntaSalida === d) preguntaSalida = null; });
}
function pintarMezcla() {
  pintarSalidaMaster();
  const caja = $('#mezcla');
  if (mezclaDe !== actual) pistasElegidas.limpiar();
  const corrido = mezclaDe === actual ? caja.scrollLeft : 0;
  mezclaDe = actual;
  $('#consola').classList.toggle('editando', editor && !!actual);
  caja.classList.toggle('porPista', !verGrupos);
  if (actual && !actual.tracks.length && !actual.clickGen && !actual.guiaGen) {
    const cancion = actual;
    const boton = el('button', { className: 'subirAqui', onclick: () => pedirAudios(cancion) });
    boton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg><span>Subir archivo</span>';
    caja.replaceChildren(boton);
  } else if (verGrupos || !actual) {
    // El grupo "Otros" solo aparece si tiene algo.
    caja.replaceChildren(...CANALES.filter(([id]) => id !== 'otros' || actual?.tracks.some((t) => t.ch === id)).map(tiraDeGrupo));
    marcarCanales();
  } else {
    // Click y guía primero; después los instrumentos, juntos por grupo.
    const orden = ordenarPistas(actual.tracks);
    const tiras = orden.map((t) => tiraDePista(t, orden));
    // Sin pista de click queda el metrónomo propio, siempre de los primeros.
    if (!orden.some((t) => t.ch === 'click')) tiras.unshift(tiraDeGrupo(CANALES[0]));
    // Lo mismo con la guía: sin pista de guía queda la guía propia, justo después del click.
    if (!orden.some((t) => t.ch === 'guia')) tiras.splice(Math.max(1, orden.filter((t) => t.ch === 'click').length), 0, tiraDeGrupo(CANALES[1]));
    caja.replaceChildren(...tiras);
  }
  if (editor && actual?.tracks.length) caja.append(cajaAgregar());
  caja.scrollLeft = corrido;
  nivelPintado = null;
}

function cajaAgregar() {
  const pistas = el('button', { className: 'tecla', textContent: 'Agregar pistas', onclick: () => $('#agregarArchivos').click() });
  const ableton = el('button', { className: 'tecla', textContent: 'Reemplazar desde Ableton', onclick: () => {
    destino = actual;
    reemplazoDe = actual;
    $('#nuevaAbleton').onclick();
  } });
  return el('div', { className: 'agregaPistas' }, pistas, ableton);
}
$('#agregarArchivos').onchange = async (e) => {
  const archivos = [...e.target.files];
  e.target.value = '';
  if (!archivos.length || !(await pedirDerechos())) return;
  await agregarPistas(archivos);
};

$('#mezcla').addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;   // el touchpad hacia el lado ya funciona solo
  e.preventDefault();
  $('#mezcla').scrollLeft += e.deltaY * (e.deltaMode === 1 ? 40 : 1);
}, { passive: false });
// Los botones de «solo grupo» solo se ven con «Grupos» encendido: así sobra espacio para lo demás.
function pintarBotonesGrupo() {
  $('#grupoO').hidden = $('#grupoB').hidden = !verGrupos && !esMovil();   // en el celular siempre están
}
$('#bGrupos').onclick = () => {
  verGrupos = !verGrupos;
  $('#bGrupos').classList.toggle('activo', verGrupos);
  if (!verGrupos) for (const g of [...motor.grupos]) motor.alternarGrupo(g);   // al esconderlos, no puede quedar un solo de grupo puesto
  pintarBotonesGrupo();
  pintarMezcla();
};
// Vista móvil: se ve la línea de tiempo o los faders, no los dos. Un solo botón (el primero de la columna) los alterna.
const pantallaMovil = matchMedia('(orientation: landscape) and (max-height: 520px)');
const esMovil = () => pantallaMovil.matches;
function pintarVistaMovil() {
  const faders = document.body.classList.contains('vistaFaders');
  $('#bVistaMovil').innerHTML = faders ? ESPECTRO : FADERS;
  $('#bAjustes').innerHTML = ICONOS.opciones;
  $('#bVistaMovil').classList.toggle('verde', faders);
  $('#bVistaMovil').title = $('#bVistaMovil').ariaLabel = faders ? 'Ver la línea de tiempo' : 'Ver los faders';
}
function aplicarMovil() {
  document.body.classList.toggle('movil', esMovil());
  if (!esMovil()) document.body.classList.remove('vistaFaders');
  pintarVistaMovil();
  pintarBotonesGrupo();
  if (typeof pintarTodo === 'function' && actual) pintarTodo();
}
$('#bVistaMovil').onclick = () => {
  document.body.classList.toggle('vistaFaders');
  pintarVistaMovil();
  pintarMezcla();
};
pantallaMovil.addEventListener('change', aplicarMovil);
aplicarMovil();

// Mueve los faders de la música mientras baja o sube. El volumen guardado de cada uno no cambia.
let grupoPintado = '';
document.addEventListener('km-faders', () => { nivelPintado = null; });   // la automatización terminó de mover los faders: volver a dibujarlos
function pintarNivel() {
  const nivel = motor.nivelMusica();
  const boton = $('#bFade');
  boton.classList.toggle('activo', motor.musicaAbajo);
  boton.classList.toggle('moviendo', nivel > 0 && nivel < 1);
  if (boton.dataset.abajo !== String(motor.musicaAbajo)) {
    boton.dataset.abajo = motor.musicaAbajo;
    boton.innerHTML = ICONOS[motor.musicaAbajo ? 'subir' : 'bajar'];
    boton.ariaLabel = motor.musicaAbajo ? 'Subir música' : 'Bajar música';
  }
  const firma = motor.firmaGrupo();
  if (nivel === nivelPintado && firma === grupoPintado) return;
  nivelPintado = nivel; grupoPintado = firma;
  for (const canal of $('#mezcla').querySelectorAll('[data-canal], .canal')) {
    const id = canal.dataset.canal;
    if (SIEMPRE.has(id)) continue;
    const fader = canal.querySelector('.fader');
    if (!fader) continue;
    const delGrupo = motor.nivelGrupo(canal.pista ? canal.pista.ch : id);   // el solo de grupo también mueve los faders
    const cuanto = nivel * delGrupo;
    fader.step = cuanto > 0 && cuanto < 1 ? 'any' : 1;      // mientras sube o baja, sin saltos de paso entero
    fader.value = aDeslizador((canal.pista ? canal.pista.vol ?? 1 : actual?.mix[id]?.vol ?? 1) * cuanto);
    canal.classList.toggle('bajado', nivel * delGrupo < 1);
  }
}

// Un fader que se mueve desde otro equipo: las posiciones llegan de a saltos, y aquí avanza parejo de una a otra, un instante atrasado.
const deslizando = new Map();
function deslizar(n, a, { de = Number(n.value), factor = null, alMover = null } = {}) {
  if (!n || n.matches(':active')) return;
  const ahora = performance.now(), v = deslizando.get(n);
  deslizando.set(n, { de: v ? v.x : de, x: v ? v.x : de, a, desde: ahora, dura: Math.max(150, Math.min(400, v ? (ahora - v.desde) * 1.5 : 170)), factor, alMover });
}
function moverDeslizados() {
  const ahora = performance.now();
  for (const [n, d] of deslizando) {
    if (!n.isConnected || n.matches(':active')) { deslizando.delete(n); continue; }
    const k = Math.min(1, (ahora - d.desde) / d.dura);
    d.x = d.de + (d.a - d.de) * k;
    const f = d.factor ? d.factor() : 1;
    n.step = k < 1 ? 'any' : 1;             // con pasos enteros se ve a tirones
    n.value = f === 1 ? d.x : aDeslizador(aGanancia(d.x) * f);
    const lec = n.closest('.recorrido')?.querySelector('.dbLectura');
    if (lec) lec.textContent = textoDb(n.value);
    d.alMover?.(n);
    if (k === 1) deslizando.delete(n);
  }
}
// Todos los faders que muestran el volumen de este canal o pista (Set List y DAW).
function deslizarVolumen(c, o, id, antes, ahora) {
  if (c !== actual) return;
  const de = aDeslizador(antes ?? 1), a = aDeslizador(ahora ?? 1);
  for (const canal of $('#mezcla').children) {
    const n = canal.querySelector('.fader');
    if (!n || (canal.pista ? canal.pista !== o : canal.dataset.canal !== id)) continue;
    const ch = canal.pista ? canal.pista.ch : id;
    deslizar(n, a, { de, factor: SIEMPRE.has(ch) ? null : () => motor.nivelMusica() * motor.nivelGrupo(ch) });
  }
  for (const n of document.querySelectorAll('#tiras [data-canal] .fader')) if (n.closest('[data-canal]').dataset.canal === id) deslizar(n, a, { de });
  for (const n of daw?.nivelesDe(o) || []) deslizar(n, a, { de, alMover: daw.pintarNivel });
}

// La línea blanca dentro de cada fader: cuánto está sonando ese canal ahora. Sube al instante y baja suave.
const retenido = { click: 0, guia: 0 };
function pintarMedidores() {
  const poner = (fader, sonido) => {
    const antes = fader.nivel || 0;
    let ahora = Math.max(aDeslizador(sonido) / TOPE, antes - 0.025);
    if (CONTROL) ahora = Math.min(ahora, antes + 0.08);     // el nivel llega de a saltos desde el otro equipo
    const nivel = ahora < 0.02 ? 0 : Math.round(ahora * 200) / 200;
    if (nivel === antes) return;
    fader.nivel = nivel;
    // El centro de la perilla recorre el alto menos sus 28 px: la línea usa la misma medida que las rayas.
    fader.style.setProperty('--nivel', nivel ? `calc(14px + (100% - 28px) * ${nivel})` : '0%');
  };
  const aqui = !!actual && motor.cancion === actual;
  for (const canal of $('#mezcla').children) {
    const fader = canal.querySelector('.fader');
    if (!fader) continue;
    poner(fader, !aqui ? 0 : canal.pista ? motor.nivelPista(canal.pista.id) : motor.nivelCanal(canal.dataset.canal));
  }
  // Un golpe de clic dura menos que lo que tarda en irse cada estado al celular: se guarda el más alto entre uno y otro.
  if (!CONTROL) for (const k of ['click', 'guia']) retenido[k] = Math.max(retenido[k], pico(motor.canal[k].medidor));
  poner($('#faderPad'), CONTROL ? motor.nivelPad() : pico(pad.medidor));
  poner($('#master'), motor.nivelMaster());
}

function metronomo(activo, clave = 'clickGen') {
  if (!actual) return;
  actual[clave] = activo;
  guardar();
  if (!mirando()) motor.aplicarMezcla();   // la pista de click de la canción se calla (o vuelve) al instante
  if (motor.sonando && !mirando()) motor.ir(motor.posicion() + 0.05);
  pintarTodo();
  pintarMezcla();
}

// ---------- Editar: las secciones se marcan tocando, en orden, mientras suena ----------
let editor = false;
let planInsertar = false;
// Lo que falta por marcar: primero lo agregado aquí y después lo que viene de Keynonia.
const porMarcar = (c) => [...(c?.plan || []).map((p) => ({ nombre: p.name, plan: p })),
  ...pendientes(c, aqui()).map((p) => ({ nombre: p.nombre, k: p.k, kid: p.id }))];

const CAMPOS_EDICION = ['sections', 'plan', 'remix', 'arreglo', 'midi', 'lyrics', 'slides', 'tempos', 'compases'];
let sesionMarcas = null;       // { c, antes, firma }: cómo estaba la canción al empezar a editarla
const firmaMarcas = (c) => JSON.stringify([[...c.sections].sort((a, b) => a.t - b.t).map((x) => [x.name, x.t]), (c.plan || []).map((p) => p.name), c.arreglo || []]);
function vigilarEdicion() {
  const ahora = editor ? actual : null;
  if (sesionMarcas && sesionMarcas.c !== ahora) {
    const e = sesionMarcas;
    sesionMarcas = null;
    if (canciones.includes(e.c) && firmaMarcas(e.c) !== e.firma) preguntarMarcas(e);
  }
  if (ahora && !sesionMarcas) {
    sesionMarcas = { c: ahora, firma: firmaMarcas(ahora), antes: Object.fromEntries(CAMPOS_EDICION.map((k) => [k, structuredClone(ahora[k])])) };
  }
}
function preguntarMarcas(e) {
  const d = $('#dMarcas');
  if (d.open) return;
  $('#marcasCancion').textContent = e.c.titulo;
  d.returnValue = '';
  // Cerrar sin elegir las deja guardadas: nunca se pierde trabajo sin querer.
  d.addEventListener('close', async () => {
    if (d.returnValue !== 'eliminar') return aviso('Marcas guardadas', 2500);
    const otroAudio = JSON.stringify(e.c.arreglo || []) !== JSON.stringify(e.antes.arreglo || []);
    for (const k of CAMPOS_EDICION) if (e.antes[k] === undefined) delete e.c[k]; else e.c[k] = e.antes[k];
    if (otroAudio) { motor.olvidar(e.c.id); picosGuardados.delete(e.c.id); }
    await datos.guardar(e.c);
    if (actual === e.c) { if (otroAudio) await elegir(actual, { cargar: true }); else pintarTodo(); }
    aviso('Se eliminó lo que marcaste; quedó como antes', 3500);
  }, { once: true });
  d.showModal();
}
let slides = null;   // la vista «Proyectero»
let mapaCues = null;
let automat = null;
let compasCues = null;
function pintarEditor() {
  vigilarEdicion();
  if ((!editor || !actual) && mapaCues?.activo()) mapaCues.alternar(false);
  if ((!editor || !actual) && automat?.activo()) automat.alternar(false);
  if ((!editor || !actual) && compasCues?.activo()) compasCues.alternar(false);
  $('#bAuto').hidden = !editor;
  $('#bCompas').hidden = !editor;
  $('#cabezaAviso').classList.toggle('oculto', !!mapaCues?.activo() || !!automat?.activo() || !!compasCues?.activo());
  if (!slides?.abierta()) {
    $('#bEditar').classList.toggle('activo', editor);
    $('#bEditar').textContent = editor ? 'Listo' : 'Editar';
  }
  $('#visor').classList.toggle('editando', editor);
  $('#editor').hidden = $('#editorBarra').hidden = !editor || !actual;
  $('#deshacerRep').hidden = !actual?.arreglo?.length;
  $('#deshacerRep').textContent = actual?.arreglo?.at(-1)?.quitar ? 'Deshacer corte' : 'Deshacer repetición';
  $('#editorListo').classList.remove('avisar');
  if (!editor || !actual) return;
  const sig = porMarcar(actual)[0];
  $('#editorListo').classList.toggle('avisar', !sig && !!actual.sections.length);   // ya no falta ninguna
  $('#cabezaFicha').hidden = $('#marcarYa').hidden = !sig;
  $('#cabezaAviso').hidden = !!sig;
  if (sig) {
    $('#cabeza').style.setProperty('--c', colorDe(sig.nombre));
    $('#cabezaCirculo').textContent = sigla(sig.nombre);
    $('#cabezaNombre').textContent = sig.nombre;
    $('#marcarYa').textContent = `Marcar ${sig.nombre}`;
  } else {
    $('#cabezaAviso').textContent = actual.sections.length ? '' : 'Primero define las secciones ↘';
  }
}

async function marcarYa() {
  if (bloqueado) return aviso('Las secciones están bloqueadas (candado)');
  if (!actual || !largo()) return aviso('Primero sube los audios');
  const sig = porMarcar(actual)[0];
  if (!sig) return;
  const s = { id: datos.nuevoId(), name: sig.nombre, t: imantar(aquiEdicion()) };
  if (sig.plan) actual.plan = actual.plan.filter((p) => p !== sig.plan);
  else Object.assign(s, { k: sig.k, kid: sig.kid });
  actual.sections.push(s);
  asegurarComienzo(actual);
  pintarSecciones();
  await guardar();
}

// Repetir una parte de la canción en otro lugar: el audio se corta en las marcas y el trozo se mete entre medio.
let repetirEn = null;
let ruedaSec = null;
const cerrarBurbujasSecciones = () => { $('#secMenu').hidden = true; $('#secPop').hidden = true; };
// Burbuja pegada a un botón, que cabe entera en la ventana.
function pegarA(nodo, boton, bajo = 10) {
  const b = boton.getBoundingClientRect();
  nodo.hidden = false;
  const ancho = nodo.offsetWidth, alto = nodo.offsetHeight;
  nodo.style.left = `${Math.max(8, Math.min(innerWidth - ancho - 8, b.left + b.width / 2 - ancho / 2))}px`;
  nodo.style.top = `${Math.max(8, Math.min(innerHeight - alto - 8, b.bottom + bajo))}px`;
  nodo.style.setProperty('--flecha', `${Math.max(16, Math.min(ancho - 16, b.left + b.width / 2 - parseFloat(nodo.style.left)))}px`);
}
// «−» al comienzo de la sección: quitar solo la marca, o la marca con su audio.
function abrirMenuQuitar(s, fin, boton) {
  cerrarBurbujasSecciones();
  pegarA($('#secMenu'), boton, 8);
  $('#secQuitar').onclick = () => { cerrarBurbujasSecciones(); quitarSeccion(s); };
  $('#secQuitarAudio').onclick = () => { cerrarBurbujasSecciones(); cortarTrozo(s, s.t, fin); };
}
// «+» al final de la sección: una rueda con las secciones de la canción; la elegida se vuelve a poner aquí, con su audio.
function abrirRepetir(i, boton) {
  if (bloqueado) return aviso('Las secciones están bloqueadas (candado)');
  if (motor.sonando || mirando()) return aviso('Detén la canción para repetir una parte');
  if (!largo()) return aviso('Primero sube los audios');
  const secs = ordenadas();
  repetirEn = secs[i + 1]?.t ?? largo();
  cerrarBurbujasSecciones();
  ruedaSec?.destruir();
  ruedaSec = crearRueda($('#secRueda'), [...secs.map((s) => s.name), 'Una nueva']);
  pegarA($('#secPop'), boton, 12);
  ruedaSec.poner(secs[i].name);
  $('#secPopListo').onclick = () => {
    const j = ruedaSec.indice();
    cerrarBurbujasSecciones();
    if (j >= secs.length) return abrirPlan(true);
    repetirTrozo(secs[j].t, secs[j + 1]?.t ?? largo(), repetirEn);
  };
}
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest('#secMenu, #secPop, .banda .quitar, .banda .mas')) return;
  cerrarBurbujasSecciones();
}, true);
$('#repNueva').onclick = () => { $('#dRepetir').close(); abrirPlan(true); };

async function recargarAudios() {
  motor.olvidar(actual.id);
  picosGuardados.delete(actual.id);
  await guardar();
  await elegir(actual, { cargar: true });
}

async function repetirTrozo(ini, fin, en) {
  const c = actual, L = fin - ini;
  if (!c || L < 0.2) return aviso('Esa parte es muy corta');
  const dentro = (t) => t >= ini - 1e-6 && t < fin - 1e-6;
  const copias = c.sections.filter((x) => dentro(x.t)).map((x) => ({ id: datos.nuevoId(), name: x.name, t: x.t - ini + en }));
  for (const x of c.sections) if (x.t >= en - 1e-6) x.t += L;
  c.sections.push(...copias);
  for (const m of c.midi || []) {
    const nuevas = m.notas.filter((n) => dentro(n.t)).map((n) => ({ ...n, t: n.t - ini + en }));
    for (const n of m.notas) if (n.t >= en - 1e-6) n.t += L;
    m.notas = [...m.notas, ...nuevas].sort((a, b) => a.t - b.t);
  }
  const letras = c.lyrics.filter((x) => x.t !== null && dentro(x.t)).map((x) => ({ ...x, id: datos.nuevoId(), t: x.t - ini + en }));
  for (const x of c.lyrics) if (x.t !== null && x.t >= en - 1e-6) x.t += L;
  c.lyrics.push(...letras);
  alRepetir(c, ini, fin, en);
  if (c.tempos) {
    const r = rejilla(c), alli = r.bpmEn(en);
    const copia = [{ t: en, bpm: r.bpmEn(ini) }, ...c.tempos.filter((x) => x.t > ini + 1e-6 && dentro(x.t)).map((x) => ({ t: x.t - ini + en, bpm: x.bpm }))];
    const resto = c.tempos.map((x) => (x.t >= en - 1e-6 ? { t: x.t + L, bpm: x.bpm } : x));
    c.tempos = [...resto, ...copia, { t: en + L, bpm: alli }].sort((a, b) => a.t - b.t);
  }
  c.arreglo = [...(c.arreglo || []), { en, ini, fin }];
  aviso('Metiendo la parte repetida…', 0);
  await recargarAudios();
  aviso('Listo: la parte quedó repetida', 4000);
}

// «Eliminar sección y audio»: se corta ese pedazo del audio y lo que sigue queda pegado. Se puede deshacer.
async function cortarTrozo(s, ini, fin) {
  const c = actual, L = fin - ini;
  if (!c || L < 0.2) return aviso('Esa parte es muy corta');
  if (motor.sonando || mirando()) return aviso('Detén la canción primero');
  const dentro = (t) => t >= ini - 1e-6 && t < fin - 1e-6;
  const pre = {
    sections: c.sections.map((x) => ({ ...x })), remix: [...(c.remix || [])], lyrics: c.lyrics.map((x) => ({ ...x })), slides: c.slides?.map((x) => ({ ...x })),
    midi: (c.midi || []).map((m) => m.notas.map((n) => ({ ...n }))), tempos: c.tempos?.map((x) => ({ ...x })),
    compases: c.compases?.map((x) => ({ ...x })), fin: c.fin,
  };
  const bpmDespues = c.tempos ? rejilla(c).bpmEn(fin) : null;
  c.sections = c.sections.filter((x) => !dentro(x.t));
  for (const x of c.sections) if (x.t >= fin - 1e-6) x.t -= L;
  c.remix = (c.remix || []).filter((id) => c.sections.some((x) => x.id === id));
  if (motor.repetir && !c.sections.some((x) => x.id === motor.repetir)) motor.repetir = null;
  if (motor.repetirUna && !c.sections.some((x) => x.id === motor.repetirUna)) motor.repetirUna = null;
  for (const m of c.midi || []) {
    m.notas = m.notas.filter((n) => !dentro(n.t));
    for (const n of m.notas) if (n.t >= fin - 1e-6) n.t -= L;
  }
  c.lyrics = c.lyrics.filter((x) => x.t === null || !dentro(x.t));
  for (const x of c.lyrics) if (x.t !== null && x.t >= fin - 1e-6) x.t -= L;
  alCortar(c, ini, fin);
  if (c.tempos) {
    c.tempos = c.tempos.filter((x) => !dentro(x.t)).map((x) => (x.t >= fin - 1e-6 ? { t: x.t - L, bpm: x.bpm } : x));
    if (!c.tempos.some((x) => Math.abs(x.t - ini) < 1e-6)) c.tempos.push({ t: ini, bpm: bpmDespues });
    c.tempos.sort((a, b) => a.t - b.t);
  }
  if (c.compases) {
    c.compases = c.compases.filter((x) => !dentro(x.t)).map((x) => (x.t >= fin - 1e-6 ? { ...x, t: x.t - L } : x));
    if (!c.compases.length) delete c.compases;
  }
  if (c.fin > ini) c.fin = c.fin >= fin ? c.fin - L : ini;
  c.arreglo = [...(c.arreglo || []), { quitar: true, ini, fin, pre }];
  aviso('Quitando esa parte…', 0);
  await recargarAudios();
  aviso('Listo: quitaste la sección y su audio', 4000);
}

async function deshacerRepeticion() {
  const c = actual, op = c?.arreglo?.at(-1);
  if (!op) return;
  if (motor.sonando || mirando()) return aviso('Detén la canción primero');
  if (op.quitar) {   // se vuelve a como estaba antes del corte
    const p = op.pre;
    c.sections = p.sections; c.remix = p.remix; c.lyrics = p.lyrics;
    (c.midi || []).forEach((m, k) => { if (p.midi[k]) m.notas = p.midi[k]; });
    if (p.tempos) c.tempos = p.tempos; else delete c.tempos;
    if (p.compases) c.compases = p.compases; else delete c.compases;
    if (p.fin === undefined) delete c.fin; else c.fin = p.fin;
    if (p.slides) c.slides = p.slides; else delete c.slides;
    c.arreglo = c.arreglo.slice(0, -1);
    if (!c.arreglo.length) delete c.arreglo;
    return recargarAudios();
  }
  const L = op.fin - op.ini, desde = op.en, hasta = op.en + L;
  const dentro = (t) => t >= desde - 1e-6 && t < hasta - 1e-6;
  c.sections = c.sections.filter((x) => !dentro(x.t));
  for (const x of c.sections) if (x.t >= hasta - 1e-6) x.t -= L;
  for (const m of c.midi || []) {
    m.notas = m.notas.filter((n) => !dentro(n.t));
    for (const n of m.notas) if (n.t >= hasta - 1e-6) n.t -= L;
  }
  c.lyrics = c.lyrics.filter((x) => x.t === null || !dentro(x.t));
  for (const x of c.lyrics) if (x.t !== null && x.t >= hasta - 1e-6) x.t -= L;
  alCortar(c, desde, hasta);
  if (c.tempos) c.tempos = c.tempos.filter((x) => !dentro(x.t)).map((x) => (x.t >= hasta - 1e-6 ? { t: x.t - L, bpm: x.bpm } : x));
  c.arreglo = c.arreglo.slice(0, -1);
  if (!c.arreglo.length) delete c.arreglo;
  await recargarAudios();
}
$('#deshacerRep').onclick = deshacerRepeticion;

function abrirPlan(insertar) {
  planInsertar = insertar;
  $('#planTitulo').textContent = insertar ? '¿Qué sección agregas aquí?' : 'Secciones, en orden';
  pintarPlan();
  $('#dPlan').showModal();
}
function pintarPlan() {
  const lista = actual.plan || [];
  $('#planLista').hidden = planInsertar || !lista.length;
  $('#planVacio').hidden = planInsertar || !!lista.length || pendientes(actual).length > 0;
  $('#planKey').hidden = planInsertar || !pendientes(actual).length;
  $('#planKey').textContent = `De Keynonia: ${pendientes(actual).map((p) => p.nombre).join(', ')}`;
  $('#planListo').hidden = $('#planPasos').hidden = planInsertar;
  $('#planSecciones').hidden = planInsertar;        // lo que antes era el botón «Secciones» vive aquí, abajo
  $('#planLista').replaceChildren(...lista.map((p, i) => el('li', {}, el('span', { textContent: p.name }),
    el('button', { className: 'tecla', textContent: '✕', ariaLabel: 'Quitar ' + p.name, onclick: () => { lista.splice(i, 1); pintarPlan(); } }))));
}
function agregarAlPlan(nombre) {
  nombre = nombre.trim();
  if (!nombre || !actual) return;
  const item = { id: datos.nuevoId(), name: nombre };
  actual.plan ||= [];
  if (planInsertar) {
    actual.plan.unshift(item);   // es la siguiente en marcarse
    $('#dPlan').close();
    aviso(`Dale play y marca «${nombre}» donde empieza`, 5000);
  } else {
    actual.plan.push(item);
    pintarPlan();
  }
  $('#planOtro').value = '';
}
$('#planTipos').append(...TIPOS.map((t) => {
  const boton = el('button', { textContent: t, className: 'tecla tipo', onclick: () => agregarAlPlan(t) });
  boton.style.setProperty('--c', colorDe(t));
  return boton;
}));
$('#planAgregar').onclick = () => agregarAlPlan($('#planOtro').value);
$('#planOtro').onkeydown = (e) => { if (e.key === 'Enter') agregarAlPlan($('#planOtro').value); };
$('#planListo').onclick = () => $('#dPlan').close();
$('#dPlan').addEventListener('close', () => { if (actual) { guardar(); pintarSecciones(); } });
$('#bEditar').onclick = () => { if (slides?.abierta()) return slides.editar(); if (editor) return $('#editorListo').click(); editor = true; traerMarcas(actual); pintarSecciones(); pintarMezcla(); };
$('#editorListo').onclick = () => { sesionMarcas = null; editor = false; pintarSecciones(); pintarMezcla(); };
$('#dawSecciones').onclick = () => { if (actual) abrirPlan(false); };
$('#defSecciones').onclick = () => { if (bloqueado) return aviso('Las secciones están bloqueadas (candado)'); abrirPlan(false); };
$('#marcarYa').onclick = marcarYa;

// ---------- Secciones y remix ----------
// Si hay audio antes de la primera sección, ese pedazo queda como «Comienzo»: toca la misma nota (C0) que la Intro.
function asegurarComienzo(c) {
  const reales = c.sections.filter((x) => !esConteo(x.name)).sort((a, b) => a.t - b.t);
  if (!reales.length || reales[0].t < 0.2) return false;
  if (c.sections.some((x) => esConteo(x.name) && x.t < reales[0].t)) return false;
  c.sections.push({ id: datos.nuevoId(), name: 'Comienzo', t: 0 });
  return true;
}

// Imán: una marca cae en la línea más cercana de la rejilla de la onda (compás, pulso o medio pulso).
// Pasos que se ven en la onda: los pulsos, y los medios pulsos cuando hay espacio (mismo criterio que al dibujarlos).
function pasoVisible(r) {
  const pxPulso = ((huincha.porSeg || 0) * 60) / (r.bpmEn(aqui()) || actual.bpm || 120);
  return pxPulso >= 36 ? 0.5 : 1;
}
// La línea más cercana de la rejilla que se ve: compás, pulso o medio pulso.
function lineaCercana(t) {
  const r = rejilla(actual);
  const barra = r.cercaCompas(t), fina = r.cerca(t, pasoVisible(r));
  return Math.abs(barra - t) <= Math.abs(fina - t) ? barra : fina;
}
function imantar(t) {
  const ajustada = lineaCercana(t);
  return Math.max(0, Math.min(ajustada, Math.max(0, largo() - 0.05)));
}

async function marcarSeccion() {
  if (!actual || !largo()) return aviso('Primero sube los audios');
  const t = imantar(aquiEdicion());
  const name = $('#nombreSeccion').value;
  actual.sections.push({ id: datos.nuevoId(), name, t });
  asegurarComienzo(actual);
  pintarSecciones();
  await guardar();
}

function quitarSeccion(s) {
  actual.sections = actual.sections.filter((x) => x !== s);
  actual.remix = actual.remix.filter((id) => id !== s.id);
  if (motor.repetir === s.id) motor.repetir = null;
  if (motor.repetirUna === s.id) motor.repetirUna = null;
  if (!mirando()) motor.enCola = null;
  pintarSecciones();
  guardar();
}

// Ventana de sección del DAW: sirve para crear (en un punto) o para cambiar una que ya existe.
let enEdicion = null;
function abrirSeccion(s) {
  if (bloqueado) return aviso('Las secciones están bloqueadas (candado)');
  enEdicion = s;
  const nueva = !s.id;
  $('#secTitulo').textContent = nueva ? `Nueva sección en ${reloj(s.t)}` : s.name;
  $('#secNombre').value = '';
  $('#secEliminar').hidden = nueva;
  $('#dSeccion').showModal();
}
function ponerNombre(name) {
  const s = enEdicion;
  if (s.id) s.name = name; else actual.sections.push({ id: datos.nuevoId(), name, t: s.t });
  asegurarComienzo(actual);
  $('#dSeccion').close();
  guardar();
  pintarSecciones();
}
$('#secListo').onclick = () => {
  const name = $('#secNombre').value.trim();
  if (name) ponerNombre(name); else $('#dSeccion').close();
};
$('#secNombre').onkeydown = (e) => { if (e.key === 'Enter') $('#secListo').click(); };
$('#secEliminar').onclick = () => { $('#dSeccion').close(); quitarSeccion(enEdicion); };

function pintarSecciones() {
  const secs = [...(actual?.sections || [])].sort((a, b) => a.t - b.t);
  pintarMarcas();
  daw?.pintar();
  $('#marcar').disabled = bloqueado;
  $('#bloqueo').classList.toggle('activo', bloqueado);
  pintarEditor();
  $('#bucle').classList.toggle('activo', !!motor.repetir);
  $('#unaVez').classList.toggle('activo', !!motor.repetirUna);

  $('#listaSecciones').replaceChildren(...secs.map((s) => {
    const nombre = el('input', { value: s.name, className: 'crece', disabled: bloqueado });
    nombre.onchange = () => { s.name = nombre.value.trim() || s.name; guardar(); pintarSecciones(); };
    const bucle = el('button', { className: motor.repetir === s.id ? 'tecla activo' : 'tecla', title: 'Repetir esta sección', ariaLabel: 'Repetir', onclick: () => {
      if (mirando()) return aviso('Esa canción no está sonando');
      motor.repetir = motor.repetir === s.id ? null : s.id;
      pintarSecciones();
    } });
    bucle.innerHTML = ICONOS.bucle;
    const quitar = el('button', { textContent: '✕', className: 'tecla', ariaLabel: 'Quitar', disabled: bloqueado, onclick: () => quitarSeccion(s) });
    return el('li', {}, el('time', { textContent: reloj(s.t) }), nombre, bucle, quitar);
  }));

  // Se tocan mientras suena, en orden: cada una queda donde va la canción.
  $('#pendientes').replaceChildren(...pendientes(actual).map((s) => {
    const boton = el('button', { textContent: `+ ${s.nombre}`, className: 'tecla tipo', disabled: bloqueado, onclick: () => {
      actual.sections.push({ id: datos.nuevoId(), name: s.nombre, t: imantar(aquiEdicion()), k: s.k, kid: s.id });
      asegurarComienzo(actual);
      pintarSecciones();
      guardar();
    } });
    boton.style.setProperty('--c', colorDe(s.nombre));
    return boton;
  }));

  const porId = Object.fromEntries(secs.map((s) => [s.id, s]));
  $('#opcionesRemix').replaceChildren(...secs.map((s) => el('button', {
    textContent: `+ ${s.name}`, className: 'tecla', onclick: () => { actual.remix.push(s.id); guardar(); pintarSecciones(); },
  })));
  $('#listaRemix').replaceChildren(...(actual?.remix || []).map((id, i) => el('button', {
    textContent: porId[id]?.name || '?', className: 'tecla', title: 'Quitar del remix',
    onclick: () => { actual.remix.splice(i, 1); guardar(); pintarSecciones(); },
  })));
}

// ---------- Enlace con Keynonia ----------
let enlazando = null;
let deKeynonia = [];
let sugeridas = [];
async function elegirDeKeynonia(c) {
  if (!nube.correo()) return aviso('Primero entra con tu cuenta: + → Nube', 6000);
  try {
    deKeynonia = await keynonia.canciones();
  } catch (e) {
    return aviso(`No se pudo buscar en Keynonia: ${e.message}`, 6000);
  }
  enlazando = c;
  sugeridas = keynonia.parecidas(deKeynonia, c);
  $('#kBuscar').value = '';
  pintarDeKeynonia();
  $('#dKeynonia').showModal();
}
function pintarDeKeynonia() {
  const buscado = plano($('#kBuscar').value);
  const lista = buscado ? deKeynonia.filter((x) => plano(`${x.titulo} ${x.artista}`).includes(buscado)).slice(0, 30) : sugeridas;
  if (!lista.length) return $('#kLista').replaceChildren(el('p', { textContent: buscado ? 'No está en Keynonia' : 'Escribe el nombre de la canción' }));
  $('#kLista').replaceChildren(...lista.map((x) => {
    const portada = el('img', { alt: '', loading: 'lazy' });
    if (x.portada_url) portada.src = x.portada_url;
    return el('button', { type: 'button', onclick: () => vincular(enlazando, x) }, portada,
      el('b', { textContent: x.titulo }),
      el('span', { textContent: [x.artista, keynonia.tonoDe(x), x.bpm && `${x.bpm} bpm`].filter(Boolean).join(' · ') }));
  }));
}
$('#kBuscar').oninput = pintarDeKeynonia;
$('#kNinguna').onclick = () => $('#dKeynonia').close();
$('#menuKeynonia').onclick = () => { $('#menuCancion').hidePopover(); elegirDeKeynonia(enMenu); };

// La canción queda con los datos de Keynonia. El tempo y la tonalidad de sus audios mandan si ya se sabían.
async function vincular(c, k) {
  $('#dKeynonia').close();
  aviso('Trayendo la canción de Keynonia…', 0);
  let secciones = [];
  let problema = '';
  try {
    secciones = await keynonia.secciones(k.id);
  } catch (e) {
    problema = e.message;
  }
  const delArchivo = delNombre(c.titulo).tono;
  if (!c.tonalidadManual) {
    const tono = delArchivo || keynonia.tonoDe(k);
    if (tono) Object.assign(c, { tonalidad: tono, tonalidadManual: true });
  }
  if (c.bpm === 120 && k.bpm) c.bpm = Number(k.bpm);
  if (c.compas === 4 && !c.compasDen && parseInt(k.compas, 10)) Object.assign(c, datosCompas(k.compas));
  Object.assign(c, { cancion_id: k.id, artista_id: k.artista_id, titulo: k.titulo, artista: k.artista });
  delete c.marcasDe;
  if (secciones.length) c.keynonia = { secciones };
  if (!c.portada && k.portada_url) {
    try {
      const imagen = await (await fetch(k.portada_url)).blob();
      if (/^image\/(jpeg|png|webp)$/.test(imagen.type)) c.portada = imagen;
    } catch { /* sin carátula */ }
  }
  // Las secciones que ya tenía (por ejemplo, de Ableton) no se tocan.
  if (!c.sections.length) {
    const guia = (c.midi || []).find((m) => ES_KEYNONIA.test(m.name ?? m.nombre ?? ''));
    const donde = guia ? keynonia.tiempos(secciones, guia.notas, (60 / c.bpm) * pulsosPorCompas(c)) : [];
    c.sections = secciones.flatMap((s, i) => (donde[i] == null ? [] : [{ id: datos.nuevoId(), name: s.nombre, t: donde[i], k: i, kid: s.id }]));
  }
  await datos.guardar(c);
  pintarTodo();
  const faltan = pendientes(c).length;
  aviso(problema || (faltan ? `Lista. Faltan ${faltan} secciones por marcar (en Secciones)` : 'Lista, con los datos de Keynonia'), 6000);
}

// Las marcas mandan las de Keynonia: se vuelven a pedir al abrir la canción. Si la canción no está enlazada
// (por ejemplo vino de Ableton) pero hay una sola en Keynonia con el mismo nombre, se usan las suyas
// sin enlazarla: desde aquí no se escribe nada allá.
const marcasAlDia = new Set();
async function traerMarcas(c) {
  if (CONTROL || !c || marcasAlDia.has(c.id) || !navigator.onLine || !nube.correo()) return;
  marcasAlDia.add(c.id);
  try {
    let id = c.cancion_id;
    if (!id) {
      const titulo = plano(c.titulo.split(' - ')[0]).trim(), artista = plano(c.artista || '').trim();
      let iguales = (await keynonia.canciones()).filter((x) => plano(x.titulo).trim() === titulo);
      if (artista) iguales = iguales.filter((x) => plano(x.artista).trim() === artista);
      if (iguales.length === 1) {
        id = iguales[0].id;
        // Con nombre y artista iguales queda enlazada. Sin artista, o si está en el repertorio abierto, solo se leen sus marcas.
        if (artista && !(repertorio_?.id && repertorio_.ids?.includes(c.id))) {
          sinPreguntar(c, () => Object.assign(c, { cancion_id: id, artista_id: iguales[0].artista_id }));
          delete c.marcasDe;
          await datos.guardar(c);
        }
      }
      id ||= c.marcasDe;
      if (!id) return;
    }
    const nuevas = await keynonia.secciones(id);
    if (!nuevas.length) return;
    const antes = c.keynonia?.secciones || [];
    if (!c.cancion_id) c.marcasDe = id;
    if (JSON.stringify(antes) === JSON.stringify(nuevas)) return;
    // Cada marca ya puesta sigue apuntando a su misma sección, aunque en la lista haya cambiado de lugar.
    for (const x of c.sections) {
      if (x.kid === undefined && x.k === undefined) continue;
      const k = nuevas.findIndex((y) => y.id === (x.kid ?? antes[x.k]?.id));
      if (k < 0) delete x.k; else x.k = k;   // los números de sección no entran en la pregunta al catálogo
    }
    c.keynonia = { secciones: nuevas };
    await datos.guardar(c);
    if (actual === c) pintarTodo();
  } catch (e) {
    marcasAlDia.delete(c.id);     // se intenta otra vez la próxima
    registrar('MARCAS', e);
  }
}

// Secciones de Keynonia que todavía no tienen su momento marcado.
// Las que ya tienen su sección enlazada por número, o que calzan por nombre y orden con una marca puesta a mano.
// Con la posición (en segundos), las que siguen a la sección donde se está van primero: Coro 6 → Outro.
function pendientes(c, en) {
  if (!c?.keynonia) return [];
  const cubiertas = new Set(c.sections.filter((x) => x.k !== undefined).map((x) => x.k));
  const sueltas = c.sections.filter((x) => x.k === undefined && !esConteo(x.name));
  if (sueltas.length) {
    for (const k of cubiertasPorNombre(sueltas, c.keynonia.secciones)) cubiertas.add(k);
  }
  const faltan = c.keynonia.secciones.map((s, k) => ({ ...s, k })).filter((s) => !cubiertas.has(s.k));
  if (en === undefined) return faltan;
  const nombradas = indicesPorNombre(sueltas, c.keynonia.secciones);
  let ref = -1;
  for (const x of [...c.sections].sort((a, b) => a.t - b.t)) {
    if (x.t > en + 0.05 || esConteo(x.name)) continue;
    const k = x.k ?? nombradas.get(x.id);
    if (k !== undefined) ref = k;
  }
  return [...faltan.filter((s) => s.k > ref), ...faltan.filter((s) => s.k <= ref)];
}

// ---------- Ficha de la canción y envío a Keynonia ----------
// Se abre siempre al crear, con lo mismo que pide Keynonia. También desde «Enviar a Keynonia».
let envio = null;   // { c, actual, portada, maestra, todas, plan }
let enviando = false;
const problema = (texto) => $('#eCambios').prepend(el('p', { className: 'peligro', textContent: texto }));
const planDe = (c, actual) => planear(c.sections, actual?.datos?.secciones || [], { borrarConLetra: $('#eBorrar').checked });

async function abrirFicha(c) {
  let maestra = false, actual = null, todas = [], artistas = [];
  if (nube.correo()) {
    aviso('Mirando Keynonia…', 0);
    try {
      maestra = (await nube.rol()) === 'admin';
      if (c.cancion_id) actual = await keynonia.completa(c.cancion_id);
      else [todas, artistas] = await Promise.all([keynonia.canciones(), nube.artistas()]);
    } catch (e) {
      // Sin Keynonia la ficha igual sirve para dejar la canción completa aquí.
      if (c.cancion_id) return aviso(`No se pudo leer Keynonia: ${e.message}`, 6000);
    }
    aviso('', 1);
  }
  envio = { c, actual, maestra, todas, portada: c.portada || null };
  $('#eBorrar').checked = false;
  $('#eNombreVentana').textContent = actual ? 'Enviar a Keynonia' : 'Datos de la canción';
  $('#eNuevo').hidden = !!actual;
  const nombre = c.titulo.split(' - ')[0].trim();
  $('#eTitulo').value = /^Canción \d+$/.test(nombre) ? '' : nombre;
  $('#eArtista').value = c.artista || '';
  $('#eTono').value = c.tonalidad || '';
  $('#eBpm').value = textoBpm(c.bpm);
  ponerCompas('#eCompas', c);
  $('#artistasKeynonia').replaceChildren(...artistas.map((a) => el('option', { value: a.nombre })));
  pintarFoto();
  pintarEnvio();
  $('#dEnviar').showModal();
}

function pintarFoto() {
  const foto = $('#eFoto');
  if (foto.dataset.url) URL.revokeObjectURL(foto.dataset.url);
  foto.dataset.url = envio.portada ? URL.createObjectURL(envio.portada) : '';
  foto.style.backgroundImage = envio.portada ? `url(${foto.dataset.url})` : '';
  foto.classList.toggle('puesta', !!envio.portada);
}
// Las fotos del teléfono son enormes: se guardan cuadradas y livianas.
async function achicar(archivo) {
  const imagen = await createImageBitmap(archivo);
  const lado = Math.min(imagen.width, imagen.height), fin = Math.min(lado, 800);
  const lienzo = Object.assign(document.createElement('canvas'), { width: fin, height: fin });
  lienzo.getContext('2d').drawImage(imagen, (imagen.width - lado) / 2, (imagen.height - lado) / 2, lado, lado, 0, 0, fin, fin);
  return new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.88));
}
$('#ePortada').onchange = async (e) => {
  const archivo = e.target.files[0];
  e.target.value = '';
  if (!archivo || !envio) return;
  try {
    envio.portada = await achicar(archivo);
  } catch {
    return problema('No se pudo leer esa imagen');
  }
  pintarFoto();
};

// Mientras se escribe el nombre, las que ya están en Keynonia aparecen para tocarlas.
function pintarExiste() {
  const buscado = plano($('#eTitulo').value.trim());
  const artista = plano($('#eArtista').value.trim());
  const iguales = buscado.length < 3 ? [] : envio.todas.filter((x) => plano(x.titulo).includes(buscado))
    .sort((a, b) => Number(plano(b.artista) === artista) - Number(plano(a.artista) === artista)).slice(0, 3);
  $('#eExiste').replaceChildren(...(iguales.length ? [el('small', { textContent: '¿Ya está en Keynonia? Tócala:' })] : []),
    ...iguales.map((x) => el('button', { type: 'button', className: 'tecla', textContent: `${x.titulo} · ${x.artista}`,
      onclick: () => {
        const { c, portada } = envio;
        if (portada) c.portada = portada;
        $('#dEnviar').close();
        vincular(c, x);
      } })));
}

function pintarEnvio() {
  const { c, actual, maestra } = envio;
  const plan = (envio.plan = planDe(c, actual));
  const linea = (titulo, cosas, clase = '') => (cosas.length ? el('p', { className: clase }, el('b', { textContent: `${titulo}: ` }), cosas.join(', ')) : '');
  const faltan = pendientes(c).length;
  const nombres = plan.secciones.map((x) => x.nombre);
  $('#eCambios').replaceChildren(...(actual ? [
    el('p', {}, el('b', { textContent: actual.titulo })),
    linea('Se agregan', plan.nuevas, 'nueva'),
    linea('Cambian de nombre', plan.renombradas.map(([a, b]) => `${a} → ${b}`)),
    linea('Se quitan', plan.quitadas, 'peligro'),
    linea('Se quedan porque tienen letra', $('#eBorrar').checked ? [] : plan.conLetra),
    faltan ? el('p', { className: 'peligro', textContent: `Ojo: aquí te faltan ${faltan} secciones por marcar` }) : '',
    plan.hayCambios ? '' : el('p', { textContent: 'Ya está igual en Keynonia' }),
  ] : [
    linea(`${nombres.length} secciones`, nombres),
    !nube.correo() ? el('p', { textContent: 'Para publicarla en Keynonia, entra con tu cuenta: + → Nube' })
      : maestra && !nombres.length ? el('p', { textContent: 'Sin secciones todavía: márcalas y al cerrar «Secciones» se publica' }) : '',
  ]));
  if (!actual) pintarExiste();
  $('#eBorrarFila').hidden = !(actual && plan.conLetra.length);
  $('#eOk').textContent = actual ? 'Actualizar en Keynonia' : maestra && nombres.length ? 'Guardar y publicar en Keynonia' : 'Guardar';
  $('#eOk').disabled = !!actual && !plan.hayCambios;
}
$('#eBorrar').onchange = pintarEnvio;
$('#eTitulo').oninput = pintarExiste;
$('#eArtista').oninput = pintarExiste;
$('#eTono').replaceChildren(el('option', { value: '', textContent: 'Tonalidad' }),
  ...TONALIDADES.flatMap((t) => [t, `${t}m`]).map((t) => el('option', { value: t, textContent: t })));
$('#menuEnviar').onclick = () => {
  $('#menuCancion').hidePopover();
  if (!nube.correo()) return aviso('Primero entra con tu cuenta: + → Nube', 6000);
  abrirFicha(enMenu);
};
// Con la cuenta maestra, una canción sin secciones queda esperando a que se marquen.
$('#secciones .cerrar')?.addEventListener('click', () => {
  if (actual?.porEnviar && actual.sections.length) abrirFicha(actual);
});

$('#eOk').onclick = async () => {
  if (enviando) return;
  const { c, actual, maestra } = envio;
  const titulo = $('#eTitulo').value.trim(), artista = $('#eArtista').value.trim();
  const tonalidad = $('#eTono').value, bpm = Number($('#eBpm').value);
  if (!actual) {
    const falta = !titulo ? 'el nombre' : !artista ? 'el artista' : !tonalidad ? 'la tonalidad' : !(bpm >= 30 && bpm <= 260) ? 'el tempo' : !envio.portada ? 'la foto' : '';
    if (falta) return problema(`Falta ${falta}`);
  }
  enviando = true;
  $('#eOk').disabled = true;
  try {
    let plan = envio.plan;
    if (actual) {
      // Se vuelve a leer justo antes de escribir, para no pisar letra que alguien acabe de poner.
      const fresca = await keynonia.completa(c.cancion_id);
      if (JSON.stringify(fresca.datos) !== JSON.stringify(actual.datos)) {
        envio.actual = fresca;
        pintarEnvio();
        return problema('Cambió en Keynonia: revisa otra vez');
      }
      await keynonia.guardarSecciones(fresca, plan.secciones);
    } else {
      // Primero queda completa aquí, pase lo que pase con Keynonia.
      Object.assign(c, { fichaLista: true, titulo, artista, tonalidad, tonalidadManual: true, bpm, ...datosCompas($('#eCompas').value), portada: envio.portada });
      await datos.guardar(c);
      pintarTodo();
      if (!maestra || !plan.secciones.length) {
        if (maestra) c.porEnviar = true;
        await datos.guardar(c);
        $('#dEnviar').close();
        return aviso('Canción guardada', 4000);
      }
      const hecha = await keynonia.crear({
        titulo, artista, escala: /m$/.test(tonalidad) ? 'minor' : 'major',
        tono: tonalidad.replace(/m$/, '').replace('Db', 'C#').replace('Gb', 'F#'), bpm: Math.round(bpm),
        compas: textoCompas(c), portada: c.portada, secciones: plan.secciones,
      });
      Object.assign(c, { cancion_id: hecha.id, artista_id: hecha.artista_id, artista: hecha.artista });
      delete c.porEnviar;
    }
    // Quedan enlazadas, sección por sección.
    c.keynonia = { secciones: keynonia.sinLetra(plan.secciones) };
    const enlaces = new Map(plan.enlaces);
    for (const x of c.sections) {
      const k = plan.secciones.findIndex((y) => y.id === enlaces.get(x.id));
      if (k >= 0) Object.assign(x, { k, kid: plan.secciones[k].id });
      else { delete x.k; delete x.kid; }
    }
    await datos.guardar(c);
    $('#dEnviar').close();
    pintarTodo();
    aviso('Listo: ya está en Keynonia', 5000);
  } catch (e) {
    problema(`No se pudo enviar: ${e.message}`);
  } finally {
    enviando = false;
    $('#eOk').disabled = false;
  }
};

// ---------- Repertorio ----------
// Es la lista de arriba. Con la segunda canción se ofrece crearlo; queda de borrador en este
// computador hasta «Guardar y enviar», y desde ahí cada cambio sube solo.
let repertorio_ = null;       // { org, id, titulo, fecha, horario, descripcion, mias, firma } u { omitido }
let subiendoRep = false;
let repLeido = false;         // ya se leyó cuál quedó puesto la vez anterior
// Cada apertura o cierre lleva su hora («rev»). Una ventana con un estado más viejo nunca pisa a otra más nueva:
// así un repertorio cerrado en una ventana no vuelve a aparecer ni a subir canciones desde otra.
const sello = (o) => ({ ...o, rev: Date.now() });
const canalRep = typeof BroadcastChannel === 'function' ? new BroadcastChannel('km-repertorio') : null;
async function adoptarRepGuardado() {
  const g = await datos.leerAjuste('repertorio').catch(() => undefined);
  if (g && (g.rev || 0) > (repertorio_?.rev || 0)) {
    repertorio_ = g;
    if (g.id && !esActual(g)) elegirPasado(g.id);   // lo abrieron a propósito en otra ventana
    pintarRep();
    return true;
  }
  return false;
}
async function guardarRep() {
  if (await adoptarRepGuardado()) return;
  await datos.guardarAjuste('repertorio', repertorio_);
  canalRep?.postMessage(repertorio_?.rev || 0);
}
if (canalRep) canalRep.onmessage = () => adoptarRepGuardado();
const borrador = () => !!repertorio_?.titulo && !repertorio_.id;
const hora12 = (h) => {
  if (!h) return '';
  const [a, b] = h.split(':').map(Number);
  return `${a % 12 || 12}:${String(b).padStart(2, '0')} ${a >= 12 ? 'PM' : 'AM'}`;
};
// La tonalidad en que suena aquí, escrita como la escribe Keynonia.
const tonoDeAqui = (c) => {
  const i = TONALIDADES.indexOf((c.tonalidad || '').replace(/m$/, ''));
  return i < 0 ? null : TONALIDADES[(i + (c.tono || 0) + 12) % 12].replace('Db', 'C#').replace('Gb', 'F#');
};
// En uno traído de Keynonia, el tono solo se manda si se cambió aquí.
const paraKeynonia = () => canciones.map((c) => ({ cancionId: c.cancion_id, miId: repertorio_?.mapa?.[c.id],
  tono: repertorio_?.tonos0?.[c.id] === c.tono ? undefined : tonoDeAqui(c) })).filter((x) => x.cancionId || x.miId)
  .filter((x, i, todas) => todas.findIndex((y) => (y.miId || y.cancionId) === (x.miId || x.cancionId)) === i);   // una canción, una sola vez

// Arriba solo aparece algo si hay un repertorio nuevo sin enviar.
function pintarRep() {
  $('#repBarra').hidden = !borrador();
}
// Para marcar en En Vivo el repertorio que está puesto, y poder cerrarlo desde ahí.
function repAbierto(repintar) {
  if (!repertorio_?.id) return null;
  const fuera = canciones.filter((c) => !c.cancion_id && !repertorio_.mapa?.[c.id]).length;
  return {
    id: repertorio_.id,
    estado: [repertorio_.firma === JSON.stringify(paraKeynonia()) ? '✓ Puesto en el Set List' : 'Subiendo…',
      fuera && `${fuera} sin publicar en Keynonia`].filter(Boolean).join(' · '),
    cerrar: async () => { await cerrarRepertorio(); repintar(); },
  };
}

async function subirRepertorio() {
  if (subiendoRep || abriendoRep || !listaPuesta || !repertorio_?.id || !navigator.onLine || !nube.correo()) return;
  // Si en otra ventana se cerró o cambió el repertorio, esta ventana ya no sube nada: toma lo que quedó guardado.
  const guardado = await datos.leerAjuste('repertorio').catch(() => undefined);
  if (guardado !== undefined && guardado?.id !== repertorio_.id) {
    repertorio_ = guardado || null;
    pintarRep();
    return;
  }
  const lista = paraKeynonia(), firma = JSON.stringify(lista);
  if (firma === repertorio_.firma) return;
  subiendoRep = true;
  try {
    const r = repertorio_;
    const puestas = await rep.sincronizar(r.org, r.id, lista, r.mias);
    // De uno traído de Keynonia, desde aquí nunca se quita nada: solo se ordena y se agrega.
    r.mias = r.deKeynonia ? [] : puestas;
    r.filas = claveFilas(await rep.filas(r.id));
    r.firma = firma;
    await guardarRep();
    await opcionesRep?.subir().catch(() => {});
  } catch (e) {
    aviso(`El repertorio no subió: ${e.message}`, 6000);
    await new Promise((ok) => setTimeout(ok, 30000));
  } finally {
    subiendoRep = false;
    pintarRep();
  }
}

async function enviarRepertorio() {
  if (!borrador()) return true;
  if (!nube.correo() || !navigator.onLine) { aviso('Sin conexión: queda guardado aquí y lo envías después', 6000); return false; }
  try {
    repertorio_.id = await rep.crear(repertorio_.org, repertorio_);
    await guardarRep();
    opcionesRep?.sembrar();   // las transiciones que ya se eligieron quedan en el repertorio
    ajustesRep?.sembrar();
    await subirRepertorio();
    aviso('Repertorio enviado a Keynonia', 4000);
    return true;
  } catch (e) {
    aviso(`No se pudo enviar: ${e.message}`, 7000);
    return false;
  }
}

async function crearRepertorio() {
  if (borrador()) return $('#dSalir').showModal();
  if (repertorio_?.titulo) await cerrarRepertorio();   // el nuevo toma su lugar
  repertorio_ = sello({});
  abrirPanel(null);
  await ofrecerRepertorio(true);
}
// Con dos canciones ya se está armando un repertorio.
let preguntandoRep = false;
const hayRep = () => !!(repertorio_?.omitido || repertorio_?.id || repertorio_?.titulo);
async function ofrecerRepertorio(pedido_) {
  // Mientras se abre uno de Keynonia la lista ya tiene canciones pero aún no se anotó: no se ofrece nada.
  if (abriendoRep || preguntandoRep || hayRep() || (pedido_ !== true && canciones.length < 2) || !nube.correo() || !navigator.onLine) return;
  if ((pedido_ !== true && motor.sonando) || document.querySelector('dialog[open]')) return;
  preguntandoRep = true;
  try {
    const orgs = await nube.organizaciones();
    // Mientras se preguntaba a la nube pudo haberse abierto un repertorio.
    if (!orgs.length || abriendoRep || hayRep()) return void (preguntandoRep = false);
    const elegida = orgs.find((o) => o.id === leerOrg()) || orgs[0];
    $('#repOrg').replaceChildren(...orgs.map((o) => el('option', { value: o.id, textContent: o.nombre, selected: o === elegida })));
    $('#repOrg').hidden = orgs.length < 2;
    for (const id of ['#repTitulo', '#repFecha', '#repHorario', '#repDesc']) $(id).value = '';
    $('#repExiste').replaceChildren();
    $('#repError').textContent = '';
    if (!document.querySelector('dialog[open]')) $('#dRep').showModal();
    else preguntandoRep = false;
  } catch { preguntandoRep = false; }
}
$('#dRep').addEventListener('close', () => {
  // Cerrar con la ✕ es lo mismo que «No, solo canciones».
  if (!hayRep()) { repertorio_ = sello({ omitido: true, n: canciones.length }); guardarRep(); }
  preguntandoRep = false;
});
$('#repNo').onclick = () => $('#dRep').close();
$('#repFecha').onchange = async () => {
  const fecha = $('#repFecha').value;
  $('#repExiste').replaceChildren();
  if (!fecha) return;
  const ya = await rep.delDia($('#repOrg').value, fecha).catch(() => []);
  $('#repExiste').replaceChildren(...ya.map((r) => el('button', { type: 'button', className: 'tecla', textContent: `Ese día ya está «${r.titulo}»: usar ese`,
    onclick: async () => {
      repertorio_ = sello({ org: $('#repOrg').value, id: r.id, titulo: r.titulo, fecha, mias: [] });
      await guardarRep();
      opcionesRep?.sembrar();
      ajustesRep?.sembrar();
      $('#dRep').close();
      pintarRep();
    } })));
};
$('#repCrear').onclick = async () => {
  const titulo = $('#repTitulo').value.trim();
  if (!titulo) return ($('#repError').textContent = 'Ponle un nombre');
  repertorio_ = sello({ org: $('#repOrg').value, titulo, fecha: $('#repFecha').value, horario: hora12($('#repHorario').value), descripcion: $('#repDesc').value.trim(), mias: [] });
  await guardarRep();
  $('#dRep').close();
  pintarRep();
};

// Qué queda en el Set List sin repertorio: lo que se puso a mano y lo propio que todavía no está en el catálogo.
// Lo demás sigue guardado aquí y se vuelve a traer al instante desde el catálogo o abriendo su repertorio.
const esPropia = (c) => !c.fueraSetList && (!!c.aMano || (!c.nube && !c.firmaSubida && !c.sinAudios));
// El tono que pidió un repertorio (la nota del cantante) solo vale dentro de ese repertorio: fuera de él, cada canción vuelve a su tonalidad original.
// Lo que se cambió a mano no se toca.
async function soltarTonosDeRepertorio() {
  if (CONTROL) return;
  for (const x of [...await datos.todas(), ...canciones, actual].filter(Boolean)) {   // también las copias que ya están en pantalla
    if (!x.tonoPedido) continue;
    delete x.tonoPedido;
    x.tono = 0;
    await datos.guardar(x);
  }
  
}
const cerrarRepertorioSinVelo = async () => {
  const puesto = !!(repertorio_?.deKeynonia || repertorio_?.id);   // descartar un borrador no saca canciones
  // «n» son las canciones que ya hay: mientras se termina de cerrar (hay esperas), el temporizador no las toma por canciones nuevas
  // ni vuelve a ofrecer crear otro repertorio.
  repertorio_ = sello({ omitido: true, n: canciones.length });
  await datos.guardarAjuste('repertorio', repertorio_);   // el cierre se guarda siempre, con hora nueva
  canalRep?.postMessage(repertorio_.rev);
  $('#dSalir').close();
  await soltarTonosDeRepertorio();
  await opcionesRep?.soltar();   // las transiciones eran de ese repertorio: las canciones quedan limpias
  if (puesto) {
    // Las que quedaron sin audios ni nada marcado se vuelven a crear al abrirlo otra vez.
    for (const x of await datos.todas()) if (x.sinAudios && !x.aMano && !x.tracks.length && !x.sections.length) await datos.borrar(x.id);
    motor.detener();
    motor.reiniciar();
    const todas = await datos.todas();
    for (const x of todas) if (x.aMano) { delete x.aMano; await datos.guardar(x); }
    canciones = todas.filter(esPropia);
    actual = null;
    picos = [];
    if (canciones[0]) await elegir(canciones[0]); else pintarTodo();
  }
  repertorio_.n = canciones.length;
  await datos.guardarAjuste('repertorio', repertorio_);
  pintarRep();
  ajustesRep?.aplicar();   // vuelve lo de este equipo
};
const cerrarRepertorio = () => conVelo(cerrarRepertorioSinVelo);

// ---------- Repertorios de Keynonia ----------
const claveFilas = (filas) => filas.map((f) => `${f.cancion_id}:${f.tono_override || ''}`).join();
let listaPuesta = false;   // hasta que se carga la lista, no se anota su orden
let abriendoRep = false;
let abriendoPuesto = null;    // { org, id }: el que se está abriendo, para avisarlo sin esperar los audios

// Una canción del repertorio de la que todavía no hay multitrack: con su ficha de Keynonia y sin audios.
async function sinAudios(m, orden) {
  const c = datos.cancionNueva(m.titulo, orden);
  const portada = m.portada_url ? await fetch(m.portada_url).then((r) => (r.ok ? r.blob() : null)).catch(() => null) : null;
  Object.assign(c, {
    sinAudios: true, artista: m.artistas?.nombre || m.artista_nombre || '', portada,
    tonalidad: m.tono ? m.tono + (m.escala === 'minor' ? 'm' : '') : '', tonalidadManual: true,
    bpm: m.bpm || 120, ...datosCompas(m.compas), cancion_id: m.origen_cancion_id || undefined,
    keynonia: m.origen_cancion_id ? { secciones: keynonia.sinLetra(m.datos?.secciones || []) } : undefined,
  });
  return c;
}

// Misma canción por nombre y artista: hay copias de la iglesia que no dicen de cuál canción de Keynonia salieron.
const mismaQue = (titulo, artista) => {
  const t = plano(titulo || '').trim(), a = plano(artista || '').trim();
  return (x) => !!a && plano(x.titulo || '').trim() === t && plano(x.artista || '').trim() === a;
};
const artistaDe = (m) => m.artistas?.nombre || m.artista_nombre || '';

async function abrirDeKeynonia(org, r, { elegida, callado } = {}) {
  if (borrador()) return $('#dSalir').showModal();
  if (abriendoRep) return;
  abriendoRep = true;
  if (!callado) { abriendoPuesto = { org, id: r.id }; elegirPasado(esActual(r) ? null : r.id); }
  const listaDeAntes = canciones;
  try {
    const [filas, catalogo, transiciones] = await Promise.all([nube.cancionesDeRep(r.id), nube.catalogo(), opcionesRep.leer(r.id).catch(() => null)]);
    const mismoRep = repertorio_?.id === r.id;
    const guardadas = await datos.todas();
    const lista = [], mapa = {}, tonos0 = {};
    let primera = null;
    // A esas copias se les reconoce aquí su canción (solo en memoria: en Keynonia no se escribe nada).
    const sueltas = filas.map((x) => x.mis_canciones).filter((m) => m && !m.origen_cancion_id);
    if (sueltas.length) {
      const todas = await keynonia.canciones().catch(() => []);
      for (const m of sueltas) {
        const iguales = todas.filter(mismaQue(m.titulo, artistaDe(m)));
        if (iguales.length === 1) m.origen_cancion_id = iguales[0].id;
      }
    }
    const provisorias = filas.filter((x) => x.mis_canciones).map((x) => Object.assign(datos.cancionNueva(x.mis_canciones.titulo, 0), {
      id: `espera-${x.mis_canciones.id}`, temporal: true, portadaUrl: x.mis_canciones.portada_url, artista: x.mis_canciones.artistas?.nombre || x.mis_canciones.artista_nombre || '',
      tonalidad: x.mis_canciones.tono ? x.mis_canciones.tono + (x.mis_canciones.escala === 'minor' ? 'm' : '') : '',
    }));
    if (!callado) {
      motor.detener();
      motor.reiniciar();
      canciones = [...provisorias];
      actual = null;
      picos = [];
      abrirPanel(null);
      pintarTodo();
      progreso(0, 1, 'Preparando el repertorio…');
    }
    for (const [i, x] of filas.entries()) {
      const m = x.mis_canciones;
      if (!m) continue;
      const espera = provisorias.find((p) => p.id === `espera-${m.id}`);
      // Primero la que ya tiene audios en este equipo, sea cual sea la forma de reconocerla.
      const formas = [(y) => repertorio_?.mapa?.[y.id] === m.id,
        (y) => !!m.origen_cancion_id && y.cancion_id === m.origen_cancion_id,
        mismaQue(m.titulo, artistaDe(m))];
      const conAudios = guardadas.filter((y) => y.tracks.length);
      let c = formas.map((f) => conAudios.find(f)).find(Boolean) || guardadas.find(formas[0]) || guardadas.find(formas[1]);
      if (c?.tracks.length) {
        // Un hueco vacío que hubiera quedado de antes ya no hace falta.
        for (const v of guardadas.filter((y) => y !== c && y.sinAudios && !y.tracks.length && !y.sections.length && formas.some((f) => f(y)))) await datos.borrar(v.id);
        if (!c.cancion_id && m.origen_cancion_id) sinPreguntar(c, () => { c.cancion_id = m.origen_cancion_id; });
      }
      const audio = catalogo.find((a) => !!m.origen_cancion_id && a.cancion_id === m.origen_cancion_id) || catalogo.find(mismaQue(m.titulo, artistaDe(m)));
      if (!c?.tracks.length && audio) {
        const vacia = c;
        c = await nube.descargar(audio.id, Date.now() + i, (t, h, total) => {
          cargas.set(espera.id, { hechas: h, total });
          if (!callado) progreso(h, total, `«${m.titulo}»: descargando ${h} de ${total}`);
        });
        cargas.delete(espera.id);
        if (vacia) await datos.borrar(vacia.id);
      }
      c ||= await sinAudios(m, Date.now() + i);
      if (!callado) { const k = canciones.indexOf(espera); if (k >= 0) { canciones[k] = c; pintarCanciones(); } }
      if (lista.some((y) => y.id === c.id)) continue;
      if (x.tono_override) c.tonoPedido = x.tono_override; else delete c.tonoPedido;
      if (x.tono_override) {
        const desde = TONALIDADES.indexOf((c.tonalidad || '').replace(/m$/, ''));
        const hasta = TONALIDADES.indexOf(x.tono_override.replace(/m$/, '').replace('C#', 'Db').replace('F#', 'Gb'));
        const d = (((hasta - desde) % 12) + 12) % 12;
        c.tono = desde < 0 || hasta < 0 ? 0 : d > TONO_MAX ? d - 12 : d;
      } else c.tono = 0;
      opcionesRep.alAbrir(c, r.id, m.id, transiciones, mismoRep);
      await datos.guardar(c);
      mapa[c.id] = m.id;
      tonos0[c.id] = c.tono;
      lista.push(c);
      if (m.id === elegida) primera = c;
    }
    const antes = callado ? actual?.id : null;
    if (!callado) progreso(null);
    cargas.clear();
    canciones = lista;
    repertorio_ = sello({ org, id: r.id, titulo: r.titulo, fecha: r.fecha, horario: r.horario, deKeynonia: true, mias: [], mapa, tonos0,
      ids: lista.map((x) => x.id), filas: claveFilas(filas.filter((x) => x.mis_canciones).map((x) => ({ cancion_id: x.mis_canciones.id, tono_override: x.tono_override }))) });
    repertorio_.firma = JSON.stringify(paraKeynonia());
    await guardarRep();
    await opcionesRep.soltar(lista);   // las que no son de este repertorio no se quedan con transiciones de otro
    // Antes de mostrarlo listo llega lo que preparó el equipo (mezcla, muteos, pad). Con la red lenta no se espera más.
    await conTope(Promise.all([proyectos.traer({ lista, abierta: true }), ajustesRep?.ponerAlDia()]));
    actual = null;
    picos = [];
    const ir = primera || lista.find((x) => x.id === antes) || lista[0];
    if (ir) await elegir(ir); else { motor.detener(); motor.reiniciar(); pintarTodo(); }
    pintarRep();
    if (!callado) aviso('Repertorio abierto', 3000);
  } catch (e) {
    aviso(sinEspacioDe(e) ? 'No hay espacio en este equipo para descargar el repertorio: no se puede usar' : `No se pudo abrir: ${e.message}`, 7000);
    progreso(null);
    cargas.clear();
    // Las que alcanzaron a tomar lo del otro repertorio vuelven a quedar como estaban en el que sigue puesto.
    if (!callado) for (const x of listaDeAntes) if (!x.temporal) await datos.guardar(x).catch(() => {});
    if (canciones !== listaDeAntes) { canciones = listaDeAntes; actual = null; if (canciones[0]) await elegir(canciones[0]); else pintarTodo(); }
  } finally {
    abriendoRep = false;
    abriendoPuesto = null;
  }
}

const conTope = (p, ms = 4000) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise((ok) => setTimeout(ok, ms))]);

// Si en Keynonia cambiaron las canciones o el orden, se refleja aquí.
async function refrescarRepertorio() {
  const r = repertorio_;
  if (!r?.deKeynonia || motor.sonando || subiendoRep || abriendoRep || document.hidden || !navigator.onLine || !nube.correo()) return;
  if (r.firma !== JSON.stringify(paraKeynonia()) || document.querySelector('dialog[open]')) return;
  const hay = await rep.filas(r.id).catch(() => null);
  if (hay && repertorio_ === r && claveFilas(hay) !== r.filas) await abrirDeKeynonia(r.org, r, { callado: true });
}
cada(refrescarRepertorio, 30000);
document.addEventListener('visibilitychange', refrescarRepertorio);

// ---------- Transiciones del repertorio: las mismas para todo el equipo ----------
// El código de cada canción en la iglesia. En un repertorio creado aquí se averigua una vez, cuando ya subió.
const lugarEnRep = (c) => repertorio_?.mapa?.[c.id] || repertorio_?.lugares?.[c.id] || null;
const opcionesRep = CONTROL ? null : crearOpcionesRep({
  api: nube.api, datos, canciones: () => canciones, repertorio: () => repertorio_, lugar: lugarEnRep,
  enLinea: () => navigator.onLine && !!nube.correo(), bloqueado: () => abriendoRep,
  ocupada: (c) => c === enMenu && $('#menuCancion').matches(':popover-open'),
  alCambiar: () => pintarCanciones(), avisar: (t) => aviso(t, 7000),
});
if (opcionesRep) datos.alGuardarCancion(opcionesRep.anotar);

// El volumen del pad y «Volumen parejo» también son del repertorio; lo de este equipo se guarda aparte.
let parejoEquipo = motor.parejo;
function guardarEnEquipo({ padVol, parejo }) {
  if (padVol !== undefined) { volEquipo = padVol; guardarAjustesPad(true); }
  if (parejo === undefined) return;
  parejoEquipo = parejo;
  try { localStorage.setItem('km-parejo', parejo ? '1' : '0'); } catch { /* sin almacenamiento */ }
}
function ponerAjustesRep({ padVol, parejo }) {
  if (padVol !== ajustesPad.vol) { ajustesPad.vol = padVol; pad.volumen(padVol); deslizar($('#faderPad'), aDeslizador(padVol)); }
  if (parejo !== motor.parejo) { motor.parejo = parejo; motor.aplicarMezcla(); pintarParejo(); }
}
const ajustesRep = CONTROL ? null : crearAjustesRep({
  api: nube.api, datos, repertorio: () => repertorio_, enLinea: () => navigator.onLine && !!nube.correo(),
  ocupado: () => motor.sonando || pad.activa() !== null || $('#faderPad').matches(':active'),
  equipo: { leer: () => ({ padVol: volEquipo, parejo: parejoEquipo }), guardar: guardarEnEquipo, poner: ponerAjustesRep },
});
async function buscarLugares() {
  const r = repertorio_;
  if (!r?.id || !r.org || abriendoRep) return;
  let nuevos = false;
  for (const c of canciones) {
    if (lugarEnRep(c) || !c.cancion_id) continue;
    const mi = await rep.copiaDeOrg(r.org, c.cancion_id);
    if (mi && repertorio_ === r) { (r.lugares ||= {})[c.id] = mi.id; nuevos = true; }
  }
  if (nuevos) await guardarRep();
}
let alDiaRep = false;
async function ponerAlDiaTransiciones() {
  if (!opcionesRep || alDiaRep || document.hidden || !navigator.onLine || !nube.correo()) return;
  alDiaRep = true;
  ajustesRep?.ponerAlDia().catch(() => {});
  try {
    await buscarLugares();
    await opcionesRep.subir();
    if (!motor.sonando) await opcionesRep.traer();   // con la música andando no se cambia nada por sorpresa
  } catch { /* sin internet: en la próxima vuelta */ } finally { alDiaRep = false; }
}
cada(ponerAlDiaTransiciones, 15000);
document.addEventListener('visibilitychange', ponerAlDiaTransiciones);
const salirDeEditar = () => { editor = false; pintarSecciones(); pintarMezcla(); };
function irASeccion(seccion) {
  if (editor) salirDeEditar();
  verVista('setlist');          // lo que se abra desde aquí se ve en Set List
  abrirPanel('nube');
  irA(seccion);
}
const irEnVivo = () => irASeccion('envivo');   // para repintar después de cerrar un repertorio
$('#menuLibreria').onclick = () => irASeccion('libreria');

// Desde el «+»: un cuadro solo para escoger qué repertorio abrir.
async function elegirRepertorio() {
  const caja = $('#vivoLista');
  const decir = (texto, boton) => caja.replaceChildren(el('p', { className: 'kx-vacio', textContent: texto }), ...(boton ? [boton] : []));
  $('#vivoOrg').hidden = true;
  if (!$('#dVivo').open) $('#dVivo').showModal();
  if (!nube.correo()) return decir('Entra con tu cuenta de Keynonia', el('button', { className: 'tecla activo', textContent: 'Entrar con Google', onclick: () => nube.entrar() }));
  decir('Cargando…');
  try {
    const orgs = await nube.organizaciones();
    if (!orgs.length) return decir('Tu cuenta no tiene una organización en Keynonia');
    const org = orgs.find((o) => o.id === leerOrg()) || orgs[0];
    $('#vivoOrg').replaceChildren(...orgs.map((o) => el('option', { value: o.id, textContent: o.nombre, selected: o === org })));
    $('#vivoOrg').hidden = orgs.length < 2;
    const lista = await nube.repertorios(org.id);
    pintarRepertorios(caja, lista, {
      abrir: (r) => { $('#dVivo').close(); abrirDeKeynonia(org.id, r); },
      crear: () => { $('#dVivo').close(); crearRepertorio(); },
      menu: (boton, r) => menuRepertorio(boton, r, org.id, elegirRepertorio),
      abierto: repAbierto(elegirRepertorio),
    });
  } catch (e) {
    decir(navigator.onLine ? e.message : 'Sin internet');
  }
}
$('#nuevaVivo').onclick = () => { $('#dNueva').close(); elegirRepertorio(); };
$('#vivoOrg').onchange = (e) => {
  try { localStorage.setItem('km-org', e.target.value); } catch { /* sin almacenamiento */ }
  elegirRepertorio();
};
$('#repEnviar').onclick = async () => { await enviarRepertorio(); pintarRep(); };
$('#salirGuardar').onclick = async () => { if (await enviarRepertorio()) await cerrarRepertorio(); };
$('#salirDescartar').onclick = cerrarRepertorio;   // las canciones se quedan
addEventListener('beforeunload', (e) => { if (borrador()) e.preventDefault(); });

// ---------- Cambios de secciones que suben solos ----------
const firmaDe = (c) => JSON.stringify([...c.sections].sort((a, b) => a.t - b.t).filter((x) => !esConteo(x.name)).map((x) => x.name));
const esperar = new Map();   // canción → cuándo reintentar
let subiendoCambios = false;

// Anota qué cambió, sin escribir nada fuera.
async function anotar(c) {
  if (!c?.cancion_id || !c.keynonia) return;
  // La primera vez se anota cuál sección de Keynonia es cada una, para saber después cuál se borró.
  if (!c.kids) {
    const enlaces = new Map(planear(c.sections, c.keynonia.secciones).enlaces);
    const conocidas = new Set(c.keynonia.secciones.map((x) => x.id));
    for (const x of c.sections) if (!x.kid && conocidas.has(enlaces.get(x.id))) x.kid = enlaces.get(x.id);
  }
  const kids = [...new Set([...(c.kids || []), ...c.sections.map((x) => x.kid).filter(Boolean)])];
  const firma = firmaDe(c);
  if (c.firmaKeynonia === undefined) c.firmaKeynonia = firma;
  const cambio = firma !== c.firmaKeynonia;
  if (kids.length === (c.kids || []).length && cambio === !!c.porSincronizar && c.kids) return;
  Object.assign(c, { kids, porSincronizar: cambio });
  await datos.guardar(c);
}

const preguntarAlcance = () => new Promise((ok) => {
  const d = $('#dCambio');
  d.returnValue = '';
  d.addEventListener('close', () => ok(d.returnValue), { once: true });
  d.showModal();
});

async function subirCambios(c) {
  if (subiendoCambios || c === sesionMarcas?.c || !c?.porSincronizar || !navigator.onLine || !nube.correo()) return;
  if ((esperar.get(c.id) || 0) > Date.now() || borrador() || motor.sonando || document.querySelector('dialog[open]')) return;
  subiendoCambios = true;
  try {
    if ((await nube.rol()) !== 'admin') return;
    const enRep = !!repertorio_?.id;
    let soloAqui = false;
    if (enRep) {
      if (document.hidden) return;
      $('#cambioCancion').textContent = c.titulo;
      const eleccion = await preguntarAlcance();
      if (!eleccion) return esperar.set(c.id, Date.now() + 120000);
      soloAqui = eleccion === 'solo';
    }
    const catalogo = await keynonia.completa(c.cancion_id);
    const copia = enRep ? await rep.copiaDeOrg(repertorio_.org, c.cancion_id) : null;
    const fila = soloAqui && copia ? (await rep.filas(repertorio_.id)).find((f) => f.cancion_id === copia.id) : null;
    if (soloAqui && !fila) throw new Error('esa canción todavía no está en el repertorio');
    const base = soloAqui ? fila.datos_override?.secciones || copia.datos?.secciones : catalogo.datos?.secciones;
    // Borrar una marca aquí solo la deja por marcar: la lista de Keynonia nunca pierde secciones desde aquí.
    const opciones = { conservar: () => true, adivinar: false };
    const plan = planear(c.sections, base || [], opciones);
    if (plan.hayCambios) {
      if (soloAqui) await rep.guardarSoloAqui(fila.id, plan.secciones);
      else {
        await keynonia.guardarSecciones(catalogo, plan.secciones);
        if (copia) await rep.guardarCopia(copia.id, { ...copia.datos, secciones: planear(c.sections, copia.datos?.secciones || [], opciones).secciones });
      }
      aviso(soloAqui ? 'Guardado solo para este repertorio' : 'Keynonia actualizado', 4000);
    }
    c.keynonia = { secciones: keynonia.sinLetra(plan.secciones) };
    const enlaces = new Map(plan.enlaces);
    for (const x of c.sections) {
      const k = plan.secciones.findIndex((y) => y.id === enlaces.get(x.id));
      if (k >= 0) Object.assign(x, { k, kid: plan.secciones[k].id });
    }
    Object.assign(c, { kids: c.sections.map((x) => x.kid).filter(Boolean), firmaKeynonia: firmaDe(c), porSincronizar: false });
    await datos.guardar(c);
  } catch (e) {
    esperar.set(c.id, Date.now() + 60000);
    aviso(`No se pudo subir el cambio: ${e.message}`, 6000);
  } finally {
    subiendoCambios = false;
  }
}

// ---------- Los audios suben solos ----------
// Comprimidos. Solo los sube la cuenta maestra. Todo lo nuevo queda «por revisar» hasta que ella lo publique; una ya
// autorizada no se actualiza sola (se le pregunta al salir de la canción).
let avisadaMaestra = false;
const firmaAudios = (c) => JSON.stringify([c.titulo, c.artista, c.version, c.tonalidad, c.bpm, c.compas, c.cancion_id,
  c.tracks.map((t) => t.id), c.sections.map((x) => [x.name, Math.round(x.t * 10)])]);
async function subirSola() {
  if (subiendo || !navigator.onLine || !nube.correo() || motor.sonando) return;
  // La ficha se actualiza al salir de la canción; los audios, apenas está lista.
  const c = canciones.find((x) => !x.nube && (x.cancion_id || x.fichaLista) && !x.arreglo?.length && (esperar.get(`audios-${x.id}`) || 0) < Date.now()
    && (!x.firmaSubida || (x !== actual && x.firmaSubida !== firmaAudios(x))) && !faltan(x).length);
  if (!c || document.querySelector('dialog[open]')) return;
  subiendo = true;
  try {
    if ((await nube.rol()) !== 'admin') {
      if (!avisadaMaestra) aviso(`Tus canciones no suben al catálogo: estás con ${nube.correo()}. Entra con la cuenta maestra (+ → Nube → Salir).`, 12000);
      avisadaMaestra = true;
      return esperar.set(`audios-${c.id}`, Infinity);
    }
    const primera = !c.firmaSubida, firma = firmaAudios(c);
    const salida = await nube.subir(c, motor, (t) => primera && aviso(t, 0));
    if (salida === 'dejar') return esperar.set(`audios-${c.id}`, Infinity);
    if (!canciones.includes(c)) return;   // la borraron mientras subía
    c.firmaSubida = firma;
    await datos.guardar(c);
    if (salida === 'pendiente') return;
    const mia = salida === 'revisar' && !nube.deOtraCuenta(c);
    if (primera && mia) proyectos.porRevisar(c);
    if (primera) aviso(mia ? `«${c.titulo}» subió. Todavía no la ven los demás: al salir de la canción te pregunto si publicarla`
      : salida === 'revisar' ? `«${c.titulo}» quedó por revisar: Librería → Catálogo → Autorizar` : `«${c.titulo}» ya está en el catálogo`, salida === 'revisar' ? 12000 : 7000);
    if (primera && salida === 'revisar' && pestana === 'catalogo') pintarCatalogo();   // aparece con sus botones
  } catch (e) {
    esperar.set(`audios-${c.id}`, Date.now() + 300000);
    aviso(`No subió «${c.titulo}»: ${e.message}`, 8000);
  } finally {
    subiendo = false;
  }
}
addEventListener('beforeunload', (e) => { if (subiendo) e.preventDefault(); });

// Al salir de una canción (cambiar a otra o irse de la ventana) se sube lo que cambió.
cada(async () => {
  await anotar(actual);
  const orden = canciones.map((x) => x.id);
  if (listaPuesta && !abriendoRep && repertorio_?.deKeynonia && orden.join() !== repertorio_.ids.join()) {
    repertorio_.ids = orden;
    await guardarRep();
  }
  pintarRep();
  await subirCambios(canciones.find((c) => c !== actual && c.porSincronizar));
  if (!abriendoRep && repertorio_?.omitido && canciones.length >= 2 && canciones.length > (repertorio_.n ?? 0)) { repertorio_ = sello({}); await guardarRep(); }   // llegó otra canción tras cerrar: se vuelve a preguntar
  await subirRepertorio();
  await ofrecerRepertorio();
  await traerMarcas(canciones.find((c) => c.tracks.length && !c.temporal && !c.cancion_id && !marcasAlDia.has(c.id)));
  subirSola();
  ajustesRep?.aplicar();   // lo que llegó mientras sonaba
  if (!CONTROL) { proyectos.enPantalla(actual?.id); preguntarCatalogo(); }
}, 2000);
document.addEventListener('visibilitychange', async () => {
  if (!CONTROL && document.hidden && actual) { await anotar(actual); await subirCambios(actual); }
});
// El proyecto de cada canción descargada (secciones, mezcla, tono, MIDI, cortes…) se guarda solo en la nube:
// la cuenta maestra en el catálogo, las demás en el proyecto de su organización. Nunca sube audio.
const proyectos = crearProyectos({ nube, datos, canciones: () => canciones, org: () => leerOrg(),
  // Manejando otro equipo no se trae nada: eso lo hace el de allá. A la que está a la vista solo al abrir o al volver.
  ocupada: (c, abierta) => !!CONTROL || (motor.sonando && motor.cancion === c)
    || (c === actual && (!abierta || editor || !!document.querySelector('dialog[open], #menuCancion:popover-open'))),
  avisar: (t) => aviso(t, 5000), publicar: publicarEnCatalogo, alAplicar: llegoDeLaNube,
  acomodar: (c) => { reagrupar(c, false); escalaNueva(c); asegurarComienzo(c); } });

// Lo que llegó de la nube se ve y se oye. Si cambió algo del audio se vuelve a cargar.
function llegoDeLaNube(c, { audio }) {
  if (c !== actual && c !== motor.cancion) return pintarCanciones();
  c.mix = { ...mezclaInicial(), ...c.mix };
  if (audio && !motor.sonando) {
    picosGuardados.delete(c.id);
    if (c === actual) return void elegir(c, { cargar: true }).catch(() => {});
  }
  if (motor.cancion === c) { motor.medida = motor.medirCancion(); motor.aplicarMezcla(); }
  pintarTodo();
}

// ---------- La cuenta maestra decide qué llega al catálogo ----------
// Sube la ficha completa como versión oficial (faders en 0 dB, sonando igual).
async function publicarEnCatalogo(c) {
  if (subiendo) throw new Error('Espera: ya se está subiendo una canción');
  subiendo = true;
  try {
    await nube.subir(c, motor, (t) => aviso(t, 0), { aMano: true });
    if (!c.nube) c.firmaSubida = firmaAudios(c);
    await datos.guardar(c);
  } finally { subiendo = false; }
}
// Nunca se autoriza una versión vieja: primero sube lo que este equipo tenga pendiente.
async function antesDeAutorizar(id) {
  if (subiendo) throw new Error('Espera: ya se está subiendo una canción');
  const c = canciones.find((y) => y.id === id) || (await datos.todas()).find((y) => y.id === id);
  if (c && !c.nube && c.firmaSubida && c.firmaSubida !== firmaAudios(c)) {
    subiendo = true;
    try {
      await nube.subir(c, motor, (t) => aviso(t, 0));
      c.firmaSubida = firmaAudios(c);
      await datos.guardar(c);
    } finally { subiendo = false; }
  }
  await proyectos.subirAhora(id);
}
let preguntandoCat = false, preguntarDesde = 0;
const libreParaPreguntar = () => !CONTROL && !motor.sonando && !abriendoRep && !subiendo && !document.querySelector('dialog[open], :popover-open');
function dialogoCatalogo(q) {
  const d = $('#dCatalogo'), nueva = q.tipo === 'publicar';
  $('#catTitulo').textContent = nueva ? `¿Publicar «${q.titulo}» en el catálogo con esta mezcla?` : `¿Actualizar «${q.titulo}» en el catálogo global?`;
  $('#catCambios').textContent = nueva ? '' : q.cambios.length ? `Cambió: ${q.cambios.join(', ')}` : 'Sin cambios nuevos';
  $('#catAviso').textContent = !nueva && q.cambiado ? 'Ojo: el catálogo cambió desde otro equipo. Si actualizas, se reemplaza.' : '';
  for (const b of d.querySelectorAll('button')) b.hidden = b.dataset.para !== q.tipo;
  d.returnValue = '';
  return new Promise((ok) => { d.addEventListener('close', () => ok(d.returnValue || 'nada'), { once: true }); d.showModal(); });
}
// De a una canción. `pedida`: la del menú; sin ella, la que esté en espera.
async function preguntarCatalogo(pedida) {
  if (preguntandoCat || !libreParaPreguntar() || (!pedida && Date.now() < preguntarDesde)) return;
  preguntandoCat = true;
  try {
    let q = pedida ? await proyectos.preguntar(pedida) : await proyectos.siguientePregunta(actual?.id);
    if (!q && pedida) aviso('Esa canción todavía no está en el catálogo', 5000);
    while (q && libreParaPreguntar()) {
      const r = await dialogoCatalogo(q);
      try {
        if (r === 'publicar') await antesDeAutorizar(q.id);
        if (await proyectos.responder(q, r) === 'cambio') {
          q = await proyectos.preguntar(q.id);
          if (q) q.cambiado = true;
          continue;
        }
        if (r === 'subir') aviso(`«${q.titulo}» actualizada en el catálogo`, 5000);
        if (r === 'aqui') aviso(`«${q.titulo}» queda así solo en este equipo`, 5000);
        if (r === 'volver') aviso(`«${q.titulo}» volvió a la del catálogo`, 5000);
        if (r === 'publicar') aviso(`«${q.titulo}» publicada: ya está para todos`, 5000);
      } catch (e) {
        aviso(`No se pudo: ${e.message}`, 8000);
        await proyectos.responder(q, q.tipo === 'publicar' ? 'todavia' : 'nada').catch(() => {});
      }
      break;
    }
  } catch (e) {
    preguntarDesde = Date.now() + 30000;   // sin internet: queda pendiente
    if (pedida) aviso(`No se pudo: ${e.message}`, 6000);
  } finally {
    preguntandoCat = false;
  }
}
datos.leerAjuste('repertorio').then((r) => {
  repertorio_ = r || null;
  repLeido = true;
  if (!r?.id && !r?.titulo) soltarTonosDeRepertorio().then(() => pintarTodo()).catch(() => {});   // sin repertorio, cada canción en su tono original
  pintarRep();
  if (borrador()) $('#dSalir').showModal();   // quedó sin enviar la vez anterior
  cerrarSiEsAjeno();
}).catch(() => {});
// El repertorio que ya pasó a «Anteriores» se cierra solo. Si se abrió uno anterior a propósito, se respeta hasta cerrar el programa.
const elegirPasado = (id) => { try { if (id) sessionStorage.setItem('km-pasado', id); else sessionStorage.removeItem('km-pasado'); } catch { /* sin almacenamiento */ } };
const pasadoElegido = () => { try { return sessionStorage.getItem('km-pasado'); } catch { return null; } };
const sonoHace = () => { try { return Number(localStorage.getItem('km-sono')) || 0; } catch { return 0; } };
let mirandoPasado = false;
async function cerrarSiPaso() {
  if (motor.sonando) { try { localStorage.setItem('km-sono', Date.now()); } catch { /* sin almacenamiento */ } return; }
  const r = repertorio_;
  const libre = () => repertorio_ === r && !motor.sonando && !abriendoRep && !subiendoRep && !subiendo && !editor && !slides?.editando()
    && !document.querySelector('dialog[open], :popover-open') && (r.firma === JSON.stringify(paraKeynonia()) || r.fecha < hoyEs(new Date(Date.now() - 48 * 3600e3)));   // primero sube lo que falte; si no pudo en dos días, igual se cierra
  if (mirandoPasado || !listaPuesta || !tocaCerrar(r, { elegido: pasadoElegido(), sono: sonoHace() }) || !libre() || !navigator.onLine || !nube.correo()) return;
  mirandoPasado = true;
  try {
    // Quizás lo cambiaron de día en Keynonia: manda la fecha de allá.
    const [fila] = await nube.api(`repertorios?select=fecha&id=eq.${r.id}`);
    if (!fila || !libre()) return;
    if (fila.fecha !== r.fecha) { r.fecha = fila.fecha; await guardarRep(); }
    if (!tocaCerrar(r, { elegido: pasadoElegido(), sono: sonoHace() }) || !libre()) return;
    await mirarPuesto?.cerrar({ org: r.org, rep: r.id }).catch(() => {});
    if (!libre()) return;
    await cerrarRepertorio();
    aviso(`«${r.titulo}» ya pasó y se cerró. Está en En Vivo → Anteriores`, 7000);
  } catch { /* sin internet: se mira de nuevo más tarde */ } finally { mirandoPasado = false; }
}
cada(cerrarSiPaso, 10000);
if (!CONTROL) setTimeout(cerrarSiPaso, 2500);
// Un repertorio guardado aquí que no es de una organización de esta cuenta se cierra.
async function cerrarSiEsAjeno() {
  const org = repertorio_?.org;
  if (!org || !nube.correo() || !navigator.onLine) return;
  const mias = await nube.organizaciones().catch(() => null);
  if (mias && repertorio_?.org === org && !mias.some((o) => o.id === org)) await cerrarRepertorio();
}

// ---------- Vistas: Set List y DAW ----------
const ordenadas = () => [...(actual?.sections || [])].sort((a, b) => a.t - b.t);
let daw = null;
function verVista(vista) {
  const esDaw = vista === 'daw';
  if (esDaw && editor) salirDeEditar();
  slides?.cerrar({ obligado: true });
  document.body.classList.toggle('daw', esDaw);
  $('#daw').hidden = !esDaw;
  $('#menuVista').hidden = true;
  for (const b of document.querySelectorAll('[data-vista]')) b.classList.toggle('activo', b.dataset.vista === vista);
  if (!esDaw) pintarMezcla();   // por si algo cambió en el DAW
  daw?.pintar();
}

// Bandas de color sobre la forma de onda: el círculo salta a esa parte y el símbolo la repite.

function pintarMarcas() {
  const dur = largo();
  const secs = [...(actual?.sections || [])].sort((a, b) => a.t - b.t);
  $('#marcas').replaceChildren(...(dur ? secs : []).map((s, i) => {
    const fin = secs[i + 1]?.t ?? dur;
    const ir = el('button', { className: 'sigla', textContent: sigla(s.name), title: s.name, ariaLabel: s.name, onclick: () => {
      if (!mirando()) return motor.pedirSeccion(s.id);
      cursor = s.t;
      huincha.hasta = 0;
    } });
    const repetir = el('button', { className: 'repetir', title: 'Repetir ' + s.name, ariaLabel: 'Repetir ' + s.name, onclick: () => {
      if (mirando()) return aviso('Esa canción no está sonando');
      motor.repetir = motor.repetir === s.id ? null : s.id;
      pintarSecciones();
    } });
    repetir.innerHTML = ICONOS.bucle;
    const una = el('button', { className: 'repetirUna', title: 'Repetir ' + s.name + ' una sola vez', ariaLabel: 'Repetir ' + s.name + ' una sola vez', onclick: () => repetirUnaVez(s) });
    una.innerHTML = ICONOS.unaVez;
    const banda = el('div', { className: ['banda', motor.repetir === s.id && 'repite', motor.repetirUna === s.id && 'repiteUna'].filter(Boolean).join(' ') }, ir, repetir, una);
    if (editor) {
      banda.append(el('button', { className: 'quitar', textContent: '−', title: 'Quitar ' + s.name, ariaLabel: 'Quitar ' + s.name, onclick: (e) => {
        if (bloqueado) return aviso('Las secciones están bloqueadas (candado)');
        abrirMenuQuitar(s, secs[i + 1]?.t ?? dur, e.currentTarget);
      } }));
      if (i < secs.length - 1) {
        banda.append(el('button', { className: 'mas', textContent: '+', title: 'Agregar una sección aquí', ariaLabel: 'Agregar una sección aquí', onclick: (e) => abrirRepetir(i, e.currentTarget) }));
      }
    }
    banda.style.cssText = `left:${(s.t / dur) * 100}%;width:${((fin - s.t) / dur) * 100}%;--c:${colorDe(s.name)}`;
    banda.dataset.id = s.id;
    return banda;
  }));
}

// ---------- Visor ----------
const picosGuardados = new Map();
// Forma de la onda: se calcula una vez por canción, por tramos para no trabar lo que está sonando.
async function picosDeCancion(c) {
  const clave = motor.clave(c);
  const hecho = picosGuardados.get(c.id);
  if (hecho?.clave === clave) return hecho.lista;
  if (CONTROL) { remoto?.pedir('onda', c.id); return hecho?.lista || []; }   // la manda el otro equipo
  const completos = await motor.preparar(c);
  const audios = completos.map((a, i) => motor.recortar(a, c.tracks[i]?.clips));   // la onda muestra lo que suena
  const musica = audios.filter((_, i) => !SIEMPRE.has(c.tracks[i]?.ch));
  const usadas = musica.length ? musica : audios;
  const dur = motor.duracionDe(c, completos);
  const puntos = Math.round(dur * (usadas[0]?.sampleRate || 1));
  const n = Math.max(900, Math.ceil(dur * 20));   // 20 barras por segundo
  const lista = [];
  let mayor = 0;
  for (let i = 0; i < n && puntos; i++) {
    const a = Math.floor((i * puntos) / n), b = Math.max(a + 1, Math.floor(((i + 1) * puntos) / n));
    let max = 0, suma = 0;
    for (let j = a; j < b; j++) {
      let alto = 0, fuerza = 0;
      for (const x of usadas) { alto += (x.pico[j] || 0) ** 2; fuerza += (x.rms[j] || 0) ** 2; }
      max = Math.max(max, Math.sqrt(alto));
      suma += fuerza;
    }
    mayor = Math.max(mayor, max);
    lista.push({ pico: max, cuerpo: Math.sqrt(suma / (b - a)) });
    if (i % 1500 === 1499) await new Promise((r) => setTimeout(r));
  }
  const normal = lista.map((b) => ({ pico: b.pico / (mayor || 1), cuerpo: b.cuerpo / (mayor || 1) }));
  picosGuardados.set(c.id, { clave, lista: normal, dur });
  return normal;
}

// ---------- Precarga del repertorio ----------
// Estado de cada tarjeta: barra mientras carga, punto verde cuando ya está lista.
function marcarMemoria() {
  const tarjetas = $('#canciones').querySelectorAll('.cancion:not(.fantasma)');
  tarjetas.forEach((tarjeta, i) => {
    const c = canciones[i];
    const e = c && motor.enMemoria(c);
    const bajando = c && cargas.get(c.id);
    tarjeta.classList.toggle('lista', !!e?.lista && !bajando);
    tarjeta.classList.toggle('cargando', !!bajando || (!!e && !e.lista));
    tarjeta.style.setProperty('--avance', bajando ? bajando.hechas / (bajando.total || 1) : e ? e.hechas / (e.total || 1) : 0);
  });
}

// Tonalidad: la que diga el nombre de la canción o de sus archivos; si no, la que se escucha.
const sinResultado = new Set();
const faltaTono = (c) => !soloMidi(c) && !c.tonalidad && !c.tonalidadManual && !sinResultado.has(`${c.id} ${motor.clave(c)}`);
// ---------- El 0 es siempre el del audio ----------
// La tonalidad «original» de una canción es la de SUS audios (un cover puede estar en otra nota que la de
// la ficha de Keynonia). Los semitonos se cuentan desde ahí.
const notaDe = (t) => TONALIDADES.indexOf((t || '').replace(/m$/, '').replace('C#', 'Db').replace('F#', 'Gb'));
const notaRelativa = (t) => (/m$/.test(t) ? (notaDe(t) + 3) % 12 : notaDe(t));
function fijarTonoAudio(c, tono) {
  if (!tono) return;
  const base = notaDe(c.tonalidad);
  // La nota que se pidió (repertorio de Keynonia o a mano) se mantiene; si nadie pidió otra, queda en 0.
  const pedida = c.tonoPedido ? notaDe(c.tonoPedido) : c.tono && base >= 0 ? (base + c.tono + 120) % 12 : -1;
  const antes = c.tono || 0;
  c.tonalidad = tono;
  c.tonalidadManual = true;
  c.tonoAudioOk = true;
  const d = pedida >= 0 && notaDe(tono) >= 0 ? (pedida - notaDe(tono) + 12) % 12 : 0;
  c.tono = d > TONO_MAX ? d - 12 : d;
  // Corregir la base no cuenta como un cambio de tono para mandar a Keynonia.
  if (repertorio_?.tonos0 && repertorio_.tonos0[c.id] === antes) repertorio_.tonos0[c.id] = c.tono;
}

const tonoPreguntado = new Set();
async function verificarTono(c) {
  if (CONTROL || !c?.tracks.length || soloMidi(c) || c.tonoAudioOk || motor.sonando || tonoPreguntado.has(c.id)) return;
  const votos = {};
  for (const t of c.tracks) {
    const v = delNombre(t.blob?.name || '').tono;
    if (v) votos[v] = (votos[v] || 0) + 1;
  }
  const [deArchivos, veces] = Object.entries(votos).sort((a, b) => b[1] - a[1])[0] || ['', 0];
  const escrita = delNombre(c.titulo).tono || (veces > 1 ? deArchivos : '');
  let oida = '';
  if (!escrita) {
    oida = await motor.oirTono(c);
  }
  if (c.tonoAudioOk || (!escrita && !oida)) return;
  const ficha = c.tonalidad;
  const coincide = ficha && oida && (notaDe(ficha) === notaDe(oida) || notaRelativa(ficha) === notaRelativa(oida));
  if (escrita || !ficha || coincide) return aplicarTonoAudio(c, escrita || (coincide ? ficha : oida), true);
  if (motor.sonando || actual !== c || document.querySelector('dialog[open]')) return;
  tonoPreguntado.add(c.id);
  $('#tonoAudioTexto').textContent = `«${tituloVisible(c)}»: el audio suena en ${oida}, pero la ficha dice ${ficha}.`;
  $('#tonoDelAudio').textContent = `${oida} (como suena)`;
  $('#tonoDeFicha').textContent = `${ficha} (la ficha)`;
  $('#tonoDelAudio').onclick = () => { $('#dTonoAudio').close(); aplicarTonoAudio(c, oida); };
  $('#tonoDeFicha').onclick = () => { $('#dTonoAudio').close(); aplicarTonoAudio(c, ficha); };
  $('#dTonoAudio').showModal();
}
async function aplicarTonoAudio(c, tono, automatico) {
  const antes = c.tono || 0;
  if (automatico) sinPreguntar(c, () => fijarTonoAudio(c, tono)); else fijarTonoAudio(c, tono);
  await datos.guardar(c);
  pintarCanciones();
  if (c.tono !== antes && motor.cancion === c && !motor.sonando) await elegir(c, { cargar: true });
}

async function ponerTonalidad(c) {
  const clave = motor.clave(c);
  const votos = {};
  for (const t of c.tracks) {
    const v = delNombre(t.blob.name || '').tono;
    if (v) votos[v] = (votos[v] || 0) + 1;
  }
  const [deArchivos, veces] = Object.entries(votos).sort((a, b) => b[1] - a[1])[0] || ['', 0];
  let tono = delNombre(c.titulo).tono || (veces > 1 ? deArchivos : '');
  if (!tono) {
    tono = await motor.oirTono(c);
  }
  if (!tono) return sinResultado.add(`${c.id} ${clave}`);
  if (c.tonalidad || c.tonalidadManual) return;
  sinPreguntar(c, () => { c.tonalidad = tono; });
  await datos.guardar(c);
  pintarCanciones();
}

setInterval(marcarMemoria, 250);
// Cada canción del repertorio queda descargada y lista en este equipo, sin preguntar: entra al instante y funciona sin internet.
const faltaPreparar = (x) => x.tracks.length && (!motor.lista(x) || picosGuardados.get(x.id)?.clave !== motor.clave(x) || faltaTono(x));
let precargando = false;
let sinEspacio = '';   // el título de la canción que no cupo, mientras no haya espacio
let avisoListo = 0;
const sinEspacioDe = (e) => e?.name === 'QuotaExceededError';

function pintarDescarga() {
  const conAudios = canciones.filter((x) => x.tracks.length);
  const listas = conAudios.filter((x) => motor.lista(x)).length;
  const pendiente = listas < conAudios.length;
  const listo = !pendiente && performance.now() < avisoListo;
  $('#descarga').hidden = !sinEspacio && !(precargando && pendiente) && !listo;
  $('#descargaTexto').textContent = sinEspacio ? `No hay espacio en este equipo para descargar «${sinEspacio}». Libera espacio.`
    : listo ? '✓ Todo descargado: funciona sin internet'
      : `Descargando en este equipo: ${listas} de ${conAudios.length}. Deja la app abierta.`;
}
setInterval(pintarDescarga, 400);
// Lo que falta por preparar se descarga solo; si no cabía y se liberó espacio, se reintenta.
cada(() => {
  if (precargando || motor.sonando || !canciones.some(faltaPreparar)) return;
  if (sinEspacio && !canciones.some((x) => x.titulo === sinEspacio && faltaPreparar(x))) sinEspacio = '';
  if (!sinEspacio) precargar();
}, 3000);

async function precargar() {
  if (CONTROL || precargando || sinEspacio) return;
  precargando = true;
  const reloj = setInterval(marcarMemoria, 200);
  const fallidas = new Set();
  let hizo = false;
  for (;;) {
    const desde = Math.max(0, canciones.indexOf(actual));
    const enOrden = [...canciones.slice(desde), ...canciones.slice(0, desde)];
    const c = enOrden.find((x) => !fallidas.has(x) && faltaPreparar(x));
    if (!c) break;
    try {
      hizo ||= !motor.lista(c);
      await motor.conTono(c, c.tono);
      await picosDeCancion(c);
      if (faltaTono(c)) await ponerTonalidad(c);
      const nota = notaDePad(c);      // el pad de su tono también queda para usarlo sin internet
      if (nota !== null) pad.guardar(nota).catch(() => {});
    } catch (e) {
      if (sinEspacioDe(e)) { sinEspacio = c.titulo || 'esta canción'; break; }
      registrar('DESCARGA', e);
      fallidas.add(c);
    }
  }
  clearInterval(reloj);
  precargando = false;
  if (hizo && !fallidas.size && !sinEspacio) avisoListo = performance.now() + 6000;
  marcarMemoria();
}

// La onda corre como una huincha: se ven unos 68 segundos y la línea no se mueve: corre la huincha.
// Si se mueve a mano (rueda, dos dedos o arrastrando) se queda ahí 3 segundos y luego vuelve.
const SEGUNDOS_A_LA_VISTA = 68;   // más alto = secciones más cortas
const huincha = { x: 0, ancho: 1, hasta: 0, cancion: null };
// Modo Editar: la línea blanca es la de edición y va donde la dejes con la rueda o arrastrando (no vuelve sola).
// La canción suena con su propia línea (verde). Si editT es null, las dos van juntas.
let editT = null;
const editando = () => editor && !!actual && !mirando();
const aquiEdicion = () => (editando() && editT !== null ? editT : aqui());
const LINEA = 64;   // píxeles desde el borde izquierdo donde queda quieta la línea (lejos del borde, para editar con precisión)
// Al final queda espacio negro, para que la huincha siga corriendo hasta que la canción termine en la línea.
const limitar = (x) => Math.max(0, Math.min(x, huincha.ancho - LINEA));   // sin negro antes de comenzar: solo al final

// Dónde empezaría la vista si la línea estuviera siempre a LINEA píxeles (puede ser negativo cerca del inicio).
const baseVista = () => (editando() && huincha.porSeg ? (editT ?? aqui()) * huincha.porSeg - LINEA : huincha.x);
function mirar(px) {
  if (editando() && huincha.porSeg) {
    editT = Math.max(0, Math.min(largo(), (px + LINEA) / huincha.porSeg));
    huincha.x = limitar(editT * huincha.porSeg - LINEA);
    huincha.hasta = 0;
    return;
  }
  huincha.x = limitar(px);
  huincha.hasta = performance.now() + 3000;
}
// Mover la línea de edición a un instante (teclas, toque).
function irEdicion(t) {
  editT = Math.max(0, Math.min(largo(), t));
  if (huincha.porSeg) huincha.x = limitar(editT * huincha.porSeg - LINEA);
}

$('#visor').addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  mirar(baseVista() + delta * (e.deltaMode === 1 ? 40 : 1));
}, { passive: false });

let arrastre = null;
let huboArrastre = false;
$('#visor').addEventListener('pointerdown', (e) => {
  huboArrastre = false;
  if (!e.button) arrastre = { desde: e.clientX, x: baseVista() };
});
window.addEventListener('pointermove', (e) => {
  if (!arrastre || (!huboArrastre && Math.abs(e.clientX - arrastre.desde) < 6)) return;
  huboArrastre = true;
  mirar(arrastre.x - (e.clientX - arrastre.desde));
});
for (const fin of ['pointerup', 'pointercancel']) window.addEventListener(fin, () => { arrastre = null; });
// Soltar después de arrastrar no cuenta como toque.
$('#visor').addEventListener('click', (e) => { if (huboArrastre) { e.stopPropagation(); huboArrastre = false; } }, true);

function dibujar() {
  const c = $('#onda');
  const w = (c.width = c.clientWidth);
  const h = (c.height = c.clientHeight);
  const g = c.getContext('2d');
  const dur = largo();
  const marcas = $('#marcas');
  if (!dur || !actual) { compasCues?.limpiar(); return; }
  const porSegundo = Math.max(w / dur, w / SEGUNDOS_A_LA_VISTA);
  huincha.ancho = porSegundo * dur;
  const pos = aqui() * porSegundo;
  const vista = mirando() ? actual : motor.cancion;
  if (huincha.cancion !== vista) { Object.assign(huincha, { cancion: vista, x: limitar(pos - LINEA), hasta: 0 }); editT = null; }
  if (!editor && editT !== null) editT = null;
  if (arrastre && huboArrastre) huincha.hasta = performance.now() + 3000;
  if (editando() && editT !== null) {
    huincha.x = limitar(editT * porSegundo - LINEA);      // la vista se queda con la línea de edición
  } else if (performance.now() >= huincha.hasta) {
    // Sigue a la línea; si viene de lejos, vuelve deslizándose.
    const meta = limitar(pos - LINEA);
    const falta = meta - huincha.x;
    huincha.x = Math.abs(falta) < 30 ? meta : huincha.x + falta * 0.18;
  }
  // Todo se dibuja en píxeles enteros: a medio píxel las barras cambian de brillo y la onda parpadea.
  const x0 = Math.round(huincha.x);
  const posEdit = editando() && editT !== null ? editT * porSegundo : pos;
  $('#visor').style.setProperty('--cabeza', `${Math.max(10, Math.round(posEdit) - x0)}px`);
  mapaCues?.pintar(x0, porSegundo);
  automat?.pintar(x0, porSegundo);
  compasCues?.pintar(x0, porSegundo);
  slides?.cuadro(x0, porSegundo);
  marcas.style.width = `${huincha.ancho}px`;
  marcas.style.transform = `translateX(${-x0}px)`;
  // El nombre de la sección se queda a la vista mientras la sección siga en pantalla.
  for (const banda of marcas.children) {
    const nombre = banda.firstElementChild;
    const corrido = Math.max(0, Math.min(x0 - banda.offsetLeft, banda.offsetWidth - 90));
    nombre.style.translate = `${corrido}px`;
  }
  // Líneas de compás
  const r = rejilla(actual), porCompas = pulsosPorCompas(actual);
  // Además de las líneas de compás, los pulsos y, si hay espacio, los medios pulsos.
  const finas = true;   // los pulsos y medios pulsos se ven siempre, y son los que imantan las marcas
  if (finas) {
    const pxPulso = (porSegundo * 60) / (r.bpmEn(aqui()) || actual.bpm || 120);
    const paso = pxPulso >= 36 ? 0.5 : 1;
    for (let p = Math.floor(r.pulsoDe(x0 / porSegundo) / paso) * paso, t = r.tiempoDe(p); t * porSegundo < x0 + w && t < dur; p += paso, t = r.tiempoDe(p)) {
      if (p <= 0) continue;
      g.fillStyle = Math.abs(p - Math.round(p)) < 1e-6 ? '#ffffff1f' : '#ffffff12';
      g.fillRect(Math.round(t * porSegundo) - x0, 0, 1, h);
    }
  }
  g.fillStyle = finas ? '#ffffff4d' : '#ffffff1f';
  for (let p = Math.max(r.inicioCompas(r.pulsoDe(x0 / porSegundo)), 0) || r.siguienteCompas(0), t = r.tiempoDe(p);
    t * porSegundo < x0 + w && t < dur; p = r.siguienteCompas(p), t = r.tiempoDe(p)) {
    if (p > 0) g.fillRect(Math.round(t * porSegundo) - x0, 0, 1, h);
  }
  if (picos.length) {
    const paso = huincha.ancho / picos.length;
    const barra = (px, v) => {
      const alto = Math.max(1, Math.round(v * h * 0.63));
      g.fillRect(px, Math.round((h - alto) / 2), 1, alto);
    };
    // Una columna por píxel, sin huecos (las rayas finas parpadean al correr), con el máximo de lo que abarca.
    for (let x = Math.max(0, x0); x < x0 + w && x < huincha.ancho; x++) {
      const desde = Math.floor(x / paso);
      const hasta = Math.min(picos.length, Math.max(desde + 1, Math.floor((x + 1) / paso)));
      let pico = 0, cuerpo = 0;
      for (let i = desde; i < hasta; i++) {
        pico = Math.max(pico, picos[i].pico);
        cuerpo = Math.max(cuerpo, picos[i].cuerpo);
      }
      const pasado = x < pos;
      g.fillStyle = pasado ? '#4a4d55' : '#7d818c';   // golpes
      barra(x - x0, pico);
      g.fillStyle = pasado ? '#71747c' : '#e4e6ea';   // volumen medio
      barra(x - x0, cuerpo);
    }
  }
  // Lo que queda después del final elegido se ve apagado.
  huincha.porSeg = porSegundo;
  const xFin = actual.fin > 0 && actual.fin < dur ? Math.round(actual.fin * porSegundo) - x0 : Math.round(dur * porSegundo) - x0;
  if (actual.fin > 0 && actual.fin < dur && xFin < w) {
    g.fillStyle = '#000000b8';
    g.fillRect(Math.max(0, xFin), 0, w - Math.max(0, xFin), h);
  }
  const asa = $('#asaFin');
  asa.hidden = !editor || xFin < -12 || xFin > w + 12;
  if (!asa.hidden && !asa.classList.contains('agarrada')) asa.style.left = `${Math.max(14, Math.min(w - 14, xFin))}px`;
  if (posEdit !== pos) {                       // por dónde va la canción, aparte de la línea de edición
    g.fillStyle = '#2fd4a6';
    g.fillRect(Math.round(pos) - x0, 0, 2, h);
  }
  g.fillStyle = mirando() ? '#f2b84b' : '#fff';
  g.fillRect(Math.round(posEdit) - x0, 0, 2, h);
}

// Asa del final de la canción (modo Editar): se arrastra para acortar o alargar la cola.
// Si se baja el dedo mientras se arrastra, el movimiento se vuelve diez veces más fino.
{
  const asa = $('#asaFin');
  asa.onpointerdown = (e) => {
    if (!actual || !huincha.porSeg) return;
    e.preventDefault();
    e.stopPropagation();
    asa.setPointerCapture(e.pointerId);
    asa.classList.add('agarrada');
    const dur = largo();
    const inicioY = e.clientY;
    let x = e.clientX;
    let t = actual.fin > 0 ? Math.min(actual.fin, dur) : dur;
    const r = rejilla(actual), porCompas = pulsosPorCompas(actual);
    asa.onpointermove = (ev) => {
      const fino = ev.clientY - inicioY > 24;
      t = Math.max(1, Math.min(dur, t + ((ev.clientX - x) / huincha.porSeg) * (fino ? 0.1 : 1)));
      x = ev.clientX;
      asa.classList.toggle('fina', fino);
      const visto = fino ? t : lineaCercana(t);
      asa.dataset.t = Math.max(1, Math.min(dur, visto));
      asa.firstElementChild.textContent = reloj(Number(asa.dataset.t));
      asa.style.left = `${Math.round(Number(asa.dataset.t) * huincha.porSeg - huincha.x)}px`;
    };
    asa.onpointerup = asa.onpointercancel = async () => {
      asa.onpointermove = asa.onpointerup = asa.onpointercancel = null;
      asa.classList.remove('agarrada', 'fina');
      if (asa.dataset.t) {
        const nuevo = Number(asa.dataset.t);
        if (nuevo >= dur - 0.05) delete actual.fin; else actual.fin = nuevo;
        delete asa.dataset.t;
        await guardar();
      }
      asa.firstElementChild.textContent = 'Final';
    };
  };
  $('#irAlFin').onclick = () => {
    if (!actual || mirando()) return;
    motor.ir(Math.max(0, (actual.fin > 0 ? Math.min(actual.fin, motor.duracion) : motor.duracion) - 4));
    editT = null;
  };
}

// El tempo que se está oyendo: el de la canción en este punto, cambiado por la línea de tempo si la hay.
function bpmVivo() {
  if (!actual) return undefined;
  const base = actual.tempos ? rejilla(actual).bpmEn(aqui()) : actual.bpm;
  const rel = motor.cancion === actual ? motor.relojDe(actual) : null;
  return rel ? base * rel.rapidez(aqui()) : base;
}

let eraSonando = null;
let refEditor = '';
// El compás que rige en este punto (junto al botón «Compás»).
// El compás y el tono bajo el tempo, arriba: con cambios de compás, el que rige donde va la canción.
function textoCompasArriba() {
  if (!actual) return '';
  return [compasAqui(), actual.tonalidad && `orig. ${actual.tonalidad}`].filter(Boolean).join(' · ');
}
function compasAqui() {
  if (!actual) return '4/4';
  if (!actual.compases?.length) return textoCompas(actual);
  const x = rejilla(actual).compasEn(rejilla(actual).pulsoDe(aqui()));
  return `${x.num}/${x.den}`;
}
// En el celular el botón solo muestra el número, con 4 cifras como máximo (71.50, 108.4).
const bpmBoton = (n) => {
  const v = Number(n);
  if (!esMovil() || !Number.isFinite(v)) return textoBpm(n);
  return v >= 100 ? v.toFixed(1).replace(/\.0$/, '') : v.toFixed(2);
};
function cuadro() {
  dibujar();
  if (editor) { const v = compasAqui(), n = $('#bCompasValor'); if (n.textContent !== v) n.textContent = v; }
  $('#tiempo').firstElementChild.textContent = reloj(aqui());
  if (actual?.tempos || actual?.auto?.master?.tempo?.length) {       // el tempo cambia durante la canción: se muestra el de este punto
    const ahora = bpmBoton(bpmVivo());
    if ($('#bTempo').firstElementChild.textContent !== ahora) $('#bTempo').firstElementChild.textContent = ahora;
  }
  if (actual?.compases?.length) {                                       // cambia el compás durante la canción: arriba se ve el de este punto
    const sub = textoCompasArriba(), n = $('#bTempo').lastElementChild;
    if (n.textContent !== sub) n.textContent = sub;
  }
  $('#tiempo').lastElementChild.textContent = reloj(Math.min(largo(), actual?.fin || Infinity));
  pintarNivel();
  moverDeslizados();
  pintarMedidores();
  if (motor.sonando !== eraSonando) {
    eraSonando = motor.sonando;
    $('#bPlay').innerHTML = ICONOS[eraSonando ? 'stop' : 'play'];
    $('#bPlay').ariaLabel = eraSonando ? 'Pausar' : 'Reproducir';
    $('#bPlay').classList.toggle('sonando', eraSonando);
  }
  const enSec = mirando() ? null : motor.seccionEn(motor.posicion())?.id;
  if (editor && actual) {
    const ref = `${actual.id}|${actual.sections.length}|${[...actual.sections].filter((x) => x.t <= aqui() + 0.05).length}`;
    if (ref !== refEditor) { refEditor = ref; pintarEditor(); }
  }
  daw?.mover(enSec);
  $('#grupoO').classList.toggle('activo', motor.grupos.has('o'));
  $('#grupoB').classList.toggle('activo', motor.grupos.has('b'));
  $('#platillo').classList.toggle('activo', !!motor.bajada);
  $('#playRemix').classList.toggle('activo', motor.remixActivo && motor.sonando);
  for (const b of $('#marcas').children) {
    b.classList.toggle('activo', b.dataset.id === enSec);
    b.classList.toggle('cola', b.dataset.id === motor.enCola);
  }
}

// Si el nombre ya traía la tonalidad o los bpm, no se repiten: la tonalidad va entre paréntesis.
const tituloVisible = (c) => (c.tonalidad && delNombre(c.titulo).titulo) || c.titulo;

function alternarBucle(c) {
  c.enBucle = !c.enBucle;
  pintarCanciones();
  datos.guardar(c);
  aviso(c.enBucle ? `«${tituloVisible(c)}» se repite en bucle` : `«${tituloVisible(c)}» termina al llegar al final`, 3000);
}
let llevandoTarjeta = false, pintarAlSoltar = false;   // con una carátula en la mano la fila no se redibuja: se soltaría sola
function pintarCanciones() {
  if (llevandoTarjeta) { pintarAlSoltar = true; return; }
  $('#canciones').replaceChildren(...canciones.map((c, i) => {
    const titulo = tituloVisible(c);
    const portada = el('span', { className: 'portada', textContent: c.portada || c.portadaUrl || c.conFoto ? '' : titulo });
    portada.style.setProperty('--h', (i * 67 + 205) % 360);
    if (c.portada) portada.style.backgroundImage = `url(${urlPortada(c.portada)})`;
    else if (c.portadaUrl) portada.style.backgroundImage = `url(${JSON.stringify(c.portadaUrl)})`;
    const tonalidad = tonalidadSonando(c);
    const tono = tonalidad ? ` (${tonalidad})` : c.tono ? ` (${c.tono > 0 ? '+' : ''}${c.tono})` : '';
    const puntos = el('span', { className: 'puntos', role: 'button', ariaLabel: `Opciones de ${c.titulo}`, textContent: '⋮',
      onclick: (e) => { e.stopPropagation(); opcionesCancion(c, e.currentTarget); } });
    const asa = el('span', { className: 'asa', role: 'button', ariaLabel: `Mover ${c.titulo}`, title: 'Arrastrar para ordenar', textContent: '⠿',
      onclick: (e) => e.stopPropagation(), onpointerdown: arrastrar });
    const clase = `cancion${c === actual ? ' activo' : ''}${motor.sonando && c === motor.cancion && c !== actual ? ' suena' : ''}`;
    const tarjeta = el('button', { className: clase, onclick: () => tocarTarjeta(c) },
      portada, asa, puntos, el('span', { className: 'numero', textContent: String(i + 1), title: `Canción ${i + 1} del Set List` }), el('span', { className: 'pie', title: c.artista || c.titulo },
        el('span', { textContent: titulo }), el('b', { textContent: tono })));
    // Los círculos entre carátulas: la flecha y la cruz solo si hay una canción después; el platillo y el pad valen por sí solos.
    if (soloMidi(c)) {
      const bucle = el('span', { className: `bucleMidi${c.enBucle ? ' activo' : ''}`, role: 'button', ariaLabel: `Repetir ${c.titulo} en bucle`, ariaPressed: String(!!c.enBucle), innerHTML: ICONOS.bucle,
        title: c.enBucle ? 'En bucle: se repite todo el rato' : 'Tocar para que se repita todo el rato', onclick: (e) => { e.stopPropagation(); alternarBucle(c); } });
      tarjeta.classList.add('deMidi');
      tarjeta.append(bucle);
    }
    const pasa = (c.seguir || c.cruce) && !!canciones[i + 1];
    if (pasa || c.platillosFinales || c.padAlFinal) {
      tarjeta.classList.add('sigue');
      tarjeta.style.setProperty('--orden', canciones.length - i);   // los círculos de cada una quedan sobre la carátula siguiente
      let lugar = 0;
      const apilar = (n) => { n.style.setProperty('--i', lugar); n.style.top = `${8 + 32 * lugar++}px`; tarjeta.append(n); };   // se apilan sin dejar huecos
      if (pasa) apilar(el('span', { className: 'flecha', textContent: '➜', title: 'Pasa sola a la siguiente' }));
      if (pasa && c.cruce) apilar(el('span', { className: 'equis', innerHTML: ICONO_CRUCE, title: 'Transición cruzada' }));
      if (c.platillosFinales) apilar(el('span', { className: 'equis platillos', innerHTML: ICONO_PLATILLO, title: 'Platillos finales' }));
      if (c.padAlFinal) apilar(el('span', { className: 'equis padFinal', textContent: 'PAD', title: c.padModo === 'primera' ? 'Pad hasta la primera sección' : 'Pad permanente' }));
    }
    return tarjeta;
  }), $('#nueva'));
  marcarMemoria();
  $('#dawCancion').replaceChildren(...canciones.map((c, i) => el('option', { value: i, textContent: tituloVisible(c) + (c.tonalidad ? ` (${tonalidadSonando(c)})` : ''), selected: c === actual })));
}

function pintarTodo() {
  $('#bTempo').firstElementChild.textContent = bpmBoton(bpmVivo());
  // Junto al compás, en qué tono está grabado el audio (solo se lee; se cambia en ⋮ con «Editar» activado).
  $('#bTempo').lastElementChild.textContent = textoCompasArriba();
  $('#bpm').value = textoBpm(actual?.bpm);
  ponerCompas('#compas', actual);
  $('#clickGen').checked = !!actual?.clickGen;
  pintarCanciones();
  pintarPistas();
  pintarMezcla();
  pintarSecciones();
  slides?.refrescar();
}

// ---------- Final de canción ----------
// Dos automatizaciones que se cruzan: una sube y la otra baja.
// Platillo solo, sin atril, con la vibración a los lados (distinto del botón «Transición con platillos»).
const ICONO_PLATILLO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="14" rx="7.500" ry="3"/><path d="M9 12.600a3 3.600 0 0 1 6 0M3.500 9a4.500 4.500 0 0 0 0 6M1.800 7a7 7 0 0 0 0 10M20.500 9a4.500 4.500 0 0 1 0 6M22.200 7a7 7 0 0 1 0 10"/></svg>';
const ICONO_CRUCE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 19C12 19 12 5 20 5M4 5C12 5 12 19 20 19"/><g fill="currentColor" stroke="none"><circle cx="4" cy="19" r="2.6"/><circle cx="20" cy="5" r="2.6"/><circle cx="4" cy="5" r="2.6"/><circle cx="20" cy="19" r="2.6"/></g></svg>';
const PAD_ANTES = 8;      // sin secciones: segundos antes del final en que entra el pad
let padPuestoEn = null;
// «Pad solo hasta la primera sección»: el pad puesto por la transición se apaga, con su fundido, cuando la siguiente canción llega a su primera sección real
// (si la primera sección está al comienzo mismo, vale la que sigue).
let padAuto = null;
function primeraSeccion(c) {
  const s = [...(c.sections || [])].sort((a, b) => a.t - b.t).find((x) => x.t > 0.5);
  return s ? s.t : null;
}
cada(() => {
  if (!padAuto) return;
  if (pad.activa() === null) { padAuto = null; return; }   // se apagó a mano
  const h = padAuto.hasta;
  if (!h || h.t === null || !motor.sonando || motor.cancion?.id !== h.id) return;
  if (motor.posicion() >= h.t) { padAuto = null; pad.parar(); pintarPad(); }
}, 100);
function padEnTonoDe(c) {
  const n = notaDePad(c);
  if (n === null) return;
  pad.poner(n).then(pintarPad).catch(errorPad);
}
// Dónde entra: al empezar «Final» o «Ending»; si no hay, al empezar la última sección.
// Las secciones sin sonido (una marca sobre puro silencio) no cuentan.
// Sin secciones suficientes, unos segundos antes del final.
let entradaHecha = { clave: '', t: 0 };
function entradaDelPad(c) {
  const clave = `${c.id}|${motor.fin}|${JSON.stringify([c.sections, c.tracks.map((x) => x.clips)])}`;
  if (entradaHecha.clave === clave) return entradaHecha.t;
  const todas = (c.sections || []).filter((s) => s.t < motor.fin - 0.2).sort((a, b) => a.t - b.t);
  const hastaDe = (s) => todas[todas.indexOf(s) + 1]?.t ?? motor.fin;
  // Llena: suena al menos un segundo (o media sección, si es muy corta); la cola de la nota anterior no basta.
  const llenas = todas.filter((s) => motor.segundosSonando(s.t, hastaDe(s)) >= Math.min(1, (hastaDe(s) - s.t) / 2));
  // Tampoco cuenta la marca de «Intro» o «comienzo» puesta al final para que Keynonia vuelva arriba:
  // encima de ella suena a lo más la cola de la canción.
  const vuelta = (s) => s !== todas[0] && /^(intro|inicio|comienzo|conteo|count)/i.test(String(s.name).trim())
    && motor.segundosSonando(s.t, hastaDe(s)) < 8;
  while (llenas.length > 1 && vuelta(llenas.at(-1))) llenas.pop();
  const final = llenas.filter((s) => /^(final|ending|fin|end)\b/i.test(String(s.name).trim())).pop();
  const t = final ? final.t : todas.length > 1 && llenas.length ? llenas.at(-1).t : motor.fin - PAD_ANTES;
  entradaHecha = { clave, t };
  return t;
}
cada(() => {
  const c = motor.cancion;
  if (!c?.padAlFinal || !motor.sonando) return;
  const inicio = entradaDelPad(c);
  if (motor.posicion() < inicio) { padPuestoEn = null; return; }
  // Si va a volver a una parte anterior, la canción todavía no se está acabando.
  // Repetir la sección final en sí no cuenta: el pad entra igual.
  const salto = motor.proximoSalto();
  if (padPuestoEn === c.id || (['bucle', 'cola'].includes(salto?.tipo) && salto.a < inicio - 0.2)) return;
  padPuestoEn = c.id;
  // Un pad que ya estaba sonando se deja como está.
  if (pad.activa() === null) { padEnTonoDe(c); padAuto = c.padModo === 'primera' ? { hasta: null } : null; }
}, 250);

// Al pasar sola a la siguiente, avisa a Keynonia con la nota MIDI 120 por la salida de la pista
// KEYNONIA de la canción que termina. La envía la app; no se agrega nada a la pista.
const NOTA_SIGUIENTE = 120;
const ES_KEYNONIA = /ke[yi]non[ií]a/i;
// Además del MIDI, el mismo aviso sale por internet a Keynonia (si hay repertorio de Keynonia,
// sesión y permiso: administrador o delegado).
const conSlides = (t) => {   // ¿la sección que está en ese instante tiene slides marcados?
  return seccionMarcada(motor.cancion, t);
};
const cancionQueSuena = () => {
  const c = motor.cancion, i = canciones.indexOf(c);
  return i < 0 ? null : { cancion_id: c.cancion_id || null, mi_id: lugarEnRep(c) || null, titulo: c.titulo || '', posicion: i + 1 };
};
const difundirNota = (nota, en = 0, slides = false) => difusion.avisar(repertorio_?.id ? repertorio_ : null, nota, en, slides, cancionQueSuena());   // sin repertorio, va por el canal de Mis canciones
// El aviso sale un golpe antes: vale la sección que se anuncia (`t`), no la que todavía suena.
motor.alNotaMidi = (m, nota, en, t = motor.posicion() + en) => { if (ES_KEYNONIA.test(m.name ?? m.nombre ?? '')) difundirNota(nota, en, conSlides(t)); };

difusion.alInformar((texto) => aviso(texto, 6000));
// Cada vez que cambia la canción que suena (siguiente, salto con doble toque, reordenar…), Keynonia recibe «abre la canción N».
// Al abrir un repertorio solo se toma nota de cuál es: no se avisa.
let avisadaPos = { rep: null, id: null };
cada(() => {
  const c = motor.cancion, rid = repertorio_?.id || null;
  if (!c || !rid || abriendoRep || avisadaPos.rep !== rid) { avisadaPos = { rep: rid, id: c?.id ?? null }; return; }
  if (avisadaPos.id === c.id) return;
  avisadaPos.id = c.id;
  const i = canciones.indexOf(c);
  if (i >= 0) difusion.avisarCancion(repertorio_, { posicion: i + 1, total: canciones.length, cancionId: c.cancion_id, miId: lugarEnRep(c), titulo: c.titulo });
}, 300);
// Las marcas de slides: el proyectero recibe cada una dos tiempos antes de que se cante.
const avisarSlides = crearAvisador({ motor, callar: difusion.sinSlide, avisar: (c, m) => difusion.avisarSlide(repertorio_, { cancionId: c.cancion_id, miId: lugarEnRep(c), titulo: c.titulo, posicion: canciones.indexOf(c) + 1, ...m }) });
cada(() => avisarSlides(!!repertorio_?.id && !abriendoRep && !slides?.editando() && canciones.includes(motor.cancion)), 50);
// Mientras suena se repite la última orden, para el proyectero que se abrió tarde o se quedó sin internet.
cada(() => difusion.latido(motor.sonando && repertorio_?.id && repertorio_.org && !abriendoRep && !slides?.editando() && canciones.includes(motor.cancion) ? repertorio_ : null), 250);
// El proyectero abre, cambia y cierra junto con Multipista: se cuenta qué repertorio está puesto y qué canción está abierta.
// Por ahora SOLO en la versión de Pruebas: en la real y en el programa instalado no hace nada (Matías, 29-12-2026).
const mirarPuesto = esPrueba && !CONTROL ? crearPuesto({ api: nube.api, difundir: nube.difundir, manda: difusion.manda }) : null;
if (mirarPuesto) cada(() => {
  if (!listaPuesta || !repLeido || !nube.correo()) return;
  if (abriendoPuesto) return void mirarPuesto({ org: abriendoPuesto.org, rep: abriendoPuesto.id });
  if (abriendoRep) return;
  // Con la música detenida vale la que se acaba de tocar, aunque sus audios todavía se estén cargando.
  const abierta = motor.sonando ? motor.cancion : actual;
  const r = repertorio_?.id && repertorio_.org ? repertorio_ : null, c = canciones.includes(abierta) ? abierta : null;
  if (r && !c && canciones.length) return;   // la canción todavía se está abriendo
  // Al ordenar, Keynonia se entera de inmediato (sin esto, en la próxima vuelta de 2 segundos).
  if (r?.deKeynonia && r.ids && r.ids.length === canciones.length && canciones.every((x) => r.ids.includes(x.id)) && canciones.some((x, i) => x.id !== r.ids[i])) subirRepertorio();
  mirarPuesto(r && { org: r.org, rep: r.id, cancion: c && lugarEnRep(c), filas: r.filas || r.firma });
}, 300);
// Una canción sin secciones de Keynonia no tiene nada que avisar: se dice, en vez de callar.
let sonabaAntes = null;
cada(() => {
  const c = motor.sonando ? motor.cancion : null;
  if (!c || !motor.midiDe) { sonabaAntes = null; return; }
  if (c !== sonabaAntes) { sonabaAntes = c; difusion.olvidar(); }   // cada vez que parte, se vuelve a decir
  if (!nube.correo()) return difusion.informar('Keynonia: inicia sesión en Cuenta para avisar');
  const hay = motor.midiDe(c).some((m) => ES_KEYNONIA.test(m.name ?? m.nombre ?? '') && !m.mute && (m.marcas?.length || m.notas.length));
  if (!hay) difusion.informar(`Keynonia: «${c.titulo}» no tiene secciones enlazadas, no se avisa`);
}, 1000);

// Lo mismo, para los aparatos de la red local (el Puente), que funciona sin internet.
cada(() => {
  const c = motor.cancion;
  if (!c || (delegacion.delegado().cargado && !delegacion.puedeMandar())) return;
  const lista = [...(c.sections || [])].sort((a, b) => a.t - b.t);
  const pos = motor.posicion() + (motor.sonando ? 0.3 : 0.01);
  puenteRed.contar({
    titulo: c.titulo || '', tono: tonoDeAqui(c) || '',
    secciones: lista.map((s) => ({ nombre: s.name, color: s.color })),
    aqui: lista.findLastIndex((s) => s.t <= pos),
  });
}, 250);

function avisarSiguiente(c) {
  const pista = (c.midi || []).find((m) => ES_KEYNONIA.test(m.name ?? m.nombre ?? ''));
  if (!pista?.mute) difundirNota(NOTA_SIGUIENTE);
  const salida = puertoKeynonia(midi.salidas()) || pista?.salida;
  if (!salida || pista?.mute) return;
  if (!midi.salidaActiva(salida)) return aviso(`La salida MIDI «${salida}» está apagada`, 5000);
  const canal = pista?.canal || 1;
  const ahora = motor.ctx.currentTime;
  midi.nota(salida, canal, NOTA_SIGUIENTE, 127, ahora);
  midi.apagar(salida, canal, NOTA_SIGUIENTE, ahora + 0.15);
}

const TIEMPOS_DE_CRUCE = 2;   // de partida, la siguiente entra cuando quedan estos tiempos del último compás
const COMPASES_DE_MARGEN = 4;    // la transición se juega en los últimos 4 compases de la canción
const siguienteDe = (c) => {
  const s = (c.seguir || c.cruce) && canciones[canciones.indexOf(c) + 1];
  return s && s.tracks.length ? s : null;
};

async function pasarSiguiente(c, cruce = 0) {
  if (c.padAlFinal && pad.activa() === null) { padEnTonoDe(c); padAuto = c.padModo === 'primera' ? { hasta: null } : null; }
  const siguiente = siguienteDe(c);
  if (!siguiente) return;   // el pad, si está, queda sonando
  avisarSiguiente(c);
  if (cruce) motor.soltarDeAPoco(cruce);
  const mirada = actual !== c && actual !== siguiente ? actual : null;
  await elegir(siguiente, { cargar: true });
  if (motor.cancion !== siguiente) return;
  if (pad.activa() !== null) padEnTonoDe(siguiente);   // el pad cambia al tono de la nueva
  if (padAuto && pad.activa() !== null) padAuto.hasta = { id: siguiente.id, t: primeraSeccion(siguiente) };
  await motor.reproducir(cruce || undefined);
  if (mirada) ver(mirada);   // quien estaba mirando otra, la sigue mirando
}
motor.alTerminar = () => { if (motor.cancion) pasarSiguiente(motor.cancion); };

// Dónde termina de verdad la música: el silencio que quede al final del audio no cuenta.
function finDeMusica() {
  const forma = picosGuardados.get(motor.cancion?.id)?.lista || [];
  for (let i = forma.length - 1; i >= 0; i--) {
    if (forma[i].cuerpo > 0.01) return Math.min(motor.fin, ((i + 1) / forma.length) * motor.duracion);
  }
  return motor.fin;
}
cada(() => {
  const c = motor.cancion;
  if (!c?.cruce || !motor.sonando || porCargar || motor.remixActivo || !siguienteDe(c)) return;
  if (['bucle', 'cola'].includes(motor.proximoSalto()?.tipo)) return;
  const r = rejilla(c);
  const tiempo = 60 / r.bpmEn(motor.fin);
  // El final es el de la canción (la marca «Final» o el del audio), no donde se apaga la música: así los compases de la última sección cuentan completos.
  const fin = Math.min(motor.fin, r.tiempoDe(Math.max(1, Math.round(r.pulsoDe(motor.fin) / pulsosPorCompas(c))) * pulsosPorCompas(c)));
  const cruce = Math.min(Math.min(c.cruceTiempos || TIEMPOS_DE_CRUCE, COMPASES_DE_MARGEN * pulsosPorCompas(c)) * tiempo, fin / 2);
  // Se adelanta lo que tarda el audio en partir, para que entre justo en el tiempo.
  if (motor.posicion() >= fin - cruce - 0.06) pasarSiguiente(c, cruce);
}, 20);

// «Platillos finales»: el platillo llega a su punto más alto justo en la transición a la siguiente canción y sigue sonando después.
cada(() => {
  const c = motor.cancion;
  if (!c?.platillosFinales || !motor.sonando || porCargar || motor.remixActivo || motor.finalesArmados()) return;
  if (['bucle', 'cola'].includes(motor.proximoSalto()?.tipo)) return;
  let t = motor.fin;                       // sin cruce, la siguiente entra cuando esta termina
  if (c.cruce && siguienteDe(c)) {                           // con cruce, cuando empieza a entrar la siguiente
    const r = rejilla(c);
    const tiempo = 60 / r.bpmEn(motor.fin);
    const fin = Math.min(motor.fin, r.tiempoDe(Math.max(1, Math.round(r.pulsoDe(motor.fin) / pulsosPorCompas(c))) * pulsosPorCompas(c)));
    t = fin - Math.min(Math.min(c.cruceTiempos || TIEMPOS_DE_CRUCE, COMPASES_DE_MARGEN * pulsosPorCompas(c)) * tiempo, fin / 2);
  }
  // Si la canción tiene sección Final o Ending, el platillo empieza justo cuando ella empieza (es el golpe terminal).
  const golpe = c.sections.filter((x) => /^(final|ending)\b/i.test(String(x.name).trim()) && x.t < t - 0.2).sort((a, b) => b.t - a.t)[0];
  const pos = motor.posicion();
  if (golpe) { if (pos >= golpe.t - 0.05 && pos < golpe.t + 1) motor.platilloFinales(t, golpe.t); return; }
  if (pos >= t - CIMA_FINAL - 0.05) motor.platilloFinales(t);
}, 20);

// ---------- Controles ----------
// Si la canción está enlazada con Keynonia pero el aviso de secciones no tiene por dónde salir, se dice en vez de fallar en silencio.
function revisarSalidaKeynonia() {
  const c = motor.cancion;
  const p = c && motor.midiDe?.(c).find((m) => m.interna || /ke[yi]non[ií]a/i.test(m.name ?? m.nombre ?? ''));
  if (!p) return;
  if (!p.salida || !midi.salidas().some((n) => n === p.salida)) return aviso('No encuentro el puerto MIDI «keynonia»: revisa que esté conectado y que el navegador tenga permiso MIDI', 7000);
  if (p.mute) return aviso('La pista KEYNONIA está silenciada (botón M en el DAW): no avisa a Keynonia', 7000);
  if (!midi.salidaActiva(p.salida)) aviso(`La salida MIDI «${p.salida}» está apagada: actívala para avisar a Keynonia`, 7000);
}
let remoto = null;   // manejar otro equipo desde este (se crea al final)
const alternar = async () => {
  if (mirando()) await volver();
  if (!motor.sonando && !CONTROL) revisarSalidaKeynonia();
  return motor.sonando ? motor.pausar() : motor.reproducir();
};
const detener = async () => {
  if (mirando()) await volver();
  motor.detener();
  editT = null;
  slides?.alMover();
};

// El rango donde suena natural: la original es 0, hasta 5 medios tonos más agudo y 6 más grave.
const TONO_MIN = -6, TONO_MAX = 5;
async function ponerTono(c, pedido) {
  const nuevo = Math.max(TONO_MIN, Math.min(TONO_MAX, pedido));
  if (!c || nuevo === (c.tono || 0)) return;
  c.tono = nuevo;
  delete c.tonoPedido;   // ahora manda lo elegido a mano
  await datos.guardar(c);
  pintarTodo();
  if (c !== motor.cancion) return;   // las demás se calculan cuando se abren
  aviso('Cambiando el tono…', 0);
  motor.caminoTono = null;
  await motor.cambiarTono(nuevo);
  const camino = { preparado: ' · tono preparado', dispositivo: ' · calculado con tu dispositivo', mixto: ' · en parte preparado' }[motor.caminoTono] || '';
  aviso(`Tono ${nuevo > 0 ? '+' : ''}${nuevo}${camino}`);
}
const tono = (d) => actual && ponerTono(actual, (actual.tono || 0) + d);

$('#bPlay').onclick = alternar;
$('#bInicio').onclick = detener;
$('#bFade').onclick = () => motor.alternarMusica();
$('#canalMaster .recorrido').append(crearCandado());
aplicarCandado();
$('#master').oninput = (e) => motor.volumenGeneral(aGanancia(Number(e.target.value)));
$('#master').ondblclick = (e) => { e.target.value = CERO; motor.volumenGeneral(1); };
$('#bBajar').onclick = () => motor.empujar(-1);
$('#bSubir').onclick = () => motor.empujar(1);
// Repetir una sola vez: al llegar al final de esa sección vuelve a su comienzo y después sigue la canción.
function repetirUnaVez(s) {
  if (mirando()) return aviso('Esa canción no está sonando');
  motor.repetirUna = motor.repetirUna === s.id ? null : s.id;
  pintarSecciones();
}
motor.alRepetirUna = () => pintarSecciones();
$('#unaVez').onclick = async () => {
  if (mirando()) await volver();
  const sec = motor.seccionEn(motor.posicion());
  if (!sec) return aviso('Marca una sección primero');
  repetirUnaVez(sec);
};
$('#bucle').onclick = async () => {
  if (mirando()) await volver();
  const sec = motor.seccionEn(motor.posicion());
  if (!sec) return aviso('Marca una sección primero');
  motor.repetir = motor.repetir === sec.id ? null : sec.id;
  pintarSecciones();
};
$('#grupoO').onclick = () => motor.alternarGrupo('o');
$('#grupoB').onclick = () => motor.alternarGrupo('b');
$('#platillo').onclick = () => motor.armarBajada();
$('#bloqueo').onclick = () => { bloqueado = !bloqueado; pintarSecciones(); };
// Las canciones de la nube no se pueden sacar como archivo.
// Datos para saber qué versión corre y cómo se ve la pantalla (útil en el celular).
// El número del instalador viene en la identificación del programa de Windows; en el navegador y el celular no hay instalador.
const PROGRAMA = (/Multipista\/([\d.]+)/.exec(navigator.userAgent) || [])[1];
const nombrePrograma = () => (PROGRAMA ? `Multipista ${PROGRAMA}` : 'Multipista web');
function pintarInfoVersion() {
  $('#infoPrograma').textContent = nombrePrograma();
  const sonda = el('div', { style: 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)' });
  document.body.append(sonda);
  const c = getComputedStyle(sonda);
  const margen = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map((x) => parseInt(x) || 0).join('/');
  sonda.remove();
  const v = (document.querySelector('script[type=importmap]')?.textContent.match(/app\.js\?v=(\d+)/) || [])[1] || '?';
  $('#infoVersion').textContent = `Versión ${v} · ${innerWidth}×${innerHeight} de ${screen.width}×${screen.height} · cámara ${margen} · ${document.body.classList.contains('movil') ? 'celular' : 'normal'} · ${document.fullscreenElement ? 'pantalla completa' : 'con barra'} · ${pantallaEncendida ? 'no se apaga' : 'se puede apagar'}`;
}
$('#dAjustes').addEventListener('toggle', pintarInfoVersion);
setTimeout(pintarInfoVersion, 1500);
setInterval(pintarInfoVersion, 3000);
$('#copiarRegistro').onclick = async () => {
  try { await navigator.clipboard.writeText(`${nombrePrograma()} · ${$('#infoVersion').textContent}\n${registroEnTexto()}`); aviso('Registro copiado', 3000); } catch { aviso('No se pudo copiar', 3000); }
};
// El aviso de versión nueva del programa de Windows. En la web y en el celular no existe: ahí se actualiza sola.
crearVersionNueva({
  puente: window.escritorioActualizar, franja: $('#franjaVersion'), boton: $('#buscarVersion'), aviso,
  sonando: () => motor.sonando || pad.activa() !== null,
  impide: () => (subiendo ? 'Espera a que termine de subir la canción' : abriendoRep || subiendoRep ? 'Espera a que termine de cargar el repertorio' : borrador() || slides?.editando() ? 'Primero guarda lo que estás editando' : ''),
});
document.body.append($('#menuAjustes'));   // fuera del encabezado, para que nada lo recorte
function pintarSw(boton, activo) {
  boton.classList.toggle('active', !!activo);
  boton.setAttribute('aria-checked', String(!!activo));
}
const abrirConfiguraciones = () => {
  irAPestana('audio');
  pintarParejo();
  pintarSw($('#pantalla'), !!document.fullscreenElement);
  pintarSw($('#registroSw'), registroActivo());
  $('#avisoRegistro').hidden = registroActivo();
  $('#dAjustes').showModal();
  detectarSalidas();
};
// Volumen parejo: el programa iguala las canciones.
function pintarParejo() { pintarSw($('#parejo'), motor.parejo); }
$('#parejo').onclick = () => {
  motor.parejo = !motor.parejo;
  if (!ajustesRep?.cambiar('parejo', motor.parejo)) guardarEnEquipo({ parejo: motor.parejo });
  motor.aplicarMezcla();
  pintarParejo();
};
// Registro de errores: encendido de fábrica. Apagado, el creador no tiene cómo ver qué falló.
$('#registroSw').onclick = () => {
  const si = !registroActivo();
  ponerRegistro(si);
  pintarSw($('#registroSw'), si);
  $('#avisoRegistro').hidden = si;
};
$('#bAjustes').onclick = () => {
  // Asignando MIDI: solo se puede guardar o ajustar; lo demás queda en gris hasta terminar.
  const mapeando = controlador.activo();
  $('#maMidi span').textContent = mapeando ? 'Guardar configuración MIDI' : 'MIDI controlador';
  $('#maMidiAjustes').hidden = !mapeando;
  for (const b of $('#menuAjustes').querySelectorAll('.mpFila')) {
    if (b.id === 'maReconectar') continue;
    const suya = b.id === 'maMidi' || b.id === 'maMidiAjustes';
    b.disabled = mapeando && !suya;
    b.classList.toggle('encendido', mapeando && suya);
  }
  const m = $('#menuAjustes'); m.hidden = !m.hidden;   // en el celular: un menú con Configuraciones y MIDI controlador
  const b = $('#bAjustes').getBoundingClientRect();
  m.style.top = (b.bottom + 6) + 'px'; m.style.right = '8px';
  pintarRespaldo();
  $('#maCatalogo').hidden = true;                          // publicar en el catálogo: solo la cuenta maestra
  esMaestra().then((es) => { $('#maCatalogo').hidden = !es; });
};
$('#maReconectar').onclick = () => { $('#menuAjustes').hidden = true; reconectarMidi(); };
$('#midiReconectar').onclick = () => reconectarMidi();
$('#maMidiAjustes').onclick = () => { $('#menuAjustes').hidden = true; controlador.ajustes(); };
$('#maConfig').onclick = () => { $('#menuAjustes').hidden = true; abrirConfiguraciones(); };
$('#maMidi').onclick = () => { $('#menuAjustes').hidden = true; controlador.alternar(); };
$('#maNube').onclick = () => { $('#menuAjustes').hidden = true; abrirFichaNube('nube'); };
$('#maCatalogo').onclick = () => { $('#menuAjustes').hidden = true; abrirFichaNube('catalogo'); };
$('#maCargar').onclick = () => { $('#menuAjustes').hidden = true; $('#importar').click(); };
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#menuAjustes, #bAjustes')) $('#menuAjustes').hidden = true; });
$('#bTempo').onclick = () => $('#dTempo').showModal();
$('#ritmoMas').onclick = (e) => { e.stopPropagation(); abrirRitmo($('#bTempo')); };
let destino = null;   // la canción sin audios a la que se le están subiendo
let reemplazoDe = null;   // la canción a la que se le cambian los audios desde Ableton
const pedirAudios = (c) => {
  destino = c;
  reemplazoDe = null;
  $('#nuevaTono').value = '';
  $('#filaTono').hidden = !!c?.tonalidad;
  $('#nuevaNube').hidden = !!c;
  $('#nuevaVivo').hidden = !!c;
  $('#nuevaMias').hidden = !!c;
  $('#dNueva').showModal();
};
$('#nueva').onclick = () => pedirAudios(null);
$('#nuevaTono').append(el('option', { value: '', textContent: 'Automática' }),
  ...TONALIDADES.flatMap((t) => [t, `${t}m`]).map((t) => el('option', { value: t, textContent: t })));
// La tonalidad elegida a mano manda sobre la que se detecta sola.
function ponerTonoElegido(c, tono) {
  if (!tono) return;
  fijarTonoAudio(c, tono);
}

// ➕ Desde el computador: los audios quedan solo en este equipo.
$('#nuevaLocal').onchange = async (e) => {
  const todos = [...e.target.files], midis = todos.filter(esMidi), archivos = todos.filter((f) => !esMidi(f));
  e.target.value = '';
  if (!todos.length) return;
  if (!archivos.length) { $('#dNueva').close(); return crearDeMidis(midis, destino); }     // solo MIDI: sin audios no hay derechos que declarar
  if (!(await pedirDerechos())) return;
  const tono = $('#nuevaTono').value;
  const donde = dondeGuardar();
  $('#dNueva').close();
  const ya = destino;
  if (ya) await elegir(ya); else await nuevaCancion();
  ponerTonoElegido(actual, tono);
  const cargo = await agregarPistas(archivos);
  if (!cargo && !ya && actual && !actual.tracks.length) return eliminar(actual, true);   // no queda una canción vacía
  if (cargo && midis.length) await ponerMidis(actual, midis);
  if (ya) ya.sinAudios = !ya.tracks.length;
  else if (actual?.tracks.length) despuesDeCrear(actual, donde);
};

// ---------- Proyectos solo MIDI ----------
// Sin audio no hay nada que marque el tiempo: se agrega una pista de silencio que llega hasta la última nota (compás completo).
// Su borde derecho se estira en la vista DAW para que dure lo que se quiera.
const esMidi = (f) => /\.midi?$/i.test(f.name) || /^audio\/(x-)?midi?$/.test(f.type);
const finDeNotas = (c) => Math.max(0, ...(c.midi || []).flatMap((m) => m.notas.map((n) => n.t + (n.dur || 0))));
function largoDeMidi(c) {
  const r = rejilla(c), porCompas = pulsosPorCompas(c);
  return Math.round(r.tiempoDe(Math.max(2, Math.ceil(r.pulsoDe(finDeNotas(c)) / porCompas - 0.01)) * porCompas) * 1000) / 1000;
}
const pistaDeSilencio = (c) => ({ id: datos.nuevoId(), ch: 'otros', name: 'Duración MIDI', blob: new Blob([]), silencio: largoDeMidi(c) });
async function ponerMidis(c, archivos) {
  const malos = [];
  let notas = 0;
  for (const f of archivos) {
    try {
      const m = analizarMidi(await f.arrayBuffer());
      if (!m.notas.length) throw new Error('sin notas');
      c.midi = [...(c.midi || []), ...pistasDeMidi(m, c, 0, f.name.replace(/\.midi?$/i, ''), midi.activas()[0] || '')];
      notas += m.notas.length;
    } catch { malos.push(f.name); }
  }
  if (malos.length) aviso(`No tienen notas MIDI o no se pudieron leer: ${malos.join(', ')}`, 8000);
  if (notas) { await datos.guardar(c); if (c === actual) daw?.pintar(); }
  return notas;
}
async function crearDeMidis(archivos, ya = null) {
  const c = ya && canciones.includes(ya) ? ya : datos.cancionNueva(archivos[0].name.replace(/\.midi?$/i, ''), Date.now());   // 120 BPM, 4/4
  if (!(await ponerMidis(c, archivos))) return;
  await terminarMidi(c, c === ya);
}
async function terminarMidi(c, ya) {
  if (!c.tracks.length) c.tracks = [pistaDeSilencio(c)];
  delete c.sinAudios;
  if (!ya) { c.aMano = true; c.guardarEn = 'local'; canciones.push(c); }
  await datos.guardar(c);
  await elegir(c);
  const sinSalida = c.midi.every((m) => !m.salida);
  aviso(`Proyecto MIDI listo: dura ${reloj(largo())}. ${sinSalida ? 'Elige su salida MIDI en la vista DAW. ' : ''}Con ↻ en la carátula se repite`, 9000);
}
// Estirar o acortar la pista de silencio.
async function alargarSilencio(t, segundos) {
  const c = actual;
  if (!c?.tracks.includes(t) || !t.silencio) return;
  const donde = motor.cancion === c ? motor.posicion() : 0;
  if (motor.sonando && motor.cancion === c) motor.pausar();
  t.silencio = Math.round(Math.max(1, Math.min(MAX_SILENCIO, segundos)) * 1000) / 1000;
  await datos.guardar(c);
  await elegir(c);
  if (motor.cancion === c && !motor.sonando) motor.ir(Math.min(donde, Math.max(0, motor.duracion - 0.05)));
  daw?.pintar();
}
// Si se agregan notas más allá del final, el proyecto se alarga solo.
async function alcanzarNotas() {
  const t = soloMidi(actual) && actual.tracks[0];
  if (t && finDeNotas(actual) > t.silencio + 0.01) await alargarSilencio(t, largoDeMidi(actual));
}

// ➕ Desde Ableton: se elige la carpeta del proyecto (Chrome se abre donde se eligió la última vez),
// el .als se busca adentro y cada audio se encuentra por la ruta que guardó Ableton. Solo si algún
// audio está en otra parte se pide esa carpeta.
let ableton = null;
const puedeRecordar = 'showDirectoryPicker' in window;
const minus = (t) => t.toLowerCase();

async function buscarProyectos(dir, nivel = 0, salida = []) {
  for await (const h of dir.values()) {
    if (h.kind === 'file' && /\.als$/i.test(h.name) && !h.name.startsWith('.')) salida.push({ h, dir });
    else if (h.kind === 'directory' && nivel < 3 && !/^(backup$|\.)/i.test(h.name)) await buscarProyectos(h, nivel + 1, salida);
  }
  return salida;
}

// Dos caminos: la carpeta del proyecto (se busca el .als adentro) o el archivo .als directo.
$('#nuevaAbleton').onclick = () => {
  if (!puedeRecordar) return $('#nuevaAbletonArchivo').click();
  $('#dModoAbleton').showModal();
};
$('#modoCarpeta').onclick = () => { $('#dModoAbleton').close(); elegirCarpetaAbleton(); };

async function elegirCarpetaAbleton() {
  const tono = $('#nuevaTono').value;
  let carpeta;
  try {
    carpeta = await showDirectoryPicker({ id: 'proyecto-ableton', mode: 'read' });
  } catch {
    return;   // canceló
  }
  $('#dNueva').close();
  esperando('Buscando el proyecto');
  const proyectos = (await buscarProyectos(carpeta)).sort((a, b) => a.h.name.localeCompare(b.h.name));
  progreso(null);
  if (!proyectos.length) return aviso(`No hay ningún proyecto de Ableton (.als) en «${carpeta.name}»`, 7000);
  const abrir = async (p) => abrirProyecto(await p.h.getFile(), tono, [p.dir, carpeta]);
  $('#listaProyectos').replaceChildren(...proyectos.map((p) => el('button', {
    className: 'tecla opcion', textContent: p.h.name.replace(/\.als$/i, ''),
    onclick: () => { $('#dProyectos').close(); abrir(p); },
  })));
  $('#dProyectos').showModal();
}

// Sin el selector de carpetas (otro navegador): se elige el .als y luego la carpeta de audios.
$('#nuevaAbletonArchivo').onchange = (e) => {
  const als = e.target.files[0];
  e.target.value = '';
  if (!als) return;
  const tono = $('#nuevaTono').value;
  $('#dNueva').close();
  abrirProyecto(als, tono, []);
};

async function abrirProyecto(als, tono, raices, handle = null) {
  esperando('Leyendo el proyecto');
  try {
    ableton = { p: await leerAls(als), titulo: als.name.replace(/\.als$/i, ''), tono, faltan: [], handle, derechos: false };
  } catch (err) {
    progreso(null);
    return aviso(`No se pudo leer el proyecto: ${err.message}`, 8000);
  }
  ableton.faltan = [...ableton.p.archivos];
  if (!ableton.faltan.length) {
    if (ableton.p.midi.length) return crearDesdeAbleton();       // solo MIDI: sin audios no hay derechos que declarar
    progreso(null);
    return aviso('Ese proyecto no tiene audios ni notas MIDI en la vista Arreglo de Ableton', 8000);
  }
  progreso(null);
  if (!(await pedirDerechos())) return;
  ableton.derechos = true;
  await buscarEn(raices);
}

async function buscarEn(raices) {
  esperando('Buscando los audios');
  for (const raiz of raices) {
    if (!ableton.faltan.length) break;
    await buscarAudios(raiz, ableton.faltan);
    ableton.faltan = ableton.p.archivos.filter((a) => !a.file);
  }
  if (!ableton.faltan.length) return crearDesdeAbleton();
  progreso(null);
  pedirCarpeta();
}

function pedirCarpeta() {
  const ruta = ableton.faltan[0].ruta.replace(/[\\/][^\\/]*$/, '');
  const n = ableton.faltan.length;
  $('#pasoAudios').textContent = ableton.handle && !ableton.p.archivos.some((a) => a.file)
    ? 'Para leer los audios, elige la carpeta del proyecto (se abre donde está el archivo)'
    : `${n === 1 ? 'Falta 1 audio' : `Faltan ${n} audios`}. Elige la carpeta donde está${n === 1 ? '' : 'n'}`;
  $('#rutaAudios').textContent = ruta;
  $('#rutaAudios').hidden = !ruta;
  $('#usarRaiz').hidden = !puedeRecordar;
  $('#otraCarpeta').hidden = puedeRecordar;
  $('#sinFaltantes').hidden = !ableton.p.archivos.some((a) => a.file);
  $('#dAudiosAbleton').showModal();
}

$('#usarRaiz').onclick = async () => {
  let raiz;
  try {
    raiz = await showDirectoryPicker({ id: 'audios-ableton', mode: 'read', ...(ableton.handle ? { startIn: ableton.handle } : {}) });
  } catch {
    return;   // canceló
  }
  $('#dAudiosAbleton').close();
  buscarEn([raiz]);
};
$('#sinFaltantes').onclick = () => {
  $('#dAudiosAbleton').close();
  crearDesdeAbleton();
};
$('#carpetaAbleton').onchange = (e) => {
  const archivos = [...e.target.files];
  e.target.value = '';
  if (!archivos.length) return;
  $('#dAudiosAbleton').close();
  asignarAudios(ableton.p.archivos.filter((a) => !a.file), archivos.map((f) => ({ f, ruta: f.webkitRelativePath || f.name })));
  crearDesdeAbleton();
};

// Primero sigue la ruta que guardó Ableton desde el nombre de la carpeta recordada;
// lo que no aparezca así se busca por nombre de archivo dentro de ella.
async function buscarAudios(raiz, audio) {
  const faltan = [];
  for (const a of audio) {
    const partes = a.ruta.split(/[\\/]/).filter(Boolean);
    const k = partes.findIndex((p) => p.toLowerCase() === raiz.name.toLowerCase());
    let f = null;
    if (k >= 0) {
      try {
        let dir = raiz;
        for (const p of partes.slice(k + 1, -1)) dir = await dir.getDirectoryHandle(p);
        f = await (await dir.getFileHandle(partes.at(-1))).getFile();
      } catch { /* no está en esa ruta */ }
    }
    if (f) a.file = f; else faltan.push(a);
  }
  if (!faltan.length) return;
  const candidatos = [];
  await recorrer(raiz, faltan, candidatos, raiz.name, 0);
  asignarAudios(faltan, candidatos);
}

async function recorrer(dir, audio, salida, ruta, nivel) {
  // Se deja de buscar cuando cada nombre apareció; si dos audios distintos se llaman igual, se siguen juntando todos.
  const listo = () => audio.every((a) => salida.some((c) => minus(c.f.name) === minus(a.archivo)
    && (c.f.size === a.bytes || !audio.some((b) => b !== a && minus(b.archivo) === minus(a.archivo)))));
  if (nivel > 6 || listo()) return;
  for await (const h of dir.values()) {
    if (h.kind === 'file' && audio.some((a) => minus(a.archivo) === minus(h.name))) {
      salida.push({ f: await h.getFile(), ruta: `${ruta}/${h.name}` });
      if (listo()) return;
    } else if (h.kind === 'directory' && !/^(backup$|\.)/i.test(h.name)) {
      await recorrer(h, audio, salida, `${ruta}/${h.name}`, nivel + 1);
    }
  }
}

async function crearDesdeAbleton() {
  const sinAudio = !ableton?.p.audio.length;
  if (!sinAudio && !ableton?.derechos && !(await pedirDerechos())) { progreso(null); return; }
  const donde = dondeGuardar();
  const { p, titulo } = ableton;
  let pistas = [];
  if (!sinAudio) {
    if (motor.sonando) { progreso(null); return aviso('No se cargaron los audios: detén la música para cargar audios', 10000); }
    try {
      pistas = await armarDesdeAbleton(p, (i, n) => progreso(i, n, `Aplicando los cortes de Ableton ${i + 1} de ${n}`));
    } catch (e) {
      progreso(null);
      return aviso(`No se pudieron leer los audios del proyecto: ${e.message}`, 10000);
    }
  }
  // En una canción de repertorio se conserva su ficha de Keynonia.
  const ya = destino && canciones.includes(destino) ? destino : null;
  const base = ya || datos.cancionNueva(titulo, Date.now());
  const c = { ...base, tracks: [...(base.tracks || [])] };   // se trabaja en una copia hasta que el respaldo esté enviado
  if (!sinAudio) marcarDerechos(c);
  const delProyecto = ableton.tono || delNombre(ableton.titulo).tono;
  if (delProyecto) fijarTonoAudio(c, delProyecto); else delete c.tonoAudioOk;
  // Reemplazar: se cambian solo los audios de las pistas con el mismo nombre; las marcas que ya tiene se quedan.
  const reemplazo = !!ya && reemplazoDe === ya;
  c.bpm = Math.round(p.bpm * 100) / 100;
  if (p.tempos) c.tempos = p.tempos; else delete c.tempos;
  c.compas = p.compas;
  if (p.compasDen) c.compasDen = p.compasDen; else delete c.compasDen;
  if (!reemplazo || !c.sections.length) c.sections = p.locators.map((l) => ({ id: datos.nuevoId(), name: l.nombre, t: l.t }));
  if (!reemplazo || p.midi.length) c.midi = p.midi;
  const faltan = p.archivos.filter((a) => !a.file).map((a) => a.archivo);
  for (const pista of pistas) {
    const f = pista.blob;
    const nueva = { id: datos.nuevoId(), ch: grupoDe(pista.nombre, pista.archivo), name: pista.nombre, blob: f };
    const k = reemplazo ? c.tracks.findIndex((t) => t.name?.toLowerCase() === pista.nombre.toLowerCase()) : -1;
    if (k >= 0) {
      c.tracks[k] = { ...c.tracks[k], id: nueva.id, blob: f };
      if (pista.armada) delete c.tracks[k].clips;   // los recortes hechos aquí eran sobre el audio sin cortar
    } else c.tracks.push(nueva);
  }
  reemplazoDe = null;
  if (sinAudio) {
    aplicar(base, c);
    progreso(null);
    return terminarMidi(base, !!ya);
  }
  try {
    await respaldarAntes(c);
  } catch (e) {
    return aviso(`No se cargaron los audios: ${e.message}`, 10000);
  }
  c.respaldoSeguro = Date.now();   // ya está en Keynonia
  c.tracks = c.tracks.filter((t) => !t.silencio);   // con audios de verdad, la pista de silencio sobra
  aplicar(base, c);
  if (!ya) { base.aMano = true; canciones.push(base); }
  else base.sinAudios = !base.tracks.length;
  try {
    await datos.guardar(base);
  } catch {
    if (!ya) canciones.pop(); else { base.tracks = []; base.sinAudios = true; }
    progreso(null);
    return aviso('No hay espacio para guardar esos audios en este equipo', 6000);
  }
  await elegir(base);
  if (!ya) despuesDeCrear(base, donde);
  const armadas = pistas.filter((x) => x.armada).length;
  const revisar = pistas.filter((x) => x.revisar).map((x) => x.nombre);
  const conTono = p.audio.some((a) => a.trozos.some((x) => Math.abs(x.tono) > 0.01));
  const notas = p.midi.reduce((n, m) => n + m.notas.length, 0);
  aviso(`${c.tracks.length} audios · ${c.sections.length} secciones · ${p.midi.length} pistas MIDI (${notas} notas)`
    + (armadas ? ` · ${armadas} con los cortes de Ableton` : '')
    + (revisar.length ? ` · Escucha estas, en Ableton les cambiaron la velocidad: ${revisar.join(', ')}` : '')
    + (conTono ? ' · En Ableton hay pistas con el tono cambiado: elige el tono aquí' : '')
    + (p.largo ? ' · Este proyecto trae varias canciones: sus cortes no se aplican. Sube un proyecto por canción' : '')
    + (faltan.length ? ` · Faltan: ${faltan.join(', ')}` : ''), revisar.length || conTono || p.largo || faltan.length ? 16000 : 9000);
  if (p.avisos.length) console.warn(p.avisos.join('\n'));
}

// ➕ Desde la nube: catálogo de Keynonia. Se descarga y se usa sin internet.
$('#nuevaNube').onclick = () => {
  $('#dNueva').close();
  abrirPanel('nube');
  pestanaLibreria = 'catalogo';
  irA('libreria');
};
// ➕ Desde «Mis canciones»: la que se toca queda al final del Set List y, si hay un repertorio abierto, también en él.
let agregando = false;        // se llegó con el «+»: tocar una que falta la descarga y la pone, sin un segundo toque
$('#nuevaMias').onclick = async () => {
  $('#dNueva').close();
  if (!(await puedeArmarRep())) return;
  abrirPanel('nube');
  pestanaLibreria = 'mias';
  irA('libreria', true);
};
// Con un repertorio abierto, agregar canciones es cosa del administrador (los delegados lo tocan, no lo arman).
const armadores = new Map();   // organización → ¿la administro?, lo último que se supo
async function puedeArmarRep() {
  const r = repertorio_;
  if (!r?.id) return true;
  try { armadores.set(r.org, (await nube.rol()) === 'admin' || await nube.esAdminDe(r.org)); } catch { /* sin internet: vale lo último */ }
  if (armadores.get(r.org)) return true;
  aviso(armadores.has(r.org) ? 'Solo el administrador puede agregar canciones al repertorio' : 'Sin internet: no se pudo comprobar si puedes agregar canciones', 6000);
  return false;
}
// Mientras la canción se preparaba se abrió, cerró o cambió el repertorio: ya no se pone, para que no caiga en otro.
const otroRep = (id) => abriendoRep || repertorio_?.id !== id;
// La canción entra al repertorio abierto con su copia de la iglesia (m), en su tono original y sin transiciones de otro.
function entrarAlRep(c, m) {
  const r = repertorio_;
  if (!r?.id || canciones.includes(c)) return;
  delete c.tonoPedido;
  c.tono = 0;
  (r.tonos0 ||= {})[c.id] = 0;
  if (m && equipoDe === r.org) (r.mapa ||= {})[c.id] = m.id;
  else if (r.mapa) delete r.mapa[c.id];
  opcionesRep?.soltarUna(c);
}
// Ya está puesta en el Set List: sube al repertorio de Keynonia, de donde la toman Cantacorde y el proyectero.
async function subirAlRep(c) {
  const r = repertorio_;
  if (!r?.id) return;
  await guardarRep();
  if (!c.cancion_id && !r.mapa?.[c.id]) return aviso(`«${c.titulo}» no está en Keynonia: queda solo en este Set List`, 7000);
  if (!navigator.onLine) return aviso(`«${c.titulo}» agregada aquí. Llega a Keynonia cuando vuelva internet`, 7000);
  await subirRepertorio();
  if (repertorio_ === r && r.firma === JSON.stringify(paraKeynonia())) aviso(`«${c.titulo}» agregada a «${r.titulo}»`, 5000);
}
const ICONO_BAJAR = '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 11l5 5 5-5M6 20h12"/></svg>';
const ICONO_LISTA = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
let enCatalogo = [];
let recibidas = [];           // zips que otras personas enviaron a tu Drive (solo la cuenta maestra)
const caratulas = new Map();   // las carátulas del catálogo, pedidas una sola vez
const descargando = new Set();
// Quien no tiene organización ni plan: un botón claro hacia los planes de Keynonia (se abre en el navegador).
const URL_PLANES = 'https://www.keynonia.com/#pricing';
const botonPlan = () => el('button', { className: 'tecla activo', textContent: 'Suscríbete al plan Pro', onclick: () => window.open(URL_PLANES, '_blank', 'noopener') });
function mensajeNube(texto, boton) {
  const vacio = el('div', { className: 'vacio-nube' }, el('span', { textContent: texto }), ...(boton ? [boton] : []));
  vacio.insertAdjacentHTML('afterbegin', ICONOS.nube);
  $('#catalogo').replaceChildren(vacio);
}
let pestana = 'catalogo';
let soyAdminOrg = false;     // solo los administradores quitan canciones de Mis canciones
let deMiOrg = [];          // canciones o repertorios de la organización elegida
let bajadas = new Map();   // lo descargado del catálogo que está guardado en este equipo
let enEquipo = [];         // canciones con audios guardadas en este equipo, estén o no en el catálogo (para pintar «Mis canciones»)
let conAcceso = false;     // la cuenta puede usar multitracks
const avances = new Map(); // cuánto va de cada descarga, de 0 a 1
// La cuenta maestra trabaja con el catálogo: sus canciones son las del catálogo, no las de «Mis canciones».
let trabajaConCatalogo = false;
const estaBajada = (id) => bajadas.has(id) || canciones.some((y) => y.id === id && y.tracks.length);
let repertorio = null;     // el que está abierto
let equipo = [];           // los miembros, para saber quién canta
let miId = '';             // mi usuario, para saber qué puedo cambiar
let equipoDe = '';         // la organización que se está mirando
let pedido = 0;            // para ignorar respuestas atrasadas al cambiar de pestaña
async function pintarCatalogo() {
  const turno = ++pedido;
  const sesion = nube.correo();
  // Arriba, las mismas secciones de Keynonia; bajo «Librería», catálogo y mis canciones.
  const seccion = seccionDe(pestana);
  for (const b of $('#navKx').querySelectorAll('[data-seccion]')) b.classList.toggle('activo', b.dataset.seccion === seccion);
  for (const b of $('#pestanas').children) b.classList.toggle('activo', b.dataset.pestana === pestana);
  $('#pestanas').hidden = !sesion || seccion !== 'libreria';
  $('#barraBuscar').hidden = !sesion || seccion === 'cuenta';
  $('#buscarNube').placeholder = seccion === 'envivo' ? 'Buscar repertorio' : agregando && repertorio_?.id ? `Agregar a «${repertorio_.titulo}»` : 'Buscar canción o artista';
  $('#catalogo').classList.remove('kx', 'cuenta');
  if (!sesion) {
    return mensajeNube('Entra con tu cuenta de Keynonia', el('button', { className: 'tecla', textContent: 'Entrar con Google', onclick: () => nube.entrar() }));
  }
  if (seccion === 'cuenta') return pintarCuenta(turno);
  mensajeNube('Cargando…');
  try {
    bajadas = new Map((await datos.todas()).filter((y) => y.nube && y.tracks.length).map((y) => [y.id, y]));
    // Los repertorios de Keynonia son de cada organización y se ven siempre; el catálogo de multitracks pide activación.
    const rol = await nube.rol();
    conAcceso = !!rol;
    trabajaConCatalogo = rol === 'admin';
    if (!rol && pestana === 'catalogo') return mensajeNube('Tu cuenta todavía no tiene acceso a Multipista', botonPlan());
    const catalogo = (await nube.catalogo()).filter((x) => rol === 'admin' || x.revisada !== 'false');
    let lista = [];
    if (pestana !== 'catalogo') {
      const orgs = await nube.organizaciones();
      if (turno !== pedido) return;
      if (!orgs.length) return mensajeNube('Tu cuenta no tiene una organización en Keynonia', botonPlan());
      // Al agregar, las canciones son las de la iglesia del repertorio abierto.
      const elegida = (agregando && orgs.find((o) => o.id === repertorio_?.org)) || orgs.find((o) => o.id === leerOrg()) || orgs[0];
      equipoDe = elegida.id;
      delegacion.cargarDelegado(elegida.id);
      lista = await (pestana === 'mias' ? nube.misCanciones(elegida.id) : nube.repertorios(elegida.id));
      soyAdminOrg = rol === 'admin' || await nube.esAdminDe(elegida.id).catch(() => false);
    }
    if (turno !== pedido) return;
    enEquipo = (await datos.todas().catch(() => [])).filter((y) => y.tracks?.length);
    if (turno !== pedido) return;
    enCatalogo = catalogo;
    deMiOrg = lista;
    pintarLista();
    // Canciones por revisar que vienen de un respaldo: ¿quien las envió siguió trabajándolas después?
    if (rol === 'admin') {
      const porRevisar = catalogo.filter((x) => x.revisada === 'false' && (x.respaldo || x.enviado)).map((x) => x.id);
      nube.borradoresDe(porRevisar).then((bs) => {
        for (const x of catalogo) {
          const b = bs.find((y) => y.id === x.id);
          x.hayBorrador = !!b;
          x.hayNuevo = !!b && (!x.sync || new Date(b.actualizado) > new Date(x.sync));
        }
        if (turno === pedido) pintarLista();
      }).catch(() => { /* sin borradores: no hay aviso */ });
    }
    recibidas = [];
    if (rol === 'admin' && pestana === 'catalogo') {
      nube.pendientesDrive().then((l) => { recibidas = l; if (turno === pedido) pintarLista(); }).catch(() => { /* sin Drive: no hay bandeja */ });
    }
  } catch (e) {
    if (turno !== pedido) return;
    if (!nube.correo()) return pintarCatalogo();
    if (pestana === 'mias' && bajadas.size) { deMiOrg = []; conAcceso = true; return pintarLista(); }
    mensajeNube(navigator.onLine ? e.message : 'Sin internet. Las canciones descargadas siguen funcionando.');
  }
}
// Trae al catálogo, «por revisar», lo que otras personas enviaron a tu Drive. Una por una, para no llenar la memoria.
let trayendo = false;
async function traerRecibidas() {
  if (trayendo) return;
  trayendo = true;
  const lista = [...recibidas];
  let traidas = 0, repetidas = 0, fallidas = 0;
  try {
    for (const [i, r] of lista.entries()) {
      try {
        const salida = await nube.recibir(r, (t) => aviso(`Recibida ${i + 1} de ${lista.length}: ${t}`, 60000));
        if (salida.estado === 'traida') traidas++; else repetidas++;
        recibidas = recibidas.filter((x) => x.id !== r.id);
        enCatalogo = await nube.catalogo();
        pintarLista();
      } catch (e) {
        fallidas++;
        aviso(`«${r.nombre}»: ${e.message}`, 9000);
        await new Promise((ok) => setTimeout(ok, 2500));
      }
    }
    aviso([traidas && `${traidas} por revisar: tócalas y luego Autoriza o No autorices`, repetidas && `${repetidas} ya estaba${repetidas > 1 ? 'n' : ''}`, fallidas && `${fallidas} con problema`].filter(Boolean).join(' · ') || 'Nada nuevo', 8000);
  } finally { trayendo = false; }
}
const leerOrg = () => { try { return localStorage.getItem('km-org'); } catch { return null; } };
const seccionDe = (p) => (p === 'repertorios' ? 'envivo' : p === 'cuenta' ? 'cuenta' : 'libreria');
let pestanaLibreria = 'catalogo';
function irA(seccion, paraAgregar = false) {
  agregando = paraAgregar;
  pestana = seccion === 'envivo' ? 'repertorios' : seccion === 'cuenta' ? 'cuenta' : pestanaLibreria;
  repertorio = null;
  $('#buscarNube').value = '';
  pintarCatalogo();
}
for (const b of $('#navKx').querySelectorAll('[data-seccion]')) b.onclick = () => irA(b.dataset.seccion);
// Sin sesión no se usa la app. Solo se pide al abrirla o al cerrar sesión: nunca en medio de un culto.
function pedirEntrada() {
  const puerta = $('#dEntrada');
  if (nube.correo()) { if (puerta.open) puerta.close(); }
  else if (!puerta.open) puerta.showModal();
}
// Cuenta: por ahora, la organización (y el correo con el que se entró).
async function pintarCuenta(turno) {
  const caja = $('#catalogo');
  caja.classList.add('cuenta');
  const salir = el('button', { className: 'tecla', textContent: 'Cerrar sesión', onclick: async () => {
    if (repertorio_?.titulo) await cerrarRepertorio();
    nube.salir();
    pintarCatalogo();
    pedirEntrada();
  } });
  const quien = el('p', { className: 'delegado', textContent: '' });
  const otros = el('p', { className: 'delegado', textContent: '' });   // dónde mirar desde otro aparato
  puenteRed.direccion().then((d) => { if (d) otros.textContent = `Ver desde otro aparato: ${d}`; });
  const pintar = (...orgs) => caja.replaceChildren(el('p', { className: 'correo', textContent: nube.correo() }),
    el('h3', { textContent: 'Organización' }), ...orgs, quien, otros, salir);
  pintar(el('p', { textContent: 'Cargando…' }));
  try {
    const orgs = await nube.organizaciones();
    if (turno !== pedido) return;
    const elegida = orgs.find((o) => o.id === leerOrg()) || orgs[0];
    if (!elegida) return pintar(el('p', { textContent: 'Tu cuenta no tiene una organización en Keynonia' }), botonPlan());
    delegacion.cargarDelegado(elegida.id).then(() => { if (turno === pedido) quien.textContent = delegacion.textoDelegado(); });
    const esAdm = (await nube.rol().catch(() => '')) === 'admin' || await nube.esAdminDe(elegida.id).catch(() => false);
    if (turno !== pedido) return;
    pintar(...orgs.map((o) => el('button', { className: o === elegida ? 'tecla org activo' : 'tecla org', textContent: o.nombre, onclick: () => {
      try { localStorage.setItem('km-org', o.id); } catch { /* sin almacenamiento */ }
      pintarCatalogo();
    } })), ...(esAdm ? [el('button', { className: 'tecla', type: 'button', textContent: 'Designar delegados', onclick: () => designarDelegados(elegida.id) })] : []));
  } catch (e) {
    if (turno === pedido) pintar(el('p', { textContent: navigator.onLine ? e.message : 'Sin internet' }));
  }
}
for (const b of $('#pestanas').querySelectorAll('[data-pestana]')) b.onclick = () => { pestana = pestanaLibreria = b.dataset.pestana; repertorio = null; if (pestana !== 'mias') agregando = false; pintarCatalogo(); };
$('#irSetlist').onclick = () => { abrirPanel(null); verVista('setlist'); };

// El audio de una canción de la organización: el del catálogo que sea la misma canción de Keynonia.
const audioDe = (m) => (m ? enCatalogo.find((x) => !!m.origen_cancion_id && x.cancion_id === m.origen_cancion_id) || enCatalogo.find(mismaQue(m.titulo, artistaDe(m))) : null);
const nombreDe = (m) => m.artistas?.nombre || m.artista_nombre || '';
// La canción ya tiene audios en este equipo (la armaste aquí), aunque todavía no esté en el catálogo de la nube.
const localDe = (m) => {
  const formas = [(y) => !!m.origen_cancion_id && y.cancion_id === m.origen_cancion_id, mismaQue(m.titulo, artistaDe(m))];
  return [...canciones, ...enEquipo].find((y) => y.tracks?.length && formas.some((f) => f(y))) || null;
};

// Como en una app de música: la carátula manda, con un botón redondo encima.
function tarjetaNube({ titulo, artista, detalle, portada, audio, local, onclick }) {
  const mia = !!local || (audio && estaBajada(audio.id));
  const estado = !audio && !local ? 'sinAudio' : mia ? 'bajada' : descargando.has(audio.id) ? 'bajando' : '';
  const imagen = el('span', { className: 'portada' });
  if (audio || local) {
    const boton = el('span', { className: 'redondo' });
    boton.innerHTML = mia ? ICONO_LISTA : ICONO_BAJAR;
    imagen.append(boton);
  }
  if (estado === 'bajando') {
    const linea = el('span', { className: 'linea' });
    linea.dataset.id = audio.id;
    linea.style.setProperty('--avance', avances.get(audio.id) || 0);
    imagen.append(linea);
  }
  if (portada) imagen.style.backgroundImage = `url(${JSON.stringify(portada)})`;
  else if (audio?.portada_key) {
    if (!caratulas.has(audio.portada_key)) caratulas.set(audio.portada_key, nube.bajarArchivo(audio.portada_key).then((b) => URL.createObjectURL(b)));
    caratulas.get(audio.portada_key).then((url) => { imagen.style.backgroundImage = `url(${url})`; }, () => caratulas.delete(audio.portada_key));
  }
  const accion = !audio && !local ? 'Sin audios todavía' : !mia ? 'Descargar' : pestana === 'mias' ? 'Poner en el Set List' : 'Ya descargada';
  return el('button', { className: `enNube ${estado}`, title: `${accion} · «${titulo}»`, onclick },
    imagen, el('b', { textContent: titulo }), el('span', { textContent: artista }), el('small', { textContent: detalle }));
}
const ICONO_BASURA = '<svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>';
const ICONO_EDITAR = '<svg viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';
const ICONO_EQUIPO = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>';
// Igual que el ⋯ de «Mis canciones» en Keynonia: un menú con las opciones, solo para administradores.
function conMenuMia(m) {
  const tarjeta = tarjetaDeMia(m);
  if (!soyAdminOrg) return tarjeta;
  const mas = el('button', { className: 'masMia', title: 'Opciones', ariaLabel: `Opciones de «${m.titulo}»`, textContent: '⋯', onclick: (e) => { e.stopPropagation(); abrirMenuMia(mas, m); } });
  return el('div', { className: 'conMenu' }, tarjeta, mas);
}
function abrirMenuMia(boton, m) {
  const previo = document.querySelector('.menuMia');
  const mismo = previo && previo.dataset.id === m.id;
  previo?.remove();
  if (mismo) return;
  const audio = audioDe(m);
  const local = audio && estaBajada(audio.id) ? audio.id : null;
  const opciones = [['Editar', ICONO_EDITAR, () => abrirMia(m)]];
  if (local) opciones.push(['Quitar de este equipo', ICONO_EQUIPO, () => quitarDeEquipo(m, local)]);
  opciones.push(['Eliminar', ICONO_BASURA, () => eliminarMia(m)]);
  const menu = el('div', { className: 'menuMia' });
  menu.dataset.id = m.id;
  for (const [texto, icono, hacer] of opciones) {
    const fila = el('button', { className: 'itemMia', onclick: (e) => { e.stopPropagation(); menu.remove(); hacer(); } }, el('span', { textContent: texto }));
    const dibujo = el('i'); dibujo.innerHTML = icono;
    fila.append(dibujo);
    menu.append(fila);
  }
  document.body.append(menu);
  const r = boton.getBoundingClientRect();
  menu.style.top = Math.min(r.bottom + 4, innerHeight - menu.offsetHeight - 8) + 'px';
  menu.style.right = Math.max(8, innerWidth - r.right) + 'px';
  const cerrar = (e) => { if (!menu.contains(e.target)) { menu.remove(); removeEventListener('pointerdown', cerrar, true); } };
  setTimeout(() => addEventListener('pointerdown', cerrar, true));
}
async function quitarDeEquipo(m, id) {
  if (!confirm(`¿Quitar los audios de «${m.titulo}» de este equipo?\n\nSigue en Mis canciones y se puede volver a bajar desde el catálogo.`)) return;
  try {
    const c = canciones.find((y) => y.id === id);
    if (c) await eliminar(c, true); else await datos.borrar(id);
    bajadas.delete(id);
  } catch (e) { return aviso(e.message, 6000); }
  pintarLista();
}
async function eliminarMia(m) {
  const audio = audioDe(m);
  const local = audio && estaBajada(audio.id) ? audio.id : null;
  let reps = 0;
  try { reps = await nube.repertoriosDe(m.id); } catch { /* sin el dato, se avisa igual */ }
  const enReps = reps ? `\n\nEstá en ${reps} repertorio${reps > 1 ? 's' : ''} de tu iglesia y se quitará de ahí.` : '';
  if (!confirm(`¿Eliminar «${m.titulo}» de Mis canciones?${enReps}\n\nSe elimina también en Keynonia y no se puede deshacer.`)) return;
  try { await nube.eliminarMia(m.id); } catch (e) { return aviso(e.message, 6000); }
  deMiOrg = deMiOrg.filter((x) => x.id !== m.id);
  aviso(`«${m.titulo}» eliminada`, 4000);
  if (local && confirm(`¿Quitar también los audios de «${m.titulo}» descargados en este equipo?\n\nSe pueden volver a bajar desde el catálogo.`)) {
    try {
      const c = canciones.find((y) => y.id === local);
      if (c) await eliminar(c, true); else await datos.borrar(local);
      bajadas.delete(local);
    } catch (e) { aviso(e.message, 6000); }
  }
  pintarLista();
}
const tarjetaDeMia = (m, tono) => {
  const audio = audioDe(m), loc = audio ? null : localDe(m);
  return tarjetaNube({
    titulo: m.titulo, artista: nombreDe(m), audio, local: !!loc, portada: m.portada_url,
    detalle: [tono || m.tono, m.bpm && `${textoBpm(m.bpm)} bpm`, !audio && !loc && 'sin audios', loc && (loc.respaldoKeynonia ? 'respaldada' : 'solo en este equipo')].filter(Boolean).join(' · '),
    onclick: () => abrirMia(m),
  });
};
// Tocar una canción de «Mis canciones» la abre, tenga o no audios: sin audios sirve para subirlos, marcar secciones, etc.
async function abrirMia(m) {
  const audio = audioDe(m), poner = agregando, repDe = repertorio_?.id;
  if (audio && !estaBajada(audio.id) && !poner) return descargar(audio);
  if (!(await puedeArmarRep())) return;
  // Ya está en el repertorio: se abre esa, no se repite.
  const puesta = repDe && canciones.find((y) => (equipoDe === repertorio_.org && lugarEnRep(y) === m.id) || (!!m.origen_cancion_id && y.cancion_id === m.origen_cancion_id));
  if (puesta) {
    abrirPanel(null);
    aviso(`«${m.titulo}» ya está en el repertorio`, 5000);
    return elegir(puesta);
  }
  if (!audio) return abrirSinAudios(m);
  if (!estaBajada(audio.id)) {
    await descargar(audio, true);
    // Mientras bajaba se salió de aquí o se cambió de repertorio: queda descargada y no se pone sola.
    if (!estaBajada(audio.id) || !agregando || repertorio_?.id !== repDe || !$('#nube').classList.contains('activo')) return;
  }
  return ponerEnSetList(audio.id, m);
}
async function abrirSuelta(y) { if (await puedeArmarRep()) return ponerEnSetList(y.id); }
async function abrirSinAudios(m) {
  if (abriendoDeLibreria) return;
  abriendoDeLibreria = true;
  const repDe = repertorio_?.id;
  abrirPanel(null);
  try {
    const formas = [(y) => !!m.origen_cancion_id && y.cancion_id === m.origen_cancion_id, mismaQue(m.titulo, artistaDe(m))];
    let c = canciones.find((y) => formas.some((f) => f(y))) || (await datos.todas()).find((y) => formas.some((f) => f(y)));
    if (!c) c = await sinAudios(m, Date.now());
    if (otroRep(repDe)) return;
    if (!canciones.includes(c)) {
      Object.assign(c, { aMano: true, orden: Date.now() });   // aMano: no se limpia solo al cerrar un repertorio
      delete c.fueraSetList;
      entrarAlRep(c, m);
      await datos.guardar(c);
      canciones.push(c);
      await subirAlRep(c);
    }
    await elegir(c);
  } catch (e) {
    aviso('No se pudo abrir esa canción', 6000);
  } finally { abriendoDeLibreria = false; }
}
const cancionesDe = (r) => [...r.repertorio_canciones].sort((a, b) => a.orden - b.orden).filter((x) => x.mis_canciones);

function pintarLista() {
  if (pestana === 'cuenta') return;   // una descarga que termina no debe pisar la Cuenta
  const buscado = plano($('#buscarNube').value);
  const calza = (...textos) => plano(textos.join(' ')).includes(buscado);
  const vacio = (nada) => mensajeNube(buscado ? 'Nada con ese nombre' : nada);
  const poner = (tarjetas) => $('#catalogo').replaceChildren(...tarjetas);
  $('#catalogo').classList.remove('kx');
  if (pestana === 'catalogo') {
    const lista = enCatalogo.filter((x) => calza(x.titulo, x.artista));
    const banda = recibidas.length ? [el('div', { className: 'recibidas' },
      el('div', { className: 'recibidasTexto' },
        el('b', { textContent: `Por revisar en tu Drive: ${recibidas.length}` }),
        ...recibidas.slice(0, 6).map((r) => el('small', { textContent: `${r.nombre.replace(/( \[[0-9a-f]{6}\])?\.zip$/i, '')} · ${r.origen === 'respaldo' ? 'respaldo de' : 'enviada por'} ${r.de || 'alguien'}` })),
        ...(recibidas.length > 6 ? [el('small', { textContent: `y ${recibidas.length - 6} más` })] : [])),
      el('button', { className: 'tecla activo', textContent: 'Traer a revisión', onclick: traerRecibidas }))] : [];
    if (!lista.length && !banda.length) return vacio('El catálogo está vacío');
    return poner([...banda, ...lista.map((x) => {
      const tarjeta = tarjetaNube({
        titulo: x.titulo, artista: [x.artista, x.version, x.revisada === 'false' && x.enviado && `de ${x.enviado}`].filter(Boolean).join(' · '), detalle: `${x.tonalidad} · ${textoBpm(x.bpm)} bpm`,
        audio: x, onclick: () => (trabajaConCatalogo ? abrirDelCatalogo(x) : estaBajada(x.id) ? aviso(`«${x.titulo}» ya está en Mis canciones`, 4000) : descargar(x)),
      });
      if (x.revisada !== 'false') return tarjeta;
      return el('div', { className: 'porRevisar' }, tarjeta, ...(x.hayBorrador ? [el('button', { className: 'tecla nuevoBorrador', textContent: x.hayNuevo ? 'Quien la envió la modificó: traer lo último' : 'Traer de nuevo lo último de quien la envió',
          onclick: async () => {
            if (!confirm(`¿Traer lo último que guardó ${x.enviado || 'quien la envió'} de «${x.titulo}»?\n\nLas marcas, el tempo y la mezcla pasan a ser los suyos. Si ya cambiaste algo tú, se reemplaza. Los audios no cambian.`)) return;
            try {
              x.sync = await nube.traerBorrador(x.id);
              await proyectos.adoptarDelCatalogo(x.id).catch(() => {});
              if (actual?.id === x.id) pintarTodo();
              x.hayNuevo = false;
              pintarLista();
              aviso(`«${x.titulo}» ya tiene lo último de quien la envió`, 5000);
            } catch (e) { aviso(e.message, 6000); }
          } })] : []),
        el('small', { className: 'dicRevisar', textContent: 'Tócala: se abre en el Set List para revisar audios y marcas antes de decidir' }), el('div', { className: 'revisar' },
        el('button', { className: 'tecla activo', textContent: 'Autorizar',
          onclick: async () => {
            if (!confirm(`¿Autorizar «${x.titulo}»?\n\nQueda en el catálogo y cualquier persona podrá descargarla. La mezcla que dejaste será el 0 dB.`)) return;
            try {
              await antesDeAutorizar(x.id);
              await nube.aprobar(x.id);
              x.revisada = 'true';
              pintarLista();
              aviso(`«${x.titulo}» autorizada: ya está para todos`, 5000);
              await proyectos.adoptarDelCatalogo(x.id);
            } catch (e) { aviso(e.message, 6000); }
          } }),
        el('button', { className: 'tecla', textContent: 'No autorizar',
          onclick: async () => {
            if (!confirm(`¿No autorizar «${x.titulo}»?\n\nSe quita de la revisión y no llega al catálogo. El respaldo sigue guardado en tu Drive. Si ya la descargaste, tu copia se queda.`)) return;
            try {
              await nube.descartar(x.id);
              enCatalogo = enCatalogo.filter((y) => y.id !== x.id);
              pintarLista();
              aviso(`«${x.titulo}» no autorizada`, 5000);
            } catch (e) { aviso(e.message, 6000); }
          } })));
    })]);
  }
  if (pestana === 'mias') {
    const lista = deMiOrg.filter((m) => calza(m.titulo, nombreDe(m)));
    const yaPuestas = new Set(deMiOrg.map((m) => audioDe(m)?.id));
    const sueltas = !conAcceso ? [] : [...bajadas.values()].filter((y) => !yaPuestas.has(y.id) && calza(y.titulo || '', y.artista || ''));
    const tarjetas = [...lista.map((m) => conMenuMia(m)), ...sueltas.map((y) => tarjetaNube({
      titulo: y.titulo, artista: y.artista || '', audio: { id: y.id }, portada: y.portada && urlPortada(y.portada),
      detalle: [y.tonalidad, y.bpm && `${textoBpm(y.bpm)} bpm`].filter(Boolean).join(' · '), onclick: () => abrirSuelta(y),
    }))];
    return tarjetas.length ? poner(tarjetas) : vacio('Todavía no hay canciones. Descárgalas desde el Catálogo');
  }
  const caja = $('#catalogo');
  caja.classList.add('kx');
  if (repertorio) {
    const abierto = repertorio;
    return pintarRepertorio(caja, abierto, equipo, {
      volver: () => { repertorio = null; pintarLista(); },
      usar: (elegida) => abrirDeKeynonia(equipoDe, abierto, { elegida }),
      yo: equipo.find((m) => m.user_id === miId),
      asignar: (fila, quien) => (fila.cantante_miembro_id === (quien?.id || null) ? null : cambiarEnRep(abierto, fila, () => rep.asignarCantante(fila.id, quien))),
      tono: (fila, quien, t) => cambiarEnRep(abierto, fila, () => rep.tonoDeCantante(fila.id, quien, fila.mis_canciones.id, t, fila.mis_canciones.escala || 'major')),
    });
  }
  pintarRepertorios(caja, deMiOrg.filter((r) => calza(r.titulo)), {
    abrir: async (r) => {
      repertorio = r;
      pintarLista();
      miId = await nube.usuarioId().catch(() => '');
      equipo = await nube.miembros(equipoDe).catch(() => []);
      if (repertorio === r) pintarLista();
    },
    crear: () => crearRepertorio(),
    menu: (boton, r) => menuRepertorio(boton, r, equipoDe, pintarCatalogo),
    delegados: soyAdminOrg ? () => designarDelegados(equipoDe) : null,
    abierto: repAbierto(irEnVivo),
  });
}
$('#buscarNube').oninput = pintarLista;

// Cambiar quién canta o su tono: se guarda en Keynonia y, si es el repertorio puesto, llega al Set List.
async function cambiarEnRep(r, fila, guardar) {
  try {
    Object.assign(fila, await guardar());
    pintarLista();
    if (repertorio_?.id === r.id) await refrescarRepertorio();
  } catch (e) {
    aviso(navigator.onLine ? `No se guardó: ${e.message}` : 'Sin internet: no se guardó', 6000);
  }
}

// Descargar solo guarda la canción: queda en «Mis canciones», sin tocar el Set List.
// Cuenta maestra: tocar una canción del catálogo (también las «por revisar») la trae a este equipo si falta y la abre en el Set List.
async function abrirDelCatalogo(x) {
  if (!estaBajada(x.id)) {
    await descargar(x, true);
    if (!estaBajada(x.id)) return;
  }
  ponerEnSetList(x.id);
}
async function descargar(x, paraAbrir = false) {
  if (descargando.has(x.id)) return;
  descargando.add(x.id);
  pintarLista();
  try {
    const c = await nube.descargar(x.id, Date.now(), (t, hechas, total) => {
      aviso(t, 0);
      avances.set(x.id, total ? hechas / total : 0);
      // La línea avanza sin volver a dibujar la lista.
      for (const l of document.querySelectorAll('.enNube .linea')) if (l.dataset.id === String(x.id)) l.style.setProperty('--avance', avances.get(x.id));
    });
    await datos.guardar(c);
    bajadas.set(c.id, c);
    aviso(paraAbrir ? `«${c.titulo}» lista para abrir` : `«${c.titulo}» descargada: está en Mis canciones`, 5000);
  } catch (e) {
    aviso(sinEspacioDe(e) ? `No hay espacio en este equipo para descargar «${x.titulo}»` : `No se pudo descargar: ${e.message}`, 7000);
  } finally {
    descargando.delete(x.id);
    avances.delete(x.id);
    pintarLista();
  }
}
// Desde «Mis canciones»: se pone al final del Set List y se abre.
let abriendoDeLibreria = false;
async function ponerEnSetList(id, m) {
  if (abriendoDeLibreria) return;   // un solo toque abre la canción: los demás, mientras carga, no hacen nada
  abriendoDeLibreria = true;
  // Al tiro se vuelve al Set List y se ve cómo carga; la librería no queda abierta esperando.
  abrirPanel(null);
  try { await abrirDeLibreria(id, m); } finally { abriendoDeLibreria = false; }
}
async function abrirDeLibreria(id, m) {
  const repDe = repertorio_?.id;
  let c = canciones.find((y) => y.id === id);
  if (!c) {
    c = (await datos.todas()).find((y) => y.id === id && y.tracks.length);
    if (!c) return aviso('Esa canción ya no está descargada', 5000);
    if (otroRep(repDe)) return;
    entrarAlRep(c, m);
    progreso(0, 1, `«${c.titulo}»: descargando en este equipo`);
    try {
      await motor.conTono(c, c.tono);
      await picosDeCancion(c);
    } catch (e) {
      progreso(null);
      return aviso(sinEspacioDe(e) ? `No hay espacio en este equipo para descargar «${c.titulo}»: no se puede usar` : 'No se pudo preparar esa canción', 7000);
    }
    progreso(null);
    if (otroRep(repDe)) return aviso(`«${c.titulo}» quedó en Mis canciones: cambió el repertorio mientras se preparaba`, 6000);
    Object.assign(c, { aMano: true, orden: Date.now() });
    await datos.guardar(c);
    canciones.push(c);
    await subirAlRep(c);
    if (repertorio_?.id) await conTope(proyectos.traer({ lista: [c], abierta: true }));   // llega con la mezcla que preparó el equipo
  }
  await elegir(c);
}

// Guardar en la nube: pide todos los datos de la ficha antes de subir.
$('#nTonalidad').append(el('option', { value: '', textContent: 'Tonalidad' }),
  ...TONALIDADES.flatMap((t) => [t, `${t}m`]).map((t) => el('option', { value: t, textContent: t })));
let portadaNueva = null;
function pintarFichaPortada() {
  const caja = $('#elegirPortada');
  caja.style.backgroundImage = portadaNueva ? `url(${urlPortada(portadaNueva)})` : '';
  caja.classList.toggle('con-imagen', !!portadaNueva);
}
// La misma ficha sirve para publicar en el catálogo (solo la cuenta maestra) y para guardar en la nube de cada usuario.
function abrirFichaNube(modo) {
  if (!actual) return aviso('Primero crea una canción');
  const edicion = modo === 'editar';
  if (!edicion && !actual.tracks.length) return aviso('Esta canción no tiene audios');
  if (!edicion && soloMidi(actual)) return aviso('Los proyectos MIDI quedan en este equipo. Para llevarlo a otro: ⋮ → Descargar canción', 8000);
  for (const id of ['#nArtista', '#nTonalidad', '#nBpm']) $(id).required = !edicion;
  portadaNueva = actual.portada || null;
  $('#nTitulo').value = actual.titulo || '';
  $('#nArtista').value = actual.artista || '';
  $('#nTonalidad').value = actual.tonalidad || '';
  $('#nBpm').value = actual.bpm ? textoBpm(actual.bpm) : '';
  ponerCompas('#nCompas', actual);
  $('#nVersion').value = actual.version || '';
  $('#nEtiquetas').value = (actual.etiquetas || []).join(', ');
  // Sugiere los artistas de Keynonia, para escribirlos siempre igual.
  if (nube.correo()) nube.artistas().then((l) => $('#artistasNube').replaceChildren(...l.map((x) => el('option', { value: x.nombre }))), () => {});
  pintarFichaPortada();
  $('#dGuardarNube').dataset.modo = modo;
  $('#copiaEstado').textContent = '';
  $('#dAjustes').close();
  $('#dGuardarNube').showModal();
  prepararSugerencias().catch(() => {});
}
// Sugerencias al poner nombre: lo que Keynonia ya tiene (carátula, artista…) y lo que ya existe en Multipista.
let catalogoFicha = [];
async function prepararSugerencias() {
  $('#sugerenciasK').hidden = $('#avisoMP').hidden = true;
  $('#nVersion').setCustomValidity('');
  $('#nVersion').classList.remove('choca');
  catalogoFicha = [];
  if (!nube.correo() || !navigator.onLine) return;
  const [k, cat] = await Promise.all([keynonia.canciones().catch(() => []), nube.catalogo().catch(() => [])]);
  deKeynonia = k;
  catalogoFicha = cat.filter((x) => x.revisada !== 'false');
  repintarSugerencias();
}
const repoblarFicha = () => {
  portadaNueva = actual.portada || null;
  $('#nTitulo').value = actual.titulo || '';
  $('#nArtista').value = actual.artista || '';
  $('#nTonalidad').value = actual.tonalidad || '';
  $('#nBpm').value = actual.bpm ? textoBpm(actual.bpm) : '';
  ponerCompas('#nCompas', actual);
  pintarFichaPortada();
};
// Ya hay en Multipista una canción con el mismo título, artista y versión: la base no lo deja repetir.
const existentesEnMultipista = () => {
  const t = plano($('#nTitulo').value.trim()), a = plano($('#nArtista').value.trim());
  if (!t) return [];
  return catalogoFicha.filter((x) => x.id !== actual?.id && ((actual?.cancion_id && x.cancion_id === actual.cancion_id) || (plano(x.titulo) === t && (!a || plano(x.artista) === a))));
};
const versionChoca = () => {
  const v = plano($('#nVersion').value.trim());
  return existentesEnMultipista().some((x) => plano(x.version || '') === v);
};
function repintarSugerencias() {
  if (!actual) return;
  // Keynonia
  const dato = { titulo: $('#nTitulo').value.trim(), artista: $('#nArtista').value.trim() };
  const enlazada = actual.cancion_id && deKeynonia.find((x) => x.id === actual.cancion_id);
  let lista = dato.titulo.length > 2 ? keynonia.parecidas(deKeynonia, dato) : [];
  if (enlazada && !lista.includes(enlazada)) lista.unshift(enlazada);
  lista = lista.slice(0, 4);
  $('#sugerenciasK').hidden = !lista.length;
  $('#sugK').replaceChildren(...lista.map((x) => {
    const portada = el('img', { alt: '', loading: 'lazy' });
    if (x.portada_url) portada.src = x.portada_url;
    return el('button', { type: 'button', className: `tecla${actual.cancion_id === x.id ? ' elegida' : ''}`, title: 'Usar los datos de Keynonia',
      onclick: async () => { try { await vincular(actual, x); } finally { repoblarFicha(); repintarSugerencias(); } } },
      portada, el('div', {}, el('b', { textContent: x.titulo }),
        el('span', { textContent: [x.artista, actual.cancion_id === x.id && '✓ enlazada'].filter(Boolean).join(' · ') })));
  }));
  // Multipista
  const iguales = existentesEnMultipista().slice(0, 3);
  $('#avisoMP').hidden = !iguales.length;
  $('#existeMP').replaceChildren(...iguales.map((x) => el('button', { type: 'button', className: 'tecla sinFoto', title: 'Usar la que ya existe',
      onclick: async () => { $('#dGuardarNube').close(); await descargar(x, true); await ponerEnSetList(x.id); aviso(`Usando la de Multipista. Tu versión sigue en el Set List`, 6000); } },
    el('div', {}, el('b', { textContent: x.titulo }), el('span', { textContent: [x.artista, x.version && `versión: ${x.version}`].filter(Boolean).join(' · ') }), el('span', { className: 'usarEsta', textContent: 'Tocar para usar esta' })))));
  const choca = versionChoca();
  $('#nVersion').classList.toggle('choca', choca);
  $('#nVersion').setCustomValidity(choca ? 'Ya existe con ese nombre: agrega un distintivo en Versión' : '');
  const p = $('#pistaVersion');
  p.classList.toggle('malo', choca);
  p.textContent = iguales.length
    ? (choca ? 'Para hacer tu propia versión, agrégale un distintivo en «Versión» (por ejemplo «corta», «acústica» o «mi versión»).' : 'Tu versión se guarda aparte, con su propio distintivo.')
    : '';
}
for (const id of ['#nTitulo', '#nArtista', '#nVersion']) $(id).addEventListener('input', () => { if (!$('#dGuardarNube').open) return; repintarSugerencias(); });
// Pasa lo escrito en la ficha a la canción y lo guarda en este equipo.
async function aplicarFicha() {
  Object.assign(actual, {
    portada: portadaNueva, titulo: $('#nTitulo').value.trim(), artista: $('#nArtista').value.trim(),
    tonalidad: $('#nTonalidad').value || actual.tonalidad || '', bpm: Number($('#nBpm').value) || actual.bpm, ...datosCompas($('#nCompas').value),
    tonalidadManual: true, version: $('#nVersion').value.trim(),
    etiquetas: $('#nEtiquetas').value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean),
  });
  await guardar();
}
// Guardar en la nube: una casilla y un clic. Sube la canción a la nube del usuario y, a la vez, deja una copia en la de Keynonia.
let copiando = false;
$('#nubeDrive').onclick = async () => {
  const estado = $('#copiaEstado');
  if (copiando) return;
  if (!nube.correo()) return (estado.textContent = 'Primero entra con tu cuenta: + → Nube');
  if (!$('#fichaNube').reportValidity()) return;
  if (!portadaNueva) return (estado.textContent = 'Falta la carátula');
  if (!$('#copiaOk').checked) return (estado.textContent = 'Marca la casilla para aceptar');
  copiando = true;
  $('#nubeDrive').disabled = true;
  try {
    await aplicarFicha();                         // lo escrito queda guardado aunque haya que ir a Google
    if (!nubePropia.conectada()) {
      estado.textContent = 'Te llevo a Google para dar el permiso…';
      return nubePropia.conectar();
    }
    const r = await guardarEnNube(actual, motor, (t) => (estado.textContent = t));
    actual.respaldoNube = Date.now();
    if (r.copia) actual.respaldoKeynonia = Date.now();
    await guardar();
    estado.textContent = r.copia ? 'Guardada en tu nube ✓ ' : 'Guardada en tu nube ✓ (falló la copia a Keynonia: pulsa otra vez para repetirla) ';
    estado.append(el('a', { href: r.propio, target: '_blank', rel: 'noopener', textContent: 'abrir carpeta' }));
  } catch (err) {
    estado.textContent = err.message;
  } finally {
    copiando = false;
    $('#nubeDrive').disabled = false;
  }
};
// Un punto naranja en «Guardar en la nube» avisa que esta canción aún no tiene respaldo.
const pintarRespaldo = () => $('#maNube').classList.toggle('sin-respaldo', !!actual?.tracks?.length && !actual.respaldoKeynonia);
// Al terminar de agregar audios, se sugiere una vez por canción (y por sesión) respaldarla.
const avisadas = new Set();
function sugerirRespaldo() {
  if (!actual?.tracks?.length || actual.respaldoKeynonia || avisadas.has(actual.id)) return;
  avisadas.add(actual.id);
  aviso('Respalda esta canción: ≡ → Guardar en mi nube', 8000);
}
// Respaldo automático en segundo plano: solo con la música detenida, de a una canción, y se reintenta solo.
let respaldando = false, plazoRespaldo = 0;
function programarRespaldo(ms = 8000) { clearTimeout(plazoRespaldo); plazoRespaldo = setTimeout(respaldarPendientes, ms); }
async function respaldarPendientes() {
  if (respaldando || !nube.correo() || !navigator.onLine) return;
  if (motor.sonando) return programarRespaldo(60000);
  respaldando = true;
  try {
    for (const c of [...canciones]) {
      if (!c.derechos || !c.tracks?.length || c.respaldoSeguro) continue;
      const marca = c.derechos;
      try {
        await respaldarEnKeynonia(c, motor, nube.correo(), () => motor.sonando);
        if (c.derechos === marca) { c.respaldoSeguro = Date.now(); await datos.guardar(c); }
      } catch (e) {
        if (e.message === 'pausado') return programarRespaldo(60000);
        return programarRespaldo(10 * 60000);   // sin red o sin Drive: otra vez más tarde
      }
    }
  } finally { respaldando = false; }
}
cada(respaldarPendientes, 5 * 60000);
setTimeout(respaldarPendientes, 30000);
let subiendo = false;
$('#nPortada').onchange = (e) => { portadaNueva = e.target.files[0] || portadaNueva; e.target.value = ''; pintarFichaPortada(); };
$('#fichaNube').onsubmit = async (e) => {
  e.preventDefault();
  if ($('#dGuardarNube').dataset.modo === 'editar') {
    await aplicarFicha();
    $('#dGuardarNube').close();
    pintarTodo();
    return aviso('Cambios guardados', 3000);
  }
  if ($('#dGuardarNube').dataset.modo !== 'catalogo') return;   // Enter en «guardar en la nube» no publica en el catálogo
  if (!portadaNueva) return aviso('Falta la carátula');
  await aplicarFicha();
  $('#dGuardarNube').close();
  pintarTodo();
  if (!nube.correo()) {
    aviso('Ficha guardada. Entra con tu cuenta y vuelve a «Guardar en la nube»', 7000);
    abrirPanel('nube');
    return pintarCatalogo();
  }
  if (subiendo) return aviso('Espera: ya se está subiendo una canción');
  subiendo = true;
  const cancion = actual;
  try {
    await nube.subir(cancion, motor, (t) => aviso(t, 0), { aMano: true });
    aviso(`«${cancion.titulo}» ya está en el catálogo`, 6000);
    if (!cancion.nube) cancion.firmaSubida = firmaAudios(cancion);
    await datos.guardar(cancion);
    await proyectos.adoptarDelCatalogo(cancion.id).catch(() => {});   // aquí también quedan los faders en 0
  } catch (err) {
    aviso(`No se subió: ${err.message}`, 8000);
  } finally {
    subiendo = false;
  }
};
// Sonando, tocar en cualquier parte de una sección la deja en espera: salta cuando termine la actual.
// Detenido (o sin secciones) va justo al punto tocado.
$('#onda').onclick = (e) => {
  const t = Math.max(0, (e.offsetX + huincha.x) / huincha.ancho) * largo();
  if (mirando()) { cursor = t; huincha.hasta = 0; return; }
  if (editando()) irEdicion(t);                // la línea de edición va justo al punto tocado
  if (slides?.editando()) { huincha.hasta = 0; motor.ir(t); return slides.alMover(); }   // marcando slides: justo al punto tocado
  const seccion = motor.sonando && ordenadas().filter((x) => x.t <= t).at(-1);
  if (seccion) return motor.pedirSeccion(seccion.id);
  huincha.hasta = 0;
  motor.ir(t);
  if (editando()) editT = null;               // detenido: canción y edición quedan juntas
};

// Velo de «cargando»: mientras se cambian las canciones no se ve lo de antes a medio borrar. Si es rápido ni aparece.
let velos = 0;
function velo(si) { velos = Math.max(0, velos + (si ? 1 : -1)); $('#velo').classList.toggle('activo', velos > 0); }
async function conVelo(f) { velo(true); try { return await f(); } finally { velo(false); } }
const abrirPanel = (id) => document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('activo', p.id === id));
for (const b of document.querySelectorAll('[data-panel]')) b.onclick = () => abrirPanel(b.dataset.panel);
for (const b of document.querySelectorAll('.cerrar')) b.onclick = () => (b.closest('dialog') ? b.closest('dialog').close() : abrirPanel(null));
$('#nube .cerrar').addEventListener('click', () => verVista('setlist'));

$('#subir').onchange = async (e) => {
  const f = [...e.target.files];
  e.target.value = '';
  if (f.length && await pedirDerechos()) await agregarPistas(f);
};
$('#bpm').onchange = (e) => { if (actual) { actual.bpm = Math.max(30, Math.min(260, Number(e.target.value) || 120)); delete actual.tempos; guardar(); if (motor.sonando && !mirando()) motor.ir(motor.posicion() + 0.05); pintarTodo(); } };
$('#compas').onchange = (e) => { if (actual) { Object.assign(actual, datosCompas(e.target.value)); guardar(); if (motor.sonando && !mirando()) motor.ir(motor.posicion() + 0.05); pintarTodo(); } };
$('#clickGen').onchange = (e) => metronomo(e.target.checked);
$('#marcar').onclick = marcarSeccion;
$('#nombreSeccion').append(...TIPOS.map((t) => el('option', { textContent: t, defaultSelected: t === 'Intro' })));
$('#playRemix').onclick = async () => {
  if (mirando()) return aviso('Doble toque en la canción para ponerla a sonar');
  if (!actual?.remix.length) return aviso('Agrega secciones al remix');
  if (motor.remixActivo && motor.sonando) { motor.detener(); motor.usarRemix(false); return; }
  motor.detener();
  await motor.usarRemix(true);
  await motor.reproducir();
};
$('#limpiarRemix').onclick = () => { if (!actual) return; actual.remix = []; if (!mirando()) motor.usarRemix(false); guardar(); pintarSecciones(); };
// Ajustes
function bajarKmt(c) {
  const a = el('a', { href: URL.createObjectURL(datos.exportar(c)), download: `${c.titulo}.kmt` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  aviso(`Se guardó «${c.titulo}.kmt» en tu carpeta de descargas`, 8000);
}
$('#menuDescargar').onclick = () => {
  const c = enMenu;
  $('#menuCancion').hidePopover();
  if (c && !c.nube) bajarKmt(c);
};
// Eliminar de este equipo borra de verdad: si la canción solo existe aquí, se avisa en grande lo que se pierde.
function preguntarEliminar(c) {
  const d = $('#dQuitar');
  const audios = c.tracks?.length || 0, marcas = c.sections?.length || 0;
  $('#qTitulo').textContent = c.nube ? `¿Quitar «${c.titulo}» de este equipo?` : `¿Eliminar «${c.titulo}»?`;
  $('#qDetalle').textContent = c.nube
    ? 'Sigue en el catálogo de Keynonia: se puede volver a bajar.'
    : `Esta canción solo existe en este equipo. Si la eliminas se pierde todo lo que hiciste (${audios} audios, ${marcas} secciones) y tendrás que empezar de nuevo.`;
  $('#qArchivo').hidden = !!c.nube;
  $('#qSi').textContent = c.nube ? 'Quitar' : 'Eliminar y perder todo';
  d.classList.toggle('peligro', !c.nube);
  return new Promise((listo) => {
    let si = false;
    $('#qSi').onclick = () => { si = true; d.close(); };
    $('#qNo').onclick = () => d.close();
    $('#qArchivo').onclick = () => bajarKmt(c);
    d.addEventListener('close', () => listo(si), { once: true });
    d.showModal();
  });
}
$('#importar').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f || !(await pedirDerechos())) return;
  try {
    const c = await datos.importar(f, Date.now());
    c.aMano = true;
    marcarDerechos(c);
    await respaldarAntes(c);
    c.respaldoSeguro = Date.now();
    await datos.guardar(c);
    canciones.push(c);
    $('#dAjustes').close();
    await elegir(c);
  } catch (err) {
    aviso(`No se pudo cargar: ${err.message}`, 6000);
  }
};
$('#menuCatalogo').onclick = () => {
  const c = enMenu;
  $('#menuCancion').hidePopover();
  if (!c) return;
  if (motor.sonando) return aviso('Detén la música primero', 4000);
  preguntarCatalogo(c.id);
};
// Marcas de slides de cada iglesia: la cuenta maestra elige cuáles van al catálogo, y de ahí llegan a las demás.
$('#menuMarcas').onclick = async () => {
  const c = enMenu;
  $('#menuCancion').hidePopover();
  if (!c) return;
  const d = $('#dMarcasCat'), caja = $('#maLista');
  $('#maTitulo').textContent = `Marcas de slides · «${c.titulo}»`;
  $('#maCat').textContent = '';
  caja.replaceChildren(el('p', { textContent: 'Buscando…' }));
  d.showModal();
  const pintar = async () => {
    try {
      const { catalogo, iglesias } = await proyectos.marcasDeIglesias(c.id);
      if (!d.open) return;
      const n = catalogo.slides?.length || 0;
      $('#maCat').textContent = n ? `En el catálogo: ${n} marcas` : 'En el catálogo: ninguna';
      caja.replaceChildren(...(iglesias.length ? iglesias.map((x) => {
        const igual = JSON.stringify(x.datos.slides) === JSON.stringify(catalogo.slides), calza = mismoAudio(catalogo, x.datos);
        const b = el('button', { className: 'tecla activo', type: 'button', textContent: igual ? '✓ En el catálogo' : n ? 'Reemplazar' : 'Llevar al catálogo', disabled: igual || !calza });
        b.onclick = async () => {
          for (const y of caja.querySelectorAll('button')) y.disabled = true;
          try {
            await proyectos.llevarMarcas(c.id, x.organizacion_id, x.actualizado);
            aviso(`Marcas de «${c.titulo}» en el catálogo`, 5000);
          } catch (e) { aviso(`No se pudo: ${e.message}`, 7000); }
          await pintar();
        };
        return el('div', { className: 'maFila' }, el('span', {}, el('b', { textContent: x.nombre }),
          el('small', { textContent: `${x.datos.slides.length} marcas · ${new Date(x.actualizado).toLocaleDateString('es-CL')}${calza ? '' : ' · otros cortes o tempo: no calzan'}` })), b);
      }) : [el('p', { textContent: 'Ninguna iglesia ha marcado esta canción' })]));
    } catch (e) { caja.replaceChildren(el('p', { textContent: `No se pudo leer: ${e.message}` })); }
  };
  await pintar();
};
$('#menuEditar').onclick = async () => {
  const c = enMenu;
  $('#menuCancion').hidePopover();
  if (!c) return;
  if (c !== actual) await elegir(c);
  abrirFichaNube('editar');
};

async function eliminar(c, todo = false) {   // todo: también la copia descargada, no solo sacarla del Set List
  opcionesRep?.soltarUna(c);   // las transiciones se quedan en el repertorio, no en la canción
  if (c.nube && !todo) { delete c.aMano; await datos.guardar(c); }   // sigue descargada, en «Mis canciones»
  else if (!todo && (c.tracks?.length || c.sections?.length)) { delete c.aMano; c.fueraSetList = true; await datos.guardar(c); }   // lo que hiciste se queda guardado en este equipo
  else await datos.borrar(c.id);
  motor.borrar(c.id);
  picosGuardados.delete(c.id);
  canciones = canciones.filter((x) => x !== c);
  if (c !== actual && c !== motor.cancion) return pintarCanciones();   // la que suena sigue sonando
  if (c !== motor.cancion && motor.sonando) { await volver(); return pintarCanciones(); }
  motor.detener();
  motor.reiniciar();
  abrirPanel(null);
  actual = null;
  picos = [];
  progreso(null);
  if (canciones[0]) await elegir(canciones[0]); else pintarTodo();
}

// Arrastrar una canción desde ⠿ (mouse o dedo). Una copia flota siguiendo al puntero,
// en la fila queda su hueco y las demás se corren para abrirle espacio.
function arrastrar(e) {
  if (e.button || document.querySelector('.cancion.fantasma')) return;   // solo la copia de una carátula: el DAW usa ese mismo nombre para otra cosa
  e.preventDefault();
  e.stopPropagation();
  const tira = $('#canciones');
  const tarjeta = e.currentTarget.closest('.cancion');
  const tarjetas = () => [...tira.querySelectorAll('.cancion')];
  const deQuien = new Map(tarjetas().map((t, i) => [t, canciones[i]]));
  const inicio = tarjeta.getBoundingClientRect();
  const dx = e.clientX - inicio.left, dy = e.clientY - inicio.top;

  const copia = tarjeta.cloneNode(true);
  copia.classList.add('fantasma');
  copia.style.cssText = `left:${inicio.left}px;top:${inicio.top}px;width:${inicio.width}px;height:${inicio.height}px`;
  document.body.append(copia);
  tarjeta.classList.add('hueco');
  llevandoTarjeta = true;

  const mover = (ev) => {
    const x = ev.clientX - dx, y = ev.clientY - dy;
    copia.style.left = `${x}px`;
    copia.style.top = `${y}px`;
    if (!tarjeta.isConnected) return;
    const borde = tira.getBoundingClientRect();
    if (ev.clientX > borde.right - 60) tira.scrollLeft += 14;
    if (ev.clientX < borde.left + 60) tira.scrollLeft -= 14;
    // Se cambia de lugar cuando el borde que va adelante pasa la mitad de la vecina.
    // offsetLeft ignora las animaciones en curso, para que no parpadee.
    const izq = x - borde.left + tira.scrollLeft;
    const mitad = (t) => t.offsetLeft + t.offsetWidth / 2;
    const lista = tarjetas();
    const yo = lista.indexOf(tarjeta);
    let siguiente = lista.slice(0, yo).find((t) => izq < mitad(t));
    if (!siguiente) {
      const pasadas = lista.slice(yo + 1).filter((t) => izq + inicio.width > mitad(t));
      if (!pasadas.length) return;
      siguiente = pasadas.at(-1).nextElementSibling;
    }
    const dondeEstaban = new Map(tarjetas().map((t) => [t, t.getBoundingClientRect().left]));
    tira.insertBefore(tarjeta, siguiente);
    for (const [t, izquierda] of dondeEstaban) {
      t.getAnimations().forEach((anim) => anim.cancel());
      const salto = izquierda - t.getBoundingClientRect().left;
      if (salto) t.animate([{ transform: `translateX(${salto}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
    }
  };

  const soltar = async () => {
    window.removeEventListener('pointermove', mover);
    window.removeEventListener('pointerup', soltar);
    window.removeEventListener('pointercancel', soltar);
    // La copia aterriza en su hueco.
    if (tarjeta.isConnected) {
      const fin = tarjeta.getBoundingClientRect();
      copia.classList.add('aterriza');
      copia.style.left = `${fin.left}px`;
      copia.style.top = `${fin.top}px`;
      await new Promise((listo) => setTimeout(listo, 180));
    }
    copia.remove();
    llevandoTarjeta = false;
    const repintar = pintarAlSoltar;
    pintarAlSoltar = false;
    tarjeta.classList.remove('hueco');
    const nuevas = tarjetas().map((t) => deQuien.get(t));
    // Si la lista cambió mientras tanto (llegó otra canción, se quitó una), manda la lista nueva.
    if (nuevas.length !== canciones.length || nuevas.some((c) => !canciones.includes(c)) || nuevas.every((c, i) => c === canciones[i])) { if (repintar) pintarCanciones(); return; }
    canciones = nuevas;
    canciones.forEach((c, i) => { c.orden = i; });
    pintarCanciones();
    await Promise.all(canciones.map((c) => datos.guardar(c)));
  };
  window.addEventListener('pointermove', mover);
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
}

// Menú de los 3 puntitos, pegado a su canción. Eliminar pide un segundo toque para confirmar.
let enMenu = null;
$('#menuBase').append(el('option', { value: '', textContent: '—' }),
  ...TONALIDADES.flatMap((t) => [t, `${t}m`]).map((t) => el('option', { value: t, textContent: t })));
$('#menuBase').onchange = async (e) => {
  if (!enMenu) return;
  const c = enMenu;
  $('#menuCancion').hidePopover();
  if (e.target.value) return aplicarTonoAudio(c, e.target.value);
  c.tonalidad = '';
  c.tonalidadManual = true;
  await datos.guardar(c);
  pintarCanciones();
};
// De arriba a abajo: +5 … 0 (la original) … −6. Solo en el modo de la canción: mayor con mayor, menor con menor.
function llenarTonos(c) {
  const lista = $('#menuTono');
  const m = /^([A-G]b?)(m?)$/.exec(c.tonalidad || '');
  lista.disabled = !m;
  if (!m) return lista.replaceChildren(el('option', { value: '', textContent: 'Primero elige la original' }));
  const base = TONALIDADES.indexOf(m[1]);
  lista.replaceChildren(...Array.from({ length: TONO_MAX - TONO_MIN + 1 }, (_, i) => TONO_MAX - i).map((n) => el('option', {
    value: String(n), textContent: `${TONALIDADES[(base + n + 12) % 12]}${m[2]} (${n > 0 ? '+' : ''}${n})`,
  })));
  lista.value = String(Math.max(TONO_MIN, Math.min(TONO_MAX, c.tono > TONO_MAX ? c.tono - 12 : c.tono || 0)));
  $('#menuTonoValor').textContent = m ? lista.selectedOptions[0]?.textContent || '' : 'Elige la original';
  $('#menuTonoBtn').disabled = !m;
}
// Tonalidad: una rueda a la derecha del menú, como la de un candado de maleta, con las letras alejándose arriba y abajo.
const ALTO_RUEDA = 340, ALTO_ITEM = 46;
function efectoRueda() {
  const rueda = $('#ruedaTono');
  const centro = rueda.scrollTop + ALTO_RUEDA / 2;
  for (const it of rueda.children) {
    const d = (it.offsetTop + ALTO_ITEM / 2 - centro) / ALTO_ITEM;
    const a = Math.abs(d);
    it.style.transform = `rotateX(${(-d * 26).toFixed(1)}deg) scale(${Math.max(0.55, 1 - a * 0.09).toFixed(3)})`;
    it.style.opacity = Math.max(0.22, 1 - a * 0.17).toFixed(2);
  }
}
function abrirRueda() {
  const sel = $('#menuTono');
  if (sel.disabled) return;
  $('#confTono').hidden = true;
  $('#menuPadSub').hidden = true;
  const sub = $('#menuTonoSub'), rueda = $('#ruedaTono');
  rueda.style.cssText = `height:${ALTO_RUEDA}px;padding:${(ALTO_RUEDA - ALTO_ITEM) / 2}px 0`;
  rueda.replaceChildren(...[...sel.options].map((o) => {
    const [, letra, n] = /^(\S+) \(([^)]+)\)$/.exec(o.textContent) || [, o.textContent, ''];
    const it = el('div', { className: 'ruedaItem', role: 'option', tabIndex: -1 }, el('b', { textContent: letra }), el('small', { textContent: n === '0' ? 'original' : n }));
    it.dataset.v = o.value;
    it.classList.toggle('actual', o.value === sel.value);
    it.ariaSelected = String(o.value === sel.value);
    return it;
  }));
  sub.hidden = false;
  const f = $('#menuTonoBtn').getBoundingClientRect(), m = $('#menuCancion').getBoundingClientRect();
  const ancho = sub.offsetWidth, alto = sub.offsetHeight;
  sub.style.left = `${m.right + 6 + ancho <= innerWidth - 4 ? m.right + 6 : Math.max(4, m.left - 6 - ancho)}px`;
  sub.style.top = `${Math.max(4, Math.min(f.top + f.height / 2 - alto / 2, innerHeight - alto - 4))}px`;
  const i = [...sel.options].findIndex((o) => o.value === sel.value);
  rueda.scrollTop = Math.max(0, i) * ALTO_ITEM;
  efectoRueda();
  rueda.focus({ preventScroll: true });
}
// Antes de cambiar el tono se pide confirmar: calcular de nuevo la canción toma su tiempo y volver atrás, el doble.
function elegirEnRueda(v) {
  const c = enMenu;
  if (!c) return;
  const nuevo = Number(v);
  if (nuevo === (c.tono || 0)) { $('#menuTonoSub').hidden = true; return; }   // ya está en ese tono
  const op = [...$('#menuTono').options].find((o) => o.value === String(nuevo));
  const [, letra, n] = /^(\S+) \(([^)]+)\)$/.exec(op?.textContent || '') || [, '', ''];
  $('#confTonoTitulo').textContent = '¿Cambiar la tonalidad?';
  $('#confTonoTexto').textContent = `${tonalidadSonando(c) || 'Original'} → ${letra} (${n})`;
  $('#confTonoSi').onclick = () => {
    $('#confTono').hidden = true;
    $('#menuTonoSub').hidden = true;
    if ($('#menuCancion').matches(':popover-open')) $('#menuCancion').hidePopover();
    ponerTono(c, nuevo);
  };
  $('#confTonoNo').onclick = () => { $('#confTono').hidden = true; $('#ruedaTono').focus({ preventScroll: true }); };   // la rueda sigue ahí para elegir otro
  $('#confTono').hidden = false;
  $('#confTonoSi').focus();
}
(() => {
  const rueda = $('#ruedaTono');
  let cuadro = 0;
  rueda.addEventListener('scroll', () => { cancelAnimationFrame(cuadro); cuadro = requestAnimationFrame(efectoRueda); });
  // Rueda del mouse: cada giro mueve un solo tono (el touchpad suma sus movimientos finos hasta completar uno).
  let acum = 0, ultimaVuelta = 0, objetivo = 0;
  const irA = (i) => { objetivo = Math.max(0, Math.min(rueda.children.length - 1, i)); rueda.scrollTo({ top: objetivo * ALTO_ITEM, behavior: 'smooth' }); };
  rueda.addEventListener('wheel', (e) => {
    e.preventDefault();
    const ahora = performance.now();
    if (ahora - ultimaVuelta < 150) return;   // el resto del mismo giro no cuenta
    acum += e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
    if (Math.abs(acum) < 30) return;
    const base = ahora - ultimaVuelta < 450 ? objetivo : Math.round(rueda.scrollTop / ALTO_ITEM);   // mientras se desplaza, cuenta desde donde va a llegar
    irA(base + Math.sign(acum));
    acum = 0;
    ultimaVuelta = ahora;
  }, { passive: false });
  // Con el mouse también se arrastra, como en el celular.
  let arrastre = null;
  rueda.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button) return;
    arrastre = { y: e.clientY, top: rueda.scrollTop, movio: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!arrastre) return;
    const dy = e.clientY - arrastre.y;
    if (!arrastre.movio && Math.abs(dy) < 4) return;
    if (!arrastre.movio) { arrastre.movio = true; rueda.classList.add('arrastrando'); }
    rueda.scrollTop = arrastre.top - dy;
  });
  const soltar = () => {
    if (!arrastre) return;
    const movio = arrastre.movio;
    arrastre = null;
    rueda.classList.remove('arrastrando');
    if (movio) { rueda.scrollTo({ top: Math.round(rueda.scrollTop / ALTO_ITEM) * ALTO_ITEM, behavior: 'smooth' }); rueda.dataset.arrastro = '1'; setTimeout(() => { delete rueda.dataset.arrastro; }, 50); }
  };
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
  rueda.addEventListener('click', (e) => {
    if (rueda.dataset.arrastro) return;
    const it = e.target.closest('.ruedaItem');
    if (it) elegirEnRueda(it.dataset.v);
  });
  rueda.addEventListener('keydown', (e) => {
    const i = Math.round(rueda.scrollTop / ALTO_ITEM);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); rueda.scrollTo({ top: Math.max(0, Math.min(rueda.children.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))) * ALTO_ITEM, behavior: 'smooth' }); }
    if (e.key === 'Enter') { e.preventDefault(); const it = rueda.children[i]; if (it) elegirEnRueda(it.dataset.v); }
  });
  $('#menuTonoBtn').onclick = (e) => { e.stopPropagation(); if ($('#menuTonoSub').hidden) abrirRueda(); else $('#menuTonoSub').hidden = true; };
})();
$('#menuTono').onchange = (e) => {
  const c = enMenu;
  $('#menuCancion').hidePopover();
  if (c) ponerTono(c, Number(e.target.value));
};
// El menú de la canción siempre cabe entero en la ventana: debajo de los tres puntos si alcanza; si no, sube,
// y si la ventana es muy baja se reparte en dos columnas (solo en último caso se desliza).
let lugarMenu = null;
function estadoDeSubida(c) {
  if (c.firmaSubida || c.nube) return '✓ Está en el catálogo';
  if (soloMidi(c)) return 'Proyecto MIDI: queda en este equipo';
  if (!c.tracks.length) return 'Sin audios: no sube';
  if (c.arreglo?.length) return 'No sube: tiene partes repetidas';
  if (!c.cancion_id && !c.fichaLista) return 'Para subir: «Buscar en Keynonia»';
  const sin = faltan(c);
  return sin.length ? `Para subir falta: ${sin.join(', ')}` : 'Por subir (con la cuenta maestra)';
}
function acomodarMenu() {
  const menu = $('#menuCancion');
  if (!lugarMenu || !menu.matches(':popover-open')) return;
  menu.classList.remove('doble');
  if (menu.scrollHeight > window.innerHeight - 18) menu.classList.add('doble');
  menu.style.left = `${Math.max(8, Math.min(lugarMenu.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(lugarMenu.bottom + 6, window.innerHeight - menu.offsetHeight - 8))}px`;
}
addEventListener('resize', acomodarMenu);
function opcionesCancion(c, ancla) {
  enMenu = c;
  $('#menuBase').value = c.tonalidad || '';
  // Solo editando, para que nadie lo cambie sin querer. Si la canción no tiene tono, se deja ponerlo siempre.
  $('#menuBase').parentElement.hidden = !editor && !!c.tonalidad;
  llenarTonos(c);
  const menu = $('#menuCancion');
  $('#menuEliminar').textContent = repertorio_?.id ? 'Quitar del Set List y Repertorio' : enMenu.nube ? 'Quitar del Set List' : 'Eliminar canción';
  $('#menuEliminar').classList.remove('seguro');
  $('#menuDescargar').hidden = !!c.nube;
  $('#menuKeynonia').textContent = c.cancion_id ? '✓ De Keynonia · cambiar' : 'Buscar en Keynonia';
  $('#menuSeguir').classList.toggle('activo', !!(c.seguir || c.cruce));
  pintarOpcionesPad(c);
  pintarFilaImagen(c);
  $('#menuFinales').classList.toggle('activo', !!c.platillosFinales);
  $('#menuCruce').classList.toggle('activo', !!c.cruce);
  pintarCruce(c);
  pintarVol(c);
  $('#menuVol').hidden = soloMidi(c);
  $('#menuKeynonia').disabled = $('#menuEnviar').disabled = soloMidi(c);     // un proyecto MIDI no va a Keynonia
  $('#menuMarcas').hidden = $('#menuCatalogo').hidden = !!CONTROL || !proyectos.esMaestra() || !(c.nube || c.firmaSubida);
  $('#menuEstado').textContent = estadoDeSubida(c);
  menu.showPopover();
  lugarMenu = ancla.getBoundingClientRect();
  acomodarMenu();
}
// Volumen propio de la canción: de a 1 dB, y el menú queda abierto para seguir ajustando mientras suena.
const VOL_MIN = -12, VOL_MAX = 6;
const textoVol = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} dB`;
function pintarVol(c) {
  const v = c.ajusteVol || 0;
  $('#volTexto').textContent = textoVol(v);
  $('#volTexto').classList.toggle('activo', v !== 0);
  $('#volMenos').disabled = v <= VOL_MIN;
  $('#volMas').disabled = v >= VOL_MAX;
}
function ajustarVol(paso) {
  const c = enMenu;
  if (!c) return;
  c.ajusteVol = paso === null ? 0 : Math.max(VOL_MIN, Math.min(VOL_MAX, Math.round((c.ajusteVol || 0) + paso)));
  pintarVol(c);
  if (c === motor.cancion) motor.aplicarMezcla();
  datos.guardar(c);
}
$('#volMenos').onclick = () => ajustarVol(-1);
$('#volMas').onclick = () => ajustarVol(1);
$('#volTexto').onclick = () => ajustarVol(null);
async function marcarEnMenu(campo) {
  const c = enMenu;
  if (!c) return;
  c[campo] = !c[campo];
  $('#menuCancion').hidePopover();
  pintarCanciones();
  await datos.guardar(c);
}
// Apagar la flecha apaga también la transición cruzada, que sin ella no existe.
$('#menuSeguir').onclick = () => {
  const c = enMenu;
  if (!c) return;
  c.seguir = !(c.seguir || c.cruce);
  if (!c.seguir) c.cruce = false;   // los platillos finales y el pad se quedan guardados: solo vuelven a sonar cuando pase a la siguiente
  $('#menuCancion').hidePopover();
  pintarCanciones();
  datos.guardar(c);
};
// Pad al finalizar: un submenú a la derecha con dos modos. Tocar el modo que ya está elegido lo apaga.
const textoPad = (c) => (c.padAlFinal ? (c.padModo === 'primera' ? '1.ª sección' : 'Permanente') : '');
function pintarOpcionesPad(c) {
  $('#menuPad').classList.toggle('activo', !!c.padAlFinal);
  $('#menuPadValor').textContent = textoPad(c);
  for (const b of document.querySelectorAll('#menuPadSub [data-padmodo]')) b.classList.toggle('activo', !!c.padAlFinal && (c.padModo || 'siempre') === b.dataset.padmodo);
}
$('#menuPad').onclick = (e) => {
  e.stopPropagation();
  const sub = $('#menuPadSub');
  if (!sub.hidden) { sub.hidden = true; return; }
  $('#menuTonoSub').hidden = true;
  if (enMenu) pintarOpcionesPad(enMenu);
  sub.hidden = false;
  const f = $('#menuPad').getBoundingClientRect(), m = $('#menuCancion').getBoundingClientRect();
  const ancho = sub.offsetWidth;
  sub.style.left = `${m.right + 6 + ancho <= innerWidth - 4 ? m.right + 6 : Math.max(4, m.left - 6 - ancho)}px`;
  sub.style.top = `${Math.max(4, Math.min(f.top - 8, innerHeight - sub.offsetHeight - 4))}px`;
};
for (const b of document.querySelectorAll('#menuPadSub [data-padmodo]')) b.onclick = (e) => {
  e.stopPropagation();
  const c = enMenu;
  if (!c) return;
  const modo = b.dataset.padmodo;
  if (c.padAlFinal && (c.padModo || 'siempre') === modo) c.padAlFinal = false; else { c.padAlFinal = true; c.padModo = modo; }
  $('#menuPadSub').hidden = true;
  $('#menuCancion').hidePopover();
  pintarCanciones();
  datos.guardar(c);
};
$('#menuCancion').addEventListener('toggle', (e) => { if (e.newState === 'closed') { $('#menuPadSub').hidden = true; $('#menuTonoSub').hidden = true; } });
$('#menuCancion').addEventListener('click', (e) => {
  if (!e.target.closest('#menuPad, #menuPadSub')) $('#menuPadSub').hidden = true;
  if (!e.target.closest('#menuTonoBtn, #menuTonoSub')) $('#menuTonoSub').hidden = true;
});
// Platillos finales: suenan en la sección Final o Ending (o en la transición a la siguiente), con o sin «Pasar a la siguiente».
$('#menuFinales').onclick = () => {
  const c = enMenu;
  if (!c) return;
  c.platillosFinales = !c.platillosFinales;
  $('#menuCancion').hidePopover();
  pintarCanciones();
  datos.guardar(c);
};
// Lleva cada marca a la línea de compás más cercana (sin juntar dos marcas en el mismo lugar).
$('#menuImantar').onclick = async () => {
  const c = enMenu;
  $('#menuCancion').hidePopover();
  if (!c?.sections.length) return aviso('Esa canción no tiene marcas');
  const r = rejilla(c);
  const usadas = new Set();
  let movidas = 0;
  for (const x of [...c.sections].sort((a, b) => a.t - b.t)) {
    const t = Math.max(0, pegar(r, x.t));   // la línea de compás o, si está lejos de una, el pulso o medio pulso
    const clave = t.toFixed(3);
    if (usadas.has(clave)) { usadas.add(x.t.toFixed(3)); continue; }
    usadas.add(clave);
    if (Math.abs(t - x.t) > 0.001) { x.t = t; movidas++; }
  }
  if (asegurarComienzo(c)) movidas++;
  await datos.guardar(c);
  if (c === actual) { if (!mirando()) motor.enCola = null; pintarSecciones(); }
  aviso(movidas ? `${movidas} marcas ajustadas a la rejilla` : 'Ya estaban en la rejilla', 4000);
};
// Línea de tiempo del cruce: el final de la canción, con la que se va bajando y la que entra subiendo.
function pintarCruce(c) {
  $('#cruceCaja').hidden = !c.cruce;
  $('#menuCancion').classList.toggle('ancho', !!c.cruce);
  if (!c.cruce) return;
  const porCompas = pulsosPorCompas(c);
  const total = porCompas * COMPASES_DE_MARGEN;
  const tiempos = Math.min(total, c.cruceTiempos || TIEMPOS_DE_CRUCE);
  const barra = $('#cruceTiempos');
  barra.max = total - 1;
  barra.value = total - tiempos;
  const x = (((total - tiempos) / total) * 280).toFixed(1);
  const marcas = Array.from({ length: COMPASES_DE_MARGEN - 1 }, (_, i) => {
    const m = ((i + 1) * 280) / COMPASES_DE_MARGEN;
    return `<line x1="${m}" x2="${m}" y1="0" y2="64" stroke="#fff" stroke-opacity="0.22"/>`;
  }).join('');
  $('#cruceDibujo').innerHTML = `${marcas}
    <path d="M0 12H${x}L280 58V64H0Z" fill="#1DB89A" fill-opacity=".3"/>
    <path d="M0 12H${x}L280 58" fill="none" stroke="#1DB89A" stroke-width="2.5"/>
    <path d="M${x} 58L280 12V64H${x}Z" fill="#5B9DFF" fill-opacity=".3"/>
    <path d="M${x} 58L280 12" fill="none" stroke="#5B9DFF" stroke-width="2.5"/>
    <line x1="${x}" x2="${x}" y1="0" y2="64" stroke="#fff" stroke-width="3"/>`;
  const compases = Math.floor(tiempos / porCompas);
  const sueltos = tiempos % porCompas;
  const partes = [];
  if (compases) partes.push(compases === 1 ? '1 compás' : `${compases} compases`);
  if (sueltos) partes.push(sueltos === 1 ? '1 tiempo' : `${sueltos} tiempos`);
  const segundos = (tiempos * 60) / (c.bpm || 120);
  $('#cruceTexto').textContent = `${partes.join(' y ')} antes · ${segundos.toFixed(segundos < 10 ? 1 : 0)} s`;
}
$('#menuCruce').onclick = async () => {
  const c = enMenu;
  if (!c) return;
  c.cruce = !c.cruce;   // el menú queda abierto para ajustar el cruce
  if (c.cruce) c.seguir = true;
  $('#menuSeguir').classList.toggle('activo', !!c.seguir);
  $('#menuCruce').classList.toggle('activo', c.cruce);
  pintarCruce(c);
  acomodarMenu();
  pintarCanciones();
  await datos.guardar(c);
};
$('#cruceTiempos').oninput = (e) => {
  if (!enMenu) return;
  enMenu.cruceTiempos = Number(e.target.max) + 1 - Number(e.target.value);
  pintarCruce(enMenu);
};
$('#cruceTiempos').onchange = () => { if (enMenu) datos.guardar(enMenu); };
// Si la carátula viene de Keynonia, solo la cuenta maestra puede cambiarla (y el cambio vale en Keynonia para todos).
let rolMaestra = { en: 0, es: false };
async function esMaestra() {
  if (Date.now() - rolMaestra.en < 60000) return rolMaestra.es;
  const es = nube.correo() ? await nube.rol().then((r) => r === 'admin').catch(() => false) : false;
  rolMaestra = { en: Date.now(), es };
  return es;
}
const filaImagen = () => $('#menuImagen').parentElement;
function pintarFilaImagen(c) {
  const deKeynonia = !!c.cancion_id;
  filaImagen().classList.toggle('apagada', deKeynonia && !rolMaestra.es);
  if (deKeynonia) esMaestra().then((es) => { if (enMenu === c) filaImagen().classList.toggle('apagada', !es); });
}
filaImagen().addEventListener('click', (e) => { if (filaImagen().classList.contains('apagada')) e.preventDefault(); });   // en gris: tocarla no hace nada
$('#menuImagen').onchange = async (e) => {
  const imagen = e.target.files[0];
  e.target.value = '';
  if (!imagen || !enMenu) return;
  $('#menuCancion').hidePopover();
  if (enMenu.cancion_id) {
    if (!(await esMaestra())) return;
    if (!confirm(`¿Reemplazar la carátula de «${enMenu.titulo}» en Keynonia?\n\nSe cambia en el catálogo y en los repertorios de todas las iglesias.`)) return;
    try {
      const { copias } = await keynonia.cambiarPortada(enMenu.cancion_id, imagen);
      aviso(`Carátula cambiada en Keynonia${copias ? ` y en ${copias} ${copias === 1 ? 'copia' : 'copias'} de iglesias` : ''}`, 6000);
    } catch (err) { aviso(`No se cambió: ${err.message}`, 7000); return; }
  }
  enMenu.portada = imagen;
  await datos.guardar(enMenu);
  pintarCanciones();
};
// Con un repertorio abierto, el Set List y el repertorio son lo mismo: quitar de uno es quitar del otro.
async function quitarDelRepertorio(c) {
  const r = repertorio_;
  const miId = r.mapa?.[c.id] || (c.cancion_id ? (await rep.copiaDeOrg(r.org, c.cancion_id))?.id : null);
  if (!miId) return true;                       // no estaba en el repertorio: nada que quitar allá
  const filas = await rep.filas(r.id);
  if (!filas.some((x) => x.cancion_id === miId)) return true;
  if (!confirm(`¿Quitar "${c.titulo}" también del repertorio «${r.titulo}»?`)) return false;
  await rep.quitar(r.id, miId);
  await opcionesRep?.quitar(r.id, miId).catch(() => {});
  r.filas = claveFilas(await rep.filas(r.id));
  return true;
}
$('#menuEliminar').onclick = async () => {
  const b = $('#menuEliminar');
  if (repertorio_?.id && enMenu) {
    // Con repertorio abierto se pregunta por el repertorio (reemplaza el «toca otra vez»).
    $('#menuCancion').hidePopover();
    const c = enMenu;
    try {
      if (!(await quitarDelRepertorio(c))) return;
    } catch (e) {
      return aviso(`No se pudo quitar del repertorio: ${e.message}`, 6000);
    }
    await eliminar(c);
    repertorio_.firma = JSON.stringify(paraKeynonia());
    await guardarRep();
    pintarRep();
    return aviso((c.tracks?.length || c.sections?.length) ? 'Quitada del Set List y del repertorio. Sigue en Mis canciones con todo lo que hiciste' : 'Quitada del Set List y del repertorio', 7000);
  }
  if (!b.classList.contains('seguro')) {
    b.classList.add('seguro');
    b.textContent = (enMenu.nube || enMenu.tracks?.length || enMenu.sections?.length) ? 'Toca otra vez para quitar (sigue en Mis canciones)' : '¿Seguro? Toca otra vez para eliminar';
    return;
  }
  $('#menuCancion').hidePopover();
  const guardada = enMenu.nube || enMenu.tracks?.length || enMenu.sections?.length;
  await eliminar(enMenu);
  aviso(guardada ? 'Quitada del Set List: sigue en Mis canciones con tus audios y secciones' : 'Canción eliminada', 7000);
};
$('#pantalla').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
document.addEventListener('fullscreenchange', () => pintarSw($('#pantalla'), !!document.fullscreenElement));
// Las salidas de audio se buscan solas al abrir Configuraciones.
async function detectarSalidas() {
  const nota = $('#sinSalidas');
  nota.hidden = true;
  if (motor.asio) return;   // con ASIO, la lista es la de la interfaz
  if (!motor.ctx.setSinkId || !navigator.mediaDevices?.enumerateDevices) {
    nota.textContent = 'Este equipo usa la salida de audio del sistema (se cambia en los ajustes del celular, la tablet o el computador).';
    nota.hidden = false;
    return;
  }
  const leer = async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput' && d.deviceId !== 'default' && d.deviceId !== 'communications');
  let salidas = await leer().catch(() => []);
  if (salidas.length && salidas.every((d) => !d.label) && !localStorage.getItem('km-pidio-audio')) {
    try { localStorage.setItem('km-pidio-audio', '1'); } catch { /* sin almacenamiento */ }   // el permiso se pide una sola vez
    try {
      // El navegador solo muestra los nombres de las salidas después de pedir permiso de audio.
      (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((x) => x.stop());
      salidas = await leer().catch(() => salidas);
    } catch { /* sin permiso se listan sin nombre */ }
  }
  $('#salida').replaceChildren(el('option', { value: '', textContent: 'Predeterminada' }),
    ...salidas.map((d, i) => el('option', { value: d.deviceId, textContent: d.label || `Salida ${i + 1}` })));
  const elegida = localStorage.getItem('km-salida');
  if (salidas.some((d) => d.deviceId === elegida)) $('#salida').value = elegida;   // que no vuelva a «Predeterminada»
}
$('#salida').onchange = async (e) => {
  try {
    await motor.usarDispositivo(e.target.value);
  } catch {
    return aviso('No se pudo usar esa salida');
  }
  try { localStorage.setItem('km-salida', e.target.value); } catch { /* sin almacenamiento */ }
  await acomodarInterfaz();   // las salidas de esa interfaz
  aviso(`Salida lista: ${motor.salidas} canales`);
};
// ASIO: la opción aparece solo en el programa de Windows.
// Con ASIO elegido pero sin funcionar, se suena por Windows con el clic y la guía callados.
motor.guiasCalladas = () => hayAsio() && !!asioGuardada() && !motor.asio;
let pidioAsio = false;   // eligió «ASIO» en Tipo de controlador (aunque todavía no haya interfaz)
function pintarSonido(equipos) {
  const activa = !!motor.asio, modoAsio = activa || !!equipos || pidioAsio || !!asioGuardada();
  $('#sinGuias').hidden = $('#reconectarAsio').hidden = !motor.guiasCalladas();
  $('#modoSonido').value = modoAsio ? 'asio' : '';
  $('#equipoAsio').hidden = !modoAsio;
  $('#salida').hidden = modoAsio;     // con ASIO, la lista de Windows no se muestra
  $('#elegirSalidas').hidden = false;   // todas las salidas se eligen igual: con ASIO por interfaz, sin ASIO por dispositivo
  if (equipos) $('#equipoAsio').replaceChildren(el('option', { value: '', textContent: equipos.length ? 'Elige la interfaz' : 'No hay interfaces ASIO' }),
    ...equipos.map((d) => el('option', { value: d.nombre, textContent: `${d.nombre} (${d.salidas} salidas)` })));
  if (activa) $('#equipoAsio').value = asioGuardada();
}
// Fuera de ASIO (MME/DirectX, navegador, tablet, celular) las salidas activas se guardan por dispositivo de Windows.
// Con la salida «Predeterminada» la interfaz puede cambiar: se guardan por su nombre, si se conoce.
const claveWinVieja = () => `win:${localStorage.getItem('km-salida') || ''}`;
const claveWin = () => (interfaz?.startsWith('win:') ? interfaz : claveWinVieja());
function aplicarSalidasWin() {
  if (motor.asio) return;
  const a = activasEn(motor, claveWin());
  ponerActivas(a?.claves);
  motor.ponerActivasWin(a?.numeros);
}
function salidasNuevas() { aplicarSalidasWin(); motor.aplicarMezcla(); pintarMezcla(); daw?.pintar(); }
async function usarInterfaz(nombre) {
  $('#errorAsio').hidden = true;
  traerInterfaz(`asio:${nombre}`, nombre);   // antes de abrirla: así se abre con sus salidas
  try {
    const info = await ponerAsio(motor, nombre);
    aviso(info.activas && info.activas.length < info.salidas ? `ASIO listo: ${info.activas.length} de ${info.salidas} salidas activas` : `ASIO listo: ${info.salidas} salidas`);
  } catch (e) {
    const callados = motor.guiasCalladas() ? '. Clic y guía callados' : '';
    const motivo = `ASIO no se pudo usar: ${e.message.replace(/^.*?Error: /, '')}${callados}`;
    aviso(motivo, 6000);
    $('#errorAsio').textContent = motivo;   // el aviso queda tapado por Configuraciones
    $('#errorAsio').hidden = false;
  }
  await acomodarInterfaz();
  salidasNuevas();
  pintarSonido(await listarAsio().catch(() => null));   // si falló, la lista sigue a la vista
}
// ---------- Cada interfaz con sus salidas ----------
// Se reconoce la interfaz conectada y se ponen las salidas que tiene guardadas: activas, Master, clic, guía y pistas de cada canción.
const interfaces = crearInterfaces();
let interfaz = null, traidaTarde = false;
function acomodarCancion(c) { return !!(c && interfaz && !CONTROL) && interfaces.acomodar(interfaz, c, motor.salidas); }
datos.alGuardarCancion((c) => { if (interfaz) interfaces.anotar(interfaz, c, motor.salidas); });
{ const cargar = motor.cargar; motor.cargar = function (c, ...resto) { acomodarCancion(c); return cargar.call(this, c, ...resto); }; }

// Lo que elige la persona queda guardado para esta interfaz.
motor.elegirSalidaMaster = (v) => { motor.ponerSalidaMaster(v); if (interfaz) interfaces.poner(interfaz, 'master', v); };

// null = todavía no se sabe (se está esperando la interfaz ASIO).
async function cualInterfaz() {
  if (motor.asio) return `asio:${asioGuardada()}`;
  if (motor.guiasCalladas()) return null;
  if (!motor.ctx.setSinkId || !navigator.mediaDevices?.enumerateDevices) return SIN_NOMBRE;
  const lista = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter((d) => d.kind === 'audiooutput');
  const id = typeof motor.ctx.sinkId === 'string' ? motor.ctx.sinkId : '';
  let d = lista.find((x) => x.deviceId === (id || 'default'));
  if (!id && d) d = lista.find((x) => x !== d && x.deviceId !== 'communications' && x.label && d.label.includes(x.label)) || d;   // «Predeterminada» → la interfaz de verdad
  const nombre = limpiarNombre(d?.label);
  return nombre ? `win:${nombre}` : SIN_NOMBRE;
}
const nombreInterfaz = (clave) => (clave === SIN_NOMBRE ? 'Este equipo' : clave.slice(clave.indexOf(':') + 1));

// Deja puestas las salidas activas y la del Master de esa interfaz. local = con qué nombre las guarda este equipo.
function traerInterfaz(clave, local) {
  interfaces.nombrar(clave);
  // La primera de todas adopta lo que ya había en este equipo; una nueva parte limpia, sin las salidas de otra.
  const primera = interfaces.vacio();
  if (!interfaces.tiene(clave)) interfaces.abrir(clave, primera ? { master: motor.salidaMaster } : {});
  const activas = interfaces.leer(clave, 'activas'), propias = salidasElegidas(local) || (primera && !motor.asio && salidasElegidas(claveWinVieja()));
  if (activas) guardarSalidas(local, activas.total, activas.claves);
  else if (propias) { interfaces.abrir(clave, { activas: propias }); guardarSalidas(local, propias.total, propias.claves); }
  const master = interfaces.leer(clave, 'master') || '';
  if (master !== motor.salidaMaster) motor.ponerSalidaMaster(master);
}
let turnoInterfaz = Promise.resolve();
const acomodarInterfaz = () => (turnoInterfaz = turnoInterfaz.then(async () => {
  if (CONTROL) return;
  const clave = await cualInterfaz();
  if (!clave) return;
  const conocida = interfaces.tiene(clave), antes = localStorage.getItem('km-interfaz');
  interfaz = clave;
  traerInterfaz(clave, motor.asio ? asioGuardada() : claveWin());
  traidaTarde = false;
  aplicarSalidasWin();
  for (const c of new Set([...canciones, actual, motor.cancion])) if (acomodarCancion(c)) await datos.guardar(c);
  motor.aplicarMezcla();
  pintarMezcla();
  daw?.pintar();
  $('#notaInterfaz').textContent = clave === SIN_NOMBRE ? 'Las salidas se guardan en este equipo' : `«${nombreInterfaz(clave)}»: sus salidas se guardan en tu cuenta`;
  if (antes && antes !== clave) aviso(conocida ? `«${nombreInterfaz(clave)}»: listas sus salidas` : `Interfaz nueva: «${nombreInterfaz(clave)}». Elige sus salidas`, 6000);
  try { localStorage.setItem('km-interfaz', clave); } catch { /* sin almacenamiento */ }
}).catch((e) => registrar('INTERFAZ', e)));
// Llegó algo de la cuenta: con la música sonando no se mueve ninguna salida; se pone al detenerse.
cada(() => { if (traidaTarde && !motor.sonando) acomodarInterfaz(); }, 2000);
if (!CONTROL) {
  let reloj = 0;
  navigator.mediaDevices?.addEventListener?.('devicechange', () => {
    clearTimeout(reloj);
    reloj = setTimeout(async () => {
      if (motor.asio) return;
      const elegida = localStorage.getItem('km-salida');
      // La que se había elegido volvió a conectarse: se vuelve a ella.
      if (elegida && motor.ctx.sinkId !== elegida && !motor.sonando
        && (await navigator.mediaDevices.enumerateDevices().catch(() => [])).some((d) => d.kind === 'audiooutput' && d.deviceId === elegida)) await motor.usarDispositivo(elegida).catch(() => {});
      acomodarInterfaz();
    }, 900);
  });
}
// Elegir salidas (ASIO): como en un DAW, solo las activas aparecen en las listas y se mandan a la interfaz.
function abrirSalidas() {
  const nombre = motor.asio ? asioGuardada() : claveWin(), total = motor.salidas, master = motor.nombreSalida('');
  const usadas = new Set();
  for (const c of new Set([...canciones, actual])) {
    for (const v of [...(c?.tracks || []).map((t) => t.salida), c?.salidaClick, c?.salidaGuia]) if (v) usadas.add(v);
  }
  const todas = [];
  for (let i = 1; i <= total; i++) { todas.push(`m${i}`); if (i % 2 && i < total) todas.push(`p${i}`); }
  // La primera vez: en una interfaz chica parten todas; en una mesa, solo las que ya se usan.
  const elegidas = salidasElegidas(nombre)?.claves || (total <= 8 ? todas : [...usadas]);
  const marcadas = new Set([...elegidas.filter((v) => todas.includes(v)), master]);
  const pintar = () => {
    const boton = (v) => {
      const n = Number(v.slice(1)), puesta = marcadas.has(v);
      const nota = v === master ? 'Master' : usadas.has(v) ? 'En uso' : '';
      const b = el('button', { className: puesta ? 'tecla activo' : 'tecla', type: 'button', disabled: v === master,
        ariaPressed: String(puesta), ariaLabel: v[0] === 'm' ? `Salida ${n} mono` : `Salidas ${n} y ${n + 1} estéreo`,
        textContent: v[0] === 'm' ? String(n) : `${n}-${n + 1}` });
      if (nota) b.append(el('small', { textContent: nota }));
      b.onclick = () => { if (!marcadas.delete(v)) marcadas.add(v); pintar(); $(`#salLista [data-v=${v}]`)?.focus(); };
      b.dataset.v = v;
      return b;
    };
    const filas = [];
    for (let i = 1; i <= total; i += 2) filas.push(el('div', { className: 'salFila' }, ...[`m${i}`, `m${i + 1}`, `p${i}`].filter((v) => todas.includes(v)).map(boton)));
    $('#salLista').replaceChildren(...filas);
    const apagadas = [...usadas].filter((v) => todas.includes(v) && !marcadas.has(v)).length;
    $('#salNota').textContent = apagadas ? `${apagadas} en uso sin activar: podrían no sonar` : `${marcadas.size} activas`;
  };
  $('#salTodas').onclick = () => { for (const v of todas) marcadas.add(v); pintar(); };
  $('#salNinguna').onclick = () => { marcadas.clear(); marcadas.add(master); pintar(); };
  $('#salAplicar').onclick = async () => {
    if (motor.sonando) return ($('#salNota').textContent = 'Detén la canción para aplicar');
    guardarSalidas(nombre, total, todas.filter((v) => marcadas.has(v)));
    if (interfaz) interfaces.poner(interfaz, 'activas', { total, claves: todas.filter((v) => marcadas.has(v)) });
    $('#dSalidas').close();
    if (motor.asio) return usarInterfaz(nombre);
    salidasNuevas();
    aviso("Salidas aplicadas");
  };
  pintar();
  if (!$('#dSalidas').open) $('#dSalidas').showModal();
}
$('#elegirSalidas').onclick = abrirSalidas;
// Al conectar por primera vez una mesa con muchas salidas, se ofrece elegirlas.
async function elegirInterfaz(nombre) {
  await usarInterfaz(nombre);
  if (motor.asio && motor.salidas > 8 && !salidasElegidas(nombre)) abrirSalidas();
}
if (hayAsio()) {
  $('#modoSonido').querySelector('[value=asio]').hidden = false;
  $('#modoSonido').onchange = async (e) => {
    if (!e.target.value) {
      pidioAsio = false;
      $('#errorAsio').hidden = true;
      await quitarAsio(motor);
      await acomodarInterfaz();
      salidasNuevas();
      pintarSonido();
      return aviso('Sonido normal de Windows');
    }
    pidioAsio = true;
    let fallo = '';
    const equipos = await listarAsio().catch((err) => { fallo = String(err?.message || err).replace(/^.*?Error: /, ''); return Array.of(); });
    if (!equipos.length) {
      const motivo = `No se encontró ninguna interfaz ASIO${fallo ? `: ${fallo}` : '. Revisa que la interfaz esté conectada y su controlador ASIO instalado'}`;
      registrar('ASIO', motivo);
      $('#errorAsio').textContent = motivo;   // a la vista dentro de Configuraciones, no solo un aviso que queda tapado
      $('#errorAsio').hidden = false;
      pintarSonido([]);
      return aviso(motivo, 6000);
    }
    $('#errorAsio').hidden = true;
    pintarSonido(equipos);
    if (equipos.length === 1) await elegirInterfaz(equipos.at(0).nombre);
  };
  $('#equipoAsio').onchange = (e) => { if (e.target.value) elegirInterfaz(e.target.value); };
  alCaerAsio(async (motivo) => {
    await quitarAsio(motor, false);   // la próxima vez que se abra, se intenta de nuevo
    salidasNuevas();
    pintarSonido();
    aviso(`${motivo}. Sonando por Windows: clic y guía callados`, 8000);
  });
  const reconectar = async () => {
    const equipos = await listarAsio().catch(() => Array.of());
    if (!equipos.some((d) => d.nombre === asioGuardada())) {
      pintarSonido(equipos);   // la lista muestra las interfaces que sí están conectadas
      if (equipos.length === 1) {   // la guardada no está, pero hay otra sola: se usa esa y se avisa
        const antes = asioGuardada(), ahora = equipos[0].nombre, conocida = interfaces.tiene(`asio:${ahora}`);
        await elegirInterfaz(ahora);
        registrar('ASIO', `Cambió de interfaz: «${antes}» → «${ahora}»`);
        return aviso(`Cambió de interfaz: ahora «${ahora}». ${conocida ? 'Se pusieron sus salidas' : 'Elige sus salidas'}`, 10000);
      }
      $('#errorAsio').textContent = `La interfaz ASIO «${asioGuardada()}» no está conectada${equipos.length ? '. Elige otra en la lista' : ''}`;
      $('#errorAsio').hidden = false;
      return aviso('La interfaz ASIO no está conectada: clic y guía callados', 8000);
    }
    pintarSonido(equipos);
    await usarInterfaz(asioGuardada());
  };
  $('#reconectarAsio').onclick = reconectar;
  if (asioGuardada()) { pintarSonido(); reconectar(); }
}
$('#salidaClick').onchange = (e) => { if (actual) { actual.salidaClick = e.target.value; motor.aplicarMezcla(); guardar(); salidaParaTodas('click', e.target.value); } };
$('#bTempo').addEventListener('click', () => {
  $('#salidaClick').replaceChildren(...opcionesSalida(motor.salidas, motor.salidaMaster).map(([v, texto]) => el('option', { value: v, textContent: texto })));
  $('#salidaClick').value = actual?.salidaClick || '';
});

// Pad: el botón enciende y apaga; sus tres puntitos eligen el pad. Suena en la tonalidad de la canción,
// salvo que para esa canción se haya elegido otra nota.
const ajustesPad = { modo: 'ambiental', vol: 1, entrada: 2000, salida: 3000, escala: 2, perillas: null, elegido: null };
try {
  const guardado = JSON.parse(localStorage.getItem('km-pad'));
  if (guardado && !guardado.escala && guardado.vol === 0.5) guardado.vol = 1;   // el volumen de partida ahora es 0 dB
  Object.assign(ajustesPad, guardado);
} catch { /* valores de partida */ }
let volEquipo = ajustesPad.vol;   // el de este equipo; con un repertorio puesto puede sonar el del repertorio
const guardarAjustesPad = (soloVolumen) => {
  // Manejando otro equipo, los ajustes son los de allá.
  if (CONTROL) { if (!soloVolumen) { motor.tocado.set('padAjustes', performance.now()); motor.seguido('padAjustes', () => motor.orden('padAjustes', fichaPad())); } return; }
  try { localStorage.setItem('km-pad', JSON.stringify({ ...ajustesPad, vol: volEquipo })); } catch { /* sin almacenamiento */ } };
function ponerVolPad(g) {
  ajustesPad.vol = g;
  pad.volumen(g);
  if (CONTROL) return guardarAjustesPad(true);
  if (!ajustesRep?.cambiar('padVol', g)) guardarEnEquipo({ padVol: g });
}
pad.modo(ajustesPad.modo);
pad.volumen(ajustesPad.vol);
pad.fundidos(ajustesPad.entrada, ajustesPad.salida);

// El sonido del pad personalizado y los pads guardados (hasta 4, en la cuenta de la persona).
const MAX_PADS = 4;
const PERILLAS = Object.fromEntries([...document.querySelectorAll('[data-pad]')].map((r) => [r.dataset.pad, { min: Number(r.min), max: Number(r.max), v: Number(r.value) }]));
const lasPerillas = (p) => Object.fromEntries(Object.entries(PERILLAS).map(([k, { min, max, v }]) => [k, Number.isFinite(p?.[k]) ? Math.max(min, Math.min(max, p[k])) : v]));
const mismasPerillas = (a, b) => Object.keys(PERILLAS).every((k) => a?.[k] === b?.[k]);
const pulirPads = (l) => (Array.isArray(l) ? l : []).filter((x) => x?.id && x.nombre).slice(0, MAX_PADS)
  .map((x) => ({ id: String(x.id).slice(0, 40), nombre: String(x.nombre).slice(0, 24), perillas: lasPerillas(x.perillas) }));
const fichaPad = () => ({ modo: ajustesPad.modo, entrada: ajustesPad.entrada, salida: ajustesPad.salida, perillas: ajustesPad.perillas, elegido: ajustesPad.elegido });
function ponerAjustesPad(a) {
  const ms = (x, d) => (Number.isFinite(x) ? Math.max(0, Math.min(8000, x)) : d);
  Object.assign(ajustesPad, { modo: a.modo === 'personalizado' ? 'personalizado' : 'ambiental', perillas: lasPerillas(a.perillas),
    entrada: ms(a.entrada, ajustesPad.entrada), salida: ms(a.salida, ajustesPad.salida), elegido: typeof a.elegido === 'string' ? a.elegido.slice(0, 40) : null });
}
ajustesPad.perillas = lasPerillas(ajustesPad.perillas);
let misPads = CONTROL ? [] : pulirPads(interfaces.leer(CUENTA, 'pads'));
let probando = null;                 // { modo, perillas, elegido } mientras está abierta la ventana del pad
const puestas = lasPerillas();       // lo que tiene ahora el sonido: solo se toca lo que cambia
function sonarPad() {
  if (CONTROL) return motor.seguido('padPrueba', () => { const { modo, perillas } = probando || ajustesPad; motor.orden('padPrueba', { modo, perillas }); });
  const { modo, perillas } = probando || ajustesPad;
  for (const k of Object.keys(PERILLAS)) if (perillas[k] !== puestas[k]) { puestas[k] = perillas[k]; pad[k](perillas[k]); }
  pad.modo(modo);
}
if (!CONTROL) sonarPad();
function guardarPads(lista) {
  misPads = pulirPads(lista);
  if (CONTROL) motor.orden('padGuardados', { lista: misPads }); else interfaces.poner(CUENTA, 'pads', misPads);
  pintarPads();
}
$('#faderPad').value = aDeslizador(ajustesPad.vol);

const cancionDelPad = () => (motor.sonando && motor.cancion) || actual;
const notaDeTono = (c) => {
  const m = /^([A-G]b?)/.exec(tonalidadSonando(c));
  return m ? TONALIDADES.indexOf(m[1]) : null;
};
const notaDePad = (c) => (!c ? null : Number.isInteger(c.padNota) ? c.padNota : notaDeTono(c));
const errorPad = (e) => aviso(`No se pudo tocar el pad: ${e.message}`, 6000);

$('#padNotas').append(...TONALIDADES.map((n, i) => el('button', { textContent: n, onclick: async () => {
  const c = cancionDelPad();
  if (!c) return;
  if (i === notaDeTono(c)) delete c.padNota; else c.padNota = i;   // la de la canción no hace falta guardarla
  await datos.guardar(c);
  if (pad.activa() !== null) pad.poner(i).then(pintarPad).catch(errorPad);
  pintarPad();
} })));

function pintarPad() {
  const nota = notaDePad(cancionDelPad());
  [...$('#padNotas').children].forEach((b, i) => b.classList.toggle('activo', i === nota));
  $('#bPad').classList.toggle('activo', pad.activa() !== null);
  $('#canalPad').hidden = pad.activa() === null;
}

$('#bPad').onclick = async () => {
  if (pad.activa() !== null) { pad.parar(); return pintarPad(); }
  const n = notaDePad(cancionDelPad());
  if (n === null) { aviso('Elige la nota del pad'); return abrirDialogoPad(ajustesPad.modo); }
  try { await pad.poner(n); } catch (e) { errorPad(e); }
  pintarPad();
};
$('#faderPad').oninput = (e) => ponerVolPad(aGanancia(Number(e.target.value)));
$('#faderPad').ondblclick = (e) => { e.target.value = CERO; $('#faderPad').oninput(e); };

// Los tres puntitos: el menú sale a la derecha del botón.
const textoFundidos = () => {
  $('#padEntradaTxt').textContent = `${Math.round(ajustesPad.entrada / 1000)} s`;
  $('#padSalidaTxt').textContent = `${Math.round(ajustesPad.salida / 1000)} s`;
};
function pintarMenuPad() {
  $('#padEntrada').value = ajustesPad.entrada;
  $('#padSalida').value = ajustesPad.salida;
  textoFundidos();
  $('#padAmbiental .ticket').classList.toggle('puesto', ajustesPad.modo === 'ambiental');
  $('#padPersonal .ticket').classList.toggle('puesto', ajustesPad.modo === 'personalizado');
  // Al lado: el manual y los guardados.
  const fila = (nombre, puesto, onclick) => el('button', { className: 'tecla', type: 'button', onclick }, el('span', { textContent: nombre }), el('span', { className: `ticket${puesto ? ' puesto' : ''}`, textContent: '✓' }));
  const personal = ajustesPad.modo === 'personalizado', elegido = misPads.find((p) => p.id === ajustesPad.elegido);
  $('#padSub').replaceChildren(fila('Custom', personal && !elegido, () => abrirDialogoPad('personalizado')),
    ...misPads.map((p) => fila(p.nombre, personal && p === elegido, () => {
      Object.assign(ajustesPad, { modo: 'personalizado', perillas: { ...p.perillas }, elegido: p.id });
      sonarPad();
      guardarAjustesPad();
      $('#popPad').hidePopover();
      aviso(`Pad «${p.nombre}»`, 2500);
    })));
}
$('#padMas').onclick = (e) => {
  e.stopPropagation();
  pintarMenuPad();
  const menu = $('#popPad');
  menu.showPopover();
  const r = $('#bPad').getBoundingClientRect();
  menu.style.left = `${Math.min(r.right + 8, window.innerWidth - menu.offsetWidth - 8)}px`;
  menu.style.top = `${r.top}px`;
};
const ponerFundido = (campo) => (e) => {
  ajustesPad[campo] = Math.max(0, Number(e.target.value) || 0);
  textoFundidos();
  pad.fundidos(ajustesPad.entrada, ajustesPad.salida);
  guardarAjustesPad();
};
$("#padEntrada").oninput = ponerFundido("entrada");
$("#padSalida").oninput = ponerFundido("salida");

let confirmadoPad = false;
function abrirDialogoPad(modo) {
  probando = { modo, perillas: { ...ajustesPad.perillas }, elegido: ajustesPad.elegido };
  $('#popPad').hidePopover?.();
  confirmadoPad = false;
  $('#padTitulo').textContent = modo === 'ambiental' ? 'Ambiental pad' : 'Personalizado pad';
  $('#perillas').hidden = $('#padMios').hidden = modo === 'ambiental';
  pintarPads();
  sonarPad();   // se oye como quedará; si se cierra sin «Listo», vuelve al anterior
  pintarPad();
  $('#dPad').showModal();
}
$('#padAmbiental').onclick = () => abrirDialogoPad('ambiental');
$('#padPersonal').onclick = () => {
  const sub = $('#padSub');
  if (sub.matches(':popover-open')) return sub.hidePopover();
  sub.showPopover();
  const r = $('#popPad').getBoundingClientRect(), b = $('#padPersonal').getBoundingClientRect();
  const derecha = r.right + 8 + sub.offsetWidth <= innerWidth - 8;
  sub.style.left = `${Math.max(8, derecha ? r.right + 8 : r.left - 8 - sub.offsetWidth)}px`;
  sub.style.top = `${Math.max(8, Math.min(b.top, innerHeight - sub.offsetHeight - 8))}px`;
};
$('#padListo').onclick = () => {
  confirmadoPad = true;
  // Un pad guardado que se movió y no se guardó queda como manual.
  const suyo = misPads.find((p) => p.id === probando.elegido);
  Object.assign(ajustesPad, { modo: probando.modo, perillas: { ...probando.perillas }, elegido: suyo && mismasPerillas(suyo.perillas, probando.perillas) ? suyo.id : null });
  guardarAjustesPad();
  $('#dPad').close();
};
$('#dPad').addEventListener('close', () => { probando = null; if (!confirmadoPad) sonarPad(); });   // sin «Listo», vuelve a como estaba
for (const r of document.querySelectorAll('[data-pad]')) r.oninput = () => { probando.perillas[r.dataset.pad] = Number(r.value); sonarPad(); pintarBotonesPad(); };

const padElegido = () => misPads.find((p) => p.id === probando?.elegido);
function pintarBotonesPad() {
  const p = padElegido(), movido = !!p && !mismasPerillas(p.perillas, probando.perillas);
  $('#padCambios').hidden = !movido;
  if (movido) $('#padCambios').textContent = `Guardar cambios en «${p.nombre}»`;
  $('#padGuardar').hidden = misPads.length >= MAX_PADS;
}
function pintarPads() {
  if (!probando) return;
  for (const r of document.querySelectorAll('[data-pad]')) r.value = probando.perillas[r.dataset.pad];
  $('#padGuardados').replaceChildren(...misPads.map((p) => {
    const nombre = el('button', { className: `tecla padNombre${p.id === probando.elegido ? ' activo' : ''}`, type: 'button', textContent: p.nombre, onclick: () => {
      Object.assign(probando, { elegido: p.id, perillas: { ...p.perillas } });
      sonarPad();
      pintarPads();
    } });
    const fila = el('div', { className: 'padFila' }, nombre);
    fila.append(el('button', { className: 'padPuntos', type: 'button', textContent: '⋮', ariaLabel: `Opciones de ${p.nombre}`, onclick: (e) => {
      e.currentTarget.remove();
      fila.append(el('button', { className: 'tecla peligro', type: 'button', textContent: 'Eliminar', onclick: () => {
        if (probando.elegido === p.id) probando.elegido = null;
        if (ajustesPad.elegido === p.id) { ajustesPad.elegido = null; guardarAjustesPad(); }
        guardarPads(misPads.filter((x) => x.id !== p.id));
      } }));
    } }));
    return fila;
  }));
  pintarBotonesPad();
}
$('#padCambios').onclick = () => {
  const p = padElegido();
  guardarPads(misPads.map((x) => (x === p ? { ...x, perillas: { ...probando.perillas } } : x)));
  aviso(`Pad «${p.nombre}» actualizado`, 2500);
};
$('#padGuardar').onclick = () => {
  let n = 1;
  while (misPads.some((p) => p.nombre === `Pad ${n}`)) n++;
  const campo = el('input', { type: 'text', maxLength: 24, value: `Pad ${n}`, ariaLabel: 'Nombre del pad', autocomplete: 'off' });
  const guardarlo = () => {
    const nombre = campo.value.trim();
    if (!nombre) return campo.focus();
    d.close();
    d.remove();
    if (!probando) return;
    probando.elegido = datos.nuevoId();
    guardarPads([...misPads, { id: probando.elegido, nombre, perillas: { ...probando.perillas } }]);
    aviso(`Pad «${nombre}» guardado`, 2500);
  };
  campo.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); guardarlo(); } };
  const d = dialogoRep('Guardar configuración de pad', campo, el('button', { className: 'tecla activo', type: 'button', textContent: 'Guardar', onclick: guardarlo }));
  d.id = 'dNombrePad';
  campo.focus();
  campo.select();
};

// MIDI y teclado
const ACCIONES = {
  play: ['Play / pausa', alternar], stop: ['Detener', detener],
  fade: ['Bajar / subir música', () => motor.alternarMusica()],
  ant: ['Canción anterior', () => vecina(-1)], sig: ['Canción siguiente', () => vecina(1)],
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`s${i}`, [`Sección ${i + 1}`, async () => { await volver(); $('#marcas').children[i]?.querySelector('.sigla').click(); }]])),
};
const controlador = crearControlador({ aviso, alCambiarEquipos: () => pintarLuzMidi() });
$('#bControlador').onclick = () => controlador.alternar();
let mapaMidi = {};
try { mapaMidi = JSON.parse(localStorage.getItem('km-midi')) || {}; } catch { /* mapa vacío */ }
let aprendiendo = null;

function mensajeMidi({ data }, entrada) {
  const [estado, d1, d2] = data;
  // Pistas MIDI que escuchan esta entrada. Los "soltar nota" pasan aunque la pista esté silenciada.
  const suelta = (estado & 0xf0) === 0x80 || ((estado & 0xf0) === 0x90 && d2 === 0);
  if (estado < 0xf0) {
    for (const m of (motor.cancion || actual)?.midi || []) {
      if (entrada && m.entrada === entrada && m.salida && !estaApagada(m) && (!m.mute || suelta)) midi.reenviar(m.salida, m.canal, [...data]);
    }
  }
  if (controlador.mensaje(estado, d1, d2, entrada)) return;      // el mapa del controlador va primero
  const tipo = estado & 0xf0;
  if (!((tipo === 0x90 || tipo === 0xb0) && d2 > 0) && tipo !== 0xc0) return;
  const clave = `${estado}:${d1}`;
  if (aprendiendo) {
    for (const k of Object.keys(mapaMidi)) if (mapaMidi[k] === aprendiendo) delete mapaMidi[k];
    mapaMidi[clave] = aprendiendo;
    try { localStorage.setItem('km-midi', JSON.stringify(mapaMidi)); } catch { /* sin almacenamiento */ }
    aviso(`Asignado: ${ACCIONES[aprendiendo][0]}`);
    aprendiendo = null;
    return;
  }
  ACCIONES[mapaMidi[clave]]?.[1]();
}

// Pantalla MIDI: qué salidas y entradas están activadas.
// La luz del controlador en el botón ≡: verde si responde, roja si se cortó. Solo aparece si ya se usó uno aquí.
let cortadoDesde = 0, avisoCorte = 0, corteAvisado = '';
function pintarLuzMidi() {
  const estados = controlador.equipos().map((n) => [n, midi.estadoEntrada(n)]).filter(([, e]) => e);
  const mal = estados.find(([, e]) => e !== 'ok');
  if (!mal) {
    clearTimeout(avisoCorte); avisoCorte = 0; cortadoDesde = 0;
    if (corteAvisado && estados.length) aviso(`«${corteAvisado}» está conectado de nuevo`, 3000);
    corteAvisado = '';
  } else if (!cortadoDesde) {
    cortadoDesde = Date.now();
    avisoCorte = setTimeout(() => {               // un corte de un instante se arregla solo: no se molesta por eso
      corteAvisado = mal[0];
      aviso(mal[1] === 'ocupada' ? `«${mal[0]}» lo está usando otro programa` : `«${mal[0]}» se desconectó: revisa el cable`, 6000);
      pintarLuzMidi();
    }, 3000);
  }
  const rojo = !!mal && !!corteAvisado;
  $('#bAjustes').dataset.midi = !estados.length ? '' : rojo ? 'cortado' : 'ok';
  $('#maReconectar').hidden = !rojo;
  if (rojo) $('#maReconectar span').textContent = `Reconectar ${mal[0]}`;
}
async function reconectarMidi() {
  aviso('Reconectando MIDI…', 2000);
  if (!(await midi.reconectar())) aviso('No se pudo usar MIDI en este equipo', 5000);
}
const midi = crearMidi(motor.ctx, { alMensaje: mensajeMidi, alCambiar: () => { pintarMidi(); pintarLuzMidi(); daw?.pintar(); },
  alError: (salida, e) => aviso(`MIDI: la salida «${salida}» no recibió el envío (${e?.message || e})`, 8000) });
motor.midi = midi;
// La pista de Keynonia sale sola de las secciones: por el puerto que se llame Keynonia o,
// si no hay, por el que use la canción o el primero activado.
motor.midiDe = (c) => pistasMidi(c, puertoKeynonia(midi.salidas())
  || (c.midi || []).find((m) => /ke[yi]non[ií]a/i.test(m.name ?? m.nombre ?? ''))?.salida || midi.activas()[0]);

function puertos(lista, activo, alternar, vacio, ocupada = () => false, estado = () => '') {
  if (!lista.length) return [el('p', { className: 'nota', textContent: vacio })];
  return lista.map((nombre) => el('button', {
    className: activo(nombre) && !ocupada(nombre) ? 'tecla puerto activo' : 'tecla puerto',
    disabled: ocupada(nombre),
    onclick: () => { alternar(nombre); pintarMidi(); daw?.pintar(); },
  }, el('span', { textContent: nombre }), el('b', { textContent: ocupada(nombre) ? 'Se usa como salida' : activo(nombre) && estado(nombre) === 'ocupada' ? 'La usa otro programa' : activo(nombre) ? '✓ Activada' : 'Tocar para activar' })));
}

function pintarMidi() {
  $('#midiSalidas').replaceChildren(...puertos(midi.salidas(), midi.salidaActiva, midi.alternarSalida, 'No hay salidas MIDI en este computador'));
  $('#midiEntradas').replaceChildren(...puertos(midi.entradas(), midi.entradaActiva, midi.alternarEntrada, 'No hay entradas MIDI conectadas', midi.salidaActiva, midi.estadoEntrada));
  const pedidas = [...new Set((actual?.midi || []).map((m) => m.salida).filter(Boolean))];
  $('#midiPedidas').textContent = pedidas.length ? `Esta canción usa: ${pedidas.join(', ')}` : '';
}

// MIDI: una sección de Configuraciones; al abrirla se pide el acceso y se listan los puertos.
async function abrirPanelMidi() {
  const error = $('#midiError');
  error.hidden = true;
  if (!(await midi.activar())) {
    error.textContent = 'No se pudo usar MIDI en este navegador (usa Chrome y permite el acceso)';
    error.hidden = false;
    return;
  }
  pintarMidi();
}
// Secciones de Configuraciones: Audio, MIDI y Otras.
function irAPestana(nombre) {
  for (const b of document.querySelectorAll('.ajPest')) {
    const es = b.dataset.pest === nombre;
    b.classList.toggle('activo', es);
    b.setAttribute('aria-selected', String(es));
  }
  for (const p of document.querySelectorAll('.ajPanel')) p.hidden = p.dataset.pest !== nombre;
  if (nombre === 'midi') abrirPanelMidi();
}
for (const b of document.querySelectorAll('.ajPest')) b.onclick = () => irAPestana(b.dataset.pest);
$('#midi').append(...Object.entries(ACCIONES).map(([k, [nombre]]) => el('button', { textContent: nombre, className: 'tecla', onclick: () => {
  aprendiendo = k;
  aviso(`Aprieta un botón del controlador para: ${nombre}`, 6000);
} })));

document.addEventListener('keydown', (e) => {
  if (e.target.matches('input, textarea, select') || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) alternar(); }
  else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && editando()) {
    // Editando, las flechas mueven la línea de edición (un pulso; con Mayús, un compás) y no tocan la canción.
    e.preventDefault();
    const r = rejilla(actual), paso = e.shiftKey ? pulsosPorCompas(actual) : 1, desde = editT ?? aqui();
    const pulso = Math.round(r.pulsoDe(desde) / paso) * paso + (e.key === 'ArrowLeft' ? -paso : paso);
    irEdicion(r.tiempoDe(Math.max(0, pulso)));
  }
  else if (e.key === 'ArrowLeft') vecina(-1);
  else if (e.key === 'ArrowRight') vecina(1);
  else if (/^[1-9]$/.test(e.key)) $('#marcas').children[e.key - 1]?.querySelector('.sigla').click();
});

// ---------- Inicio ----------
daw = crearDaw({
  alargarSilencio, maxSilencio: MAX_SILENCIO,
  salidaParaTodas,
  alRecortar: async () => {
    await motor.aplicarRecortes();
    if (actual) { picosGuardados.delete(actual.id); picos = await picosDeCancion(actual); }
  },
  motor, cancion: () => actual, secciones: ordenadas, guardar, sigla, colorDe, bloqueado: () => bloqueado,
  editarSeccion: abrirSeccion,
  nuevaSeccion: (t) => {
    const ya = actual.sections.find((s) => Math.abs(s.t - t) < 0.05);
    abrirSeccion(ya || { t });
  },
  mover: (s, t) => { s.t = t; if (!mirando()) motor.enCola = null; guardar(); pintarSecciones(); },
  // Los cambios de compás también se mueven, cambian y quitan desde el DAW.
  compasDe: {
    mover: (m, t) => {
      actual.compases = (actual.compases || []).filter((x) => x === m || Math.abs(x.t - t) > 0.02);
      m.t = t;
      actual.compases.sort((p, q) => p.t - q.t);
      if (!mirando()) motor.enCola = null; guardar(); pintarSecciones(); compasCues?.reconstruir();
    },
    ritmo: (m, n) => { if (n === 1) delete m.ritmo; else m.ritmo = n; guardar(); },
    cambiar: (m, num, den) => { m.num = num; m.den = den; if (!ritmosDe(num).includes(m.ritmo)) delete m.ritmo; if (!mirando()) motor.enCola = null; guardar(); pintarSecciones(); compasCues?.reconstruir(); },
    quitar: (m) => {
      actual.compases = (actual.compases || []).filter((x) => x !== m);
      if (!actual.compases.length) delete actual.compases;
      if (!mirando()) motor.enCola = null; guardar(); pintarSecciones(); compasCues?.reconstruir();
    },
  },
  midi,
  alApagar: () => { mapaCues?.reconstruir(); },
  soltarMidi: (t, item) => item && ponerMidi(item, t),
  quitarPistas: async (lista) => {
    if (soloMidi(actual) && lista.some((p) => p.silencio)) {      // sin ella el proyecto no tendría duración
      lista = lista.filter((p) => !p.silencio);
      aviso('Esa pista marca cuánto dura el proyecto MIDI: estírala o acórtala desde su borde derecho', 6000);
      if (!lista.length) return;
    }
    const hayAudio = lista.some((p) => actual.tracks.includes(p));
    actual.tracks = actual.tracks.filter((p) => !lista.includes(p));
    actual.midi = (actual.midi || []).filter((p) => !lista.includes(p));
    motor.silenciarMidi();
    await guardar();
    if (hayAudio) await elegir(actual); else daw?.pintar();
  },
});

// ---------- Archivos MIDI en carpetas ----------
// Un archivo .mid se vuelve una pista MIDI de la canción (una por canal), desde el segundo t y con el tempo de la canción.
async function ponerMidi(item, t = 0) {
  if (!actual) return aviso('Primero elige una canción');
  try {
    if (item.comando) {
      // Un comando de una biblioteca (.als): se suma a la pista MIDI de su grupo, que se crea si no existe.
      let pista = (actual.midi || []).find((m) => m.deArchivo && m.nombre === item.grupo);
      if (!pista) {
        pista = { nombre: item.grupo, salida: midi.activas()[0] || '', canal: 1, mute: false, deArchivo: true, notas: [] };
        actual.midi = [...(actual.midi || []), pista];
      }
      pista.notas = [...pista.notas, ...notasDeComando(item.comando, actual, t)].sort((a, b) => a.t - b.t);
      await guardar();
      daw?.pintar();
      await alcanzarNotas();
      return aviso(`«${item.nombre}» agregado en ${item.grupo}`, 3500);
    }
    const m = await leerArchivo(item.handle);
    if (!m.notas.length) return aviso('Ese archivo no tiene notas', 5000);
    const nombre = item.nombre.replace(/\.midi?$/i, '');
    const nuevas = pistasDeMidi(m, actual, t, nombre, midi.activas()[0] || '');
    actual.midi = [...(actual.midi || []), ...nuevas];
    await guardar();
    daw?.pintar();
    await alcanzarNotas();
    aviso(`«${nombre}» agregado como pista MIDI${nuevas.length > 1 ? ` (${nuevas.length} canales)` : ''}`, 4000);
  } catch (e) {
    aviso(`No se pudo leer ese archivo MIDI: ${e.message}`, 6000);
  }
}
const posicionMidi = () => rejilla(actual).cercaCompas(aqui());
mapaCues = crearMapaMidi({
  cancion: () => actual, largo, aqui: aquiEdicion, imantar: (x) => Math.max(0, Math.min(x, Math.max(0, largo() - 0.05))), midi, motor, guardar, aviso,
  biblioteca: (caja, op) => pintarBiblioteca(caja, op), leerArchivo, notasDeComando,
});
if (location.hostname === 'localhost') window.__motor = motor;   // solo para pruebas en este equipo
automat = crearAutomatizacion({
  cancion: () => actual, largo, aqui: aquiEdicion, motor, guardar, aviso, alDb: () => ponerLecturasDb(),
  alActivar: () => { if (mapaCues?.activo()) mapaCues.alternar(false); if (compasCues?.activo()) compasCues.alternar(false); },
  alPreparar: null,   // el tempo suena en vivo: ya no se crean copias de canciones
});
compasCues = crearCompases({
  cancion: () => actual, largo, aqui: aquiEdicion, guardar, aviso,
  alActivar: () => { if (mapaCues?.activo()) mapaCues.alternar(false); if (automat?.activo()) automat.alternar(false); },
  alCambiar: () => { if (!mirando()) motor.enCola = null; pintarSecciones(); },
  alRitmo: (m, ancla) => abrirRitmoCompas(m, ancla),
});
slides = crearSlides({
  $, el, api: nube.api, completa: keynonia.completa, enVivo: nube.enVivo, datos, motor, cancion: () => actual, aqui, mirando, reloj, aviso, sigla, tituloVisible,
  lugar: (c) => (repertorio_?.id && canciones.includes(c) ? { org: repertorio_.org, rep: repertorio_.id, copia: lugarEnRep(c) } : { org: leerOrg() }),
  guardar: async (c) => { await datos.guardar(c); pintarHistorial(); },
  alAbrir: () => { if (editor) salirDeEditar(); abrirPanel(null); document.body.classList.remove('vistaFaders'); },
  alCambiar: () => { pintarSecciones(); pintarMezcla(); },
});
// Tempo automatizado: crea una copia de la canción con el audio estirado (mismo tono). La original no se toca.
let preparando = false;
async function prepararTempoUI() {
  const c = actual;
  if (!c || preparando) return;
  if (faltaTempo(c)) return aviso('Primero pon puntos en la línea de tempo', 3500);
  if (!c.tracks.length) return aviso('Esta canción no tiene audios', 3500);
  if (motor.sonando) motor.detener();
  const caja = $('#autoPrep'), barra = $('#apBarra'), ok = $('#apOk'), cancelar = $('#apCancelar');
  let parar = false;
  $('#apTitulo').textContent = 'Preparar con el nuevo tempo';
  $('#apTexto').textContent = `Se crea una copia «${c.titulo} (tempo)». Tu canción queda igual. Tarda unos minutos.`;
  barra.hidden = true; ok.hidden = false; ok.disabled = false; cancelar.textContent = 'Cancelar';
  caja.hidden = false;
  cancelar.onclick = () => { if (!preparando) caja.hidden = true; else { parar = true; $('#apTexto').textContent = 'Cancelando…'; } };
  ok.onclick = async () => {
    preparando = true; ok.hidden = true; barra.hidden = false; barra.value = 0;
    $('#apTitulo').textContent = 'Preparando…';
    try {
      const copia = await prepararTempo({
        cancion: c, ctx: motor.ctx, cancelado: () => parar,
        avance: (x, texto) => { barra.value = x; $('#apTexto').textContent = texto; },
      });
      canciones.push(copia);
      await datos.guardar(copia);
      caja.hidden = true;
      await elegir(copia);
      aviso(`Lista: «${copia.titulo}»`, 5000);
    } catch (e) {
      caja.hidden = true;
      aviso(e.message === 'cancelado' ? 'Preparación cancelada' : `No se pudo preparar: ${e.message}`, 6000);
    } finally { preparando = false; }
  };
}
$('#bMapaMidi').addEventListener('click', () => { if (automat.activo()) automat.alternar(false); });
puenteMidi.mover = (x, y) => daw.destinoMidi(x, y);
puenteMidi.soltar = (x, y, item) => daw.soltarEn(x, y, item);
const bibDaw = pintarBiblioteca($('#dawLateral'), { arrastrable: true, alElegir: (x) => ponerMidi(x, posicionMidi()) });
$('#dawCarpetas').onclick = () => {
  const abierta = $('#dawLateral').hidden;
  $('#dawLateral').hidden = !abierta;
  $('#dawCarpetas').textContent = abierta ? '▸' : '▾';
  $('#dawCarpetas').setAttribute('aria-expanded', String(abierta));
  if (abierta) bibDaw.pintar();
  setTimeout(() => daw?.pintar(), 0);
};

// En el Set List: ver los archivos de las carpetas, probarlos, agregarlos a la canción o crear uno nuevo.
let midiElegido = null;
const bibSet = pintarBiblioteca($('#bibSetlist'), {
  alElegir: (x) => {
    midiElegido = x;
    $('#bibElegido').textContent = x.nombre.replace(/\.midi?$/i, '');
    $('#bibAcciones').hidden = false;
    for (const b of document.querySelectorAll('#bibSetlist .bibArchivo')) b.classList.toggle('puesto', b.title === x.nombre);
  },
  alCambiar: () => llenarCarpetasNuevas(),
});
async function probarNotas(notas, ppq = 480) {
  if (!(await midi.activar())) return aviso('No se pudo usar MIDI en este navegador (usa Chrome y permite el acceso)', 6000);
  const salida = puertoKeynonia(midi.salidas()) || midi.activas()[0];
  if (!salida || !midi.salidaActiva(salida)) return aviso('Activa una salida MIDI en Ajustes para probarlo', 6000);
  const ahora = motor.ctx.currentTime + 0.05;
  for (const n of notas) {
    const t = ahora + (n.tic / ppq) * 0.5;       // a 120 bpm
    midi.nota(salida, n.canal, n.nota, n.vel, t);
    midi.apagar(salida, n.canal, n.nota, t + Math.max(0.05, (n.dur / ppq) * 0.5));
  }
  aviso(`Enviado a ${salida}`, 2500);
}
// Una nota suelta al puerto de Keynonia (nota 24, la del Intro): sirve para ver si llega a loopMIDI sin depender de ninguna canción.
$('#midiPruebaKey').onclick = async () => {
  const txt = $('#midiPruebaTxt');
  if (!(await midi.activar())) return (txt.textContent = 'El navegador no da acceso MIDI: usa Chrome y permite el acceso');
  const salida = puertoKeynonia(midi.salidas());
  if (!salida) return (txt.textContent = `No veo ningún puerto «keynonia». Puertos que veo: ${midi.salidas().join(', ') || 'ninguno'}`);
  if (!midi.salidaActiva(salida)) return (txt.textContent = `El puerto «${salida}» está apagado: actívalo arriba`);
  const t = motor.ctx.currentTime + 0.05;
  midi.nota(salida, 1, 24, 100, t);
  midi.apagar(salida, 1, 24, t + 0.3);
  txt.textContent = `Mandé la nota 24 (canal 1) a «${salida}» a las ${new Date().toLocaleTimeString()}`;
};
$('#bibProbar').onclick = async () => {
  if (!midiElegido) return;
  try {
    if (midiElegido.comando) return await probarNotas(midiElegido.comando.notas.map((n) => ({ nota: n.nota, vel: n.vel, canal: 1, tic: n.pulso * 480, dur: Math.max(60, n.dur * 480) })));
    const m = await leerArchivo(midiElegido.handle);
    await probarNotas(m.notas, m.ppq);
  } catch (e) { aviso(`No se pudo leer: ${e.message}`, 5000); }
};
$('#bibAgregar').onclick = async () => { if (midiElegido) { await ponerMidi(midiElegido, actual ? posicionMidi() : 0); $('#dMidiArch').close(); } };
$('#ncNota').append(...Array.from({ length: 128 }, (_, n) => el('option', { value: n, textContent: `${n} · ${nombreDeNota(n)}`, selected: n === 60 })));
$('#ncCanal').append(...Array.from({ length: 16 }, (_, i) => el('option', { value: i + 1, textContent: i + 1 })));
async function llenarCarpetasNuevas() {
  const lista = await carpetasMidi().catch(() => []);
  $('#ncCarpeta').replaceChildren(...(lista.length ? lista.map((c) => el('option', { value: c.id, textContent: c.nombre })) : [el('option', { value: '', textContent: 'Primero agrega una carpeta' })]));
}
$('#ncProbar').onclick = () => probarNotas([{ nota: Number($('#ncNota').value), canal: Number($('#ncCanal').value), vel: 100, tic: 0, dur: 120 }]);
$('#ncGuardar').onclick = async () => {
  const nombre = $('#ncNombre').value.trim();
  const carpeta = (await carpetasMidi().catch(() => [])).find((c) => String(c.id) === $('#ncCarpeta').value);
  if (!nombre) return aviso('Ponle un nombre al archivo', 4000);
  if (!carpeta) return aviso('Primero agrega una carpeta con el +', 4000);
  try {
    if (!(await permisoMidi(carpeta.handle, true, true))) return aviso('Sin permiso para escribir en esa carpeta', 5000);
    const bytes = escribirMidi({ nota: Number($('#ncNota').value), canal: Number($('#ncCanal').value), nombre });
    await guardarArchivo(carpeta.handle, nombre, bytes);
    $('#ncNombre').value = '';
    aviso(`«${nombre}» guardado en ${carpeta.nombre}`, 4000);
    bibSet.pintar();
  } catch (e) {
    aviso(`No se pudo guardar: ${e.message}`, 6000);
  }
};
$('#bMidiArch').onclick = async () => {
  midiElegido = null;
  $('#bibAcciones').hidden = true;
  await Promise.all([bibSet.pintar(), llenarCarpetasNuevas()]);
  $('#dMidiArch').showModal();
};
$('#tiposSeccion').append(...TIPOS.map((t) => {
  const boton = el('button', { textContent: t, className: 'tecla tipo', onclick: () => ponerNombre(t) });
  boton.style.setProperty('--c', colorDe(t));
  return boton;
}));
const editarSecciones = $('#editarSec').onclick;
$('#editarSec').onclick = () => {
  if (bloqueado) return aviso('Las secciones están bloqueadas (candado)');
  if (editarSecciones()) aviso('Toca la regla para agregar · arrastra para mover · toca una para cambiarla', 6000);
};
$('#bVista').onclick = (e) => { e.stopPropagation(); $('#menuVista').hidden = !$('#menuVista').hidden; };
for (const b of document.querySelectorAll('[data-vista]')) b.onclick = () => verVista(b.dataset.vista);
document.addEventListener('click', (e) => { if (!e.target.closest('#menuVista')) $('#menuVista').hidden = true; });
$('#dawCancion').onchange = (e) => elegir(canciones[e.target.value]);
verVista('setlist');          // al entrar siempre se llega a Set List
// Volver a la interfaz elegida la última vez.
try {
  const guardada = localStorage.getItem('km-salida');
  if (guardada && motor.ctx.setSinkId) await motor.usarDispositivo(guardada);
  daw?.pintar();
} catch { /* ya no está conectada: queda la predeterminada */ }
aplicarSalidasWin();
// Si el permiso ya está dado, el MIDI queda listo sin abrir la pantalla.
navigator.permissions?.query({ name: 'midi' }).then((p) => p.state === 'granted' && midi.activar()).catch(() => {});
// Un error al dibujar un cuadro no puede detener la animación: la pantalla se congelaría con la música sonando.
let errorCuadro = 0;
(function animar() {
  try {
    cuadro();
  } catch (e) {
    if (performance.now() - errorCuadro > 5000) { console.error(e); registrar('PANTALLA', e); }
    errorCuadro = performance.now();
  }
  requestAnimationFrame(animar);
})();
// Primero la puerta: sin sesión se pide entrar antes de abrir ninguna canción (salvo al volver de Google, que trae la sesión).
const volviendoDeGoogle = new URLSearchParams(location.search).has('code') || new URLSearchParams(location.search).has('error_description');
if (!nube.correo() && !volviendoDeGoogle) pedirEntrada();
try {
  canciones = await datos.todas();
  proyectos.migrarSalidas(canciones);
  const r = await datos.leerAjuste('repertorio').catch(() => null);
  canciones = r?.deKeynonia ? r.ids.map((id) => canciones.find((x) => x.id === id)).filter(Boolean) : canciones.filter(esPropia);
  listaPuesta = true;
  if (opcionesRep) {
    repertorio_ ||= r || null;
    if ((await datos.leerAjuste('opciones-rep')) === undefined) proyectos.migrarTransiciones(await datos.todas());
    await opcionesRep.iniciar();
    await ajustesRep.iniciar();
    ajustesRep.aplicar();
    setTimeout(ponerAlDiaTransiciones, 1500);
  }
  if (!CONTROL) await proyectos.repasar();   // lo que quedó sin subir o sin responder
} catch {
  aviso('Este navegador no permite guardar canciones (¿ventana privada?)', 8000);
}
await acomodarInterfaz();
if (!CONTROL) sincronizar({ interfaces, nube, alTraer: (claves) => { if (claves.includes(interfaz)) traidaTarde = true; if (claves.includes(CUENTA)) { misPads = pulirPads(interfaces.leer(CUENTA, 'pads')); pintarPads(); } } });
if (canciones[0] && (nube.correo() || volviendoDeGoogle)) await elegir(canciones[0]); else pintarTodo();

// La app abre sin internet y el navegador no borra las canciones para hacer espacio.
navigator.serviceWorker?.register('sw.js').catch(() => {});
navigator.storage?.persist?.().catch(() => {});
$('#bEntrar').onclick = () => {
  if (!navigator.onLine) return void ($('#entradaAviso').textContent = 'Para entrar la primera vez se necesita internet');
  $('#entradaAviso').textContent = 'Sigue en la ventana de Google';
  nube.entrar();
};
$('#dEntrada').addEventListener('cancel', (e) => e.preventDefault());
$('#dEntrada').addEventListener('close', () => pedirEntrada());
try {
  // Al volver de Google puede traer el permiso de Drive (state=km-drive) o la entrada a Keynonia.
  if (await nubePropia.volverDeDrive()) aviso('Tu nube quedó conectada. Abre la canción y pulsa «Guardar en la nube» otra vez', 9000);
  else await nube.volverDeGoogle();   // al volver de Google queda en el Set List
} catch (e) {
  $('#entradaAviso').textContent = `No se pudo entrar: ${e.message}`;
}
// Al volver de Google con una cuenta que no puede probar: se recarga y la guardia de arriba muestra el aviso.
if (esPrueba && nube.correo() && !puedeProbar(nube.correo())) location.reload();
else pedirEntrada();
// Todo listo: se retira la pantalla de carga.
{ const cg = document.getElementById('cargando'); if (cg && !CONTROL) { cg.classList.add('sale'); setTimeout(() => cg.remove(), 300); } }

// La cuenta maestra se entera sola cuando alguien sigue trabajando una canción que está por revisar:
// al abrir el programa y cada pocos minutos (nunca mientras suena música).
const avisadosBorrador = new Map();   // id de canción → fecha del borrador ya avisado
async function avisarBorradoresNuevos() {
  try {
    if (!nube.correo() || !navigator.onLine || motor.sonando || (await nube.rol()) !== 'admin') return;
    const lista = (await nube.catalogo()).filter((x) => x.revisada === 'false' && (x.respaldo || x.enviado));
    if (!lista.length) return;
    const bs = await nube.borradoresDe(lista.map((x) => x.id));
    const nuevas = lista.filter((x) => {
      const b = bs.find((y) => y.id === x.id);
      return b && (!x.sync || new Date(b.actualizado) > new Date(x.sync)) && avisadosBorrador.get(x.id) !== b.actualizado;
    });
    if (!nuevas.length) return;
    for (const x of nuevas) avisadosBorrador.set(x.id, bs.find((y) => y.id === x.id).actualizado);
    const nombres = nuevas.map((x) => `«${x.titulo}»`).join(', ');
    aviso(`Hay trabajo nuevo por revisar: ${nombres}. Abre el Catálogo y pulsa «traer lo último»`, 12000);
  } catch { /* sin internet o sin acceso: se intenta más tarde */ }
}
if (!CONTROL) setTimeout(avisarBorradoresNuevos, 8000);
cada(avisarBorradoresNuevos, 180000);

// ---------- Menú ⋯ de un repertorio (como el de Keynonia, menos «Notificar a músicos», que es de Cantacorde) ----------
const ICONO_ADICIONALES = '<svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
const ICONO_MENSAJE = '<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
const ICONO_DUPLICAR = '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
const esAdminCache = new Map();
const esAdmin = (org) => {
  if (!esAdminCache.has(org)) esAdminCache.set(org, nube.esAdminDe(org).catch(() => { esAdminCache.delete(org); return false; }));
  return esAdminCache.get(org);
};

// Designar delegados: las personas de la organización que pueden usar Multipista sin ser administradoras.
async function designarDelegados(org) {
  if (!(await esAdmin(org)) && !trabajaConCatalogo) return aviso('Solo un administrador puede designar delegados', 5000);
  let gente, marcados;
  try {
    [gente, marcados] = await Promise.all([nube.miembros(org), nube.delegadosDe(org)]);
  } catch (e) { return aviso(navigator.onLine ? e.message : 'Sin internet', 5000); }
  const lista = gente.filter((m) => m.user_id && m.activo !== false)
    .sort((x, y) => (x.rol === 'administrador' ? 0 : 1) - (y.rol === 'administrador' ? 0 : 1) || nombrePersona(x).localeCompare(nombrePersona(y), 'es'));
  const filas = lista.map((m) => {
    const admin = m.rol === 'administrador';
    const marca = el('input', { type: 'checkbox', checked: admin || marcados.includes(m.user_id), disabled: admin });
    const fila = el('label', { className: admin ? 'filaDeleg fijo' : 'filaDeleg' }, marca,
      el('span', { className: 'quien' }, el('b', { textContent: nombrePersona(m) }),
        el('small', { textContent: admin ? 'Administrador: ya puede usar todo' : (m.tipo === 'cantante' ? 'Cantante' : 'Músico') })));
    if (!admin) marca.onchange = async () => {
      const quiere = marca.checked;
      marca.disabled = true;
      try { await nube.ponerDelegado(org, m.user_id, quiere); }
      catch (err) { marca.checked = !quiere; aviso(err.message, 6000); }
      marca.disabled = false;
    };
    return fila;
  });
  const d = dialogoRep('Designar delegados',
    el('p', { textContent: 'Un delegado puede abrir Multipista y manejar el Set List: faders, transiciones, platillos, pad y botones. No puede agregar ni quitar canciones ni cambiar cantantes.' }),
    el('div', { className: 'listaDeleg' }, ...(filas.length ? filas : [el('p', { textContent: 'No hay personas en esta organización' })])),
    el('button', { className: 'tecla activo', type: 'button', textContent: 'Listo', onclick: () => d.close() }));
  d.classList.add('grande');
}
const nombrePersona = (m) => m.apodo || m.profiles?.nombre || 'Sin nombre';

// Un menú flotante junto al botón ⋯; dentro de una ventana abierta va dentro de ella (si no, quedaría detrás).
function menuFlotante(boton, id, opciones) {
  const previo = document.querySelector('.menuMia');
  const mismo = previo && previo.dataset.id === id;
  previo?.remove();
  if (mismo) return;
  const menu = el('div', { className: 'menuMia' });
  menu.dataset.id = id;
  for (const [texto, icono, hacer] of opciones) {
    const fila = el('button', { className: 'itemMia', type: 'button', onclick: (e) => { e.stopPropagation(); menu.remove(); hacer(); } }, el('span', { textContent: texto }));
    const dibujo = el('i'); dibujo.innerHTML = icono;
    fila.append(dibujo);
    menu.append(fila);
  }
  (boton.closest('dialog') || document.body).append(menu);
  const r = boton.getBoundingClientRect();
  menu.style.top = Math.max(8, Math.min(r.bottom + 4, innerHeight - menu.offsetHeight - 8)) + 'px';
  menu.style.right = Math.max(8, innerWidth - r.right) + 'px';
  const cerrar = (e) => { if (!menu.contains(e.target)) { menu.remove(); removeEventListener('pointerdown', cerrar, true); } };
  setTimeout(() => addEventListener('pointerdown', cerrar, true));
}

function dialogoRep(titulo, ...contenido) {
  const d = el('dialog');
  d.append(el('button', { className: 'cerrar', type: 'button', ariaLabel: 'Cerrar', textContent: '✕', onclick: () => d.close() }), el('h3', { textContent: titulo }), ...contenido);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}
const hora24 = (h) => {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(String(h || '').trim());
  if (!m) return '';
  let hh = Number(m[1]) % 12 + (/pm/i.test(m[3] || '') ? 12 : 0);
  if (!m[3]) hh = Number(m[1]);
  return `${String(hh).padStart(2, '0')}:${m[2]}`;
};

async function menuRepertorio(boton, r, org, recargar) {
  const admin = await esAdmin(org);
  const opciones = [];
  if (admin) opciones.push(['Editar', ICONO_EDITAR, () => editarRep(r, recargar)]);
  opciones.push(['Adicionales', ICONO_ADICIONALES, () => adicionalesRep(r, admin)]);
  opciones.push(['Ver mensaje del repertorio', ICONO_MENSAJE, () => mensajeRep(r)]);
  if (admin) {
    opciones.push(['Duplicar repertorio', ICONO_DUPLICAR, () => duplicarRep(r, recargar)]);
    opciones.push(['Eliminar repertorio', ICONO_BASURA, () => eliminarRep(r, recargar)]);
  }
  menuFlotante(boton, r.id, opciones);
}

function editarRep(r, recargar) {
  const titulo = el('input', { value: r.titulo || '', placeholder: 'Nombre del repertorio (ej: Culto Domingo)', autocomplete: 'off', ariaLabel: 'Nombre' });
  const fecha = el('input', { type: 'date', value: r.fecha || '', ariaLabel: 'Fecha' });
  const horario = el('input', { type: 'time', value: hora24(r.horario), ariaLabel: 'Horario de servicio (opcional)' });
  const desc = el('textarea', { rows: 3, value: r.descripcion || '', placeholder: 'Mensaje o descripción (opcional)', ariaLabel: 'Mensaje' });
  const error = el('p', { textContent: '' });
  let d;
  const guardar = el('button', { className: 'tecla activo', type: 'button', textContent: 'Guardar cambios', onclick: async () => {
    if (!titulo.value.trim()) return (error.textContent = 'Ponle un nombre');
    guardar.disabled = true;
    try {
      const nuevo = { titulo: titulo.value.trim(), fecha: fecha.value, horario: horario.value ? hora12(horario.value) : '', descripcion: desc.value.trim() };
      await rep.editar(r.id, nuevo);
      Object.assign(r, { titulo: nuevo.titulo, fecha: nuevo.fecha || null, horario: nuevo.horario || null, descripcion: nuevo.descripcion || null });
      if (repertorio_?.id === r.id) { Object.assign(repertorio_, { titulo: r.titulo, fecha: r.fecha, horario: r.horario, descripcion: r.descripcion }); await guardarRep(); }
      d.close();
      aviso('Repertorio actualizado', 3000);
      recargar();
    } catch (e) { error.textContent = e.message; guardar.disabled = false; }
  } });
  d = dialogoRep('Editar repertorio', titulo, fecha, horario, desc, error, guardar);
}

function mensajeRep(r) {
  if (!String(r.descripcion || '').trim()) return aviso('Este repertorio no tiene mensaje', 3000);
  dialogoRep(r.titulo || 'Repertorio', el('p', { className: 'repTexto', textContent: r.descripcion }));
}

function adicionalesRep(r, admin) {
  let enlaces = Array.isArray(r.enlaces) ? r.enlaces.map((e) => ({ ...e })) : [];
  let editando = null;
  const lista = el('div', { className: 'repEnlaces' });
  lista.style.cssText = 'display:flex;flex-direction:column;gap:8px';
  const titulo = el('input', { placeholder: 'Título (opcional)', autocomplete: 'off', ariaLabel: 'Título del enlace' });
  const url = el('input', { placeholder: 'https://…', type: 'url', autocomplete: 'off', ariaLabel: 'Dirección del enlace' });
  const error = el('p', { textContent: '' });
  const agregar = el('button', { className: 'tecla activo', type: 'button', textContent: 'Agregar' });
  const guardar = async () => {
    try { await rep.guardarEnlaces(r.id, enlaces); r.enlaces = enlaces; } catch (e) { error.textContent = e.message; throw e; }
  };
  const pintar = () => {
    lista.replaceChildren(...(enlaces.length ? enlaces.map((e, i) => {
      const fila = el('div', { className: 'repEnlace' }, el('a', { href: e.url, target: '_blank', rel: 'noopener', textContent: e.titulo || e.url }));
      if (admin) {
        fila.append(
          el('button', { type: 'button', title: 'Editar', textContent: '✎', onclick: () => { editando = i; titulo.value = e.titulo || ''; url.value = e.url || ''; agregar.textContent = 'Guardar'; url.focus(); } }),
          el('button', { type: 'button', title: 'Eliminar', textContent: '✕', onclick: async () => {
            if (!confirm('¿Estás seguro de eliminar este ítem?')) return;
            const antes = enlaces;
            enlaces = enlaces.filter((_, k) => k !== i);
            try { await guardar(); } catch { enlaces = antes; }
            pintar();
          } }));
      }
      return fila;
    }) : [el('p', { textContent: admin ? 'Todavía no hay enlaces: agrega el primero abajo.' : 'Sin enlaces adicionales.' })]));
  };
  agregar.onclick = async () => {
    const dir = url.value.trim();
    if (!/^https?:\/\//i.test(dir)) return (error.textContent = 'La dirección debe comenzar con http');
    error.textContent = '';
    const antes = enlaces;
    const nuevo = { titulo: titulo.value.trim() || dir, url: dir };
    enlaces = editando === null ? [...enlaces, nuevo] : enlaces.map((e, i) => (i === editando ? nuevo : e));
    try { await guardar(); } catch { enlaces = antes; return; }
    editando = null; titulo.value = ''; url.value = ''; agregar.textContent = 'Agregar';
    pintar();
  };
  pintar();
  dialogoRep('Adicionales', lista, ...(admin ? [titulo, url, error, agregar] : []));
}

async function duplicarRep(r, recargar) {
  if (!confirm(`¿Duplicar el repertorio «${r.titulo}»?`)) return;
  try { await rep.duplicar(r.id); } catch (e) { return aviso(`No se pudo duplicar: ${e.message}`, 6000); }
  aviso('✓ Repertorio duplicado', 4000);
  recargar();
}

async function eliminarRep(r, recargar) {
  if (!confirm(`¿Eliminar el repertorio «${r.titulo}»?\n\nSe elimina también en Keynonia y no se puede deshacer. Las canciones no se borran.`)) return;
  try {
    if (repertorio_?.id === r.id) await cerrarRepertorio();   // si está puesto en el Set List, primero se cierra
    await rep.eliminar(r.id);
  } catch (e) { return aviso(`No se pudo eliminar: ${e.message}`, 6000); }
  aviso('✓ Repertorio eliminado', 4000);
  recargar();
}

// En el celular Android, la barra de arriba (hora y batería) le quita espacio a la app aunque esté escondida:
// con el primer toque se pide la pantalla completa de verdad. Si se sale (deslizando), el siguiente toque la vuelve a pedir.
if (/Android/i.test(navigator.userAgent) && document.documentElement.requestFullscreen) {
  addEventListener('pointerup', () => {
    if (document.fullscreenElement || !esMovil()) return;
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  }, true);
}

// La pantalla no se apaga mientras la app está abierta (como cuando se ve un video). Si el sistema la suelta
// (por ejemplo al cambiar de aplicación), se pide de nuevo al volver y con cada toque.
let pantallaEncendida = null;
async function mantenerPantalla() {
  if (!navigator.wakeLock || document.visibilityState !== 'visible' || pantallaEncendida) return;
  try {
    const candado = await navigator.wakeLock.request('screen');
    pantallaEncendida = candado;
    candado.addEventListener('release', () => { if (pantallaEncendida === candado) pantallaEncendida = null; });
  } catch { pantallaEncendida = null; }
}
mantenerPantalla();
document.addEventListener('visibilitychange', mantenerPantalla);
addEventListener('focus', mantenerPantalla);
addEventListener('pointerdown', mantenerPantalla, true);

// ---------- Manejar este equipo desde otro (celular → computador), con la misma cuenta ----------
// Aquí está lo que se le cuenta al otro equipo y lo que puede pedir. Cada orden usa los mismos caminos que los botones de esta pantalla.
{
  const foco = () => (motor.sonando && motor.cancion) || actual;
  const buscar = (id) => canciones.find((c) => c.id === id);
  const duracion = (c) => (motor.cancion === c && motor.duracion) || picosGuardados.get(c.id)?.dur || 0;
  const dos = (x) => Math.round(x * 100) / 100;
  // Un navegador recién abierto no deja sonar hasta que alguien lo toca. Sin esta revisión la orden quedaría esperando
  // y la canción partiría sola mucho después, al primer toque.
  const puedeSonar = async () => {
    if (motor.ctx.state === 'running') return;
    await Promise.race([motor.ctx.resume(), new Promise((r) => setTimeout(r, 800))]);
    if (motor.ctx.state !== 'running') throw new Error('toca una vez la pantalla de ese equipo para activar el sonido');
  };
  const enSuCancion = async () => { if (mirando()) await volver(); };
  const seccion = (id) => motor.secciones().some((s) => s.id === id);
  let guardarLuego = 0, repintarLuego = 0, movido = -1e9, turno = 0;
  function cambiarMezcla(c, o, k, v, id) {
    if (k === 'vol') {
      const antes = o.vol;
      o.vol = aGanancia(Math.max(0, Math.min(TOPE, Number(v) || 0)));
      movido = performance.now();
      deslizarVolumen(c, o, id, antes, o.vol);
    }
    else if (k === 'pan') o.pan = Math.max(-2, Math.min(2, Number(v) || 0));
    else if (k === 'mute' || k === 'solo') o[k] = !!v;
    else return;
    motor.aplicarMezcla();
    clearTimeout(guardarLuego);
    guardarLuego = setTimeout(() => datos.guardar(c), 400);
    clearTimeout(repintarLuego);
    repintarLuego = setTimeout(() => { pintarMezcla(); pintarPistas(); daw?.pintar(); }, k === 'vol' || k === 'pan' ? 700 : 20);
  }
  const PESADOS = ['portada', 'midi', 'lyrics', 'slides', 'plan', 'kids', 'mix', 'tracks', 'derechos'];
  const sinBlobs = (k, v) => (v instanceof Blob || v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? undefined : v);
  const fichaDe = (c) => ({
    f: JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(c).filter(([k]) => !PESADOS.includes(k))), sinBlobs)),
    foto: !!c.portada, listaAlla: motor.lista(c),
    tr: c.tracks.map(({ id, name, ch, silencio }) => ({ id, name, ch, ...(silencio ? { silencio } : {}) })),
  });
  const de = (o) => [Math.round((o.vol ?? 1) * 1e4) / 1e4, !!o.mute, !!o.solo, o.pan || 0];
  const mezclaDe_ = (c) => ({ id: c.id, mix: Object.fromEntries(Object.entries(c.mix || {}).map(([k, m]) => [k, de(m)])), tr: c.tracks.map((t) => [t.id, ...de(t)]) });

  const sede = {
    estado() {
      const c = foco(), suya = !!c && motor.cancion === c, hayPad = pad.activa() !== null;
      const caja = document.querySelector('#visor .carga'), n = (x) => Math.min(99, Math.round(x * 50));
      const ng = {};
      for (const k of Object.keys(motor.cancion?.mix || {})) { const v = dos(motor.nivelGrupo(k)); if (v !== 1) ng[k] = v; }
      const texto = $('#aviso').textContent;
      const propio = { click: Math.max(retenido.click, pico(motor.canal.click.medidor)), guia: Math.max(retenido.guia, pico(motor.canal.guia.medidor)) };
      retenido.click = retenido.guia = 0;
      return {
        id: c?.id || null, suena: motor.sonando, pos: suya ? dos(motor.posicion()) : 0, dur: c ? dos(duracion(c)) : 0,
        cola: motor.enCola || null, rep: motor.repetir || null, una: motor.repetirUna || null, baj: !!motor.bajada, abajo: !!motor.musicaAbajo,
        gr: [...motor.grupos], ng, nm: dos(motor.nivelMusica()), pad: hayPad, padVol: Number($('#faderPad').value), master: Number($('#master').value),
        nv: motor.sonando || hayPad ? { m: n(motor.nivelMaster()), p: n(pico(pad.medidor)), c: n(propio.click), g: n(propio.guia),
          t: suya ? c.tracks.map((t) => { const v = motor.nivelPista(t.id); return n(v && motor.usaPropio(t.ch) ? Math.max(v, propio[t.ch]) : v); }) : [] } : null,
        carga: caja && !caja.hidden ? { t: caja.querySelector('span').textContent, v: caja.querySelector('progress').hasAttribute('value') ? dos(caja.querySelector('progress').value) : -1 } : null,
        aviso: texto.includes('está manejando este equipo') || !$('#aviso').checkVisibility({ opacityProperty: true }) ? '' : texto,
      };
    },
    // La mezcla de la canción a la vista. Mientras la mueven desde el otro equipo no se le devuelve lo que él mismo mandó.
    vivas() {
      const c = foco();
      return canciones.includes(c) && performance.now() - movido > 600 ? [[`m${c.id}`, 'mezcla', mezclaDe_(c)]] : [];
    },
    seguidas: new Set(['mezcla', 'pista', 'master', 'padVol', 'padPrueba']),   // llegan de a muchas
    partes(todo) {
      const r = [['pad', 'pad', { ...fichaPad(), lista: misPads }]];
      if (!todo && performance.now() - movido < 600) return r;
      turno = (turno + 1) % (canciones.length || 1);
      for (const [i, c] of canciones.entries()) {
        if (!todo && i !== turno && c !== foco()) continue;
        escalaNueva(c);
        r.push([`f${c.id}`, 'ficha', fichaDe(c)], [`m${c.id}`, 'mezcla', mezclaDe_(c)]);
      }
      return [...r, ['lista', 'lista', { ids: canciones.map((c) => c.id) }]];
    },
    async pedido(que, id) {
      const c = buscar(id);
      if (!c) return null;
      if (que === 'mezcla') return mezclaDe_(c);
      if (que === 'onda') {
        const g = picosGuardados.get(id);
        if (!g?.lista?.length || !g.dur) return null;
        const letra = (x) => Math.max(0, Math.min(35, Math.round(x * 35))).toString(36);
        return { id, dur: g.dur, v: g.lista.map((b) => letra(b.pico) + letra(b.cuerpo)).join('') };
      }
      if (que === 'foto' && c.portada) {
        const img = await createImageBitmap(c.portada);
        const k = Math.min(1, 360 / Math.max(img.width, img.height)), lienzo = document.createElement('canvas');
        lienzo.width = Math.round(img.width * k); lienzo.height = Math.round(img.height * k);
        lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
        return { id, foto: lienzo.toDataURL('image/jpeg', 0.8) };
      }
      return null;
    },
    ordenes: {
      async play() { if (motor.sonando) return; if (!foco()?.tracks.length) return 'Esa canción no tiene audios en ese equipo'; await puedeSonar(); await alternar(); },
      async pausa() { if (motor.sonando) await alternar(); },
      inicio: () => detener(),
      async ir({ t }) { if (motor.cancion && !motor.sonando && Number.isFinite(t)) await motor.ir(t); },
      async fade({ abajo }) { await puedeSonar(); if (!!motor.musicaAbajo !== !!abajo) await motor.alternarMusica(); },
      empujar({ n }) { if (motor.cancion && Math.abs(n) === 1) motor.empujar(n); },
      async cancion({ id, tocar }) {
        const c = buscar(id);
        if (!c || c.temporal) return 'Esa canción ya no está en el Set List';
        if (!tocar) { if (!motor.sonando) await elegir(c); return; }
        if (!c.tracks.length) return 'Esa canción no tiene audios en ese equipo';
        if (motor.sonando && motor.cancion === c) return;
        await puedeSonar();
        await elegir(c, { cargar: true });
        if (motor.cancion === c) await motor.reproducir();
      },
      async seccion({ cancion, id, si }) {
        if (motor.cancion?.id !== cancion || !seccion(id)) return 'Esa canción todavía no está lista';
        if (!motor.sonando || (motor.enCola === id) !== !!si) await motor.pedirSeccion(id);
      },
      async repetir({ id }) { await enSuCancion(); if (id && !seccion(id)) return; motor.repetir = id || null; pintarSecciones(); },
      async una({ id }) { await enSuCancion(); if (id && !seccion(id)) return; motor.repetirUna = id || null; pintarSecciones(); },
      platillo({ si }) { if (!motor.sonando) return 'Funciona con la canción sonando'; if (!!motor.bajada !== !!si) motor.armarBajada(); },
      grupo({ g, si }) { if (!motor.sonando) return 'Funciona con la canción sonando'; if (['o', 'b'].includes(g) && motor.grupos.has(g) !== !!si) motor.alternarGrupo(g); },
      async pad({ si }) {
        if ((pad.activa() !== null) === !!si) return;
        if (si && notaDePad(cancionDelPad()) === null) return 'Elige la nota del pad en ese equipo';
        if (si) await puedeSonar();
        await $('#bPad').onclick();
      },
      padVol({ v }) { const x = Math.max(0, Math.min(TOPE, Number(v) || 0)); ponerVolPad(aGanancia(x)); deslizar($('#faderPad'), x); },
      master({ v }) { const x = Math.max(0, Math.min(TOPE, Number(v) || 0)); motor.volumenGeneral(aGanancia(x)); deslizar($('#master'), x); },
      // Mientras se ajusta se oye enseguida; queda guardado con «Listo».
      padPrueba({ modo, perillas }) { if ($('#dPad').open) return; probando = { modo: modo === 'personalizado' ? modo : 'ambiental', perillas: lasPerillas(perillas) }; sonarPad(); probando = null; },
      padAjustes(a) { ponerAjustesPad(a); pad.fundidos(ajustesPad.entrada, ajustesPad.salida); if (!probando) sonarPad(); guardarAjustesPad(); if ($('#popPad').matches(':popover-open')) pintarMenuPad(); },
      padGuardados({ lista }) { guardarPads(lista); },
      mezcla({ cancion, ch, k, v }) { const c = buscar(cancion); if (c?.mix && Object.hasOwn(c.mix, ch)) cambiarMezcla(c, c.mix[ch], k, v, ch); },
      pista({ cancion, id, k, v }) { const c = buscar(cancion), t = c?.tracks.find((x) => x.id === id); if (t) cambiarMezcla(c, t, k, v); },
      async campos({ id, campos }) {
        const c = buscar(id);
        if (!c || !campos) return;
        for (const k of CAMPOS) if (Object.hasOwn(campos, k)) { if (campos[k] === null) delete c[k]; else c[k] = campos[k]; }
        if ('ajusteVol' in campos) c.ajusteVol = Math.max(VOL_MIN, Math.min(VOL_MAX, Math.round(Number(campos.ajusteVol) || 0)));
        if ('ajusteVol' in campos && c === motor.cancion) motor.aplicarMezcla();
        if (!Number.isInteger(c.padNota) || c.padNota < 0 || c.padNota > 11) delete c.padNota;
        await datos.guardar(c);
        if ('padNota' in campos && c === cancionDelPad()) {
          const nota = notaDePad(c);
          if (pad.activa() !== null && nota !== null) pad.poner(nota).then(pintarPad).catch(errorPad);
          pintarPad();
        }
        if (c === motor.cancion && ('clickGen' in campos || 'guiaGen' in campos)) { motor.aplicarMezcla(); if (motor.sonando) motor.ir(motor.posicion() + 0.05); }
        pintarTodo();
      },
      async tono({ id, v }) { const c = buscar(id); if (c && Number.isInteger(v)) await ponerTono(c, v); },
    },
  };

  // ---------- Modo control: esta misma pantalla, llenada con lo que manda el otro equipo ----------
  const copias = new Map();          // id → copia en memoria
  const avisadas = new Set();
  let previo = {}, cortado = false, conCarga = false, tarde = { todo: false, t: 0 }, agarrado = false, resync = 0;
  // Con el dedo en un fader no se rearma la pantalla: se perdería el arrastre.
  if (CONTROL) {
    addEventListener('pointerdown', (e) => { agarrado = !!e.target.closest?.('input[type=range]'); }, true);
    for (const fin of ['pointerup', 'pointercancel']) addEventListener(fin, () => { agarrado = false; }, true);
  }
  function repintar(todo) {
    tarde.todo ||= todo;
    clearTimeout(tarde.t);
    tarde.t = setTimeout(() => {
      if (agarrado) return repintar(false);
      const t = tarde.todo;
      tarde.todo = false;
      if (t) pintarTodo(); else { pintarMezcla(); pintarPistas(); }
    }, 60);
  }
  const control = {
    recibir(evento, m) {
      if (evento === 'ficha') {
        const { f } = m;
        const c = copias.get(f.id) || { id: f.id, tracks: [], mix: mezclaInicial(), midi: [], lyrics: [], remix: [], sections: [] };
        for (const k of Object.keys(c)) if (!(k in f) && !['tracks', 'mix', 'midi', 'lyrics', 'remix', 'portadaUrl', 'listaAlla', 'conFoto'].includes(k) && !motor.reciente(`${f.id}|${k}`)) delete c[k];
        for (const [k, v] of Object.entries(f)) if (!motor.reciente(`${f.id}|${k}`) && !(k === 'portadaUrl' && m.foto)) c[k] = v;
        c.tracks = m.tr.map((t) => Object.assign(c.tracks.find((x) => x.id === t.id) || { blob: new File([], t.name || '') }, t));
        Object.assign(c, { grupos: 3, tonoAudioOk: true, listaAlla: m.listaAlla, conFoto: m.foto });
        delete c.tonoPedido; delete c.fueraSetList;
        copias.set(c.id, c);
        motor.fijar(c);
        if (m.foto && !avisadas.has(c.id)) { avisadas.add(c.id); remoto?.pedir('foto', c.id); }
        return repintar(true);
      }
      if (evento === 'mezcla') {
        const c = copias.get(m.id);
        if (!c) return;
        let salto = false, rearmar = false;
        // El volumen se desliza; lo demás (M, S, paneo) rearma la regleta.
        const poner = (o, id, ch, valores) => ['vol', 'mute', 'solo', 'pan'].forEach((k, i) => {
          if (motor.reciente(`${c.id}|${id}|${k}`)) { salto = true; return; }
          const antes = o[k], v = valores[i];
          o[k] = v;
          if (k !== 'vol') rearmar ||= (antes || 0) !== (v || 0); else if ((antes ?? 1) !== v) deslizarVolumen(c, o, ch, antes, v);
        });
        for (const [k, v] of Object.entries(m.mix)) poner((c.mix[k] ||= {}), k, k, v);
        for (const [id, ...v] of m.tr) { const t = c.tracks.find((x) => x.id === id); if (t) poner(t, id, null, v); }
        motor.fijar(c);
        // Lo que se está moviendo aquí no se pisa; al rato se confirma cómo quedó allá.
        if (salto) { clearTimeout(resync); resync = setTimeout(() => remoto.pedir('mezcla', c.id), 1700); }
        if (c === actual && rearmar) repintar(false);
        return;
      }
      if (evento === 'pad') {
        misPads = pulirPads(m.lista);
        if (!motor.reciente('padAjustes')) { ponerAjustesPad(m); if (!$('#popPad').matches(':popover-open')) pintarMenuPad(); }
        return pintarPads();
      }
      if (evento === 'lista') {
        canciones = m.ids.map((id) => copias.get(id)).filter(Boolean);
        for (const id of [...copias.keys()]) if (!m.ids.includes(id)) copias.delete(id);
        if (actual && !canciones.includes(actual)) actual = null;
        if (motor.cancion && !canciones.includes(motor.cancion)) motor.cancion = null;
        acomodar();
        return repintar(true);
      }
      if (evento === 'estado') { motor.recibir(m.e, m.pos); return acomodar(); }
      if (evento === 'onda') {
        const c = copias.get(m.id);
        if (!c) return;
        const lista = Array.from({ length: m.v.length / 2 }, (_, i) => ({ pico: parseInt(m.v[2 * i], 36) / 35, cuerpo: parseInt(m.v[2 * i + 1], 36) / 35 }));
        picosGuardados.set(c.id, { clave: motor.clave(c), lista, dur: m.dur });
        if (c === actual) { picos = lista; pintarSecciones(); }
        return;
      }
      if (evento === 'foto') { const c = copias.get(m.id); if (c) { c.portadaUrl = m.foto; pintarCanciones(); } return; }
      if (evento === 'dicho') aviso(m.texto, 5000);
    },
    conexion(bien, nombre) {
      document.body.classList.toggle('sinRed', !bien);
      if (!bien) esperando(`Sin conexión con «${nombre}»`);
      else if (cortado) progreso(null);
      cortado = !bien;
    },
  };
  // Lleva la pantalla a lo que está pasando en el otro equipo.
  function acomodar() {
    const e = motor.est, c = copias.get(e.id);
    if (c && !motor.pendiente && motor.cancion !== c) {
      const seguia = !actual || actual === motor.cancion;
      motor.cancion = c;
      if (seguia) ver(c);
    } else if (c && !actual) { motor.cancion ||= c; ver(motor.cancion); }
    const cambio = (k) => previo[k] !== e[k];
    const otra = cambio('id') || previo.propia !== motor.propia;   // el otro equipo ya está en la canción elegida
    if (otra || cambio('rep') || cambio('una') || cambio('dur')) pintarSecciones();
    if (otra || cambio('suena')) pintarCanciones();
    if (cambio('pad')) pintarPad();
    for (const [n, k, clave] of [['#master', 'master', 'master'], ['#faderPad', 'padVol', 'pad']]) if (e[k] !== undefined && cambio(k) && !motor.reciente(clave)) deslizar($(n), e[k]);
    if (cambio('aviso') && e.aviso) aviso(e.aviso, 4000);
    if (e.carga && !cortado) { conCarga = true; if (e.carga.v < 0) esperando(e.carga.t); else progreso(e.carga.v, 1, e.carga.t); }
    else if (conCarga && !e.carga) { conCarga = false; progreso(null); }
    previo = { ...e, propia: motor.propia };
    if (canciones.length) quitarPortada();
  }
  const quitarPortada = () => { const n = document.getElementById('cargando'); if (n) { n.classList.add('sale'); setTimeout(() => n.remove(), 300); } };

  if (CONTROL) {
    document.body.classList.add('control');
    setTimeout(quitarPortada, 6000);
    motor.orden = (que, con) => remoto?.orden(que, con);
    datos.enControl.alGuardar = (c) => motor.comparar(c);
    setInterval(() => { if (actual?.tracks.length && picosGuardados.get(actual.id)?.clave !== motor.clave(actual) && remoto?.enLinea()) remoto.pedir('onda', actual.id); }, 1200);
    $('#bPad').onclick = () => {
      if (!motor.est.pad && notaDePad(cancionDelPad()) === null) { aviso('Elige la nota del pad'); return abrirDialogoPad(ajustesPad.modo); }
      motor.orden('pad', { si: !motor.est.pad });
    };
    // Lo que se maneja desde aquí. Todo lo demás (editar, subir, borrar, configurar) se hace en el otro equipo: se ve gris y avisa.
    const SI = '#bVista, [data-vista=setlist], #tiempo, #bPlay, #bInicio, #bFade, #bBajar, #bSubir, #bPad, #bAjustes, #maEquipos, #bVistaMovil, #bGrupos, #bucle, #platillo, #grupoO, #grupoB, #unaVez,'
      + '#canciones .cancion, #marcas, #onda, #mezcla .canal, #canalPad, #canalMaster, #menuSeguir, #menuCruce, #cruceCaja, #menuPad, #menuPadSub, #menuFinales, #menuVol, #menuTonoBtn, #menuTonoSub, #padMas, #popPad, #dPad, #dNombrePad, #dEquipos, #dEntrada, .cerrar';
    const NO = '#mezcla .edicion, .asa, .subirAqui, .quitar, .mas';
    const freno = (e) => {
      const n = e.target.closest?.('button, input, label, select, textarea, [role=button], .asa');
      if (!n || (n.closest(SI) && !n.closest(NO))) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.type === 'click') aviso('Eso se hace en el computador', 3000);
    };
    for (const g of ['click', 'pointerdown', 'change']) document.addEventListener(g, freno, true);
  }
  crearRemoto({ nube, sede, control, el, aviso }).then((r) => {
    remoto = r;
    $('#maEquipos').onclick = () => { $('#menuAjustes').hidden = true; r.abrir(); };
    if (CONTROL) $('#maEquipos').firstElementChild.textContent = `Suena en «${CONTROL.nombre}»`;
  }).catch((e) => registrar('REMOTO', e));
}
