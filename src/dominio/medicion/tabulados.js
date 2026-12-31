// Tabulados: cómo se reparten las respuestas de cada pregunta, en el total y por cada cruce. Funciones puras.
//
// Entran todas las variables del estándar que usa el estudio, no solo las de un indicador. Cuentan los registros no apartados.
// El porcentaje es sobre los registros con dato en esa pregunta. Un dato que falta se cuenta aparte y no vale cero.
import { enFormulario, enunciado, identificacion, nombreMedicion, nombreVariable, periodoDe } from "./estandar.js";
import { valorDe } from "./evaluar.js";
import { categoriasDe, crucesDe, deMedicion } from "./indicador.js";
import { categoria } from "./ordenar.js";

const mediana = (l) => { const o = [...l].sort((a, b) => a - b), k = Math.floor(o.length / 2); return o.length % 2 ? o[k] : (o[k - 1] + o[k]) / 2; };
export const RESUMEN_NUMERO = [["Promedio", (l) => l.reduce((s, x) => s + x, 0) / l.length], ["Mediana", mediana], ["Mínimo", (l) => l.reduce((a, b) => Math.min(a, b))], ["Máximo", (l) => l.reduce((a, b) => Math.max(a, b))]];

/**
 * @returns null si la medición no tiene registros. Si no: { medicion, fecha, registros, columnas: [{ cruce, nombre, n }], preguntas: [{ id, nombre, pregunta, clase, unidad, base: [n por columna],
 *   filas: [{ nombre, casos: [n o null], valores: [porcentaje o número, null sin base] }], sinDato, noCorresponde }], sinPreguntar: [nombre] }
 */
export function tabular(e, orden, m) {
  const todos = deMedicion(orden, m).filter((r) => !r.apartado); if (!todos.length) return null;
  const columnas = [{ cruce: "", nombre: "Total", de: todos }, ...crucesDe(e).flatMap((c) => { const de = new Map(categoriasDe(e, c.id).map((n) => [n, []])); for (const r of todos) de.get(categoria(e, r, c.id))?.push(r); return [...de].map(([nombre, l]) => ({ cruce: c.nombre, nombre, de: l })); })].filter((c) => c.de.length);
  const id = identificacion(e), preguntas = [], sinPreguntar = [];
  for (const v of enFormulario(e)) {
    if (v === id || !(v.opciones || ["entero", "decimal", "calculada"].includes(v.clase))) continue;
    const leido = new Map(todos.map((r) => [r, valorDe(e, r, v.id)])), con = columnas.map((c) => c.de.map((r) => leido.get(r)).filter((d) => d.estado === "dato").map((d) => d.x)), base = con.map((l) => l.length);
    if (!base[0]) { sinPreguntar.push(nombreVariable(v)); continue; }
    const cuenta = (o) => con.map((l) => l.filter((x) => (v.clase === "multiple" ? String(x).split(" ").includes(o.valor) : x === o.valor)).length), estados = [...leido.values()];
    preguntas.push({ id: v.id, nombre: nombreVariable(v), pregunta: v.clase === "calculada" ? "Se calcula" : enunciado(e, v), clase: v.opciones ? (v.clase === "multiple" ? "varias" : "una") : "numero", unidad: v.opciones ? "" : v.unidad ?? "", base,
      filas: v.opciones ? v.opciones.map((o) => { const casos = cuenta(o); return { nombre: o.rotulo, casos, valores: casos.map((n, k) => (base[k] ? (n / base[k]) * 100 : null)) }; })
        : RESUMEN_NUMERO.map(([nombre, f]) => ({ nombre, casos: base.map(() => null), valores: con.map((l) => (l.length ? f(l) : null)) })),
      sinDato: estados.filter((d) => d.estado === "falta").length, noCorresponde: estados.filter((d) => d.estado === "no").length });
  }
  return { medicion: nombreMedicion(m), fecha: periodoDe(e, m), registros: todos.length, columnas: columnas.map((c) => ({ cruce: c.cruce, nombre: c.nombre, n: c.de.length })), preguntas, sinPreguntar };
}
