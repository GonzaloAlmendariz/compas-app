// Un mismo cambio en varias preguntas. Funciones puras: cada una devuelve el estándar que resulta y cuántas cambiaron.
import { clave, idDesde, limpio } from "../util.js";
import { llevar, llevarJuntas, retirarVariable } from "./editar.js";
import { nombreVariable, variableDe } from "./estandar.js";

/** Las que se pueden elegir: el código no se mueve ni se retira. */
export const elegibles = (e) => e.variables.filter((v) => v.clase !== "codigo");
const con = (e, r) => ({ ...e, variables: r.variables });

/** Con ellas se van los cálculos que dependían de una. @returns { e, n, ademas: nombres de esos cálculos } */
export function retirarVarias(e, ids) {
  const x = ids.reduce((y, id) => (variableDe(y, id) ? retirarVariable(y, id) : y), e), quedan = new Set(x.variables.map((v) => v.id));
  return { e: x, n: ids.length, ademas: e.variables.filter((v) => !quedan.has(v.id) && !ids.includes(v.id)).map(nombreVariable) };
}
/** Las lleva juntas al final de una sección, en el orden del formulario. Si no se puede con todas, una por una. @returns { e, n, motivos } */
export function llevarVarias(e, ids, seccion) {
  let x = e, faltan = e.variables.filter((v) => ids.includes(v.id) && (v.seccion ?? null) !== seccion).map((v) => v.id), n = 0, motivos = []; const juntas = llevarJuntas(e, faltan, seccion); if (!juntas.motivo) return { e: con(e, juntas), n: faltan.length, motivos };
  for (let antes = -1; faltan.length && antes !== faltan.length;) {
    antes = faltan.length; motivos = [];
    faltan = faltan.filter((id) => { if ((variableDe(x, id).seccion ?? null) === seccion) { n++; return false; } const r = llevar(x, id, seccion); if (r.motivo) { motivos.push(r.motivo); return true; } x = con(x, r); n++; return false; });
  }
  return { e: x, n, motivos: [...new Set(motivos)] };
}
/** Añade una respuesta, como "No sabe", a las que tienen opciones y no la traen. sinDato: cuenta como un dato que falta. false: es una respuesta, aunque el estudio las cuente como sin dato. @returns { e, n } */
export function conRespuesta(e, ids, texto, sinDato) {
  const rotulo = limpio(texto), k = clave(rotulo); let n = 0; if (!k) return { e, n };
  const variables = e.variables.map((v) => {
    if (!ids.includes(v.id) || !v.opciones || v.opciones.some((o) => clave(o.rotulo) === k)) return v; n++;
    const o = { valor: idDesde(rotulo, v.opciones.map((y) => y.valor)), rotulo, ...(typeof sinDato === "boolean" && (sinDato || e.noSabe === "sinDato") && { sinDato }), ...(sinDato && v.clase === "multiple" && { sola: true }) };
    return { ...v, opciones: [...v.opciones, o] };
  });
  return { e: { ...e, variables }, n };
}
/** Las conserva en el formulario aunque nada las use, o deja de hacerlo. @returns { e, n } */
export function conservar(e, ids, si) {
  let n = 0; const variables = e.variables.map(({ conserva, ...v }) => { const nuevo = ids.includes(v.id) ? si : Boolean(conserva); if (nuevo !== Boolean(conserva)) n++; return nuevo ? { ...v, conserva: true } : v; });
  return { e: { ...e, variables }, n };
}
/** Marca o quita el cruce de las que tienen una sola respuesta. @returns { e, n } */
export function comoCruce(e, ids, si) {
  let n = 0; const variables = e.variables.map((v) => (ids.includes(v.id) && v.clase === "opciones" && Boolean(v.cruce) !== si ? (n++, { ...v, cruce: si }) : v));
  return { e: { ...e, variables }, n };
}
