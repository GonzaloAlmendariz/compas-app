// Lee un Excel de 1997 a 2003 (.xls), y las páginas web y los XML que muchos sistemas descargan con esa extensión. Devuelve lo mismo que leerXlsx: [{ nombre, filas }].
// Un .xls es un archivo compuesto: sectores de 512 bytes encadenados por una tabla. Dentro, el libro es una lista de registros con su número y su largo.
import { FECHAS_FIJAS, bajarCombinadas, esFormatoFecha, fechaDesdeSerie } from "./xlsx.js";

const MALO = "El archivo no es un Excel .xls válido", CLAVE = "El archivo tiene contraseña. Ábrelo en Excel y guárdalo sin contraseña", FIN = 0xfffffffe;
/** Los archivos que trae dentro un archivo compuesto: nombre → Uint8Array. */
function compuesto(b) {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength), u32 = (p) => d.getUint32(p, true), tam = 1 << d.getUint16(30, true), corto = 1 << d.getUint16(32, true), en = (s) => (s + 1) * tam;
  const deTabla = []; for (let i = 0; i < 109; i++) deTabla.push(u32(76 + 4 * i));
  for (let s = u32(68), n = 0; s < FIN && n++ < 1e5; s = u32(en(s) + tam - 4)) for (let i = 0; i < tam / 4 - 1; i++) deTabla.push(u32(en(s) + 4 * i));
  const tabla = deTabla.filter((s) => s < FIN).flatMap((s) => Array.from({ length: tam / 4 }, (_, i) => u32(en(s) + 4 * i)));
  const juntar = (desde, sig, trozo) => { const l = []; for (let s = desde; s < FIN; s = sig(s)) { if (l.length > 1e6 || sig(s) === undefined) throw new Error(MALO); l.push(trozo(s)); } const out = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of l) { out.set(x, p); p += x.length; } return out; };
  const largo = (s) => juntar(s, (x) => tabla[x], (x) => b.subarray(en(x), en(x) + tam));
  const carpeta = largo(u32(48)), c = new DataView(carpeta.buffer), entradas = [];
  for (let p = 0; p + 128 <= carpeta.length; p += 128) { const n = c.getUint16(p + 64, true); if (n > 1 && n <= 64) entradas.push({ nombre: new TextDecoder("utf-16le").decode(carpeta.subarray(p, p + n - 2)), tipo: carpeta[p + 66], desde: c.getUint32(p + 116, true), n: c.getUint32(p + 120, true) }); }
  const raiz = entradas.find((x) => x.tipo === 5), chicos = raiz && raiz.desde < FIN ? largo(raiz.desde) : new Uint8Array(), menor = u32(60) < FIN ? largo(u32(60)) : new Uint8Array(), m = new DataView(menor.buffer);
  const leer = (x) => (x.n >= u32(56) ? largo(x.desde) : juntar(x.desde, (s) => (4 * s + 4 <= menor.length ? m.getUint32(4 * s, true) : undefined), (s) => chicos.subarray(s * corto, (s + 1) * corto))).subarray(0, x.n);
  return { nombres: entradas.map((x) => x.nombre), dame: (n) => { const x = entradas.find((y) => y.tipo === 2 && y.nombre === n); return x && leer(x); } };
}
const DOBLE = new DataView(new ArrayBuffer(8));
/** Un número guardado en 4 bytes: entero o la mitad alta de uno con decimales, a veces por cien. */
const rk = (n) => { let x = n >> 2; if (!(n & 2)) { DOBLE.setUint32(0, n & ~3); DOBLE.setUint32(4, 0); x = DOBLE.getFloat64(0); } return n & 1 ? x / 100 : x; };

/** Los textos del libro pueden cortarse entre dos registros, y cada trozo vuelve a decir si va con uno o dos bytes por letra. */
function textos(trozos) {
  const out = []; let t = 0, p = 8; const u8 = () => { while (p >= trozos[t].length) { t++; p = 0; } return trozos[t][p++]; }, u16 = () => u8() | (u8() << 8), u32 = () => (u16() | (u16() << 16)) >>> 0;
  const total = new DataView(trozos[0].buffer, trozos[0].byteOffset).getUint32(4, true);
  for (let i = 0; i < total; i++) {
    if (t >= trozos.length - 1 && p >= trozos[t].length) break;
    const n = u16(); let marca = u8(); const conFormato = marca & 8 ? u16() : 0, aparte = marca & 4 ? u32() : 0; let s = "";
    for (let k = 0; k < n; k++) { if (p >= trozos[t].length) { t++; p = 0; marca = trozos[t][p++]; } s += String.fromCharCode(marca & 1 ? u16() : u8()); }
    for (let k = 0; k < conFormato * 4 + aparte; k++) u8();
    out.push(s);
  }
  return out;
}
function libro(b) {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength), u16 = (p) => (p + 2 <= b.length ? d.getUint16(p, true) : 0), u32 = (p) => d.getUint32(p, true);
  const texto = (p, n, ancha) => (ancha ? new TextDecoder("utf-16le").decode(b.subarray(p, p + 2 * n)) : String.fromCharCode(...b.subarray(p, p + n)));
  const hojas = [], formatos = {}, deFecha = []; let compartidos = [], base1904 = false, version = 0;
  const recorrer = (desde, hacer) => { for (let p = desde; p + 4 <= b.length;) { const id = u16(p), n = u16(p + 2); if (hacer(id, p + 4, n) === false) return; p += 4 + n; } };
  recorrer(0, (id, p, n) => {
    if (id === 0x809 && !version) { version = u16(p); if (version !== 0x600) throw new Error("El archivo es de un Excel anterior a 1997. Ábrelo en Excel y guárdalo como .xlsx"); }
    if (id === 0x2f) throw new Error(CLAVE);
    if (id === 0x22) base1904 = u16(p) === 1;
    if (id === 0x85 && b[p + 5] === 0) hojas.push({ en: u32(p), oculta: (b[p + 4] & 3) > 0, nombre: texto(p + 8, b[p + 6], b[p + 7] & 1) });
    if (id === 0x41e) formatos[u16(p)] = texto(p + 5, u16(p + 2), b[p + 4] & 1);
    if (id === 0xe0) { const f = u16(p + 2); deFecha.push(FECHAS_FIJAS.has(f) || Boolean(formatos[f] && esFormatoFecha(formatos[f]))); }
    if (id === 0xfc) { const l = [b.subarray(p, p + n)]; for (let q = p + n; u16(q) === 0x3c; q += 4 + u16(q + 2)) l.push(b.subarray(q + 4, q + 4 + u16(q + 2))); compartidos = textos(l); }
    return id !== 0x0a;
  });
  return hojas.map((h) => {
    const filas = [], escondidas = [], combinadas = []; let pide = null, primera = true;
    const poner = (i, j, x) => { while (filas.length <= i) filas.push([]); while (filas[i].length < j) filas[i].push(""); filas[i][j] = x; }, cifra = (i, j, xf, x) => poner(i, j, deFecha[xf] && x >= 0 ? fechaDesdeSerie(x, base1904) : x);
    recorrer(h.en, (id, p, n) => {
      if (id === 0x809 && !primera) return true; primera = false; // un gráfico dentro de la hoja
      const i = u16(p), j = n > 3 ? u16(p + 2) : 0, xf = n > 5 ? u16(p + 4) : 0;
      if (id === 0xfd) poner(i, j, compartidos[u32(p + 6)] ?? "");
      else if (id === 0x204) poner(i, j, texto(p + 9, u16(p + 6), b[p + 8] & 1));
      else if (id === 0x203) cifra(i, j, xf, d.getFloat64(p + 6, true));
      else if (id === 0x27e) cifra(i, j, xf, rk(d.getInt32(p + 6, true)));
      else if (id === 0xbd) for (let k = 0; k < (n - 6) / 6; k++) cifra(i, j + k, u16(p + 4 + 6 * k), rk(d.getInt32(p + 6 + 6 * k, true)));
      else if (id === 0x205) { if (!b[p + 7]) poner(i, j, b[p + 6] ? "TRUE" : "FALSE"); }
      else if (id === 0x06) { if (u16(p + 12) !== 0xffff) cifra(i, j, xf, d.getFloat64(p + 6, true)); else if (b[p + 6] === 0) pide = [i, j]; else if (b[p + 6] === 1) poner(i, j, b[p + 8] ? "TRUE" : "FALSE"); }
      else if (id === 0x207 && pide) { poner(...pide, texto(p + 3, u16(p), b[p + 2] & 1)); pide = null; }
      else if (id === 0x208 && b[p + 12] & 0x20) escondidas.push(i);
      else if (id === 0xe5) for (let k = 0; k < i; k++) combinadas.push([u16(p + 2 + 8 * k), u16(p + 4 + 8 * k), u16(p + 6 + 8 * k)]);
      return id !== 0x0a;
    });
    bajarCombinadas(filas, combinadas); const van = [...new Set(escondidas)].filter((i) => filas[i]?.some((x) => x !== ""));
    return { nombre: h.nombre, filas, ...(van.length && { escondidas: van }), ...(h.oculta && { oculta: true }) };
  });
}
export const esCompuesto = (b) => b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0;
export function leerXls(bytes) {
  let c; try { c = compuesto(bytes); } catch { throw new Error(MALO); }
  if (c.nombres.includes("EncryptedPackage")) throw new Error(CLAVE);
  const b = c.dame("Workbook"); if (!b) throw new Error(c.nombres.includes("Book") ? "El archivo es de un Excel anterior a 1997. Ábrelo en Excel y guárdalo como .xlsx" : MALO);
  try { return libro(b); } catch (x) { throw x instanceof RangeError || x instanceof TypeError ? new Error(MALO, { cause: x }) : x; }
}

const cifraDe = (t) => (/^-?\d+(\.\d+)?$/.test(t) && !/^-?0\d/.test(t) && t.length < 16 ? Number(t) : t);
/** Una página web o un XML con nombre de Excel. null si no lo es. */
export function leerDisfrazado(bytes) {
  let t = new TextDecoder("utf-8").decode(bytes); if (t.includes("\ufffd")) t = new TextDecoder("windows-1252").decode(bytes);
  const inicio = t.slice(0, 3000).toLowerCase(), espacio = (x) => x.replace(/[\s\u00a0]+/g, " ").trim();
  if (inicio.includes("urn:schemas-microsoft-com:office:spreadsheet") && !inicio.includes("<html")) {
    const doc = new DOMParser().parseFromString(t.replace(/^\ufeff/, "").trimStart(), "application/xml"), todos = (n, x) => [...n.getElementsByTagNameNS("*", x)], de = (n, x) => [...n.attributes].find((a) => a.localName === x)?.value;
    return todos(doc, "Worksheet").map((h) => {
      const filas = [], bajan = [];
      for (const r of todos(h, "Row")) {
        while (filas.length < Number(de(r, "Index") ?? 0) - 1) filas.push([]); const f = []; filas.push(f);
        for (const c of [...r.children].filter((x) => x.localName === "Cell")) { while (f.length < Number(de(c, "Index") ?? 0) - 1) f.push(""); const x = todos(c, "Data")[0], tipo = x && de(x, "Type"), v = x?.textContent ?? ""; if (Number(de(c, "MergeDown"))) bajan.push([filas.length - 1, filas.length - 1 + Number(de(c, "MergeDown")), f.length]); f.push(tipo === "Number" ? Number(v) : tipo === "DateTime" ? v.replace(/T00:00:00(\.0+)?$/, "") : tipo === "Error" ? "" : v); for (let k = Number(de(c, "MergeAcross") ?? 0); k > 0; k--) f.push(""); }
      }
      bajarCombinadas(filas, bajan); return { nombre: de(h, "Name") ?? "Hoja", filas };
    });
  }
  if (!/<(html|table|!doctype html|meta|style)\b/.test(inicio)) return null;
  const doc = new DOMParser().parseFromString(t, "text/html"), tablas = [...doc.querySelectorAll("table")].filter((x) => !x.querySelector("table") && x.rows.length > 1);
  return tablas.map((x, n) => {
    const filas = [], ocupa = []; [...x.rows].forEach((r, i) => { const f = (filas[i] ??= []); let j = 0; for (const c of r.cells) { while (ocupa[i]?.[j] !== undefined) { f[j] = ocupa[i][j]; j++; } const v = cifraDe(espacio(c.textContent)); f[j] = v; for (let a = 1; a < c.rowSpan && i + a < x.rows.length; a++) (ocupa[i + a] ??= [])[j] = v; for (let k = 1; k < c.colSpan; k++) f[j + k] = ""; j += c.colSpan; } while (ocupa[i]?.[j] !== undefined) { f[j] = ocupa[i][j]; j++; } });
    return { nombre: espacio(x.caption?.textContent ?? "") || (tablas.length > 1 ? `Tabla ${n + 1}` : "Datos"), filas: filas.map((f) => Array.from(f, (v) => v ?? "")) };
  });
}
