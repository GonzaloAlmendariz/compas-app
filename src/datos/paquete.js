// Los registros de una fuente ocupan casi todo un estudio, se repiten mucho y cambian poco. En el navegador se guardan comprimidos:
// caben unas diez veces más, y tomar una decisión no obliga a escribirlos otra vez. Los archivos que se descargan no usan este formato.
import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";

const DESDE = 200, hechos = new WeakMap(); // por lista de filas: solo se comprime al cargar o actualizar la fuente

// 15 bits por carácter. Se evitan los primeros 32 y las parejas sustitutas, que algunos navegadores no conservan
function aTexto(b) {
  let out = String.fromCharCode(32 + (b.length % 2)), resto = 0, n = 0; const partes = [];
  for (const x of b) { resto = (resto << 8) | x; n += 8; if (n >= 15) { n -= 15; out += String.fromCharCode(((resto >> n) & 32767) + 32); resto &= (1 << n) - 1; if (out.length > 8000) { partes.push(out); out = ""; } } }
  if (n) out += String.fromCharCode(((resto << (15 - n)) & 32767) + 32);
  return partes.join("") + out;
}
function aBytes(t) {
  let n = Math.floor(((t.length - 1) * 15) / 8); if (n % 2 !== t.charCodeAt(0) - 32) n--;
  const out = new Uint8Array(n); let resto = 0, bits = 0, j = 0;
  for (let i = 1; i < t.length; i++) { resto = (resto << 15) | (t.charCodeAt(i) - 32); bits += 15; while (bits >= 8 && j < n) { bits -= 8; out[j++] = (resto >> bits) & 255; } resto &= (1 << bits) - 1; }
  return out;
}

export function comprimirFilas(filas) {
  if (!hechos.has(filas)) { const claves = [...new Set(filas.flatMap(Object.keys))]; hechos.set(filas, aTexto(deflateSync(strToU8(JSON.stringify([claves, ...filas.map((f) => claves.map((k) => (f[k] === undefined ? null : f[k])))])), { level: 6 }))); }
  return hechos.get(filas);
}
export function extraerFilas(t) {
  const [claves, ...filas] = JSON.parse(strFromU8(inflateSync(aBytes(t)))), out = filas.map((f) => Object.fromEntries(claves.flatMap((k, i) => (f[i] === null ? [] : [[k, f[i]]]))));
  hechos.set(out, t);
  return out;
}
const guardada = (f) => { if (!(f?.filas?.length >= DESDE)) return f; const { filas, ...x } = f; return { ...x, paquete: comprimirFilas(filas) }; };
const abierta = (f) => { if (typeof f?.paquete !== "string") return f; const { paquete, ...x } = f; return { ...x, filas: extraerFilas(paquete) }; };
/** Cambia las fuentes de un estudio y las de sus bases relacionadas. Si ninguna cambia, devuelve el mismo estudio. */
function conFuentes(e, f) {
  if (!Array.isArray(e?.fuentes)) return e;
  const lista = (l) => { const n = l.map(f); return n.some((x, i) => x !== l[i]) ? n : l; }, fuentes = lista(e.fuentes);
  const bases = Array.isArray(e.bases) ? e.bases.map((b) => { if (!Array.isArray(b?.fuentes)) return b; const l = lista(b.fuentes); return l === b.fuentes ? b : { ...b, fuentes: l }; }) : null, otras = bases?.some((b, i) => b !== e.bases[i]);
  return fuentes === e.fuentes && !otras ? e : { ...e, fuentes, ...(otras && { bases }) };
}
export const empacar = (e) => conFuentes(e, guardada);
export const desempacar = (e) => conFuentes(e, abierta);

// Los registros de la evaluación con ficha, con sus valores como columnas. El identificador y la fecha de envío van con un prefijo que ningún encabezado lleva
const PROPIO = "\u0001", deRegistros = new WeakMap();
export function empacarRegistros(t) {
  const l = t.registros; if (!Array.isArray(l) || l.length < DESDE) return t;
  if (!deRegistros.has(l)) deRegistros.set(l, comprimirFilas(l.map(({ valores, ...x }) => ({ ...Object.fromEntries(Object.entries(x).map(([k, v]) => [PROPIO + k, v])), ...valores }))));
  const { registros, ...x } = t; return { ...x, paquete: deRegistros.get(l) };
}
export function desempacarRegistros(t) {
  if (typeof t?.paquete !== "string") return t;
  const { paquete, ...x } = t, registros = extraerFilas(paquete).map((f) => { const r = { valores: {} }; for (const [k, v] of Object.entries(f)) if (k.startsWith(PROPIO)) r[k.slice(1)] = v; else r.valores[k] = v; return r; });
  deRegistros.set(registros, paquete); return { ...x, registros };
}
