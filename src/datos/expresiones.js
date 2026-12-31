// Condiciones y cálculos escritos en un XLSForm. Se lee solo lo que Compás puede representar.
import { calculosDe } from "../dominio/medicion/xlsform.js";
import { codigosSinDato } from "../dominio/medicion/estandar.js";
import { idCondicion } from "../dominio/medicion/editar.js";

/** Quita los paréntesis que envuelven toda la expresión. */
export function pelar(t) {
  let s = t.trim();
  for (;;) {
    if (!s.startsWith("(") || !s.endsWith(")")) return s;
    let n = 0;
    for (let i = 0; i < s.length - 1; i++) { n += s[i] === "(" ? 1 : s[i] === ")" ? -1 : 0; if (!n) return s; }
    s = s.slice(1, -1).trim();
  }
}
/** Parte por " y " u " o " lógicos, fuera de paréntesis y de comillas. */
export function partir(t, palabra) {
  const out = []; let n = 0, comilla = "", desde = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comilla) { if (c === comilla) comilla = ""; continue; }
    if (c === "'" || c === '"') comilla = c;
    else if (c === "(") n++;
    else if (c === ")") n--;
    else if (!n && /\s|\)/.test(t[i - 1] ?? "") && t.slice(i, i + palabra.length).toLowerCase() === palabra && /\s|\(/.test(t[i + palabra.length] ?? "")) { out.push(t.slice(desde, i)); desde = i + palabra.length; i = desde - 1; }
  }
  return [...out, t.slice(desde)].map(pelar).filter(Boolean);
}
export const V = String.raw`\$\{\s*([^}\s]+)\s*\}`;
const TEXTO = String.raw`['"]([^'"]*)['"]`;
export const VACIA = new RegExp(`^${V}\\s*!=\\s*(?:''|"")$`);
const IGUAL = new RegExp(`^${V}\\s*(!?=)\\s*(?:${TEXTO}|(-?\\d+(?:\\.\\d+)?))$`), ELEGIDA = new RegExp(`^(not\\s*\\(\\s*)?selected\\s*\\(\\s*${V}\\s*,\\s*${TEXTO}\\s*\\)(\\s*\\))?$`, "i"), NUMERO = new RegExp(`^${V}\\s*(>=|<=|>|<|=)\\s*(\\d+(?:\\.\\d+)?)$`);

/** "Hay un dato": no está en blanco ni es el "no sabe" que cuenta como sin dato. */
const hayDato = (x, de) => {
  if (VACIA.test(x)) return true;
  const m = IGUAL.exec(x), s = !m && ELEGIDA.exec(x), v = m?.[2] === "!=" ? de(m[1]) : s?.[1] ? de(s[2]) : null;
  return Boolean(v) && codigosSinDato(v).some((y) => String(y) === (m ? m[3] ?? m[4] : s[3]));
};

/** Una condición de XLSForm como { v, vals, todas } o { v, op, n }. null si Compás no la puede representar. @param de función que da la variable leída por su nombre en el archivo */
export function leerCondicion(expresion, de) {
  const t = pelar(expresion), y = partir(t, "and").filter((x) => !hayDato(x, de)), partes = y.length > 1 ? y : partir(y[0] ?? "", "or"), union = y.length > 1 ? "and" : "or";
  const leidas = partes.map((p) => {
    let m = NUMERO.exec(p);
    const v = m && de(m[1]);
    if (v?.clase === "entero" || v?.clase === "calculada") {
      const n = Number(m[3]), sube = m[2] === ">";
      return /^[<>]$/.test(m[2]) && !Number.isInteger(n) && v.clase === "entero" && !v.decimales ? { v: v.id, op: `${m[2]}=`, n: sube ? Math.ceil(n) : Math.floor(n) } : { v: v.id, op: m[2], n }; // en un entero, más de 5.5 es 6 o más
    }
    m = ELEGIDA.exec(p) ?? null;
    const [nombre, valor, niega] = m ? [m[2], m[3], Boolean(m[1])] : (m = IGUAL.exec(p)) ? [m[1], m[3] ?? m[4], m[2] === "!="] : [];
    const o = nombre && de(nombre), op = o?.opciones?.find((x) => x.valor === valor || x.original === valor);
    return op ? { v: o.id, valor: op.valor, niega, varias: o.clase === "multiple", todas: o.opciones } : null;
  });
  if (!leidas.length || leidas.some((x) => !x || x.v !== leidas[0].v)) return null;
  const [a] = leidas;
  if (a.op) return leidas.length === 1 ? a : null;
  if (leidas.some((x) => x.op || x.niega !== a.niega)) return null;
  const vals = a.todas.map((o) => o.valor).filter((x) => leidas.some((l) => l.valor === x));
  // "No marcó ninguna", si esa opción no se combina con otras, es lo mismo que marcar alguna de las demás
  if (a.niega) return (!a.varias || leidas.every((l) => a.todas.find((x) => x.valor === l.valor)?.sola)) && (union === "and" || leidas.length === 1) ? { v: a.v, vals: a.todas.map((o) => o.valor).filter((x) => !vals.includes(x)) } : null;
  if (union === "and" && leidas.length > 1) return a.varias ? { v: a.v, vals, todas: true } : null;
  return { v: a.v, vals };
}

/** Lista de condiciones que deben cumplirse todas. null si alguna parte no se entiende. */
export function leerCondiciones(expresion, de) {
  const sola = leerCondicion(expresion, de);
  if (sola) return [sola];
  const grupos = new Map(), partes = partir(pelar(expresion), "and").filter((x) => !hayDato(x, de));
  if (partes.length < 2) return null;
  // Las partes sobre la misma pregunta de opciones se leen juntas: "distinto de A y distinto de B". Dos límites de un número van por separado
  for (const p of partes) { const n = new RegExp(V).exec(p)?.[1], v = de(n), k = v?.opciones ? n : p; if (!v) return null; grupos.set(k, [...(grupos.get(k) ?? []), p]); }
  const out = [...grupos.values()].map((g) => leerCondicion(g.map((x) => `(${x})`).join(" and "), de));
  return out.every(Boolean) ? out : null;
}

/** Lo que abre una pregunta: { cond, alguna }, con alguna en true si basta con una. null si no se entiende. */
export function leerSaltos(t, de) {
  const c = leerCondiciones(t, de); if (c) return { cond: c, alguna: false };
  const o = partir(pelar(t), "or").map((x) => leerCondicion(x, de)); return o.length > 1 && o.every(Boolean) ? { cond: o, alguna: true } : null;
}

// ---------- Indicadores y conteos ----------
/** Parte por un signo de un carácter, fuera de paréntesis y de comillas. */
export function separar(t, signo) {
  const out = []; let n = 0, comilla = "", desde = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comilla) { if (c === comilla) comilla = ""; } else if (c === "'" || c === '"') comilla = c; else if (c === "(") n++; else if (c === ")") n--; else if (c === signo && !n) { out.push(t.slice(desde, i)); desde = i + 1; }
  }
  return [...out, t.slice(desde)].map((x) => x.trim());
}
/** Sin lo que no cambia la cuenta: number(x), y round(x, 2), que solo redondea lo que se muestra. */
export function sinAdornos(t) {
  const s = pelar(t), m = /^(number|round)\s*(\(.*\))$/is.exec(s); if (!m) return s;
  const dentro = pelar(m[2]); if (dentro === m[2]) return s;
  const p = separar(dentro, ","); return p.length === (m[1].toLowerCase() === "round" ? 2 : 1) ? sinAdornos(p[0]) : s;
}
/** if(condición, sí, no) en sus tres partes. null si la expresión es otra cosa. */
export function partesDeSi(t) {
  const s = pelar(t), m = /^if\s*(\(.*\))$/is.exec(s); if (!m) return null;
  const dentro = pelar(m[1]), p = separar(dentro, ","); return dentro !== m[1] && p.length === 3 ? p : null;
}
export const NUM = /^-?\d+(?:\.\d+)?$/, UNA = new RegExp(`^${V}$`), DICE = new RegExp(`^${V}\\s*=\\s*['"]?([^'"]+?)['"]?$`), MARCA = new RegExp(`^selected\\s*\\(\\s*${V}\\s*,\\s*['"]([^'"]*)['"]\\s*\\)$`, "i");
/** Puntos por respuesta: "if(${x} = 'a', 1, if(${x} = 'b', 2, 0))", o la suma de "if(selected(${x}, 'a'), 1, 0)". { n, puntos: Map(código → número), resto } o null. El resto son los puntos de lo que no se nombra. */
export function leerPuntos(t) {
  const y = pelar(t), marcas = separar(y, "+").map((x) => { const p = partesDeSi(x), m = p && MARCA.exec(pelar(p[0])); return m && NUM.test(pelar(p[1])) && pelar(p[2]) === "0" ? [m[1], m[2], Number(pelar(p[1]))] : null; });
  if (marcas.every((m) => m && m[0] === marcas[0]?.[0])) return { n: marcas[0][0], puntos: new Map(marcas.map((m) => [m[1], m[2]])), resto: 0 };
  const puntos = new Map(); let n = null, x = y;
  for (;;) {
    if (NUM.test(x) && n) return { n, puntos, resto: Number(x) };
    const p = partesDeSi(x), m = p && DICE.exec(pelar(p[0])); if (!m || (n && m[1] !== n) || !NUM.test(pelar(p[1]))) return /^(''|"")$/.test(x) && n ? { n, puntos, resto: null } : null;
    n = m[1]; puntos.set(m[2], Number(pelar(p[1]))); x = pelar(p[2]);
  }
}
const constante = (t) => { const x = pelar(t).replace(/^(['"])(.*)\1$/, "$2").trim(); return x === "" ? "" : /^[01]$/.test(x) ? Number(x) : null; };
const EN_BLANCO = new RegExp(`^${V}\\s*=\\s*(?:''|"")$`), todas = (t, palabra, forma) => partir(pelar(t), palabra).every((x) => forma.test(x));
/** Suma de "if(condición, 1, 0)" como lista de condiciones. null si hay otra cosa. */
function sumandos(t, de, desde = 2) {
  const p = separar(pelar(t), "+"); if (p.length < desde) return null;
  const l = p.map((x) => { const y = partesDeSi(x); return y ? (constante(y[1]) === 1 && constante(y[2]) === 0 ? leerCondicion(y[0], de) : null) : leerCondicion(sinAdornos(x), de); }); // también number(condición)
  return l.every(Boolean) ? l : null;
}
/** Condiciones que se cumplen todas, alguna o al menos cierto número. */
function juntas(t, de) {
  const c = leerCondiciones(t, de); if (c) return { une: "todas", cond: c };
  const m = /^(.*\))\s*>\s*(=?)\s*(\d+)$/s.exec(pelar(t)), s = m && sumandos(m[1], de, 1);
  if (s) return { une: "minimo", cuantas: Number(m[3]) + (m[2] ? 0 : 1), cond: s };
  const o = leerSaltos(t, de); return o?.alguna ? { une: "alguna", cond: o.cond } : null;
}
/** Un cálculo que da 1 o 0 en cada registro. "blancos" dice qué hace con lo que falta: "aparte" lo deja vacío, "cero" lo cuenta como que no cumple, "exacto" depende de cada condición y hay que compararlo. */
function leerUnoOCero(t, de) {
  const p = partesDeSi(t); if (!p) { const y = juntas(t, de); return y && { ...y, blancos: "cero" }; } // la comparación sola: "${agua} = 'si'"
  const [si, no] = [constante(p[1]), constante(p[2])], con = (x, blancos) => { const y = juntas(x, de); return y && { ...y, blancos }; }, conUna = (y) => (y?.une === "todas" && y.cond.length === 1 ? { ...y, une: "alguna" } : y); // con una sola condición es lo mismo, y así se escribe igual
  if (si === 1 && no !== null && no !== 1) return con(p[0], "cero");
  if (si === 1) { const q = partesDeSi(p[2]); return q && constante(q[1]) === 0 && constante(q[2]) === "" ? conUna(con(p[0], "exacto")) : null; }
  if (si === 0) { const q = partesDeSi(p[2]); return q && constante(q[1]) === 1 && constante(q[2]) === "" ? con(q[0], "exacto") : null; }
  const dentro = si === "" && todas(p[0], "or", EN_BLANCO) ? p[2] : no === "" && todas(p[0], "and", VACIA) ? p[1] : null, q = dentro && partesDeSi(dentro);
  return q && constante(q[1]) === 1 && constante(q[2]) === 0 ? con(q[0], "aparte") : null;
}
const conId = (l) => l.map((c) => ({ id: idCondicion(), ...c })), junto = (t) => t.replace(/\s+/g, "");
export const AVISO_BLANCOS = "El archivo cuenta una respuesta en blanco como que no cumple. Aquí queda por revisar";

/** Cuántas condiciones se cumplen, como la suma de varios "if(condición, 1, 0)". @returns {{ cuentan, avisos }} | null */
export function leerConteo(t, de) {
  const p = partesDeSi(t), espera = p && constante(p[2]) === "", l = sumandos(espera ? p[1] : t, de);
  return l && { cuentan: conId(l), avisos: espera ? [] : [AVISO_BLANCOS] };
}
/**
 * Un porcentaje a partir de los cálculos de un formulario: el que da 1 a quien cumple y, si lo hay, el que dice quién entra a la cuenta.
 * Un cálculo que separa casos se compara con el que escribiría Compás. Si no es el mismo, no entra.
 * @param e { variables, secciones } leídos del mismo archivo
 */
export function leerIndicador(e, { id, nombre, calculo, base }, de) {
  const x = leerUnoOCero(calculo, de), b = base ? leerUnoOCero(base, de) : null;
  if (!x || (base && b?.une !== "todas")) return null;
  const { blancos, ...que } = x, i = { id, nombre, origen: "Equipo técnico", meta: null, tipo: "porcentaje", ...que, cond: conId(que.cond), base: conId(b?.cond ?? []), num: null, den: null }, filas = calculosDe(e, i), igual = (n, t) => junto(filas.find((f) => f.nombre === n)?.expresion ?? "") === junto(t);
  if ((blancos === "exacto" && !igual(id, calculo)) || (b?.blancos === "exacto" && !igual(`${id}_base`, base))) return null;
  return { indicador: i, avisos: blancos === "cero" || b?.blancos === "cero" ? [AVISO_BLANCOS] : [] };
}
