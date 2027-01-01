// Un indicador a partir de una pregunta: qué se puede calcular con ella y la definición que resulta. Funciones puras.
import { limpio } from "../util.js";
import { condicionNueva, indicadorNuevo, variableNueva } from "./editar.js";
import { condicionesDe, conOpciones, conTipo, contables, esFecha, esNumero, esTotal, faltaEn, nombreVariable, variableDe } from "./estandar.js";
import { conPuntos, limitesPuntos } from "./puntos.js";
import { idDesde } from "../util.js";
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
  if (conOpciones(v)) return [{ id: "porcentaje", nombre: "Porcentaje", detalle: `Del total de ${varios} con dato, la parte con ciertas respuestas` }, { id: "conteo", nombre: "Número", detalle: `Cantidad de ${varios} con ciertas respuestas` }, ...(conPuntos(v) ? [{ id: "puntos", nombre: "Promedio de puntos", detalle: `De ${limitesPuntos(v).join(" a ")} por ${uno}, según la respuesta` }] : [])];
  return [{ id: "promedio", nombre: "Promedio", detalle: `Valor medio por ${uno}` }, { id: "suma", nombre: "Suma", detalle: "Total de todos los registros" }, { id: "mediana", nombre: "Mediana", detalle: "Valor del medio, menos sensible a casos extremos" },
    { id: "porcentaje", nombre: "Porcentaje según un límite", detalle: `Parte de ${varios} con ese número o más, o con ese o menos` },
    ...(e.variables.some((x) => x.id !== id && esNumero(x)) ? [{ id: "parte", nombre: "Porcentaje de otro total", detalle: "Esta cantidad entre otra, en porcentaje" }, { id: "razon", nombre: "Total por cada unidad de otro", detalle: "Esta cantidad entre otra, como kilos por hectárea" }] : [])];
}

/** Las respuestas más altas de una escala: las que pasan del punto medio. Vacío si no tiene puntos. */
export function respuestasAltas(v) {
  if (!conPuntos(v) || v.clase !== "opciones") return []; const [a, b] = limitesPuntos(v);
  return v.opciones.filter((o) => !o.sinDato && o.puntos > (a + b) / 2).map((o) => o.valor);
}
/** Con nombre corto va seguido; el texto de la pregunta, entre comillas. */
const citada = (v) => (limpio(v.nombre) ? cantidadDe(nombreVariable(v)) : `"${nombreVariable(v)}"`);
/** El promedio de una escala usa los puntos de cada respuesta, que salen de un cálculo. Si ya hay uno igual, se usa ese. Uno con condición, propia o de su sección, dejaría fuera respuestas. @returns { e, calculo } el estudio con el cálculo, y su id, o null si no hace falta */
export function conPuntaje(e, { v: id, cuenta }) {
  if (cuenta !== "puntos") return { e, calculo: null };
  const ya = e.variables.find((x) => esTotal(x) && x.suman.length === 1 && x.suman[0] === id && !x.pesos && !condicionesDe(e, x).length); if (ya) return { e, calculo: ya.id };
  const nueva = { ...variableNueva(e, "total"), id: idDesde(`puntos ${id}`, [...e.variables, ...e.indicadores].map((x) => x.id)), nombre: `Puntos de ${citada(variableDe(e, id))}`, suman: [id], unidad: "puntos" };
  return { e: { ...e, variables: [...e.variables, nueva] }, calculo: nueva.id };
}

/** El indicador que resulta de lo elegido. @param x { v, cuenta, vals, op, n, den, nombre, meta, sentido }. Con algo sin elegir, faltaEn(e, indicador) dice qué. calculo: el de conPuntaje, con el estudio que lo lleva. */
export function indicadorCon(e, { v: id = TODOS, cuenta, vals = [], op = ">=", n = null, den = null, nombre = "", meta = null, sentido, calculo = null }) {
  const base = { ...conTipo(indicadorNuevo(e), id === TODOS ? "conteo" : cuenta === "puntos" ? "promedio" : cuenta), meta, ...(sentido && { sentido }) }, v = variableDe(e, id);
  const i = id === TODOS ? { ...base, ...(cuenta?.startsWith("sin:") && { distintos: cuenta.slice(4) }) }
    : cuenta === "porcentaje" || cuenta === "conteo" ? { ...base, cond: [{ ...condicionNueva(v), ...(conOpciones(v) ? { vals } : { op, n }) }] }
      : { ...base, num: cuenta === "puntos" ? calculo : id, ...((cuenta === "parte" || cuenta === "razon") && { den }) };
  return { ...i, nombre: limpio(nombre) || nombreDe(e, i, v, cuenta === "puntos") };
}

/** Nombre que sale de lo elegido. Vacío mientras falte algo. */
function nombreDe(e, i, v, puntos) {
  if (faltaEn(e, i)) return "";
  if (puntos) return `Promedio de ${citada(v)}`;
  if (i.distintos) return `Número de ${contables(e).find((x) => x.id === i.distintos)?.nombre ?? ""}`;
  if (v && conOpciones(v)) { const t = conRespuestas(e, v, i.cond[0].vals); return i.tipo === "conteo" ? `Número de ${t.replace(/^\p{Lu}(?=\p{Ll})/u, (l) => l.toLowerCase())}` : t; }
  return nombrePropuesto(e, i) || (v && i.num ? `${{ promedio: i.mediana ? "Mediana de" : "Promedio de", suma: "Total de" }[i.tipo] ?? "Relación con"} ${cantidadDe(nombreVariable(v))}` : "");
}
