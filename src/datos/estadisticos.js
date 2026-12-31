// Lee archivos de SPSS (.sav y .zsav) y Stata (.dta, desde la versión 8) y los entrega como hojas: una fila por registro, con la etiqueta en lugar del código numérico.
//
// Una variable de estos programas tiene nombre y etiqueta. Se entregan dos hojas, una con cada encabezado, y se usa la que coincide con el estándar.
// Un valor sin etiqueta queda como número. Un dato perdido del sistema queda vacío; uno definido por el usuario conserva su etiqueta, como "No sabe".
import { unzlibSync } from "fflate";
import { limpio } from "../dominio/util.js";

const DANADO = "El archivo está dañado o incompleto";
const DIA = 86400000, iso = (ms, hora) => { const d = new Date(ms); return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, hora ? 16 : 10).replace("T", " "); };
const decodificador = (nombre) => { try { return new TextDecoder(nombre || "windows-1252"); } catch { return new TextDecoder("windows-1252"); } };

/** Antes de Unicode cada programa usaba la codificación del equipo, y algunos escribían UTF-8 sin decirlo. */
const antiguo = { decode(b) { try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return new TextDecoder("windows-1252").decode(b); } } };

/** Las dos hojas. columnas: [{ nombre, etiqueta }] */
function enHojas(columnas, filas) {
  if (!filas.length) throw new Error("El archivo tiene variables y ningún registro");
  const vistas = new Map(columnas.map((c) => [c.etiqueta, columnas.filter((x) => x.etiqueta === c.etiqueta).length])), nombres = columnas.map((c) => c.nombre);
  const etiquetas = columnas.map((c) => (!c.etiqueta ? c.nombre : vistas.get(c.etiqueta) > 1 ? `${c.etiqueta} (${c.nombre})` : c.etiqueta)), propias = etiquetas.some((x, i) => x !== nombres[i]);
  return [...(propias ? [{ nombre: "Etiquetas de las variables", filas: [etiquetas, ...filas] }] : []), { nombre: "Nombres de las variables", filas: [nombres, ...filas] }];
}
const positivo = (n) => { if (!(n >= 0 && n < 2 ** 31)) throw new Error(DANADO); return n; };
const cuidado = (f) => (bytes) => { try { return f(bytes); } catch (x) { if (x instanceof RangeError || x instanceof TypeError || /invalid|unexpected|flate/i.test(x.message)) throw new Error(DANADO); throw x; } };

// ---------- SPSS ----------
const FECHAS_SPSS = new Set([20, 23, 24, 28, 29, 30, 38, 39]), CON_HORA = new Set([22, 41]), DE_1582 = 12219379200; // segundos entre el 14 oct 1582 y 1970

export const esSpss = (b) => b[0] === 0x24 && b[1] === 0x46 && b[2] === 0x4c && (b[3] === 0x32 || b[3] === 0x33);
export const leerSav = cuidado((bytes) => {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), le = v.getInt32(64, true) === 2 || v.getInt32(64, true) === 3, i32 = (p) => v.getInt32(p, le), f64 = (p) => v.getFloat64(p, le), i64 = (p) => Number(v.getBigInt64(p, le));
  const compresion = i32(72), sesgo = f64(84), crudas = [], rotulos = [], textoLargo = []; let p = 176, codigo = "", extension = {};
  for (;;) {
    const tipo = i32(p); p += 4;
    if (tipo === 2) {
      const ancho = i32(p), conEtiqueta = i32(p + 4), perdidos = i32(p + 8), formato = (i32(p + 12) >> 16) & 255, nombre = bytes.subarray(p + 20, p + 28); p += 28; let etiqueta = null;
      if (conEtiqueta) { const n = positivo(i32(p)); etiqueta = bytes.subarray(p + 4, p + 4 + n); p += 4 + Math.ceil(n / 4) * 4; }
      p += Math.abs(perdidos) * 8; crudas.push({ ancho, formato, nombre, etiqueta });
    } else if (tipo === 3) {
      const n = i32(p), valores = []; p += 4;
      for (let k = 0; k < n; k++) { const l = bytes[p + 8]; valores.push([p, bytes.subarray(p + 9, p + 9 + l)]); p += 8 + Math.ceil((l + 1) / 8) * 8; }
      if (i32(p) !== 4) throw new Error(DANADO);
      const m = i32(p + 4); p += 8; rotulos.push({ valores, en: Array.from({ length: m }, (_, k) => i32(p + 4 * k) - 1) }); p += 4 * m;
    } else if (tipo === 6) p += 4 + 80 * positivo(i32(p));
    else if (tipo === 7) {
      const sub = i32(p), largo = positivo(i32(p + 4)) * positivo(i32(p + 8)), d = bytes.subarray(p + 12, p + 12 + largo);
      if (sub === 20) codigo = new TextDecoder().decode(d); else if (sub === 3 && !codigo) { const c = i32(p + 12 + 28); codigo = c === 65001 ? "utf-8" : c > 1000 ? `windows-${c}` : ""; }
      else if (sub === 21) textoLargo.push(p + 12, largo); else extension[sub] = d;
      p += 12 + largo;
    } else if (tipo === 999) { p += 4; break; } else throw new Error(DANADO);
  }
  const td = decodificador(codigo.trim()), txt = (b) => td.decode(b).replace(/[\s\0]+$/, "");
  const pares = (sub) => new Map(txt(extension[sub] ?? new Uint8Array()).split("\t").map((x) => x.replace(/\0/g, "").split("=")).filter((x) => x.length === 2)), largos = pares(13), muyLargos = pares(14);
  // Cada variable ocupa uno o más casilleros de 8 bytes. Un texto de más de 255 se guarda en varias variables seguidas, con 255 bytes en cada una
  const columnas = []; let casillero = 0;
  for (let k = 0; k < crudas.length; k++) {
    const c = crudas[k]; if (c.ancho === -1) { casillero++; continue; }
    const corto = txt(c.nombre), n = Number(muyLargos.get(corto)) || 0, partes = []; let falta = n ? Math.ceil(n / 252) : 1;
    const col = { desde: k, nombre: largos.get(corto) ?? corto, etiqueta: c.etiqueta ? limpio(txt(c.etiqueta)) : "", ancho: c.ancho, largo: n, formato: c.formato, partes, rotulos: new Map() }; columnas.push(col);
    for (;;) { partes.push([casillero]); casillero++; while (crudas[k + 1]?.ancho === -1) { k++; casillero++; } if (--falta < 1 || !crudas[k + 1]) break; k++; }
  }
  for (const r of rotulos) for (const j of r.en) { const c = columnas.find((x) => x.desde === j); if (c) for (const [q, t] of r.valores) c.rotulos.set(c.ancho ? txt(bytes.subarray(q, q + 8)) : f64(q), limpio(txt(t))); }
  for (let t = 0; t < textoLargo.length; t += 2) { // etiquetas de textos de más de 8 letras
    let q = textoLargo[t]; const fin = q + textoLargo[t + 1];
    while (q < fin) { const a = positivo(i32(q)), nombre = txt(bytes.subarray(q + 4, q + 4 + a)); q += 4 + a; const m = i32(q + 4); q += 8; const c = columnas.find((x) => x.nombre.toUpperCase() === nombre.toUpperCase());
      for (let k = 0; k < m; k++) { const b = positivo(i32(q)), valor = txt(bytes.subarray(q + 4, q + 4 + b)); q += 4 + b; const l = positivo(i32(q)), rotulo = limpio(txt(bytes.subarray(q + 4, q + 4 + l))); q += 4 + l; c?.rotulos.set(valor, rotulo); } }
  }
  const datos = compresion === 0 ? bytes.subarray(p) : descomprimir(compresion === 2 ? bloquesZ(bytes, v, p, i64, i32) : bytes.subarray(p), sesgo, le);
  const w = new DataView(datos.buffer, datos.byteOffset, datos.byteLength), paso = casillero * 8, filas = [];
  if (!paso) throw new Error(DANADO);
  for (let q = 0; q + paso <= datos.length; q += paso) filas.push(columnas.map((c) => {
    if (c.ancho) { const n = c.partes.length, junto = n === 1 ? datos.subarray(q + c.partes[0][0] * 8, q + c.partes[0][0] * 8 + c.ancho) : Uint8Array.from(c.partes.flatMap(([s]) => [...datos.subarray(q + s * 8, q + s * 8 + 255)]).slice(0, c.largo)), t = limpio(txt(junto)); return c.rotulos.get(t) ?? t; }
    const x = w.getFloat64(q + c.partes[0][0] * 8, le); if (x <= -Number.MAX_VALUE || !Number.isFinite(x)) return "";
    if (c.rotulos.has(x)) return c.rotulos.get(x);
    return FECHAS_SPSS.has(c.formato) ? iso((x - DE_1582) * 1000) : CON_HORA.has(c.formato) ? iso((x - DE_1582) * 1000, true) : x;
  }));
  if (filas.length < i32(80)) throw new Error(DANADO); // el archivo dice cuántos registros trae, o -1
  return enHojas(columnas, filas);
});
function bloquesZ(bytes, v, p, i64, i32) {
  const q = i64(p + 8), n = i32(q + 20), partes = [];
  for (let k = 0; k < n; k++) { const r = q + 24 + 24 * k, desde = i64(r + 8), largo = i32(r + 20); partes.push(unzlibSync(bytes.subarray(desde, desde + largo))); }
  const out = new Uint8Array(partes.reduce((a, x) => a + x.length, 0)); let d = 0; for (const x of partes) { out.set(x, d); d += x.length; } return out;
}
/** Un byte por casillero: un entero corto, ocho espacios, un perdido o "los 8 bytes van aparte". */
function descomprimir(b, sesgo, le) {
  let out = new Uint8Array(Math.max(1024, b.length * 3)), v = new DataView(out.buffer), n = 0;
  const lugar = () => { if (n + 8 > out.length) { const x = new Uint8Array(out.length * 2); x.set(out); out = x; v = new DataView(x.buffer); } };
  for (let p = 0; p + 8 <= b.length;) {
    const orden = b.subarray(p, p + 8); p += 8;
    for (const c of orden) {
      if (c === 0) continue; if (c === 252) return out.subarray(0, n); lugar();
      if (c === 253) { if (p + 8 > b.length) return out.subarray(0, n); out.set(b.subarray(p, p + 8), n); p += 8; } else if (c === 254) out.fill(32, n, n + 8); else v.setFloat64(n, c === 255 ? -Number.MAX_VALUE : c - sesgo, le);
      n += 8;
    }
  }
  return out.subarray(0, n);
}

// ---------- Stata ----------
const DE_1960 = 3653 * DIA, TOPE = { b: 100, i: 32740, l: 2147483620 }, PERDIDO = 2147483621;
const NUM = { 65526: ["d", 8], 65527: ["f", 4], 65528: ["l", 4], 65529: ["i", 2], 65530: ["b", 1] }, NUM_ANTES = { 255: 65526, 254: 65527, 253: 65528, 252: 65529, 251: 65530 };

export const esStata = (b) => (b[0] === 0x3c && new TextDecoder("latin1").decode(b.subarray(0, 11)) === "<stata_dta>") || ([113, 114, 115].includes(b[0]) && (b[1] === 1 || b[1] === 2) && b[2] === 1);
export const leerDta = cuidado((bytes) => {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), latin = new TextDecoder("latin1"), nueva = bytes[0] === 0x3c;
  let version = bytes[0], le = bytes[1] === 2, K, N, nombres, tipos, formatos, deRotulo, etiquetas, datos, finRotulos, rotulosEn, strls = null;
  if (nueva) {
    const cabeza = latin.decode(bytes.subarray(0, 200)); version = Number(/<release>(\d+)/.exec(cabeza)?.[1]); le = /<byteorder>LSF/.test(cabeza);
    if (![117, 118, 119].includes(version)) throw new Error("Esta versión de Stata no se puede leer. Guárdalo con saveold o expórtalo como .csv");
    const k = cabeza.indexOf("<K>") + 3, n = cabeza.indexOf("<N>") + 3, mapa = latin.decode(bytes.subarray(0, Math.min(bytes.length, 2000))).indexOf("<map>") + 5, en = (i, marca) => Number(v.getBigInt64(mapa + 8 * i, le)) + marca.length + 2;
    K = version === 119 ? v.getUint32(k, le) : v.getUint16(k, le); N = version === 117 ? v.getUint32(n, le) : Number(v.getBigUint64(n, le));
    if (K * 40 > bytes.length || Number(v.getBigInt64(mapa + 8 * 13, le)) > bytes.length) throw new Error(DANADO); const td = version === 117 ? antiguo : decodificador("utf-8"), L = version === 117 ? [33, 49, 33, 81] : [129, 57, 129, 321];
    const lista = (p, ancho) => Array.from({ length: K }, (_, i) => cadena(td, bytes.subarray(p + i * ancho, p + (i + 1) * ancho)));
    const q = en(2, "variable_types"); tipos = Array.from({ length: K }, (_, i) => v.getUint16(q + 2 * i, le)); nombres = lista(en(3, "varnames"), L[0]); formatos = lista(en(5, "formats"), L[1]); deRotulo = lista(en(6, "value_label_names"), L[2]); etiquetas = lista(en(7, "variable_labels"), L[3]);
    datos = en(9, "data"); strls = { td, desde: en(10, "strls") }; rotulosEn = en(11, "value_labels"); finRotulos = Number(v.getBigInt64(mapa + 8 * 12, le)) - 15;
  } else {
    K = v.getUint16(4, le); N = v.getUint32(6, le); const td = antiguo, F = version === 113 ? 12 : 49; let p = 109;
    const lista = (ancho) => { const l = Array.from({ length: K }, (_, i) => cadena(td, bytes.subarray(p + i * ancho, p + (i + 1) * ancho))); p += K * ancho; return l; };
    tipos = Array.from(bytes.subarray(p, p + K), (t) => NUM_ANTES[t] ?? t); p += K; nombres = lista(33); p += 2 * (K + 1); formatos = lista(F); deRotulo = lista(33); etiquetas = lista(81);
    for (;;) { const t = bytes[p], n = v.getInt32(p + 1, le); p += 5; if (!t && !n) break; if (n < 0 || p + n > bytes.length) throw new Error(DANADO); p += n; }
    datos = p; strls = { td }; finRotulos = bytes.length;
  }
  const { td } = strls, ancho = (t) => (t === 32768 ? 8 : NUM[t]?.[1] ?? t), paso = tipos.reduce((a, t) => a + ancho(t), 0); rotulosEn ??= datos + paso * N;
  if (nombres.length !== K || datos + paso * N > bytes.length) throw new Error(DANADO);
  // Etiquetas de valores
  const listas = new Map(), LN = nueva && version > 117 ? 129 : 33;
  for (let p = rotulosEn; p + 8 < finRotulos;) {
    if (nueva) { if (latin.decode(bytes.subarray(p, p + 5)) !== "<lbl>") break; p += 5; }
    const largo = v.getInt32(p, le), nombre = cadena(td, bytes.subarray(p + 4, p + 4 + LN)), q = p + 4 + LN + 3, n = v.getInt32(q, le), m = v.getInt32(q + 4, le), t = q + 8 + 8 * n, l = new Map(); if (n < 0 || largo < 8) break;
    for (let k = 0; k < n; k++) l.set(v.getInt32(q + 8 + 4 * n + 4 * k, le), limpio(cadena(td, bytes.subarray(t + v.getInt32(q + 8 + 4 * k, le), t + m))));
    listas.set(nombre, l); p = q + largo + (nueva ? 6 : 0);
  }
  // Textos largos: se guardan una vez y cada registro apunta a su lugar
  const largos = new Map();
  if (nueva && tipos.includes(32768)) for (let p = strls.desde; latin.decode(bytes.subarray(p, p + 3)) === "GSO";) { const o = version === 117 ? 4 : 8, n = v.getUint32(p + 8 + o, le); largos.set(`${v.getUint32(p + 3, le)},${o === 4 ? v.getUint32(p + 7, le) : v.getBigUint64(p + 7, le)}`, cadena(td, bytes.subarray(p + 12 + o, p + 12 + o + n))); p += 12 + o + n; }
  const apunta = (p) => (version === 117 ? `${v.getUint32(p, le)},${v.getUint32(p + 4, le)}` : version === 118 ? `${v.getUint16(p, le)},${seis(v, p + 2, le)}` : `${le ? v.getUint16(p, le) + bytes[p + 2] * 65536 : v.getUint16(p, le) * 256 + bytes[p + 2]},${cinco(bytes, p + 3, le)}`);
  const leerNumero = (t, p) => {
    if (t === "d") { const x = v.getFloat64(p, le); return x >= 2 ** 1023 ? [null, Math.round((x / 2 ** 1023 - 1) * 4096)] : [x]; } if (t === "f") { const x = v.getFloat32(p, le); return x >= 2 ** 127 ? [null, Math.round((x / 2 ** 127 - 1) * 4096)] : [Number(x.toPrecision(7))]; }
    const x = t === "l" ? v.getInt32(p, le) : t === "i" ? v.getInt16(p, le) : v.getInt8(p); return x > TOPE[t] ? [null, x - TOPE[t] - 1] : [x];
  };
  const filas = Array.from({ length: N }, (_, r) => { let p = datos + r * paso; return tipos.map((t, j) => {
    const q = p; p += ancho(t); if (t === 32768) return limpio(largos.get(apunta(q)) ?? ""); if (!NUM[t]) return limpio(cadena(td, bytes.subarray(q, q + t)));
    const [x, cual] = leerNumero(NUM[t][0], q), l = listas.get(deRotulo[j]); if (x === null) return (cual && l?.get(PERDIDO + cual)) || ""; // .a a .z pueden tener etiqueta
    if (l?.has(x)) return l.get(x); const f = formatos[j]; return /^%-?t?d/.test(f) ? iso(x * DIA - DE_1960) : /^%-?tc/i.test(f) ? iso(x - DE_1960, true) : x;
  }); });
  return enHojas(nombres.map((nombre, i) => ({ nombre, etiqueta: limpio(etiquetas[i]) })), filas);
});
const cadena = (td, b) => { const n = b.indexOf(0); return td.decode(n < 0 ? b : b.subarray(0, n)); };
const seis = (v, p, le) => (le ? v.getUint32(p, true) + v.getUint16(p + 4, true) * 2 ** 32 : v.getUint16(p, false) * 2 ** 32 + v.getUint32(p + 2, false));
const cinco = (b, p, le) => { let x = 0; for (let k = 0; k < 5; k++) x = x * 256 + b[le ? p + 4 - k : p + k]; return x; };
