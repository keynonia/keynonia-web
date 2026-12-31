(() => {
  'use strict'; const T = new TextEncoder(), codificar = (s, e) => {
    if (e === 'base64' || e === 'base64url') { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, '')), r = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) r[i] = b.charCodeAt(i); return r; }
    if (e === 'hex') { const r = new Uint8Array(s.length >> 1); for (let i = 0; i < r.length; i++) r[i] = parseInt(s.substr(i * 2, 2), 16); return r; }
    if (e === 'latin1' || e === 'binary' || e === 'ascii') { const r = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) r[i] = s.charCodeAt(i); return r; } return T.encode(s);
  };
  class Buffer extends Uint8Array {
    static from(x, e, n) { if (typeof x === 'string') x = codificar(x, e); else if (x instanceof ArrayBuffer) return new Buffer(x, e ?? 0, n ?? x.byteLength - (e ?? 0)); const b = new Buffer(x.length); b.set(x); return b; }
    static alloc(n, v) { const b = new Buffer(n); if (v) b.fill(v); return b; }
    static concat(l) { const b = new Buffer(l.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of l) { b.set(x, i); i += x.length; } return b; }
    static isBuffer(x) { return x instanceof Buffer; } static byteLength(s) { return typeof s === 'string' ? T.encode(s).length : s.length; }
    toString(e = 'utf8', a = 0, z = this.length) { const b = this.subarray(a, z); if (e === 'hex') return Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); if (/^(latin1|binary|ascii|base64)/.test(e)) { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return e === 'base64' ? btoa(s) : e === 'base64url' ? btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : s; } return new TextDecoder(e === 'utf16le' ? 'utf-16le' : 'utf-8', { ignoreBOM: true }).decode(b); }
    equals(x) { return this.length === x.length && this.every((v, i) => v === x[i]); }
    get vista() { return new DataView(this.buffer, this.byteOffset, this.byteLength); } readUInt32LE(i = 0) { return this.vista.getUint32(i, true); } writeUInt32LE(v, i = 0) { this.vista.setUint32(i, v, true); return i + 4; } readUInt16LE(i = 0) { return this.vista.getUint16(i, true); }
  }
  globalThis.Buffer = Buffer; globalThis.global = globalThis; globalThis.setImmediate = f => setTimeout(f, 0); globalThis.process = { env: {}, platform: 'web', on() {} };
  const ruta = (() => {
    const normal = p => { const r = []; for (const x of String(p).replace(/\\/g, '/').split('/')) if (x === '..') r.pop(); else if (x && x !== '.') r.push(x); return '/' + r.join('/'); };
    const basename = (p, e) => { const b = String(p).replace(/[\\/]+$/, '').split(/[\\/]/).pop(); return e && b.endsWith(e) ? b.slice(0, -e.length) : b; }, extname = p => { const b = basename(p), i = b.lastIndexOf('.'); return i > 0 ? b.slice(i) : ''; };
    return { sep: '/', normalize: normal, join: (...p) => normal(p.join('/')), resolve: (...p) => normal(p.reduce((a, b) => /^[\\/]/.test(b) ? b : a + '/' + b, '')), basename, extname, dirname: p => normal(normal(p).split('/').slice(0, -1).join('/')), isAbsolute: p => /^([\\/]|[a-z]:)/i.test(p), parse: p => ({ base: basename(p), name: basename(p, extname(p)), ext: extname(p), dir: ruta.dirname(p) }), relative: (a, b) => { const x = normal(a).split('/').filter(Boolean), y = normal(b).split('/').filter(Boolean); while (x.length && y.length && x[0] === y[0]) { x.shift(); y.shift(); } return [...x.map(() => '..'), ...y].join('/'); } };
  })();
  /* Archivos. Los chicos están en memoria; los videos quedan como Blob, que el navegador guarda en disco. */
  const F = new Map(), C = new Map([['/', 0]]), LIBRES = /^\/(soltados|abiertos|descargas|temp)\//, GRANDE = 4e6; let bd = null, reloj = 0, cola = new Map(), sonando = null;
  const N = p => ruta.normalize(p), no = (p, c = 'ENOENT') => Object.assign(new Error(c + ': ' + p), { code: c }), tam = x => x.b ? x.b.length : x.blob.size, tocar = p => { const d = ruta.dirname(p); C.set(d, Math.max(Date.now(), (C.get(d) ?? 0) + 1)); };
  const guardar = (p, x) => { if (LIBRES.test(p)) return; cola.set(p, x); clearTimeout(reloj); reloj = setTimeout(vaciar, 40); };
  function vaciar() { if (!bd || !cola.size) return sonando ?? Promise.resolve(); const c = cola; cola = new Map(); return sonando = new Promise((si, no) => { const t = bd.transaction('archivos', 'readwrite'), s = t.objectStore('archivos'); for (const [p, x] of c) x ? s.put({ d: x.b ? new Uint8Array(x.b) : x.blob, m: x.m }, p) : s.delete(p); t.oncomplete = () => si(); t.onabort = t.onerror = () => { no(t.error); globalThis.alFallarDisco?.(t.error); }; }).catch(e => console.error('Guardar en el navegador:', e?.name)); }
  const poner = (p, x) => { x.m ??= Date.now(); const n = !F.has(p); F.set(p, x); for (let d = ruta.dirname(p); !C.has(d); d = ruta.dirname(d)) C.set(d, Date.now()); if (n) tocar(p); guardar(p, x); if (p.startsWith('/descargas/') && !/\.nuevo$/.test(p)) globalThis.alDescargar?.(p, x); }, quitar = p => { if (F.delete(p)) { tocar(p); guardar(p, null); } }, dame = p => F.get(N(p)) ?? (() => { throw no(p); })();
  const bytes = d => typeof d === 'string' ? Buffer.from(d) : d instanceof Buffer ? Buffer.from(d) : Buffer.from(d instanceof ArrayBuffer ? new Uint8Array(d) : d), blobDe = x => x.blob ?? new Blob([x.b]), entero = async x => x.b ? Buffer.from(x.b) : Buffer.from(await x.blob.arrayBuffer()), texto = (b, e) => { const c = typeof e === 'string' ? e : e?.encoding; return c ? b.toString(c) : b; };
  const est = p => { const q = N(p), x = F.get(q); if (x) return { size: tam(x), mtimeMs: x.m, isFile: () => true, isDirectory: () => false }; if (C.has(q)) return { size: 0, mtimeMs: C.get(q), isFile: () => false, isDirectory: () => true }; throw no(p); };
  const lista = (p, op) => { const d = N(p); if (!C.has(d)) throw no(p); const b = d === '/' ? '/' : d + '/', r = new Map(); for (const [m, dir] of [[F, false], [C, true]]) for (const k of m.keys()) if (k.startsWith(b) && k !== d && !k.slice(b.length).includes('/')) r.set(k.slice(b.length), dir); return [...r].map(([name, dir]) => op?.withFileTypes ? { name, isDirectory: () => dir, isFile: () => !dir } : name); };
  class Lee { constructor(p, o = {}) { this.p = p; this.o = o; } async *[Symbol.asyncIterator]() { const x = dame(this.p); let b = blobDe(x); if (this.o.start || this.o.end !== undefined) b = b.slice(this.o.start ?? 0, (this.o.end ?? b.size - 1) + 1); for (let i = 0; i < b.size; i += 1 << 20) yield Buffer.from(await b.slice(i, i + (1 << 20)).arrayBuffer()); }
    on(q, f) { (this.f ??= {})[q] = f; if (!this.va) { this.va = 1; setTimeout(async () => { try { for await (const b of this) this.f.data?.(b); this.f.end?.(); } catch (e) { this.f.error?.(e); } }); } return this; } }
  class Escribe { constructor(p, o = {}) { this.p = N(p); this.l = o.flags === 'a' && F.has(this.p) ? [blobDe(F.get(this.p))] : []; this.f = {}; this.cerrar(); } cerrar() { poner(this.p, { blob: new Blob(this.l) }); } write(b) { this.l.push(new Blob([b])); return true; } end(f) { this.cerrar(); this.destroyed = true; setTimeout(() => { f?.(); this.f.finish?.(); this.f.close?.(); }); } on(q, f) { this.f[q] = f; return this; } once(q, f) { return this.on(q, f); } }
  const fs = {
    existsSync: p => { try { est(p); return true; } catch { return false; } }, statSync: est, readdirSync: lista, mkdirSync: p => { for (let d = N(p); !C.has(d); d = ruta.dirname(d)) C.set(d, Date.now()); }, mkdtempSync: p => { const d = N(p + Math.random().toString(36).slice(2, 8)); fs.mkdirSync(d); return d; },
    readFileSync(p, e) { const x = dame(p); if (!x.b) throw no(p, 'EFBIG'); return texto(Buffer.from(x.b), e); }, writeFileSync(p, d) { poner(N(p), { b: bytes(d) }); }, renameSync(a, b) { const x = dame(a); quitar(N(a)); poner(N(b), { ...x }); }, copyFileSync(a, b) { poner(N(b), { ...dame(a), m: undefined }); },
    rmSync(p, o) { const q = N(p); if (F.has(q)) return quitar(q); if (!C.has(q)) { if (o?.force) return; throw no(p); } for (const k of [...F.keys()]) if (k.startsWith(q + '/')) quitar(k); for (const k of [...C.keys()]) if (k === q || k.startsWith(q + '/')) C.delete(k); }, createReadStream: (p, o) => new Lee(p, o), createWriteStream: (p, o) => new Escribe(p, o),
  };
  fs.promises = {
    stat: async p => est(p), readdir: async (p, o) => lista(p, o), mkdir: async p => fs.mkdirSync(p), rm: async (p, o) => fs.rmSync(p, o), rename: async (a, b) => fs.renameSync(a, b), access: async p => { est(p); }, readFile: async (p, e) => texto(await entero(dame(p)), e), writeFile: async (p, d) => poner(N(p), d.length > GRANDE && typeof d !== 'string' ? { blob: new Blob([d]) } : { b: bytes(d) }),
    async copyFile(a, b) { const x = dame(a); poner(N(b), x.b ? { b: x.b } : { blob: new Blob([await x.blob.arrayBuffer()]) }); },
    async open(p, m = 'r') { const l = []; if (m === 'r') dame(p); return { async read(b, i = 0, n = b.length, de = 0) { const d = new Uint8Array(await blobDe(dame(p)).slice(de, de + n).arrayBuffer()); b.set(d, i); return { buffer: b, bytesRead: d.length }; }, async writeFile(d) { l.push(new Blob([d])); }, async close() { if (m !== 'r') poner(N(p), { blob: new Blob(l) }); } }; },
  };
  /* Huellas, de a poco, como las pide el programa. */
  const giro = (x, n) => x >>> n | x << 32 - n, primos = (() => { const r = []; for (let n = 2; r.length < 64; n++) if (r.every(p => n % p)) r.push(n); return r; })(), frac = v => (v - Math.floor(v)) * 4294967296 | 0, K2 = Int32Array.from(primos, p => frac(Math.cbrt(p))), H2 = primos.slice(0, 8).map(p => frac(Math.sqrt(p))), K5 = Int32Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0), G5 = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21], W = new Int32Array(80);
  const M = {
    sha256: { h: H2, be: true, f(h, v, o) { for (let i = 0; i < 16; i++) W[i] = v.getInt32(o + i * 4); for (let i = 16; i < 64; i++) { const a = W[i - 15], b = W[i - 2]; W[i] = W[i - 16] + (giro(a, 7) ^ giro(a, 18) ^ a >>> 3) + W[i - 7] + (giro(b, 17) ^ giro(b, 19) ^ b >>> 10) | 0; } let [a, b, c, d, e, f, g, k] = h; for (let i = 0; i < 64; i++) { const t = k + (giro(e, 6) ^ giro(e, 11) ^ giro(e, 25)) + (e & f ^ ~e & g) + K2[i] + W[i] | 0, u = (giro(a, 2) ^ giro(a, 13) ^ giro(a, 22)) + (a & b ^ a & c ^ b & c) | 0; k = g; g = f; f = e; e = d + t | 0; d = c; c = b; b = a; a = t + u | 0; } h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k; } },
    sha1: { h: [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0], be: true, f(h, v, o) { for (let i = 0; i < 16; i++) W[i] = v.getInt32(o + i * 4); for (let i = 16; i < 80; i++) W[i] = giro(W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16], 31); let [a, b, c, d, e] = h; for (let i = 0; i < 80; i++) { const t = giro(a, 27) + e + W[i] + (i < 20 ? (b & c | ~b & d) + 0x5a827999 : i < 40 ? (b ^ c ^ d) + 0x6ed9eba1 : i < 60 ? (b & c | b & d | c & d) + 0x8f1bbcdc : (b ^ c ^ d) + 0xca62c1d6) | 0; e = d; d = c; c = giro(b, 2); b = a; a = t; } h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; } },
    md5: { h: [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476], be: false, f(h, v, o) { for (let i = 0; i < 16; i++) W[i] = v.getInt32(o + i * 4, true); let [a, b, c, d] = h; for (let i = 0; i < 64; i++) { const q = i >> 4, f = q === 0 ? b & c | ~b & d : q === 1 ? d & b | ~d & c : q === 2 ? b ^ c ^ d : c ^ (b | ~d), g = q === 0 ? i : q === 1 ? (5 * i + 1) % 16 : q === 2 ? (3 * i + 5) % 16 : 7 * i % 16, t = a + f + K5[i] + W[g] | 0; a = d; d = c; c = b; b = b + giro(t, 32 - G5[q * 4 + i % 4]) | 0; } h[0] += a; h[1] += b; h[2] += c; h[3] += d; } },
  };
  class Huella { constructor(n) { this.a = M[n]; if (!this.a) throw new Error('Huella ' + n); this.h = Int32Array.from(this.a.h); this.r = new Uint8Array(64); this.n = 0; this.t = 0; }
    update(d) { if (typeof d === 'string') d = T.encode(d); this.t += d.length; let i = 0; if (this.n) { const k = Math.min(64 - this.n, d.length); this.r.set(d.subarray(0, k), this.n); this.n += k; i = k; if (this.n < 64) return this; this.a.f(this.h, new DataView(this.r.buffer), 0); this.n = 0; } const v = new DataView(d.buffer, d.byteOffset, d.byteLength); for (; i + 64 <= d.length; i += 64) this.a.f(this.h, v, i); this.r.set(d.subarray(i)); this.n = d.length - i; return this; }
    digest(e) { const t = this.t, z = new Uint8Array((this.n < 56 ? 64 : 128) - this.n); z[0] = 128; const v = new DataView(z.buffer), g = Math.floor(t / 536870912), b = t * 8 >>> 0; if (this.a.be) { v.setUint32(z.length - 8, g); v.setUint32(z.length - 4, b); } else { v.setUint32(z.length - 8, b, true); v.setUint32(z.length - 4, g, true); } this.update(z); const s = Buffer.alloc(this.h.length * 4); this.h.forEach((x, i) => s.vista.setInt32(i * 4, x, !this.a.be)); return e ? s.toString(e) : s; } }
  const crypto_ = { createHash: n => new Huella(n), randomUUID: () => crypto.randomUUID(), randomBytes: n => crypto.getRandomValues(Buffer.alloc(n)), randomInt: (a, b) => { if (b === undefined) { b = a; a = 0; } return a + Math.floor(Math.random() * (b - a)); }, createPublicKey: () => null, verify: () => false };
  class Avisos { on(q, f) { ((this.oyen ??= new Map()).get(q) ?? this.oyen.set(q, []).get(q)).push({ f }); return this; } once(q, f) { this.on(q, f); this.oyen.get(q).at(-1).una = true; return this; } off(q, f) { const l = this.oyen?.get(q); if (l) this.oyen.set(q, l.filter(x => x.f !== f)); return this; } emit(q, ...p) { for (const x of [...this.oyen?.get(q) ?? []]) { if (x.una) this.off(q, x.f); x.f(...p); } return this; } }
  Avisos.EventEmitter = Avisos; Avisos.once = (e, q) => new Promise(r => e.once(q, r));
  let rel = null, nr = 0; const suenan = new Map(), pon = (f, ms, p, cada) => { rel ??= Object.assign(new Worker(globalThis.RAIZ_WEB + 'web/reloj.js'), { onmessage: e => { const x = suenan.get(e.data); if (!x) return; if (!x.cada) suenan.delete(e.data); x.f(...x.p); } }); const id = ++nr; suenan.set(id, { f, p, cada }); rel.postMessage([cada ? 'cada' : 'una', id, ms || 0]); return { id, unref() { return this; } }; }, saca = r => { if (r && suenan.delete(r.id)) rel.postMessage(['saca', r.id]); };
  globalThis.Relojes = [(f, ms, ...p) => pon(f, ms, p, false), saca, (f, ms, ...p) => pon(f, ms, p, true), saca];
  globalThis.Nodo = {
    F, ruta, fs, Avisos, blobDe, vaciar: () => { clearTimeout(reloj); return vaciar(); },
    registrar(d, f) { const p = N(d + '/' + f.name.replace(/[\\/]/g, '_')); F.set(p, { blob: f, m: f.lastModified || Date.now() }); for (let q = ruta.dirname(p); !C.has(q); q = ruta.dirname(q)) C.set(q, Date.now()); return p; }, async leerlo(p) { const x = F.get(p); if (x && !x.b && x.blob.size <= 160e6) x.b = Buffer.from(await x.blob.arrayBuffer()); },
    async abrir() { bd = await new Promise((si, no) => { const r = indexedDB.open('proyectero', 1); r.onupgradeneeded = () => r.result.createObjectStore('archivos'); r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); }); await new Promise((si, mal) => { const r = bd.transaction('archivos').objectStore('archivos').openCursor(); r.onerror = () => mal(r.error); r.onsuccess = () => { const c = r.result; if (!c) return si(); const { d, m } = c.value, p = c.key; F.set(p, d instanceof Blob ? { blob: d, m } : { b: Buffer.from(d), m }); for (let q = ruta.dirname(p); !C.has(q); q = ruta.dirname(q)) C.set(q, m); c.continue(); }; }); },
    modulos: { fs, path: ruta, crypto: crypto_, events: Avisos, stream: { Readable: { toWeb: x => x } }, 'stream/promises': {}, os: { homedir: () => '/', tmpdir: () => '/temp', networkInterfaces: () => ({}) }, net: {}, dgram: {}, child_process: {} },
  };
})();
(() => {
  'use strict'; const T = new TextDecoder();
  function inflar(d, i = 0) { // DEFLATE
    let s = new Uint8Array(Math.max(1024, d.length * 4)), n = 0, bits = 0, k = 0; const mal = () => { throw new Error('Datos dañados'); }, cabe = m => { if (n + m > s.length) { const x = new Uint8Array(Math.max(s.length * 2, n + m)); x.set(s); s = x; } };
    const lee = c => { while (k < c) { if (i >= d.length) mal(); bits |= d[i++] << k; k += 8; } const v = bits & (1 << c) - 1; bits >>>= c; k -= c; return v; };
    const arbol = l => { const c = new Uint16Array(16), o = new Uint16Array(16), x = new Uint16Array(l.length); for (const v of l) c[v]++; c[0] = 0; for (let j = 1; j < 16; j++) o[j] = o[j - 1] + c[j - 1]; l.forEach((v, j) => { if (v) x[o[v]++] = j; }); return { c, x }; };
    const simbolo = a => { let v = 0, p = 0, q = 0; for (let j = 1; j < 16; j++) { v |= lee(1); const c = a.c[j]; if (v - c < p) return a.x[q + v - p]; q += c; p = p + c << 1; v <<= 1; } return mal(); };
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = DB.map((_, j) => j < 2 ? 0 : (j >> 1) - 1);
    for (let fin = 0; !fin;) {
      fin = lee(1); const t = lee(2); if (t === 3) mal(); if (t === 0) { bits = k = 0; const m = d[i] | d[i + 1] << 8; i += 4; if (i + m > d.length) mal(); cabe(m); s.set(d.subarray(i, i + m), n); n += m; i += m; continue; }
      let a, b; if (t === 1) { a = arbol(Array.from({ length: 288 }, (_, j) => j < 144 ? 8 : j < 256 ? 9 : j < 280 ? 7 : 8)); b = arbol(Array(30).fill(5)); } else { const h = lee(5) + 257, e = lee(5) + 1, c = lee(4) + 4, l = Array(19).fill(0); for (let j = 0; j < c; j++) l[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][j]] = lee(3); const w = arbol(l), r = []; while (r.length < h + e) { const v = simbolo(w); if (v < 16) r.push(v); else { const q = v === 16 ? r.at(-1) : 0; for (let m = v === 16 ? 3 + lee(2) : v === 17 ? 3 + lee(3) : 11 + lee(7); m--;) r.push(q); } } a = arbol(r.slice(0, h)); b = arbol(r.slice(h)); }
      for (;;) { const v = simbolo(a); if (v === 256) break; if (v < 256) { cabe(1); s[n++] = v; continue; } const m = LB[v - 257] + lee(LE[v - 257]), q = simbolo(b), o = DB[q] + lee(DE[q]); if (o > n) mal(); cabe(m); for (let j = 0; j < m; j++, n++) s[n] = s[n - o]; }
    }
    return Buffer.from(s.subarray(0, n));
  }
  class Base {
    constructor(ruta) {
      const b = this.b = Nodo.fs.readFileSync(ruta); if (b.length < 512 || T.decode(b.subarray(0, 15)) !== 'SQLite format 3') throw new Error('No es una base'); this.v = new DataView(b.buffer, b.byteOffset, b.byteLength); this.p = this.v.getUint16(16) === 1 ? 65536 : this.v.getUint16(16); this.u = this.p - b[20]; this.t = new TextDecoder({ 2: 'utf-16le', 3: 'utf-16be' }[this.v.getUint32(56)] ?? 'utf-8');
      this.tablas = new Map(); for (const { f } of this.filas(1)) if (f[0] === 'table') { const c = /\(([\s\S]*)\)/.exec(f[4])?.[1] ?? '', cs = []; let n = 0, x = ''; for (const q of c + ',') { if (q === '(') n++; if (q === ')') n--; if (q === ',' && !n) { cs.push(x.trim()); x = ''; } else x += q; } this.tablas.set(f[1].toLowerCase(), { r: f[3], c: cs.filter(y => y && !/^(primary|unique|check|foreign|constraint)\b/i.test(y)).map(y => ({ n: (/^["'`[]?([^"'`\]\s(]+)/.exec(y)?.[1] ?? '').toLowerCase(), id: /\binteger\s+primary\s+key\b/i.test(y) })) }); }
    }
    entero(i) { let r = 0; for (let j = 0; j < 9; j++) { const x = this.b[i + j]; if (j === 8) return [r * 256 + x, 9]; r = r * 128 + (x & 127); if (x < 128) return [r, j + 1]; } }
    filas(pagina, s = [], visto = new Set()) {
      if (!pagina || visto.has(pagina) || pagina * this.p > this.b.length) throw new Error('Base dañada'); visto.add(pagina); const b = this.b, v = this.v, o = (pagina - 1) * this.p, h = o + (pagina === 1 ? 100 : 0), t = b[h], n = v.getUint16(h + 3);
      if (t === 5) { for (let j = 0; j < n; j++) this.filas(v.getUint32(o + v.getUint16(h + 12 + j * 2)), s, visto); return this.filas(v.getUint32(h + 8), s, visto); } if (t !== 13) throw new Error('Base dañada');
      for (let j = 0; j < n; j++) {
        let i = o + v.getUint16(h + 8 + j * 2); const [largo, a] = this.entero(i); i += a; const [id, c] = this.entero(i); i += c; const X = this.u - 35, M = Math.floor((this.u - 12) * 32 / 255) - 23, K = M + (largo - M) % (this.u - 4), aqui = largo <= X ? largo : K <= X ? K : M; let d = b.subarray(i, i + aqui);
        if (aqui < largo) { const r = Buffer.alloc(largo); r.set(d); let q = aqui, z = v.getUint32(i + aqui); while (q < largo && z) { const y = (z - 1) * this.p, m = Math.min(this.u - 4, largo - q); r.set(b.subarray(y + 4, y + 4 + m), q); q += m; z = v.getUint32(y); } if (q < largo) throw new Error('Base dañada'); d = r; }
        s.push({ id, f: this.registro(d) });
      } return s;
    }
    registro(d) {
      const D = new DataView(d.buffer, d.byteOffset, d.byteLength), lee = i => { let r = 0; for (let j = 0; ; j++) { r = r * 128 + (d[i + j] & 127); if (d[i + j] < 128 || j === 8) return [r, j + 1]; } }, r = []; let [h, i] = lee(0), p = h;
      while (i < h) { const [t, c] = lee(i); i += c; if (t === 0) r.push(null); else if (t === 8 || t === 9) r.push(t - 8); else if (t === 7) { r.push(D.getFloat64(p)); p += 8; } else if (t < 7) { const n = [0, 1, 2, 3, 4, 6, 8][t]; let x = D.getInt8(p); for (let j = 1; j < n; j++) x = x * 256 + d[p + j]; r.push(x); p += n; } else { const n = t - 12 >> 1, x = d.subarray(p, p + n); r.push(t % 2 ? this.t.decode(x) : new Uint8Array(x)); p += n; } } return r;
    }
    tabla(n) { const t = this.tablas.get(n); if (!t) throw new Error('no such table: ' + n); return t.f ??= this.filas(t.r).map(({ id, f }) => { const o = { rowid: id }; t.c.forEach((c, j) => { o[c.n] = c.id && f[j] == null ? id : f[j] ?? null; }); return o; }); }
    prepare(sql) {
      const m = /^select (.+?) from (\w+)(?: (\w+) join (\w+) (\w+) on (\w+)\.(\w+) = (\w+)\.(\w+) where (\w+)\.(\w+) = \?)?(?: order by rowid)?$/.exec(sql.trim()); if (!m) throw new Error('Consulta no prevista'); const cs = m[1].split(',').map(x => { const [, de, c, , como] = /^(?:(\w+)\.)?(\w+)( (\w+))?$/.exec(x.trim()); return { de, c, como: como ?? c }; });
      return { setReadBigInts() {}, all: (...p) => { let l = this.tabla(m[2]).map(x => ({ x, [m[3] ?? 'x']: x })); if (m[4]) { const o = this.tabla(m[4]); l = l.filter(r => r[m[3]][m[11]] === p[0]).flatMap(r => { const otro = m[6] === m[5] ? [m[7], m[9]] : [m[9], m[7]]; return o.filter(y => y[otro[0]] === r[m[3]][otro[1]]).map(y => ({ ...r, [m[5]]: y })); }); } return l.map(r => Object.fromEntries(cs.map(c => { const f = c.de ? r[c.de] : r.x; if (!(c.c in f)) throw new Error('no such column: ' + c.c); return [c.como, f[c.c]]; }))); } };
    }
    close() {}
  }
  Nodo.modulos.sqlite = { DatabaseSync: Base }; Nodo.modulos.zlib = { inflateSync: d => inflar(d, 2), inflateRawSync: d => inflar(d) };
})();
globalThis.RAIZ_WEB="/proyectero/";globalThis.VERSION_WEB="0.5.12";
(() => {
  'use strict'; const { Avisos, fs, ruta, F, blobDe } = Nodo, BASE = globalThis.RAIZ_WEB, manejan = new Map(), escuchan = new Map(), nulo = () => {}, copia = x => x === undefined ? x : structuredClone(x), decir = t => setTimeout(() => { try { aviso(t); } catch { console.warn(t); } });
  /* Monitores: con el permiso de Chrome se ven todos. Sin él (o en Safari), una ventana que se arrastra. */
  let pantallas = null; const pantalla = new Avisos(), numero = s => { let h = 7; for (const c of s) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return Math.abs(h) % 1e9 + 10; };
  const APARTE = { id: 2, label: 'Ventana aparte', bounds: { x: 80, y: 80, width: 960, height: 540 }, aparte: true };
  function todas() { const s = window.screen, r = b => ({ x: b.left ?? b.availLeft ?? 0, y: b.top ?? b.availTop ?? 0, width: b.width, height: b.height }); if (!pantallas) return [{ id: 1, label: '', bounds: r(s), workArea: r(s) }, APARTE]; const l = pantallas.screens.map(d => ({ id: d.isPrimary ? 1 : numero([d.label, d.left, d.top].join('|')), label: d.label, bounds: r(d), workArea: { x: d.availLeft, y: d.availTop, width: d.availWidth, height: d.availHeight }, d })); return l.length > 1 ? l : [...l, APARTE]; }
  Object.assign(pantalla, { getAllDisplays: todas, getPrimaryDisplay: () => todas().find(d => d.id === 1) ?? todas()[0], getDisplayMatching: b => todas().find(d => !d.aparte && b.x + 20 >= d.bounds.x && b.x + 20 < d.bounds.x + d.bounds.width && b.y + 20 >= d.bounds.y && b.y + 20 < d.bounds.y + d.bounds.height) ?? todas()[0] });
  let pidiendo = null; const pedirMonitores = () => pantallas || !window.getScreenDetails ? Promise.resolve() : pidiendo ??= window.getScreenDetails().then(d => { pantallas = d; d.addEventListener('screenschange', () => pantalla.emit('display-metrics-changed')); pantalla.emit('display-added'); }).catch(nulo).finally(() => { pidiendo = null; });
  navigator.permissions?.query({ name: 'window-management' }).then(p => p.state === 'granted' && pedirMonitores()).catch(nulo);
  /* Ventanas. La primera es esta misma página; las salidas y Proyectero Cam son ventanas aparte. */
  const deVentana = new Map(); let principal = null, bloqueada = 0;
  class Contenido extends Avisos { constructor(v) { super(); this.v = v; this.f = new Map(); } send(c, ...p) { for (const f of this.f.get(c) ?? []) try { f(null, ...p.map(copia)); } catch (e) { console.error(e); } } isDestroyed() { return this.v.isDestroyed(); } reload() { this.v.w?.location.reload(); } }
  class Ventana extends Avisos {
    constructor(o) { super(); this.o = o; this.webContents = new Contenido(this); this.b = { x: o.x ?? 60, y: o.y ?? 60, width: o.width, height: o.height }; }
    loadFile(f) {
      if (/index\.html$/.test(f)) { this.w = window; principal = this; deVentana.set(window, this); Web.empezar(); setTimeout(() => this.webContents.emit('did-finish-load'), 300); return; }
      const b = this.b, w = this.w = window.open(BASE + f, '', `popup${/salida\.html/.test(f) && todas().some(d => d.d && d.bounds.x === b.x && d.bounds.y === b.y) ? ',fullscreen' : ''},left=${b.x},top=${b.y},width=${b.width},height=${b.height}`);
      if (!w) { this.muerta = true; if (Date.now() - bloqueada > 3000) decir('El navegador bloqueó la ventana. Permite las ventanas emergentes de esta página y enciende otra vez.'); bloqueada = Date.now(); setTimeout(() => { this.emit('closed'); Web.sinSalidas(); }); return; }
      deVentana.set(w, this); this.vigia = setInterval(() => { if (w.closed) this.fin(); }, 400);
    }
    lista() { const w = this.w; this.lista_ = true; w.addEventListener('keydown', e => { let no = false; this.webContents.emit('before-input-event', { preventDefault: () => { no = true; } }, { type: 'keyDown', key: e.key, control: e.ctrlKey || e.metaKey, alt: e.altKey, shift: e.shiftKey, isAutoRepeat: e.repeat }); if (no) e.preventDefault(); }, true); this.acomodar(); this.webContents.emit('did-finish-load'); this.llena(); }
    acomodar() { const b = this.b; try { this.w.moveTo(b.x, b.y); this.w.resizeTo(b.width, b.height); } catch { /* el navegador no deja moverla */ } }
    llena() { const w = this.w; if (!/salida\.html/.test(w.location.pathname)) return; const d = todas().find(x => x.d && x.bounds.x === this.b.x && x.bounds.y === this.b.y)?.d, n = w.document.documentElement, pide = () => { if (!w.document.fullscreenElement && !this.muerta) n.requestFullscreen(d ? { screen: d, navigationUI: 'hide' } : { navigationUI: 'hide' }).catch(nulo); }; w.addEventListener('click', pide); w.document.addEventListener('fullscreenchange', () => { this.llenoYa = true; }); w.addEventListener('message', e => e.source === window && e.data?.llenar && pide()); w.addEventListener('dblclick', () => w.document.fullscreenElement && w.document.exitFullscreen()); if (d) pide(); }
    fin() { if (this.muerta) return; this.muerta = true; clearInterval(this.vigia); deVentana.delete(this.w); this.webContents.emit('destroyed'); this.emit('closed'); if (this !== principal) Web.sinSalidas(); }
    isDestroyed() { return !!this.muerta; } destroy() { if (this.muerta) return; this.muerta = true; clearInterval(this.vigia); deVentana.delete(this.w); this.webContents.emit('destroyed'); try { this.w?.close(); } catch { /* ya cerrada */ } this.emit('closed'); } close() { if (this === principal) return; this.emit('close', { preventDefault: nulo }); this.destroy(); }
    setBounds(b) { this.b = { ...b }; if (this.w && this.w !== window) this.acomodar(); } getBounds() { try { return { x: this.w.screenX, y: this.w.screenY, width: this.w.outerWidth, height: this.w.outerHeight }; } catch { return this.b; } } getNormalBounds() { return this.getBounds(); }
    isFocused() { try { return this.w.document.hasFocus(); } catch { return false; } } focus() { try { this.w.focus(); } catch { /* no deja */ } } isMinimized() { return false; } isMaximized() { return false; }
  }
  for (const k of ['show', 'showInactive', 'hide', 'maximize', 'restore', 'moveTop', 'removeMenu', 'setFocusable', 'setSkipTaskbar', 'setAlwaysOnTop', 'setTitle']) Ventana.prototype[k] = nulo;
  const prestar = () => { for (const [w, v] of deVentana) if (v !== principal && !v.llenoYa && v.lista_ && /salida/.test(w.location.pathname)) { try { w.postMessage({ llenar: 1 }, { targetOrigin: location.origin, delegate: 'fullscreen' }); } catch { /* este navegador no sabe prestarlo: se toca la salida */ } return; } };
  addEventListener('click', e => { if (e.target.closest?.('#previa, #vivo, #lista, .paso, [data-tapa], #bVivo')) prestar(); }); addEventListener('keyup', e => { if (/^(Arrow|Enter| )/.test(e.key) && !e.target.matches?.('input, textarea')) prestar(); });
  /* Elegir y guardar archivos */
  const elegirArchivos = (exts, varios) => new Promise(si => { const i = document.createElement('input'); i.type = 'file'; i.multiple = varios; if (exts?.length) i.accept = exts.map(x => '.' + x).join(); i.style.display = 'none'; document.body.append(i); const fin = l => { i.remove(); si(l); }; i.onchange = () => fin([...i.files]); i.addEventListener('cancel', () => fin([])); i.click(); });
  async function achicar(f, tope = 1280) { if (f.size < 9e5) return f; try { const m = await createImageBitmap(f), k = Math.min(1, tope / Math.max(m.width, m.height)), c = new OffscreenCanvas(Math.round(m.width * k), Math.round(m.height * k)); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); const b = await c.convertToBlob({ type: 'image/jpeg', quality: .88 }); return new File([b], f.name.replace(/\.\w+$/, '') + '.jpg'); } catch { return f; } }
  let vez = 0; const IMAGENES = /^(jpg|jpeg|png|webp|bmp)$/;
  const preguntar = o => new Promise(si => { const d = document.createElement('dialog'), p = document.createElement('p'), b = document.createElement('div'); d.className = 'preguntaW'; p.textContent = o.message; o.buttons.forEach((t, i) => { const n = document.createElement('button'); n.type = 'button'; n.className = 'accion'; n.textContent = t; n.onclick = () => { d.close(); d.remove(); si({ response: i }); }; b.append(n); }); d.oncancel = e => { e.preventDefault(); d.close(); d.remove(); si({ response: o.cancelId ?? 0 }); }; d.append(p, b); document.body.append(d); d.showModal(); });
  const dialogo = {
    showMessageBox: (v, o) => preguntar(o ?? v),
    async showOpenDialog(v, o) { if (o.properties?.includes('openDirectory')) throw new Error('Elegir carpetas solo se puede en el programa instalado'); const x = o.filters?.[0]?.extensions, img = x?.every(e => IMAGENES.test(e)), l = await elegirArchivos(x, !!o.properties?.includes('multiSelections')); if (!l.length) return { canceled: true, filePaths: [] }; const d = '/abiertos/' + ++vez, r = []; for (const f of l) { const p = Nodo.registrar(d, img ? await achicar(f) : f); if (!/\.(mp4|mov|webm|m4v|proyectero)$/i.test(p)) await Nodo.leerlo(p); r.push(p); } return { canceled: false, filePaths: r }; },
    async showSaveDialog(v, o) { return { canceled: false, filePath: '/descargas/' + ruta.basename(o.defaultPath ?? 'Proyectero') }; },
  };
  const bajadas = new Map(); globalThis.alDescargar = p => { clearTimeout(bajadas.get(p)); bajadas.set(p, setTimeout(() => { const x = F.get(p); if (!x) return; const a = document.createElement('a'), u = URL.createObjectURL(blobDe(x)); a.href = u; a.download = ruta.basename(p); a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }, 150)); };
  /* Imágenes: solo se mide. Achicar se hace al elegirlas. */
  const medir = b => { const v = new DataView(b.buffer, b.byteOffset, b.byteLength); if (b[0] === 0x89) return [v.getUint32(16), v.getUint32(20)]; if (b[0] === 0xff) for (let i = 2; i + 9 < b.length;) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [v.getUint16(i + 7), v.getUint16(i + 5)]; i += 2 + v.getUint16(i + 2); } return b[0] === 0x52 ? [1, 1] : null; };
  const imagen = b => { const m = b?.length > 24 ? medir(b) : null, i = { isEmpty: () => !m, getSize: () => ({ width: m?.[0] ?? 0, height: m?.[1] ?? 0 }), crop: () => i, resize: () => i, toJPEG: () => b, toPNG: () => b }; return i; };
  /* Entrar con Google: se abre en su ventana y vuelve a entrar.html, que entrega el código aquí. */
  const canal = new BroadcastChannel('proyectero-entrar'); let recibe = null; canal.onmessage = e => recibe?.(String(e.data));
  Nodo.modulos.http = { createServer(f) { const s = { on: nulo, listen(p, h, si) { recibe = q => f({ url: '/volver' + q }, { writeHead: () => ({ end: nulo }), end: nulo }); setTimeout(si); }, address: () => ({ port: 0 }), close() { recibe = null; } }; return s; } };
  const abrirAfuera = u => { const x = new URL(u); if (x.searchParams.has('redirect_to')) x.searchParams.set('redirect_to', location.origin + (location.hostname === '127.0.0.1' ? '/volver' : BASE + 'entrar.html')); if (!window.open(x.href, 'entrarKeynonia', 'popup,width=520,height=680')) decir('El navegador bloqueó la ventana para entrar. Permite las ventanas emergentes de esta página.'); };
  const app = Object.assign(new Avisos(), { getPath: n => '/' + n, setPath: nulo, getVersion: () => globalThis.VERSION_WEB, isPackaged: true, whenReady: () => Promise.resolve(), requestSingleInstanceLock: () => true, quit: nulo, exit: nulo, commandLine: { appendSwitch: nulo } });
  Nodo.modulos.electron = {
    app, BrowserWindow: Ventana, screen: pantalla, dialog: dialogo, nativeImage: { createFromBuffer: imagen, createFromPath: p => imagen(fs.readFileSync(p)) }, shell: { openExternal: async u => abrirAfuera(u), trashItem: async p => fs.rmSync(p, { recursive: true, force: true }) }, session: { defaultSession: { setPermissionRequestHandler: nulo, setPermissionCheckHandler: nulo } },
    ipcMain: { handle: (c, f) => manejan.set(c, f), on: (c, f) => escuchan.set(c, f) }, protocol: { registerSchemesAsPrivileged: nulo, handle: (q, f) => { Web.servir = f; } }, safeStorage: { isEncryptionAvailable: () => true, encryptString: t => Buffer.from(t), decryptString: b => b.toString('utf8') },
  };
  let listo; const Web = globalThis.Web = { listo: new Promise(r => { listo = r; }), empezar: () => listo(), pedirMonitores, sinSalidas: nulo, servir: null, principal: () => principal, deVentana };
  const leyendo = new Map();
  /* El puente de cada ventana: lo mismo que preload.cjs, pero directo. */
  Web.puente = w => {
    const v = () => deVentana.get(w), manda = async (c, p) => { await Web.listo; await Promise.all(leyendo.values()); const r = await manejan.get(c)({ sender: v()?.webContents }, ...p.map(copia)); if (r.error) throw new Error(r.error); return copia(r.ok); }, oir = (c, f) => { const t = () => { const m = v().webContents.f; (m.get(c) ?? m.set(c, []).get(c)).push(f); }; v() ? t() : Web.listo.then(t); };
    return Nodo.cargar('preload.cjs', { contextBridge: { exposeInMainWorld: (n, x) => { w[n] = x; } }, ipcRenderer: { invoke: async (c, ...p) => { try { return { ok: await manda(c, p) }; } catch (e) { return { error: e.message }; } }, send: (c, ...p) => escuchan.get(c)?.({ sender: v()?.webContents }, ...p), on: oir }, webUtils: { getPathForFile: f => { const p = Nodo.registrar('/soltados/' + ++vez, f); if (!/^video\//.test(f.type)) { leyendo.set(p, Nodo.leerlo(p).catch(nulo).finally(() => leyendo.delete(p))); } return p; } } });
  };
})();
(() => { const M = {
"principal.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const { app, BrowserWindow, nativeImage, ipcMain, protocol, screen, dialog, session, shell, safeStorage } = require('electron');
const fs = require('node:fs'), path = require('node:path'), { Readable } = require('node:stream');
const { abrirPerfil, PERFIL, BIBLIAS } = require('./datos/easyworship.cjs'), { crearPropias, EXT: EXT_BIBLIA } = require('./datos/biblias-propias.cjs'), { crearLector } = require('./datos/copia.cjs');
const { crearCanciones } = require('./propio/canciones.cjs');
const { crearCamaras } = require('./propio/camaras.cjs'); let camaras = null, celulares = null; const { crearCelulares } = require('./propio/celulares.cjs'); const { crearPresentaciones } = require('./propio/presentaciones.cjs'); let presentaciones = null;
const { crearControl, firmaDe } = require('./propio/control.cjs'); let control = null;
const { crearOpciones, revisar } = require('./propio/opciones.cjs');
const { crearCuenta } = require('./nube/cuenta.cjs'), { crearBiblioteca } = require('./nube/biblioteca.cjs');
const { crearCompartido } = require('./nube/compartido.cjs'); let compartido = null; const { crearCatalogo } = require('./nube/catalogo.cjs'); let catalogo = null; 
const { crearEscucha, crearSeguidor } = require('./nube/envivo.cjs'), { crearVigia } = require('./nube/pasado.cjs'); let escucha, carpetaPropia;
const { crearMotor } = require('./motor/motor.cjs');
const PRUEBA = !!process.env.PROYECTERO_PRUEBA, OCULTA = PRUEBA && !process.env.PROYECTERO_REAL; // en pruebas la salida nunca aparece en un monitor
if (PRUEBA) { app.setPath('userData', path.join(app.getPath('temp'), 'proyectero-prueba-app' + (process.env.PROYECTERO_CARRIL ?? ''))); app.commandLine.appendSwitch('use-fake-device-for-media-stream'); } // cámara de mentira en las pruebas
else if (!app.requestSingleInstanceLock()) app.quit();
protocol.registerSchemesAsPrivileged([{ scheme: 'medio', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }]);

const SALIDAS = { publico: 'Salida principal', alterna: 'Salida alternativa', musicos: 'Músicos (Foldback)' }, salidas = {};
const { acomodar } = require('./datos/partes.js').Partes;
const { crearCarpetas } = require('./datos/carpetas.cjs'); let otras = null;
const { crearPortadas } = require('./nube/portadas.cjs'); let portadas = null;
let opciones = null, propias = null, nube = null, cuenta = null, fijos = {}, ventana = null, datos = null, ajustes = {}, archivoAjustes;
const cache = () => path.join(app.getPath('userData'), 'copia');
const { crearAutomatico, cada } = require('./motor/automatico.cjs');
const motor = crearMotor({ alCambiar: repartir }), automatico = crearAutomatico({ pasar: () => motor.ejecutar('pasarSola') });
const mandar = (v, canal, x) => { if (v && !v.isDestroyed()) v.webContents.send(canal, x); };
const temaDe = id => { if (id == null) return null; if (typeof id === 'string') return (compartido?.temas() ?? []).concat(camaras.temas()).find(t => t.id === id)?.fondo ?? null; try { return datos.temas().find(t => t.id === id)?.fondo ?? null; } catch { return null; } };
const camaraDe = v => (v && camaras.fondo(v, 'fondo')) || { tipo: 'camara', dispositivo: v || '', primera: !v, proporcion: 'llenar' };
const siempre = () => { const p = opciones.leer().publico; return { ...fijos, logo: camaras.fondoLogo() ?? compartido?.logo() ?? fijos.logo, cancion: temaDe(p.temaCancion) ?? fijos.cancion, biblia: temaDe(p.temaBiblia) ?? fijos.biblia }; };
let deCuando = { f: '', desde: 0 }; // desde cuándo está puesto el fondo de la salida principal
let borrador = null; // opciones que se están mirando en las pantallas sin guardar
function repartir() {
  automatico.mirar(motor.estado(), Object.keys(salidas).length);
  compartido?.mirarLista();   mandar(ventana, 'estado', vista()); if (!opciones) return; const s = motor.salida(), o = borrador ?? opciones.leer(), logo = siempre().logo, kf = JSON.stringify(s.fondo); if (kf !== deCuando.f) deCuando = { f: kf, desde: Date.now() };
  const mensaje = (c, alfa) => { const op = { ...o[c], pasajeCompleto: o.publico.pasajeCompleto, abreviar: o.publico.abreviar }; return { ...s, cual: c, alfa, op, reemplazo: o.avanzado.reemplazo, temas: c === 'alterna' ? { cancion: temaDe(op.temaCancion), biblia: temaDe(op.temaBiblia) } : null, intervalos: o.intervalos, logo, camara: c === 'alterna' ? camaraDe(op.camara) : null, cambioCam: camaras.cambio().tipo === 'directo' ? 0 : camaras.cambio().ms, desde: deCuando.desde }; };
  for (const k in salidas) { const c = k.split(':')[0]; mandar(salidas[k], 'salida', mensaje(c, k !== c)); }
  control?.avisar(); avisarAire(); if (estudio) mandar(estudio, 'estudio', { ...vistaEstudio(), aire: mensaje('alterna', false) });
}
const alAire = () => { const o = borrador ?? opciones.leer(); return { ...motor.salida(), cual: 'publico', prueba: true, quieto: true, alfa: false, op: { ...o.publico }, reemplazo: o.avanzado.reemplazo, temas: null, intervalos: o.intervalos, logo: siempre().logo }; };
const vista = () => { const o = opciones.leer(); return { ...motor.estado(), auto: automatico.estado(), aire: alAire(), mostrando, escondida: escondidas.size > 0, pantallas: Object.fromEntries(Object.keys(SALIDAS).map(c => [c, { nombre: SALIDAS[c], encendida: !!salidas[c], monitor: o[c].monitor, falta: o[c].monitor !== null && !lugarDe(o[c], 'monitor') }])), monitores: monitores(), op: o, guardado: cuenta?.quien() ? compartido?.guardado(nube?.guardado()) ?? null : null, equipo: compartido?.vista() ?? null }; };
const enPixeles = r => { try { return screen.dipToScreenRect(null, r); } catch { return r; } }, enPuntos = r => { try { return screen.screenToDipRect(null, r); } catch { return r; } };
const monitores = () => { const p = screen.getPrimaryDisplay().id; return screen.getAllDisplays().sort((a, b) => (b.id === p) - (a.id === p)).map((d, i) => { const q = enPixeles(d.bounds); return { id: d.id, nombre: `Monitor ${i + 1} (${d.id === p ? 'principal' : 'secundario'})`, etiqueta: d.label ?? '', medida: `${q.width}×${q.height}`, x: q.x, y: q.y, ancho: q.width, alto: q.height, principal: d.id === p }; }); };
function guardarAjustes() { fs.writeFileSync(archivoAjustes + '.nuevo', JSON.stringify(ajustes)); fs.renameSync(archivoAjustes + '.nuevo', archivoAjustes); }

const MIME = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', webm: 'video/webm', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4' };
const dentro = (a, d) => { const r = path.relative(d, a); return r && !r.startsWith('..') && !path.isAbsolute(r); };
async function servir(pedido) {
  const u = new URL(pedido.url), v = decodeURIComponent(u.pathname.slice(1));
  if (u.host === 'mini') { const b = datos.miniaturaDe(+v, 384); return b ? new Response(b, { headers: { 'content-type': b[0] === 0x89 ? 'image/png' : 'image/jpeg', 'cache-control': 'max-age=3600' } }) : new Response(null, { status: 404 }); }
  if (u.host === 'fondo') { const b = await catalogo?.foto(v).catch(() => null); return b ? new Response(b, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'max-age=3600' } }) : new Response(null, { status: 404 }); }
  if (u.host === 'mifondo') { const b = await compartido?.fondos.foto(v); return b ? new Response(b, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'max-age=3600' } }) : new Response(null, { status: 404 }); }
  if (u.host === 'muestra') { const m = await catalogo?.muestra(v).catch(() => null); if (!m) return new Response(null, { status: 404 }); return new Response(m, { headers: { 'content-type': 'video/webm', 'content-length': String(m.length), 'cache-control': 'max-age=3600' } }); }
  if (u.host === 'portada') { const p = await portadas.traer(v); return p ? new Response(p.datos, { headers: { 'content-type': p.tipo, 'cache-control': 'max-age=31536000, immutable' } }) : new Response(null, { status: 404 }); }
  const a = path.resolve(Buffer.from(v, 'base64url').toString('utf8'));
  if (u.host !== 'archivo' || ![PERFIL, cache(), camaras.fotos, presentaciones.fotos, compartido.carpeta, ...otras.raices()].some(d => dentro(a, path.resolve(d)))) return new Response(null, { status: 403 });
  let e; try { e = await fs.promises.stat(a); } catch { return new Response(null, { status: 404 }); }
  const h = { 'content-type': MIME[path.extname(a).slice(1).toLowerCase()] ?? 'application/octet-stream', 'accept-ranges': 'bytes' };
  const r = /^bytes=(\d*)-(\d*)$/.exec(pedido.headers.get('range') || '');
  let ini = 0, fin = e.size - 1, estado = 200;
  if (r && (r[1] || r[2])) { if (r[1]) { ini = +r[1]; if (r[2]) fin = Math.min(+r[2], fin); } else ini = Math.max(0, e.size - +r[2]); if (ini > fin) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${e.size}` } }); estado = 206; h['content-range'] = `bytes ${ini}-${fin}/${e.size}`; }
  h['content-length'] = String(e.size ? fin - ini + 1 : 0);
  return new Response(e.size ? Readable.toWeb(fs.createReadStream(a, { start: ini, end: fin })) : null, { status: estado, headers: h });
}

let mostrando = false; const escondidas = new Set();
function lugarDe(o, k) {
  const id = o[k]; if (id === null) return null; if (id === 'prueba') return PRUEBA ? { x: 0, y: 0, width: 1280, height: 720 } : null;
  if (id === 'medida') { const q = o.posicion; return enPuntos({ x: q.x, y: q.y, width: q.ancho, height: q.alto }); }
  const todos = screen.getAllDisplays(), d = todos.find(x => x.id === id) ?? (k === 'monitor' && o.monitorNombre ? todos.filter(x => x.label === o.monitorNombre && x.id !== screen.getPrimaryDisplay().id)[0] : null); return d ? d.bounds : null;
}
const comparte = b => { if (OCULTA || !ventana || !b) return false; const p = screen.getDisplayMatching(ventana.getNormalBounds()).bounds; return b.x < p.x + p.width && b.x + b.width > p.x && b.y < p.y + p.height && b.y + b.height > p.y; };
function ordenar(n, primera) {
  const v = salidas[n], si = comparte(JSON.parse(v.sitio)); if (OCULTA || v.junto === si) return; const antes = v.junto; v.junto = si;
  v.setFocusable(si); v.setSkipTaskbar(true); if (si) v.setAlwaysOnTop(false); else v.setAlwaysOnTop(true, 'screen-saver');
  if (!primera && si && antes === false) ventana.moveTop();
}
function sincronizar() {
  const o = opciones.leer(), van = {}; if (mostrando) for (const c in SALIDAS) for (const k of ['monitor', 'alfa']) { const b = o[c][k] === undefined ? null : lugarDe(o[c], k), n = k === 'alfa' ? c + ':alfa' : c; if (b && !escondidas.has(n)) van[n] = b; }
  for (const n of Object.keys(salidas)) if (!van[n]) apagar(n);
  for (const n in van) { const b = van[n], f = JSON.stringify(b), v = salidas[n]; if (v) { if (v.sitio !== f) { v.sitio = f; v.setBounds(b); } } else abrirSalida(n, b, f); }
  for (const n in salidas) if (salidas[n].lista) ordenar(n);
  repartir();
}
const TECLAS = {
  ArrowRight: ['mover', { hacia: 'siguiente' }], n: ['mover', { hacia: 'siguiente' }], ' ': ['mover', { hacia: 'siguiente' }], ArrowLeft: ['mover', { hacia: 'anterior' }], p: ['mover', { hacia: 'anterior' }], Backspace: ['mover', { hacia: 'anterior' }],
  Home: ['extremo', { cual: 'inicio' }], End: ['extremo', { cual: 'final' }], ArrowDown: ['elegirLista', { hacia: 'siguiente' }], ArrowUp: ['elegirLista', { hacia: 'anterior' }], PageDown: ['moverLista', { hacia: 'siguiente' }], PageUp: ['moverLista', { hacia: 'anterior' }],
  c: ['saltar', { grupo: 'coro' }], v: ['saltar', { grupo: 'verso' }], b: ['saltar', { grupo: 'puente' }], i: ['saltar', { grupo: 'intro' }], r: ['saltar', { grupo: 'precoro' }], e: ['saltar', { grupo: 'final' }], t: ['saltar', { grupo: 'refrain' }], s: ['saltar', { grupo: 'solo' }],
}; // las mismas de pantalla/app.js
function abrirSalida(n, b, f) {
  const v = salidas[n] = new BrowserWindow({ ...b, show: false, frame: false, resizable: false, movable: false, skipTaskbar: true, focusable: false, alwaysOnTop: true, enableLargerThanScreen: true, backgroundColor: '#000000', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), backgroundThrottling: false, offscreen: OCULTA, autoplayPolicy: 'no-user-gesture-required' } }); v.sitio = f;
  v.loadFile('salida/salida.html');
  v.webContents.once('did-finish-load', () => { if (v.isDestroyed()) return; v.setBounds(JSON.parse(v.sitio)); v.lista = true; if (!OCULTA) { ordenar(n, true); if (v.junto && ventana.isFocused()) v.show(); else v.showInactive(); } repartir(); });
  v.webContents.on('did-finish-load', () => { if (v.lista && !v.isDestroyed()) repartir(); });
  v.webContents.on('before-input-event', (ev, k) => { if (k.type !== 'keyDown') return; if (k.key === 'Escape') { escondidas.add(n); setImmediate(() => { if (Object.keys(salidas).every(x => escondidas.has(x))) mostrar(false); else sincronizar(); ventana?.focus(); }); } else { const q = k.key.length === 1 ? k.key.toLowerCase() : k.key, o = k.control ? { b: 'negro', c: 'limpiar', l: 'logo' }[q] : null, z = o ? [o] : !k.control && !k.alt && !k.meta && TECLAS[q]; if (z) { ev.preventDefault(); motor.ejecutar(...z); } } });
  v.on('closed', () => { if (salidas[n] === v) delete salidas[n]; repartir(); });
}
function apagar(n) { for (const c of n ? [n] : Object.keys(salidas)) { const v = salidas[c]; delete salidas[c]; if (v && !v.isDestroyed()) v.destroy(); } }
function mostrar(si) { mostrando = si; escondidas.clear(); sincronizar(); if (!si) compartido?.recibir(); }
function elegirMonitor(cual, id) {
  if (!Object.hasOwn(SALIDAS, cual)) throw new Error('Pantalla desconocida'); const o = opciones.leer(); if (typeof id === 'number') { const d = screen.getAllDisplays().find(x => x.id === id); if (!d) throw new Error('Ese monitor no está conectado'); o[cual].monitorNombre = d.label ?? ''; }
  if (typeof id === 'number') for (const c in SALIDAS) for (const k of ['monitor', 'alfa']) if (o[c][k] === id && !(c === cual && k === 'monitor')) o[c][k] = null;
  o[cual].monitor = id; opciones.guardar(o);
}
function encender(cual, id) { if (id !== undefined) elegirMonitor(cual, id); mostrar(true); }
function mostrarUna(c, si) {
  const o = opciones.leer(), hay = Object.keys(SALIDAS).filter(k => o[k].monitor !== null); if (!hay.includes(c)) throw new Error('Esa pantalla no tiene un monitor elegido en el computador');
  if (si) { if (!mostrando) { mostrando = true; escondidas.clear(); for (const k of hay) if (k !== c) { escondidas.add(k); escondidas.add(k + ':alfa'); } } escondidas.delete(c); escondidas.delete(c + ':alfa'); }
  else { if (!mostrando) return; escondidas.add(c); escondidas.add(c + ':alfa'); if (hay.every(k => escondidas.has(k))) return mostrar(false); } sincronizar();
}
function mostrarAMano(si) { mostrar(si); if (si && !Object.keys(salidas).length) mandar(ventana, 'aviso', 'El monitor elegido no está conectado'); }

async function guardar(como) {
  const e = motor.estado(); let a = como ? null : ajustes.archivo;
  if (!a) { const r = await dialog.showSaveDialog(ventana, { title: 'Guardar lista', defaultPath: path.join(app.getPath('documents'), (e.nombre || 'Lista del culto') + '.culto'), filters: [{ name: 'Lista del culto', extensions: ['culto'] }] }); if (r.canceled) return false; a = r.filePath; }
  fs.writeFileSync(a + '.nuevo', JSON.stringify({ formato: 1, lista: e.lista })); fs.renameSync(a + '.nuevo', a);
  ajustes.archivo = a; guardarAjustes(); motor.ejecutar('guardada', { nombre: path.basename(a, '.culto') }); return true;
}
async function seguro() {
  if (compartido?.guardaLista()) return true; // la de un repertorio se guarda sola
  if (PRUEBA || !motor.estado().cambiada) return true; // en pruebas no se abre ningún aviso en el monitor
  const r = await dialog.showMessageBox(ventana, { type: 'question', message: 'La lista tiene cambios sin guardar.', buttons: ['Guardar', 'No guardar', 'Cancelar'], defaultId: 0, cancelId: 2, noLink: true });
  return r.response === 0 ? guardar(false) : r.response === 1;
}
async function refrescar(canciones) {
  const e = motor.estado(), ya = new Set(); for (const x of [...e.lista, e.previa?.item]) {
    if (!x?.keynonia || x.soloLista || !canciones.includes(nube.deCual(x.keynonia))) continue; const k = x.keynonia.id + '|' + x.keynonia.repertorio; if (ya.has(k)) continue; ya.add(k);
    try { const c = await nube.vista(x.keynonia); motor.ejecutar('corregida', { item: { ...c, tipo: 'cancion', fondo: c.fondo ?? siempre().cancion ?? null } }); } catch { /* ya no está en Keynonia */ }
  }
}
const camarasAlDia = x => { const f = x.fondo?.tipo === 'camara' && camaras.fondo(x.fondo.camara, x.tipo === 'medio' ? 'frente' : 'fondo'); return f ? { ...x, fondo: f } : x; };
const LISTA = {
  async nueva() { if (await seguro()) { ajustes.archivo = null; guardarAjustes(); motor.ejecutar('nueva'); } },
  async abrir() {
    if (!await seguro()) return; const r = await dialog.showOpenDialog(ventana, { title: 'Abrir lista', properties: ['openFile'], filters: [{ name: 'Lista del culto', extensions: ['culto'] }] }); if (r.canceled) return;
    const j = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8')); if (j.formato !== 1 || !Array.isArray(j.lista)) throw new Error('Ese archivo no es una lista del culto');
    motor.ejecutar('cargar', { lista: j.lista.map(camarasAlDia), nombre: path.basename(r.filePaths[0], '.culto') }); ajustes.archivo = r.filePaths[0]; guardarAjustes();
  },
  async solo(id) {
    const r = await nube.repertorio(id, true); if (!r.canciones.length) throw new Error(`«${r.titulo}» no tiene canciones en Keynonia`);
    if (motor.estado().lista.some(x => x.keynonia?.repertorio === id)) { espejar(id, r); return r; }
    const antes = motor.estado(), mias = (compartido.guardaLista(), antes.lista.filter(x => !x.keynonia?.repertorio && !compartido.esDeOtro(x.uid, id))), fondo = siempre().cancion ?? null;
    if (antes.cambiada && antes.lista.length) fs.writeFileSync(path.join(carpetaPropia, 'Lista anterior.culto'), JSON.stringify({ formato: 1, lista: antes.lista }));
    motor.ejecutar('cargar', { lista: [...r.canciones.map(c => ({ ...c, tipo: 'cancion', fondo: c.fondo ?? fondo })), ...mias], nombre: r.titulo, cambiada: mias.length > 0 }); ajustes.archivo = null; guardarAjustes(); await compartido.ponerLista(id); return r;
  },
  async deKeynonia(id) {
    const r = await nube.repertorio(String(id)); if (!r.canciones.length) throw new Error('Ese repertorio no tiene canciones'); if (!await seguro()) return;
    const fondo = siempre().cancion ?? null; motor.ejecutar('cargar', { lista: r.canciones.map(c => ({ ...c, tipo: 'cancion', fondo: c.fondo ?? fondo })), nombre: r.titulo }); ajustes.archivo = null; guardarAjustes(); await compartido.ponerLista(String(id));
  },
  corregir({ clave, item, soltar }) {
    if (!item.keynonia) return motor.ejecutar('corregirLista', { clave, item, soltar }); const ss = [...new Map((motor.estado().lista.find(x => x.clave === clave) ?? item).diapositivas.filter(d => d.seccion).map(d => [d.seccion.id, d.seccion])).values()];
    motor.ejecutar('corregirLista', { clave, soltar, item: { ...item, diapositivas: acomodar(item.diapositivas, ss) } });
  },
  guardar: () => guardar(false), guardarComo: () => guardar(true),
};
function trasCamara(antes, id) {
  const c = camaras.lista().find(x => x.id === id), ahora = siempre(); if (c) motor.ejecutar('camara', { id, titulo: c.nombre, frente: c.comoFrente, fondo: c.comoFondo });
  for (const t of ['cancion', 'biblia']) if (JSON.stringify(antes[t]) !== JSON.stringify(ahora[t])) motor.ejecutar('temaDeSiempre', { tipo: t, de: antes[t], a: ahora[t] }); repartir();
}
let estudio = null, siguiente = null;
const alAire1 = () => { const a = (borrador ?? opciones.leer()).alterna; return a.fondo === 'camara' && camaras.cruda(a.camara) ? a.camara : null; };
const celDe = id => { const a = camaras.cruda(id)?.aparato; return a?.startsWith('kcam:') ? a.slice(5) : null; };
function vistaEstudio() { const o = borrador ?? opciones.leer(); if (siguiente && !camaras.cruda(siguiente)) siguiente = null; return { camaras: camaras.lista(), alAire: alAire1(), siguiente, grupos: camaras.grupos(), cambio: camaras.cambio(), encendida: !!salidas.alterna, monitor: o.alterna.monitor, monitores: monitores(), usan: Object.fromEntries(Object.keys(SALIDAS).filter(c => c !== 'alterna' && o[c].monitor !== null).map(c => [o[c].monitor, SALIDAS[c]])) }; }
function avisarAire() { if (!celulares) return; const a = alAire1(); for (const c of camaras.lista()) { const k = celDe(c.id); if (k) celulares.avisarAire(k, { estado: c.id === a && salidas.alterna ? 'aire' : c.id === siguiente && estudio ? 'siguiente' : '', numero: c.numero, nombre: c.nombre }); } }
function hayImagen(id) { if (!camaras.cruda(id)) throw new Error('Esa cámara ya no existe'); const k = celDe(id); if (k && !celulares.lista().find(c => c.id === k)?.conectado) throw new Error('Esa cámara no está conectada'); }
const ESTUDIO = {
  abrir: abrirEstudio, inicio: () => { setImmediate(repartir); },
  siguiente(id) { if (id !== null && !camaras.cruda(id)) throw new Error('Esa cámara ya no existe'); siguiente = id === alAire1() ? null : id; repartir(); },
  alAire(id) { hayImagen(id); const era = alAire1(); if (era === id) return; const o = opciones.leer(); for (const x of borrador ? [o, borrador] : [o]) { x.alterna.fondo = 'camara'; x.alterna.camara = id; } opciones.guardar(o); siguiente = era; repartir(); },
  cambiar() { if (!siguiente) throw new Error('Primero elige la cámara siguiente'); ESTUDIO.alAire(siguiente); },
  transicion(x) { camaras.cambio(x); repartir(); }, grupo({ orden, ...x }) { const r = camaras.grupo(orden, x); repartir(); return r; },
};
function abrirEstudio() {
  if (estudio) { if (estudio.isMinimized()) estudio.restore(); estudio.focus(); return; }
  const b = ajustes.estudio, toca = (p, q) => p.x < q.x + q.width && p.x + p.width > q.x && p.y < q.y + q.height && p.y + p.height > q.y, cabe = b && screen.getAllDisplays().some(m => { const w = m.workArea; return b.x + b.width / 2 > w.x && b.x + b.width / 2 < w.x + w.width && b.y >= w.y - 10 && b.y < w.y + w.height - 80; }) && !Object.values(salidas).some(s => toca(b, s.getBounds()));
  const v = estudio = new BrowserWindow({ width: 1280, height: 800, ...(cabe ? { x: b.x, y: b.y, width: b.width, height: b.height } : {}), minWidth: 900, minHeight: 620, show: !OCULTA, backgroundColor: '#1b1c1e', autoHideMenuBar: true, title: 'Proyectero Cam', icon: path.join(__dirname, 'pantalla', 'cam.png'), webPreferences: { offscreen: OCULTA, backgroundThrottling: false, preload: path.join(__dirname, 'preload.cjs') } }); if (cabe && b.grande && !OCULTA) v.maximize();
  v.webContents.on('will-navigate', e => e.preventDefault()); v.removeMenu(); v.loadFile('pantalla/estudio.html');
  v.on('close', () => { ajustes.estudio = { ...v.getNormalBounds(), grande: v.isMaximized() }; try { guardarAjustes(); } catch { /* solo es el lugar de la ventana */ } }); v.on('closed', () => { estudio = null; if (ventana) avisarAire(); });
}
const mirones = new Map();
function dejarCel(w, id) { const m = mirones.get(w), x = m?.get(id); if (x && --x.veces === 0) { m.delete(id); x.deja(); } }
const enviarCel = (que, id, x) => { for (const [w, m] of mirones) if (!w.isDestroyed() && (que === 'cambio' || m.has(id))) w.send('celular', que, id, x); };
const CELULARES = {
  lista: () => celulares.lista(), vincular: (w, id) => celulares.vincular(id ?? null), cancelar: () => celulares.cancelar(), olvidar: (w, id) => celulares.olvidar(String(id)), clave: (w, id) => celulares.pideClave(String(id)), dejar: (w, id) => dejarCel(w, id),
  ver(w, id, q) { const m = mirones.get(w), x = m.get(id); if (x) { x.veces++; celulares.pideClave(id); } else m.set(id, { veces: 1, deja: celulares.ver(id) }); if (q) celulares.calidad(id, { ...q, bps: q.alto > 720 ? 8e6 : 4e6 }); return celulares.config(id); },
};
function mirarCel(w) { if (mirones.has(w)) return; mirones.set(w, new Map()); const suelta = () => { const m = mirones.get(w); for (const x of m?.values() ?? []) x.deja(); m?.clear(); }; w.on('did-navigate', suelta); w.on('render-process-gone', suelta); w.once('destroyed', () => { suelta(); mirones.delete(w); }); }
let multiVisto = 0, relojMulti = null; const tocoMultipista = id => { if (id !== repDeLista()) return; const antes = Date.now() - multiVisto < 6000; multiVisto = Date.now(); clearTimeout(relojMulti); relojMulti = setTimeout(() => control?.avisar(), 6100); relojMulti.unref?.(); if (!antes) control?.avisar(); };
const paraControl = () => {
  const o = borrador ?? opciones.leer(), cels = celulares.lista(); return { ...motor.estado(), auto: automatico.estado(), multipista: Date.now() - multiVisto < 6000, guardados: o.plantillas, pantallas: Object.keys(SALIDAS).map(c => ({ c, nombre: SALIDAS[c], encendida: !!salidas[c], elegida: o[c].monitor !== null, falta: o[c].monitor !== null && !lugarDe(o[c], 'monitor') })),
    camaras: { alAire: alAire1(), grupos: camaras.grupos(), lista: camaras.lista().map(c => { const k = celDe(c.id); return { id: c.id, numero: c.numero, nombre: c.nombre, conectada: !k || !!cels.find(x => x.id === k)?.conectado, fondo: c.comoFondo }; }) } };
};
const fotosControl = new Map(); // las últimas, ya achicadas
async function fotoControl(f) {
  const k = JSON.stringify([f.tipo, f.archivo, f.medio, f.mini]); if (fotosControl.has(k)) return fotosControl.get(k); const chica = i => { if (!i || i.isEmpty()) return null; const { width: w, height: h } = i.getSize(), z = Math.min(1, 360 / Math.max(w, h)); return (z < 1 ? i.resize({ width: Math.max(1, Math.round(w * z)), height: Math.max(1, Math.round(h * z)), quality: 'good' }) : i).toJPEG(72); };
  const deArchivo = async a => { try { return chica(await nativeImage.createThumbnailFromPath(a, { width: 360, height: 360 })); } catch { return f.tipo === 'imagen' || a === f.mini ? chica(nativeImage.createFromBuffer(await fs.promises.readFile(a))) : null; } };
  let b = null; for (const q of [() => f.mini && deArchivo(f.mini), () => { const m = f.medio && datos.miniaturaDe(+f.medio, 384); return m ? chica(nativeImage.createFromBuffer(Buffer.from(m))) : null; }, () => f.archivo && deArchivo(f.archivo)]) { try { b = await q() || null; } catch { b = null; } if (b) break; }
  if (b) { if (fotosControl.size >= 300) fotosControl.delete(fotosControl.keys().next().value); fotosControl.set(k, b); } return b;
}
const ORDENES_CONTROL = {
  lanzar({ c, f, i }) {
    const e = motor.estado(), n = Number.isInteger(i) && i >= 0 ? i : 0, v = e.vivo; if (v && v.clave === (c ?? null) && firmaDe(v.item) === f) return motor.ejecutar('diapositivaVivo', { i: n });
    const x = e.lista.find(y => y.clave === c); if (!x || firmaDe(x) !== f) throw new Error('La lista cambió recién. Tócalo de nuevo.'); motor.ejecutar('lanzar', { clave: c, i: n });
  },
  mover({ hacia }) { motor.ejecutar('mover', { hacia: hacia === 'anterior' ? 'anterior' : 'siguiente' }); }, capa({ cual, si }) { motor.ejecutar('capa', { cual, si: !!si }); }, pausa({ si }) { motor.ejecutar('reproducir', { modo: si ? 'no' : 'si' }); },
  mensaje({ texto }) { motor.ejecutar('mensaje', { texto }); }, guarderia({ texto }) { motor.ejecutar('guarderia', { texto }); }, quitarAlerta({ id }) { motor.ejecutar('quitarAlerta', { id }); }, quitarAlertas() { motor.ejecutar('quitarAlertas'); }, ocultar({ si }) { if (motor.estado().alertas.ocultas !== !!si) motor.ejecutar('ocultarAlertas'); },
  pantallas({ si }) { if (si && !Object.keys(SALIDAS).some(c => opciones.leer()[c].monitor !== null)) throw new Error('Primero elige un monitor en el computador'); mostrar(!!si); if (si && !Object.keys(salidas).length) { mostrar(false); throw new Error('El monitor elegido no está conectado'); } },
  pantalla({ c, si }) { if (!Object.hasOwn(SALIDAS, c)) throw new Error('Pantalla desconocida'); mostrarUna(c, !!si); if (si && !salidas[c]) { mostrarUna(c, false); throw new Error('El monitor elegido no está conectado'); } },
  camara({ id }) { if (opciones.leer().alterna.monitor === null) throw new Error('La salida alternativa no tiene un monitor elegido en el computador'); ESTUDIO.alAire(String(id)); },
};
const CONTROL = { vista: () => control.vista(), mirar: () => control.mirar(), aceptar: id => control.aceptar(String(id)), rechazar: id => control.rechazar(String(id)), quitar: id => control.quitar(String(id)), nombrar: (id, n) => control.nombrar(String(id), n) };
const enAlterna = id => { const o = opciones.leer().alterna; return o.fondo === 'camara' && o.camara === id; };
const CAMARAS = {
  lista: () => camaras.lista().map(c => ({ ...c, alterna: enAlterna(c.id) })),
  guardar(x) { const antes = siempre(), c = camaras.guardar(x); trasCamara(antes, c.id); return c; },
  quitar(id) { const k = camaras.lista().find(x => x.id === id)?.aparato; if (k?.startsWith('kcam:')) { if (alAire1() === id && salidas.alterna) throw new Error('Esa cámara está al aire. Cambia a otra antes de eliminarla.'); celulares.olvidar(k.slice(5)); } const antes = siempre(), c = camaras.lista().find(x => x.id === id), o = opciones.leer(); if (c && o.alterna.camara === id) { o.alterna.camara = c.dispositivo; opciones.guardar(o); } camaras.quitar(id); trasCamara(antes, id); },
  logo(id) { camaras.logo(id); repartir(); compartido.publicar(); },
  alterna(id) { const o = opciones.leer(); if (enAlterna(id)) o.alterna.camara = ''; else { if (!camaras.fondo(id, 'fondo')) throw new Error('Esa cámara ya no existe'); o.alterna.fondo = 'camara'; o.alterna.camara = id; } opciones.guardar(o); repartir(); compartido.publicar(); return o.alterna.monitor !== null; },
  async elegirFoto() { let a = global.fotoElegida ?? null; if (!PRUEBA) { const r = await dialog.showOpenDialog(ventana, { title: 'Elegir miniatura', properties: ['openFile'], filters: [{ name: 'Imágenes', extensions: ['jpg', 'jpeg', 'png', 'bmp'] }] }); a = r.canceled ? null : r.filePaths[0] ?? null; } if (!a) return null; const i = nativeImage.createFromPath(a); if (i.isEmpty()) throw new Error('No pude abrir esa imagen. Elige otra.'); const { width: w } = i.getSize(); return 'data:image/jpeg;base64,' + (w > 960 ? i.resize({ width: 960, quality: 'best' }) : i).toJPEG(86).toString('base64'); },
};
const KEYNONIA = {
  estado: () => nube.estado(), entrar: async () => { await cuenta.entrar(); ventana?.focus(); vigilar(); compartido.traer(); return nube.estado(); }, salir: () => { compartido.olvidar(); nube.olvidar(); cuenta.salir(); seguidor.olvidar(); escucha.seguir([]); }, organizacion: async id => { await nube.elegirOrg(id); seguidor.olvidar(); vigilar(); compartido.traer(); },
  catalogo: () => nube.catalogo(), mis: () => nube.mis(), parecidas: t => nube.parecidas(String(t)), artistas: t => nube.artistas(String(t)), agregar: id => nube.agregar(String(id)), crear: x => nube.crear(x),
  revisiones: () => nube.revisiones(), alcance: id => nube.alcance(id), descartar: id => nube.descartar(id), publicar: async id => { const r = await nube.publicar(id); traerLetra(); return r; },
  async elegirPortada() { let a = global.portadaElegida ?? null; if (!PRUEBA) { const r = await dialog.showOpenDialog(ventana, { title: 'Elegir portada', properties: ['openFile'], filters: [{ name: 'Imágenes', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] }); a = r.canceled ? null : r.filePaths[0] ?? null; } return a ? KEYNONIA.verPortada(a) : null; },
  verPortada(a) { const p = nube.leerPortada(String(a)); return { archivo: String(a), ver: `data:${p.mime};base64,${p.datos.toString('base64')}` }; }, cancion: x => nube.cancion(x), repertorios: () => nube.repertorios(),
  async agrupar({ clave, n }) {
    motor.ejecutar('juntar', { clave, n }); const x = motor.estado().lista.find(y => y.clave === clave); if (!x?.keynonia?.repertorio || x.soloLista) return;
    try { const r = await nube.agrupar(x.keynonia, n); await refrescar([r.cancion]); } catch (e) { await refrescar([nube.deCual(x.keynonia)]); throw e; }
  },
  paraEditar: x => nube.paraEditar(x), editar: async x => { const r = await nube.editar(x); await refrescar([r.cancion]); return r; }, sinEditar: async x => { const r = await nube.sinEditar(x); await refrescar([r.cancion]); return r; },
};
const vistas = new Map(), repDeLista = () => motor.estado().lista.find(x => x.keynonia?.repertorio)?.keynonia.repertorio ?? null;
const firmaLista = id => motor.estado().lista.filter(x => x.keynonia?.repertorio === id).map(x => x.keynonia.id).join();
const espejar = (id, r) => motor.ejecutar('espejar', { rep: id, nombre: r?.titulo ?? '', items: (r?.canciones ?? []).map(c => ({ ...c, tipo: 'cancion', fondo: c.fondo ?? siempre().cancion ?? null })) });
async function comparar() {
  const id = repDeLista(); for (const k of vistas.keys()) if (k !== id) vistas.delete(k); if (!id || !cuenta.quien()) return;
  if (!vistas.has(id)) vistas.set(id, firmaLista(id)); const hay = await nube.comoEsta(id); if (repDeLista() !== id || hay?.firma === vistas.get(id)) return;
  if (hay?.firma) { const r = await nube.repertorio(id, true); if (repDeLista() !== id) return; espejar(id, r); } else espejar(id, null); vistas.set(id, hay?.firma);
}
let leyendo = null, otra = false; const leerPuesto = () => { if (leyendo) { otra = true; return leyendo; } return leyendo = nube.puesto().then(p => { seguidor.puesto(p); return p; }).catch(() => {}).finally(() => { leyendo = null; if (otra) { otra = false; leerPuesto(); } }); };
const traerLetra = () => nube.ediciones().then(l => l.length && refrescar(l)).catch(() => {});
const alAviso = (id, evento, d) => { if (evento === 'letra') return traerLetra(); if (evento === 'config' || evento === 'lista') return compartido.pronto(); if (evento !== 'puesto') { tocoMultipista(id); vigia.toque(); return seguidor.aviso(id, evento, d); } leerPuesto(); comparar().catch(() => {}); };
const deRepVivo = id => { const v = motor.estado().vivo; return v?.item.keynonia?.repertorio === id ? v : null; };
const cerrarRep = id => { compartido.soltarLista(id); espejar(id, null); vistas.delete(id); };
const vigia = crearVigia({ rep: repDeLista, fecha: id => nube.fecha(id), uso: () => { const v = motor.estado().vivo; return v ? v.item.clave + ':' + v.i : ''; }, saliendo: id => { const e = motor.estado(); return mostrando && !e.negro && !e.logo && !!deRepVivo(id); }, cerrar: cerrarRep });
setInterval(() => vigia.mirar().catch(() => {}), PRUEBA ? 500 : 60000).unref?.();
let vueltas = 0, guardadoVisto = ''; const CADA = PRUEBA ? 200 : 1200; const mirar = () => (vueltas++ % 4 ? comparar() : Promise.all([leerPuesto(), comparar(), nube.ediciones().then(l => l.length && refrescar(l)), vueltas % 16 === 1 ? compartido.traer() : null])).catch(() => {}).finally(() => { const g = JSON.stringify(compartido.guardado(nube.guardado())); if (g !== guardadoVisto) { guardadoVisto = g; repartir(); } setTimeout(mirar, CADA); }); // sin internet no se toca nada
const seguidor = crearSeguidor({ cargar: id => LISTA.solo(id), cerrar: cerrarRep, preparar: clave => motor.ejecutar('verDeLista', { clave }), lista: () => motor.estado().lista, vivo: () => motor.estado().vivo, abrir: (clave, i, destapar) => motor.ejecutar('seguir', { clave, i, destapar }), avisar: t => ventana?.webContents.send('aviso', t) });
let otraVez; const vigilar = async () => { clearTimeout(otraVez); try { escucha.seguir(await nube.idsRepertorios(), await nube.iglesia()); leerPuesto(); } catch { otraVez = setTimeout(vigilar, 15000); /* sin internet: se intenta pronto otra vez */ } };
const LEER = ['versiones', 'libros', 'capitulos', 'pasaje', 'buscar', 'canciones', 'cancion', 'medios', 'camaras', 'temas', 'colecciones', 'porDefecto'];
const responder = (canal, f) => ipcMain.handle(canal, async (ev, ...p) => { try { return { ok: await f(...p) ?? null }; } catch (e) { return { error: e.message }; } });

app.whenReady().then(() => {
  archivoAjustes = path.join(app.getPath('userData'), 'ajustes.json');
  try { ajustes = JSON.parse(fs.readFileSync(archivoAjustes, 'utf8')); } catch { ajustes = {}; } ajustes.archivo = null; delete ajustes.monitores; delete ajustes.monitor;
  const carpeta = PRUEBA ? fs.mkdtempSync(path.join(app.getPath('temp'), 'proyectero-propio-')) : path.join(app.getPath('documents'), 'Proyectero');
  const mias = crearPropias({ carpeta: path.join(carpeta, 'biblias'), lector: crearLector(path.join(cache(), 'biblias')), basura: a => PRUEBA ? fs.promises.rename(a, a + '.papelera') : shell.trashItem(a) });
  datos = abrirPerfil({ perfil: PERFIL, biblias: BIBLIAS, mias, cache: cache() });
  try { fijos = datos.porDefecto(); } catch { fijos = {}; }
  portadas = crearPortadas({ carpeta: path.join(app.getPath('userData'), 'portadas'), ...(PRUEBA && !process.env.PROYECTERO_RED ? { pedir: async () => { throw new Error('sin red'); } } : {}), achicar: (b, lado) => { const i = nativeImage.createFromBuffer(b); if (i.isEmpty()) return b; const { width: w, height: h } = i.getSize(), q = Math.min(w, h); return i.crop({ x: Math.floor((w - q) / 2), y: Math.floor((h - q) / 2), width: q, height: q }).resize({ width: Math.min(lado, q), height: Math.min(lado, q), quality: 'best' }).toJPEG(86); } });
  otras = crearCarpetas({ archivo: path.join(carpeta, 'carpetas.json'), cache: path.join(cache(), 'otras'), abrirPerfil, biblias: BIBLIAS, primera: PERFIL });
  propias = crearCanciones({ datos, carpeta, otras }); opciones = crearOpciones({ carpeta }); camaras = crearCamaras({ carpeta }); presentaciones = crearPresentaciones({ carpeta }); motor.ejecutar('avanzar', { si: opciones.leer().avanzado.avanzar });
  const secreto = { cifrar: t => { if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows no pudo proteger la sesión'); return safeStorage.encryptString(t); }, descifrar: b => safeStorage.decryptString(b) };
  cuenta = crearCuenta({ archivo: path.join(app.getPath('userData'), 'keynonia.sesion'), ...secreto, abrirNavegador: u => shell.openExternal(u) });
  carpetaPropia = carpeta; fs.mkdirSync(carpeta, { recursive: true });
  celulares = crearCelulares({ archivo: path.join(PRUEBA ? carpeta : app.getPath('userData'), 'celulares.json'), ...secreto, ...(PRUEBA ? { puerto: +(process.env.PROYECTERO_CAM ?? 47931), local: !process.env.PROYECTERO_CAM, ...(process.env.PROYECTERO_CAM ? {} : { cable: false }) } : {}) });
  celulares.on('video', (id, x) => enviarCel('video', id, x)); celulares.on('config', (id, x) => enviarCel('config', id, x)); celulares.on('cambio', () => enviarCel('cambio')); celulares.on('permiso', () => [ventana, estudio].forEach(v => mandar(v, 'aviso', 'Para usar el cable, acepta el aviso que salió en el celular'))); celulares.on('vinculo', x => { for (const v of [ventana, estudio]) if (v && !v.isDestroyed()) v.webContents.send('celular', 'vinculo', null, x); });
  ipcMain.handle('celular', async (e, o, ...p) => { try { if (!Object.hasOwn(CELULARES, o)) throw new Error('Orden desconocida'); mirarCel(e.sender); return { ok: await CELULARES[o](e.sender, ...p) }; } catch (f) { return { error: f.message }; } });
  control = crearControl({ archivo: path.join(PRUEBA ? carpeta : app.getPath('userData'), 'control.json'), ...secreto, estado: paraControl, ordenes: ORDENES_CONTROL, foto: fotoControl, ...(PRUEBA ? { puerto: +(process.env.PROYECTERO_CONTROL ?? 47932), local: true } : {}) });
  control.on('cambio', x => mandar(ventana, 'control', x)); control.on('pide', x => mandar(ventana, 'aviso', `«${x.nombre}» quiere conectarse. Acéptalo en Control.`)); celulares.on('cambio', () => control.avisar());
  escucha = PRUEBA ? { seguir(ids) { global.canalesOidos = ids; }, cerrar() {} } : crearEscucha({ alAviso, alUnirse: () => { leerPuesto(); comparar().catch(() => {}); } });
  const reducir = (b, tope) => { const i = nativeImage.createFromBuffer(b), { width: w, height: h } = i.getSize(); if (i.isEmpty()) throw new Error('No pude abrir la portada. Elige otra imagen.'); if (Math.max(w, h) <= tope && b.length < 1.5e6) return b; const k = Math.min(1, tope / Math.max(w, h)); return i.resize({ width: Math.round(w * k), height: Math.round(h * k), quality: 'best' }).toJPEG(88); };
  nube = crearBiblioteca({ cuenta, carpeta, achicar: reducir, copia: path.join(PRUEBA ? carpeta : app.getPath('userData'), 'copia-keynonia'), org: ajustes.keynoniaOrg ?? null, camara: f => camaras.parecida(f), huellaDe: a => compartido.huella(a), alElegir: id => { ajustes.keynoniaOrg = id; guardarAjustes(); }, medios: () => [...datos.medios(), ...compartido.medios(true), ...presentaciones.enDisco(), ...datos.temas().filter(t => t.fondo?.archivo).map(t => ({ id: t.fondo.medio, tipo: t.fondo.tipo, archivo: t.fondo.archivo }))] });
  compartido = crearCompartido({ cuenta, nube, opciones, camaras, motor, ajustes, guardarAjustes, siempre, temaDe, copia: path.join(PRUEBA ? carpeta : app.getPath('userData'), 'copia-keynonia'), carpeta: path.join(PRUEBA ? carpeta : app.getPath('userData'), 'fondos'), drive: PRUEBA && !global.catalogoFalso ? null : { deDrive: (h, o) => catalogo.porHuella(h, o), enDrive: h => !catalogo.conocido() || !!catalogo.deHuella(h) }, rep: repDeLista, mostrando: () => mostrando, repartir, sincronizar, refrescar, avisar: t => mandar(ventana, 'aviso', t),
    elegir: async (que, op) => { if (PRUEBA) return global.archivoElegido ?? null; const r = await dialog[que === 'guardar' ? 'showSaveDialog' : 'showOpenDialog'](ventana, { ...op, filters: [{ name: 'Proyectero completo', extensions: ['proyectero'] }] }); return r.canceled ? null : r.filePath ?? r.filePaths?.[0] ?? null; }, seguro, textos: () => require('./nube/quitados.cjs').textosDe([carpeta, path.join(PRUEBA ? carpeta : app.getPath('userData'), 'copia-keynonia')], [archivoAjustes]), basura: a => PRUEBA ? fs.promises.rename(a, a + '.papelera') : shell.trashItem(a) });
  compartido.quitados.limpiar().catch(e => console.error('Papelera:', e));
  catalogo = crearCatalogo({ carpeta: path.join(PRUEBA ? carpeta : app.getPath('userData'), 'catalogo-fondos'), fondos: compartido.fondos, alCambiar: x => mandar(ventana, 'fondo', x), quitado: h => compartido.quitados.fuera('fondos', h) && !compartido.esMio(h), alPedir: h => compartido.quitados.olvidar('fondos', h), ...(PRUEBA ? global.catalogoFalso ?? { pedir: async () => { throw new Error('sin red'); } } : { fuente: async o => { const [x] = await cuenta.leer(`proyectero_catalogo_fondos?select=carpeta,clave&organizacion_id=eq.${encodeURIComponent(o)}`); return x ? { clave: x.clave, raiz: x.carpeta } : null; } }) });
  vigilar(); setInterval(vigilar, 120000); mirar(); compartido.traer();
  const permitido = ['media', 'local-fonts', 'midi', 'midiSysex', 'clipboard-sanitized-write']; session.defaultSession.setPermissionRequestHandler((w, p, f) => f(permitido.includes(p))); session.defaultSession.setPermissionCheckHandler((w, p) => permitido.includes(p));
  protocol.handle('medio', servir);
  responder('leer', (q, ...p) => { if (!LEER.includes(q)) throw new Error('Lectura desconocida'); if (q === 'porDefecto') return siempre(); if (q === 'temas') return [...compartido.temas(), ...camaras.temas(), ...datos.temas(...p)]; if (q === 'medios') return compartido.conMedios(datos.medios()); return (propias[q] ?? datos[q])(...p); });
  const suya = c => propias.corregida(c.id) ? propias.canciones().find(x => x.id === c.id) ?? c : c;
  const CARPETAS = {
    lista: () => otras.lista(), nombrar: ({ id, nombre }) => otras.nombrar(id, nombre), apuntar: ({ id, ruta }) => otras.apuntar(id, ruta),
    async canciones(id) { const r = await otras.canciones(id); return { ...r, canciones: r.este ? propias.canciones().filter(c => !propias.deOtras(c.id)) : r.canciones.map(suya) }; },
    async elegir(ruta) { if (PRUEBA) return global.carpetaElegida ?? null; const r = await dialog.showOpenDialog(ventana, { title: 'Elegir carpeta', properties: ['openDirectory'], ...(ruta && fs.existsSync(ruta) ? { defaultPath: ruta } : {}) }); return r.canceled ? null : r.filePaths[0] ?? null; },
  };
  responder('carpeta', (o, x) => { if (!Object.hasOwn(CARPETAS, o)) throw new Error('Orden desconocida'); return CARPETAS[o](x); });
  responder('biblia', async (o, x) => {
    const F = { guardar: () => mias.guardar(x), nombrar: () => mias.nombrar(x), quitar: () => mias.quitar(String(x)), async mirar() { const r = PRUEBA ? { filePaths: global.biblias ?? [] } : await dialog.showOpenDialog(ventana, { title: 'Agregar una Biblia', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Biblias', extensions: EXT_BIBLIA }] }); return r.canceled || !r.filePaths.length ? null : mias.mirar(r.filePaths); } };
    if (!Object.hasOwn(F, o)) throw new Error('Orden desconocida'); return F[o]();
  });
  ipcMain.on('fin', (ev, a) => { if (Object.values(salidas).some(v => !v.isDestroyed() && v.webContents === ev.sender)) automatico.fin(a); });
  responder('estudio', (o, x) => { if (!Object.hasOwn(ESTUDIO, o)) throw new Error('Orden desconocida'); return ESTUDIO[o](x); });
  responder('camara', (o, x) => { if (!Object.hasOwn(CAMARAS, o)) throw new Error('Orden desconocida'); return CAMARAS[o](x); });
  responder('cancion', (o, x) => { if (o !== 'guardar' && o !== 'quitar') throw new Error('Orden desconocida'); return propias[o](x); });
  responder('orden', (o, d) => { motor.ejecutar(o, d); if (o === 'fondoDe' || o === 'fondoPrevia') { const e = motor.estado(), x = e.lista.find(y => y.clave === (o === 'fondoDe' ? d.clave : e.previa?.clave)); if (x?.keynonia?.repertorio) return nube.fondo(x.keynonia, d.fondo).then(r => r && refrescar([r.cancion])); } if (o === 'avanzar') { const p = opciones.leer(); p.avanzado.avanzar = !!d.si; opciones.guardar(p); repartir(); } });
  responder('opciones', o => {
    const antes = siempre(), eran = JSON.stringify(monitoresDe()); for (const c in SALIDAS) { const d = screen.getAllDisplays().find(x => x.id === o[c]?.monitor); if (d) o[c].monitorNombre = d.label ?? ''; }
    const r = opciones.guardar(o), ahora = siempre(); borrador = null; for (const t of ['cancion', 'biblia']) if (JSON.stringify(antes[t]) !== JSON.stringify(ahora[t])) motor.ejecutar('temaDeSiempre', { tipo: t, de: antes[t], a: ahora[t] });
    if (eran !== JSON.stringify(monitoresDe())) { escondidas.clear(); sincronizar(); } motor.ejecutar('avanzar', { si: r.avanzado.avanzar }); compartido.publicar(); return r;
  });
  responder('probar', o => { borrador = o ? revisar(o) : null; repartir(); });
  responder('lista', (o, x) => { if (!Object.hasOwn(LISTA, o) || o === 'solo') throw new Error('Orden desconocida'); return LISTA[o](x); });
  responder('keynonia', (o, x) => { if (!Object.hasOwn(KEYNONIA, o)) throw new Error('Orden desconocida'); const r = KEYNONIA[o](x); if (['editar', 'sinEditar', 'agrupar', 'crear', 'publicar'].includes(o)) Promise.resolve(r).catch(() => {}).then(repartir); return r; });
  responder('pantalla', (o, cual, id) => { if (o === 'encender') encender(cual, id); else if (o === 'mostrar') mostrarAMano(!!cual); else if (o === 'detras') { const p = opciones.leer(); p.alterna.detras = !!cual; opciones.guardar(p); repartir(); } else if (o === 'windows') return shell.openExternal('ms-settings:display'); else if (o === 'apagar' && Object.hasOwn(SALIDAS, cual)) { elegirMonitor(cual, null); sincronizar(); } });
  const monitoresDe = () => { const p = opciones.leer(); return Object.keys(SALIDAS).map(c => [p[c].monitor, p[c].alfa, p[c].posicion]); };
  responder('fondo', async (o, x) => { const F = { lista: async otra => catalogo.listar({ org: (await nube.laOrg()).id, otra: !!otra }), mios: () => compartido.misFondos().map(m => ({ ...m, catalogo: catalogo.deHuella(m.huella) })), descargar: async id => { const h = await catalogo.descargar(String(id)); compartido.llego(); return h; }, cuantos: l => compartido.quitados.cuantos(l), quitar: d => { if (!Array.isArray(d?.cuales)) throw new Error('Falta qué quitar'); return compartido.quitados.quitar(d.de, d.cuales); }, volver: d => compartido.quitados.volver(d.de, Array.isArray(d.cuales) ? d.cuales.map(String) : null), cancelar: id => catalogo.cancelar(String(id)), imagenes: con => con ? compartido.todasImagenes(datos.medios()) : compartido.misImagenes(), agregarImagen: async d => { const r = await compartido.fondos.imagenes.agregar({ nombre: String(d.nombre), ruta: d.ruta ? String(d.ruta) : null, datos: d.datos, foto: d.foto }); compartido.quitados.olvidar('imagen', r.huella); return r; }, nombrarImagen: d => { const t = String(d.titulo ?? '').trim().slice(0, 120); if (!t) throw new Error('Escribe un nombre'); compartido.fondos.titular(String(d.huella), t); }, quitarImagen: h => compartido.fondos.imagenes.quitar(String(h)) }; if (!Object.hasOwn(F, o)) throw new Error('Orden desconocida'); return F[o](x); });
  responder('presentacion', async (o, x) => {
    const p = presentaciones, F = { segundos: ({ id, clave, segundos }) => { const s = cada(segundos); if (segundos !== null && !s) throw new Error('Escribe entre 1 y 3600 segundos'); if (id && p.hay(id)) p.guardar({ id, segundos: s }); motor.ejecutar('segundos', { clave, presentacion: id, segundos: s }); return s; }, lista: p.lista, una: p.una, crear: p.crear, quitar: p.quitar, duplicar: p.duplicar, item: p.item, agregarFoto: d => p.agregarFoto({ nombre: String(d.nombre), ruta: d.ruta ? String(d.ruta) : null, datos: d.datos, foto: d.foto, duracion: d.duracion }), guardar: d => { const r = p.guardar(d); if (r.slides.length) motor.ejecutar('presentacion', { item: p.item(r.id) }); return r; },
      deImagen: async h => { const m = compartido.misImagenes().find(y => y.huella === h); if (!m) throw new Error('Esa imagen ya no está'); return p.agregarFoto({ nombre: (m.titulo || 'Foto').replace(/[\\/:]/g, ' ') + path.extname(m.archivo), ruta: m.archivo, foto: await compartido.fondos.foto(h) }); } };
    if (!Object.hasOwn(F, o)) throw new Error('Orden desconocida'); return F[o](x);
  });
  responder('equipo', (o, x) => { const F = { guardar: () => compartido.guardarArchivo(), mirar: () => compartido.mirarArchivo(), abrir: () => compartido.abrirArchivo(), reintentar: () => compartido.reintentar(), visto: () => compartido.visto() }; if (!Object.hasOwn(F, o)) throw new Error('Orden desconocida'); return F[o](x); });
  responder('ableton', async notas => {
    const o = opciones.leer(), r = await dialog.showSaveDialog(ventana, { title: 'Exportar para Ableton Live', defaultPath: path.join(carpeta, 'Proyectero MIDI.als'), filters: [{ name: 'Proyecto de Ableton Live', extensions: ['als'] }] }); if (r.canceled || !r.filePath) return null;
    fs.writeFileSync(r.filePath, require('./mando/ableton.cjs').generar({ notas: revisar({ ...o, midi: { ...o.midi, notas } }).midi.notas, lista: motor.estado().lista.map(x => x.titulo) })); return path.basename(r.filePath);
  });
  ponerActualizador(); responder('actualizar', (o, x) => { if (!Object.hasOwn(ACTUALIZAR, o)) throw new Error('Orden desconocida'); return ACTUALIZAR[o](x); });
  responder('control', (o, id, x) => { if (!Object.hasOwn(CONTROL, o)) throw new Error('Orden desconocida'); return CONTROL[o](id, x); });
  responder('inicio', () => vista());
  ventana = new BrowserWindow({ width: 1440, height: 860, minWidth: 1100, minHeight: 680, show: !OCULTA, backgroundColor: '#1b1c1e', autoHideMenuBar: true, title: 'Proyectero', webPreferences: { offscreen: OCULTA, preload: path.join(__dirname, 'preload.cjs') } });
  ventana.webContents.on('will-navigate', e => e.preventDefault()); ventana.removeMenu(); ventana.loadFile('pantalla/index.html');
  let quieta = null; for (const q of ['move', 'resize', 'restore']) ventana.on(q, () => { clearTimeout(quieta); quieta = setTimeout(() => { if (ventana) for (const n in salidas) if (salidas[n].lista) ordenar(n); }, 150); });
  if (app.isPackaged && ajustes.version !== app.getVersion()) { const antes = ajustes.version; ajustes.version = app.getVersion(); try { guardarAjustes(); } catch { /* se avisará de nuevo */ } if (antes) ventana.webContents.once('did-finish-load', () => setTimeout(() => mandar(ventana, 'aviso', 'Proyectero actualizado a la versión ' + app.getVersion()), 2500)); }
  ventana.on('session-end', () => { apagandoPC = true; });
  let cerrando = false;
  ventana.on('close', async ev => { if (cerrando || PRUEBA) return; ev.preventDefault(); if (await seguro()) { cerrando = true; apagar(); ventana.close(); } else porInstalar = null; });
  ventana.on('closed', () => { ventana = null; if (estudio) estudio.close(); apagar(); app.quit(); });
  setInterval(() => { const o = opciones.leer(), p = o.publico.alertas.quitar, a = o.alterna.alertas.quitar, m = o.alterna.monitor === null ? p : p && a && Math.max(p, a); if (m) for (const x of motor.estado().alertas.guarderia) if (Date.now() - x.desde >= m * 1000) motor.ejecutar('quitarAlerta', { id: x.id }); }, 1000);
  for (const x of ['display-removed', 'display-added', 'display-metrics-changed']) screen.on(x, () => sincronizar());
  if (!PRUEBA && opciones.leer().avanzado.encender) mostrar(true);
  if (PRUEBA) global.cuentaFalsa = cuenta;
  if (false) ({ cuenta, app, ventana, motor, encender: id => encender('publico', id), encenderEn: encender, monitores, salida: () => salidas.publico, salidas, opciones, compartido, ajustes, repartir, mostrar, elegirMonitor, sincronizar, estaMostrando: () => mostrando, servir, datos, seguidor, camaras, celulares, control, abrirEstudio, alAviso, estudio: () => estudio });
});
const caidas = new Map();
app.on('render-process-gone', (e, w, d) => { if (d.reason === 'clean-exit' || w.isDestroyed()) return; console.error('Se cayó una ventana:', d.reason, d.exitCode); const l = (caidas.get(w.id) ?? []).filter(x => Date.now() - x < 60000); l.push(Date.now()); caidas.set(w.id, l); if (l.length <= 5) setTimeout(() => { if (!w.isDestroyed()) w.reload(); }, 150 * l.length); });
let actual = null, porInstalar = null; 
function ponerActualizador() {
  const { crearActualizador } = require('./propio/actualizar.cjs'); if (!PRUEBA && !app.isPackaged) return;
  actual = crearActualizador({ version: app.getVersion(), carpeta: path.join(app.getPath('userData'), 'actualizacion'), local: PRUEBA ? null : path.join(app.getPath('desktop'), 'Proyectero-instalador'), alCambiar: x => mandar(ventana, 'actualizar', x), ...(PRUEBA ? global.actualizarFalso ?? { pedir: async () => { throw new Error('sin red'); } } : {}) }); actual.limpiar(); if (!PRUEBA) setTimeout(() => actual.buscar(), 8000).unref();
}
const ACTUALIZAR = {
  estado: () => ({ version: app.getVersion(), ...actual?.estado() }), buscar: async () => actual ? await actual.buscar() : ACTUALIZAR.estado(), bajar: async () => { await actual?.bajar(); return ACTUALIZAR.estado(); },
  instalar({ si = false } = {}) { const exe = actual?.listo(); if (!exe) throw new Error('La actualización todavía no está lista'); if (mostrando && !si) return { pantallas: true }; porInstalar = exe; setTimeout(() => ventana?.close(), 50); return { sigue: true }; },
};
let apagandoPC = false; app.on('quit', () => { actual?.cerrar(); if (!porInstalar || apagandoPC) return; const { instalar } = require('./propio/actualizar.cjs'); PRUEBA ? global.instalado?.(porInstalar) : instalar(porInstalar); });
app.on('window-all-closed', () => { control?.cerrar(); celulares?.cerrar(); compartido?.cerrar(); datos?.cerrar(); otras?.cerrar(); app.quit(); });

module.exports = { motor, mostrar, sola: () => !compartido?.guardaLista(), estado: () => ({ mostrando, hay: Object.keys(salidas).length }) };
},
"datos/easyworship.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { crearLector } = require('./copia.cjs');
const { crearBiblias, sinTilde } = require('./biblia.cjs');
const { diapositivas, leerRtf, textoDe } = require('./rtf.cjs');

const TIPO = { 1: 'video', 2: 'imagen', 3: 'camara', 4: 'dvd', 5: 'audio' };
const PROPORCION = { 0: 'auto', 1: 'estirar', 2: 'mantener', 3: 'zoom' };
const TEMA = { 12: 'presentacion', 13: 'cancion', 14: 'biblia' };
const CARPETA = { '<videos>': 'Videos', '<images>': 'Images', '<audio>': 'Audio' };

function abrirPerfil({ perfil, biblias, mias = null, cache, opciones = path.join(process.env.APPDATA || '', 'Softouch/Easyworship.v8/Settings/UserSettings.ini') }) {
  const L = crearLector(cache), D = n => path.join(perfil, 'v6.1/Databases/Data', n + '.db');
  const orden = (a, b) => a.titulo.localeCompare(b.titulo, 'es', { sensitivity: 'base', numeric: true });

  let minis = null;
  function miniatura(uid) {
    if (!minis) {
      minis = new Map();
      for (const c of ['Thumbnails', 'Posterframes']) {
        const d = path.join(perfil, 'v6.1/Datacache', c);
        try { for (const f of fs.readdirSync(d)) if (/\.(jpe?g|png)$/i.test(f)) minis.set(f.split('.')[0].toUpperCase(), path.join(d, f)); } catch { /* sin miniaturas */ }
      }
    }
    return uid ? minis.get(uid.toUpperCase()) ?? null : null;
  }

  let porHuella = null;
  function archivoPorHuella(h) {
    if (!h) return null;
    if (!porHuella) {
      porHuella = new Map(); const propia = path.join(cache, 'fondos'), notas = path.join(cache, 'huellas.json');
      fs.mkdirSync(propia, { recursive: true });
      let vistas = {}; try { vistas = JSON.parse(fs.readFileSync(notas, 'utf8')); } catch { /* primera vez */ }
      const temp = path.join(perfil, 'v6.1/Datacache/temp'); let temporales = [];
      try { temporales = fs.readdirSync(temp, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => path.join(temp, d.name)); } catch { /* no hay */ }
      const nuevas = {};
      for (const d of [propia, path.join(perfil, 'Resources/SharedMedia'), path.join(perfil, 'Resources/Themes'), ...temporales]) {
        let fs2 = []; try { fs2 = fs.readdirSync(d); } catch { continue; }
        for (const f of fs2) {
          const a = path.join(d, f), e = fs.statSync(a); if (!e.isFile()) continue;
          const k = a + '|' + e.size + '|' + e.mtimeMs, x = nuevas[k] = vistas[k] ?? crypto.createHash('sha256').update(fs.readFileSync(a)).digest('hex');
          if (porHuella.has(x)) continue;
          let final = a; if (temporales.includes(d)) { final = path.join(propia, x.slice(0, 16) + path.extname(f).toLowerCase()); if (!fs.existsSync(final)) fs.copyFileSync(a, final); }
          porHuella.set(x, final);
        }
      }
      fs.writeFileSync(notas, JSON.stringify(nuevas));
    }
    return porHuella.get(h) ?? null;
  }
  function miniaturaDe(id, tamano = 384) {
    try { return L.filas(path.join(perfil, 'v6.1/Datacache/Thumbnails/media.thumb.2.db'), 'select thumbnail t from thumbnails where item_id = ? and thumbnail is not null order by abs(thumbnail_size - ?) limit 1', id, tamano)[0]?.t ?? null; } catch { return null; }
  }

  const carpetas = () => Object.values(CARPETA).map(c => { try { return fs.statSync(path.join(perfil, 'Resources', c)).mtimeMs; } catch { return ''; } }).join('|');
  function guardado(leer, ...bases) { let k = null, v; return () => { const n = bases.map(b => L.huella(D(b))).join('/') + '/' + carpetas(); if (n !== k) { v = leer(); k = n; } return v.map(x => ({ ...x, ...(x.fondo ? { fondo: { ...x.fondo } } : {}) })); }; }
  const medios = guardado(leerMedios, 'Media'), temas = guardado(leerTemas, 'Themes', 'PresentationLayouts', 'Media');
  function leerMedios() {
    return L.filas(D('Media'), 'select rowid,* from media').map(m => ({
      id: m.rowid, uid: m.media_uid, huella: m.file_hash, tipo: TIPO[m.media_type] ?? 'otro', titulo: m.title || m.filename || '', autor: m.author || '',
      archivo: CARPETA[m.path] ? path.join(perfil, 'Resources', CARPETA[m.path], m.folder || '', m.filename) : m.path && m.filename ? path.join(m.path, m.filename) : null,
      mini: miniatura(m.media_uid), proporcion: PROPORCION[m.aspect_type] ?? 'auto', ancho: m.width, alto: m.height,
      segundos: m.duration ? Number(m.duration) / 1e7 : null, inicio: m.start_pos > 0 ? Number(m.start_pos) / 1e7 : null, fin: m.end_pos > 0 ? Number(m.end_pos) / 1e7 : null,
      volumen: m.volume ?? 100, mudo: !!m.mute, uso: ['auto', 'fondo', 'frente'][m.usage_type] ?? 'auto', repetir: m.repeating_type ?? 0,
    })).sort(orden);
  }
  const camaras = () => L.filas(D('Media'), 'select media_id,device_name,device_uid,frame_rate,input_port from feed_pc');

  let porUid = null, firma = '';
  function mediosPorUid() {
    const f = fs.statSync(D('Media')).mtimeMs + ''; if (f !== firma) { porUid = new Map(); for (const m of medios()) { porUid.set(m.uid, m); if (m.huella && !porUid.has(m.huella)) porUid.set(m.huella, m); } firma = f; }
    return porUid;
  }
  const colorDe = n => '#' + [n & 255, (n >> 8) & 255, (n >> 16) & 255].map(x => x.toString(16).padStart(2, '0')).join('');

  function enCarpeta(r) {
    const x = /^(<\w+>)(.+)$/.exec(r || ''); if (!x || !CARPETA[x[1]]) return null;
    const a = path.join(perfil, 'Resources', CARPETA[x[1]], x[2]); return fs.existsSync(a) ? a : null;
  }

  function fondoDe(slide) {
    const e = L.filas(D('PresentationLayouts'), `select r.resource_uid uid, r.resource_type tipo, r.title titulo, c.color, cb.color colorAtras, f.file_hash huella, v.original_filename original
      from element e left join resource r on r.rowid = e.foreground_resource_id
      left join resource_video v on v.resource_id = r.rowid left join resource_image i on i.resource_id = r.rowid left join file f on f.rowid = coalesce(v.file_id, i.file_id)
      left join resource_color c on c.resource_id = r.rowid left join resource_color cb on cb.resource_id = e.background_resource_id
      where e.slide_id = ? and e.element_uid = 'BACKGROUND'`, slide)[0];
    if (!e) return { tipo: 'nada' };
    if (e.color != null) return { tipo: 'color', color: colorDe(e.color) };
    if (e.uid && (e.tipo === 1 || e.tipo === 2)) {
      const b = mediosPorUid(), hay = x => x?.archivo && fs.existsSync(x.archivo);
      const m = [b.get(e.uid), b.get(e.huella)].find(hay), archivo = m?.archivo ?? archivoPorHuella(e.huella) ?? enCarpeta(e.original);
      return { tipo: e.tipo === 1 ? 'video' : 'imagen', uid: e.uid, titulo: e.titulo, archivo, medio: m?.id ?? null, mini: m?.mini ?? miniatura(e.uid) ?? (e.tipo === 2 ? archivo : null), proporcion: m?.proporcion ?? 'auto' };
    }
    return e.colorAtras != null ? { tipo: 'color', color: colorDe(e.colorAtras) } : { tipo: 'nada' };
  }
  function leerTemas() {
    const m = new Map(L.filas(D('PresentationLayouts'), "select presentation_id p, rowid s from slide where slide_uid = 'MASTER'").map(x => [x.p, x.s]));
    return L.filas(D('Themes'), 'select rowid id, title, author, presentation_type t, presentation_id p from file_item')
      .map(t => ({ id: t.id, presentacion: t.p, clase: TEMA[t.t] ?? 'otro', titulo: t.title, autor: t.author || '', fondo: m.has(t.p) ? fondoDe(m.get(t.p)) : { tipo: 'nada' } })).sort(orden);
  }

  function canciones() {
    const w = new Map(L.filas(D('SongWords'), 'select song_id, words from word').map(x => [x.song_id, x.words]));
    return L.filas(D('Songs'), 'select rowid,* from song').map(c => ({
      id: c.rowid, titulo: (c.title || '').trim(), autor: c.author || '', derechos: c.copyright || '', administrador: c.administrator || '', notas: c.description || '',
      etiquetas: c.tags || '', numero: c.reference_number || '', presentacion: c.presentation_id,
      buscar: sinTilde([c.title, c.author, diapositivas(w.get(c.rowid)).flatMap(d => d.lineas).join(' ')].join(' ')),
    })).sort(orden);
  }
  function cancion(id) {
    const c = L.filas(D('Songs'), 'select rowid,* from song where rowid = ?', id)[0]; if (!c) return null;
    const w = L.filas(D('SongWords'), 'select words from word where song_id = ?', id)[0];
    const ss = L.filas(D('PresentationLayouts'), "select rowid id, theme_id, slide_uid from slide where presentation_id = ? and slide_uid <> 'MASTER' order by order_index", c.presentation_id);
    let d = w ? diapositivas(w.words) : [], origen = 'letra';
    if (!d.length && ss.length) {
      origen = 'diapositivas';
      d = ss.map(s => L.filas(D('PresentationLayouts'), "select r.rtf from element e join resource_text r on r.resource_id = e.foreground_resource_id where e.slide_id = ? and e.element_uid = 'CONTENT_SONG'", s.id)[0])
        .map(r => ({ etiqueta: null, lineas: r ? leerRtf(r.rtf).map(textoDe) : [] })).filter(x => x.lineas.some(l => l.trim()));
    }
    return { id, titulo: (c.title || '').trim(), autor: c.author || '', derechos: c.copyright || '', administrador: c.administrator || '', numero: c.reference_number || '', origen, temaPresentacion: ss[0]?.theme_id ?? null, fondo: ss[0] ? fondoTema(ss[0].theme_id) : null, diapositivas: d };
  }
  function fondoTema(p) {
    if (!p) return null;
    const s = L.filas(D('PresentationLayouts'), "select rowid id from slide where presentation_id = ? and slide_uid = 'MASTER'", p)[0];
    return s ? fondoDe(s.id) : null;
  }
  function porDefecto() {
    const o = {}; for (const f of L.filas(path.join(perfil, 'v6.1/Options/Default.ewo/Data/Live.Settings.db'), 'select g.group_name g, p.key k, p.value v from presentation_property_global p join presentation_property_group_global g on g.rowid = p.group_id')) o[f.g + '.' + f.k] = f.v;
    const m = medios().find(x => x.id === +o['Default_Logo_BK.ID']), de = k => temas().find(x => x.id === +o[k + '.ID'])?.fondo ?? { tipo: 'nada' };
    return { logo: m ? { tipo: m.tipo, archivo: m.archivo, medio: m.id, proporcion: m.proporcion } : { tipo: 'nada' }, biblia: de('Default_Scripture_BK'), cancion: de('Default_Song_BK') };
  }
  function etiquetas() {
    let t; try { t = fs.readFileSync(opciones, 'utf8'); } catch { return []; }
    const parte = n => (new RegExp('^\\[' + n + '\\]([^\\[]*)', 'm').exec(t)?.[1] ?? '').split(/\r?\n/).filter(l => /^\d+=/.test(l)).map(l => l.replace(/^\d+=/, ''));
    const color = n => +n ? '#' + ((+n) & 0xffffff).toString(16).padStart(6, '0') : null, oscuro = parte('Label_Info_Dark');
    return parte('Label_Info').map((l, i) => { const c = l.split(','), o = (oscuro[i] ?? c[1] + ',' + c[2]).split(','); return { nombre: c[0].toLowerCase(), fondo: color(o[0]), letra: color(o[1]) }; });
  }
  const colecciones = () => L.filas(D('Collections'), 'select rowid id, parent_id padre, name nombre from collection');
  const hay = () => fs.existsSync(perfil), si = (f, vacio) => (...p) => hay() ? f(...p) : vacio, B = crearBiblias(L, biblias, mias), nada = { tipo: 'nada' };
  return { ...B, hay, canciones: si(canciones, []), cancion: si(cancion, null), medios: si(medios, []), miniaturaDe, porDefecto: si(porDefecto, { logo: nada, biblia: nada, cancion: nada }), etiquetas, camaras: si(camaras, []), temas: si(temas, []), colecciones: si(colecciones, []), cerrar: L.cerrar };
}

const PERFIL = process.env.PROYECTERO_SIN_EW ? 'C:/no-existe' : 'C:/Users/Public/Documents/Softouch/Easyworship/Default';
const BIBLIAS = process.env.PROYECTERO_SIN_EW ? 'C:/no-existe' : 'C:/ProgramData/Softouch/Easyworship.v8/Plugins/Bibles';
module.exports = { abrirPerfil, PERFIL, BIBLIAS };

},
"datos/copia.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

function huella(archivo) {
  return ['', '-wal'].map(s => {
    try { const e = fs.statSync(archivo + s); return e.size + ':' + e.mtimeMs; } catch { return ''; }
  }).join('|');
}

function crearLector(carpetaCache) {
  fs.mkdirSync(carpetaCache, { recursive: true });
  const abiertas = new Map();
  function base(original) {
    const h = huella(original);
    if (h === '|') throw new Error('No existe la base: ' + original);
    const previa = abiertas.get(original);
    if (previa && previa.h === h) return previa.db;
    if (previa) previa.db.close();
    const id = crypto.createHash('sha1').update(original.toLowerCase()).digest('hex').slice(0, 12);
    const destino = path.join(carpetaCache, id + '.db');
    for (const s of ['', '-wal', '-shm']) fs.rmSync(destino + s, { force: true });
    fs.copyFileSync(original, destino);
    if (fs.existsSync(original + '-wal')) fs.copyFileSync(original + '-wal', destino + '-wal');
    const db = new DatabaseSync(destino);
    abiertas.set(original, { h, db });
    return db;
  }
  function filas(original, sql, ...p) {
    const c = base(original).prepare(sql); c.setReadBigInts(true);
    return c.all(...p).map(f => {
      for (const k in f) if (typeof f[k] === 'bigint' && f[k] <= 9007199254740991n && f[k] >= -9007199254740991n) f[k] = Number(f[k]);
      return f;
    });
  }
  function cerrar() { for (const { db } of abiertas.values()) db.close(); abiertas.clear(); }
  return { filas, cerrar, huella };
}
module.exports = { crearLector };

},
"datos/biblia.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const sinTilde = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const FUERA = c => /^en/i.test(c.lang_code ?? '') || c.abbrev_name === 'RVA', NUEVAS = { NBLH: { sigla: 'NBLA', nombre: 'Nueva Biblia de las Américas' } };
function crearBiblias(lector, carpeta, mias = null, prueba = null) {
  const cache = new Map(), mia = id => !!mias?.es(id);
  const versiones = () => [...(fs.existsSync(carpeta) ? fs.readdirSync(carpeta) : []).filter(f => /\.ewb$/i.test(f)).flatMap(f => {
    const c = lector.filas(path.join(carpeta, f), 'select name, abbrev_name, lang_code from header')[0];
    return FUERA(c) ? [] : [{ id: f.replace(/\.ewb$/i, ''), sigla: c.abbrev_name, nombre: c.name, idioma: c.lang_code, ...NUEVAS[c.abbrev_name] }];
  }), ...(mias?.lista() ?? [])];
  const archivo = prueba?.archivo ?? (id => { if (!/^[\w-]+$/.test(id)) throw new Error('Versión no válida'); return path.join(carpeta, id + '.ewb'); });
  const libros = id => mia(id) ? mias.libros(id) : lector.filas(archivo(id), 'select rowid n, name, abbrev_name, alt_name, book_info from books order by rowid')
    .map(l => ({ n: l.n, nombre: l.name, sigla: l.abbrev_name, otro: l.alt_name, capitulos: [...l.book_info].slice(1) }));
  function libro(id, n) {
    if (mia(id)) return mias.libro(id, n);
    const k = id + '/' + n; if (cache.has(k)) return cache.get(k);
    const f = lector.filas(archivo(id), 'select b.verse_info v, s.stream s from books b join streams s on s.rowid = b.rowid where b.rowid = ?', n)[0];
    if (!f) throw new Error('No existe ese libro');
    const t = zlib.inflateSync(f.s).toString('utf8'), v = Buffer.from(f.v), r = [];
    for (let i = 0; i + 8 <= v.length; i += 8) {
      const a = v.readUInt32LE(i), b = v.readUInt32LE(i + 4), p = 2 + (a >>> 10);
      r.push({ libro: (b >>> 18) & 127, capitulo: (b >>> 10) & 255, versiculo: (b >>> 2) & 255, texto: t.slice(p, p + (a & 1023)).trim() });
    }
    cache.set(k, r); return r;
  }
  const capitulos = (id, n) => [...new Set(libro(id, n).map(v => v.capitulo))];
  function interpretar(id, escrito) {
    const m = /^\s*((?:[1-3]\s*)?[^\d:.,;]+?)\.?\s*(?:(\d+)\s*(?:[:.,\s]\s*(\d+)\s*(?:-\s*(\d+))?)?)?\s*$/.exec(escrito || '');
    if (!m) return null;
    const limpio = s => sinTilde(s || '').replace(/[\s.]/g, ''), b = limpio(m[1]), ls = libros(id);
    const l = ls.find(x => [x.sigla, x.nombre, x.otro].some(y => limpio(y) === b)) || ls.find(x => [x.nombre, x.otro].some(y => limpio(y).startsWith(b)));
    if (!l) return null;
    return { libro: l.n, nombre: l.nombre, capitulo: +(m[2] || 1), desde: m[3] ? +m[3] : null, hasta: m[4] ? +m[4] : m[3] ? +m[3] : null };
  }
  function pasaje(id, escrito) {
    const r = interpretar(id, escrito); if (!r) return null;
    return { ...r, versiculos: libro(id, r.libro).filter(v => v.capitulo === r.capitulo && (r.desde === null || (v.versiculo >= r.desde && v.versiculo <= r.hasta))) };
  }
  function buscar(id, palabras, limite = 200) {
    const ps = sinTilde(palabras).split(/\s+/).filter(Boolean), s = []; if (!ps.length) return s;
    for (const l of libros(id)) for (const v of libro(id, l.n)) {
      const t = sinTilde(v.texto); if (ps.every(p => t.includes(p))) { s.push({ ...v, nombre: l.nombre }); if (s.length >= limite) return s; }
    }
    return s;
  }
  return { versiones, libros, libro, capitulos, interpretar, pasaje, buscar };
}
const alDia = x => { if (x?.tipo !== 'biblia') return x; const v = s => typeof s === 'string' ? s.replace(/\(NBLH\)/g, '(NBLA)') : s; for (const o of [x, ...(x.diapositivas ?? [])]) for (const k of ['titulo', 'referencia', 'refCorta', 'pasaje', 'pasajeCorto']) if (o?.[k]) o[k] = v(o[k]); return x; };
module.exports = { crearBiblias, sinTilde, alDia };

},
"datos/rtf.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const OCULTOS = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'generator', 'pict', 'listtable', 'listoverridetable']);
const cp1252 = new TextDecoder('windows-1252');

function leerRtf(rtf) {
  if (rtf instanceof Uint8Array) rtf = Buffer.from(rtf).toString('latin1');
  rtf = String(rtf ?? '');
  const parrafos = [], fuentes = {}, colores = [];
  let est = { oculto: false, tabla: '', uc: 1, f: null, fs: null, real: null, b: false, i: false, u: false, cf: 0, al: null, marca: false };
  const pila = []; let par = nuevo(), saltar = 0, inicioGrupo = false, nombre = '', idF = null, col = {};
  function nuevo() { return { trozos: [], corte: false, alineacion: null }; }
  function texto(t) {
    if (est.tabla === 'fonttbl') { nombre += t; if (nombre.includes(';')) { if (idF !== null) fuentes[idF] = nombre.replace(/;.*/s, '').trim(); nombre = ''; } return; }
    if (est.tabla === 'colortbl') { if (t.includes(';')) { colores.push('r' in col ? '#' + [col.r, col.g, col.b].map(x => (x || 0).toString(16).padStart(2, '0')).join('') : null); col = {}; } return; }
    if (est.oculto) return;
    const u = par.trozos[par.trozos.length - 1];
    const e = { f: est.f, tam: est.real ?? (est.fs ? est.fs / 2 : null), b: est.b, i: est.i, u: est.u, cf: est.cf };
    if (u && ['f', 'tam', 'b', 'i', 'u', 'cf'].every(k => u[k] === e[k])) u.t += t; else par.trozos.push({ t, ...e });
  }
  function cerrarPar() { par.corte = est.marca; par.alineacion = est.al; parrafos.push(par); par = nuevo(); }
  const re = /\\([a-zA-Z]+)(-?\d+)? ?|\\'([0-9a-fA-F]{2})|\\([^a-zA-Z])|([{}])|([\r\n]+)|([^\\{}\r\n]+)/g;
  let m, destino = false;
  while ((m = re.exec(rtf))) {
    const [, pal, num, hex, sim, llave, , plano] = m;
    if (llave === '{') { pila.push({ ...est }); inicioGrupo = true; destino = false; continue; }
    if (llave === '}') { if (pila.length) { const marca = est.marca, al = est.al; est = pila.pop(); void marca; void al; } saltar = 0; continue; }
    if (sim) {
      if (sim === '*') { destino = true; continue; }
      if (sim === '~') texto('\u00a0'); else if ('\\{}'.includes(sim)) texto(sim); else if (sim === '_') texto('-');
      inicioGrupo = false; continue;
    }
    if (hex) { if (saltar) { saltar--; continue; } texto(cp1252.decode(Uint8Array.of(parseInt(hex, 16)))); continue; }
    if (plano) { let t = plano; if (saltar) { const n = Math.min(saltar, t.length); t = t.slice(n); saltar -= n; } if (t) texto(t); inicioGrupo = false; continue; }
    if (!pal) continue;
    const n = num === undefined ? null : +num;
    if (destino) { destino = false; est.oculto = true; if (pal === 'sdfsreal') { const r = /^\s*([\d.]+)/.exec(rtf.slice(re.lastIndex)); if (r && pila.length) pila[pila.length - 1].real = +r[1]; } continue; }
    if (inicioGrupo && OCULTOS.has(pal)) { est.oculto = true; est.tabla = pal; inicioGrupo = false; continue; }
    inicioGrupo = false;
    switch (pal) {
      case 'par': if (!est.oculto) cerrarPar(); break;
      case 'line': texto('\n'); break;
      case 'tab': texto('\t'); break;
      case 'u': texto(String.fromCharCode(n < 0 ? n + 65536 : n)); saltar = est.uc; break;
      case 'uc': est.uc = n; break;
      case 'pard': est.marca = false; est.al = null; break;
      case 'sdslidemarker': est.marca = true; break;
      case 'plain': Object.assign(est, { b: false, i: false, u: false, cf: 0, real: null, fs: null, f: null }); break;
      case 'f': if (est.tabla === 'fonttbl') idF = n; else est.f = n; break;
      case 'fs': est.fs = n; est.real = null; break;
      case 'b': est.b = n !== 0; break;
      case 'i': est.i = n !== 0; break;
      case 'ul': est.u = n !== 0; break;
      case 'ulnone': est.u = false; break;
      case 'cf': est.cf = n || 0; break;
      case 'red': col.r = n; break; case 'green': col.g = n; break; case 'blue': col.b = n; break;
      case 'ql': est.al = 'izquierda'; break; case 'qc': est.al = 'centro'; break;
      case 'qr': est.al = 'derecha'; break; case 'qj': est.al = 'justificado'; break;
    }
  }
  if (par.trozos.length) cerrarPar();
  for (const p of parrafos) for (const t of p.trozos) { t.fuente = fuentes[t.f] ?? null; t.color = colores[t.cf] ?? null; }
  return parrafos;
}
const textoDe = p => p.trozos.map(t => t.t).join('');

const { Letra: { armar, aTexto, deTexto } } = require('./letra.js');
function diapositivas(rtf) {
  const salida = []; let act = [];
  const fin = () => { if (act.some(l => l.trim())) salida.push(armar(act)); act = []; };
  for (const p of leerRtf(rtf)) {
    if (p.corte) { fin(); const t = textoDe(p); if (t.trim()) act.push(t); continue; }
    const t = textoDe(p);
    if (!t.trim()) { fin(); continue; }
    act.push(...t.split('\n'));
  }
  fin(); return salida;
}
module.exports = { leerRtf, textoDe, diapositivas, aTexto, deTexto };

},
"datos/letra.js": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
(g => {
  const ETIQUETA = /^\s*(verse|verso|chorus|coro|bridge|puente|pre-?chorus|pre-?coro|intro|ending|final|tag|slide|interlude|interludio|outro|instrumental|estrofa|title|blank|end|introduction|misc|repetir|vamp|refrain|solo|post-?\s?(?:chorus|coro)|pre coro|baj[ea] intensidad)\s*(\d+)?\s*(\(.*\))?\s*:?\s*$/i;
  const armar = lineas => { const e = ETIQUETA.test(lineas[0]) ? lineas[0].trim() : null; return { etiqueta: e, lineas: e ? lineas.slice(1) : lineas.slice() }; };
  const aTexto = ds => ds.map(d => [...(d.etiqueta ? [d.etiqueta] : []), ...d.lineas.map(l => l.trim() ? l : '_')].join('\n')).join('\n\n');
  function deTexto(t) {
    const s = []; let act = []; const fin = () => { if (act.length) s.push(armar(act)); act = []; };
    for (const l of String(t ?? '').replace(/\r\n?/g, '\n').split('\n')) l.trim() ? act.push(l.trim() === '_' ? '' : l) : fin();
    fin(); return s;
  }
  function repartir(d, n) {
    const g = []; if (n) { const l = d.lineas.filter(x => x.trim()); for (let i = 0; i < l.length; i += n) g.push(l.slice(i, i + n)); }
    else { let a = []; for (const l of [...d.lineas, '']) { if (l.trim()) a.push(l); else if (a.length) { g.push(a); a = []; } } }
    return g.length ? g.map((lineas, i) => ({ etiqueta: i ? null : d.etiqueta, lineas })) : [{ etiqueta: d.etiqueta, lineas: [...d.lineas] }];
  }
  g.Letra = { ETIQUETA, armar, aTexto, deTexto, repartir };
})(typeof module === 'object' ? module.exports = {} : globalThis);

},
"datos/biblias-propias.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const EXT = ['ewb', 'xml', 'osis', 'usfm', 'sfm', 'sqlite3', 'csv', 'tsv', 'txt'], TOPE = 150e6;
const llano = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const LIBROS = `Génesis|Gn|Genesis|GEN|Gen
Éxodo|Éx|Exodus|EXO|Exod
Levítico|Lv|Leviticus|LEV|Lev
Números|Nm|Numbers|NUM|Num
Deuteronomio|Dt|Deuteronomy|DEU|Deut
Josué|Jos|Joshua|JOS|Josh
Jueces|Jue|Judges|JDG|Judg
Rut|Rt|Ruth|RUT|Ruth
1 Samuel|1 S|1 Samuel|1SA|1Sam
2 Samuel|2 S|2 Samuel|2SA|2Sam
1 Reyes|1 R|1 Kings|1KI|1Kgs
2 Reyes|2 R|2 Kings|2KI|2Kgs
1 Crónicas|1 Cr|1 Chronicles|1CH|1Chr
2 Crónicas|2 Cr|2 Chronicles|2CH|2Chr
Esdras|Esd|Ezra|EZR|Ezra
Nehemías|Neh|Nehemiah|NEH|Neh
Ester|Est|Esther|EST|Esth
Job|Job|Job|JOB|Job
Salmos|Sal|Psalm|PSA|Ps
Proverbios|Pr|Proverbs|PRO|Prov
Eclesiastés|Ec|Ecclesiastes|ECC|Eccl
Cantares|Cnt|Song of Solomon|SNG|Song
Isaías|Is|Isaiah|ISA|Isa
Jeremías|Jer|Jeremiah|JER|Jer
Lamentaciones|Lm|Lamentations|LAM|Lam
Ezequiel|Ez|Ezekiel|EZK|Ezek
Daniel|Dn|Daniel|DAN|Dan
Oseas|Os|Hosea|HOS|Hos
Joel|Jl|Joel|JOL|Joel
Amós|Am|Amos|AMO|Amos
Abdías|Abd|Obadiah|OBA|Obad
Jonás|Jon|Jonah|JON|Jonah
Miqueas|Mi|Micah|MIC|Mic
Nahúm|Nah|Nahum|NAM|Nah
Habacuc|Hab|Habakkuk|HAB|Hab
Sofonías|Sof|Zephaniah|ZEP|Zeph
Hageo|Hag|Haggai|HAG|Hag
Zacarías|Zac|Zechariah|ZEC|Zech
Malaquías|Mal|Malachi|MAL|Mal
Mateo|Mt|Matthew|MAT|Matt
Marcos|Mr|Mark|MRK|Mark
Lucas|Lc|Luke|LUK|Luke
Juan|Jn|John|JHN|John
Hechos|Hch|Acts|ACT|Acts
Romanos|Ro|Romans|ROM|Rom
1 Corintios|1 Co|1 Corinthians|1CO|1Cor
2 Corintios|2 Co|2 Corinthians|2CO|2Cor
Gálatas|Gá|Galatians|GAL|Gal
Efesios|Ef|Ephesians|EPH|Eph
Filipenses|Fil|Philippians|PHP|Phil
Colosenses|Col|Colossians|COL|Col
1 Tesalonicenses|1 Ts|1 Thessalonians|1TH|1Thess
2 Tesalonicenses|2 Ts|2 Thessalonians|2TH|2Thess
1 Timoteo|1 Ti|1 Timothy|1TI|1Tim
2 Timoteo|2 Ti|2 Timothy|2TI|2Tim
Tito|Tit|Titus|TIT|Titus
Filemón|Flm|Philemon|PHM|Phlm
Hebreos|He|Hebrews|HEB|Heb
Santiago|Stg|James|JAS|Jas
1 Pedro|1 P|1 Peter|1PE|1Pet
2 Pedro|2 P|2 Peter|2PE|2Pet
1 Juan|1 Jn|1 John|1JN|1John
2 Juan|2 Jn|2 John|2JN|2John
3 Juan|3 Jn|3 John|3JN|3John
Judas|Jud|Jude|JUD|Jude
Apocalipsis|Ap|Revelation|REV|Rev`.split('\n').map(l => l.split('|'));
const POR = new Map(); LIBROS.forEach((l, i) => l.forEach(x => { if (!POR.has(llano(x))) POR.set(llano(x), i + 1); }));
for (const [k, n] of [['psalms', 19], ['salmo', 19], ['cantardeloscantares', 22], ['cantar', 22], ['songofsongs', 22], ['hechosdelosapostoles', 44], ['revelacion', 66], ['apocalipse', 66]]) POR.set(k, n);
const cualEs = (...ns) => { for (const n of ns) { const k = POR.get(llano(n)); if (k) return k; } return null; };
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }, deEnt = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (t, e) => { if (e[0] !== '#') return ENT[e] ?? t; const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; });
const limpio = s => s.replace(/\s+/g, ' ').replace(/ ([,.;:!?»”)])/g, '$1').trim(), entero = v => { const m = /\d+/.exec(String(v ?? '')); return m ? +m[0] : 0; };
function texto(b) {
  if (b[0] === 0xff && b[1] === 0xfe) return b.toString('utf16le').slice(1); if (b[0] === 0xfe && b[1] === 0xff) return Buffer.from(b).swap16().toString('utf16le').slice(1);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}
function acumular() {
  const ls = new Map(); return { poner(n, nombre, c, v, t) { if (!c || !v || !t.trim()) return; const k = n ?? 'x' + llano(nombre); if (!ls.has(k)) ls.set(k, { n, nombre, vs: new Map() }); const m = ls.get(k).vs, q = c * 1000 + v; m.set(q, (m.get(q) ?? '') + t); },
    libros: () => [...ls.values()].sort((a, b) => (a.n ?? 999) - (b.n ?? 999)).map(l => { const d = l.n && LIBROS[l.n - 1]; return { nombre: d ? d[0] : String(l.nombre).slice(0, 60), sigla: d ? d[1] : String(l.nombre).slice(0, 8), otro: d ? d[2] : String(l.nombre).slice(0, 60), versos: [...l.vs].sort((a, b) => a[0] - b[0]).map(([q, t]) => [Math.floor(q / 1000), q % 1000, limpio(t)]).filter(x => x[2]) }; }).filter(l => l.versos.length) };
}
function deXml(t) {
  const A = acumular(), re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[?!][^>]*>|<(\/?)([\w:.-]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/g, CALLA = new Set(['note', 'title', 'caption', 'remark', 'xref', 'rdg', 'header', 'information', 'prolog', 'reference_note']);
  let m, libro = null, cap = 0, ver = 0, calla = 0, hito = false, nombre = '', enTitulo = false; const pila = [];
  while ((m = re.exec(t))) {
    if (m[6] !== undefined || m[1] !== undefined) { const s = m[1] ?? deEnt(m[6]); if (enTitulo && !nombre) nombre = limpio(s); if (libro && ver && !calla) A.poner(libro.n, libro.nombre, cap, ver, s); continue; } if (!m[3]) continue;
    const q = m[3].toLowerCase().replace(/^.*:/, ''), cierra = !!m[2], sola = !!m[5], at = {}; for (const a of (m[4] ?? '').matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) at[a[1].toLowerCase()] = deEnt(a[2] ?? a[3]);
    if (q === 'title' && !libro) { enTitulo = !cierra && !sola; } if (!nombre && !libro && !cierra) nombre = limpio(at.biblename ?? (q === 'bible' ? at.name ?? at.translation ?? at.version ?? '' : ''));
    if (CALLA.has(q)) { if (!sola) calla = Math.max(0, calla + (cierra ? -1 : 1)); continue; }
    if (['br', 'lb', 'l', 'p'].includes(q) && libro && ver && !calla) A.poner(libro.n, libro.nombre, cap, ver, ' ');
    if (cierra) { if (!hito && ['verse', 'v', 'vers'].includes(q)) ver = 0; else if (['chapter', 'c'].includes(q) && !hito) { ver = 0; } continue; }
    if (['book', 'b', 'biblebook'].includes(q) || q === 'div' && at.type === 'book') { const id = at.osisid ?? at.bname ?? at.name ?? at.n ?? at.number ?? at.bnumber ?? '', nn = entero(at.bnumber ?? at.number ?? (/^\d+$/.test(at.n ?? '') ? at.n : '')), k = cualEs(at.osisid, at.bname, at.name, at.n, at.bsname, at.abbr) ?? (nn >= 1 && nn <= 66 ? nn : null); if (q === 'b' && !Object.keys(at).length) continue; libro = { n: k, nombre: id }; cap = ver = 0; hito = false; }
    else if (['chapter', 'c'].includes(q)) { if (at.eid) continue; cap = entero(at.cnumber ?? at.number ?? at.n ?? String(at.osisid ?? at.sid ?? '').split('.').pop()); ver = 0; }
    else if (['verse', 'v', 'vers'].includes(q)) { if (at.eid) { ver = 0; continue; } const o = String(at.osisid ?? at.sid ?? '').split(' ')[0].split('.'); ver = entero(at.vnumber ?? at.number ?? at.n ?? o.at(-1)); if (o.length > 2 && !cap) cap = entero(o.at(-2)); hito = sola && !!at.sid; if (sola && !at.sid) ver = 0; }
  }
  return { nombre, libros: A.libros() };
}
function deUsfm(ts) {
  const A = acumular(); let nombre = '';
  for (const t0 of ts) {
    const cod = /\\id\s+(\w{3})/.exec(t0)?.[1]; if (!cod) continue; const h = /\\h\s+([^\r\n\\]+)/.exec(t0)?.[1]?.trim(), n = cualEs(cod, h); if (!n && /^(FRT|INT|BAK|GLO|CNC|TDX|NDX|OTH|XX[A-G])$/i.test(cod)) continue;
    const t = t0.replace(/\\(f|fe|x|fig|ef|ex)\s[\s\S]*?\\\1\*/g, '').replace(/^[ \t]*\\(id|ide|usfm|h\d?|toca?\d|mte?\d?|ms\d?|mr|sr?\d?|r|d|sp|rem|sts|cl|cp|cd|i\w*|restore)\b[^\r\n]*/gm, '').replace(/\\\+?w\s+([^\\|]*)(\|[^\\]*)?\\\+?w\*/g, '$1').replace(/\\(va|vp|ca)\s[\s\S]*?\\\1\*/g, '');
    let c = 0, v = 0; for (const p of t.split(/(?=\\[cv]\s+\d)/)) { const m = /^\\([cv])\s+(\d+)[^\s]*\s?([\s\S]*)$/.exec(p); if (!m) continue; if (m[1] === 'c') { c = +m[2]; v = 0; continue; } v = +m[2]; A.poner(n, h || cod, c, v, m[3].replace(/\\\+?[a-z]+\d*\*?/gi, ' ').replace(/~|\/\//g, ' ')); }
  }
  return { nombre, libros: A.libros() };
}
function deTabla(t) {
  const A = acumular(), ls = t.split(/\r?\n/).filter(l => l.trim()), con = d => ls.slice(0, 50).filter(l => l.split(d).length >= 4).length, sep = ['\t', ';', '|', ','].map(d => [d, con(d)]).sort((a, b) => b[1] - a[1])[0];
  const partir = (l, d) => { const r = []; let x = '', c = false; for (let i = 0; i < l.length; i++) { const k = l[i]; if (c) { if (k === '"') { if (l[i + 1] === '"') { x += '"'; i++; } else c = false; } else x += k; } else if (k === '"' && !x) c = true; else if (k === d && r.length < 3) { r.push(x); x = ''; } else x += k; } return [...r, x]; }, nn = n => /^\d+$/.test(n) && +n >= 1 && +n <= 66 ? +n : cualEs(n);
  for (const l of ls) { if (sep[1] > 5) { const [b, c, v, x] = partir(l, sep[0]).map(y => y.trim()); if (/^\d+$/.test(c ?? '') && /^\d+$/.test(v ?? '')) { A.poner(nn(b), b, +c, +v, x ?? ''); continue; } } const m = /^\s*(.+?)[.\s]\s*(\d+)\s*[:.]\s*(\d+)[\s.:-]+(.+)$/.exec(l); if (m && cualEs(m[1])) A.poner(cualEs(m[1]), m[1], +m[2], +m[3], m[4]); }
  return { nombre: '', libros: A.libros() };
}
function deMyBible(ruta) {
  const { DatabaseSync } = require('node:sqlite'), db = new DatabaseSync(ruta, { readOnly: true }), A = acumular();
  try { const info = Object.fromEntries((() => { try { return db.prepare('select name, value from info').all().map(x => [x.name, x.value]); } catch { return []; } })()), bs = new Map(db.prepare('select book_number n, short_name s, long_name l from books').all().map(b => [b.n, { k: cualEs(b.l, b.s), nombre: b.l || b.s }]));
    for (const v of db.prepare('select book_number b, chapter c, verse v, text t from verses').all()) { const b = bs.get(v.b); if (b) A.poner(b.k, b.nombre, v.c, v.v, deEnt(String(v.t ?? '').replace(/<(S|f|n|h|m)>[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' '))); } return { nombre: limpio(info.description ?? ''), libros: A.libros() };
  } finally { db.close(); }
}
function deEwb(ruta, lector) {
  const { crearBiblias } = require('./biblia.cjs'), B = crearBiblias(lector, path.dirname(ruta), null, { archivo: () => ruta }), h = lector.filas(ruta, 'select name, abbrev_name from header')[0], A = acumular();
  for (const l of B.libros('x')) for (const v of B.libro('x', l.n)) A.poner(cualEs(l.otro, l.nombre), l.nombre, v.capitulo, v.versiculo, v.texto); return { nombre: h?.name ?? '', sigla: h?.abbrev_name ?? '', libros: A.libros() };
}
const extDe = r => path.extname(r).slice(1).toLowerCase(), FORMATOS = 'EasyWorship (.ewb), XML (Zefania, OpenSong, OSIS), USFM, MyBible (.SQLite3), o una tabla CSV o TXT con libro, capítulo, versículo y texto';
function leerArchivos(rutas, lector) {
  if (!rutas.length) throw new Error('No elegiste ningún archivo'); const e = extDe(rutas[0]); if (!rutas.every(r => EXT.includes(extDe(r)))) throw new Error('Ese formato no lo reconozco. Acepto ' + FORMATOS + '.'); if (rutas.reduce((s, r) => s + fs.statSync(r).size, 0) > TOPE) throw new Error('El archivo es demasiado grande para ser una Biblia');
  if (rutas.length > 1 && !rutas.every(r => ['usfm', 'sfm', 'txt'].includes(extDe(r)))) throw new Error('Elige un solo archivo. Varios a la vez se pueden solo en USFM.');
  let r; try { if (e === 'ewb') r = deEwb(rutas[0], lector); else if (e === 'sqlite3') r = deMyBible(rutas[0]); else { const ts = rutas.map(x => texto(fs.readFileSync(x))), t = ts[0].trimStart(); r = t.startsWith('<') ? deXml(t) : /\\id\s+\w{3}/.test(t) ? deUsfm(ts) : deTabla(ts.join('\n')); } } catch { throw new Error('No pude leer ese archivo. Puede estar dañado o no ser una Biblia.'); }
  const n = r.libros.reduce((s, l) => s + l.versos.length, 0); if (n < 20) throw new Error('No encontré versículos en ese archivo. Acepto ' + FORMATOS + '.'); return { nombre: r.nombre || path.parse(rutas[0]).name.replace(/_+/g, ' '), sigla: r.sigla || '', libros: r.libros, versiculos: n };
}
function crearPropias({ carpeta, lector, basura = async a => fs.rmSync(a) }) {
  const memoria = new Map(); let espera = null; const corto = (v, n) => limpio(String(v ?? '')).slice(0, n), es = id => /^mia-[0-9a-f]{12}$/.test(id), de = id => { if (!es(id)) throw new Error('Versión no válida'); return path.join(carpeta, id + '.json'); };
  function leer(id) { if (!memoria.has(id)) { let j; try { j = JSON.parse(fs.readFileSync(de(id), 'utf8')); } catch { throw new Error('No pude abrir esa Biblia'); } memoria.set(id, j); } return memoria.get(id); }
  const escribir = (id, j) => { fs.mkdirSync(carpeta, { recursive: true }); fs.writeFileSync(de(id) + '.nuevo', JSON.stringify(j)); fs.renameSync(de(id) + '.nuevo', de(id)); memoria.set(id, j); }, vista = id => { const j = leer(id); return { id, sigla: j.sigla, nombre: j.nombre, idioma: null, propia: true }; };
  const nombres = x => { const nombre = corto(x?.nombre, 80), sigla = corto(x?.sigla, 12); if (!nombre) throw new Error('Escribe el nombre de la Biblia'); if (!sigla) throw new Error('Escribe la sigla. Es la que se ve en la pantalla'); return { nombre, sigla }; };
  return { es, lista: () => { let l = []; try { l = fs.readdirSync(carpeta).filter(f => /^mia-[0-9a-f]{12}\.json$/.test(f)).map(f => f.slice(0, -5)); } catch { /* todavía no hay */ } return l.flatMap(id => { try { return [vista(id)]; } catch (e) { console.error('Biblia', id, e.message); return []; } }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')); },
    libros: id => leer(id).libros.map((l, i) => ({ n: i + 1, nombre: l.nombre, sigla: l.sigla, otro: l.otro, capitulos: [] })), libro: (id, n) => { const l = leer(id).libros[n - 1]; if (!l) throw new Error('No existe ese libro'); return l.versos.map(([capitulo, versiculo, t]) => ({ libro: n, capitulo, versiculo, texto: t })); },
    mirar(rutas) { espera = null; const r = leerArchivos(rutas, lector), j = r.libros.find(l => l.nombre === 'Juan'), v = j?.versos.find(x => x[0] === 3 && x[1] === 16); espera = r; const p = r.libros[0]; return { nombre: r.nombre, sigla: r.sigla, libros: r.libros.length, versiculos: r.versiculos, muestra: v ? 'Juan 3:16 ' + v[2] : `${p.nombre} ${p.versos[0][0]}:${p.versos[0][1]} ${p.versos[0][2]}` }; },
    guardar(x) { if (!espera) throw new Error('Primero elige el archivo'); const n = nombres(x), id = 'mia-' + crypto.randomBytes(6).toString('hex'); escribir(id, { formato: 1, ...n, libros: espera.libros }); espera = null; return vista(id); },
    nombrar({ id, ...x }) { escribir(id, { ...leer(id), ...nombres(x) }); return vista(id); }, async quitar(id) { const a = de(id); if (fs.existsSync(a)) await basura(a); memoria.delete(id); }, carpeta };
}
module.exports = { crearPropias, leerArchivos, EXT, FORMATOS };

},
"propio/canciones.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { sinTilde } = require('../datos/biblia.cjs'), { oficial } = require('../datos/etiquetas.js').Etiquetas;

const uno = (v, ...ops) => ops.includes(v) ? v : undefined, en = (v, a, b) => typeof v === 'number' && v >= a && v <= b ? v : undefined, col = v => /^#[0-9a-f]{6}$/i.test(v) ? v : undefined;
function limpiarLetra(l) {
  if (!l) return null; const t = Number(l.tamano), r = { fuente: typeof l.fuente === 'string' && l.fuente.trim() ? l.fuente.trim().slice(0, 100) : undefined, tamano: t >= 30 && t <= 200 ? t : undefined, color: /^#[0-9a-f]{6}$/i.test(l.color) ? l.color : undefined,
    negrita: uno(l.negrita, true, false), cursiva: uno(l.cursiva, true, false), mayusculas: uno(l.mayusculas, true, false), sombra: uno(l.sombra, true, false), alinear: uno(l.alinear, 'izquierda', 'centro', 'derecha'), lugar: uno(l.lugar, 'arriba', 'centro', 'abajo'),
    subrayado: uno(l.subrayado, true, false), posicion: uno(l.posicion, 'super', 'sub'), opacidad: en(l.opacidad, 0, 100), contorno: uno(l.contorno, 'exterior', 'centro', 'interior', 'no'), contornoColor: col(l.contornoColor), contornoUnion: uno(l.contornoUnion, 'round', 'bevel', 'miter'), contornoTamano: en(l.contornoTamano, 1, 20), contornoOpacidad: en(l.contornoOpacidad, 0, 100),
    sombraColor: col(l.sombraColor), sombraAngulo: en(l.sombraAngulo, 0, 359), sombraDistancia: en(l.sombraDistancia, 0, 30), sombraDesenfoque: en(l.sombraDesenfoque, 0, 40), sombraOpacidad: en(l.sombraOpacidad, 0, 100), margIzq: en(l.margIzq, 0, 45), margDer: en(l.margDer, 0, 45), margArr: en(l.margArr, 0, 45), margAba: en(l.margAba, 0, 45),
    auto: uno(l.auto, true, false), igualar: uno(l.igualar, true, false), partir: uno(l.partir, true, false), primera: uno(l.primera, true, false), conPalabras: uno(l.conPalabras, true, false), palabras: Array.isArray(l.palabras) ? l.palabras.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim().slice(0, 40)).slice(0, 200) : undefined };
  for (const k in r) if (r[k] === undefined) delete r[k]; return Object.keys(r).length ? r : null;
}
function crearCanciones({ datos, carpeta, otras = null }) {
  const archivo = path.join(carpeta, 'canciones.json'), respaldo = archivo + '.respaldo'; let propias = null;
  const abrir = a => { const j = JSON.parse(fs.readFileSync(a, 'utf8')); if (j.formato !== 1 || typeof j.canciones !== 'object') throw new Error('formato'); return j.canciones; };
  function todas() {
    if (propias) return propias; if (!fs.existsSync(archivo) && !fs.existsSync(respaldo)) return propias = {};
    try { return propias = abrir(archivo); } catch { /* se intenta con el respaldo */ }
    try { return propias = abrir(respaldo); } catch { throw new Error('No pude leer tus canciones guardadas. No borré nada: ' + archivo); }
  }
  function escribir(nuevas) {
    fs.mkdirSync(carpeta, { recursive: true }); fs.writeFileSync(archivo + '.nuevo', JSON.stringify({ formato: 1, canciones: nuevas }, null, 1));
    let sana = false; try { abrir(archivo); sana = true; } catch { /* no hay o está dañado: no se respalda */ }
    if (sana) fs.copyFileSync(archivo, respaldo); fs.renameSync(archivo + '.nuevo', archivo); propias = nuevas;
  }
  const fila = c => ({ id: c.id, titulo: c.titulo, autor: c.autor, derechos: c.derechos, propia: true, nueva: esNueva(c.id), buscar: sinTilde([c.titulo, c.autor, c.diapositivas.flatMap(d => d.lineas).join(' ')].join(' ')) });
  const esNueva = id => typeof id === 'string' && id[0] === 'p', deOtras = id => typeof id === 'string' && id[0] === 'x'; // número: EasyWorship; «x»: una carpeta de Otros; «p»: creada aquí
  function canciones() {
    const p = todas(), base = datos.canciones().map(c => p[c.id] ? fila(p[c.id]) : c);
    return [...base, ...Object.values(p).filter(c => esNueva(c.id) || !base.some(b => b.id === c.id)).map(fila)].sort((a, b) => a.titulo.localeCompare(b.titulo, 'es', { sensitivity: 'base', numeric: true }));
  }
  const conNombres = c => c && { ...c, diapositivas: c.diapositivas.map(d => ({ ...d, etiqueta: oficial(d.etiqueta) })) };
  const cancion = id => { const c = todas()[id]; return c ? conNombres({ ...structuredClone(c), propia: true, nueva: esNueva(id) }) : deOtras(id) ? otras.cancion(id).then(x => { if (!x) throw new Error('No encuentro esa canción. ¿Cambió la carpeta?'); return conNombres(x); }) : conNombres(datos.cancion(id)); };
  function guardar({ id = null, titulo, autor = '', derechos = '', diapositivas = [], fondo = null, letra = null }) {
    titulo = String(titulo || '').trim(); if (!titulo) throw new Error('Falta el título');
    diapositivas = diapositivas.map(d => ({ etiqueta: String(d.etiqueta ?? '').trim() || null, lineas: (d.lineas ?? []).map(String), ...(d.fondo ? { fondo: d.fondo } : {}) })); if (!diapositivas.some(d => d.lineas.some(l => l.trim()))) throw new Error('Falta la letra');
    if (id === null) id = 'p' + crypto.randomUUID(); else if (!todas()[id] && !(deOtras(id) ? otras.conoce(id) : datos.cancion(id))) throw new Error('No encontré esa canción');
    escribir({ ...todas(), [id]: { id, titulo, autor: String(autor).trim(), derechos: String(derechos).trim(), fondo, letra: limpiarLetra(letra), diapositivas, cambiada: new Date().toISOString() } }); return cancion(id);
  }
  async function quitar(id) {
    if (todas()[id] && deOtras(id) && !await otras.cancion(id)) throw new Error('No encuentro la original en su carpeta. No borré nada.');
    const { [id]: x, ...resto } = todas(); if (!x) throw new Error('Esa canción no tiene cambios'); escribir(resto); return esNueva(id) ? null : cancion(id); }
  return { canciones, cancion, guardar, quitar, corregida: id => !!todas()[id], deOtras };
}
module.exports = { crearCanciones, limpiarLetra };

},
"datos/etiquetas.js": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
(g => {
  const COLORES = { verde: '#1DB89A', azul: '#5B9DFF', naranja: '#E07A5F', rojo: '#E74C3C', morado: '#9B7FE8', amarillo: '#F1C40F', celeste: '#3498DB' }, TINTA = '#101116';
  const LISTA = [
    ['intro', 'Intro', 'I', 'verde', /^intro/, 'introduction introduccion', true], ['verso', 'Verso', 'V', 'azul', /^(verso|estrofa|verse)/, 'estrofa verse'],
    ['precoro', 'Pre-Coro', 'PC', 'naranja', /^pre ?(coro|chorus|estribillo)/, 'prechorus preestribillo'], ['coro', 'Coro', 'C', 'rojo', /^(coro|estribillo|chorus)/, 'chorus estribillo'],
    ['puente', 'Puente', 'P', 'morado', /^(puente|bridge)/, 'bridge'], ['interludio', 'Interludio', 'It', 'verde', /^(interludio|interlude|turnaround)/, 'interlude turnaround'],
    ['instrumental', 'Instrumental', 'Ins', 'verde', /^instrumental/, ''], ['refrain', 'Refrain', 'R', 'amarillo', /^(refrain|refran|tag)/, 'refran tag'],
    ['vamp', 'Vamp', 'Vp', 'amarillo', /^vamp/, '', true], ['repetir', 'Repetir', 'Rp', 'amarillo', /^(repetir|repite|repeat)/, 'repite repeat'],
    ['outro', 'Outro', 'O', 'verde', /^(outro|salida|out( |$))/, 'salida out', true], ['final', 'Final', 'F', 'verde', /^(final|ending|end( |$))/, 'ending end', true],
    ['post_coro', 'Post-Coro', 'PostC', 'naranja', /^post ?(coro|chorus|estribillo|c( |$))/, 'postchorus postestribillo postc'], ['solo', 'Solo', 'S', 'verde', /^solo/, ''],
    ['baje_intensidad', 'Baje Intensidad', 'Bi', 'verde', /^((baje|bajar|baja|subir|sube) intensidad|bajada|breakdown)/, 'bajaintensidad bajada breakdown'],
  ].map(([id, nombre, sigla, color, patron, otros, sinNumero = false]) => ({ id, nombre, sigla, color: COLORES[color], patron, otros: otros.split(' '), sinNumero }));
  const OTRO = { id: 'custom', nombre: 'Otro…', sigla: '+', color: COLORES.celeste };
  const plano = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), junto = t => plano(t).replace(/ /g, '');
  const ORDEN = [...LISTA].sort((a, b) => /^(precoro|post_coro)$/.test(b.id) - /^(precoro|post_coro)$/.test(a.id));
  const tipo = nombre => { const p = plano(nombre); return p ? ORDEN.find(x => x.patron.test(p)) ?? OTRO : null; };
  function oficial(nombre) {
    const t = String(nombre ?? '').replace(/\s+/g, ' ').trim(), m = /^(.*?)[\s-]*(\d+)?\s*(\(.*\))?\s*:?$/.exec(t), b = junto(m?.[1]), x = b && LISTA.find(q => junto(q.nombre) === b || q.otros.includes(b)); return x ? [x.nombre, m[2], m[3]].filter(Boolean).join(' ') : t || null;
  }
  g.Etiquetas = { LISTA, OTRO, TINTA, tipo, oficial };
})(typeof module === 'object' ? module.exports = {} : globalThis);

},
"propio/camaras.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const PROPORCIONES = ['auto', 'mantener', 'estirar', 'llenar'], USOS = ['auto', 'fondo', 'frente'], DIBUJOS = ['camara', 'mezcladora', 'dvd', 'reproductor'], CLASES = ['cancion', 'biblia'];
const texto = (v, n = 300) => typeof v === 'string' ? v.trim().slice(0, n) : '', uno = (v, ops, si) => ops.includes(v) ? v : si, ent = (v, a, b, si) => Number.isInteger(v) && v >= a && v <= b ? v : si;
function revisar(c) {
  c ??= {}; const ancho = ent(c.ancho, 160, 7680, 0), alto = ent(c.alto, 120, 4320, 0);
  return { nombre: texto(c.nombre, 80), dispositivo: texto(c.dispositivo), aparato: texto(c.aparato), ancho: ancho && alto ? ancho : 0, alto: ancho && alto ? alto : 0, cps: ent(c.cps, 1, 240, 0), proporcion: uno(c.proporcion, PROPORCIONES, 'auto'),
    audio: texto(c.audio), audioId: texto(c.audioId), volumen: ent(c.volumen, 0, 100, 100), mudo: c.mudo === true, uso: uno(c.uso, USOS, 'auto'), dibujo: uno(c.dibujo, DIBUJOS, null), mini: /^[\w-]+\.jpg$/.test(c.mini) ? c.mini : null, temas: CLASES.filter(k => Array.isArray(c.temas) && c.temas.includes(k)) };
}
const revisarCambio = x => ({ tipo: x?.tipo === 'directo' ? 'directo' : 'fundido', ms: ent(x?.ms, 100, 3000, 400) });
const libre = l => { let n = 1; while (l.some(c => c.numero === n)) n++; return n; };
function crearCamaras({ carpeta }) {
  const archivo = path.join(carpeta, 'camaras.json'), fotos = path.join(carpeta, 'camaras'); let d = { camaras: [], logo: null, grupos: [], cambio: { tipo: 'fundido', ms: 400 } };
  try { const j = JSON.parse(fs.readFileSync(archivo, 'utf8')); d = { camaras: (Array.isArray(j.camaras) ? j.camaras : []).filter(c => /^[\w-]+$/.test(c?.id)).map(c => ({ id: c.id, ...revisar(c) })).filter(c => c.nombre && c.dispositivo), logo: typeof j.logo === 'string' ? j.logo : null, grupos: (Array.isArray(j.grupos) ? j.grupos : []).filter(g => /^[\w-]+$/.test(g?.id) && texto(g.nombre)).map(g => ({ id: g.id, nombre: texto(g.nombre, 40), camaras: (Array.isArray(g.camaras) ? g.camaras : []).filter(x => typeof x === 'string') })), cambio: revisarCambio(j.cambio) };
    for (const c of d.camaras) { const n = j.camaras.find(x => x.id === c.id).numero; if (Number.isInteger(n) && n > 0 && !d.camaras.some(x => x.numero === n)) c.numero = n; } for (const c of d.camaras) c.numero ??= libre(d.camaras); }
  catch (e) { if (e.code !== 'ENOENT') try { fs.copyFileSync(archivo, archivo + '.dañado'); } catch { /* sigue sin cámaras */ } }
  const escribir = n => { fs.mkdirSync(carpeta, { recursive: true }); fs.writeFileSync(archivo + '.nuevo', JSON.stringify({ formato: 1, ...n }, null, 1)); fs.renameSync(archivo + '.nuevo', archivo); d = n; };
  const de = id => d.camaras.find(c => c.id === id) ?? null, pide = id => { const c = de(id); if (!c) throw new Error('Esa cámara ya no existe'); return c; };
  function fondo(id, papel) {
    const c = de(id); if (!c) return null; const como = c.uso === 'auto' ? papel : c.uso, suena = papel === 'frente' && como === 'frente' && c.audio && !c.mudo;
    return { tipo: 'camara', camara: c.id, titulo: c.nombre, dispositivo: c.dispositivo, aparato: c.aparato, ancho: c.ancho, alto: c.alto, cps: c.cps, proporcion: c.proporcion !== 'auto' ? c.proporcion : como === 'frente' ? 'mantener' : 'llenar', dibujo: c.dibujo, mini: c.mini && !c.dibujo ? path.join(fotos, c.mini) : null, ...(suena ? { audio: c.audio, audioId: c.audioId, volumen: c.volumen } : {}) };
  }
  const vista = c => ({ ...c, logo: d.logo === c.id, comoFrente: fondo(c.id, 'frente'), comoFondo: fondo(c.id, 'fondo') });
  function guardar({ id = null, foto, ...x }) {
    const antes = id === null ? null : pide(id), n = revisar({ ...antes, ...x }); if (!n.nombre) throw new Error('Falta el nombre'); if (!n.dispositivo) throw new Error('Falta elegir la cámara');
    if (d.camaras.some(c => c.id !== id && c.nombre.toLowerCase() === n.nombre.toLowerCase())) throw new Error('Ya tienes una cámara con ese nombre');
    if (foto) { const b = Buffer.from(String(foto).replace(/^data:image\/jpeg;base64,/, ''), 'base64'); if (b[0] !== 0xff || b[1] !== 0xd8 || b.length > 3e6) throw new Error('No pude guardar la miniatura'); n.mini = 'f' + crypto.randomUUID() + '.jpg'; n.dibujo = null; fs.mkdirSync(fotos, { recursive: true }); fs.writeFileSync(path.join(fotos, n.mini), b); }
    const c = { id: id ?? 'c' + crypto.randomUUID(), numero: antes?.numero ?? libre(d.camaras), ...n }; escribir({ ...d, camaras: antes ? d.camaras.map(y => y.id === id ? c : y) : [...d.camaras, c] }); return vista(c);
  }
  function traer(c) { if (!c || de(c.id)) return; let nombre = c.nombre; for (let i = 2; d.camaras.some(x => x.nombre.toLowerCase() === nombre.toLowerCase()); i++) nombre = c.nombre + ' ' + i; escribir({ ...d, camaras: [...d.camaras, { id: c.id, numero: libre(d.camaras), ...revisar({ ...c, nombre, temas: [], mini: null }) }] }); }
  const quitar = id => { pide(id); escribir({ ...d, camaras: d.camaras.filter(c => c.id !== id), logo: d.logo === id ? null : d.logo, grupos: d.grupos.map(g => ({ ...g, camaras: g.camaras.filter(x => x !== id) })) }); };
  const GRUPOS = {
    crear({ nombre }) { const n = texto(nombre, 40); if (!n) throw new Error('Falta el nombre'); if (d.grupos.some(g => g.nombre.toLowerCase() === n.toLowerCase())) throw new Error('Ya tienes un grupo con ese nombre'); const g = { id: 'g' + crypto.randomUUID(), nombre: n, camaras: [] }; escribir({ ...d, grupos: [...d.grupos, g] }); return g.id; },
    nombrar({ id, nombre }) { const n = texto(nombre, 40); if (!n) throw new Error('Falta el nombre'); if (d.grupos.some(g => g.id !== id && g.nombre.toLowerCase() === n.toLowerCase())) throw new Error('Ya tienes un grupo con ese nombre'); escribir({ ...d, grupos: d.grupos.map(g => g.id === id ? { ...g, nombre: n } : g) }); },
    quitar({ id }) { escribir({ ...d, grupos: d.grupos.filter(g => g.id !== id) }); },
    poner({ id, camara, si }) { pide(camara); escribir({ ...d, grupos: d.grupos.map(g => g.id === id ? { ...g, camaras: [...g.camaras.filter(x => x !== camara), ...si ? [camara] : []] } : g) }); },
  };
  const grupo = (o, x) => { if (!Object.hasOwn(GRUPOS, o)) throw new Error('Orden desconocida'); return GRUPOS[o](x ?? {}); }, cambio = x => { if (x) escribir({ ...d, cambio: revisarCambio(x) }); return d.cambio; };
  const logo = id => { if (id !== null) pide(id); escribir({ ...d, logo: id }); };
  const temas = () => d.camaras.flatMap(c => c.temas.map(clase => ({ id: `camara:${c.id}:${clase}`, titulo: c.nombre, clase, fondo: fondo(c.id, 'fondo') })));
  const parecida = f => { const c = de(f.camara) ?? d.camaras.find(c => c.dispositivo === f.dispositivo && c.nombre === f.titulo); return c ? fondo(c.id, 'fondo') : null; };
  return { grupos: () => structuredClone(d.grupos), grupo, cambio, traer, elLogo: () => d.logo, cruda: id => structuredClone(de(id)), lista: () => d.camaras.map(vista), guardar, quitar, logo, fondoLogo: () => fondo(d.logo, 'fondo'), fondo, temas, parecida, fotos };
}
module.exports = { crearCamaras, revisar };

},
"propio/celulares.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
class C extends require('node:events') { lista() { return []; } avisarAire() {} cerrar() {} cancelar() {} olvidar() {} pideClave() {} vincular() { throw new Error('Los celulares con Proyectero Cam se conectan solo en el programa instalado'); } ver() { return () => {}; } config() { return null; } calidad() {} } module.exports = { crearCelulares: () => new C() };
},
"propio/presentaciones.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { extDe, HUELLA, huellaDe } = require('../nube/fondos.cjs'), IMAGEN = /^(jpg|jpeg|png|gif|bmp|webp)$/, VIDEO = /^(mp4|m4v|mov|webm)$/, AJUSTES = ['mantener', 'llenar'], TOPE = 500, { cada } = require('../motor/automatico.cjs');
const dura = v => Number.isFinite(v) && v > 0 ? Math.min(86400, Math.round(v * 100) / 100) : 0, nombre = v => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
function crearPresentaciones({ carpeta }) {
  const archivo = path.join(carpeta, 'presentaciones.json'), respaldo = archivo + '.respaldo', fotos = path.join(carpeta, 'presentaciones'); let d = null, leido = 0;
  const abrir = a => { const j = JSON.parse(fs.readFileSync(a, 'utf8')); if (j.formato !== 1 || !Array.isArray(j.presentaciones)) throw new Error('formato'); return j.presentaciones; };
  const sana = p => ({ id: String(p.id), titulo: nombre(p.titulo) || 'Presentación', ajuste: AJUSTES.includes(p.ajuste) ? p.ajuste : 'mantener', ...(cada(p.segundos) ? { segundos: cada(p.segundos) } : {}), slides: (Array.isArray(p.slides) ? p.slides : []).filter(s => HUELLA.test(s?.huella) && (IMAGEN.test(s.ext) || VIDEO.test(s.ext))).slice(0, TOPE).map(s => ({ huella: s.huella, ext: s.ext, titulo: nombre(s.titulo) || 'Foto', ...(VIDEO.test(s.ext) ? { video: true, duracion: dura(s.duracion) } : {}) })) });
  const marca = () => { try { return fs.statSync(archivo).mtimeMs; } catch { return 0; } };
  function todas() {
    if (d && marca() === leido) return d; leido = marca(); if (!fs.existsSync(archivo) && !fs.existsSync(respaldo)) return d = [];
    for (const a of [archivo, respaldo]) try { return d = abrir(a).filter(p => p?.id).map(sana); } catch { /* se intenta con el respaldo */ }
    throw new Error('No pude leer tus presentaciones guardadas. No borré nada: ' + archivo);
  }
  function escribir(n) {
    fs.mkdirSync(carpeta, { recursive: true }); fs.writeFileSync(archivo + '.nuevo', JSON.stringify({ formato: 1, presentaciones: n }, null, 1)); let bien = false; try { abrir(archivo); bien = true; } catch { /* no hay o está dañado: no se respalda */ }
    if (bien) fs.copyFileSync(archivo, respaldo); fs.renameSync(archivo + '.nuevo', archivo); d = n; leido = marca();
  }
  const rutaDe = s => path.join(fotos, s.huella + '.' + s.ext), miniDe = h => path.join(fotos, 'mini-' + h + '.jpg'), pide = id => { const p = todas().find(x => x.id === id); if (!p) throw new Error('Esa presentación ya no existe'); return p; };
  const vista = p => ({ ...structuredClone(p), slides: p.slides.map(s => ({ ...s, archivo: rutaDe(s), mini: fs.existsSync(miniDe(s.huella)) ? miniDe(s.huella) : s.video ? null : rutaDe(s) })) });
  async function agregarFoto({ nombre: n, ruta, datos, foto, duracion }) {
    const ext = extDe(n); if (VIDEO.test(ext)) return agregarVideo({ n, ext, ruta, foto, duracion }); if (!IMAGEN.test(ext)) throw new Error('Aquí van solo imágenes: JPG, PNG, WEBP, GIF o BMP'); const b = ruta ? await fs.promises.readFile(ruta) : Buffer.from(datos ?? []); if (!b.length) throw new Error('El archivo está vacío'); if (b.length > 100e6) throw new Error('La imagen pesa más de 100 MB');
    const s = { huella: crypto.createHash('sha256').update(b).digest('hex'), ext, titulo: nombre(path.parse(n).name.replace(/_+/g, ' ')) || 'Foto' }, a = rutaDe(s); fs.mkdirSync(fotos, { recursive: true });
    if (!fs.existsSync(a)) { await fs.promises.writeFile(a + '.copia', b); await fs.promises.rename(a + '.copia', a); } if (foto?.length) await fs.promises.writeFile(miniDe(s.huella), Buffer.from(foto)); return { ...s, archivo: a, mini: fs.existsSync(miniDe(s.huella)) ? miniDe(s.huella) : a };
  }
  async function agregarVideo({ n, ext, ruta, foto, duracion }) {
    if (!ruta) throw new Error('No encuentro ese video en este computador'); if (!dura(duracion)) throw new Error('No se pudo abrir el video'); const peso = (await fs.promises.stat(ruta)).size; if (peso > 4e9) throw new Error('El video pesa más de 4 GB');
    const s = { huella: await huellaDe(ruta), ext, titulo: nombre(path.parse(n).name.replace(/_+/g, ' ')) || 'Video', video: true, duracion: dura(duracion) }, a = rutaDe(s); fs.mkdirSync(fotos, { recursive: true });
    if (!fs.existsSync(a)) { await fs.promises.copyFile(ruta, a + '.copia'); await fs.promises.rename(a + '.copia', a); } if (foto?.length) await fs.promises.writeFile(miniDe(s.huella), Buffer.from(foto)); return { ...s, archivo: a, mini: fs.existsSync(miniDe(s.huella)) ? miniDe(s.huella) : null };
  }
  function crear(titulo) { const l = todas(); let t = nombre(titulo); if (!t) { let n = 1; while (l.some(p => p.titulo === 'Presentación ' + n)) n++; t = 'Presentación ' + n; } const p = sana({ id: crypto.randomUUID(), titulo: t }); escribir([...l, p]); return vista(p); }
  function guardar({ id, ...x }) {
    const antes = pide(id), n = sana({ ...antes, ...x, id, titulo: nombre(x.titulo ?? antes.titulo) || antes.titulo }); for (const s of n.slides) if (!fs.existsSync(rutaDe(s))) throw new Error('No encuentro la foto «' + s.titulo + '»');
    escribir(todas().map(p => p.id === id ? n : p)); return vista(n);
  }
  function quitar(id) { pide(id); escribir(todas().filter(p => p.id !== id)); }
  function duplicar(id) { const p = pide(id), l = todas(), k = l.indexOf(p), base = p.titulo.slice(0, 110); let t = base + ' (copia)', n = 2; while (l.some(x => x.titulo === t)) t = `${base} (copia ${n++})`; const c = { ...structuredClone(p), id: crypto.randomUUID(), titulo: t }; escribir([...l.slice(0, k + 1), c, ...l.slice(k + 1)]); return vista(c); }
  const item = id => { const p = pide(id); if (!p.slides.length) throw new Error('«' + p.titulo + '» todavía no tiene fotos'); return { tipo: 'presentacion', presentacion: p.id, titulo: p.titulo, ...(p.segundos ? { segundos: p.segundos } : {}), fondo: null, diapositivas: p.slides.map(s => ({ etiqueta: null, lineas: [], fondo: { tipo: s.video ? 'video' : 'imagen', archivo: rutaDe(s), titulo: s.titulo, proporcion: p.ajuste, ...(s.video ? { volumen: 100, repetir: false, duracion: s.duracion, ...(fs.existsSync(miniDe(s.huella)) ? { mini: miniDe(s.huella) } : {}) } : { volumen: 0, repetir: true }) } })) }; };
  let vistas = null, sello = 0; function enDisco() { let m; try { m = fs.statSync(fotos).mtimeMs; } catch { return []; } if (vistas && m === sello) return vistas; sello = m; return vistas = fs.readdirSync(fotos).flatMap(f => { const q = /^([0-9a-f]{64})\.(\w+)$/.exec(f); return q && (IMAGEN.test(q[2]) || VIDEO.test(q[2])) ? [{ id: null, huella: q[1], tipo: VIDEO.test(q[2]) ? 'video' : 'imagen', archivo: path.join(fotos, f) }] : []; }); }
  const lista = () => todas().map(vista).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es', { sensitivity: 'base', numeric: true }));
  return { lista, hay: id => todas().some(p => p.id === id), una: id => vista(pide(id)), crear, guardar, quitar, duplicar, agregarFoto, item, fotos, enDisco };
}
module.exports = { crearPresentaciones };

},
"nube/fondos.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const EXT = /^(mp4|m4v|mov|webm|wmv|avi|mkv|jpg|jpeg|png|gif|bmp|webp)$/, IMAGEN = /^(jpg|jpeg|png|gif|bmp|webp)$/, HUELLA = /^[0-9a-f]{64}$/, TOPE = 300e6;
const huellaDe = a => new Promise((bien, mal) => { const h = crypto.createHash('sha256'); fs.createReadStream(a).on('data', b => h.update(b)).on('end', () => bien(h.digest('hex'))).on('error', mal); });
const extDe = n => path.extname(String(n ?? '').split(/[\\/]/).pop()).slice(1).toLowerCase();
function crearFondos({ cuenta, carpeta, alLlegar = () => {}, alCambiar = () => {}, ahora = Date.now, deDrive = null, enDrive = () => true, parte = 32 * 1024 * 1024 }) {
  const notas = path.join(carpeta, 'notas.json'), tengo = new Map(); let g = { subidos: {}, huellas: {} }, pide = [], org = null, andando = null, reloj = null, vivo = true;
  try { for (const n of fs.readdirSync(carpeta)) { const m = /^([0-9a-f]{64})\.(\w+)$/.exec(n); if (m) tengo.set(m[1], path.join(carpeta, n)); } } catch { /* todavía no hay */ }
  try { g = { ...g, ...JSON.parse(fs.readFileSync(notas, 'utf8')) }; } catch { /* la primera vez */ }
  try { g.titulos = { ...JSON.parse(fs.readFileSync(path.join(carpeta, 'nombres.json'), 'utf8')), ...g.titulos }; } catch { /* solo está si se trajeron fondos de otro programa */ }
  const fotoDe = h => path.join(carpeta, 'foto-' + h + '.jpg'), foto = h => HUELLA.test(h) ? fs.promises.readFile(fotoDe(h)).catch(() => null) : null, ponFoto = (h, b) => { if (HUELLA.test(h) && b) fs.writeFileSync(fotoDe(h), b); };
  const listaI = path.join(carpeta, 'imagenes.json'); let marcas = {}; try { marcas = JSON.parse(fs.readFileSync(listaI, 'utf8')) ?? {}; } catch { /* todavía no hay */ }
  const marcar = (h, v) => { if (v === undefined) delete marcas[h]; else marcas[h] = v; fs.mkdirSync(carpeta, { recursive: true }); fs.writeFileSync(listaI + '.nuevo', JSON.stringify(marcas)); fs.renameSync(listaI + '.nuevo', listaI); };
  const anotar = () => { fs.mkdirSync(carpeta, { recursive: true }); fs.writeFileSync(notas + '.nuevo', JSON.stringify(g)); fs.renameSync(notas + '.nuevo', notas); };
  async function huella(a) { const e = await fs.promises.stat(a), k = a.toLowerCase() + '|' + e.size + '|' + e.mtimeMs; if (g.huellas[k]) return g.huellas[k]; const h = await huellaDe(a); g.huellas[k] = h; anotar(); return h; }
  const estados = new Map(), pon = (h, x) => { estados.set(h, { ...estados.get(h), ...x }); alCambiar(); };
  const falla = (r, t) => Object.assign(new Error(t ?? 'La nube de fondos respondió ' + r.status), { estado: r.status, red: r.status >= 500 });
  async function motivoDe(r) { try { return (await r.json()).motivo ?? ''; } catch { return ''; } }
  async function subir(o, f, a) {
    const k = `${o}/${f.huella}.${f.ext}`; if (g.subidos[k]) return; const peso = (await fs.promises.stat(a)).size; if (peso > TOPE) throw Object.assign(new Error('archivo'), { definitiva: 'pesa' });
    const m = await cuenta.archivo('HEAD', k); if (m.status !== 200) {
      if (m.status !== 404) throw falla(m); if (await huellaDe(a) !== f.huella) throw Object.assign(new Error('cambió'), { definitiva: 'cambio' });
      const r = await cuenta.archivo('POST', `${k}?que=empezar&peso=${peso}`); if (r.status === 413) throw Object.assign(new Error('lleno'), { definitiva: await motivoDe(r) === 'archivo' ? 'pesa' : 'lleno' }); if (!r.ok) throw falla(r); const s = await r.json();
      if (!s.ya) { const P = s.parte ?? parte, partes = [], h = await fs.promises.open(a); try { for (let n = 1, i = 0; i < peso; n++, i += P) { const b = Buffer.alloc(Math.min(P, peso - i)); await h.read(b, 0, b.length, i); const q = await cuenta.archivo('PUT', `${k}?que=parte&id=${encodeURIComponent(s.id)}&n=${n}`, b); if (!q.ok) throw falla(q); partes.push(await q.json()); pon(f.huella, { estado: 'subiendo', va: Math.min(1, (i + b.length) / peso) }); } } finally { await h.close(); }
        const t = await cuenta.archivo('POST', `${k}?que=terminar&id=${encodeURIComponent(s.id)}`, JSON.stringify(partes)); if (!t.ok) throw falla(t); }
    }
    g.subidos[k] = 1; anotar();
  }
  async function bajar(o, f) {
    const k = `${o}/${f.huella}.${f.ext}`, final = path.join(carpeta, `${f.huella}.${f.ext}`), t = final + '.bajando'; fs.mkdirSync(carpeta, { recursive: true }); let ya = 0; try { ya = fs.statSync(t).size; } catch { /* de cero */ }
    const r = await cuenta.archivo('GET', k, undefined, ya ? { range: `bytes=${ya}-` } : {}); if (r.status === 416) { /* ya estaba entero */ } else { if (r.status === 404) throw Object.assign(new Error('no está'), { definitiva: 'espera' }); if (!r.ok) throw falla(r); if (r.status !== 206) ya = 0;
      const total = ya + Number(r.headers.get('content-length')), s = fs.createWriteStream(t, { flags: ya ? 'a' : 'w' }); try { for await (const b of r.body) { if (!s.write(b)) await new Promise((q, mal) => { s.once('drain', q); s.once('error', mal); }); ya += b.length; pon(f.huella, { estado: 'bajando', va: total ? ya / total : 0 }); } } catch (e) { throw Object.assign(e, { red: true }); } finally { await new Promise(q => s.end(q)); } if (total && ya < total) throw Object.assign(new Error('corte'), { red: true }); }
    if (await huellaDe(t) !== f.huella) { fs.rmSync(t, { force: true }); throw new Error('llegó dañado'); } fs.renameSync(t, final); tengo.set(f.huella, final); g.subidos[k] = 1; anotar();
  }
  async function trabajar() {
    for (const f of [...pide]) {
      if (!vivo) return; const o = org, e = estados.get(f.huella); if (!pide.includes(f) || e?.estado === 'listo' || e?.hasta > ahora()) continue; const a = f.local && fs.existsSync(f.local) ? f.local : tengo.get(f.huella);
      try { if (deDrive) { if (a) { if (!enDrive(f.huella)) throw Object.assign(new Error('solo aquí'), { definitiva: 'soloAqui' }); } else { if (!await deDrive(f.huella, o)) throw Object.assign(new Error('no está'), { definitiva: 'espera' }); alLlegar(f.huella); } } else if (a) await subir(o, f, a); else { await bajar(o, f); alLlegar(f.huella); } if (org === o) pon(f.huella, { estado: 'listo', va: 1, hasta: 0 }); }
      catch (x) { if (org !== o) return; pon(f.huella, { estado: x.definitiva ?? (x.red ? 'red' : 'falla'), aqui: !!a, hasta: ahora() + (x.definitiva && x.definitiva !== 'espera' ? 3600e3 : x.definitiva ? 60e3 : 15e3) }); if (!x.definitiva && !x.red) console.error('Fondo', f.titulo, x.message); if (x.red || x.sinSesion) break; }
    }
  }
  const mover = () => { if (vivo) andando ??= trabajar().catch(e => console.error(e)).finally(() => { andando = null; clearTimeout(reloj); if (vivo && pide.some(f => estados.get(f.huella)?.estado !== 'listo')) { reloj = setTimeout(mover, Math.max(200, Math.min(...pide.map(f => estados.get(f.huella)).filter(e => e?.estado !== 'listo').map(e => (e?.hasta ?? 0) - ahora())))); reloj.unref?.(); } }); return andando; };
  function querer(o, lista) {
    if (o !== org) { org = o; estados.clear(); pide = []; } const m = new Map(); for (const f of lista) { const ext = extDe(f?.archivo); if (HUELLA.test(f?.huella) && EXT.test(ext) && !m.has(f.huella)) m.set(f.huella, { huella: f.huella, ext, tipo: f.tipo, titulo: f.titulo || f.archivo, local: f.local ?? null }); }
    pide = [...m.values()]; if (pide.length) mover();
  }
  const estado = () => pide.map(f => { const e = estados.get(f.huella) ?? {}; return { huella: f.huella, titulo: f.titulo, aqui: !!(f.local || tengo.has(f.huella)), estado: e.estado ?? 'cola', va: e.va ?? 0 }; });
  const nombres = () => new Map([...tengo].map(([h, a]) => [h, { archivo: a, titulo: g.titulos?.[h] ?? '' }]));
  async function recibir(h, ext, deDonde) { if (!HUELLA.test(h) || !EXT.test(ext)) throw new Error('El archivo trae un fondo que no reconozco'); if (tengo.has(h)) return; fs.mkdirSync(carpeta, { recursive: true }); const final = path.join(carpeta, h + '.' + ext); await fs.promises.rename(deDonde, final); tengo.set(h, final); }
  async function agregarImagen({ nombre, ruta, datos, foto: mini }) {
    const ext = extDe(nombre); if (!IMAGEN.test(ext)) throw new Error('Aquí van solo imágenes: JPG, PNG, WEBP, GIF o BMP'); const b = ruta ? await fs.promises.readFile(ruta) : Buffer.from(datos ?? []); if (!b.length) throw new Error('El archivo está vacío'); if (b.length > 100e6) throw new Error('La imagen pesa más de 100 MB');
    const h = crypto.createHash('sha256').update(b).digest('hex'), ya = marcas[h]; if (ya) return { huella: h, ya: true };
    if (!tengo.has(h)) { fs.mkdirSync(carpeta, { recursive: true }); const final = path.join(carpeta, h + '.' + ext); await fs.promises.writeFile(final + '.copia', b); await fs.promises.rename(final + '.copia', final); tengo.set(h, final); marcar(h, 1); } else marcar(h, ya === 0 ? 1 : 2);
    if (mini?.length) ponFoto(h, Buffer.from(mini)); g.titulos ??= {}; g.titulos[h] ||= path.parse(nombre).name.replace(/_+/g, ' ').trim() || 'Imagen'; anotar(); return { huella: h, ya: false };
  }
  const imagenes = { todas: () => Object.keys(marcas).filter(h => marcas[h] && tengo.has(h)), soloImagen: h => marcas[h] === 1, oculta: h => marcas[h] === 0, marca: h => marcas[h], poner: marcar, agregar: agregarImagen, quitar(h) { if (marcas[h]) marcar(h, marcas[h] === 2 ? undefined : 0); }, esFondo(h) { if (h in marcas) marcar(h, marcas[h] ? 2 : undefined); } };
  const reintentar = () => { for (const e of estados.values()) e.hasta = 0; };
  const soltar = h => { tengo.delete(h); fs.rmSync(fotoDe(h), { force: true }); };
  return { soltar, querer, reintentar, estado, huella, tengo: h => tengo.get(h) ?? null, todos: nombres, imagenes, foto, ponFoto, titular(h, t) { g.titulos ??= {}; if (t && g.titulos[h] !== t) { g.titulos[h] = t; anotar(); } }, recibir, carpeta, esperar: () => andando ?? Promise.resolve(), mover, cerrar() { vivo = false; clearTimeout(reloj); } };
}
module.exports = { crearFondos, huellaDe, extDe, HUELLA, EXT };

},
"motor/automatico.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const GRACIA = 3000; // el video avisa cuando termina; si no avisa, se espera esto de más
const cada = v => { const n = Math.round(Number(v) * 10) / 10; return v !== null && v !== '' && n >= 1 && n <= 3600 ? n : null; };
function crearAutomatico({ pasar, ahora = Date.now, poner = setTimeout, quitar = clearTimeout }) {
  let clave = null, reloj = null, hasta = 0, queda = 0, pausa = false, que = null, desde = 0;
  const soltar = () => { quitar(reloj); reloj = null; }, armar = ms => { soltar(); queda = ms; hasta = ahora() + ms; reloj = poner(() => { reloj = null; clave = null; pasar(); }, ms); reloj?.unref?.(); };
  function mirar(e, pantallas = 0) {
    const x = e.vivo?.item, seg = x?.tipo === 'presentacion' ? cada(x.segundos) : null; if (!seg) { soltar(); clave = que = null; return; }
    const f = x.diapositivas[e.vivo.i]?.fondo, video = f?.tipo === 'video', k = JSON.stringify([e.vivo.turno, x.presentacion, e.vivo.i, e.vuelta, seg, video && pantallas, f?.archivo]);
    if (k !== clave) { clave = k; que = { seg, video, archivo: f?.archivo ?? null, pantallas }; desde = ahora(); pausa = e.pausa; const ms = video ? (f.duracion || seg) * 1000 + (pantallas ? GRACIA : 0) : seg * 1000; if (pausa) { soltar(); queda = ms; } else armar(ms); }
    else if (e.pausa !== pausa) { pausa = e.pausa; if (pausa) { queda = Math.max(0, hasta - ahora()); soltar(); } else armar(Math.max(200, queda)); }
  }
  function fin(archivo) { if (!que?.video || pausa || archivo !== que.archivo || ahora() - desde < 400) return; soltar(); clave = null; pasar(); }
  const estado = () => que && { cada: que.seg, video: que.video, pausa, queda: Math.max(0, (pausa ? queda : hasta - ahora()) - (que.video && que.pantallas ? GRACIA : 0)) };
  return { mirar, fin, estado, cerrar: soltar };
}
module.exports = { crearAutomatico, cada };

},
"propio/control.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
class C extends require('node:events') { vista() { return { piden: [], celulares: [] }; } avisar() {} mirar() {} aceptar() {} rechazar() {} quitar() {} nombrar() {} cerrar() {} } module.exports = { crearControl: () => new C(), firmaDe: () => null };
},
"propio/opciones.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path');
const { limpiarLetra } = require('./canciones.cjs');
const { ACCIONES, deSiempre } = require('../mando/notas.js');
const TRANS = ['ninguna', 'fundido', 'cubrir', 'cubo', 'caer', 'hexagonos', 'iris', 'pagina', 'empujar', 'descubrir', 'barrer'], LADOS = ['derecha', 'izquierda', 'arriba', 'abajo'], ESQUINAS = ['arriba izquierda', 'arriba derecha', 'abajo izquierda', 'abajo derecha'];
const FORMATOS = ['HH:mm', 'HH:mm:ss', 'h:mm', 'h:mm:ss', 'hh:mm', 'hh:mm:ss', 'medida'], CUENTAS = ['auto', 'h:mm:ss', 'h:mm', 'm:ss'];
const elegir = (v, ops, si) => ops.includes(v) ? v : si, num = (v, a, b, si) => Number.isFinite(v) && v >= a && v <= b ? v : si, sino = (v, si) => typeof v === 'boolean' ? v : si, color = (v, si) => /^#[0-9a-f]{6}$/i.test(v) ? v : si, hora = (v, si) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : si;
const letra = (l, si = null) => l === undefined ? si : limpiarLetra(l), texto = (v, n = 200) => typeof v === 'string' ? v.slice(0, n) : '', entero = (v, a, b, si) => Number.isInteger(v) && v >= a && v <= b ? v : si;
const transiciones = (t = {}) => Object.fromEntries(['diapositiva', 'negro', 'limpiar', 'logo'].map(k => [k, { tipo: elegir(t?.[k]?.tipo, TRANS, 'fundido'), ms: num(t?.[k]?.ms, 0, 10000, 500), entrada: num(t?.[k]?.entrada, 0, 100, 42), salida: num(t?.[k]?.salida, 0, 100, 42), lado: elegir(t?.[k]?.lado, LADOS, 'derecha'), ...(k === 'diapositiva' && { fijar: sino(t?.[k]?.fijar, true) }) }]));
const alertas = (a, g) => { a ??= {}; return { ...(g && { guarderia: sino(a.guarderia, true), letraGuarderia: letra(a.letraGuarderia), guarderiaFondo: color(a.guarderiaFondo, '#c62828'), guarderiaOpacidad: num(a.guarderiaOpacidad, 0, 100, 90), guarderiaLugar: elegir(a.guarderiaLugar, ESQUINAS, 'abajo derecha'), quitar: num(a.quitar, 0, 3600, 0) }),
  mensaje: sino(a.mensaje, true), letraMensaje: letra(a.letraMensaje), mensajeFondo: color(a.mensajeFondo, '#c62828'), mensajeOpacidad: num(a.mensajeOpacidad, 0, 100, 90), mensajeLugar: elegir(a.mensajeLugar, ['arriba', 'abajo'], 'abajo'), velocidad: elegir(a.velocidad, ['lenta', 'media', 'rápida'], 'media') }; };
const detras = x => ({ fondo: elegir(x?.fondo, ['no', 'mismo', 'color'], 'mismo'), color: color(x?.color, '#000000'), forma: elegir(x?.forma, ['franja', 'ovalo', 'arco'], 'franja'), bordes: elegir(x?.bordes, ['difuminados', 'definidos'], 'difuminados'), transparencia: num(x?.transparencia, 0, 95, 0) });
const tema = v => typeof v === 'number' || (typeof v === 'string' && v) ? v : null, monitor = v => Number.isFinite(v) || v === 'medida' || v === 'prueba' ? v : null;
const lados = (m, si) => ({ izq: num(m?.izq, 0, 45, si), der: num(m?.der, 0, 45, si), arr: num(m?.arr, 0, 45, si), aba: num(m?.aba, 0, 45, si) });
const px = (v, a, b, si) => Number.isFinite(v) && v >= a && v <= b ? Math.round(v) : si;
const comun = x => ({
  monitor: monitor(x.monitor), monitorNombre: texto(x.monitorNombre, 100), posicion: { x: px(x.posicion?.x, -30000, 30000, 0), y: px(x.posicion?.y, -30000, 30000, 0), ancho: px(x.posicion?.ancho, 100, 16000, 1280), alto: px(x.posicion?.alto, 100, 16000, 720) }, margenes: lados(x.margenes, 0),
  etiqueta: sino(x.etiqueta, false), letraEtiqueta: letra(x.letraEtiqueta), numeros: sino(x.numeros, false), letraNumeros: letra(x.letraNumeros), verReferencia: sino(x.verReferencia, true), letraReferencia: letra(x.letraReferencia),
  cita: 2, referencia: x.referencia === 'pasaje' && x.cita !== 2 ? 'despues' : elegir(x.referencia, ['antes', 'despues', 'pasaje'], 'despues'), sangria: sino(x.sangria, false), espacio: sino(x.espacio, false), soloReferencia: sino(x.soloReferencia, false),
});
function revisar(o = {}) {
  o ??= {}; const p = o.publico ?? {}, a = o.alterna ?? {}, m = o.musicos ?? {}, v = o.avanzado ?? {};
  const r = {
    publico: { ...comun(p), alfa: monitor(p.alfa), base: letra(p.base), sinLogo: sino(p.sinLogo, false), temaCancion: tema(p.temaCancion), letra: letra(p.letra), derechos: sino(p.derechos, false), letraDerechos: letra(p.letraDerechos), licencia: texto(p.licencia), derechosPrimera: sino(p.derechosPrimera, true),
      biblia: sino(p.biblia, true), temaBiblia: tema(p.temaBiblia), letraBiblia: letra(p.letraBiblia, { alinear: 'derecha' }), pasajeCompleto: sino(p.pasajeCompleto, false), abreviar: sino(p.abreviar, false), cortar: sino(p.cortar, true), lineas: [0, 2, 3, 4].includes(p.lineas) ? p.lineas : 3, repartir: sino(p.repartir, true), minimo: num(p.minimo, 20, 100, 50), transiciones: transiciones(p.transiciones), alertas: alertas(p.alertas, true) },
    alterna: { ...comun(a), activa: sino(a.activa, false) || monitor(a.monitor) !== null, alfa: monitor(a.alfa), base: letra(a.base, { tamano: 60, lugar: 'abajo' }), fondo: elegir(a.fondo, ['camara', 'mismo', 'negro'], 'camara'), camara: texto(a.camara), medios: sino(a.medios, true), detras: sino(a.detras, false), detrasCancion: detras(a.detrasCancion), detrasBiblia: detras(a.detrasBiblia), temaCancion: tema(a.temaCancion), letra: letra(a.letra), temaBiblia: tema(a.temaBiblia), letraBiblia: letra(a.letraBiblia), transiciones: transiciones(a.transiciones), alertas: alertas(a.alertas, true) },
    musicos: { ...comun(m), activa: sino(m.activa, false) || monitor(m.monitor) !== null, biblia: sino(m.biblia, true), etiqueta: sino(m.etiqueta, true), base: letra(m.base, { tamano: 130 }), fondo: elegir(m.fondo, ['mismo', 'negro'], 'negro'), seguir: sino(m.seguir, false), letra: letra(m.letra), letraBiblia: letra(m.letraBiblia), siguiente: sino(m.siguiente, true), letraSigue: letra(m.letraSigue), sigueFondo: color(m.sigueFondo, '#000000'), sigueOpacidad: num(m.sigueOpacidad, 0, 100, 0), dosLineas: sino(m.dosLineas, true),
      reloj: sino(m.reloj, true), letraReloj: letra(m.letraReloj), relojFondo: color(m.relojFondo, '#000000'), relojOpacidad: num(m.relojOpacidad, 0, 100, 0), relojLugar: elegir(m.relojLugar, ESQUINAS, 'arriba derecha'), relojFormato: elegir(m.relojFormato, FORMATOS, 'HH:mm'), relojMedida: texto(m.relojMedida, 40) || 'HH:nn',
      cuenta: sino(m.cuenta, false), letraCuenta: letra(m.letraCuenta), cuentaFondo: color(m.cuentaFondo, '#000000'), cuentaOpacidad: num(m.cuentaOpacidad, 0, 100, 0), cuentaLugar: elegir(m.cuentaLugar, ESQUINAS, 'arriba izquierda'), cuentaFormato: elegir(m.cuentaFormato, CUENTAS, 'h:mm:ss'), pasarse: sino(m.pasarse, true), transiciones: transiciones(m.transiciones ?? { diapositiva: { tipo: 'ninguna', ms: 0 } }), alertas: alertas(m.alertas, false) },
    intervalos: (Array.isArray(o.intervalos) ? o.intervalos : []).slice(0, 50).map(i => ({ dia: num(i?.dia, 0, 6, 0), inicio: hora(i?.inicio, '10:00'), fin: hora(i?.fin, '12:00') })),
    midi: { entrada: texto(o.midi?.entrada), canal: entero(o.midi?.canal, 0, 16, 0), salida: texto(o.midi?.salida), canalSalida: entero(o.midi?.canalSalida, 1, 16, 1), notas: Object.fromEntries(ACCIONES.map(([k]) => [k, o.midi?.notas?.[k] === null ? null : entero(o.midi?.notas?.[k], 0, 127, deSiempre()[k])])) },
    plantillas: [...new Set((Array.isArray(o.plantillas) ? o.plantillas : []).filter(t => typeof t === 'string' && t.trim()).map(t => t.trim().slice(0, 300)))].slice(0, 50),
    avanzado: { encender: sino(v.encender, false), avanzar: sino(v.avanzar, true), reemplazo: [...new Set((Array.isArray(v.reemplazo) ? v.reemplazo : []).filter(t => typeof t === 'string' && t.trim()).map(t => t.trim().slice(0, 100)))].slice(0, 20) },
  };
  const usados = new Set(); for (const c of ['publico', 'alterna', 'musicos']) for (const k of ['monitor', 'alfa']) { const x = r[c][k]; if (typeof x !== 'number') continue; if (usados.has(x)) r[c][k] = null; else usados.add(x); }
  for (const c of ['publico', 'alterna']) if (r[c].alfa === 'medida') r[c].alfa = null; return r;
}
function crearOpciones({ carpeta }) {
  const archivo = path.join(carpeta, 'opciones.json'); let o;
  try { o = JSON.parse(fs.readFileSync(archivo, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') try { fs.copyFileSync(archivo, archivo + '.dañado'); } catch { /* sigue con los valores de siempre */ } }
  o = revisar(o);
  return { existe: () => fs.existsSync(archivo), respaldar: () => { try { fs.copyFileSync(archivo, archivo + '.antes'); } catch { /* todavía no había */ } }, leer: () => structuredClone(o), guardar(n) { n = revisar(n); fs.mkdirSync(carpeta, { recursive: true }); fs.writeFileSync(archivo + '.nuevo', JSON.stringify(n, null, 1)); fs.renameSync(archivo + '.nuevo', archivo); o = n; return structuredClone(o); } };
}
module.exports = { crearOpciones, revisar, TRANS };

},
"mando/notas.js": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
(function (raiz, f) { const m = f(); if (typeof module === 'object' && module.exports) module.exports = m; else raiz.Notas = m; })(globalThis, () => {
  const ACCIONES = [['logoSi', 0, 'Logo'], ['logoNo', 1, 'Quitar logo'], ['negroSi', 2, 'Negro'], ['negroNo', 3, 'Quitar negro'], ['limpiarSi', 4, 'Limpiar'], ['limpiarNo', 5, 'Volver la letra'],
    ['listaAntes', 6, 'Elemento anterior'], ['listaSigue', 7, 'Elemento siguiente'], ['antes', 8, 'Diapositiva anterior'], ['sigue', 9, 'Diapositiva siguiente'], ['inicio', 10, 'Inicio de la canción'], ['repetir', 11, 'Inicio de la diapositiva'],
    ['pausar', 12, 'Pausar o seguir'], ['tocar', 13, 'Reproducir'], ['pausa', 14, 'Pausa'], ['lista', 15, 'Elemento N.º'], ['diapositiva', 16, 'Diapositiva N.º']];
  const deSiempre = () => Object.fromEntries(ACCIONES.map(([k, n]) => [k, n]));
  const ORDEN = { logoSi: ['capa', { cual: 'logo', si: true }], logoNo: ['capa', { cual: 'logo', si: false }], negroSi: ['capa', { cual: 'negro', si: true }], negroNo: ['capa', { cual: 'negro', si: false }], limpiarSi: ['capa', { cual: 'limpio', si: true }], limpiarNo: ['capa', { cual: 'limpio', si: false }],
    listaAntes: ['moverLista', { hacia: 'anterior' }], listaSigue: ['moverLista', { hacia: 'siguiente' }], antes: ['mover', { hacia: 'anterior' }], sigue: ['mover', { hacia: 'siguiente' }], inicio: ['extremo', { cual: 'inicio' }], repetir: ['repetirDiapositiva', {}], pausar: ['reproducir', { modo: 'cambiar' }], tocar: ['reproducir', { modo: 'si' }], pausa: ['reproducir', { modo: 'no' }] };
  function leer(datos, canal = 0) { const [s, nota, vel] = datos; return (s & 0xf0) === 0x90 && vel > 0 && (!canal || (s & 15) + 1 === canal) ? { nota, vel } : null; }
  function orden({ nota, vel }, notas) { const k = ACCIONES.find(([c]) => notas[c] === nota)?.[0]; return !k ? null : k === 'lista' ? ['numeroLista', { n: vel }] : k === 'diapositiva' ? ['numeroDiapositiva', { n: vel }] : ORDEN[k]; }
  function cambios(a, b, notas) {
    const r = [], n = (k, v = 127) => { if (Number.isInteger(notas[k])) r.push([notas[k], v]); }; if (!a) return r;
    const lugar = e => e.vivo?.clave ? e.lista.findIndex(x => x.clave === e.vivo.clave) + 1 : 0, nuevo = b.vivo && (b.vivo.clave !== a.vivo?.clave || b.vivo.item.titulo !== a.vivo?.item.titulo), l = lugar(b);
    if (nuevo && l && l < 128) n('lista', l); if (b.vivo && b.vivo.i < 127 && (nuevo ? b.vivo.i > 0 : b.vivo.i !== a.vivo.i)) n('diapositiva', b.vivo.i + 1);
    for (const [c, k] of [['logo', 'logo'], ['negro', 'negro'], ['limpio', 'limpiar']]) if (a[c] !== b[c]) n(k + (b[c] ? 'Si' : 'No')); return r;
  }
  return { ACCIONES, deSiempre, leer, orden, cambios };
});

},
"nube/cuenta.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), http = require('node:http'), crypto = require('node:crypto');
const URL_BASE = 'https://awjkpafyrcblglnvmkyp.supabase.co', CLAVE = 'sb_publishable_POJ4tKW3DWWo3BZvT0MiGw_0ag53ZEv'; // es pública, la misma de la web: los permisos los pone la base
const PORTERO = ''; // el almacén propio de fondos no se usa: viajan por el catálogo. Vacío, para que la sesión nunca salga hacia una dirección que no es nuestra
const falla = (m, mas) => Object.assign(new Error(m), mas);
function crearCuenta({ archivo, cifrar, descifrar, abrirNavegador, base = URL_BASE, espera = 5 * 60000 }) {
  let sesion = null, vencio = false, renovando = null, entrando = null;
  try { sesion = JSON.parse(descifrar(fs.readFileSync(archivo))); } catch { /* sin sesión guardada */ }
  function recordar(s) { sesion = s; vencio = false; if (!s) { fs.rmSync(archivo, { force: true }); return; } fs.writeFileSync(archivo + '.nuevo', cifrar(JSON.stringify(s))); fs.renameSync(archivo + '.nuevo', archivo); }
  async function pedir(url, op) { try { return await fetch(url, { ...op, signal: AbortSignal.timeout(20000) }); } catch { throw falla('No hay conexión con Keynonia', { red: true }); } }
  async function canjear(tipo, cuerpo) {
    const r = await pedir(`${base}/auth/v1/token?grant_type=${tipo}`, { method: 'POST', headers: { apikey: CLAVE, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }), d = await r.json().catch(() => ({}));
    if (!r.ok) throw falla('No se pudo iniciar sesión en Keynonia', { estado: r.status, red: r.status >= 500 });
    recordar({ token: d.access_token, renovar: d.refresh_token, vence: Date.now() + d.expires_in * 1000, usuario: d.user?.id, correo: d.user?.email ?? '', principal: d.user?.user_metadata?.org_principal ?? null });
  }
  async function token() {
    if (!sesion) throw falla('Primero entra con tu cuenta de Keynonia', { sinSesion: true });
    if (Date.now() > sesion.vence - 60000) {
      renovando ??= canjear('refresh_token', { refresh_token: sesion.renovar }).finally(() => { renovando = null; });
      try { await renovando; } catch (e) { if (e.estado >= 400 && e.estado < 500 && e.estado !== 429) { recordar(null); vencio = true; throw falla('Tu sesión de Keynonia terminó. Entra de nuevo.', { sinSesion: true }); } throw falla(e.message, { red: true }); }
    }
    return sesion.token;
  }
  async function api(ruta, op = {}) {
    const r = await pedir(`${base}/rest/v1/${ruta}`, { ...op, headers: { apikey: CLAVE, authorization: `Bearer ${await token()}`, 'content-type': 'application/json', ...op.headers } }), d = await r.json().catch(() => null);
    if (!r.ok) throw falla(r.status >= 500 ? 'Keynonia no responde ahora' : 'Keynonia no entregó los datos', { estado: r.status, red: r.status >= 500 }); return d;
  }
  async function leer(ruta) { const todo = []; for (let i = 0; ; i += 1000) { const p = await api(`${ruta}&limit=1000&offset=${i}`); todo.push(...p); if (p.length < 1000) return todo; } }
  const cancionCatalogo = id => api('rpc/obtener_cancion_catalogo', { method: 'POST', body: JSON.stringify({ p_id: id }) });
  const guardarEdicion = async f => (await api('proyectero_ediciones?on_conflict=organizacion_id,cancion_id,repertorio_id&select=actualizado', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(f) }))?.[0];
  const avisarLetra = async (org, cancion_id, repertorio_id) => { const r = await pedir(`${base}/realtime/v1/api/broadcast`, { method: 'POST', headers: { apikey: CLAVE, authorization: `Bearer ${await token()}`, 'content-type': 'application/json' }, body: JSON.stringify({ messages: [{ topic: 'mt-puesto-' + org, event: 'letra', payload: { cancion_id, repertorio_id } }] }) }); if (!r.ok) throw falla('No salió el aviso', { estado: r.status }); };
  const guardarFila = async (tabla, sobre, f) => (await api(`${tabla}?on_conflict=${sobre}&select=actualizado`, { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(f) }))?.[0];
  const avisar = (org, event) => mandar('/realtime/v1/api/broadcast', JSON.stringify({ messages: [{ topic: 'mt-puesto-' + org, event, payload: {} }] }));
  async function alPortero(metodo, ruta, cuerpo, mas = {}) { if (!PORTERO) throw falla('No hay conexión con la nube de fondos', { red: true }); const t = await token(); try { return await fetch(`${PORTERO}/${ruta}`, { method: metodo, body: cuerpo, headers: { authorization: `Bearer ${t}`, ...mas }, signal: AbortSignal.timeout(30 * 60000) }); } catch { throw falla('No hay conexión con la nube de fondos', { red: true }); } }
  const crearCancion = async (f, sobre) => (await api(`mis_canciones?on_conflict=${sobre}&select=id`, { method: 'POST', headers: { prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify(f) }))?.[0] ?? null;
  const crearArtista = async f => (await api('artistas?select=id,nombre', { method: 'POST', headers: { prefer: 'return=representation' }, body: JSON.stringify(f) }))[0];
  const contarDescarga = id => api('rpc/incrementar_descargas', { method: 'POST', body: JSON.stringify({ cancion_id: id }) });
  const nombre = async () => (await api(`profiles?select=nombre&id=eq.${encodeURIComponent(sesion?.usuario)}`))?.[0]?.nombre ?? null;
  async function mandar(ruta, cuerpo, tipo = 'application/json') { const r = await pedir(base + ruta, { method: 'POST', headers: { apikey: CLAVE, authorization: `Bearer ${await token()}`, 'content-type': tipo }, body: cuerpo }); if (!r.ok) throw falla('Keynonia no lo aceptó', { estado: r.status, red: r.status >= 500 }); return r; }
  const subirPortada = async (ruta, datos, tipo) => { await mandar('/storage/v1/object/portadas/' + ruta, datos, tipo); return `${base}/storage/v1/object/public/portadas/${ruta}`; };
  const avisarRevision = d => mandar('/functions/v1/enviar-cancion-revision', JSON.stringify(d));
  const revisiones = (que, d = {}) => { if (!['ver', 'iglesias', 'publicar', 'descartar'].includes(que)) throw falla('Orden desconocida'); return api('rpc/proyectero_revision_' + que, { method: 'POST', body: JSON.stringify(d) }); };
  function entrar() {
    entrando?.cancelar(); const secreto = crypto.randomBytes(48).toString('base64url'), huella = crypto.createHash('sha256').update(secreto).digest('base64url');
    return new Promise((bien, mal) => {
      let reloj; const s = http.createServer(async (q, r) => {
        const u = new URL(q.url, 'http://127.0.0.1'); if (u.pathname !== '/volver') { r.writeHead(404).end(); return; }
        const decir = t => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', connection: 'close' }); r.end(`<!doctype html><meta charset="utf-8"><title>Proyectero</title><body style="font:24px system-ui;text-align:center;margin-top:20vh;background:#1b1c1e;color:#fff">${t}`); };
        const codigo = u.searchParams.get('code'); if (!codigo) { decir('No se pudo entrar. Vuelve al Proyectero e inténtalo otra vez.'); return fin(falla('No se completó el inicio de sesión')); }
        try { await canjear('pkce', { auth_code: codigo, code_verifier: secreto }); decir('Listo. Vuelve al Proyectero.'); fin(); } catch (e) { decir('No se pudo entrar. Vuelve al Proyectero e inténtalo otra vez.'); fin(e); }
      });
      const fin = e => { clearTimeout(reloj); s.close(); if (entrando === yo) entrando = null; e ? mal(e) : bien(); }, yo = { cancelar: () => fin(falla('Inicio de sesión cancelado')) }; entrando = yo;
      s.on('error', () => fin(falla('No se pudo preparar el inicio de sesión')));
      s.listen(0, '127.0.0.1', () => { reloj = setTimeout(() => fin(falla('Pasó mucho tiempo sin completar el inicio de sesión')), espera); abrirNavegador(`${base}/auth/v1/authorize?${new URLSearchParams({ provider: 'google', redirect_to: `http://127.0.0.1:${s.address().port}/volver`, code_challenge: huella, code_challenge_method: 's256', prompt: 'select_account' })}`); });
    });
  }
  return { entrar, salir: () => { entrando?.cancelar(); recordar(null); }, quien: () => sesion && { usuario: sesion.usuario, correo: sesion.correo, principal: sesion.principal }, leer, cancionCatalogo, guardarEdicion, avisarLetra, guardarFila, avisar, archivo: alPortero, crearCancion, crearArtista, contarDescarga, nombre, subirPortada, avisarRevision, revisiones, vencida: () => vencio };
}
module.exports = { crearCuenta, URL_BASE, CLAVE };

},
"nube/biblioteca.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path');
const { sinTilde } = require('../datos/biblia.cjs'), { diapositivas, lineasDe, acomodar, componer: mezclar } = require('../datos/partes.js').Partes, { crearEdiciones, limpiar, limpiarFondo, limpiarSlides, mismoFondo, nombreDe } = require('./ediciones.cjs');
const { conJuntos, CUANTOS } = require('../motor/juntos.cjs');
const { crearCreador } = require('./crear.cjs'), { crearRevisiones } = require('./revisiones.cjs'), MAESTRA = 'bf0aa9e3b9e27d2c22e5ed7268502bc87b8bcfd2c343ee16a51c4bb5b95639c5', esMaestra = c => !!c && require('node:crypto').createHash('sha256').update(c.toLowerCase()).digest('hex') === MAESTRA; // la huella de la cuenta maestra: el programa es público. Quien manda es la base
const { quedoPuesto } = require('./pasado.cjs');
const portadaDe = require('./portadas.cjs').cual;
const FRESCO = 60000, id_ = x => encodeURIComponent(x), artista = c => c.artistas?.nombre || c.artista_nombre || '';
const ESTADO = { espera: 'Keynonia pide esperar un momento antes de abrir más canciones del catálogo', bloqueo: 'Keynonia pausó el catálogo por abrir muchas canciones seguidas', congelada: 'El catálogo está bloqueado para esta cuenta. Pide que la desbloqueen en Keynonia' };
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function crearBiblioteca({ cuenta, carpeta, copia, org: inicial = null, alElegir = () => {}, medios = () => [], camara = () => null, existe = fs.existsSync, achicar, huellaDe = async () => null }) {
  const ed = crearEdiciones({ cuenta, copia }), fresca = new Map(), abiertas = new Map(); let elegida = inicial;
  const guardarJson = (a, x) => { fs.mkdirSync(path.dirname(a), { recursive: true }); fs.writeFileSync(a + '.nuevo', JSON.stringify(x)); fs.renameSync(a + '.nuevo', a); };
  const quien = () => { const q = cuenta.quien(); if (!q) throw Object.assign(new Error('Primero entra con tu cuenta de Keynonia'), { sinSesion: true }); return q; };
  async function traer(clave, pedir) {
    const k = quien().usuario + '/' + clave, a = path.join(copia, k + '.json'), m = fresca.get(k); if (m && Date.now() - m.hora < FRESCO) return m;
    try { const r = { datos: await pedir(), hora: Date.now(), guardado: false }; fresca.set(k, r); try { guardarJson(a, r.datos); } catch { /* sin espacio: igual se usa */ } return r; }
    catch (e) { if (!e.red) throw e; try { return { datos: JSON.parse(fs.readFileSync(a, 'utf8')), hora: 0, guardado: true }; } catch { throw e; } }
  }
  function olvidar() { const q = cuenta.quien(); fresca.clear(); abiertas.clear(); elegida = null; alElegir(null); if (q?.usuario) { const quedan = ed.pendientes(q.usuario); fs.rmSync(path.join(copia, q.usuario), { recursive: true, force: true }); ed.reponer(quedan); } }

  const orgs = async () => (await traer('organizaciones', async () => (await cuenta.leer(`miembros?select=rol,activo,organizaciones(id,nombre)&user_id=eq.${id_(quien().usuario)}&order=created_at`)).filter(m => m.organizaciones).map(m => ({ id: m.organizaciones.id, nombre: m.organizaciones.nombre, rol: m.rol, activo: m.activo !== false })))).datos;
  async function org() { const l = await orgs(), o = l.find(x => x.id === elegida) ?? l.find(x => x.id === quien().principal) ?? l[0]; if (!o) throw new Error('Tu cuenta todavía no pertenece a una organización de Keynonia'); return o; }
  async function estado() { const q = cuenta.quien(); if (!q) return { correo: null, orgs: [], org: null, vencida: cuenta.vencida() }; 
    try { const l = await orgs(); return { correo: q.correo, maestra: esMaestra(q.correo), orgs: l, org: l.length ? (await org()).id : null }; }
    catch (e) { if (e.sinSesion) return { correo: null, orgs: [], org: null, vencida: true }; if (e.red) return { correo: q.correo, orgs: [], org: null, sinRed: true }; throw e; }
  }
  async function elegirOrg(id) { if (!(await orgs()).some(o => o.id === id)) throw new Error('No perteneces a esa organización'); elegida = id; alElegir(id); }

  const fila = (c, origen) => ({ id: c.id, origen, titulo: c.titulo, autor: artista(c), portada: portadaDe(c.portada_url), tono: c.tono || '', buscar: sinTilde([c.titulo, artista(c), ...(c.datos?.secciones ?? []).flatMap(lineasDe)].join(' ')) });
  const listaCatalogo = () => traer('catalogo', () => cuenta.leer('canciones?select=id,titulo,tono,portada_url,artistas(nombre)&aprobada=eq.true&order=created_at.desc,id'));
  async function catalogo() { await org(); const [r, m] = await Promise.all([listaCatalogo(), deOrg().catch(() => null)]), tengo = new Map((m?.datos ?? []).map(c => [c.origen_cancion_id, c.id])); return { guardado: r.guardado, canciones: r.datos.map(c => ({ ...fila(c, 'catalogo'), mia: tengo.get(c.id) ?? null })) }; }
  const CAMPOS = 'id,titulo,artista_nombre,tono,origen_cancion_id,portada_url,datos,artistas(nombre)';
  const deOrg = async () => { const o = await org(); return traer(`mis-${o.id}`, () => cuenta.leer(`mis_canciones?select=${CAMPOS}&organizacion_id=eq.${id_(o.id)}&order=created_at.desc,id`)); };
  async function mis() { const r = await deOrg(); return { guardado: r.guardado, canciones: r.datos.map(c => fila(c, 'mis')) }; }

  const armar = (c, origen, mas = {}) => ({ id: 'k:' + c.id, titulo: c.titulo, autor: artista(c), derechos: '', fondo: null, letra: null, agrupado: { n: 1, secciones: {} }, keynonia: { origen, id: c.id, catalogo: origen === 'catalogo' ? c.id : c.origen_cancion_id ?? null, repertorio: null, ...mas }, diapositivas: diapositivas(c.datos?.secciones) });

  const deCual = k => k.catalogo ?? k.id, firma = ss => { let h = 5381; for (const x of JSON.stringify((ss ?? []).map(s => [String(s.id ?? ''), lineasDe(s)]))) h = (h * 33 ^ x.codePointAt(0)) >>> 0; return h.toString(36); };
  const soloJuntos = e => Object.keys(e).every(q => q === 'juntos'), agrupada = (x, o) => conJuntos(x, x.keynonia.repertorio ? ed.ver(o, deCual(x.keynonia), x.keynonia.repertorio)?.juntos : 1);
  const conHuella = async f => { if (!f?.archivo) return f; const m = medios().find(x => x.archivo?.toLowerCase() === String(f.archivo).toLowerCase()); if (m?.huella) return { ...f, huella: m.huella }; const h = f.huella ?? (path.isAbsolute(f.archivo) && existe(f.archivo) ? await huellaDe(f.archivo).catch(() => null) : null); return h ? { ...f, huella: h } : f; };
  function aqui(f) { // el video o la imagen, buscado en la biblioteca de este computador
    if (!f || f.tipo === 'color') return f ?? null; if (f.tipo === 'camara') return camara(f); const l = medios().filter(m => m.tipo === f.tipo && m.archivo), n = nombreDe(f.archivo).toLowerCase(), m = (f.huella && l.find(x => x.huella === f.huella && existe(x.archivo))) || l.find(x => nombreDe(x.archivo).toLowerCase() === n && existe(x.archivo));
    return m ? { ...f, archivo: m.archivo, medio: m.id } : null;
  }
  function componer({ c, propias }, origen, mas, tope = 'repertorio') {
    const secciones = propias ?? c.datos?.secciones, x = armar({ ...c, datos: { secciones } }, origen, mas), k = deCual(x.keynonia), de = (n, rep) => tope !== 'nada' && (n === 'siempre' || tope !== 'siempre' && rep) ? ed.ver(mas.org, k, rep) : null;
    const siempre = de('siempre', null), repertorio = de('repertorio', x.keynonia.repertorio);
    for (const [nivel, e] of [['siempre', siempre], ['repertorio', repertorio]]) {
      if (!e || soloJuntos(e)) continue; (x.edicion ??= { nivel, letra: null, cambio: false }).nivel = nivel;
      if (e.titulo) { x.tituloOriginal = c.titulo; x.titulo = e.titulo; } for (const q of ['autor', 'derechos', 'letra']) if (q in e) x[q] = e[q]; const f = aqui(e.fondo); if (f) x.fondo = f;
    }
    if (!x.edicion) return x; const r = mezclar({ secciones: c.datos?.secciones, propias, siempre, repertorio }, x.agrupado);
    if (r.nivel) { x.edicion.letra = r.nivel; x.edicion.cambio = r.edicion.original !== firma(secciones); x.agrupado = r.edicion.agrupado ?? { n: 1, secciones: {} }; }
    x.diapositivas = r.diapositivas.map(({ fondo, ...d }) => { const g = aqui(fondo); return { ...d, ...(g ? { fondo: g } : fondo ? { fondoFalta: fondo } : {}) }; }); return x;
  }
  async function cruda(k) {
    const o = await org(); if (k.repertorio) { const x = (await deRep()).datos.find(r => r.id === k.repertorio)?.repertorio_canciones.find(y => y.mis_canciones?.id === k.id); if (!x) throw new Error('Esa canción ya no está en ese repertorio'); return { c: x.mis_canciones, propias: propiasDe(x), org: o }; }
    if (k.origen === 'catalogo') { const c = await delCatalogo(k.id), n = (await listaCatalogo().catch(() => null))?.datos.find(x => x.id === k.id); return { c: { ...c, artistas: c.artistas ?? n?.artistas }, propias: null, org: o }; }
    const c = (await deOrg()).datos.find(x => x.id === k.id); if (!c) throw new Error('Esa canción ya no está en Mis canciones'); return { c, propias: null, org: o };
  }
  const propiasDe = x => Array.isArray(x.datos_override?.secciones) ? x.datos_override.secciones : null, masDe = (k, o) => k.repertorio ? { org: o.id, repertorio: k.repertorio } : { org: o.id };
  async function vista(k) { const r = await cruda(k); return agrupada(componer(r, k.origen, masDe(k, r.org)), r.org.id); }
  async function preparar(k, modo) {
    if (modo !== 'siempre' && modo !== 'repertorio' || modo === 'repertorio' && !k.repertorio) throw new Error('Edición desconocida'); const r = await cruda(k); if (modo === 'siempre') { if (r.org.rol !== 'administrador') throw new Error('Editar permanentemente es solo para administradores de tu iglesia'); r.propias = null; }
    const mas = masDe(k, r.org), cual = deCual({ id: k.id, catalogo: k.origen === 'catalogo' ? k.id : r.c.origen_cancion_id ?? null }), rep = modo === 'siempre' ? null : k.repertorio; return { org: r.org.id, cual, rep, ya: ed.ver(r.org.id, cual, rep), firma: firma(r.propias ?? r.c.datos?.secciones), x: componer(r, k.origen, mas, modo), base: componer(r, k.origen, mas, modo === 'siempre' ? 'nada' : 'siempre') };
  }
  async function paraEditar({ de, modo }) { await ed.asegurar((await org()).id); const p = await preparar(de, modo); return { ...p.x, tiene: !!p.ya && !soloJuntos(p.ya) }; }
  const listo = async (p, datos) => ({ ...await ed.guardar(p.org, p.cual, p.rep, datos), cancion: p.cual });
  const conSuGrupo = (p, r) => { if (p.rep && p.ya?.juntos) r.juntos = p.ya.juntos; return Object.keys(r).length ? r : null; };
  async function editar({ de, modo, datos: n, siCambia = false }) {
    const p = await preparar(de, modo), r = {}; n = { ...n, fondo: await conHuella(n.fondo), diapositivas: await Promise.all((n.diapositivas ?? []).map(async d => d.fondo ? { ...d, fondo: await conHuella(d.fondo) } : d)) }; const l = limpiar(n) ?? {}; if (!l.titulo) throw new Error('Falta el título'); if (!l.diapositivas) throw new Error('Falta la letra');
    for (const q of ['titulo', 'autor', 'derechos']) if ((l[q] ?? '') !== p.base[q]) r[q] = l[q] ?? ''; if (JSON.stringify(l.letra ?? null) !== JSON.stringify(p.base.letra ?? null)) r.letra = l.letra ?? null;
    if (l.fondo ? !mismoFondo(l.fondo, p.base.fondo) : p.ya?.fondo) r.fondo = l.fondo ?? p.ya.fondo; // un video que no está en este computador no se pierde
    const ss = [...new Map([...p.base.diapositivas, ...p.x.diapositivas].map(d => [d.seccion.id, d.seccion])).values()], ds = limpiarSlides(acomodar((n.diapositivas ?? []).map(d => ({ ...d, lineas: d.lineas ?? [] })), ss)), igual = d => JSON.stringify([d.etiqueta, d.lineas, d.seccion?.id, nombreDe((d.fondo ?? d.fondoFalta)?.archivo), (d.fondo ?? d.fondoFalta)?.color, (d.fondo ?? d.fondoFalta)?.camara]);
    if (ds.map(igual).join() !== p.base.diapositivas.map(igual).join()) Object.assign(r, { diapositivas: ds, original: p.firma, agrupado: p.x.agrupado });
    if (siCambia && !Object.keys(r).length) return { compartida: true, motivo: null, cancion: p.cual }; return listo(p, conSuGrupo(p, r));
  }
  const sinEditar = async ({ de, modo }) => { const p = await preparar(de, modo); return listo(p, conSuGrupo(p, {})); };
  async function fondo(de, f) { if (!limpiarFondo(f)) return null; const p = await preparar(de, 'repertorio'), e = { ...p.ya, fondo: limpiarFondo(await conHuella(f)), todos: true }; if (e.diapositivas) e.diapositivas = e.diapositivas.map(({ fondo: _, ...d }) => d); return listo(p, e); }
  async function agrupar(de, n) { if (!CUANTOS.includes(n)) throw new Error('Se agrupan de 1 a 4 slides'); const p = await preparar(de, 'repertorio'), { juntos, ...e } = p.ya ?? {}; if (n > 1) e.juntos = n; return listo(p, Object.keys(e).length ? e : null); }
  async function fondosUsados(abierto) { const o = await org(); if (!o.activo) return []; await ed.asegurar(o.id); const h = hoy(), van = new Set((await deRep()).datos.filter(x => x.id === abierto || !x.fecha || x.fecha >= h).map(x => x.id)); return { fondos: ed.fondos(o.id, id => van.has(id)), repertorios: van }; }
  const ediciones = async () => { if (!cuenta.quien()) return []; return ed.sincronizar((await org()).id); };
  async function delCatalogo(id) {
    await org(); if (abiertas.has(id)) return abiertas.get(id); // abrirla de nuevo no cuenta otra vez
    const p = cuenta.cancionCatalogo(id).then(r => { if (!r?.ok || !r.cancion) throw new Error(ESTADO[r?.estado] ?? 'Esa canción ya no está en el catálogo'); return r.cancion; }); abiertas.set(id, p); p.catch(() => abiertas.delete(id)); return p;
  }
  async function cancion({ origen, id }) { await ed.asegurar((await org()).id); return vista({ origen, id }); }

  const REP = `id,titulo,fecha,horario,descripcion,repertorio_canciones(id,orden,datos_override,mis_canciones(${CAMPOS}))`;
  const enOrden = r => [...r.repertorio_canciones].sort((a, b) => a.orden - b.orden).filter(x => x.mis_canciones);
  async function idsRepertorios() { if (!cuenta.quien()) return []; const o = await org(); return o.activo ? (await cuenta.leer(`repertorios?select=id&organizacion_id=eq.${id_(o.id)}&order=fecha.desc.nullsfirst,id`)).slice(0, 49).map(r => r.id) : []; }
  async function comoEsta(id) { const [r] = await cuenta.leer(`repertorios?select=id,titulo,repertorio_canciones(id,orden,cancion_id)&id=eq.${id_(id)}&order=id`); return r ? { titulo: r.titulo, firma: [...r.repertorio_canciones].sort((a, b) => a.orden - b.orden).map(x => x.cancion_id).join() } : null; }
  const iglesia = async () => { if (!cuenta.quien()) return null; const o = await org(); return o.activo ? o.id : null; };
  async function puesto() { const o = await iglesia(); if (!o) return null; const [f] = await cuenta.leer(`mt_repertorio_puesto?select=repertorio_id,cancion_id,abierto,actualizado&organizacion_id=eq.${id_(o)}`); if (!f) return null; const p = { rep: f.repertorio_id, cancion: f.cancion_id, abierto: f.abierto, sello: f.actualizado };
    if (p.abierto && Date.now() - Date.parse(p.sello) >= 2 * 3600e3 && quedoPuesto({ fecha: await fecha(p.rep), sello: p.sello })) { p.pasado = true; p.sello += ' pasado'; } return p; }
  const fecha = async id => (await cuenta.leer(`repertorios?select=fecha&id=eq.${id_(id)}`))[0]?.fecha ?? null; // siempre de la nube
  const deRep = async () => { const o = await org(); if (!o.activo) return { datos: [], guardado: false }; return traer(`rep-${o.id}`, () => cuenta.leer(`repertorios?select=${REP}&organizacion_id=eq.${id_(o.id)}&order=fecha.desc,id`)); };
  async function repertorios() {
    const r = await deRep(), h = hoy(), f = x => x.fecha || '', l = r.datos.map(x => ({ id: x.id, titulo: x.titulo, fecha: x.fecha, horario: x.horario || '', descripcion: x.descripcion || '', canciones: enOrden(x).length, portadas: enOrden(x).slice(0, 4).map(y => y.mis_canciones.portada_url || null), actual: !x.fecha || x.fecha >= h }));
    return { guardado: r.guardado, actuales: l.filter(x => x.actual).sort((a, b) => f(a).localeCompare(f(b))), anteriores: l.filter(x => !x.actual).sort((a, b) => f(b).localeCompare(f(a))) };
  }
  async function repertorio(id, alDia = false) {
    const o = await org(); if (alDia) fresca.delete(quien().usuario + '/rep-' + o.id); const q = await deRep(), r = q.datos.find(x => x.id === id); if (!r) throw Object.assign(new Error('Ese repertorio ya no está en Keynonia'), { red: !!q.guardado }); await ed.asegurar(o.id);
    return { id, titulo: r.titulo, guardado: !!q.guardado, canciones: enOrden(r).map(x => agrupada(componer({ c: x.mis_canciones, propias: propiasDe(x) }, 'mis', { org: o.id, repertorio: id }), o.id)) };
  }
  const soltarMis = async () => { fresca.delete(quien().usuario + '/mis-' + (await org()).id); }, creador = crearCreador({ cuenta, org, deOrg, listaCatalogo, delCatalogo, soltarMis, editar, achicar }), revisiones = crearRevisiones({ cuenta, firma });
  const conUrl = l => l.map(({ url, ...x }) => ({ ...x, portada: portadaDe(url) })), maestra = f => async (...p) => { if (!esMaestra(cuenta.quien()?.correo)) throw new Error('Solo la cuenta maestra ve las revisiones'); return f(...p); };
  return { agregar: creador.agregar, crear: creador.crear, leerPortada: creador.leerPortada, artistas: creador.artistas, parecidas: async t => conUrl(await creador.parecidas(t)),
    revisiones: maestra(async () => { const r = await revisiones.lista(); return { pendientes: conUrl(r.pendientes), revisadas: conUrl(r.revisadas) }; }), alcance: maestra(revisiones.alcance), publicar: maestra(revisiones.publicar), descartar: maestra(revisiones.descartar), estado, elegirOrg, laOrg: org, aqui, conHuella, fondosUsados, catalogo, mis, cancion, vista, deCual, agrupar, fondo, paraEditar, editar, sinEditar, ediciones, guardado: ed.guardado, repertorios, repertorio, idsRepertorios, comoEsta, fecha, iglesia, puesto, olvidar };
}
module.exports = { crearBiblioteca };

},
"datos/partes.js": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
(g => {
  const ACORDE = /^\(?[A-G](#|b)?(maj|min|m|M|dim|aug|sus|add)?\d*(sus\d?|add\d+|b\d+|#\d+)*(\/[A-G](#|b)?)?\)?$/;
  function linea(cruda) {
    const l = String(cruda ?? '').replace(/\[[^\]]*\]/g, '').replace(/_+/g, '').replace(/\s+/g, ' ').trim();
    if (!/\p{L}/u.test(l) || INDICACION.test(l)) return ''; const p = l.split(' '); return (p.length > 1 || /[\d²]/.test(l)) && p.every(x => ACORDE.test(x.replace('²', '2')) || /^[-|/]+$/.test(x)) ? '' : l;
  }
  const INDICACION = /^\((intro|interludio|instrumental|solo|outro|final)( (de )?(guitarra|piano|teclado|bajo|bater[ií]a|sintetizador|instrumental))*\)$/i;
  const lineasDe = s => String(s?.contenido ?? '').split(/\r?\n/).map(linea).filter(Boolean);
  const tope = n => [1, 2, 3, 4].includes(n) ? n : 1;
  const contar = ds => { let n = 0; return ds.map(d => ({ ...d, n: n = d.slide === 1 ? 1 : n + 1 })); };
  function conIds(ds) {
    const usados = new Set(), l = ds.map(d => { const ids = (Array.isArray(d.ids) ? d.ids : []).filter(x => typeof x === 'string' && x && !usados.has(x) && usados.add(x)); return { ...d, ids }; });
    for (const d of l) if (!d.ids.length) { let x = (d.seccion?.id ?? '') + '#' + (d.slide || 1); while (usados.has(x)) x += "'"; usados.add(x); d.ids = [x]; } return contar(l);
  }
  function diapositivas(secciones, grupo) {
    return contar((Array.isArray(secciones) ? secciones : []).flatMap(s => {
      const seccion = { id: String(s.id ?? ''), nombre: String(s.nombre ?? '').trim() || 'Sección', nota: Number.isInteger(s.midiNote) ? s.midiNote : null }, ls = lineasDe(s), n = tope(grupo?.secciones?.[seccion.id] ?? grupo?.n);
      if (!ls.length) return [{ etiqueta: seccion.nombre, lineas: [], seccion, slide: 1, hasta: 1, ids: [seccion.id + '#1'] }]; // Intro, Interludio…: un slide vacío, el 1. Se proyecta solo el fondo
      const r = []; for (let i = 0; i < ls.length; i += n) r.push({ etiqueta: i ? null : seccion.nombre, lineas: ls.slice(i, i + n), seccion, slide: i + 1, hasta: Math.min(i + n, ls.length), ids: ls.slice(i, i + n).map((_, k) => seccion.id + '#' + (i + k + 1)) }); return r;
    }));
  }
  function reagrupar(ds, grupo) {
    const ss = []; for (const d of ds) { if (!ss.length || d.etiqueta || ss.at(-1).seccion.id !== d.seccion.id) ss.push({ seccion: d.seccion, nombre: d.etiqueta, ls: [] }); const ls = d.lineas.filter(l => l.trim()); ss.at(-1).ls.push(...(ls.length ? ls : [null]).map((l, k) => ({ l, fondo: d.fondo, id: d.ids?.[k] }))); }
    return conIds(ss.flatMap(s => {
      const n = tope(grupo?.secciones?.[s.seccion.id] ?? grupo?.n), r = [];
      s.ls.forEach(({ l, fondo, id }, i) => { const u = r.at(-1); if (l !== null && u?.lineas.length && u.lineas.length < n) { u.lineas.push(l); u.hasta = i + 1; if (id) u.ids.push(id); } else r.push({ etiqueta: i ? null : s.nombre ?? s.seccion.nombre, lineas: l === null ? [] : [l], seccion: s.seccion, slide: i + 1, hasta: i + 1, ids: id ? [id] : [], ...(fondo ? { fondo } : {}) }); }); return r;
    }));
  }
  function acomodar(ds, secciones = []) {
    const igual = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase(), nueva = n => ({ id: 'x:' + n, nombre: n || 'Sección', nota: null }); let ult = null, antes = null, cuenta = 0;
    return conIds(ds.map(d => {
      const e = d.etiqueta, mia = d.seccion, otra = () => secciones.find(x => igual(x.nombre, e)) ?? nueva(e);
      const s = !e ? ult ?? mia ?? secciones[0] ?? nueva('') : mia && (mia.id !== antes || igual(e, mia.nombre)) ? mia : otra();
      if (e) cuenta = 0; ult = s; antes = mia?.id ?? s.id; const n = d.lineas.filter(l => l.trim()).length || 1, r = { ...d, seccion: s, slide: cuenta + 1, hasta: cuenta + n }; cuenta += n; return r;
    }));
  }
  const numero = (d, i) => d.seccion ? d.n || 1 : i + 1;
  const buscar = (ds, seccion, slide) => ds.findIndex(d => d.seccion?.id === seccion && Math.max(1, slide) <= Math.max(1, d.hasta));
  function componer({ secciones, propias = null, siempre = null, repertorio = null }, grupo) {
    propias = Array.isArray(propias) ? propias : null; const base = propias ?? secciones, conocidas = new Map(diapositivas(base).map(d => [d.seccion.id, d.seccion]));
    let ds = diapositivas(base, grupo), nivel = null, edicion = null;
    for (const [n, e] of [['siempre', siempre], ['repertorio', repertorio]]) {
      if (!e) continue;
      if (Array.isArray(e.diapositivas) && e.diapositivas.some(conLetra) && !(n === 'siempre' && propias)) {
        nivel = n; edicion = e; ds = acomodar(e.diapositivas.filter(d => Array.isArray(d?.lineas)).map(d => ({ ...d, lineas: d.lineas.map(String) })), [...conocidas.values()]).map(d => ({ ...d, seccion: conocidas.get(d.seccion.id) ?? { ...d.seccion, nota: null }, fija: true })); // editada: sus identidades ya no cambian
      }
      if (e.todos) ds = ds.map(({ fondo, ...d }) => d);
    }
    return { diapositivas: ds, nivel, edicion };
  }
  const conLetra = d => Array.isArray(d?.lineas) && d.lineas.some(l => String(l).trim());
  function hallarMarca(ds, { seccion, slide, texto, id }) {
    const n = Math.max(1, slide | 0), t = String(texto ?? '').trim().toLowerCase(), l = ds.flatMap((d, i) => d.seccion?.id === seccion ? [{ i, d }] : []), lineas = d => conLetra(d) ? d.lineas.filter(x => x.trim()).map(x => x.trim().toLowerCase()) : [''];
    if (id) {
      const mio = ds.findIndex(d => d.ids?.includes(id)); if (mio >= 0 && (ds[mio].fija || !t || lineas(ds[mio]).includes(t))) return mio;
      const otras = t ? l.filter(({ d }) => lineas(d).includes(t)) : []; return otras.length === 1 ? otras[0].i : mio;
    }
    const justo = l.filter(({ d }) => n >= Math.max(1, d.slide) && n <= Math.max(1, d.hasta)); if (texto === undefined || texto === null) return justo[0]?.i ?? -1;
    const igual = justo.find(({ d }) => lineas(d)[n - Math.max(1, d.slide)] === t); if (igual) return igual.i;
    const otras = t ? l.filter(({ d }) => lineas(d).includes(t)) : []; return otras.length === 1 ? otras[0].i : justo[0]?.i ?? -1;
  }
  g.Partes = { componer, hallarMarca, linea, lineasDe, diapositivas, reagrupar, acomodar, numero, buscar };
})(typeof module === 'object' ? module.exports = {} : globalThis);

},
"nube/ediciones.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path');
const { limpiarLetra } = require('../propio/canciones.cjs');
const TABLA = 'proyectero_ediciones', MARGEN = 30000, clave = (cancion, rep) => cancion + '|' + (rep ?? '');
const texto = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : undefined, nombreDe = a => String(a ?? '').split(/[\\/]/).pop();
function limpiarFondo(f) {
  if (f?.tipo === 'color') return /^#[0-9a-f]{6}$/i.test(f.color) ? { tipo: 'color', color: f.color } : null; if (f?.tipo === 'camara') return typeof f.camara === 'string' && f.camara ? { tipo: 'camara', camara: f.camara.slice(0, 60), titulo: texto(f.titulo, 80) ?? '', dispositivo: texto(f.dispositivo, 300) ?? '' } : null; // cada computador la busca entre sus cámaras
  if (!['video', 'imagen'].includes(f?.tipo) || !f.archivo) return null;
  return { tipo: f.tipo, archivo: nombreDe(f.archivo).slice(0, 260), ...(typeof f.huella === 'string' && f.huella ? { huella: f.huella.slice(0, 200) } : {}), titulo: texto(f.titulo, 200) ?? '', proporcion: texto(f.proporcion, 20) ?? 'llenar', volumen: 0, repetir: true };
}
const mismoFondo = (a, b) => JSON.stringify([a?.tipo, a?.color, a?.camara, nombreDe(a?.archivo).toLowerCase()]) === JSON.stringify([b?.tipo, b?.color, b?.camara, nombreDe(b?.archivo).toLowerCase()]);
const limpiarSlides = ds => (Array.isArray(ds) ? ds : []).slice(0, 1000).map(d => { const f = limpiarFondo(d?.fondo ?? d?.fondoFalta), s = d?.seccion; return { etiqueta: texto(d?.etiqueta, 80) || null, lineas: (Array.isArray(d?.lineas) ? d.lineas : []).slice(0, 60).map(l => String(l).slice(0, 500)), ...(f ? { fondo: f } : {}), ...(s ? { seccion: { id: String(s.id ?? ''), nombre: String(s.nombre ?? ''), nota: Number.isInteger(s.nota) ? s.nota : null } } : {}), slide: d?.slide | 0, hasta: d?.hasta | 0, ...(Array.isArray(d?.ids) ? { ids: d.ids.filter(x => typeof x === 'string').slice(0, 60).map(x => x.slice(0, 120)) } : {}) }; });
function limpiar(e) {
  if (!e || typeof e !== 'object') return null; const r = {}, t = texto(e.titulo, 300), f = limpiarFondo(e.fondo), ds = limpiarSlides(e.diapositivas), g = e.agrupado;
  if (t) r.titulo = t; for (const k of ['autor', 'derechos']) if (texto(e[k], 500) !== undefined) r[k] = texto(e[k], 500); if ('letra' in e) r.letra = limpiarLetra(e.letra); if (f) r.fondo = f; if (f && e.todos === true) r.todos = true; if ([2, 3, 4].includes(e.juntos)) r.juntos = e.juntos;
  if (ds.some(d => d.lineas.some(l => l.trim()))) { r.diapositivas = ds; r.original = texto(e.original, 200) ?? ''; if (g && [1, 2, 3, 4].includes(g.n)) r.agrupado = { n: g.n, secciones: Object.fromEntries(Object.entries(g.secciones ?? {}).filter(([, n]) => [1, 2, 3, 4].includes(n))) }; }
  return Object.keys(r).length ? r : null;
}
function crearEdiciones({ cuenta, copia, ahora = Date.now }) {
  let de = null, filas = {}, sello = null, sinTabla = 0, turno = 0, enCurso = null, motivo = null; // motivo: por qué hay algo sin subir (red, sesion, falla)
  const archivo = (u, o) => path.join(copia, u, `ediciones-${o}.json`);
  function escribir(a, f) { fs.mkdirSync(path.dirname(a), { recursive: true }); fs.writeFileSync(a + '.nuevo', JSON.stringify(f)); fs.renameSync(a + '.nuevo', a); }
  function abrir(org) { const u = cuenta.quien()?.usuario; if (!u) throw Object.assign(new Error('Primero entra con tu cuenta de Keynonia'), { sinSesion: true }); const a = archivo(u, org); if (de === a) return; de = a; sello = null; sinTabla = 0; try { filas = JSON.parse(fs.readFileSync(a, 'utf8')); } catch { filas = {}; } }
  const ver = (org, cancion, rep = null) => { abrir(org); return limpiar(filas[clave(cancion, rep)]?.datos); };
  async function subir(org, k) {
    const f = filas[k], a = de, marca = f.pendiente, [cancion_id, rep] = k.split('|');
    try { const r = await cuenta.guardarEdicion({ organizacion_id: org, cancion_id, repertorio_id: rep || null, datos: f.datos }); if (de === a && filas[k]?.pendiente === marca) { filas[k] = { datos: f.datos, actualizado: r?.actualizado ?? null }; escribir(a, filas); } motivo = null; cuenta.avisarLetra(org, cancion_id, rep || null).catch(() => {}); return true; }
    catch (e) {
      if (e.estado === 404) sinTabla = ahora();
      if ([403, 409].includes(e.estado) && de === a && filas[k]?.pendiente === marca) { const r = a.replace(/ediciones-([^\\/]*)$/, 'rechazadas-$1'); let v = {}; try { v = JSON.parse(fs.readFileSync(r, 'utf8')); } catch { /* la primera */ } escribir(r, { ...v, [k + '|' + marca]: f.datos }); // no se pierde lo que Keynonia no aceptó
        if (f.antes) filas[k] = f.antes; else delete filas[k]; escribir(a, filas); throw Object.assign(new Error('Keynonia no te deja guardar este cambio. Pídeselo a un administrador de tu iglesia.'), { negado: true }); }
      motivo = e.red ? 'red' : e.sinSesion || e.estado === 401 ? 'sesion' : 'falla'; if (motivo === 'falla') console.error('No se guardó en Keynonia:', e); return false;
    }
  }
  async function guardar(org, cancion, rep, datos) { abrir(org); const k = clave(cancion, rep), v = filas[k]; filas[k] = { datos: limpiar(datos), pendiente: ahora() + '-' + ++turno, antes: v?.pendiente ? v.antes : v }; escribir(de, filas); const compartida = await subir(org, k); return { compartida, motivo: compartida ? null : motivo }; }
  const guardado = () => { const faltan = de ? Object.values(filas).filter(f => f.pendiente).length : 0; return { faltan, motivo: faltan ? motivo : null }; };
  async function traer(org) {
    abrir(org); if (sinTabla && ahora() - sinTabla < 60000) return []; const a = de, cambios = new Set();
    for (const k of Object.keys(filas)) if (filas[k].pendiente) try { if (!await subir(org, k) && motivo !== 'falla') break; } catch { cambios.add(k.split('|')[0]); } if (de !== a) return [];
    let l; try { l = await cuenta.leer(`${TABLA}?select=cancion_id,repertorio_id,datos,actualizado&organizacion_id=eq.${encodeURIComponent(org)}${sello ? '&actualizado=gte.' + encodeURIComponent(new Date(sello - MARGEN).toISOString()) : ''}&order=actualizado,id`); } catch (e) { if (e.estado === 404) { sinTabla = ahora(); return [...cambios]; } throw e; }
    if (de !== a) return []; sinTabla = 0; sello ??= 1;
    for (const f of l) { const k = clave(f.cancion_id, f.repertorio_id), t = Date.parse(f.actualizado); if (t > sello) sello = t; if (filas[k]?.pendiente || filas[k]?.actualizado === f.actualizado) continue; filas[k] = { datos: f.datos, actualizado: f.actualizado }; cambios.add(f.cancion_id); }
    if (cambios.size) escribir(a, filas); return [...cambios];
  }
  const sincronizar = org => enCurso ??= traer(org).finally(() => { enCurso = null; });
  const asegurar = async org => { abrir(org); if (sello === null && !sinTabla) await sincronizar(org).catch(() => {}); };
  const fondos = (org, sirve) => { abrir(org); return Object.entries(filas).filter(([k, f]) => f.datos && (!k.split('|')[1] || sirve(k.split('|')[1]))).flatMap(([, f]) => { const e = limpiar(f.datos); return e ? [e.fondo, ...(e.diapositivas ?? []).map(d => d.fondo)] : []; }).filter(f => f?.archivo); };
  function pendientes(u) { const r = []; try { for (const n of fs.readdirSync(path.join(copia, u))) if (n.startsWith('ediciones-') && n.endsWith('.json')) { const p = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(copia, u, n), 'utf8'))).filter(([, f]) => f.pendiente)); if (Object.keys(p).length) r.push([path.join(copia, u, n), p]); } } catch { /* nada guardado */ } de = null; filas = {}; sello = null; return r; }
  return { ver, fondos, guardar, guardado, sincronizar, asegurar, pendientes, reponer: l => l.forEach(([a, p]) => escribir(a, p)) };
}
module.exports = { crearEdiciones, limpiar, limpiarFondo, limpiarSlides, mismoFondo, nombreDe };

},
"motor/juntos.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const hay = d => d.lineas.some(l => l.trim());
function juntar(ds, n) {
  const r = []; let van = 0;
  ds.forEach((d, i) => {
    const u = r.at(-1), num = d.n ?? i + 1, otra = !u || !!d.etiqueta || (d.seccion?.id ?? null) !== (u.seccion?.id ?? null);
    if (!otra && van < n && hay(d) && hay(u)) { van++; u.lineas = [...u.lineas, ...d.lineas]; if (u.ids || d.ids) u.ids = [...(u.ids ?? []), ...(d.ids ?? [])]; if (d.hasta) u.hasta = d.hasta; u.rango = u.num + '-' + num; }
    else { van = 1; r.push({ ...d, num, desde: i, rango: String(num) }); }
  });
  return r.map(({ num, ...d }) => d);
}
const CUANTOS = [1, 2, 3, 4];
function conJuntos({ sueltas, juntos, ...x }, n) { const ds = sueltas ?? x.diapositivas; return n > 1 && CUANTOS.includes(n) ? { ...x, juntos: n, sueltas: ds, diapositivas: juntar(ds, n) } : { ...x, diapositivas: ds }; }
module.exports = { conJuntos, juntar, CUANTOS };

},
"nube/crear.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { parecidos, plano } = require('./titulos.cjs'), { tipo, oficial } = require('../datos/etiquetas.js').Etiquetas, { linea } = require('../datos/partes.js').Partes;
const COLOR = { '#1DB89A': 'green', '#5B9DFF': 'blue', '#E07A5F': 'orange', '#E74C3C': 'red', '#9B7FE8': 'purple', '#F1C40F': 'yellow', '#3498DB': 'sky' }, RESERVADAS = [120, 122], TONOS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], TOPE = 8e6;
const falta = t => { throw new Error('Falta ' + t); }, texto = (v, n = 300) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
function aSecciones(ds) {
  const r = [], cuenta = {}, usados = new Set(); let nota = 23;
  for (const d of ds) {
    const ls = (d.lineas ?? []).map(l => String(l).trim()).filter(Boolean);
    if (d.etiqueta || !r.length) {
      const nombre = oficial(d.etiqueta) || 'Verso 1', t = tipo(nombre), n = cuenta[t.id] = (cuenta[t.id] ?? 0) + 1, base = ['intro', 'vamp', 'final'].includes(t.id) && n === 1 ? t.id : t.id + '_' + n; let id = base; while (usados.has(id)) id += 'x'; usados.add(id);
      do nota++; while (RESERVADAS.includes(nota)); const num = /(\d+)/.exec(nombre)?.[1];
      r.push({ id, tipo: t.id, nombre, abreviacion: t.id === 'custom' ? (nombre[0].toUpperCase() + (num ?? '')) : t.sigla + (num ?? ''), contenido: [], dm: '', midiNote: Math.min(nota, 127), color: COLOR[t.color] ?? 'sky' });
    }
    r.at(-1).contenido.push(...ls);
  }
  return r.map(s => ({ ...s, contenido: s.contenido.join('\n') }));
}
function crearCreador({ cuenta, org, deOrg, listaCatalogo, delCatalogo, soltarMis, editar, achicar = b => b }) {
  const admin = async () => { const o = await org(); if (o.rol !== 'administrador') throw new Error('Solo un administrador de tu iglesia puede agregar o crear canciones'); return o; };
  async function parecidas(titulo) {
    const mias = (await deOrg()).datos.map(c => ({ de: 'mis', id: c.id, origen: c.origen_cancion_id, titulo: c.titulo, autor: c.artistas?.nombre || c.artista_nombre || '', url: c.portada_url })), tengo = new Set(mias.map(c => c.origen).filter(Boolean));
    const cat = (await listaCatalogo()).datos.filter(c => !tengo.has(c.id)).map(c => ({ de: 'catalogo', id: c.id, titulo: c.titulo, autor: c.artistas?.nombre || '', url: c.portada_url })); return parecidos(titulo, [...mias, ...cat], c => c.titulo, 4);
  }
  const todosArtistas = () => cuenta.leer('artistas?select=id,nombre,aprobado&order=nombre,id'); let artistasDe = null;
  const artistas = async nombre => { if (!artistasDe || Date.now() - artistasDe.hora > 60000) artistasDe = { hora: Date.now(), l: await todosArtistas() }; return parecidos(nombre, artistasDe.l, a => a.nombre, 4).map(({ id, nombre, igual }) => ({ id, nombre, igual })); };
  async function agregar(id) {
    const o = await admin(); if ((await deOrg()).datos.some(c => c.origen_cancion_id === id)) return { nueva: false }; const c = await delCatalogo(id);
    const r = await cuenta.crearCancion({ organizacion_id: o.id, origen_cancion_id: c.id, agregada_por: cuenta.quien().usuario, titulo: c.titulo, artista_id: c.artista_id, tono: c.tono, escala: c.escala, bpm: c.bpm, compas: c.compas, portada_url: c.portada_url, datos: c.datos }, 'organizacion_id,origen_cancion_id');
    if (r) cuenta.contarDescarga(id).catch(() => {}); await soltarMis(); return { nueva: !!r, id: r?.id ?? (await deOrg()).datos.find(x => x.origen_cancion_id === id)?.id ?? null };
  }
  function leerPortada(ruta) {
    let b; try { if (fs.statSync(ruta).size > 30e6) throw 0; b = fs.readFileSync(ruta); } catch { throw new Error('No pude abrir la portada. Elígela de nuevo.'); }
    const t = b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : b.toString('latin1', 1, 4) === 'PNG' ? 'png' : b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null; if (!t) throw new Error('La portada tiene que ser una imagen JPG, PNG o WEBP');
    const x = t === 'webp' ? b : achicar(b, 1200), ext = x === b ? t : 'jpg'; if (x.length > TOPE) throw new Error('La portada es muy pesada'); return { datos: x, ext, mime: ext === 'jpg' ? 'image/jpeg' : 'image/' + ext };
  }
  async function crear({ id, datos: d, artistaNuevo = false }) {
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id ?? '')) throw new Error('No se pudo preparar la canción'); const o = await admin(), titulo = texto(d.titulo) || falta('el título'), nombre = texto(d.autor) || falta('el artista'); if (!d.portada) falta('la portada');
    const secciones = aSecciones(d.diapositivas ?? []); if (!secciones.some(s => s.contenido.split('\n').some(linea))) falta('la letra'); const bpm = texto(d.bpm, 5), compas = texto(d.compas, 8), tono = TONOS.includes(d.tono) ? d.tono : null;
    if (bpm && !(+bpm >= 20 && +bpm <= 400)) throw new Error('El BPM tiene que ser un número entre 20 y 400'); if (compas && !/^\d{1,2}\/\d{1,2}$/.test(compas)) throw new Error('El compás se escribe así: 4/4');
    const portada = leerPortada(d.portada), l = await todosArtistas(); let a = l.find(x => plano(x.nombre) === plano(nombre));
    if (!a) { const p = parecidos(nombre, l, x => x.nombre, 3); if (p.length && !artistaNuevo) return { artistas: p.map(x => x.nombre) }; }
    const yo = cuenta.quien(), ruta = `${o.id}/${Date.now()}.${portada.ext}`, portada_url = await cuenta.subirPortada(ruta, portada.datos, portada.mime);
    a ??= await cuenta.crearArtista({ nombre, aprobado: false, creado_por_organizacion_id: o.id, creado_por: yo.usuario }); artistasDe = null;
    const f = { titulo, artista_id: a.id, artista_nombre: a.nombre, tono, escala: tono ? (d.escala === 'minor' ? 'minor' : 'major') : null, bpm: bpm ? Math.round(+bpm) : null, compas: compas || null, portada_url, datos: { secciones } };
    const nueva = await cuenta.crearCancion({ id, organizacion_id: o.id, origen_cancion_id: null, agregada_por: yo.usuario, ...f }, 'id'); await soltarMis();
    let avisado = true; if (nueva) try { await cuenta.avisarRevision({ titulo, artista: a.nombre, correoAdmin: yo.correo, nombreAdmin: await cuenta.nombre().catch(() => null) || yo.correo, organizacion: o.nombre, datosCancion: f, portadaUrl: portada_url }); } catch { avisado = false; }
    let compartida = true; try { compartida = (await editar({ de: { origen: 'mis', id }, modo: 'siempre', datos: { ...d, titulo, autor: a.nombre, derechos: d.derechos ?? '' }, siCambia: true })).compartida; } catch { compartida = false; }
    return { id, avisado, compartida };
  }
  return { parecidas, artistas, agregar, crear, leerPortada };
}
module.exports = { crearCreador, aSecciones, TONOS };

},
"nube/titulos.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const plano = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const suena = p => p.replace(/ph/g, 'f').replace(/ch/g, '1').replace(/h/g, '').replace(/v/g, 'b').replace(/qu(?=[ei])|q/g, 'k').replace(/g(?=[ei])/g, 'j').replace(/gu(?=[ei])/g, 'g').replace(/x/g, 's').replace(/c(?=[ei])|z/g, 's').replace(/c/g, 'k').replace(/ll/g, 'y').replace(/w/g, 'gu').replace(/m(?=[pb])/g, 'n').replace(/(.)\1+/g, '$1');
const palabras = t => plano(t).split(' ').filter(Boolean).map(p => suena(p) || p);
function distancia(a, b, tope) { // letras de diferencia; dos letras cambiadas de lugar cuentan como una
  if (Math.abs(a.length - b.length) > tope) return tope + 1; const m = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) { m[i] = [i]; for (let j = 1; j <= b.length; j++) { m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) m[i][j] = Math.min(m[i][j], m[i - 2][j - 2] + 1); } }
  return m[a.length][b.length];
}
const aguanta = p => p.length >= 8 ? 2 : p.length >= 4 ? 1 : 0, CHICAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'a', 'al', 'en', 'y', 'e', 'o', 'un', 'una', 'es', 'mi', 'tu', 'su', 'ke', 'se', 'por', 'kon', 'lo', 'te', 'me'].map(suena));
const calza = (p, q, ultima) => p === q ? 0 : (p.length >= 3 || ultima) && q.startsWith(p) ? 1 : aguanta(p) && distancia(p, q, aguanta(p)) <= aguanta(p) ? 2 : ultima && p.length >= 4 && distancia(p, q.slice(0, p.length), 1) <= 1 ? 3 : null;
function parecido(ps, ts) {
  if (!ps.length || !ts.length) return null; const a = ps.join(''), b = ts.join(''); if (a === b) return 0;
  const libres = [...ts]; let puntos = 1, faltan = 0, fuertes = 0;
  ps.forEach((p, i) => { let k = -1, v = 9; libres.forEach((q, j) => { const c = calza(p, q, i === ps.length - 1); if (c !== null && c < v) { v = c; k = j; } }); if (k < 0) { if (!CHICAS.has(p)) faltan++; return; } libres.splice(k, 1); puntos += v; if (!CHICAS.has(p)) fuertes++; });
  const todas = ps.filter(p => !CHICAS.has(p)).length; // con palabras solo como «de la» no se busca, salvo que el título parta así
  if (!faltan && (fuertes || ts.join(' ').startsWith(ps.join(' ')) && a.length > 2)) return puntos + libres.length * .5;
  const suyas = ts.filter(t => !CHICAS.has(t)); if (suyas.length > 1 && suyas.every(t => ps.some(p => p === t || aguanta(t) && distancia(t, p, aguanta(t)) <= aguanta(t)))) return 6 + faltan;
  if (a.length >= 6 && (b.includes(a) || distancia(a, b, Math.floor(a.length / 6)) <= Math.floor(a.length / 6))) return 7;
  return todas >= 3 && faltan === 1 && fuertes >= 2 && fuertes >= todas - 1 && suyas.length <= todas + 1 ? 8 : null;
}
function parecidos(escrito, lista, texto = x => x.titulo, cuantos = 5) {
  const ps = palabras(escrito); if (ps.join('').length < 3) return [];
  return lista.map(x => ({ x, v: parecido(ps, palabras(texto(x))) })).filter(r => r.v !== null).sort((a, b) => a.v - b.v || texto(a.x).length - texto(b.x).length).slice(0, cuantos).map(r => ({ ...r.x, igual: r.v === 0 }));
}
module.exports = { parecidos, plano };

},
"nube/revisiones.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const { diapositivas, acomodar } = require('../datos/partes.js').Partes, { limpiar } = require('./ediciones.cjs'), { plano } = require('./titulos.cjs');
const letra = ds => plano(ds.flatMap(d => d.lineas).join(' ')), sinFondo = ({ fondo, fondoFalta, ...d }) => d, corte = ds => JSON.stringify(ds.map(d => [d.seccion?.id, d.lineas.map(l => l.trim()).filter(Boolean)]));
const grupos = ds => { const m = new Map(); for (const d of acomodar(ds)) { const k = d.seccion.id; m.set(k, [...(m.get(k) ?? []), d]); } return m; };
function repartoEn(de, secciones, sino = null) {
  const g = grupos(de), h = sino ? grupos(sino) : new Map(), base = grupos(diapositivas(secciones)), distintas = []; let usadas = 0;
  const ds = [...base].flatMap(([id, orig]) => { const sirve = x => x && letra(x) === letra(orig), nombre = orig[0].seccion.nombre; let s = g.get(id); if (s && !sirve(s)) { distintas.push(nombre); s = null; } if (s) usadas++; s ??= sirve(h.get(id)) ? h.get(id) : orig; return s.map((d, i) => ({ ...sinFondo(d), etiqueta: i ? null : nombre, seccion: orig[0].seccion })); });
  return { diapositivas: acomodar(ds, [...base.values()].map(x => x[0].seccion)).map(({ n, ...d }) => d), distintas, usadas };
}
function conSusFondos(nuevas, viejas) {
  const g = grupos(viejas ?? []); if (![...g.values()].flat().some(d => d.fondo)) return nuevas; const van = new Map(), largo = d => plano(d.lineas.join(' ')).replace(/ /g, '').length;
  return nuevas.map(d => { const id = d.seccion.id, en = van.get(id) ?? 0; van.set(id, en + largo(d)); let c = 0, v = null; for (const x of g.get(id) ?? []) { if (c > en) break; v = x; c += largo(x); } return v?.fondo ? { ...d, fondo: v.fondo } : d; });
}
function crearRevisiones({ cuenta, firma }) {
  const crudas = new Map(), hecho = e => limpiar(e) ?? {};
  async function lista() {
    const r = await cuenta.revisiones('ver'); crudas.clear();
    const fila = x => {
      const antes = hecho(x.publicado).diapositivas ?? diapositivas(x.secciones), nuevo = repartoEn(hecho(x.datos).diapositivas ?? [], x.secciones, antes), id = x.org + '|' + x.cancion; crudas.set(id, { ...x, nuevo });
      return { id, titulo: x.titulo, autor: x.autor ?? '', url: x.portada, iglesia: x.iglesia, correo: x.correo ?? '', cuando: x.cuando, resultado: x.resultado, distintas: nuevo.distintas, antes: acomodar((x.resultado ? hecho(x.anterior).diapositivas ?? diapositivas(x.secciones) : antes).map(sinFondo)), despues: acomodar(nuevo.diapositivas), igual: corte(antes) === corte(nuevo.diapositivas) };
    };
    return { pendientes: r.pendientes.map(fila).filter(f => !f.igual), revisadas: r.revisadas.map(fila) };
  }
  async function destinos(id) {
    const x = crudas.get(id); if (!x) throw new Error('Esa revisión ya no está. Ábrela de nuevo.'); const de = x.nuevo.diapositivas, viejo = hecho(x.publicado).diapositivas, filas = [], cambiaron = [];
    for (const c of await cuenta.revisiones('iglesias', { p_cancion: x.cancion })) {
      if (c.org === x.org) continue; const e = hecho(c.datos), suyo = e.diapositivas ?? null, k = suyo && corte(suyo), propio = diapositivas(c.secciones);
      const intacto = !suyo || c.recibida || k === corte(propio) || viejo && k === corte(repartoEn(viejo, c.secciones).diapositivas); if (!intacto) { cambiaron.push(c.iglesia); continue; }
      const r = repartoEn(de, c.secciones, suyo ?? propio); if (!r.usadas || corte(r.diapositivas) === (k ?? corte(propio))) continue; filas.push({ org: c.org, actualizado: c.actualizado, datos: { ...e, diapositivas: conSusFondos(r.diapositivas, suyo), original: firma(c.secciones), agrupado: { n: 1, secciones: {} } } });
    }
    return { x, filas, cambiaron };
  }
  const alcance = async id => { const d = await destinos(id); return { llega: d.filas.length, cambiaron: d.cambiaron.length }; };
  async function publicar(id) {
    const { x, filas } = await destinos(id), datos = { ...hecho(x.publicado), diapositivas: x.nuevo.diapositivas, original: firma(x.secciones), agrupado: { n: 1, secciones: {} } }; delete datos.todos;
    return cuenta.revisiones('publicar', { p_org: x.org, p_cancion: x.cancion, p_actualizado: x.cuando, p_publicado: x.publicado_en, p_datos: datos, p_filas: filas });
  }
  const descartar = id => { const x = crudas.get(id); if (!x) throw new Error('Esa revisión ya no está. Ábrela de nuevo.'); return cuenta.revisiones('descartar', { p_org: x.org, p_cancion: x.cancion, p_actualizado: x.cuando }); };
  return { lista, alcance, publicar, descartar };
}
module.exports = { crearRevisiones, repartoEn, conSusFondos };

},
"nube/pasado.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const hoy = (d = new Date()) => d.toLocaleDateString('sv'), DESCANSO = 2 * 3600e3, MADRUGADA = 6 * 3600e3;
const yaPaso = (fecha, ahora = Date.now()) => !!fecha && fecha < hoy(new Date(ahora - MADRUGADA));
const quedoPuesto = ({ fecha, sello }, ahora = Date.now()) => yaPaso(fecha, ahora) && ahora - Date.parse(sello) >= DESCANSO;
function crearVigia({ rep, fecha, uso, saliendo, cerrar, ahora = Date.now }) {
  let visto = null, elegido = null, antes = '', sono = 0;
  return {
    toque() { sono = ahora(); },
    async mirar() {
      const id = rep(); if (!id) { visto = elegido = null; return false; } const u = uso(); if (u !== antes) { antes = u; sono = ahora(); }
      if (visto !== id) { const f = await fecha(id); if (rep() !== id) return false; visto = id; sono = ahora(); elegido = yaPaso(f, ahora()) ? id : null; return false; } // uno anterior abierto a propósito se queda
      if (elegido === id || saliendo(id) || ahora() - sono < DESCANSO) return false;
      const f = await fecha(id); if (!yaPaso(f, ahora()) || rep() !== id || saliendo(id) || ahora() - sono < DESCANSO) return false;
      cerrar(id); visto = null; return true;
    },
  };
}
module.exports = { crearVigia, yaPaso, quedoPuesto };

},
"nube/portadas.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { URL_BASE } = require('./cuenta.cjs');
const ESTANTE = URL_BASE + '/storage/v1/object/public/portadas/', LADO = 160, JUNTAS = 8, TOPE = 15e6;
const cual = url => { const r = typeof url === 'string' && url.startsWith(ESTANTE) ? url.slice(ESTANTE.length) : ''; return /^[\w-]+\/[\w-]+\.\w+$/.test(r) ? r : null; };
const tipoDe = b => b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.toString('latin1', 1, 4) === 'PNG' ? 'image/png' : b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : b.toString('latin1', 0, 4) === 'GIF8' ? 'image/gif' : null;
function crearPortadas({ carpeta, achicar = b => b, pedir = u => fetch(u, { signal: AbortSignal.timeout(20000) }) }) {
  const enCurso = new Map(), fila = []; let van = 0;
  const turno = async f => { if (van >= JUNTAS) await new Promise(r => fila.push(r)); else van++; try { return await f(); } finally { fila.length ? fila.shift()() : van--; } };
  async function traer(ruta) {
    if (cual(ESTANTE + ruta) !== ruta) return null; const a = path.join(carpeta, crypto.createHash('sha1').update(ruta).digest('hex'));
    try { const b = await fs.promises.readFile(a), t = tipoDe(b); if (t) return { datos: b, tipo: t }; } catch { /* todavía no se ha bajado */ }
    if (!enCurso.has(ruta)) enCurso.set(ruta, turno(async () => {
      try {
        const r = await pedir(ESTANTE + ruta); if (!r.ok) return null; let b = Buffer.from(await r.arrayBuffer()); if (b.length > TOPE || !tipoDe(b)) return null; try { b = achicar(b, LADO) ?? b; } catch { /* se guarda como vino */ }
        try { await fs.promises.mkdir(carpeta, { recursive: true }); await fs.promises.writeFile(a + '.nuevo', b); await fs.promises.rename(a + '.nuevo', a); } catch { /* sin espacio: igual se muestra */ } return { datos: b, tipo: tipoDe(b) };
      } catch { return null; } // sin internet: queda el dibujo de la nota
    }).finally(() => enCurso.delete(ruta)));
    return enCurso.get(ruta);
  }
  return { traer };
}
module.exports = { crearPortadas, cual };

},
"nube/compartido.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const path = require('node:path'), fs = require('node:fs'), crypto = require('node:crypto');
const { crearFilas } = require('./filas.cjs'), C = require('./config.cjs'), A = require('./agregados.cjs'), { crearFondos, extDe } = require('./fondos.cjs'), P = require('./paquete.cjs'), { limpiarFondo } = require('./ediciones.cjs'), { crearQuitados, claveDe } = require('./quitados.cjs');
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function crearCompartido({ cuenta, nube, opciones, camaras, motor, ajustes, guardarAjustes, siempre, temaDe, copia, carpeta, rep, mostrando, repartir, sincronizar, refrescar, avisar, elegir, seguro, drive = null, textos, basura }) {
  const F = crearFilas({ cuenta, copia, nombre: 'config', tabla: 'proyectero_config', evento: 'config', limpiar: C.limpiar }), L = crearFilas({ cuenta, copia, nombre: 'listas', tabla: 'proyectero_listas', col: 'repertorio_id', evento: 'lista', limpiar: A.limpiar });
  let org = null, espera = false, publicando = null, otraP = false, resueltos = null, relojAviso = null, dijo = '';
  const fondos = crearFondos({ cuenta, carpeta, ...(drive ?? {}), alLlegar: () => { resueltos = null; relojL ??= setTimeout(() => { relojL = null; llegaron(); }, 100); }, alCambiar: () => { relojAviso ??= setTimeout(() => { relojAviso = null; repartir(); }, 300); } }); let relojL = null;
  const quitados = crearQuitados({ carpeta, fondos, textos, basura, nombres: () => { const e = motor.estado(); return [...e.lista, e.previa?.item, e.vivo?.item, ...(org ? L.todas(org.id).flatMap(([, d]) => d.items) : [])].filter(Boolean).map(x => ({ titulo: x.titulo, texto: JSON.stringify(x) })).concat({ titulo: 'el fondo de siempre', texto: JSON.stringify([siempre(), rige()?.fondos ?? null]) }); } });
  const errar = e => { if (!e?.red && !e?.sinSesion) console.error('Compartir:', e); };
  const rige = () => ajustes.config ? C.limpiar(ajustes.config) : null;
  function resolver() { if (resueltos) return resueltos; const d = rige(), r = resueltos = {}; for (const k of ['logo', ...Object.keys(C.TEMAS)]) r[k] = d?.fondos[k] ? { ref: d.fondos[k], fondo: nube.aqui(d.fondos[k]) } : null; return r; }
  const temas = () => { const r = resolver(); return Object.keys(C.TEMAS).filter(k => r[k]).map(k => ({ id: C.ID + k, clase: C.TEMAS[k][2], titulo: r[k].ref.titulo || 'Fondo de la iglesia', autor: '', deNube: true, fondo: r[k].fondo ?? { ...r[k].ref, archivo: null } })); };
  const logo = () => resolver().logo?.fondo ?? null;
  async function armar() {
    const o = opciones.leer(), s = siempre(), f = {}, de = { logo: s.logo, cancion: s.cancion, biblia: s.biblia, alternaCancion: temaDe(o.alterna.temaCancion), alternaBiblia: temaDe(o.alterna.temaBiblia) }, viejos = rige()?.fondos;
    for (const k in de) { const t = C.TEMAS[k], suyo = t ? o[t[0]][t[1]] === C.ID + k : !camaras.fondoLogo() && !!viejos?.logo; f[k] = suyo && viejos?.[k] ? viejos[k] : limpiarFondo(await nube.conHuella(de[k])); }
    return C.limpiar({ opciones: o, fondos: f, camaras: { alterna: o.alterna.fondo === 'camara' ? camaras.cruda(o.alterna.camara) : null, logo: camaras.cruda(camaras.elLogo()) } });
  }
  const dueño = async () => { if (!cuenta.quien()) return null; const o = await nube.laOrg(); return o.activo ? o : null; };
  async function subirla() { const o = await dueño(); if (!o || o.rol !== 'administrador') return; const d = await armar(), v = F.ver(o.id); org = o; if (!igual(v?.datos, d)) await F.guardar(o.id, '', d); const n = F.ver(o.id); Object.assign(ajustes, { configDe: o.id, configSello: n?.sello ?? null, ...(ajustes.config ? { config: d } : {}) }); guardarAjustes(); resueltos = null; await buscar(); }
  const publicar = () => { if (publicando) { otraP = true; return publicando; } return publicando = subirla().catch(e => { if (e.negado) avisar(e.message); errar(e); }).finally(() => { publicando = null; repartir(); if (otraP) { otraP = false; publicar(); } }); };
  function aplicar(d) {
    const antes = siempre(), o = opciones.leer(); opciones.respaldar(); ajustes.config = d; ajustes.pcSalidas ??= {}; resueltos = null;
    const n = C.juntar(d, o, ajustes.pcSalidas); if (d.camaras.alterna) { camaras.traer(d.camaras.alterna); if (!n.alterna.camara || !camaras.cruda(n.alterna.camara)) n.alterna.camara = d.camaras.alterna.id; } if (d.camaras.logo) { camaras.traer(d.camaras.logo); camaras.logo(d.camaras.logo.id); } else if (camaras.elLogo()) camaras.logo(null);
    opciones.guardar(n); motor.ejecutar('avanzar', { si: n.avanzado.avanzar }); guardarAjustes(); const ahora = siempre(); for (const t of ['cancion', 'biblia']) if (!igual(antes[t], ahora[t])) motor.ejecutar('temaDeSiempre', { tipo: t, de: antes[t], a: ahora[t] }); sincronizar();
  }
  async function recibir() {
    if (publicando) return; const o = org ?? await dueño(); if (!o) return; const v = F.ver(o.id);
    if (!v) { if (F.leida(o.id) && o.rol === 'administrador' && opciones.existe() && !ajustes.configDe) return publicar(); return; }
    if (v.pendiente || ajustes.configDe === o.id && ajustes.configSello === v.sello) { espera = false; return; }
    if (v.mia && ajustes.configDe === o.id) { ajustes.configSello = v.sello; guardarAjustes(); return; }
    if (mostrando()) { if (!espera) { espera = true; avisar('Llegó una configuración nueva de tu iglesia. Se pondrá al apagar las pantallas.'); } return; }
    const primera = !ajustes.configDe; espera = false; Object.assign(ajustes, { configDe: o.id, configSello: v.sello }); aplicar(v.datos); if (primera) ajustes.revisar = true; guardarAjustes(); avisar('Quedó puesta la configuración de ' + o.nombre); await buscar(); repartir();
  }
  let puesta = null, firma = '', relojG = null, atrasado = false; const FALTAN = x => x.fondoFalta || x.diapositivas.some(d => d.fondoFalta) || x.sueltas?.some(d => d.fondoFalta);
  const deAhora = id => A.deLista(motor.estado().lista, id);
  async function guardarLista() {
    clearTimeout(relojG); relojG = null; const id = puesta?.id; if (!id || rep() !== id) return; const d = deAhora(id), f = JSON.stringify(d); if (f === firma) { if (atrasado) { const v = L.ver(puesta.org, id); atrasado = false; if (v && !v.pendiente) { poner(id, v.datos); await buscar(); repartir(); } } return; } atrasado = false; firma = f; const o = puesta.org;
    for (const x of d.items) { const con = async q => q?.archivo ? limpiarConMedio(q, await nube.conHuella({ ...q, archivo: rutaDe(x.uid, q) ?? q.archivo })) : q; x.fondo = await con(x.fondo); for (const s of x.diapositivas) if (s.fondo) s.fondo = await con(s.fondo); }
    try { await L.guardar(o, id, d); } catch (e) { avisar(e.message); } await buscar(); repartir();
  }
  const limpiarConMedio = (q, h) => ({ ...q, ...(h.huella ? { huella: h.huella } : {}) }), rutaDe = (uid, q) => { const x = motor.estado().lista.find(y => y.uid === uid); for (const f of [x?.fondo, ...(x?.sueltas ?? x?.diapositivas ?? []).map(d => d.fondo)]) if (f?.archivo && f.archivo.split(/[\\/]/).pop() === q.archivo) return f.archivo; return null; };
  function mirarLista() { if (!puesta || relojG || rep() !== puesta.id) return; relojG = setTimeout(() => guardarLista().catch(errar), 700); relojG.unref?.(); }
  function poner(id, d) { motor.ejecutar('agregados', { rep: id, items: d.items.map(x => A.paraLista(x, nube.aqui)), notas: d.notas }); firma = JSON.stringify(deAhora(id)); }
  async function ponerLista(id) {
    puesta = null; const o = await dueño().catch(() => null); if (!o || rep() !== id) return; await L.asegurar(o.id); if (rep() !== id) return; const v = L.ver(o.id, id), a = deAhora(id), ya = new Set(v?.datos.items.map(x => x.uid)); firma = JSON.stringify(v?.datos ?? { items: [], notas: {} });
    if (v) { poner(id, { items: [...v.datos.items, ...a.items.filter(x => !ya.has(x.uid)).map(x => ({ ...x, tras: null }))].map((x, i) => i < v.datos.items.length ? x : { ...x, tras: 'final' }), notas: v.datos.notas }); if (a.items.some(x => !ya.has(x.uid))) firma = ''; } puesta = { id, org: o.id }; mirarLista(); await buscar();
  }
  const suyo = new Map(), marcar = (id, l) => { for (const x of l) suyo.set(x.uid, id); }, esDeOtro = (uid, id) => suyo.has(uid) && suyo.get(uid) !== id;
  function soltarLista(id) { if (puesta?.id !== id) return; guardarLista().catch(errar); marcar(id, deAhora(id).items); puesta = null; firma = ''; }
  const guardaLista = () => { if (!puesta || puesta.id !== rep()) return false; guardarLista().catch(errar); marcar(puesta.id, deAhora(puesta.id).items); return true; };
  const local = f => { const x = nube.aqui(f); return x?.archivo ?? null; };
  async function buscar() {
    const o = org ?? await dueño().catch(() => null); if (!o) return; const l = []; let u = { fondos: [], repertorios: new Set() }; try { u = await nube.fondosUsados(rep()); } catch (e) { errar(e); }
    const d = F.ver(o.id)?.datos; l.push(...Object.values(d?.fondos ?? {}), ...u.fondos); for (const [id, x] of L.todas(o.id)) if (u.repertorios.has(id)) l.push(...deItems(x.items));
    const van = l.filter(f => f?.huella && f.archivo); for (const f of van) if (f.titulo) fondos.titular(f.huella, f.titulo); fondos.querer(o.id, van.map(f => ({ ...f, local: local(f) })));
  }
  const deItems = l => l.flatMap(x => [x.fondo, ...x.diapositivas.map(d => d.fondo)]).filter(f => f?.archivo);
  async function llegaron() {
    const antes = siempre(); resueltos = null; const ahora = siempre(); for (const t of ['cancion', 'biblia']) if (!igual(antes[t], ahora[t])) motor.ejecutar('temaDeSiempre', { tipo: t, de: antes[t], a: ahora[t] });
    await refrescar([...new Set(motor.estado().lista.filter(x => x.keynonia).map(x => nube.deCual(x.keynonia)))]).catch(errar); if (puesta && rep() === puesta.id && !relojG && motor.estado().lista.some(x => !x.keynonia?.repertorio && FALTAN(x))) { const v = L.ver(puesta.org, puesta.id); if (v) poner(puesta.id, v.datos); } repartir();
  }
  const medios = (todo = false) => [...fondos.todos()].filter(([h]) => todo || !fondos.imagenes.oculta(h) && !(quitados.fuera('fondos', h) && !fondos.imagenes.marca(h))).map(([huella, x]) => ({ id: null, huella, tipo: /\.(jpe?g|png|gif|bmp|webp)$/i.test(x.archivo) ? 'imagen' : 'video', archivo: x.archivo, titulo: x.titulo }));
  const esMio = h => !!fondos.tengo(h) && !fondos.imagenes.soloImagen(h) && !fondos.imagenes.oculta(h) && !quitados.fuera('fondos', h);
  const conMedios = l => { const ya = new Set(l.map(m => m.huella)); return [...l, ...medios().filter(m => !ya.has(m.huella)).map(m => ({ ...m, titulo: m.titulo || 'Fondo', autor: '', proporcion: 'auto', volumen: 100, mudo: false, mini: null }))].map(m => { const k = claveDe(m), f = ['video', 'audio', 'imagen'].includes(m.tipo) && quitados.fuera(m.tipo, k); return f ? { ...m, clave: k, fuera: true, oculto: !esMio(k) } : { ...m, clave: k }; }).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es', { sensitivity: 'base', numeric: true })); };
  let trayendo = null, otraVez = false, ultimo = 0, relojT = null;
  async function deNube() {
    const o = await dueño(); if (!o) { org = null; return; } org = o; await F.sincronizar(o.id); await recibir();
    const l = await L.sincronizar(o.id); if (puesta?.org === o.id && l.includes(puesta.id) && rep() === puesta.id) if (relojG) atrasado = true; else { const v = L.ver(o.id, puesta.id); if (v && !v.pendiente) poner(puesta.id, v.datos); } await buscar(); if (org.id !== o.id) return; repartirSi();
  }
  const repartirSi = () => { const f = JSON.stringify(vista()); if (f !== dijo) { dijo = f; repartir(); } };
  const traer = () => { if (trayendo) { otraVez = true; return trayendo; } ultimo = Date.now(); return trayendo = deNube().catch(errar).finally(() => { trayendo = null; if (otraVez) { otraVez = false; pronto(); } }); };
  const pronto = () => { relojT ??= setTimeout(() => { relojT = null; traer(); }, Math.max(0, 1000 - (Date.now() - ultimo))); };
  let elegido = null;
  async function guardarArchivo() {
    const e = motor.estado(), nombre = org?.nombre ?? e.nombre ?? '', a = await elegir('guardar', { title: 'Guardar todo en un archivo', defaultPath: `Proyectero ${nombre}`.trim().replace(/[\\/:*?"<>|]/g, ' ') + '.proyectero' }); if (!a) return null; const config = await armar(), archivos = new Map(), faltan = [], lista = [];
    const sumar = async f => { if (!f || !['video', 'imagen'].includes(f.tipo)) return f; const h = await nube.conHuella(f), r = nube.aqui(h)?.archivo ?? (path.isAbsolute(h.archivo ?? '') && fs.existsSync(h.archivo) ? h.archivo : null); if (h.huella && r) archivos.set(h.huella, { huella: h.huella, ext: extDe(r), ruta: r }); else faltan.push(f.titulo || f.archivo); return h.huella ? { ...f, huella: h.huella } : f; };
    for (const k in config.fondos) config.fondos[k] = await sumar(config.fondos[k]);
    for (const x of e.lista) { const s = x.sueltas ?? x.diapositivas, y = { ...x, uid: x.uid ?? crypto.randomUUID(), tras: null, fondo: await sumar(x.fondo ?? x.fondoFalta), sueltas: undefined, diapositivas: [] }; for (const d of s) y.diapositivas.push({ ...d, ...(d.fondo || d.fondoFalta ? { fondo: await sumar(d.fondo ?? d.fondoFalta) } : {}) }); delete y.keynonia; delete y.sueltas; lista.push(y); }
    await P.guardar(a, { de: nombre, nombre: e.nombre, config, lista: A.limpiar({ items: lista }).items }, [...archivos.values()]); return { nombre: path.basename(a), fondos: archivos.size, canciones: lista.length, faltan: [...new Set(faltan)] };
  }
  async function mirarArchivo() { const a = await elegir('abrir', { title: 'Abrir un archivo del proyectero', properties: ['openFile'] }); if (!a) return null; const x = await P.leerIndice(a), config = C.limpiar(x.indice.config); if (!config) throw new Error('Ese archivo no trae una configuración'); const o = await dueño().catch(() => null); elegido = { a, ...x, config }; return { nombre: path.basename(a), de: String(x.indice.de ?? '').slice(0, 100), lista: x.indice.lista?.length ?? 0, fondos: x.archivos.length, paraTodos: o?.rol === 'administrador' ? o.nombre : null }; }
  async function abrirArchivo() {
    if (!elegido) throw new Error('Primero elige el archivo'); if (mostrando()) throw new Error('Apaga las pantallas antes de abrir el archivo'); const { a, archivos, indice, config } = elegido, items = A.limpiar({ items: indice.lista })?.items ?? []; if (items.length && !await seguro()) return null; elegido = null;
    for (const x of archivos) if (!fondos.tengo(x.huella)) { const t = path.join(carpeta, crypto.randomUUID() + '.entra'); await P.sacar(a, x, t); await fondos.recibir(x.huella, x.ext, t); }
    for (const f of [...Object.values(config.fondos), ...deItems(items)]) if (f?.huella && f.titulo) fondos.titular(f.huella, f.titulo);
    aplicar(config); if (items.length) { guardaLista(); puesta = null; motor.ejecutar('cargar', { lista: items.map(({ tras, keynonia, ...x }) => { const y = A.paraLista(x, nube.aqui); return y.juntos ? require('../motor/juntos.cjs').conJuntos(y, y.juntos) : y; }), nombre: String(indice.nombre ?? '').slice(0, 200) }); ajustes.archivo = null; } ajustes.revisar = true; guardarAjustes(); await publicar(); repartir(); return true;
  }
  const guardado = g => { const l = [g, F.guardado(), L.guardado()].filter(Boolean), con = l.find(x => x.faltan); return { faltan: l.reduce((s, x) => s + x.faltan, 0), motivo: con?.motivo ?? null }; };
  const vista = () => { const v = org && cuenta.quien() ? (() => { try { return F.ver(org.id); } catch { return null; } })() : null; return { org: org?.nombre ?? null, admin: org?.rol === 'administrador', hay: !!v, sube: !!v?.pendiente, espera, revisar: !!ajustes.revisar, fondos: org ? fondos.estado() : [] }; };
  const misFondos = () => conMedios([]).filter(m => esMio(m.huella)), misImagenes = () => { const v = new Set(fondos.imagenes.todas()); return conMedios([]).filter(m => v.has(m.huella)); };
  async function todasImagenes(deOtro) {
    const l = misImagenes(), ya = new Set(); for (const m of deOtro) { if (m.tipo !== 'imagen' || !m.archivo) continue; let h; try { h = fs.statSync(m.archivo).size ? await fondos.huella(m.archivo) : null; } catch { h = null; } if (!h || ya.has(h) || fondos.tengo(h) || fondos.imagenes.oculta(h) || quitados.fuera('imagen', h)) continue; ya.add(h); l.push({ ...m, huella: h, clave: h, ajena: true }); }
    return l.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es', { sensitivity: 'base', numeric: true }));
  }
  return { quitados, esMio, temas, logo, medios, conMedios, misFondos, misImagenes, todasImagenes, llego: () => { fondos.reintentar(); llegaron().catch(errar); buscar(); }, publicar, recibir: () => recibir().catch(errar), traer, pronto, mirarLista, ponerLista, soltarLista, guardaLista, esDeOtro, guardado, vista, carpeta, huella: fondos.huella, guardarArchivo, mirarArchivo, abrirArchivo, visto() { ajustes.revisar = false; guardarAjustes(); }, reintentar: () => { fondos.reintentar(); return buscar(); }, fondos, olvidar() { const r = [F.pendientes(), L.pendientes()]; F.olvidar(); L.olvidar(); setImmediate(() => r.forEach(f => f())); org = null; puesta = null; fondos.querer(null, []); }, cerrar() { fondos.cerrar(); clearTimeout(relojT); clearTimeout(relojG); } };
}
module.exports = { crearCompartido };

},
"nube/filas.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path');
const MARGEN = 30000, enc = encodeURIComponent;
function crearFilas({ cuenta, copia, nombre, tabla, col = null, evento, limpiar, ahora = Date.now }) {
  let de = null, filas = {}, sello = null, sinTabla = 0, turno = 0, enCurso = null, motivo = null;
  const escribir = (a, f) => { fs.mkdirSync(path.dirname(a), { recursive: true }); fs.writeFileSync(a + '.nuevo', JSON.stringify(f)); fs.renameSync(a + '.nuevo', a); };
  function abrir(org) { const u = cuenta.quien()?.usuario; if (!u) throw Object.assign(new Error('Primero entra con tu cuenta de Keynonia'), { sinSesion: true }); const a = path.join(copia, u, `${nombre}-${org}.json`); if (de === a) return; de = a; sello = null; sinTabla = 0; motivo = null; try { filas = JSON.parse(fs.readFileSync(a, 'utf8')); } catch { filas = {}; } }
  const ver = (org, k = '') => { abrir(org); const f = filas[k]; if (!f) return null; const datos = limpiar(f.datos); return datos && { datos, sello: f.actualizado ?? null, pendiente: !!f.pendiente, mia: !!f.mia }; };
  const todas = org => { abrir(org); return Object.keys(filas).map(k => [k, limpiar(filas[k].datos)]).filter(x => x[1]); };
  async function subir(org, k) {
    const f = filas[k], a = de, marca = f.pendiente;
    try { const r = await cuenta.guardarFila(tabla, col ? 'organizacion_id,' + col : 'organizacion_id', { organizacion_id: org, ...(col ? { [col]: k } : {}), datos: f.datos }); if (de === a && filas[k]?.pendiente === marca) { filas[k] = { datos: f.datos, actualizado: r?.actualizado ?? null, mia: true }; escribir(a, filas); } motivo = null; cuenta.avisar(org, evento).catch(() => {}); return true; }
    catch (e) {
      if (e.estado === 404) sinTabla = ahora();
      if ([403, 409].includes(e.estado) && de === a && filas[k]?.pendiente === marca) { // no se pierde lo que Keynonia no aceptó
        const r = path.join(path.dirname(a), 'rechazadas-' + path.basename(a)); let v = {}; try { v = JSON.parse(fs.readFileSync(r, 'utf8')); } catch { /* la primera */ } escribir(r, { ...v, [k + '|' + marca]: f.datos });
        if (f.antes) filas[k] = f.antes; else delete filas[k]; escribir(a, filas); throw Object.assign(new Error('Keynonia no te deja guardar este cambio. Pídeselo a un administrador de tu iglesia.'), { negado: true }); }
      motivo = e.red ? 'red' : e.sinSesion || e.estado === 401 ? 'sesion' : 'falla'; if (motivo === 'falla') console.error('No se guardó en Keynonia:', nombre, e.message); return false;
    }
  }
  async function guardar(org, k, datos) { abrir(org); const v = filas[k]; filas[k] = { datos: limpiar(datos), pendiente: ahora() + '-' + ++turno, mia: true, antes: v?.pendiente ? v.antes : v }; escribir(de, filas); return subir(org, k); }
  const guardado = () => { const faltan = de ? Object.values(filas).filter(f => f.pendiente).length : 0; return { faltan, motivo: faltan ? motivo : null }; };
  async function traer(org) {
    abrir(org); if (sinTabla && ahora() - sinTabla < 60000) return []; const a = de, cambios = new Set();
    for (const k of Object.keys(filas)) if (filas[k].pendiente) try { if (!await subir(org, k) && motivo !== 'falla') break; } catch { cambios.add(k); } if (de !== a) return [];
    let l; try { l = await cuenta.leer(`${tabla}?select=${col ? col + ',' : ''}datos,actualizado&organizacion_id=eq.${enc(org)}${sello ? '&actualizado=gte.' + enc(new Date(sello - MARGEN).toISOString()) : ''}&order=actualizado`); } catch (e) { if (e.estado === 404) { sinTabla = ahora(); return [...cambios]; } throw e; }
    if (de !== a) return []; sinTabla = 0; sello ??= 1;
    for (const f of l) { const k = col ? f[col] : '', t = Date.parse(f.actualizado); if (t > sello) sello = t; if (filas[k]?.pendiente || filas[k]?.actualizado === f.actualizado) continue; filas[k] = { datos: f.datos, actualizado: f.actualizado }; cambios.add(k); }
    if (cambios.size) escribir(a, filas); return [...cambios];
  }
  const sincronizar = org => enCurso ??= traer(org).finally(() => { enCurso = null; });
  const leida = org => { abrir(org); return sello !== null; }, asegurar = async org => { abrir(org); if (sello === null && !sinTabla) await sincronizar(org).catch(() => {}); };
  return { ver, todas, guardar, guardado, sincronizar, asegurar, leida, pendientes() { if (!de) return () => {}; const a = de, p = Object.fromEntries(Object.entries(filas).filter(([, f]) => f.pendiente)); return () => { if (Object.keys(p).length) escribir(a, p); }; }, olvidar() { de = null; filas = {}; sello = null; } };
}
module.exports = { crearFilas };

},
"nube/config.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const { revisar } = require('../propio/opciones.cjs'), camaraSana = require('../propio/camaras.cjs').revisar, { limpiarFondo } = require('./ediciones.cjs');
const DE_PC = { publico: ['monitor', 'monitorNombre', 'posicion', 'alfa'], alterna: ['monitor', 'monitorNombre', 'posicion', 'alfa', 'camara'], musicos: ['monitor', 'monitorNombre', 'posicion'], midi: ['entrada', 'salida'] };
const TEMAS = { cancion: ['publico', 'temaCancion', 'cancion'], biblia: ['publico', 'temaBiblia', 'biblia'], alternaCancion: ['alterna', 'temaCancion', 'cancion'], alternaBiblia: ['alterna', 'temaBiblia', 'biblia'] };
const ID = 'nube:';
function limpiar(d) {
  if (!d || typeof d !== 'object' || !d.opciones) return null; const o = revisar(d.opciones), limpia = c => { const x = camaraSana(c); return /^[\w-]{1,60}$/.test(c?.id) && x.nombre && x.dispositivo ? { id: c.id, ...x, aparato: '', audioId: '', mini: null } : null; };
  for (const c in DE_PC) for (const k of DE_PC[c]) delete o[c][k]; for (const k in TEMAS) o[TEMAS[k][0]][TEMAS[k][1]] = null;
  return { formato: 1, opciones: o, fondos: Object.fromEntries(['logo', ...Object.keys(TEMAS)].map(k => [k, limpiarFondo(d.fondos?.[k])])), camaras: { alterna: limpia(d.camaras?.alterna), logo: limpia(d.camaras?.logo) } };
}
function juntar(d, aqui, recuerda = {}) {
  const o = structuredClone(d.opciones); for (const c in DE_PC) for (const k of DE_PC[c]) o[c][k] = structuredClone(aqui[c][k]);
  for (const c of ['alterna', 'musicos']) { if (!o[c].activa) { if (o[c].monitor !== null) recuerda[c] = { monitor: o[c].monitor, monitorNombre: o[c].monitorNombre }; o[c].monitor = null; if ('alfa' in o[c]) o[c].alfa = null; } else if (o[c].monitor === null && recuerda[c]) Object.assign(o[c], recuerda[c]); }
  for (const k in TEMAS) { const [c, q] = TEMAS[k]; o[c][q] = d.fondos[k] ? ID + k : null; } return revisar(o);
}
module.exports = { limpiar, juntar, TEMAS, ID };

},
"nube/agregados.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const { limpiarFondo, limpiarSlides } = require('./ediciones.cjs'), { limpiarLetra } = require('../propio/canciones.cjs'), { cada } = require('../motor/automatico.cjs'), { sinDividir } = require('../datos/pasajes.js').Pasajes;
const txt = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', TIPOS = ['cancion', 'biblia', 'medio', 'presentacion'];
const fondoDe = f => { const l = limpiarFondo(f); return l && ['video', 'imagen'].includes(l.tipo) ? { ...l, volumen: Number.isFinite(f.volumen) ? Math.max(0, Math.min(100, f.volumen)) : 0, repetir: f.repetir !== false } : l; };
const slide = (d, limpio) => { const r = { ...limpio }; if (!d.seccion) { delete r.slide; delete r.hasta; } if (Array.isArray(d.versos)) r.versos = d.versos.slice(0, 200).map(v => ({ n: Number.isInteger(v?.n) ? v.n : null, texto: txt(v?.texto, 2000) })); for (const k of ['referencia', 'refCorta', 'pasaje', 'pasajeCorto']) if (typeof d[k] === 'string') r[k] = d[k].slice(0, 200); if (d.ultima === true) r.ultima = true; if (Array.isArray(d.versos)) r.lineas = d.lineas.slice(0, 60).map(l => txt(l, 5000)); return r; };
function item(x) {
  if (!TIPOS.includes(x?.tipo) || !txt(x.titulo, 300) || !Array.isArray(x.diapositivas) || !/^[\w-]{8,60}$/.test(x.uid)) return null; const k = x.keynonia, ds = x.sueltas ?? x.diapositivas, l = limpiarSlides(ds);
  return { uid: x.uid, tras: typeof x.tras === 'string' ? x.tras.slice(0, 60) : null, tipo: x.tipo, titulo: txt(x.titulo, 300), ...(x.tipo === 'presentacion' && /^[\w-]{8,60}$/.test(x.presentacion) ? { presentacion: x.presentacion } : {}), ...(x.tipo === 'presentacion' && cada(x.segundos) ? { segundos: cada(x.segundos) } : {}), autor: txt(x.autor, 500), derechos: txt(x.derechos, 500), nota: txt(x.nota, 300), letra: limpiarLetra(x.letra), fondo: fondoDe(x.fondo ?? x.fondoFalta), ...([2, 3, 4].includes(x.juntos) ? { juntos: x.juntos } : {}),
    ...(k && typeof k.id === 'string' ? { keynonia: { origen: k.origen === 'catalogo' ? 'catalogo' : 'mis', id: k.id.slice(0, 60), catalogo: typeof k.catalogo === 'string' ? k.catalogo.slice(0, 60) : null, repertorio: null }, ...(x.soloLista ? { soloLista: true } : {}) } : {}), diapositivas: l.map((s, i) => { const r = slide(ds[i], s), f = ds[i]?.fondo ?? ds[i]?.fondoFalta; if (x.tipo === 'presentacion' && r.fondo?.tipo === 'video') r.fondo = { ...fondoDe(f), ...(Number.isFinite(f.duracion) ? { duracion: Math.max(0, Math.min(86400, f.duracion)) } : {}) }; return r; }) };
}
function limpiar(d) { if (!d || typeof d !== 'object') return null; const notas = {}; for (const [k, v] of Object.entries(d.notas ?? {}).slice(0, 200)) if (txt(v, 300)) notas[k.slice(0, 60)] = txt(v, 300); return { items: (Array.isArray(d.items) ? d.items : []).slice(0, 200).map(item).filter(Boolean), notas }; }
function deLista(lista, rep) { const items = [], notas = {}; let tras = null; for (const x of lista) if (x.keynonia?.repertorio === rep) { tras = x.keynonia.id; if (x.nota) notas[tras] = x.nota; } else items.push({ ...sinDividir(x), tras }); return limpiar({ items, notas }); }
const paraLista = (x, aqui) => { const con = f => { const g = aqui(f); return g ? { fondo: { ...f, ...g, proporcion: f.proporcion ?? g.proporcion, ...(f.volumen !== undefined ? { volumen: f.volumen, repetir: f.repetir } : {}) } } : f ? { fondoFalta: f } : {}; }; return { ...x, ...(x.tipo === 'cancion' && !x.keynonia ? { id: 'a:' + x.uid, soloLista: true } : x.keynonia ? { id: 'k:' + x.keynonia.id } : {}), fondo: null, ...con(x.fondo), diapositivas: x.diapositivas.map(({ fondo, ...d }) => ({ ...d, ...con(fondo) })) }; };
module.exports = { limpiar, deLista, paraLista };

},
"datos/pasajes.js": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
(g => {
  const cita = t => { const m = /^(.+) (\d+):(\d+)(?:-(\d+))? \(([^()]+)\)$/.exec(t ?? ''); return m && { nombre: m[1], capitulo: +m[2], desde: +m[3], hasta: +(m[4] ?? m[3]), sigla: m[5] }; };
  const capitulo = t => { const m = /^(.+) (\d+) \(([^()]+)\)$/.exec(t ?? ''); return m && { nombre: m[1], capitulo: +m[2], sigla: m[3], entero: true }; };
  const limpio = t => String(t ?? '').trim().split(/\s+/).join(' ');
  const versos = ds => { const r = []; for (const d of ds) for (const v of d.versos ?? []) if (v.n != null || !r.length) r.push({ n: v.n, texto: limpio(v.texto) }); else r.at(-1).texto += ' ' + limpio(v.texto); return r; };
  function leer(x) {
    if (x?.tipo !== 'biblia' || !x.diapositivas?.length || !x.diapositivas.every(d => d.versos?.length && !d.fondo)) return null; const c = cita(x.titulo) ?? capitulo(x.titulo), vs = versos(x.diapositivas); if (!c || vs.some(v => v.n == null)) return null;
    return { ...c, corto: /^(.+) \d+:\d+/.exec(x.diapositivas[0].refCorta ?? '')?.[1] ?? c.nombre, vs };
  }
  function armar({ nombre, corto, capitulo: c, sigla, entero }, partes) {
    const uno = (n, d, h, l = '') => `${n} ${c}:${d}${l}${h !== d ? '-' + h : ''}`, a = partes[0][0].v, z = partes.at(-1).at(-1).v, con = t => `${t} (${sigla})`;
    return partes.map((g, i) => { const d = g[0].v, h = g.at(-1).v, l = g.length === 1 ? g[0].letra : '', [p, q] = entero ? [d, h] : [a, z]; return { etiqueta: uno(nombre, d, h, l), lineas: [g.map(x => x.texto).join(' ')], versos: g.map(({ n, texto }) => ({ n, texto })), referencia: con(uno(nombre, d, h, l)), refCorta: con(uno(corto, d, h, l)), pasaje: con(uno(nombre, p, q)), pasajeCorto: con(uno(corto, p, q)), ultima: entero ? partes[i + 1]?.[0].v !== h : i === partes.length - 1 }; });
  }
  const sinDividir = x => { const p = leer(x); return p ? { ...x, diapositivas: armar(p, p.vs.map(v => [{ ...v, v: v.n }])) } : x; };
  const mismo = (a, b) => { if (a?.titulo !== b?.titulo) return false; const p = leer(a), q = leer(b); return !!p && !!q && JSON.stringify(p.vs) === JSON.stringify(q.vs); };
  const NEXO = /^(y|e|o|u|ni|que|para|porque|pues|como|cuando|donde|mas|pero|sino|según|segun|hasta|desde|con|sin|sobre|entre|por|en|a|de)$/i, FLOJA = /^(el|la|los|las|un|una|unos|unas|y|e|o|u|ni|a|al|de|del|en|con|por|para|que|se|no|lo|le|les|su|sus|mi|mis|tu|tus|te|me|os|nos|como|sin|más|muy|es)$/i;
  function costoCorte(antes, despues) { if (/[.!?…]["»”’')\]]*$/.test(antes)) return 0; if (/[;:]["»”’')\]]*$/.test(antes)) return 5; if (/[,—–]["»”’')\]]*$/.test(antes)) return 12; return (FLOJA.test(antes) ? 85 : NEXO.test(despues.replace(/^[¿¡"«“(]+/, '')) ? 38 : 62); }
  function trozos(ps, cabe, lleno) {
    const n = ps.length; if (!n || cabe(0, n)) return [ps.slice()]; const mejor = Array(n + 1).fill(Infinity), va = Array(n + 1).fill(n); mejor[n] = 0;
    for (let i = n - 1; i >= 0; i--) for (let j = i + 1; j <= n && (j === i + 1 || cabe(i, j)); j++) { const c = 100 + 70 * (1 - Math.min(1, lleno(i, j))) ** 2 + (j - i === 1 ? 150 : j - i === 2 ? 50 : 0) + (j < n ? costoCorte(ps[j - 1], ps[j]) : 0) + mejor[j]; if (c < mejor[i]) { mejor[i] = c; va[i] = j; } }
    const r = []; for (let i = 0; i < n; i = va[i]) r.push(ps.slice(i, va[i])); return r;
  }
  g.Pasajes = { cita, versos, leer, armar, sinDividir, mismo, trozos, limpio };
})(typeof module === 'object' ? module.exports = {} : globalThis);

},
"nube/paquete.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { pipeline } = require('node:stream/promises');
const { HUELLA, EXT } = require('./fondos.cjs'), MARCA = Buffer.from('PROYECTERO-1\n');
async function guardar(destino, indice, archivos) { // archivos: [{ huella, ext, ruta }]
  const l = []; for (const a of archivos) l.push({ ...a, peso: (await fs.promises.stat(a.ruta)).size }); const j = Buffer.from(JSON.stringify({ ...indice, formato: 1, archivos: l.map(({ ruta, ...a }) => a) })), n = Buffer.alloc(4); n.writeUInt32LE(j.length); const t = destino + '.nuevo';
  try { await fs.promises.writeFile(t, Buffer.concat([MARCA, n, j])); for (const a of l) await pipeline(fs.createReadStream(a.ruta), fs.createWriteStream(t, { flags: 'a' })); if ((await fs.promises.stat(t)).size !== MARCA.length + 4 + j.length + l.reduce((s, a) => s + a.peso, 0)) throw new Error('Un fondo cambió mientras se guardaba. Prueba de nuevo.'); await fs.promises.rename(t, destino); } catch (e) { await fs.promises.rm(t, { force: true }); throw e.code === 'ENOSPC' ? new Error('No queda espacio ahí para guardar el archivo') : e; }
}
const malo = () => new Error('Ese archivo no es del proyectero, o está incompleto');
async function leerIndice(a) {
  const h = await fs.promises.open(a); try {
    const { size } = await h.stat(), c = Buffer.alloc(MARCA.length + 4); await h.read(c, 0, c.length, 0); if (!c.subarray(0, MARCA.length).equals(MARCA)) throw malo(); const n = c.readUInt32LE(MARCA.length); if (n > 5e7 || c.length + n > size) throw malo();
    const b = Buffer.alloc(n); await h.read(b, 0, n, c.length); let j; try { j = JSON.parse(b.toString('utf8')); } catch { throw malo(); } if (j.formato !== 1 || !Array.isArray(j.archivos)) throw malo();
    let i = c.length + n; const l = j.archivos.map(x => { if (!HUELLA.test(x?.huella) || !EXT.test(x.ext) || !Number.isInteger(x.peso) || x.peso < 1) throw malo(); const r = { huella: x.huella, ext: x.ext, peso: x.peso, desde: i }; i += x.peso; return r; }); if (i !== size) throw malo(); return { indice: j, archivos: l };
  } finally { await h.close(); }
}
async function sacar(a, x, destino) {
  const h = crypto.createHash('sha256'); await fs.promises.mkdir(path.dirname(destino), { recursive: true }); await pipeline(fs.createReadStream(a, { start: x.desde, end: x.desde + x.peso - 1 }), async function* (s) { for await (const b of s) { h.update(b); yield b; } }, fs.createWriteStream(destino)); if (h.digest('hex') !== x.huella) { await fs.promises.rm(destino, { force: true }); throw malo(); }
}
module.exports = { guardar, leerIndice, sacar };

},
"nube/quitados.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path');
const LUGARES = ['fondos', 'video', 'audio', 'imagen'], claveDe = m => m.huella || 'uid:' + (m.uid ?? m.id);
function crearQuitados({ carpeta, fondos, textos = () => [], nombres = () => [], basura }) {
  const archivo = path.join(carpeta, 'quitados.json'); let q = {}; try { q = JSON.parse(fs.readFileSync(archivo, 'utf8')) ?? {}; } catch { /* nada quitado */ } for (const l of LUGARES) q[l] ??= {};
  const anotar = () => { fs.mkdirSync(carpeta, { recursive: true }); fs.writeFileSync(archivo + '.nuevo', JSON.stringify(q)); fs.renameSync(archivo + '.nuevo', archivo); };
  const bien = l => { if (!LUGARES.includes(l)) throw new Error('Lugar desconocido'); return l; }, fuera = (l, k) => Object.hasOwn(q[l] ?? {}, k);
  function usos(claves) { const n = nombres(), t = textos(), r = new Map(); for (const k of claves) { const l = n.filter(x => x.texto.includes(k)).map(x => x.titulo); r.set(k, { nombres: l, usa: l.length > 0 || t.some(x => x.includes(k)) }); } return r; }
  function quitar(l, claves) {
    bien(l); claves = [...new Set(claves.map(String))].filter(k => !fuera(l, k)); const u = usos(claves), van = new Set(); let usan = 0;
    for (const k of claves) { const x = u.get(k); if (x.usa) { usan++; x.nombres.forEach(n => van.add(n)); }
      if (l === 'imagen') { q.imagen[k] = fondos.imagenes.marca(k) ?? 'de otro'; if (fondos.imagenes.marca(k)) fondos.imagenes.quitar(k); } else q[l][k] = l === 'fondos' ? x.usa ? 'queda' : 'basura' : 1; }
    anotar(); return { quitados: claves, usan, nombres: [...van] };
  }
  function volver(l, claves = null) {
    bien(l); for (const k of claves ?? Object.keys(q[l])) { if (!fuera(l, k)) continue; if (l === 'imagen' && typeof q.imagen[k] === 'number' && fondos.tengo(k)) fondos.imagenes.poner(k, q.imagen[k]); delete q[l][k]; } anotar();
  }
  const olvidar = (l, k) => { if (fuera(l, k)) { delete q[l][k]; anotar(); } };
  async function limpiar() {
    const l = Object.keys(q.fondos).filter(k => q.fondos[k] === 'basura'); if (!l.length) return 0; const u = usos(l); let n = 0;
    for (const k of l) { if (!fuera('fondos', k)) continue; if (fondos.imagenes.marca(k) || u.get(k).usa) { q.fondos[k] = 'queda'; continue; } const a = fondos.tengo(k); try { if (a && fs.existsSync(a)) await basura(a); fondos.soltar(k); delete q.fondos[k]; n++; } catch (e) { console.error('Papelera:', e.message); } }
    anotar(); return n;
  }
  return { fuera, quitar, volver, olvidar, limpiar, cuantos: l => Object.keys(q[bien(l)]).length };
}
function textosDe(carpetas, sueltos) {
  const r = [], lee = a => { try { if (fs.statSync(a).size < 40e6) r.push(fs.readFileSync(a, 'utf8')); } catch { /* no está */ } };
  const ver = (d, hondo) => { let l = []; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const x of l) { const a = path.join(d, x.name); if (x.isDirectory()) { if (hondo) ver(a, hondo - 1); } else if (/\.(json|culto)$/i.test(x.name) && !/^presentaciones/i.test(x.name)) lee(a); } };
  carpetas.forEach((d, i) => ver(d, i ? 2 : 0)); sueltos.forEach(lee); return r;
}
module.exports = { crearQuitados, claveDe, textosDe };

},
"nube/catalogo.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { once } = require('node:events');
const API = 'https://www.googleapis.com/drive/v3/files', CARPETA = 'application/vnd.google-apps.folder', APARTE = '_Proyectero', EXT = /\.(mp4|m4v|mov|webm|jpe?g|png|gif|bmp|webp)$/i, FRESCO = 10 * 60000;
const ESPANOL = { ABSTRACT: 'abstracto', AURORA: 'aurora boreal', 'BLUR NOISER': 'borroso', BOREAL: 'aurora boreal', CELEBRATE: 'celebrar fiesta', CLOUDS: 'nubes cielo', 'CLOUDS FRAME': 'nubes marco', COLORS: 'colores', 'CRYSTAL COLORS': 'cristal colores', 'DARK SILK': 'seda oscura', 'DEEP GLOW': 'brillo', FIRE: 'fuego', FIREWORKS: 'fuegos artificiales', FLOWERS: 'flores', 'FLORAL ARCHES': 'arcos flores', FORMS: 'formas', GARDEN: 'jardín', GLASS: 'vidrio', GLITTER: 'brillo escarcha', GOLD: 'oro dorado', GRADIENT: 'degradado', HAZE: 'neblina', HEART: 'corazón', INK: 'tinta', 'JESUS CROSS': 'jesús cruz', 'LIGHT GRIDS': 'luces', 'LIGHT LEAKS': 'luces', LINES: 'líneas', LION: 'león', MARBLE: 'mármol', MARBLING: 'mármol', MINIMAL: 'simple', MOUNTAINS: 'montañas', NATURE: 'naturaleza', NEON: 'neón', NEW: 'nuevos', ORBIT: 'órbita planeta', PAPER: 'papel', PARTICLES: 'partículas', PORTALS: 'portales', RAYS: 'rayos', RIBBONS: 'cintas', SHIMMER: 'brillo', SMOKE: 'humo', SWIRLS: 'remolinos', TUNNEL: 'túnel', WAVES: 'olas ondas', WORSHIP: 'adoración' };
const falla = (m, mas) => Object.assign(new Error(m), mas);
const limpio = n => n.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').trim();
function crearCatalogo({ carpeta, fondos, alCambiar = () => {}, quitado = () => false, alPedir = () => {}, pedir = fetch, fuente = async () => null, ahora = Date.now }) {
  const archivo = path.join(carpeta, 'catalogo.json'), muestras = path.join(carpeta, 'muestras'); let g = null, leyendo = null, fotos = null, trayendoF = null; const bajando = new Map(), porMuestra = new Map();
  try { g = JSON.parse(fs.readFileSync(archivo, 'utf8')); } catch { /* la primera vez */ }
  const guardar = (a, b) => { fs.mkdirSync(path.dirname(a), { recursive: true }); fs.writeFileSync(a + '.nuevo', b); fs.renameSync(a + '.nuevo', a); };
  const archivoP = path.join(carpeta, 'permiso.json'); let permisos = {}, clave = null, raiz = null; const vistos = new Map(); try { permisos = JSON.parse(fs.readFileSync(archivoP, 'utf8')) ?? {}; } catch { /* todavía ninguno */ }
  const usar = p => { if (raiz !== p.raiz && (raiz || g && g.raiz !== p.raiz)) { g = null; mapa = null; } clave = p.clave; raiz = p.raiz; return true; }; for (const p of Object.values(permisos)) if (p?.raiz === g?.raiz) { clave = p.clave; raiz = p.raiz; }
  async function permiso(org) {
    if (!org) return false; if (ahora() - (vistos.get(org) ?? -Infinity) < FRESCO) return permisos[org] ? usar(permisos[org]) : false; let p; try { p = await fuente(org); } catch (e) { if (permisos[org]) return usar(permisos[org]); throw falla('No hay conexión con el catálogo de fondos', { red: true }); }
    vistos.set(org, ahora()); const antes = JSON.stringify(permisos); if (p?.clave && p?.raiz) permisos[org] = { clave: p.clave, raiz: p.raiz }; else delete permisos[org]; if (JSON.stringify(permisos) !== antes) guardar(archivoP, JSON.stringify(permisos)); return permisos[org] ? usar(permisos[org]) : false;
  }
  async function traer(url, op = {}, t = 30000) {
    let r; try { r = await pedir(url, { ...op, signal: op.signal ?? AbortSignal.timeout(t) }); } catch { throw falla('No hay conexión con el catálogo de fondos', { red: true }); }
    if (r.ok || r.status === 416) return r; throw falla(r.status === 404 ? 'Ese fondo ya no está en el catálogo' : r.status === 403 || r.status === 429 ? 'Google pide esperar un poco. Inténtalo en unos minutos.' : 'El catálogo de fondos no responde ahora', { estado: r.status, red: r.status >= 500 || r.status === 403 || r.status === 429 });
  }
  const contenido = async (id, op, t) => { if (!clave) throw falla('No hay conexión con el catálogo de fondos', { red: true }); return traer(`${API}/${encodeURIComponent(id)}?${new URLSearchParams({ alt: 'media', key: clave })}`, op, t); };
  async function hijos(ids) {
    const partes = []; let i = 0; const turno = async () => { while (i < ids.length) { const k = i++; partes[k] = await deUna(ids[k]); } }; await Promise.all(Array.from({ length: Math.min(8, ids.length) }, turno)); return partes.flat();
  }
  async function deUna(id) {
    const todo = []; let pagina = ''; do {
      const r = await (await traer(`${API}?${new URLSearchParams({ key: clave, q: `'${id}' in parents and trashed=false`, pageSize: '1000', fields: 'nextPageToken,files(id,name,mimeType,size,parents,md5Checksum,sha256Checksum,thumbnailLink,videoMediaMetadata(durationMillis),imageMediaMetadata(width))', ...(pagina ? { pageToken: pagina } : {}) })}`)).json(); todo.push(...r.files); pagina = r.nextPageToken;
    } while (pagina); return todo;
  }
  async function leer() {
    const nombre = new Map([[raiz, '']]), l = []; let capa = [raiz], aparte = [];
    for (let n = 0; capa.length && n < 5; n++) { const x = await hijos(capa); capa = []; for (const f of x) { const de = nombre.get(f.parents?.[0]) ?? ''; if (f.mimeType === CARPETA) { if (n === 0 && f.name.startsWith(APARTE)) aparte = await hijos([f.id]); else { nombre.set(f.id, de ? de + ' › ' + f.name : f.name); capa.push(f.id); } } else if (EXT.test(f.name) && f.sha256Checksum) l.push({ id: f.id, nombre: f.name, carpeta: de, peso: +f.size, md5: f.md5Checksum, sha: f.sha256Checksum, foto: f.thumbnailLink ?? null, s: Math.round((f.videoMediaMetadata?.durationMillis ?? 0) / 1000) }); } }
    if (!l.length) throw falla(g ? 'No pude leer el catálogo de fondos' : 'El catálogo de fondos todavía no está compartido', { vacio: true });
    const a = Object.fromEntries(aparte.map(f => [f.name, { id: f.id, md5: f.md5Checksum, sha: f.sha256Checksum, peso: +f.size }]));
    g = { raiz, cuando: ahora(), fondos: l.sort((x, y) => x.carpeta.localeCompare(y.carpeta) || x.nombre.localeCompare(y.nombre, 'es', { numeric: true })), aparte: a }; guardar(archivo, JSON.stringify(g)); mapa = null; return g;
  }
  const refrescar = () => leyendo ??= leer().finally(() => { leyendo = null; });
  async function lasFotos() {
    const a = g?.aparte['fotos.pack']; if (fotos && (!a || fotos.md5 === a.md5)) return fotos; const local = path.join(carpeta, 'fotos.pack');
    const abrir = b => { const n = b.readUInt32LE(0), i = JSON.parse(b.subarray(4, 4 + n)); return { md5: crypto.createHash('md5').update(b).digest('hex'), i, b, de: 4 + n }; };
    if (!fotos) try { fotos = abrir(fs.readFileSync(local)); } catch { /* todavía no */ } if (!a || fotos?.md5 === a.md5) return fotos;
    trayendoF ??= (async () => { const b = Buffer.from(await (await contenido(a.id, {}, 120000)).arrayBuffer()), x = abrir(b); if (x.md5 !== a.md5) throw falla('Las fotos llegaron dañadas'); guardar(local, b); fotos = x; mapa = null; })().finally(() => { trayendoF = null; }); try { await trayendoF; } catch (e) { if (!fotos) throw e; } return fotos;
  }
  let mapa = null; const buscar = q => { if (!g) return null; mapa ??= { id: new Map(g.fondos.map(f => [f.id, f])), sha: new Map(g.fondos.flatMap(f => { const c = copia(f); return [[f.sha, f], ...(c ? [[c.sha, f]] : [])]; })) }; return mapa.id.get(q) ?? mapa.sha.get(q) ?? null; };
  const copia = f => g?.aparte[f.md5 + '.mp4'] ?? null; // la copia que sí se puede mostrar
  const loQueBaja = f => { const c = copia(f); return c ? { id: c.id, sha: c.sha, peso: c.peso, ext: 'mp4' } : { id: f.id, sha: f.sha, peso: f.peso, ext: path.extname(f.nombre).slice(1).toLowerCase() }; };
  const roto = f => !!fotos?.i.rotos?.includes(f.md5);
  const vista = f => { const q = loQueBaja(f), b = bajando.get(f.id); return { id: f.id, titulo: limpio(f.nombre), carpeta: f.carpeta, tipo: /\.(jpe?g|png|gif|bmp|webp)$/i.test(f.nombre) ? 'imagen' : 'video', peso: q.peso, s: fotos?.i.datos?.[f.md5]?.s ?? f.s, ancho: fotos?.i.datos?.[f.md5]?.w ?? 0, tengo: !!fondos.tengo(q.sha) && !quitado(q.sha), va: b ? b.va : null }; };
  async function listar({ org, otra = false }) {
    if (!await permiso(org)) throw falla('El catálogo de fondos todavía no está disponible para tu iglesia'); let guardado = false;
    if (!g) await refrescar(); else if (otra || ahora() - g.cuando > FRESCO) { try { await refrescar(); } catch (e) { guardado = true; if (!e.red && !e.vacio) console.error('Catálogo de fondos:', e.message); } }
    await lasFotos().catch(() => {}); if (!guardado) lasMuestras(); const vistos = new Set();
    return { guardado, fondos: g.fondos.filter(f => !roto(f)).filter(f => { const k = f.carpeta + f.md5; if (vistos.has(k)) return false; vistos.add(k); return true; }).map(f => { const v = vista(f), c = f.carpeta.split(' › ').at(-1); return { ...v, buscar: [v.titulo, f.carpeta, ESPANOL[c] ?? ''].join(' ') }; }) };
  }
  async function foto(q) { const f = buscar(q); if (!f) return null; const p = (await lasFotos().catch(() => null)) ?? fotos, x = p?.i.fotos[f.md5]; if (x) return p.b.subarray(p.de + x[0], p.de + x[0] + x[1]); if (!f.foto) return null; const r = await traer(f.foto.replace(/=s\d+$/, '=s480')); return Buffer.from(await r.arrayBuffer()); }
  const local = () => { const m = g?.aparte['muestras.pack'], a = m && path.join(carpeta, m.md5 + '.muestras'); return a && fs.existsSync(a) ? a : null; }; let trayendoM = null, muestrasMal = 0;
  function lasMuestras() {
    const m = g?.aparte['muestras.pack']; if (!m || local() || trayendoM || ahora() - muestrasMal < FRESCO) return trayendoM; const a = path.join(carpeta, m.md5 + '.muestras');
    return trayendoM = (async () => { const h = crypto.createHash('md5'); fs.mkdirSync(carpeta, { recursive: true }); const s = await fs.promises.open(a + '.baja', 'w'); try { for await (const x of (await contenido(m.id, {}, 30 * 60000)).body) { h.update(x); await s.writeFile(x); } } finally { await s.close(); } if (h.digest('hex') !== m.md5) throw falla('Las muestras llegaron dañadas'); for (const f of fs.readdirSync(carpeta)) if (f.endsWith('.muestras')) fs.rmSync(path.join(carpeta, f), { force: true }); fs.renameSync(a + '.baja', a); fs.rmSync(muestras, { recursive: true, force: true }); })().catch(() => { muestrasMal = ahora(); }).finally(() => { trayendoM = null; });
  }
  async function muestra(q) {
    const f = buscar(q); if (!f) return null; const a = path.join(muestras, f.md5 + '.webm'), x = fotos?.i.muestras?.[f.md5], m = g.aparte['muestras.pack'], todas = local();
    if (x && todas && fotos.i.de === m.md5) { const s = await fs.promises.open(todas, 'r'); try { return (await s.read(Buffer.alloc(x[1]), 0, x[1], x[0])).buffer; } finally { await s.close(); } }
    if (fs.existsSync(a)) return fs.promises.readFile(a); if (!x || !m || fotos.i.de !== m.md5) return null;
    if (!porMuestra.has(a)) porMuestra.set(a, (async () => { const r = await contenido(m.id, { headers: { range: `bytes=${x[0]}-${x[0] + x[1] - 1}` } }), b = Buffer.from(await r.arrayBuffer()); if (b.length !== x[1]) throw falla('La muestra llegó cortada'); guardar(a, b); return b; })().finally(() => porMuestra.delete(a))); return porMuestra.get(a);
  }
  function descargar(q) {
    const f = buscar(q); if (!f) return Promise.reject(falla('Ese fondo ya no está en el catálogo')); const d = loQueBaja(f); if (fondos.tengo(d.sha)) { alPedir(d.sha); alCambiar(vista(f)); return Promise.resolve(d.sha); } if (bajando.has(f.id)) return bajando.get(f.id).p;
    const corte = new AbortController(), b = { va: 0, corte }; let dicho = 0; const contar = v => { b.va = v; if (ahora() - dicho > 250) { dicho = ahora(); alCambiar(vista(f)); } };
    b.p = (async () => {
      const t = path.join(fondos.carpeta, d.sha + '.' + d.ext + '.baja'); fs.mkdirSync(fondos.carpeta, { recursive: true });
      for (let v = 0; ; v++) { let ya = 0; try { ya = fs.statSync(t).size; } catch { /* de cero */ } if (ya > d.peso) { fs.rmSync(t); ya = 0; } if (ya === d.peso) break;
        try { let quieto; const vivo = () => { clearTimeout(quieto); quieto = setTimeout(() => corte.signal.aborted || r?.body?.cancel().catch(() => {}), 30000); }; let r; r = await contenido(d.id, { headers: ya ? { range: `bytes=${ya}-` } : {}, signal: corte.signal }); if (ya && r.status !== 206) ya = 0; const s = fs.createWriteStream(t, { flags: ya ? 'a' : 'w' }); let mal = null; s.on('error', e => { mal = e; });
          try { vivo(); for await (const x of r.body) { vivo(); if (mal) throw mal; if (!s.write(x)) await once(s, 'drain').catch(() => {}); ya += x.length; contar(ya / d.peso); } } finally { clearTimeout(quieto); await new Promise(k => mal ? k() : s.end(k)); } if (mal) throw mal; if (ya < d.peso) throw falla('Se cortó la descarga', { red: true });
        } catch (e) { if (corte.signal.aborted) throw falla('Descarga cancelada', { cancelada: true }); if (e.code === 'ENOSPC') throw falla('No queda espacio en este computador'); if (e.estado === 404 || v >= 2) throw e.estado ? e : falla('Se cortó la descarga. Tócalo otra vez y sigue donde iba.', { red: true }); await new Promise(k => setTimeout(k, 1500 * (v + 1))); } }
      const h = crypto.createHash('sha256'); for await (const x of fs.createReadStream(t)) h.update(x); if (h.digest('hex') !== d.sha) { fs.rmSync(t, { force: true }); throw falla('El fondo llegó dañado. Tócalo otra vez.'); }
      await fondos.recibir(d.sha, d.ext, t); fondos.imagenes?.esFondo(d.sha); alPedir(d.sha); fondos.titular(d.sha, limpio(f.nombre)); await foto(f.id).then(b => fondos.ponFoto(d.sha, b)).catch(() => {}); return d.sha;
    })().finally(() => { bajando.delete(f.id); alCambiar(vista(f)); }); bajando.set(f.id, b); alCambiar(vista(f)); return b.p;
  }
  async function porHuella(h, org) { if (!await permiso(org).catch(() => false)) return false; if (!g || !buscar(h) && ahora() - g.cuando > FRESCO) await refrescar(); const f = buscar(h); if (!f || loQueBaja(f).sha !== h) return false; await descargar(f.id); return true; }
  return { listar, foto, muestra, descargar, porHuella, cancelar: q => bajando.get(q)?.corte.abort(), lasMuestras, conocido: () => !!g, deHuella: h => buscar(h)?.id ?? null, cerrar() { for (const b of bajando.values()) b.corte.abort(); } };
}
module.exports = { crearCatalogo };

},
"nube/envivo.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const { URL_BASE, CLAVE } = require('./cuenta.cjs');
const CANAL = 'repertorio-daw-', PUESTO = 'mt-puesto-', ESTADO = 'mt-estado-', LATIDO = 25000;
function crearEscucha({ alAviso, alUnirse = () => {}, url = `${URL_BASE.replace('http', 'ws')}/realtime/v1/websocket?apikey=${CLAVE}&vsn=1.0.0`, Socket = globalThis.WebSocket, reintento = 3000 }) {
  let ids = [], iglesia = null, ws = null, n = 0, latido = null, reloj = null, vivo = true;
  const mandar = (topic, event, payload) => { const ref = String(++n); ws.send(JSON.stringify({ topic, event, payload, ref, join_ref: event === 'phx_join' ? ref : undefined })); };
  const unir = tema => mandar('realtime:' + tema, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: false } });
  function cerrar() { clearInterval(latido); clearTimeout(reloj); const w = ws; ws = null; try { w?.close(); } catch { /* ya estaba cerrado */ } }
  function conectar() {
    cerrar(); if (!vivo || !(ids.length || iglesia)) return; const w = ws = new Socket(url); let contesta = true;
    const caido = () => { if (ws !== w) return; cerrar(); reloj = setTimeout(conectar, reintento); reloj.unref?.(); };
    w.onopen = () => { if (ws !== w) return; if (iglesia) unir(PUESTO + iglesia); ids.forEach(id => { unir(CANAL + id); unir(ESTADO + id); }); latido = setInterval(() => { if (!contesta) return caido(); contesta = false; mandar('phoenix', 'heartbeat', {}); }, LATIDO); latido.unref?.(); };
    w.onmessage = m => {
      if (ws !== w) return; contesta = true; let x; try { x = JSON.parse(m.data); } catch { return; }
      if (iglesia && x.topic === 'realtime:' + PUESTO + iglesia) { if (x.event === 'phx_reply' && x.payload?.status === 'ok') alUnirse(); else if (x.event === 'broadcast' && ['puesto', 'letra', 'config', 'lista'].includes(x.payload?.event)) alAviso(null, x.payload.event, {}); return; } // al unirse (o volver internet) se mira qué se perdió
      if (x.event === 'broadcast' && x.payload?.event === 'estado' && String(x.topic).startsWith('realtime:' + ESTADO)) { const id = x.topic.slice(('realtime:' + ESTADO).length); if (ids.includes(id)) alAviso(id, 'estado', x.payload.payload ?? {}); return; }
      if (x.event !== 'broadcast' || !['midi', 'cancion', 'slide'].includes(x.payload?.event)) return; const id = String(x.topic).slice(('realtime:' + CANAL).length); if (ids.includes(id)) alAviso(id, x.payload.event, x.payload.payload ?? {});
    };
    w.onclose = w.onerror = caido;
  }
  return { seguir(nuevos, org = null) { const l = [...nuevos].sort(); if (l.join() === ids.join() && org === iglesia && (ws || !(l.length || org))) return; ids = l; iglesia = org; conectar(); }, cerrar() { vivo = false; cerrar(); } };
}
const { hallarMarca } = require('../datos/partes.js').Partes, ESPERA = 3000; // «midi» llega hasta un pulso después del primer slide de su sección
const { sinTilde } = require('../datos/biblia.cjs');
function hallar(lista, rep, d) {
  const l = lista.filter(x => x.keynonia?.repertorio === rep), una = f => { const r = l.filter(f); return r.length === 1 ? r[0] : r.length ? r.find(x => l.indexOf(x) === d.posicion - 1) ?? r[0] : null; }, limpio = x => sinTilde(String(x ?? '')).trim();
  return (d.mi_id && una(x => x.keynonia.id === d.mi_id)) || (d.cancion_id && una(x => x.keynonia.id === d.cancion_id || x.keynonia.catalogo === d.cancion_id)) || (limpio(d.titulo) && una(x => limpio(x.tituloOriginal ?? x.titulo) === limpio(d.titulo) && (!d.cancion_id || !x.keynonia.catalogo))) || null;
}
function crearSeguidor({ cargar, cerrar = () => {}, preparar = () => {}, lista, vivo, abrir, avisar = () => {}, ahora = Date.now }) {
  let actual = null, puesto = null, rev = 0, horaRev = 0, nota = null, marcada = null, cola = Promise.resolve();
  const atendidas = new Map(), numerada = d => typeof d.sesion === 'string' && d.sesion && Number.isInteger(d.n), yaFue = d => numerada(d) && d.n <= (atendidas.get(d.sesion) ?? -Infinity);
  const anotar = d => { if (!numerada(d) || yaFue(d)) return; atendidas.delete(d.sesion); atendidas.set(d.sesion, d.n); if (atendidas.size > 20) atendidas.delete(atendidas.keys().next().value); };
  const sinRed = () => Object.assign(new Error('No hay conexión con Keynonia'), { red: true });
  async function buscar(id, d) { let x = hallar(lista(), id, d); if (!x) { const r = await cargar(id); x = hallar(lista(), id, d); if (!x && r?.guardado && numerada(d)) throw sinRed(); } return x; }
  const tiene = id => lista().some(x => x.keynonia?.repertorio === id);
  const seVe = (v, x, i) => v.i === i && JSON.stringify(v.item.diapositivas[i]?.lineas) === JSON.stringify(x.diapositivas[i].lineas);
  async function cumplir(id, evento, d) {
    if (!tiene(id)) await cargar(id);
    if (evento === 'slide') {
      const x = await buscar(id, d); if (!x) return; const i = hallarMarca(x.diapositivas, d); if (i < 0) return;
      actual = { rep: id, cancion: x.keynonia.id }; marcada = { rep: id, cancion: x.keynonia.id, seccion: d.seccion, t: d.llego }; const v = vivo(), ya = v?.item.keynonia?.id === x.keynonia.id && v.item.keynonia.repertorio === id;
      if (!ya || !seVe(v, x, i)) abrir(x.clave, i, !ya); return;
    }
    if (evento === 'cancion') {
      const x = await buscar(id, d);
      if (!x) { actual = null; return avisar(`Multipista abrió «${d.titulo || 'una canción'}», pero no está en ese repertorio`); }
      actual = { rep: id, cancion: x.keynonia.id }; if (vivo()?.item.keynonia?.id !== x.keynonia.id || vivo().item.keynonia.repertorio !== id) abrir(x.clave, 0, true); return;
    }
    if (d.repetida) { const x = await buscar(id, d); if (!x) return; actual = { rep: id, cancion: x.keynonia.id }; }
    const v = vivo()?.item.keynonia, de = actual?.rep === id ? actual.cancion : v?.repertorio === id ? v.id : null, x = de && lista().find(y => y.keynonia?.repertorio === id && y.keynonia.id === de); if (!x) return;
    const i = x.diapositivas.findIndex(s => s.seccion?.nota === d.note);
    if (d.slides === true || i >= 0 && !numerada(d) && marcada?.rep === id && marcada.cancion === de && marcada.seccion === x.diapositivas[i].seccion.id && d.llego - marcada.t < ESPERA) return;
    if (d.repetida && i >= 0 && v?.id === de && v.repertorio === id && seVe(vivo(), x, i)) return;
    if (i >= 0) abrir(x.clave, i, v?.id !== de || v.repertorio !== id); // la primera sección de una canción la abre
  }
  async function poner(p) {
    if (!p || puesto?.sello === p.sello) return; const antes = puesto;
    if (p.pasado) { if (!tiene(p.rep)) puesto = { ...p, abierto: false }; return; } // quedó puesto de otro día: no vuelve a aparecer
    if (!p.abierto) { if (tiene(p.rep)) cerrar(p.rep); if (actual?.rep === p.rep) actual = null; puesto = p; return; }
    const cambio = !antes?.abierto || antes.rep !== p.rep; if (cambio && !tiene(p.rep)) { await cargar(p.rep); actual = null; }
    if (p.cancion && (cambio || antes.cancion !== p.cancion)) {
      const buscar = () => lista().find(y => y.keynonia?.repertorio === p.rep && y.keynonia.id === p.cancion); let x = buscar(); if (!x) { await cargar(p.rep); x = buscar(); }
      if (x) { const v = vivo()?.item.keynonia, nueva = cambio || !antes.cancion; actual = { rep: p.rep, cancion: p.cancion }; if (v?.repertorio === p.rep && v.id === p.cancion) { /* ya está */ } else if (nueva) preparar(x.clave); else abrir(x.clave, 0, true); }
    }
    puesto = p;
  }
  return {
    puesto: p => cola = cola.then(() => poner(p)).catch(e => avisar(e.message)),
    aviso(id, evento, d = {}) {
      const t = ahora(), repetida = evento === 'estado', pasar = () => cola = cola.then(() => anotar(d));
      if (repetida) { evento = d.tipo; if (!['slide', 'midi', 'cancion'].includes(evento) || !numerada(d)) return cola; if (evento === 'midi' && (!Number.isInteger(d.note) || d.note === 120 || d.note === 122)) return cola; }
      else if (evento === 'midi') { if (!Number.isInteger(d.note) || d.note === 120 || d.note === 122) return cola; if (nota?.id === id && nota.n === d.note && t - nota.t < 350) return pasar(); nota = { id, n: d.note, t }; } // 120 y 122 (siguiente y anterior) ya vienen como «cancion»
      else if (Number.isInteger(d.rev)) { if (d.rev < rev && t - horaRev < 5000) return pasar(); rev = d.rev; horaRev = t; nota = null; } else nota = null; // otra canción: su primera sección puede ser la misma nota // uno viejo que llegó tarde
      return cola = cola.then(async () => {
        if (yaFue(d)) return;
        try { await cumplir(id, evento, { ...d, llego: t, repetida }); } catch (e) { if (e.red || e.sinSesion) { if (!repetida) avisar(e.message); return; } avisar(e.message); } // sin internet no queda anotada: la próxima repetición la cumple
        anotar(d);
      });
    },
    olvidar() { actual = nota = marcada = puesto = null; rev = 0; atendidas.clear(); },
  };
}
module.exports = { crearEscucha, crearSeguidor, hallar };

},
"motor/motor.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const { tipo } = require('../datos/etiquetas.js').Etiquetas, esDe = (etiqueta, grupo) => { const t = tipo(etiqueta)?.id; return !!t && (t === grupo || grupo === 'final' && t === 'outro'); };
const { buscar } = require('../datos/partes.js').Partes, { conJuntos, CUANTOS } = require('./juntos.cjs');
const { cada } = require('./automatico.cjs'), { alDia } = require('../datos/biblia.cjs'), { mismo } = require('../datos/pasajes.js').Pasajes;
const LADO = { siguiente: 1, anterior: -1 };
function crearMotor({ alCambiar = () => {} } = {}) {
  let n = 0;
  const e = { lista: [], previa: null, vivo: null, logo: false, negro: false, limpio: false, avanzar: true, nombre: '', cambiada: false, pausa: false, vuelta: 0, alertas: { guarderia: [], mensajes: [], ocultas: false, turno: 0 } };
  const copia = x => structuredClone(x);
  const util = item => { if (!item || !item.titulo || !Array.isArray(item.diapositivas)) throw new Error('Elemento no válido'); return alDia(copia(item)); };
  const poner = (item, i = 0, clave = null) => ({ item, i: Math.max(0, Math.min(i | 0, Math.max(0, item.diapositivas.length - 1))), clave });
  const irA = i => ({ ...poner(e.vivo.item, i, e.vivo.clave), turno: e.vivo.turno }), sola = x => x.tipo === 'presentacion' && !!cada(x.segundos);
  const lugar = clave => e.lista.findIndex(x => x.clave === clave);

  const igualP = (r, p) => { const f = d => JSON.stringify([d?.versos, d?.referencia]), v = f(p.item.diapositivas[p.i]); return r.diapositivas.findIndex(d => f(d) === v); };
  const enPasaje = (r, p) => { const i = igualP(r, p); if (i >= 0) return i; const n = p.item.diapositivas.slice(0, p.i + 1).flatMap(d => d.versos ?? []).findLast(v => v.n != null)?.n; return n == null ? -1 : r.diapositivas.findIndex(d => d.versos?.some(y => y.n === n)); };
  const seguirPasaje = r => { if (e.previa?.clave === r.clave) e.previa = poner(copia(r), Math.max(0, enPasaje(r, e.previa)), r.clave); if (e.vivo?.clave === r.clave) { const i = igualP(r, e.vivo); if (i >= 0) e.vivo = { ...poner({ ...copia(r), fondo: e.vivo.item.fondo }, i, r.clave), turno: e.vivo.turno }; } };

  const enSuLugar = (n, p) => { const d = p.item.diapositivas[p.i], i = d?.seccion && n.diapositivas[0]?.seccion ? buscar(n.diapositivas, d.seccion.id, d.slide) : p.i; return poner(n, i < 0 ? p.i : i, p.clave); };
  const ordenes = {
    ver({ item, i = 0 }) { e.previa = poner(util(item), i); },
    verDeLista({ clave, i = 0 }) { const x = e.lista[lugar(clave)]; if (x) e.previa = poner(copia(x), i, clave); },
    diapositivaPrevia({ i }) { if (e.previa) e.previa = poner(e.previa.item, i, e.previa.clave); },
    enVivo({ quieta } = {}) {
      if (!e.previa) return;
      e.vivo = { ...copia(e.previa), turno: ++n }; e.negro = e.logo = e.limpio = e.pausa = false;
      const s = !quieta && e.avanzar && e.previa.clave ? e.lista[lugar(e.previa.clave) + 1] : null;
      if (s) e.previa = poner(copia(s), 0, s.clave);
    },
    lanzar({ clave, i = 0 }) { const x = e.lista[lugar(clave)]; if (!x) throw new Error('Eso ya no está en la lista'); e.vivo = { ...poner(copia(x), i, clave), turno: ++n }; e.negro = e.logo = e.limpio = e.pausa = false; },
    seguir({ clave, i = 0, destapar }) { const x = e.lista[lugar(clave)]; if (!x) return; e.vivo = poner(copia(x), i, clave); e.pausa = e.limpio = false; if (destapar) e.negro = e.logo = false; },
    diapositivaVivo({ i }) { if (e.vivo) { e.vivo = irA(i); e.limpio = false; } },
    mover({ hacia }) { if (!e.vivo || !LADO[hacia]) return; const t = e.vivo.item.diapositivas.length, i = e.vivo.i + LADO[hacia]; e.vivo = irA(sola(e.vivo.item) ? (i + t) % t : i); },
    pasarSola() { const v = e.vivo; if (!v || !sola(v.item)) return; const ds = v.item.diapositivas, i = (v.i + 1) % ds.length; if (ds[i].fondo?.tipo === 'video' && ds[i].fondo.archivo === ds[v.i].fondo?.archivo) e.vuelta++; e.vivo = irA(i); },
    segundos({ clave, presentacion, segundos }) { const s = cada(segundos), es = x => x?.tipo === 'presentacion' && (presentacion ? x.presentacion === presentacion : x.clave === clave), pon = x => { if (s) x.segundos = s; else delete x.segundos; }; for (const x of e.lista) if (es(x) && (x.segundos ?? null) !== s) { pon(x); e.cambiada = true; } for (const p of [e.previa, e.vivo]) if (p && (es(p.item) || clave && p.clave === clave && p.item.tipo === 'presentacion')) pon(p.item); },
    extremo({ cual }) { if (e.vivo) e.vivo = irA(cual === 'final' ? 1e9 : 0); },
    saltar({ grupo }) {
      if (!e.vivo) return; const d = e.vivo.item.diapositivas;
      for (let k = 1; k <= d.length; k++) { const i = (e.vivo.i + k) % d.length; if (esDe(d[i].etiqueta, grupo)) { e.vivo = poner(e.vivo.item, i, e.vivo.clave); return; } }
    },
    elegirLista({ hacia }) { if (!LADO[hacia]) return; const p = e.previa?.clave ? lugar(e.previa.clave) : -1, x = e.lista[p + LADO[hacia]]; if (x) e.previa = poner(copia(x), 0, x.clave); },
    anotar({ clave, nota }) { const x = e.lista[lugar(clave)]; if (x) { x.nota = String(nota || '').slice(0, 300); e.cambiada = true; } },
    moverLista({ hacia }) {
      if (!LADO[hacia]) return; const p = e.vivo?.clave ? lugar(e.vivo.clave) : -1, x = e.lista[p + LADO[hacia]];
      if (x) { e.vivo = poner(copia(x), 0, x.clave); e.previa = copia(e.vivo); e.pausa = false; }
    },
    logo() { e.logo = !e.logo; }, negro() { e.negro = !e.negro; }, limpiar() { e.limpio = !e.limpio; },
    capa({ cual, si }) { if (['logo', 'negro', 'limpio'].includes(cual)) e[cual] = !!si; },
    numeroLista({ n }) { const x = e.lista[n - 1]; if (x) { e.previa = poner(copia(x), 0, x.clave); ordenes.enVivo(); } },
    numeroDiapositiva({ n }) { if (e.vivo?.item.diapositivas[n - 1]) ordenes.diapositivaVivo({ i: n - 1 }); },
    reproducir({ modo }) { e.pausa = modo === 'cambiar' ? !e.pausa : modo === 'no'; },
    repetirDiapositiva() { if (e.vivo) { e.vuelta++; e.limpio = e.pausa = false; } },
    quitarDeVivo() { e.vivo = null; },
    agregar({ item, en }) { const x = { ...util(item), clave: 'l' + ++n }; x.uid = crypto.randomUUID(); e.lista.splice(Number.isInteger(en) ? en : e.lista.length, 0, x); e.cambiada = true; e.previa = poner(copia(x), e.previa?.item.titulo === x.titulo ? e.previa.i : 0, x.clave); },
    quitar({ clave }) { const p = lugar(clave); if (p >= 0) { e.lista.splice(p, 1); e.cambiada = true; } },
    reordenar({ clave, a }) { const p = lugar(clave); if (p < 0) return; const [x] = e.lista.splice(p, 1); e.lista.splice(Math.max(0, Math.min(a, e.lista.length)), 0, x); e.cambiada = true; },
    fondoPrevia({ fondo }) { if (!e.previa || e.previa.item.tipo === 'presentacion') return; e.previa.item.fondo = copia(fondo); const x = e.lista[lugar(e.previa.clave)]; if (x) { x.fondo = copia(fondo); e.cambiada = true; } },
    camara({ id, titulo, frente, fondo }) {
      const es = f => f?.tipo === 'camara' && f.camara === id, uno = x => { const era = JSON.stringify(x); if (x.tipo === 'medio') { if (es(x.fondo)) { x.fondo = copia(frente); x.titulo = titulo; } } else { if (es(x.fondo)) x.fondo = copia(fondo); for (const d of [...x.diapositivas, ...(x.sueltas ?? [])]) if (es(d.fondo)) d.fondo = copia(fondo); } return era !== JSON.stringify(x); };
      for (const x of e.lista) if (uno(x)) e.cambiada = true; if (e.previa) uno(e.previa.item);
      const v = e.vivo?.item; if (v?.tipo === 'medio' && es(v.fondo)) { const { audio, audioId, volumen, ...sin } = v.fondo; v.fondo = { ...sin, ...(frente.audio ? { audio: frente.audio, audioId: frente.audioId, volumen: frente.volumen } : {}) }; }
    },
    temaDeSiempre({ tipo, de, a }) { const f = JSON.stringify(de ?? null), va = x => x?.tipo === tipo && JSON.stringify(x.fondo ?? null) === f; for (const x of [...e.lista, e.previa?.item]) if (va(x)) x.fondo = copia(a); },
    fondoDe({ clave, fondo }) {
      const x = e.lista[lugar(clave)]; if (!x || x.tipo === 'presentacion') return; const poner1 = y => { y.fondo = copia(fondo); for (const d of [...y.diapositivas, ...(y.sueltas ?? [])]) delete d.fondo; if (!y.keynonia?.repertorio && !y.soloLista) y.fondoPropio = true; };
      poner1(x); e.cambiada = true; if (e.previa?.clave === clave) poner1(e.previa.item);
    },
    presentacion({ item }) { const n = util(item), es = x => x?.tipo === 'presentacion' && x.presentacion === n.presentacion; e.lista = e.lista.map(x => es(x) ? (e.cambiada = true, { ...copia(n), clave: x.clave, nota: x.nota, uid: x.uid }) : x); if (es(e.previa?.item)) e.previa = poner(copia(e.previa.clave ? e.lista[lugar(e.previa.clave)] ?? n : n), e.previa.i, e.previa.clave); },
    corregida({ item }) {
      const n = util(item), es = x => x?.tipo === 'cancion' && x.id === n.id && !x.soloLista && (x.keynonia?.repertorio ?? null) === (n.keynonia?.repertorio ?? null), sinFondo = ds => ds.map(({ fondo, ...d }) => copia(d)),
        propio = x => x.fondoPropio ? { ...copia(n), fondo: x.fondo, fondoPropio: true, diapositivas: sinFondo(n.diapositivas), ...(n.sueltas ? { sueltas: sinFondo(n.sueltas) } : {}) } : copia(n), con = x => x.keynonia?.repertorio ? propio(x) : conJuntos(propio(x), x.juntos); // en un repertorio, cuántos van juntos lo dice Keynonia
      e.lista = e.lista.map(x => es(x) ? (e.cambiada = true, { ...con(x), clave: x.clave, nota: x.nota }) : x);
      if (es(e.previa?.item)) e.previa = enSuLugar(con(e.previa.item), e.previa);
    },
    corregirLista({ clave, item, soltar }) {
      const x = e.lista[lugar(clave)]; if (!x) throw new Error('Esa canción ya no está en la lista'); const { soloLista, fondoPropio, clave: _, ...n } = util(item), r = conJuntos({ ...n, clave, nota: x.nota, ...(soltar ? {} : { soloLista: true }) }, x.juntos);
      e.lista = e.lista.map(y => y === x ? r : y); e.cambiada = true; if (e.previa?.clave === clave) e.previa = enSuLugar(copia(r), e.previa);
    },
    pasaje({ clave, item }) {
      const k = lugar(clave), x = e.lista[k]; if (!x || x.tipo !== 'biblia') throw new Error('Ese pasaje ya no está en la lista'); const { clave: _, ...n } = util(item), r = e.lista[k] = { ...n, fondo: x.fondo, clave, nota: x.nota, uid: x.uid }; e.cambiada = true; seguirPasaje(r);
    },
    sinVerso({ clave, titulo, items, sigue }) {
      const k = lugar(clave), x = e.lista[k]; if (x?.tipo !== 'biblia' || x.titulo !== titulo || !items?.length) throw new Error('Ese pasaje cambió. Inténtalo de nuevo');
      const r = items.map((it, q) => ({ ...util(it), fondo: copia(x.fondo), nota: q ? '' : x.nota, clave: q ? 'l' + ++n : clave, uid: q ? crypto.randomUUID() : x.uid })); e.lista.splice(k, 1, ...r); e.cambiada = true;
      for (const y of r) { const i = y.diapositivas.findIndex(d => d.versos.some(v => v.n === sigue)); if (i >= 0 && e.previa?.clave === clave) { e.previa = poner(copia(y), i, y.clave); break; } }
      if (e.vivo?.clave === clave) for (const y of r) { const i = igualP(y, e.vivo); if (i >= 0) { e.vivo = { ...poner({ ...copia(y), fondo: e.vivo.item.fondo }, i, y.clave), turno: e.vivo.turno }; break; } }
    },
    dividido({ clave, titulo, diapositivas }) {
      if (!Array.isArray(diapositivas) || !diapositivas.length) return; if (clave) { const x = e.lista[lugar(clave)]; if (x?.tipo !== 'biblia' || x.titulo !== titulo) return; x.diapositivas = copia(diapositivas); return seguirPasaje(x); }
      const p = e.previa; if (p && !p.clave && p.item.tipo === 'biblia' && p.item.titulo === titulo) { const r = { ...p.item, diapositivas: copia(diapositivas) }; e.previa = poner(r, Math.max(0, enPasaje(r, p)), null); }
    },
    juntar({ clave, n }) {
      const k = lugar(clave); if (k < 0 || !CUANTOS.includes(n) || e.lista[k].tipo !== 'cancion') return; const x = e.lista[k] = conJuntos(e.lista[k], n); e.cambiada = true;
      if (e.previa?.clave === clave) { const antes = e.previa.item.diapositivas[e.previa.i]?.desde ?? e.previa.i; e.previa = poner(copia(x), n > 1 ? x.diapositivas.findLastIndex(d => d.desde <= antes) : antes, clave); }
    },
    guarderia({ texto }) { const t = String(texto ?? '').trim().slice(0, 12), a = e.alertas, ya = a.guarderia.find(x => x.texto === t); if (!t) return; if (ya) { ya.desde = Date.now(); a.ocultas = false; return; } if (a.guarderia.length >= 20) return; a.guarderia.push({ id: 'a' + ++n, texto: t, desde: Date.now() }); a.ocultas = false; },
    mensaje({ texto }) { const t = String(texto ?? '').replace(/\s+/g, ' ').trim().slice(0, 300), a = e.alertas; if (!t) return; if (a.mensajes.some(x => x.texto === t)) { a.ocultas = false; return; } if (a.mensajes.length >= 20) return; a.mensajes.push({ id: 'a' + ++n, texto: t, prioridad: false }); a.ocultas = false; },
    prioridad({ id }) { for (const x of e.alertas.mensajes) x.prioridad = x.id === id && !x.prioridad; },
    quitarAlerta({ id }) { const a = e.alertas; a.guarderia = a.guarderia.filter(x => x.id !== id); a.mensajes = a.mensajes.filter(x => x.id !== id); },
    quitarAlertas() { Object.assign(e.alertas, { guarderia: [], mensajes: [], ocultas: false }); },
    ocultarAlertas() { e.alertas.ocultas = !e.alertas.ocultas; },
    otroMensaje() { e.alertas.turno++; },
    avanzar({ si }) { e.avanzar = !!si; },
    nueva() { e.lista = []; e.nombre = ''; e.cambiada = false; if (e.previa) e.previa.clave = null; if (e.vivo) e.vivo.clave = null; },
    cargar({ lista, nombre, cambiada }) { ordenes.nueva(); e.lista = lista.map(x => ({ ...util(x), clave: 'l' + ++n, ...(x.keynonia?.repertorio ? {} : { uid: x.uid ?? crypto.randomUUID() }) })); e.nombre = nombre || ''; e.cambiada = !!cambiada; },
    espejar({ rep, items, nombre }) {
      const es = x => x?.keynonia?.repertorio === rep, viejas = new Map(), cabeza = [], tras = new Map(); let ultima = null;
      for (const x of e.lista) if (es(x)) { ultima = x.keynonia.id; viejas.set(ultima, x); tras.set(ultima, []); } else (ultima ? tras.get(ultima) : cabeza).push(x);
      const nuevas = items.map(x => { const v = viejas.get(x.keynonia.id); return v ? { ...util(x), clave: v.clave, nota: v.nota } : { ...util(x), clave: 'l' + ++n }; }), quedan = new Set(nuevas.map(x => x.keynonia.id)), sueltas = new Map(); let previa = null;
      for (const id of viejas.keys()) if (quedan.has(id)) previa = id; else { sueltas.set(previa, [...(sueltas.get(previa) ?? []), ...tras.get(id)]); }
      e.lista = [...cabeza, ...(sueltas.get(null) ?? []), ...nuevas.flatMap(x => [x, ...(tras.get(x.keynonia.id) ?? []), ...(sueltas.get(x.keynonia.id) ?? [])])]; if (nombre !== undefined) e.nombre = nombre;
      for (const k of ['previa', 'vivo']) if (es(e[k]?.item) && !quedan.has(e[k].item.keynonia.id)) e[k] = null;
    },
    agregados({ rep, items, notas = {} }) {
      const es = x => x.keynonia?.repertorio === rep, eran = new Map(e.lista.filter(x => !es(x)).map(x => [x.uid, x])), nuevos = items.map(({ tras, ...x }) => ({ tras, x: { ...conJuntos(util(x), x.juntos ?? 1), ...(mismo(eran.get(x.uid), x) ? { diapositivas: eran.get(x.uid).diapositivas } : {}), clave: eran.get(x.uid)?.clave ?? 'l' + ++n } })), l = nuevos.filter(y => !y.tras).map(y => y.x), puestos = new Set(l);
      for (const s of e.lista.filter(es)) { l.push({ ...s, nota: notas[s.keynonia.id] ?? '' }); for (const y of nuevos) if (y.tras === s.keynonia.id && !puestos.has(y.x)) { l.push(y.x); puestos.add(y.x); } }
      for (const y of nuevos) if (!puestos.has(y.x)) l.push(y.x); e.lista = l; if (e.previa?.clave) { const x = l[lugar(e.previa.clave)]; e.previa = x ? poner(copia(x), e.previa.i, x.clave) : null; } if (e.vivo?.clave && lugar(e.vivo.clave) < 0) e.vivo.clave = null;
    },
    guardada({ nombre }) { e.nombre = nombre; e.cambiada = false; },
  };
  function ejecutar(orden, datos = {}) {
    if (!Object.hasOwn(ordenes, orden)) throw new Error('Orden desconocida: ' + orden);
    ordenes[orden](datos); alCambiar(estado());
  }
  const estado = () => copia(e);
  function sigue(v) {
    if (!v) return null; const k = v.i + 1 < v.item.diapositivas.length || !sola(v.item) ? v.i + 1 : 0, d = v.item.diapositivas[k]; if (d) return { titulo: '', etiqueta: v.item.tipo === 'presentacion' ? `${d.fondo?.tipo === 'video' ? 'Video' : 'Foto'} ${k + 1} de ${v.item.diapositivas.length}` : d.etiqueta, lineas: d.lineas };
    const x = v.clave ? e.lista[lugar(v.clave) + 1] : null; return x ? { titulo: x.titulo, etiqueta: null, lineas: x.diapositivas.find(q => q.lineas.some(l => l.trim()))?.lineas ?? [] } : null;
  }
  function salida() {
    const v = e.vivo;
    const a = e.alertas, solo = a.mensajes.filter(x => x.prioridad);
    return { alertas: { guarderia: a.ocultas ? [] : a.guarderia.map(x => x.texto), desde: a.ocultas ? [] : a.guarderia.map(x => x.desde), mensajes: a.ocultas ? [] : copia(solo.length ? solo : a.mensajes), turno: a.turno }, todas: v?.item.diapositivas.map(d => d.lineas) ?? null, pausa: e.pausa, vuelta: e.vuelta, capa: e.negro ? 'negro' : e.logo ? 'logo' : 'contenido', fondo: v?.item.diapositivas[v.i]?.fondo ?? v?.item.fondo ?? null, letra: v?.item.letra ?? null, titulo: v?.item.titulo ?? '', autor: v?.item.autor ?? '', derechos: v?.item.derechos ?? '', i: v?.i ?? 0, primera: !!v && v.item.diapositivas.findIndex(d => d.lineas.some(l => l.trim())) === v.i, limpio: e.limpio, actual: v?.item.diapositivas[v.i] ?? null, siguiente: sigue(v), tipo: v?.item.tipo ?? null, diapositiva: v && !e.limpio ? v.item.diapositivas[v.i] ?? null : null };
  }
  return { ejecutar, estado, salida };
}
module.exports = { crearMotor };

},
"datos/carpetas.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib');
const { DatabaseSync } = require('node:sqlite');
const { diapositivas, leerRtf, textoDe } = require('./rtf.cjs'), { sinTilde } = require('./biblia.cjs'), { Letra } = require('./letra.js');
const FORMATOS = 'Puedo leer canciones de EasyWorship, ProPresenter 6 y 7, y archivos de texto (.txt).';
const TOPE = 5000, HONDO = 6, ESPERA = 20000, idDe = t => 'x' + crypto.createHash('sha1').update(t.toLowerCase()).digest('hex').slice(0, 20);
const titulo = a => path.basename(a, path.extname(a)).replace(/_/g, ' ').trim();

function campos(b) {
  const r = []; let i = 0; const varint = () => { let n = 0, m = 1; for (;;) { if (i >= b.length || m > 2 ** 63) throw new Error('dañado'); const x = b[i++]; n += (x & 127) * m; if (x < 128) return n; m *= 128; } };
  while (i < b.length) { const t = varint(), f = Math.floor(t / 8), w = t % 8; if (!f) throw new Error('dañado'); if (w === 0) r.push([f, varint()]); else if (w === 1) i += 8; else if (w === 5) i += 4; else if (w === 2) { const n = varint(); if (i + n > b.length) throw new Error('dañado'); r.push([f, b.subarray(i, i += n)]); } else throw new Error('dañado'); if (i > b.length) throw new Error('dañado'); }
  return r;
}
const hijo = (b, ...ruta) => ruta.reduce((x, f) => x && campos(x).find(([n, v]) => n === f && typeof v !== 'number')?.[1], b), hijos = (b, f) => b ? campos(b).filter(([n, v]) => n === f && typeof v !== 'number').map(x => x[1]) : [], txt = b => b ? Buffer.from(b).toString('utf8').trim() : '';
const lineasRtf = b => { const l = leerRtf(b).flatMap(p => textoDe(p).split(/[\n\u2028\u2029\v]/)).map(x => x.trimEnd()); while (l.length && !l[0].trim()) l.shift(); while (l.length && !l.at(-1).trim()) l.pop(); return l; };
function leerPro7(b, a) {
  const uuid = x => txt(hijo(x, 1, 1)), cues = new Map(hijos(b, 13).map(c => [uuid(c), c])), de = c => hijos(c, 10).map(x => hijo(x, 23, 2, 1)).filter(Boolean).flatMap(s => hijos(s, 1).map(e => hijo(e, 1, 13, 5)).filter(Boolean).flatMap(lineasRtf));
  const grupos = hijos(b, 12), ds = grupos.length ? grupos.flatMap(g => hijos(g, 2).map(u => cues.get(txt(hijo(u, 1)))).filter(Boolean).map((c, i) => ({ etiqueta: i ? null : txt(hijo(g, 1, 2)) || null, lineas: de(c) }))) : [...cues.values()].map(c => ({ etiqueta: null, lineas: de(c) }));
  const cc = hijo(b, 14); return [{ titulo: txt(hijo(cc, 3)) || txt(hijo(b, 3)) || titulo(a), autor: txt(hijo(cc, 1)) || txt(hijo(cc, 2)), derechos: txt(hijo(cc, 4)), diapositivas: ds }];
}
const xml = t => String(t ?? '').replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16) || 32)).replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d || 32)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
function leerPro6(b, a) {
  const t = b.toString('utf8'); if (!/<RVPresentationDocument\b/.test(t)) throw new Error('dañado'); const at = (e, n) => xml(new RegExp('\\s' + n + '="([^"]*)"').exec(e)?.[1]), doc = /<RVPresentationDocument\b[^>]*>/.exec(t)[0], ds = []; let grupo = null, s = null;
  for (const m of t.matchAll(/<(RVSlideGrouping|RVDisplaySlide)\b[^>]*>|<NSString\b[^>]*rvXMLIvarName="RTFData"[^>]*>([^<]*)<\/NSString>/g)) {
    if (m[1] === 'RVSlideGrouping') grupo = at(m[0], 'name') || null; else if (m[1]) { s = { etiqueta: grupo, lineas: [] }; grupo = null; ds.push(s); } else s?.lineas.push(...lineasRtf(Buffer.from(m[2], 'base64')));
  }
  return [{ titulo: at(doc, 'CCLISongTitle') || titulo(a), autor: at(doc, 'CCLIAuthor') || at(doc, 'CCLIArtistCredits'), derechos: at(doc, 'CCLIPublisher'), diapositivas: ds }];
}
function leerTxt(b, a) {
  let t; if (b[0] === 0xff && b[1] === 0xfe) t = b.toString('utf16le').slice(1); else { try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('windows-1252').decode(b); } }
  if (t.includes('\0')) throw new Error('dañado'); return [{ titulo: titulo(a), autor: '', derechos: '', diapositivas: Letra.deTexto(t) }];
}
async function sacarDeZip(a, nombre) {
  const h = await fs.promises.open(a); try {
    const { size } = await h.stat(), leer = async (desde, n) => { const b = Buffer.alloc(Math.min(n, size - desde)); await h.read(b, 0, b.length, desde); return b; }, cola = await leer(Math.max(0, size - 65557), 65557); let e = cola.length - 22; while (e >= 0 && cola.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) throw new Error('dañado');
    const c = await leer(cola.readUInt32LE(e + 16), cola.readUInt32LE(e + 12)); for (let o = 0; o + 46 <= c.length && c.readUInt32LE(o) === 0x02014b50;) {
      const n = c.readUInt16LE(o + 28); if (c.toString('utf8', o + 46, o + 46 + n).toLowerCase() === nombre) { const de = c.readUInt32LE(o + 42), l = await leer(de, 30), d = await leer(de + 30 + l.readUInt16LE(26) + l.readUInt16LE(28), c.readUInt32LE(o + 20)); return c.readUInt16LE(o + 10) === 8 ? zlib.inflateRawSync(d, { maxOutputLength: 5e8 }) : d; }
      o += 46 + n + c.readUInt16LE(o + 30) + c.readUInt16LE(o + 32);
    } throw new Error('dañado');
  } finally { await h.close(); }
}
async function leerEwsx(a, cache) {
  const t = path.join(cache, crypto.randomUUID() + '.db'); await fs.promises.mkdir(cache, { recursive: true }); await fs.promises.writeFile(t, await sacarDeZip(a, 'main.db')); let q;
  try {
    q = new DatabaseSync(t, { readOnly: true }); return q.prepare('select rowid id, title, author, copyright from presentation where presentation_type = 6 order by order_index').all().map(p => ({ titulo: (p.title || titulo(a)).trim(), autor: p.author || '', derechos: p.copyright || '',
      diapositivas: q.prepare("select r.rtf from slide s join element e on e.slide_id = s.rowid join resource_text r on r.resource_id = e.foreground_resource_id where s.presentation_id = ? and s.slide_uid <> 'MASTER' and e.element_uid = 'CONTENT_SONG' order by s.order_index").all(p.id).map(r => { const l = lineasRtf(r.rtf); return l.length ? Letra.armar(l) : null; }).filter(Boolean) }));
  } finally { q?.close(); await fs.promises.rm(t, { force: true }); }
}
const LECTORES = { '.pro': leerPro7, '.pro6': leerPro6, '.txt': leerTxt }, MAX = { '.txt': 3e5, '.pro': 3e7, '.pro6': 3e7 };

function crearCarpetas({ archivo, cache, abrirPerfil, biblias, primera }) {
  let lista = null; const leidos = new Map(), porId = new Map(), perfiles = new Map();
  const todas = () => lista ??= (() => { const base = [1, 2, 3].map(n => ({ id: 'otros' + n, nombre: 'Otros ' + n, ruta: n === 1 ? primera : '' })); try { const g = JSON.parse(fs.readFileSync(archivo, 'utf8')).carpetas; return base.map(b => { const x = g.find(y => y?.id === b.id); return x ? { id: b.id, nombre: String(x.nombre || b.nombre).slice(0, 60), ruta: typeof x.ruta === 'string' ? x.ruta : '' } : b; }); } catch { return base; } })();
  const una = id => { const c = todas().find(x => x.id === id); if (!c) throw new Error('No encontré esa carpeta'); return c; };
  function cambiar(id, x) { una(id); const n = todas().map(c => c.id === id ? { ...c, ...x } : c); fs.mkdirSync(path.dirname(archivo), { recursive: true }); fs.writeFileSync(archivo + '.nuevo', JSON.stringify({ carpetas: n }, null, 1)); fs.renameSync(archivo + '.nuevo', archivo); lista = n; return una(id); }
  const nombrar = (id, nombre) => { nombre = String(nombre ?? '').trim().slice(0, 60); if (!nombre) throw new Error('Escribe un nombre'); return cambiar(id, { nombre }); };
  const conTope = p => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('Esa carpeta no responde. ¿Está conectado el disco?')), ESPERA); })]).finally(() => clearTimeout(t)); };
  async function revisarRuta(r) { let e; try { e = await fs.promises.stat(r); } catch { throw new Error('No encuentro esta carpeta: ' + r); } return e.isDirectory() ? r : path.dirname(r); }
  async function apuntar(id, ruta) { ruta = String(ruta ?? '').trim().replace(/^"(.*)"$/, '$1').trim(); if (ruta) { if (!path.isAbsolute(ruta)) throw new Error('Pega la ruta completa, por ejemplo C:\\Canciones'); ruta = await conTope(revisarRuta(path.normalize(ruta))); } return cambiar(id, { ruta }); }
  const hay = async a => { try { await fs.promises.access(a); return true; } catch { return false; } }, BASE = 'v6.1/Databases/Data';
  async function perfilDe(r) {
    for (let d = r, i = 0; i < 4; i++, d = path.dirname(d)) if (await hay(path.join(d, BASE, 'Songs.db')) && (i === 0 || path.join(d, BASE).toLowerCase().startsWith(r.toLowerCase()) || /[\\/]v6\.1([\\/]|$)/i.test(r.slice(d.length)))) return d;
    let nivel = [r]; for (let i = 0; i < 3; i++) { const sig = []; for (const d of nivel) { let es = []; try { es = await fs.promises.readdir(d, { withFileTypes: true }); } catch { continue; } for (const x of es.filter(y => y.isDirectory()).slice(0, 60)) { const p = path.join(d, x.name); if (/easyworship|softouch|default/i.test(p) && await hay(path.join(p, BASE, 'Songs.db'))) return p; if (/easyworship|softouch/i.test(x.name)) sig.push(p); } } nivel = sig; } return null;
  }
  const igual = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase(), abierto = r => { const k = path.resolve(r).toLowerCase(); if (!perfiles.has(k)) perfiles.set(k, { raiz: r, datos: abrirPerfil({ perfil: r, biblias, cache: path.join(cache, 'perfiles') }) }); return perfiles.get(k).datos; };
  async function archivos(r) {
    const s = []; const andar = async (d, n) => { let es; try { es = await fs.promises.readdir(d, { withFileTypes: true }); } catch (e) { if (n) return; throw new Error('No pude abrir esta carpeta: ' + d); } for (const x of es) { if (s.length >= TOPE) return; const a = path.join(d, x.name); if (x.isDirectory()) { if (n < HONDO && !/^(\.|\$|node_modules$|AppData$)/i.test(x.name)) await andar(a, n + 1); } else if (x.isFile() && (LECTORES[path.extname(a).toLowerCase()] || /\.ewsx$/i.test(a))) s.push(a); } }; await andar(r, 0); return s;
  }
  const buscable = c => sinTilde([c.titulo, c.autor, c.diapositivas.flatMap(d => d.lineas).join(' ')].join(' '));
  async function delArchivo(a) {
    const e = await fs.promises.stat(a), h = e.size + ':' + e.mtimeMs, k = a.toLowerCase(), v = leidos.get(k); if (v?.h === h) return v.cs; const x = path.extname(a).toLowerCase(); if (e.size > (MAX[x] ?? Infinity)) throw new Error('muy grande');
    const cs = (x === '.ewsx' ? await leerEwsx(a, path.join(cache, 'listas')) : LECTORES[x](await fs.promises.readFile(a), a)).map((c, i) => { const ds = c.diapositivas.filter((d, j, t) => d.etiqueta || d.lineas.some(l => l.trim())); return { ...c, id: idDe(a + '|' + i), fondo: null, diapositivas: ds }; }).filter(c => c.diapositivas.some(d => d.lineas.some(l => l.trim())));
    for (const c of cs) { c.buscar = buscable(c); porId.set(c.id, async () => c); } leidos.set(k, { h, cs }); return cs;
  }
  async function leerCarpeta(id) {
    const c = una(id); if (!c.ruta) return { canciones: [], aviso: 'Esta carpeta todavía no tiene ruta. Haz clic derecho en ella y elige Editar ruta.' };
    await revisarRuta(c.ruta); const p = await perfilDe(c.ruta); if (p && igual(p, primera)) return { este: true };
    if (p) { const D = abierto(p); return { canciones: D.canciones().map(x => { const i = idDe(p + '|' + x.id); porId.set(i, async () => { const y = D.cancion(x.id); return y && { ...y, id: i, temaPresentacion: null, fondo: y.fondo && { ...y.fondo, medio: null } }; }); return { id: i, titulo: x.titulo, autor: x.autor, derechos: x.derechos, buscar: x.buscar }; }) }; }
    const as = await archivos(c.ruta), r = []; let malos = 0, van = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (van < as.length) { const i = van++; try { r[i] = await delArchivo(as[i]); } catch { malos++; } } }));
    const canciones = r.flat().filter(Boolean).map(({ id, titulo, autor, derechos, buscar }) => ({ id, titulo, autor, derechos, buscar })).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es', { sensitivity: 'base', numeric: true }));
    return { canciones, malos, aviso: canciones.length ? '' : (await hay(path.join(c.ruta, 'Databases/Data/Songs.DB')) ? 'Es un EasyWorship muy antiguo (2009 o anterior) y no lo puedo leer. ' : 'No encontré canciones en esta carpeta. ') + FORMATOS, lleno: as.length >= TOPE };
  }
  const canciones = id => conTope(leerCarpeta(id));
  async function cancion(id) { if (!porId.has(id)) for (const c of todas()) if (c.ruta) await canciones(c.id).catch(() => {}); const x = await porId.get(id)?.(); return x ? { id, titulo: x.titulo, autor: x.autor, derechos: x.derechos, origen: 'otros', temaPresentacion: null, fondo: x.fondo, diapositivas: structuredClone(x.diapositivas) } : null; }
  return { lista: () => todas().map(c => ({ ...c })), nombrar, apuntar, canciones, cancion, conoce: id => porId.has(id), raices: () => [...perfiles.values()].map(p => p.raiz), cerrar: () => { for (const p of perfiles.values()) p.datos.cerrar(); } };
}
module.exports = { crearCarpetas, leerPro7, leerPro6, leerTxt, leerEwsx };

},
"mando/ableton.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const { gzipSync } = require('node:zlib');
const { ACCIONES, deSiempre } = require('./notas.js');
const esc = t => String(t).replace(/[\u0000-\u001f]/g, ' ').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const v = (n, x) => `<${n} Value="${esc(x)}"/>`, CASILLAS = 128;
const clip = ({ nombre, nota, vel }) => `<MidiClip Id="0" Time="0"><Loop>${v('LoopOn', false)}</Loop>${v('Name', nombre)}${v('Annotation', '')}${v('ColorIndex', 69)}<Notes><KeyTracks><KeyTrack Id="0"><Notes><MidiNoteEvent Time="0" Duration="0" Velocity="${vel}" OffVelocity="${vel}" IsEnabled="true"/></Notes>${v('MidiKey', nota)}</KeyTrack></KeyTracks></Notes></MidiClip>`;
const casillas = cs => '<ClipSlotList>' + Array.from({ length: CASILLAS }, (_, i) => `<ClipSlot Id="${i}">${v('LomId', 0)}<ClipSlot>${cs[i] ? `<Value>${clip(cs[i])}</Value>` : '<Value/>'}</ClipSlot>${v('HasStop', true)}${v('NeedRefreeze', true)}</ClipSlot>`).join('') + '</ClipSlotList>';
const ruta = (n, a, b) => `<${n}>${v('Target', a)}${v('UpperDisplayString', b)}${v('LowerDisplayString', '')}</${n}>`;
const pista = ({ nombre, clips }, i) => `<MidiTrack Id="${12 + i}"><Name>${v('EffectiveName', nombre)}${v('UserName', nombre)}${v('Annotation', '')}${v('MemorizedFirstClipName', '')}</Name>${v('ColorIndex', 153)}<DeviceChain>${ruta('MidiInputRouting', 'MidiIn/None', 'No Input')}${ruta('MidiOutputRouting', 'MidiOut/None', 'No Output')}<MainSequencer>${v('IsExpanded', true)}${v('IsFolded', false)}${casillas(clips)}</MainSequencer><FreezeSequencer>${casillas([])}</FreezeSequencer></DeviceChain></MidiTrack>`;
const proyecto = pistas => `<?xml version="1.0" encoding="UTF-8"?>\n<Ableton MajorVersion="5" MinorVersion="10.0_370" SchemaChangeCount="3" Creator="Proyectero"><LiveSet><Tracks>${pistas.map(pista).join('')}</Tracks><SceneNames>${Array.from({ length: CASILLAS }, (_, i) => `<Scene Id="${i}" Value=" ${i + 1}">${v('Annotation', '')}${v('ColorIndex', 0)}${v('LomId', 0)}<ClipSlotsListWrapper LomId="0"/></Scene>`).join('')}</SceneNames>${v('GlobalQuantisation', 0)}${v('ViewStateDetailIsSample', true)}</LiveSet></Ableton>\n`;
function pistasDe({ notas = deSiempre(), lista = [] } = {}) {
  const de = (...ks) => ks.filter(k => Number.isInteger(notas[k])).map(k => ({ nombre: ACCIONES.find(a => a[0] === k)[2], nota: notas[k], vel: 1 })), cien = (k, f) => Number.isInteger(notas[k]) ? Array.from({ length: 127 }, (_, i) => ({ nombre: f(i), nota: notas[k], vel: i + 1 })) : [];
  return [{ nombre: 'Logo, Negro y Limpiar', clips: de('logoSi', 'logoNo', 'negroSi', 'negroNo', 'limpiarSi', 'limpiarNo') }, { nombre: 'Navegar', clips: de('listaAntes', 'listaSigue', 'antes', 'sigue', 'inicio', 'repetir') }, { nombre: 'Videos', clips: de('pausar', 'tocar', 'pausa') },
    { nombre: 'Lista del culto', clips: cien('lista', i => lista[i] ? `${i + 1}. ${lista[i]}` : `Elemento ${i + 1}`) }, { nombre: 'Diapositivas', clips: cien('diapositiva', i => `Diapositiva ${i + 1}`) }];
}
module.exports = { generar: o => gzipSync(Buffer.from(proyecto(pistasDe(o)), 'utf8')), proyecto, pistasDe };

},
"propio/actualizar.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
module.exports = { crearActualizador: () => ({ limpiar() {}, estado: () => ({ estado: "nada" }), async buscar() {}, async bajar() {}, listo: () => null, cerrar() {}, empezar() {} }), instalar() {} };
},
"preload.cjs": function (module, exports, require, __dirname, setTimeout, clearTimeout, setInterval, clearInterval) {
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const pedir = async (canal, ...p) => { const r = await ipcRenderer.invoke(canal, ...p); if (r.error) throw new Error(r.error); return r.ok; };
contextBridge.exposeInMainWorld('puente', {
  rutaDe: f => { try { return webUtils.getPathForFile(f); } catch { return ''; } },
  leer: (...p) => pedir('leer', ...p), orden: (o, d) => pedir('orden', o, d), fin: a => ipcRenderer.send('fin', a), cancion: (o, x) => pedir('cancion', o, x), carpeta: (o, x) => pedir('carpeta', o, x), biblia: (o, x) => pedir('biblia', o, x), camara: (o, x) => pedir('camara', o, x), estudio: (o, x) => pedir('estudio', o, x), celular: (o, id, x) => pedir('celular', o, id, x), presentacion: (o, x) => pedir('presentacion', o, x), lista: (o, x) => pedir('lista', o, x), keynonia: (o, x) => pedir('keynonia', o, x), pantalla: (o, cual, id) => pedir('pantalla', o, cual, id), opciones: o => pedir('opciones', o), probar: o => pedir('probar', o), equipo: (o, x) => pedir('equipo', o, x), control: (o, id, x) => pedir('control', o, id, x), fondo: (o, x) => pedir('fondo', o, x), ableton: n => pedir('ableton', n), actualizar: (o, x) => pedir('actualizar', o, x), alActualizar: f => ipcRenderer.on('actualizar', (e, x) => f(x)), inicio: () => pedir('inicio'),
  alCelular: f => ipcRenderer.on('celular', (e, que, id, x) => f(que, id, x)), alEstudio: f => ipcRenderer.on('estudio', (e, x) => f(x)), alControl: f => ipcRenderer.on('control', (e, x) => f(x)), alAviso: f => ipcRenderer.on('aviso', (e, t) => f(t)), alEstado: f => ipcRenderer.on('estado', (e, x) => f(x)), alFondo: f => ipcRenderer.on('fondo', (e, x) => f(x)), alSalida: f => ipcRenderer.on('salida', (e, x) => f(x)),
});

}
}, ya = new Map(); Nodo.cargar = (f, electron) => { if (!electron && ya.has(f)) return ya.get(f).exports; if (!M[f]) throw new Error('Falta ' + f); const m = { exports: {} }; if (!electron) ya.set(f, m); M[f](m, m.exports, q => { if (q[0] !== '.') { const n = q.replace('node:', ''); return n === 'electron' && electron ? electron : Nodo.modulos[n]; } return Nodo.cargar(Nodo.ruta.join('/', f, '..', q).slice(1)); }, '/programa', ...Relojes); return m.exports; }; })();
(() => {
  'use strict'; const BASE = globalThis.RAIZ_WEB, tapar = t => { let n = document.getElementById('tapaW'); if (!n) { n = document.createElement('div'); n.id = 'tapaW'; document.documentElement.append(n); } n.textContent = t; };
  globalThis.puente = undefined; Web.puente(window);
  const TIPO = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', webm: 'video/webm', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp' };
  async function medio(q) {
    const [, que, v] = /^([a-z]+)\/(.*)$/.exec(q) ?? []; await Web.listo; if (que === 'archivo') { const a = Nodo.ruta.resolve(Buffer.from(decodeURIComponent(v), 'base64url').toString('utf8')), x = Nodo.F.get(a), t = TIPO[a.split('.').pop().toLowerCase()]; return x && t ? { blob: Nodo.blobDe(x), tipo: t } : null; }
    const r = await Web.servir({ url: 'medio://' + q, headers: new Headers() }); return r.ok ? { blob: await r.blob(), tipo: r.headers.get('content-type') } : null;
  }
  navigator.serviceWorker?.addEventListener('message', async e => { if (e.data?.medio === undefined) return; const p = e.ports[0]; try { p.postMessage(await medio(e.data.medio)); } catch { p.postMessage(null); } });
  async function empezar() {
    if (!navigator.serviceWorker || !window.indexedDB) return tapar('Este navegador no alcanza para el Proyectero. Ábrelo en Google Chrome.');
    const mio = await new Promise(si => navigator.locks.request('proyectero', { ifAvailable: true }, l => { si(!!l); return l && new Promise(() => {}); })); if (!mio) return tapar('El Proyectero ya está abierto en otra pestaña.');
    await navigator.serviceWorker.register(BASE + 'sw.js', { scope: BASE }); if (!navigator.serviceWorker.controller) await new Promise(r => { navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }); setTimeout(r, 4000); });
    try { await Nodo.abrir(); } catch { return tapar('El navegador no deja guardar datos en esta página. ¿Está en modo incógnito?'); } navigator.storage?.persist?.().catch(() => {});
    globalThis.alFallarDisco = e => aviso(e?.name === 'QuotaExceededError' ? 'No queda espacio en este navegador' : 'El navegador no pudo guardar el último cambio');
    const P = Nodo.cargar('principal.cjs'); Web.sinSalidas = () => { if (P.estado().mostrando && !P.estado().hay) P.mostrar(false); }; Web.programa = P; await Web.listo;
    const L = '/documents/Proyectero/lista-abierta.json'; try { const x = JSON.parse(Nodo.fs.readFileSync(L, 'utf8')); if (x.lista.length && !P.motor.estado().lista.length) P.motor.ejecutar('cargar', { ...x, cambiada: true }); } catch { /* no había */ }
    let visto = ''; const cuidar = () => { const e = P.motor.estado(), t = e.cambiada && e.lista.length && P.sola() ? JSON.stringify({ lista: e.lista, nombre: e.nombre }) : ''; if (t === visto) return; visto = t; t ? Nodo.fs.writeFileSync(L, t) : Nodo.fs.rmSync(L, { force: true }); }; setInterval(cuidar, 1500);
    addEventListener('beforeunload', e => { cuidar(); Nodo.vaciar(); if (P.estado().mostrando) e.preventDefault(); }); addEventListener('pagehide', () => { for (const [w, v] of Web.deVentana) if (w !== window) v.destroy(); }); document.addEventListener('visibilitychange', () => document.hidden && Nodo.vaciar());
  }
  addEventListener('pointerdown', e => { if (e.target.closest?.('#bPantalla, #bOpciones, #bSalida')) Web.pedirMonitores(); }, true);
  empezar().catch(e => { console.error(e); tapar('No se pudo abrir el Proyectero. Recarga la página.'); });
})();
