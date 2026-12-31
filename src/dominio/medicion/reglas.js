// Reglas de coherencia entre dos respuestas del mismo registro. Funciones puras.
//
// estudio.reglas = [{ id, tipo: "comparar", a: variable, op, b: variable, mensaje } | { id, tipo: "implica", si: condición, debe: condición, mensaje }]
// estudio.mantenidos = { [clave]: { autor, fecha, motivo } }   contradicciones que una persona revisó y dejó como estaban
//
// La misma regla va en el formulario, donde impide seguir, y se comprueba en cada registro que llega de otra fuente.
// En un porcentaje de un total, la app añade sola la regla de que la parte no pase del total. No se guarda en el estudio.
// Dos respuestas que se contradicen quedan por revisar: no se sabe cuál vale. Si falta una, la regla no dice nada.
import { idDesde, limpio } from "../util.js";
import { completa, conOpciones, enFormulario, esFecha, esTiempo, nombreVariable, respuesta, variableDe } from "./estandar.js";
import { avisoDe } from "./avisos.js";
import { listaSegun } from "./listas.js";
import { cumple, valorDe } from "./evaluar.js";

export const COMPARA = { "<=": "menor o igual que", ">=": "mayor o igual que", "=": "igual a", "<": "menor que", ">": "mayor que" };
export const COMPARA_FECHAS = { "<=": "anterior o igual a", ">=": "posterior o igual a", "=": "igual a", "<": "anterior a", ">": "posterior a" };
const compara = { "<=": (x, y) => x <= y, ">=": (x, y) => x >= y, "=": (x, y) => x === y, "<": (x, y) => x < y, ">": (x, y) => x > y };

export const reglasDe = (e) => e.reglas ?? [];
/** Las dos variables de una regla, en el orden en que se leen. */
export const enRegla = (r) => (r.tipo === "comparar" || r.tipo === "pertenece" ? [r.a, r.b] : [r.si?.v, r.debe?.v]);
/** Qué le falta a una regla, o "". */
export function faltaEnRegla(e, r) {
  const [a, b] = enRegla(r).map((id) => variableDe(e, id));
  if (!a || !b) return "Falta una variable";
  if (r.tipo === "comparar" && esFecha(a) !== esFecha(b)) return "Una fecha se compara con otra fecha";
  if (a === b) return "Nombra dos veces la misma variable";
  return r.tipo === "implica" && !(completa(r.si) && completa(r.debe)) ? "Falta una respuesta" : "";
}
const MENOR = new Set(["<=", "<", "="]), MAYOR = new Set([">=", ">", "="]);
/** La parte no pasa de su total, por cada porcentaje de un total. Si alguien ya creó una regla que lo asegura, vale esa. */
function deParte(e) {
  const out = new Map();
  for (const i of e.indicadores ?? []) {
    if (i.tipo !== "razon" || !i.pct || !i.num || !i.den || i.num === i.den) continue;
    const hay = reglasDe(e).some((r) => r.tipo === "comparar" && ((r.a === i.num && r.b === i.den && MENOR.has(r.op)) || (r.a === i.den && r.b === i.num && MAYOR.has(r.op))));
    if (!hay) out.set(`${i.num}|${i.den}`, { id: `parte_${i.num}_${i.den}`, tipo: "comparar", a: i.num, op: "<=", b: i.den, mensaje: "", dePorcentaje: true });
  }
  return [...out.values()];
}
/** La primera de dos fechas no es posterior a la segunda, por cada cálculo del tiempo entre las dos. */
const deFechas = (e) => [...new Map(e.variables.filter((v) => esTiempo(v) && [v.a, v.b].every((x) => esFecha(variableDe(e, x))) && v.a !== v.b && !reglasDe(e).some((r) => r.tipo === "comparar" && ((r.a === v.a && r.b === v.b && MENOR.has(r.op)) || (r.a === v.b && r.b === v.a && MAYOR.has(r.op))))).map((v) => [`${v.a}|${v.b}`, { id: `orden_${v.a}_${v.b}`, tipo: "comparar", a: v.a, op: "<=", b: v.b, mensaje: "", deFechas: true }])).values()];
/** Una opción de una lista que depende de otra respuesta debe ser de esa otra. En el formulario lo asegura la lista. */
const deLista = (e) => e.variables.filter((v) => listaSegun(e, v)).map((v) => ({ id: `lista_${v.id}`, tipo: "pertenece", a: v.segun, b: v.id, mensaje: "" }));
/** Las reglas de un porcentaje de un total que la app añade y que rigen. */
export const reglasDePorcentaje = (e) => vigentes(e).filter((r) => r.dePorcentaje);
/** Las que añade un cálculo del tiempo entre dos fechas. */
export const reglasDeFechas = (e) => vigentes(e).filter((r) => r.deFechas);
/** Reglas que rigen: completas y con sus dos preguntas en el formulario. */
export function vigentes(e) {
  const propias = [...deParte(e), ...deFechas(e), ...deLista(e)];
  if (!reglasDe(e).length && !propias.length) return [];
  const dentro = new Set(enFormulario(e).filter((v) => v.clase !== "calculada" && !v.resume).map((v) => v.id));
  return [...reglasDe(e), ...propias].filter((r) => !faltaEnRegla(e, r) && enRegla(r).every((id) => dentro.has(id)));
}
/** La regla en una oración, sin punto final. */
export function reglaEnTexto(e, r) {
  const n = (id) => `"${nombreVariable(variableDe(e, id))}"`, pide = (c) => (conOpciones(variableDe(e, c.v)) ? respuesta(e, c, true) : respuesta(e, c));
  if (r.tipo === "pertenece") return `${n(r.b)} debe corresponder a ${n(r.a)}`;
  return r.tipo === "comparar" ? `${n(r.a)} debe ser ${esFecha(variableDe(e, r.a)) ? COMPARA_FECHAS[r.op] : COMPARA[r.op]} ${n(r.b)}` : `Si ${n(r.si.v)} es ${pide(r.si)}, ${n(r.debe.v)} debe ser ${pide(r.debe)}`;
}
export const mensajeDe = (e, r) => (r.dePorcentaje ? avisoDe(e, "parte", { parte: `"${nombreVariable(variableDe(e, r.a))}"`, total: `"${nombreVariable(variableDe(e, r.b))}"` }) : r.deFechas ? avisoDe(e, "orden", { antes: `"${nombreVariable(variableDe(e, r.a))}"`, después: `"${nombreVariable(variableDe(e, r.b))}"` }) : "") || limpio(r.mensaje) || `${reglaEnTexto(e, r)}.`;

/** true, false, o null si falta una de las dos respuestas o no correspondía hacerla. */
export function coherente(e, r, regla) {
  const [x, y] = enRegla(regla).map((id) => valorDe(e, r, id));
  if (x.estado !== "dato" || y.estado !== "dato") return null;
  if (regla.tipo === "pertenece") return variableDe(e, regla.b).opciones.filter((o) => String(y.x).split(" ").includes(o.valor)).every((o) => !o.de || o.de === x.x);
  return regla.tipo === "comparar" ? compara[regla.op](x.x, y.x) : !cumple(e, r, regla.si) || cumple(e, r, regla.debe);
}
/** Contradicciones de un registro: [{ clave, regla, decision }]. La clave lleva los dos valores: si uno cambia, se revisa de nuevo. */
export const contradicciones = (e, r, reglas) => reglas.filter((x) => coherente(e, r, x) === false).map((regla) => { const clave = [regla.id, r.id, ...enRegla(regla).map((id) => r.valores[id])].join("|"); return { clave, regla, decision: e.mantenidos?.[clave] ?? null }; });

export const reglaNueva = (e, tipo) => ({ id: idDesde("regla 1", reglasDe(e).map((r) => r.id)), tipo, mensaje: "", ...(tipo === "comparar" ? { a: null, op: "<=", b: null } : { si: null, debe: null }) });
