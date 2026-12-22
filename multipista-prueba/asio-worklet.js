// Junta todas las salidas del multipista en bloques y los manda al proceso de ASIO.
const TAMANO = 512;

class AsioEnvio extends AudioWorkletProcessor {
  constructor(opciones) {
    super();
    this.canales = opciones.processorOptions.canales;
    this.bloque = new Float32Array(TAMANO * this.canales);
    this.llevo = 0;
    this.destino = null;
    this.fin = false;
    this.port.onmessage = ({ data }) => {
      if (data.puerto) this.destino = data.puerto;
      if (data.fin) { this.fin = true; this.destino?.close(); this.destino = null; }
    };
  }

  process(entradas) {
    const entrada = entradas[0], cuadros = entrada[0]?.length || 128;
    for (let i = 0; i < cuadros; i++) {
      for (let c = 0; c < this.canales; c++) this.bloque[this.llevo * this.canales + c] = entrada[c]?.[i] || 0;
      if (++this.llevo === TAMANO) {
        this.destino?.postMessage({ canales: this.canales, audio: this.bloque });
        this.llevo = 0;
      }
    }
    return !this.fin;
  }
}

registerProcessor('asio-envio', AsioEnvio);
