// Tabulados en Excel: por medición, una hoja con porcentajes y otra con casos. Una fila por respuesta, para filtrar y ordenar.
import { POCOS } from "../dominio/medicion/informe-panorama.js";

const cabeza = (l) => l.map((v) => ({ v, estilo: "cabeza" })), nombreDe = (c) => (c.cruce ? `${c.cruce}: ${c.nombre}` : c.nombre);
/** Primero los indicadores, si el tabulado los trae, y después las preguntas. */
export const deTodo = (T) => [...(T.indicadores ?? []), ...T.preguntas];
/** deFicha: de una evaluación con ficha. filtros: los puestos, en palabras. @param l tabulados de cada medición, de tabular() @param x { estudio, ejemplo, varios } @returns hojas para escribirXlsx */
export function hojasDeTabulados(l, { estudio, ejemplo, varios, filtros, deFicha }) {
  const hoja = (T, casos) => ({
    nombre: `${T.medicion}, ${casos ? "casos" : "porcentajes"}`.slice(0, 31), columnas: 3, horizontal: true, anchos: [24, 44, 24, ...T.columnas.map(() => 13)],
    filas: [cabeza(["Variable", "Pregunta", "Respuesta", ...T.columnas.map(nombreDe)]), ...deTodo(T).filter((q) => !casos || (q.clase !== "numero" && q.filas.some((f) => f.casos[0] !== null))).flatMap((q) => {
      const antes = [{ v: q.nombre, estilo: "texto" }, { v: q.pregunta, estilo: "texto" }];
      return [...q.filas.map((f) => [...antes, { v: f.nombre + (q.clase === "numero" && q.unidad ? `, ${q.unidad}` : ""), estilo: "texto" }, ...(casos ? f.casos : f.valores).map((v) => ({ v, estilo: casos || typeof v === "string" ? "texto" : "decimal" }))]), [...antes.map((c) => ({ ...c, estilo: "fuerte" })), { v: "Base", estilo: "fuerte" }, ...q.base.map((v) => ({ v, estilo: "fuerte" }))]];
    })],
  });
  const faltan = l.flatMap((T) => deTodo(T).map((q) => [q.nombre, T.medicion, T.registros, q.base[0], q.sinDato, q.noCorresponde])), texto = (f) => f.map((v) => ({ v, estilo: "texto" }));
  const notas = [[deFicha ? "Ficha" : "Estudio", estudio], ...(filtros ? [["Filtros", filtros]] : []), ...l.filter((T) => T.fecha).map((T) => [`Fecha, ${T.medicion.toLowerCase()}`, T.fecha]), ["Porcentaje", "Registros que dieron esa respuesta entre los registros con dato en la pregunta."], ...(l.some((T) => T.indicadores?.length) ? [["Indicador", "La cifra con la cuenta de su ficha, en cada columna. Su base son los registros con dato en todo lo que pide."]] : []), ["Base", `Registros con dato en la pregunta. Con menos de ${POCOS}, un solo caso cambia mucho la cifra.`],
    ...(l.some((T) => T.preguntas.some((q) => q.clase === "varias")) ? [["Varias respuestas", "En estas preguntas se elige más de una, así que los porcentajes pueden sumar más de 100."]] : []),
    ["Registros", deFicha ? "Cada evaluación pesa lo mismo. Las respuestas \"No aplica\" y los criterios de otro tipo no están en la base." : `${l.some((T) => T.pesada) ? `Los porcentajes, promedios y medianas usan pesos de muestreo${l.every((T) => T.pesada) ? "" : ` en ${l.filter((T) => T.pesada).map((T) => T.medicion.toLowerCase()).join(" y ")}`}. Los casos y la base se cuentan sin peso.` : "Cada registro pesa lo mismo."} No entran los que se apartaron por repetidos. Los ${varios} sin categoría en un cruce están solo en el total.`],
    ...l.filter((T) => T.sinPreguntar.length).map((T) => [`Sin datos en ${T.medicion.toLowerCase()}`, T.sinPreguntar.join(", ")]), ...(ejemplo ? [["Datos", "Inventados"]] : [])];
  return [...l.flatMap((T) => [hoja(T, false), ...(T.preguntas.some((q) => q.clase !== "numero") ? [hoja(T, true)] : [])]),
    { nombre: "sin dato", horizontal: true, anchos: [30, 16, 13, 13, 24, 20], filas: [cabeza(["Variable", deFicha ? "Periodo" : "Medición", "Registros", "Con dato", "Por revisar o sin dato", "No le corresponde"]), ...faltan.map(texto)] },
    { nombre: "notas", anchos: [28, 100], filas: [cabeza(["Término", "Definición"]), ...notas.map(texto)] }];
}
