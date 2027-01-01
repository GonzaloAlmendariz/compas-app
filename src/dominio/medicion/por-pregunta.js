// Resultados de cada pregunta, sin necesidad de un indicador: cuántos registros dan cada respuesta, y el promedio si es un número o una escala con puntos. Funciones puras.
import { completos } from "./evaluar.js";
import { enDatos } from "./en-datos.js";
import { evolucionDePregunta, llegadaDe } from "./evolucion.js";
import { crucesDe } from "./indicador.js";
import { categoria } from "./ordenar.js";
import { valorDe } from "./evaluar.js";
import { usos, variableDe } from "./estandar.js";
import { pesador } from "./pesos.js";
import { conPuntos, puntosDe } from "./puntos.js";
import { tabular } from "./tabulados.js";
import { corto } from "../../textos/formatos.js";

/** El rótulo de un tramo de enDatos(): un valor, un rango o un mes. */
export const tramoEnTexto = (r) => (typeof r === "object" ? (r.menos ? `${corto(r.de)} a menos de ${corto(r.a)}` : r.de === r.a ? corto(r.de) : `${corto(r.de)} a ${corto(r.a)}`) : typeof r === "number" ? corto(r) : r || "Sin texto");

/** Preguntas que están en el formulario por sí solas: ningún indicador, cruce ni condición las usa. Sin ningún indicador completo, todas. */
export function preguntasSolas(e) { const u = usos(e, false), todas = !completos(e).length; return e.variables.filter((v) => v.clase !== "codigo" && (todas || (v.conserva && !u.get(v.id).length))); }

/** Promedio de los puntos de unas respuestas. Lo que falta no entra. null si nadie respondió. */
function promedioDePuntos(e, v, registros, peso) {
  let suma = 0, pesan = 0;
  for (const r of registros) { const d = valorDe(e, r, v.id), w = peso(r), p = d.estado === "dato" ? puntosDe(v, d.x) : undefined; if (p === undefined || w === null) continue; suma += p * w; pesan += w; }
  return pesan ? suma / pesan : null;
}

/**
 * @param opciones filtro: { id, nombre } un cruce y una de sus categorías. por: id de un cruce que separa las respuestas. paso: un periodo de PASOS o "" para que lo elija la app, si se quiere también la evolución de cada pregunta
 * @returns null si la medición no tiene registros. Si no: { registros, columnas: [{ nombre, n }], preguntas: [{ v, nombre, pregunta, clase, unidad, base: [n], sinDato, noCorresponde,
 *   filas: [{ nombre, casos, valores }] una por columna, tramos: [{ rotulo, n, pct }] de un número, puntos: { valores: [promedio o null], maximo } | null }] }
 *   La primera columna es el total. La pregunta que separa no se repite: es el título de las columnas.
 */
export function porPregunta(e, orden, m, { filtro = null, por = "", paso = null } = {}) {
  const o = filtro ? { ...orden, registros: orden.registros.filter((r) => categoria(e, r, filtro.id) === filtro.nombre) } : orden, t = tabular(e, o, m); if (!t) return null;
  // Una fecha con todo en un mismo mes no necesita barras: basta la primera y la última
  const enTramos = (l) => (l.length > 1 ? l : []);
  const cruce = crucesDe(e).find((c) => c.id === por), ks = t.columnas.map((c, k) => ({ ...c, k })).filter((c) => !c.cruce || c.cruce === cruce?.nombre), vivos = o.registros.filter((r) => r.medicion === m && !r.apartado), peso = pesador(e), corta = (l) => ks.map((c) => l[c.k]);
  const tiempo = paso !== null && !cruce; return { registros: t.registros, llegada: tiempo ? llegadaDe(e, vivos, paso) : null, columnas: ks.map(({ nombre, n }) => ({ nombre, n })), preguntas: t.preguntas.filter((q) => q.id !== cruce?.id).map((q) => {
    const v = variableDe(e, q.id), escala = v.clase === "opciones" && conPuntos(v);
    return { v, evolucion: tiempo ? evolucionDePregunta(e, vivos, v, paso) : null, nombre: q.nombre, pregunta: q.pregunta, clase: q.clase, unidad: q.unidad, base: corta(q.base), sinDato: q.sinDato, noCorresponde: q.noCorresponde,
      filas: q.filas.map((f) => ({ nombre: f.nombre, casos: corta(f.casos), valores: corta(f.valores) })), tramos: q.clase === "numero" && !t.pesada ? enTramos(enDatos(e, o, m, v).filas) : [],
      puntos: escala ? { valores: ks.map((c) => promedioDePuntos(e, v, c.cruce ? vivos.filter((r) => categoria(e, r, cruce.id) === c.nombre) : vivos, peso)), maximo: Math.max(...v.opciones.filter((x) => !x.sinDato).map((x) => x.puntos)) } : null };
  }), sinPreguntar: t.sinPreguntar };
}
