// Formulario de Kobo (XLSForm) que resulta del estándar. Solo entran las variables que usa un indicador, un cruce o la identificación.
import { idDesde, limpio } from "../util.js";
import { enFormulario, faltaEn, nombreIndicador, nombreVariable, patronCodigo, reglaDe, variableDe } from "./estandar.js";

const S = (id) => `\${${id}}`;
const o = (a) => (a.length > 1 ? `(${a.join(" or ")})` : a[0]);
const OP = { div: "div", por: "*", mas: "+", menos: "-" };
const eligio = (id, vals) => o(vals.map((x) => `${S(id)} = '${x}'`));
const cumpleX = (e, c) => (variableDe(e, c.v).clase === "opciones" ? eligio(c.v, c.vals) : `(${S(c.v)} != '' and ${S(c.v)} ${c.op} ${c.n})`);
/** Expresión que es cierta si la pregunta no correspondía. "" si siempre se hace. */
function noCorresponde(e, id) {
  const v = variableDe(e, id);
  if (v.clase === "calculada") return [...new Set([noCorresponde(e, v.a), noCorresponde(e, v.b)])].filter(Boolean).join(" or ");
  if (!v.si?.vals.length) return "";
  return [`(${S(v.si.v)} != '' and not(${eligio(v.si.v, v.si.vals)}))`, noCorresponde(e, v.si.v)].filter(Boolean).join(" or ");
}
const noCumpleX = (e, c) => o([`(${S(c.v)} != '' and not(${cumpleX(e, c)}))`, noCorresponde(e, c.v)].filter(Boolean));
/** 1 si cumple, 0 si no, vacío si falta el dato. */
function juntaX(e, conds, une) {
  const si = conds.map((c) => cumpleX(e, c)), no = conds.map((c) => noCumpleX(e, c));
  return une === "alguna" ? `if(${si.join(" or ")}, 1, if(${no.join(" and ")}, 0, ''))` : `if(${no.join(" or ")}, 0, if(${si.join(" and ")}, 1, ''))`;
}

/** Filas "calculate" de un indicador: su valor en cada registro y, si no usa todos los registros, si entra a la cuenta. */
export function calculosDe(e, i) {
  if (faltaEn(e, i)) return [];
  const filas = [];
  if (i.base.length) filas.push({ nombre: `${i.id}_base`, rotulo: `${nombreIndicador(i)}: entra a la cuenta`, expresion: juntaX(e, i.base, "todas") });
  if (i.tipo === "porcentaje") filas.push({ nombre: i.id, rotulo: nombreIndicador(i), expresion: juntaX(e, i.cond, i.une) });
  return filas;
}

/** Hojas survey, choices y settings. */
export function xlsform(e, version) {
  const survey = [["type", "name", "label", "hint", "required", "relevant", "constraint", "constraint_message", "calculation"]], choices = [["list_name", "name", "label"]];
  for (const v of enFormulario(e)) {
    const rel = v.si?.vals.length ? eligio(v.si.v, v.si.vals).replace(/^\((.*)\)$/, "$1") : "", comun = [v.id, limpio(v.pregunta), limpio(v.ayuda)];
    if (v.clase === "opciones") {
      survey.push([`select_one ${v.id}_op`, ...comun, "", rel, "", "", ""]);
      for (const x of v.opciones) choices.push([`${v.id}_op`, x.valor, limpio(x.rotulo)]);
    } else if (v.clase === "entero") survey.push(["integer", ...comun, "", rel, `. >= ${v.minimo} and . <= ${v.maximo}`, `Escribe un número entero de ${v.minimo} a ${v.maximo}.`, ""]);
    else if (v.clase === "codigo") survey.push(["text", ...comun, "yes", "", v.cifras ? `regex(., '${patronCodigo(v)}')` : "", v.cifras ? `Formato: ${reglaDe(v)}.` : "", ""]);
    else survey.push(["calculate", v.id, nombreVariable(v), "", "", "", "", "", `if(${S(v.a)} != '' and ${S(v.b)} != ''${v.op === "div" ? ` and ${S(v.b)} != 0` : ""}, ${S(v.a)} ${OP[v.op]} ${S(v.b)}, '')`]);
  }
  for (const i of e.indicadores) for (const c of calculosDe(e, i)) survey.push(["calculate", c.nombre, limpio(c.rotulo), "", "", "", "", "", c.expresion]);
  return [
    { nombre: "survey", filas: survey, anchos: [26, 22, 44, 44, 10, 34, 30, 40, 70] },
    { nombre: "choices", filas: choices, anchos: [24, 20, 28] },
    { nombre: "settings", filas: [["form_title", "form_id", "version"], [limpio(e.nombre), idDesde(e.nombre), version]], anchos: [40, 32, 16] },
  ];
}
