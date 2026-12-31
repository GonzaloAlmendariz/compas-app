// Cambios al estándar desde el constructor: unir, retirar y ordenar variables. Funciones puras.
import { idDesde } from "../util.js";
import { esNumero, nombreVariable, variableDe } from "./estandar.js";

let serie = 0;
export const idCondicion = () => `c${Date.now().toString(36)}${serie++}`;
export const condicionNueva = (v) => (v.clase === "opciones" ? { id: idCondicion(), v: v.id, vals: [] } : { id: idCondicion(), v: v.id, op: ">=", n: null });

/** Une una variable a un indicador en el lugar que le toca. { indicador, condicion } o { motivo } si no se puede. */
export function conectar(e, i, id, lugar) {
  const v = variableDe(e, id);
  if (v.clase === "codigo") return { motivo: "El código identifica al registro y no se calcula" };
  if (lugar === "base" || (i.tipo === "porcentaje" && lugar !== "num" && lugar !== "den")) {
    const c = condicionNueva(v), en = lugar === "base" ? "base" : "cond";
    const ya = i[en].find((x) => x.v === id);
    return ya ? { indicador: i, condicion: ya.id } : { indicador: { ...i, [en]: [...i[en], c] }, condicion: c.id };
  }
  if (!esNumero(v)) return { motivo: `"${nombreVariable(v)}" no es numérica. Un ${i.tipo === "razon" ? "total" : "promedio"} necesita números` };
  const en = lugar ?? (i.tipo === "razon" && i.num ? "den" : "num");
  return { indicador: { ...i, [en]: id } };
}

/** Retira una variable y todo lo que apuntaba a ella. */
export function retirarVariable(e, id) {
  const fuera = new Set([id, ...e.variables.filter((v) => v.clase === "calculada" && (v.a === id || v.b === id)).map((v) => v.id)]);
  return { ...e, variables: e.variables.filter((v) => !fuera.has(v.id)).map((v) => (v.si && fuera.has(v.si.v) ? { ...v, si: null } : v)),
    indicadores: e.indicadores.map((i) => ({ ...i, cond: i.cond.filter((c) => !fuera.has(c.v)), base: i.base.filter((c) => !fuera.has(c.v)), num: fuera.has(i.num) ? null : i.num, den: fuera.has(i.den) ? null : i.den })) };
}
export function retirarOpcion(e, id, valorOpcion) {
  const sin = (x) => (x.v === id && x.vals ? { ...x, vals: x.vals.filter((y) => y !== valorOpcion) } : x);
  return { ...e, variables: e.variables.map((v) => ({ ...v, ...(v.id === id && { opciones: v.opciones.filter((o) => o.valor !== valorOpcion) }), ...(v.si && { si: sin(v.si) }) })), indicadores: e.indicadores.map((i) => ({ ...i, cond: i.cond.map(sin), base: i.base.map(sin) })) };
}
/** Preguntas anteriores que pueden decidir si esta se hace. */
export const posiblesSaltos = (e, id) => e.variables.slice(0, e.variables.findIndex((v) => v.id === id)).filter((v) => v.clase === "opciones");
/** Motivo que impide mover una pregunta un lugar, o "". */
export function motivoMover(e, id, paso) {
  const k = e.variables.findIndex((v) => v.id === id), v = e.variables[k], o = e.variables[k + paso];
  if (!o) return paso < 0 ? "Es la primera" : "Es la última";
  const depende = (x, y) => x.si?.v === y.id || (x.clase === "calculada" && (x.a === y.id || x.b === y.id));
  if (paso < 0 && depende(v, o)) return `Depende de "${nombreVariable(o)}"`;
  if (paso > 0 && depende(o, v)) return `"${nombreVariable(o)}" depende de esta`;
  return "";
}


export const indicadorNuevo = (e) => ({ id: idDesde("i 1", [...e.indicadores, ...e.variables].map((x) => x.id)).replace(/^i_1_/, "i_"), nombre: "", origen: "Equipo técnico", meta: null, tipo: "porcentaje", une: "todas", cond: [], base: [], num: null, den: null });
export function variableNueva(e, clase) {
  const n = e.variables.filter((v) => v.clase === "entero"), base = { id: idDesde("variable", [...e.variables, ...e.indicadores].map((v) => v.id)), nombre: "", clase, pregunta: "", ayuda: "" };
  return clase === "opciones" ? { ...base, opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] } : clase === "entero" ? { ...base, minimo: 0, maximo: 100, unidad: "", tramos: [0] } : { ...base, a: n[0].id, op: "div", b: (n[1] ?? n[0]).id, unidad: "" };
}
/** Cambia el nombre de una variable y todo lo que la usa. */
export function renombrar(e, antes, id) {
  const c = (x) => (x?.v === antes ? { ...x, v: id } : x), n = (x) => (x === antes ? id : x);
  return { ...e, variables: e.variables.map((v) => ({ ...v, id: n(v.id), ...(v.si && { si: c(v.si) }), ...(v.clase === "calculada" && { a: n(v.a), b: n(v.b) }) })), indicadores: e.indicadores.map((i) => ({ ...i, cond: i.cond.map(c), base: i.base.map(c), num: n(i.num), den: n(i.den) })) };
}
/** Cambia el nombre en Kobo de una opción y las condiciones que la piden. */
export function renombrarOpcion(e, variable, antes, valor) {
  const c = (x) => (x?.v === variable && x.vals ? { ...x, vals: x.vals.map((y) => (y === antes ? valor : y)) } : x);
  return { ...e, variables: e.variables.map((v) => (v.si ? { ...v, si: c(v.si) } : v)), indicadores: e.indicadores.map((i) => ({ ...i, cond: i.cond.map(c), base: i.base.map(c) })) };
}
