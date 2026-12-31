// Un indicador a partir de una pregunta: qué se puede calcular con ella y la definición que resulta. Funciones puras.
import { limpio } from "../util.js";
import { condicionNueva, indicadorNuevo } from "./editar.js";
import { conOpciones, conTipo, contables, esFecha, esNumero, faltaEn, nombreVariable, variableDe } from "./estandar.js";
import { nombrePropuesto } from "./proponer-texto.js";
import { cantidadDe, conRespuestas } from "./sin-uso.js";

/** Los registros completos, sin mirar ninguna pregunta. */
export const TODOS = "";
/** Preguntas y cálculos con los que se puede definir un indicador. El código y las fechas no se cuentan ni se promedian. */
export const calculables = (e) => e.variables.filter((v) => v.clase !== "codigo" && !esFecha(v) && (conOpciones(v) || esNumero(v)));

/** Las cuentas que admite una pregunta, la más usada primero. */
export function cuentasPara(e, id) {
  const varios = limpio(e.varios) || "registros", uno = limpio(e.uno) || "registro";
  if (id === TODOS) return [{ id: "registros", nombre: `Número de ${varios}`, detalle: `Cada ${uno} cuenta una vez` }, ...contables(e).map((x) => ({ id: `sin:${x.id}`, nombre: `Número de ${x.nombre}`, detalle: x.detalle }))];
  const v = variableDe(e, id); if (!v) return [];
  if (conOpciones(v)) return [{ id: "porcentaje", nombre: "Porcentaje", detalle: `Del total de ${varios} con dato, la parte con ciertas respuestas` }, { id: "conteo", nombre: "Número", detalle: `Cantidad de ${varios} con ciertas respuestas` }];
  return [{ id: "promedio", nombre: "Promedio", detalle: `Valor medio por ${uno}` }, { id: "suma", nombre: "Suma", detalle: "Total de todos los registros" }, { id: "mediana", nombre: "Mediana", detalle: "Valor del medio, menos sensible a casos extremos" },
    { id: "porcentaje", nombre: "Porcentaje según un límite", detalle: `Parte de ${varios} con ese número o más, o con ese o menos` },
    ...(e.variables.some((x) => x.id !== id && esNumero(x)) ? [{ id: "parte", nombre: "Porcentaje de otro total", detalle: "Esta cantidad entre otra, en porcentaje" }, { id: "razon", nombre: "Total por cada unidad de otro", detalle: "Esta cantidad entre otra, como kilos por hectárea" }] : [])];
}

/** El indicador que resulta de lo elegido. @param x { v, cuenta, vals, op, n, den, nombre, meta, sentido }. Con algo sin elegir, faltaEn(e, indicador) dice qué. */
export function indicadorCon(e, { v: id = TODOS, cuenta, vals = [], op = ">=", n = null, den = null, nombre = "", meta = null, sentido }) {
  const base = { ...conTipo(indicadorNuevo(e), id === TODOS ? "conteo" : cuenta), meta, ...(sentido && { sentido }) }, v = variableDe(e, id);
  const i = id === TODOS ? { ...base, ...(cuenta?.startsWith("sin:") && { distintos: cuenta.slice(4) }) }
    : cuenta === "porcentaje" || cuenta === "conteo" ? { ...base, cond: [{ ...condicionNueva(v), ...(conOpciones(v) ? { vals } : { op, n }) }] }
      : { ...base, num: id, ...((cuenta === "parte" || cuenta === "razon") && { den }) };
  return { ...i, nombre: limpio(nombre) || nombreDe(e, i, v) };
}

/** Nombre que sale de lo elegido. Vacío mientras falte algo. */
function nombreDe(e, i, v) {
  if (faltaEn(e, i)) return "";
  if (i.distintos) return `Número de ${contables(e).find((x) => x.id === i.distintos)?.nombre ?? ""}`;
  if (v && conOpciones(v)) { const t = conRespuestas(e, v, i.cond[0].vals); return i.tipo === "conteo" ? `Número de ${t.replace(/^\p{Lu}(?=\p{Ll})/u, (l) => l.toLowerCase())}` : t; }
  return nombrePropuesto(e, i) || (v && i.num ? `${{ promedio: i.mediana ? "Mediana de" : "Promedio de", suma: "Total de" }[i.tipo] ?? "Relación con"} ${cantidadDe(nombreVariable(v))}` : "");
}
