// Evalúa las condiciones de un indicador en un registro ya llevado al estándar. Funciones puras.
//
// Un valor tiene tres estados: hay dato, falta, o la pregunta no correspondía. Una condición sobre una pregunta que
// no correspondía no se cumple. Una condición sobre un dato que falta queda sin resolver, no en falso.
import { limitesPuntos, puntosDe } from "./puntos.js";
import { tiempo } from "./fechas.js";
import { claveSuelto } from "./sueltos.js";
import { sinRepetir, cifraEnTexto, esTiempo, origenesDe, porCondiciones, esConteo, esTotal, conOpciones, pesoDe, condicionesDe, faltaEn, necesarias, variableDe, trae } from "./estandar.js";

const FALTA = { estado: "falta" }, NO = { estado: "no" };
const operar = (op, a, b) => (op === "div" ? a / b : op === "por" ? a * b : op === "mas" ? a + b : a - b);

/** { estado: "dato", x } | { estado: "falta" } | { estado: "no" } */
export function valorDe(e, r, id) {
  if (typeof id === "number") return { estado: "dato", x: id };
  const v = variableDe(e, id);
  if (!v) return FALTA;
  const abre = corresponde(e, r, v);
  if (abre !== true) return abre === false ? NO : FALTA;
  if (esConteo(v)) { const t = v.cuentan.map((c) => cumple(e, r, c)); return t.includes(null) ? FALTA : { estado: "dato", x: t.filter(Boolean).length }; }
  if (esTotal(v)) { const t = v.suman.map((x) => ({ ...enNumero(e, r, x), w: pesoDe(v, x) })), con = t.filter((x) => x.estado === "dato"); return t.every((x) => x.estado === "no") ? NO : t.some((x) => x.estado === "falta") ? FALTA : { estado: "dato", x: con.reduce((s, x) => s + x.w * x.x, 0) / (v.media ? con.reduce((s, x) => s + x.w, 0) : 1) }; }
  if (v.clase === "calculada") {
    const a = valorDe(e, r, v.a), b = valorDe(e, r, v.b);
    if (a.estado === "no" || b.estado === "no") return NO;
    if (a.estado === "falta" || b.estado === "falta" || (v.op === "div" && b.x === 0)) return FALTA;
    if (esTiempo(v)) { const x = tiempo(v.op, a.x, b.x); return x === null ? FALTA : { estado: "dato", x }; }
    return { estado: "dato", x: operar(v.op, a.x, b.x) };
  }
  if (r.codigo === null || r.distinto?.includes(id)) return FALTA; // sin código, o con un repetido por resolver, no se sabe qué dato vale
  const x = r.valores[id];
  return x === "" || x === null || x === undefined ? FALTA : { estado: "dato", x };
}

/** Lo mismo, con los puntos de la respuesta si es una pregunta de opciones. */
function enNumero(e, r, id) { const v = variableDe(e, id), d = valorDe(e, r, id); if (d.estado !== "dato" || !conOpciones(v)) return d; const x = puntosDe(v, d.x); return x === undefined ? FALTA : { estado: "dato", x }; }
/** Lo que falta puede ser que no correspondía. */
export const quizaNo = (e, r, id) => { const v = variableDe(e, id); return corresponde(e, r, v) === null || (v.clase === "calculada" && !esConteo(v) && origenesDe(v).some((x) => quizaNo(e, r, x))); };
/** Si la pregunta se debía hacer: true, false o null si falta el dato que lo decide. */
export const corresponde = (e, r, v) => todas(condicionesDe(e, v).map((c) => cumple(e, r, c)));

const comparar = (op, x, n) => ({ ">=": x >= n, "<=": x <= n, ">": x > n, "<": x < n, "=": x === n })[op];
/** true, false o null si falta el dato. */
export function cumple(e, r, c) {
  if (c.o) return alguna(c.o.map((x) => cumple(e, r, x)));
  const d = valorDe(e, r, c.v), v = variableDe(e, c.v);
  if (d.estado === "no") return false;
  if (d.estado === "dato") return compara(v, c, d.x);
  // No se sabe si la pregunta correspondía, pero la respuesta que llegó no cumple: en ningún caso cumpliría
  const x = v && r.valores[c.v]; return v && v.clase !== "calculada" && r.codigo !== null && !r.distinto?.includes(c.v) && x !== null && x !== undefined && x !== "" && compara(v, c, x) === false ? false : null;
}
function compara(v, c, dato) {
  const d = { x: dato };
  if (v.clase === "multiple") { const x = d.x.split(" "); return c.todas ? c.vals.every((y) => x.includes(y)) : c.vals.some((y) => x.includes(y)); }
  return conOpciones(v) ? c.vals.includes(d.x) : comparar(c.op, d.x, c.n);
}
function todas(a) { return a.includes(false) ? false : a.includes(null) ? null : true; }
const alguna = (a) => (a.includes(true) ? true : a.includes(null) ? null : false);
/** Al menos n. Queda sin resolver mientras lo que falta pueda cambiar la respuesta. */
const alMenos = (a, n) => { const si = a.filter((x) => x === true).length; return si >= n ? true : si + a.filter((x) => x === null).length < n ? false : null; };
export const entra = (e, r, i) => todas(i.base.map((c) => cumple(e, r, c)));
/** Si un registro cumple las condiciones. Un conteo sin condiciones cuenta a todos. */
export const suma = (e, r, i) => { if (!i.cond.length) return true; const a = i.cond.map((c) => cumple(e, r, c)); return i.une === "minimo" ? alMenos(a, i.cuantas) : i.une === "alguna" ? alguna(a) : todas(a); };

/** Entre qué valores puede estar un dato. Lo que falta va del mínimo al máximo de su variable. */
export function limites(e, r, id) {
  if (typeof id === "number") return [id, id];
  const v = variableDe(e, id), d = valorDe(e, r, id);
  if (d.estado === "dato") return [d.x, d.x];
  if (v.resume) { const x = origenDe(r, id).entre?.[id]; if (x) return x; const g = e.repeticiones?.find((y) => y.id === v.resume.grupo), son = g && v.resume.que === "cumplen" ? limites(e, r, g.veces)[1] : Infinity; return [v.minimo ?? 0, Math.min(son, v.maximo ?? Infinity)]; } // no pueden cumplir más de los que son
  if (conOpciones(v)) return [-Infinity, Infinity];
  if (v.clase !== "calculada") return [v.minimo ?? -Infinity, v.maximo ?? Infinity];
  if (esConteo(v)) { const t = v.cuentan.map((c) => cumple(e, r, c)), si = t.filter(Boolean).length; return [si, si + t.filter((x) => x === null).length]; }
  if (esTotal(v)) {
    const t = v.suman.map((x) => ({ d: enNumero(e, r, x), x })).filter((y) => y.d.estado !== "no").map(({ d, x }) => ({ l: d.estado === "dato" ? [d.x, d.x] : conOpciones(variableDe(e, x)) ? limitesPuntos(variableDe(e, x)) : limites(e, r, x), quiza: d.estado === "falta" && quizaNo(e, r, x), w: pesoDe(v, x) }));
    if (!v.media) return t.map((y) => ({ ...y, l: y.l.map((z) => z * y.w) })).reduce((s, { l, quiza }) => [s[0] + (quiza ? Math.min(0, l[0]) : l[0]), s[1] + (quiza ? Math.max(0, l[1]) : l[1])], [0, 0]);
    // En un promedio, lo que quizá no correspondía entra solo si lo baja, o solo si lo sube
    const extremo = (k, mejora) => { const fijos = t.filter((y) => !y.quiza), otros = t.filter((y) => y.quiza).sort((a, b) => (k ? b.l[k] - a.l[k] : a.l[k] - b.l[k])); if (!fijos.length) return otros[0].l[k]; let s = fijos.reduce((a, y) => a + y.w * y.l[k], 0), n = fijos.reduce((a, y) => a + y.w, 0); for (const y of otros) if (mejora(y.l[k], s / n)) { s += y.w * y.l[k]; n += y.w; } return s / n; };
    return [extremo(0, (y, m) => y < m), extremo(1, (y, m) => y > m)];
  }
  const a = limites(e, r, v.a), b = limites(e, r, v.b);
  if (esTiempo(v)) return [tiempo(v.op, a[1], b[0]) ?? 0, tiempo(v.op, a[0], b[1]) ?? 0];
  if (v.op === "div" && b[0] <= 0) return [-Infinity, Infinity];
  const t = a.flatMap((x) => b.map((y) => operar(v.op, x, y)));
  return t.some(Number.isNaN) ? [-Infinity, Infinity] : [Math.min(...t), Math.max(...t)];
}

/** No se busca en la fuente: se calcula, o viene de otra base por un código que sí se busca. */
const derivada = (v) => v?.clase === "calculada" || Boolean(v?.base);
/** Una fuente aporta a un indicador si trae todas sus preguntas. */
export function aporta(e, f, i, pide = necesarias(e, i)) { return [...pide].every((id) => derivada(variableDe(e, id)) || trae(f, id)); }

/** De qué registro sale un dato: el mismo, o el de otra fuente que trae esa pregunta del mismo caso. */
export const origenDe = (r, id) => r.aportes?.[id] ?? r;
export const traeRegistro = (r, id) => trae(r.fuente, id) || Boolean(r.aportes?.[id]);
/** Un registro aporta a un indicador si entre su fuente y las que lo completan traen todas las preguntas, o si le falta su par en una fuente que la complementa. */
export function aportaRegistro(e, r, i, pide = necesarias(e, i)) { return [...pide].every((id) => derivada(variableDe(e, id)) || traeRegistro(r, id)) || sinPareja(e, r, i, pide); }
/**
 * Un caso que no figura en la otra fuente. Dos fuentes se complementan si comparten al menos un caso y cada una trae una pregunta del indicador que a la otra le falta.
 * Si el registro trae las preguntas de la base, se sabe si le corresponde, y lo que le falta es un dato que falta: no suma a la cifra y sí a su rango. Si no las trae, queda fuera.
 * Una fuente que solo repite casos de otra que ya lo trae todo no se complementa con ella: preguntó menos.
 */
export function sinPareja(e, r, i, pide = necesarias(e, i)) {
  if (!r.reunidas) return false;
  const l = [...pide].filter((id) => !derivada(variableDe(e, id))), falta = l.filter((id) => !traeRegistro(r, id));
  if (!falta.length || falta.length === l.length) return false;
  const suyas = r.reunidas.filter((x) => e.fuentes.some((f) => f.id === x.fuente.id)), otras = e.fuentes.filter((f) => suyas.some((x) => x.comparte.has(f.id) && l.some((id) => trae(x.fuente, id) && !trae(f, id))));
  return falta.every((id) => otras.some((f) => trae(f, id))) && [...necesarias(e, { tipo: "porcentaje", cond: [], base: i.base })].every((id) => !falta.includes(id));
}

/** De quién es un registro en un conteo sin repetir. Un código que no está en su base queda en duda hasta que alguien lo revise: puede ser otra persona o una ya contada, mal escrita. */
export function quienEs(e, r, i) {
  const d = valorDe(e, r, i.distintos), b = d.estado === "dato" && variableDe(e, i.distintos).clase === "codigo" && e.bases?.find((x) => x.liga === i.distintos);
  return b && r.relacion?.[b.id] === null && !e.sueltos?.[claveSuelto(b, d.x)] ? { estado: "duda", x: d.x } : d;
}
/** "suma" | "no" | "fuera" | "revisar" | "valor". Lo que hace un registro en un indicador. */
export function papel(e, r, i) {
  const b = entra(e, r, i);
  if (b === false) return "fuera";
  if (porCondiciones(i)) { const s = suma(e, r, i); return b === null || s === null || (s && sinRepetir(i) && quienEs(e, r, i).estado !== "dato") ? "revisar" : s ? "suma" : "no"; }
  const x = [i.num, ...(i.tipo === "razon" ? [i.den] : [])].map((id) => valorDe(e, r, id).estado);
  return x.includes("no") ? "fuera" : b === null || x.includes("falta") ? "revisar" : "valor";
}
/** Lo mismo en palabras: { clase: "si" | "no" | "falta" | "pendiente", texto }. */
export function papelEnTexto(e, r, i) {
  if (faltaEn(e, i)) return { clase: "pendiente", texto: "Indicador incompleto" };
  const p = papel(e, r, i);
  if (p !== "valor") return { suma: { clase: "si", texto: "Suma" }, no: { clase: "no", texto: "Está en la base y no suma" }, fuera: { clase: "no", texto: "Fuera de la base" }, revisar: { clase: "falta", texto: "Falta un dato" } }[p];
  const [a, b] = [i.num, i.den].map((id) => id && cifraEnTexto({ tipo: "promedio" }, valorDe(e, r, id).x));
  return { clase: "si", texto: i.tipo === "razon" ? `Suma ${a} y ${b}` : `Aporta ${a}` };
}
export const completos = (e) => e.indicadores.filter((i) => !faltaEn(e, i));
