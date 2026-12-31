// Reglas de coherencia entre dos respuestas del mismo registro. Funciones puras.
//
// estudio.reglas = [{ id, tipo: "comparar", a: variable, op, b: variable, mensaje } | { id, tipo: "implica", si: condición, debe: condición, mensaje }]
// estudio.mantenidos = { [clave]: { autor, fecha, motivo } }   contradicciones que una persona revisó y dejó como estaban
//
// La misma regla va en el formulario, donde impide seguir, y se comprueba en cada registro que llega de otra fuente.
// Dos respuestas que se contradicen quedan por revisar: no se sabe cuál vale. Si falta una, la regla no dice nada.
import { idDesde, limpio } from "../util.js";
import { completa, conOpciones, enFormulario, nombreVariable, respuesta, variableDe } from "./estandar.js";
import { cumple, valorDe } from "./evaluar.js";

export const COMPARA = { "<=": "menor o igual que", ">=": "mayor o igual que", "=": "igual a", "<": "menor que", ">": "mayor que" };
const compara = { "<=": (x, y) => x <= y, ">=": (x, y) => x >= y, "=": (x, y) => x === y, "<": (x, y) => x < y, ">": (x, y) => x > y };

export const reglasDe = (e) => e.reglas ?? [];
/** Las dos variables de una regla, en el orden en que se leen. */
export const enRegla = (r) => (r.tipo === "comparar" ? [r.a, r.b] : [r.si?.v, r.debe?.v]);
/** Qué le falta a una regla, o "". */
export function faltaEnRegla(e, r) {
  const [a, b] = enRegla(r).map((id) => variableDe(e, id));
  if (!a || !b) return "Falta una variable";
  if (a === b) return "Nombra dos veces la misma variable";
  return r.tipo === "implica" && !(completa(r.si) && completa(r.debe)) ? "Falta una respuesta" : "";
}
/** Reglas que rigen: completas y con sus dos preguntas en el formulario. */
export function vigentes(e) {
  if (!reglasDe(e).length) return [];
  const dentro = new Set(enFormulario(e).filter((v) => v.clase !== "calculada" && !v.resume).map((v) => v.id));
  return reglasDe(e).filter((r) => !faltaEnRegla(e, r) && enRegla(r).every((id) => dentro.has(id)));
}
/** La regla en una oración, sin punto final. */
export function reglaEnTexto(e, r) {
  const n = (id) => `"${nombreVariable(variableDe(e, id))}"`, pide = (c) => (conOpciones(variableDe(e, c.v)) ? respuesta(e, c, true) : respuesta(e, c));
  return r.tipo === "comparar" ? `${n(r.a)} debe ser ${COMPARA[r.op]} ${n(r.b)}` : `Si ${n(r.si.v)} es ${pide(r.si)}, ${n(r.debe.v)} debe ser ${pide(r.debe)}`;
}
export const mensajeDe = (e, r) => limpio(r.mensaje) || `${reglaEnTexto(e, r)}.`;

/** true, false, o null si falta una de las dos respuestas o no correspondía hacerla. */
export function coherente(e, r, regla) {
  const [x, y] = enRegla(regla).map((id) => valorDe(e, r, id));
  if (x.estado !== "dato" || y.estado !== "dato") return null;
  return regla.tipo === "comparar" ? compara[regla.op](x.x, y.x) : !cumple(e, r, regla.si) || cumple(e, r, regla.debe);
}
/** Contradicciones de un registro: [{ clave, regla, decision }]. La clave lleva los dos valores: si uno cambia, se revisa de nuevo. */
export const contradicciones = (e, r, reglas) => reglas.filter((x) => coherente(e, r, x) === false).map((regla) => { const clave = [regla.id, r.id, ...enRegla(regla).map((id) => r.valores[id])].join("|"); return { clave, regla, decision: e.mantenidos?.[clave] ?? null }; });

export const reglaNueva = (e, tipo) => ({ id: idDesde("regla 1", reglasDe(e).map((r) => r.id)), tipo, mensaje: "", ...(tipo === "comparar" ? { a: null, op: "<=", b: null } : { si: null, debe: null }) });
