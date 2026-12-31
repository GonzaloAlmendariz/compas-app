// Lleva las condiciones de un XLSForm ajeno a la forma que Compás lee: sin negaciones, sin "if" dentro de otro y sin nombrar
// un cálculo intermedio. "${grupo} = 'menor'" pasa a ser "${edad} < 18". Solo cambia la escritura, no lo que dice.
import { V, partesDeSi, partir, pelar, sinAdornos } from "./expresiones.js";

const LITERAL = /^(?:(['"])(.*)\1|(-?\d+(?:\.\d+)?))$/, literal = (t) => { const m = LITERAL.exec(pelar(t)); return m ? m[2] ?? m[3] : null; };
const COMPARA = new RegExp(`^${V}\\s*(!=|>=|<=|=|>|<)\\s*(.+)$`, "s"), NIEGA = /^not\s*(\(.*\))$/is, CONTRARIO = { "=": "!=", "!=": "=", ">": "<=", "<": ">=", ">=": "<", "<=": ">" };
const si = { es: true }, no = { es: false };
/** Árbol de "if": { c, a, b } con hojas { hoja }. null si no es un "if" o una hoja no es un valor fijo. */
function arbol(t) {
  const p = partesDeSi(sinAdornos(t)); if (!p) return null;
  const rama = (x) => { const v = literal(x); return v !== null ? { hoja: v } : arbol(x); }, a = rama(p[1]), b = rama(p[2]);
  return a && b ? { c: p[0], a, b } : null;
}
const hojas = (x) => ("hoja" in x ? [x.hoja] : [...hojas(x.a), ...hojas(x.b)]);

/** Une condiciones ya leídas. De dos límites iguales de un número queda el más exigente. */
function unir(y, l) {
  const l2 = l.flatMap((x) => (x.une === y ? x.l : [x])).filter((x) => x.es !== (y === "and"));
  if (l2.some((x) => x.es === (y !== "and"))) return y === "and" ? no : si;
  const lim = (x) => { const m = x.t && COMPARA.exec(x.t), n = m && /^[<>]/.test(m[2]) && Number(literal(m[3]) ?? NaN); return m && Number.isFinite(n) ? { v: m[1], signo: m[2][0], n, justo: m[2].length === 2 } : null; };
  const manda = (a, b) => { const mas = a.signo === ">" ? a.n > b.n || (a.n === b.n && b.justo) : a.n < b.n || (a.n === b.n && b.justo); return y === "and" ? mas : a.n === b.n ? a.justo : !mas; };
  const sin = l2.filter((x, k) => { const a = lim(x); return !l2.some((z, j) => { const b = j !== k && lim(z); return z.t !== undefined && z.t === x.t ? j < k : a && b && a.v === b.v && a.signo === b.signo && manda(b, a) && !(manda(a, b) && k < j); }); });
  return !sin.length ? (y === "and" ? si : no) : sin.length === 1 ? sin[0] : { une: y, l: sin };
}
const alReves = (x) => (x.es !== undefined ? (x.es ? no : si) : x.une ? unir(x.une === "and" ? "or" : "and", x.l.map(alReves)) : negar(x.t));
function negar(t) { const m = COMPARA.exec(t); if (m) return { t: `\${${m[1]}} ${CONTRARIO[m[2]]} ${m[3]}` }; const n = NIEGA.exec(t); return { t: n ? pelar(n[1]) : `not(${t})` }; }
const escribir = (x, dentro = false) => { if (!x.une) return x.t; const t = x.l.map((y) => escribir(y, true)).join(` ${x.une} `); return dentro ? `(${t})` : t; };

/** @param filas filas de la hoja survey @returns las mismas, con relevant y calculation reescritos donde hace falta */
export function desplegar(filas) {
  const de = new Map(filas.filter((f) => /^calculate$/i.test(f.type) && f.name && f.calculation).map((f) => [f.name, arbol(f.calculation)]).filter(([, x]) => x && !hojas(x).includes(""))); // con un vacío, lo que falta va aparte y no se toca
  let cambia = false;
  const leer = (t, sobre = []) => {
    const s = pelar(t); for (const y of ["or", "and"]) { const p = partir(s, y); if (p.length > 1) return unir(y, p.map((x) => leer(x, sobre))); }
    const n = NIEGA.exec(s); if (n && !/^\(\s*selected\s*\(/i.test(n[1])) { cambia = true; return alReves(leer(n[1], sobre)); }
    const m = COMPARA.exec(s), v = m && /^!?=$/.test(m[2]) ? literal(m[3]) : null, x = v !== null && !sobre.includes(m[1]) ? de.get(m[1]) : null;
    if (!x) return { t: s }; cambia = true; const r = cuando(x, v, [...sobre, m[1]]); return m[2] === "=" ? r : alReves(r);
  };
  /** Lo que tiene que pasar para que el "if" dé ese valor. */
  const cuando = (x, v, sobre) => { if ("hoja" in x) return x.hoja === v ? si : no; const c = leer(x.c, sobre); return unir("or", [unir("and", [c, cuando(x.a, v, sobre)]), ...(cuando(x.b, v, sobre).es === false ? [] : [cuando(x.a, v, sobre).es ? cuando(x.b, v, sobre) : unir("and", [alReves(c), cuando(x.b, v, sobre)])])]); };
  const texto = (t, hacer) => { cambia = false; const x = hacer(t); return cambia && x && x.es === undefined ? escribir(x) : null; };
  return filas.map((f) => {
    const y = { ...f }, relevante = f.relevant && texto(f.relevant, leer); if (relevante) y.relevant = relevante; if (/not\s*\(|!=\s*(?!\s|''|"")/i.test(f.relevant ?? "")) y.niega = "si"; // en Kobo se cumple también si la otra pregunta no se hizo
    const x = /^calculate$/i.test(f.type) && f.calculation && de.get(f.name); // da 1 a quien cumple, con un "if" dentro de otro o con otro cálculo
    if (x && hojas(x).every((h) => h === "1" || h === "0")) { const c = texto(x, (z) => { if (!("hoja" in z.a && "hoja" in z.b)) cambia = true; return cuando(z, "1", [f.name]); }); if (c) y.calculation = `if(${c}, 1, 0)`; }
    return y;
  });
}
/** Cálculos que separan un número en grupos, como los de edad: Map(nombre → { de, cortes }). cortes: donde empieza cada grupo después del primero. */
export function gruposDeNumero(filas) {
  const out = new Map();
  for (const f of filas) {
    const x = /^calculate$/i.test(f.type) && arbol(f.calculation ?? ""); if (!x || new Set(hojas(x)).size < 2 || hojas(x).every((h) => h === "0" || h === "1")) continue;
    const l = [], entrar = (z) => { if ("hoja" in z) return; l.push(...partir(pelar(z.c), "and")); entrar(z.a); entrar(z.b); }; entrar(x);
    const c = l.map((t) => { const m = COMPARA.exec(t), n = m && Number(literal(m[3]) ?? NaN); return m && Number.isInteger(n) && /^[<>]/.test(m[2]) ? { v: m[1], n: m[2] === "<" || m[2] === ">=" ? n : n + 1 } : null; });
    if (c.every(Boolean) && new Set(c.map((y) => y.v)).size === 1) out.set(f.name, { de: c[0].v, cortes: [...new Set(c.map((y) => y.n))].sort((a, b) => a - b) });
  }
  return out;
}
