// Tabulados: cómo se reparten las respuestas de cada pregunta, en el total y por cada cruce. Funciones puras.
//
// Entran todas las variables del estándar que usa el estudio, no solo las de un indicador. Cuentan los registros no apartados.
// El porcentaje es sobre los registros con dato en esa pregunta. Si las cifras usan pesos de muestreo, los porcentajes, el promedio y la mediana también. Los casos y la base se cuentan sin peso. Un dato que falta se cuenta aparte y no vale cero.
import { enFormulario, enunciado, esPct, identificacion, nombreIndicador, unidadDe, nombreMedicion, nombreVariable, periodoDe } from "./estandar.js";
import { completos, valorDe } from "./evaluar.js";
import { categoriasDe, contar, crucesDe, deMedicion } from "./indicador.js";
import { categoria } from "./ordenar.js";
import { medianaPonderada, pesador, ponderada } from "./pesos.js";
import { fecha } from "../../textos/formatos.js";

const mediana = (l) => { const o = [...l].sort((a, b) => a - b), k = Math.floor(o.length / 2); return o.length % 2 ? o[k] : (o[k - 1] + o[k]) / 2; };
// De una fecha, que se guarda como número de días, solo interesan la primera y la última
export const diaEnTexto = (n) => fecha(new Date((n - 25569) * 864e5).toISOString().slice(0, 10));
const RESUMEN_FECHA = [["Primera fecha", (l) => diaEnTexto(l.reduce((a, b) => Math.min(a, b)))], ["Última fecha", (l) => diaEnTexto(l.reduce((a, b) => Math.max(a, b)))]];
export const RESUMEN_NUMERO = [["Promedio", (l) => l.reduce((s, x) => s + x, 0) / l.length, (l) => { const t = l.reduce((s, x) => s + x[1], 0); return t ? l.reduce((s, x) => s + x[0] * x[1], 0) / t : null; }], ["Mediana", mediana, medianaPonderada], ["Mínimo", (l) => l.reduce((a, b) => Math.min(a, b))], ["Máximo", (l) => l.reduce((a, b) => Math.max(a, b))]];

/** Pares de cruces que se pueden combinar: [{ id, nombre, de: [cruce, cruce] }]. Cada categoría del primero se parte con las del segundo. */
export const paresDe = (e) => crucesDe(e).flatMap((a, k, l) => l.slice(k + 1).map((b) => ({ id: `${a.id}+${b.id}`, nombre: `${a.nombre} y ${b.nombre.toLowerCase()}`, de: [a, b] })));
const CIFRA = { conteo: "Conteo", suma: "Suma", promedio: "Promedio", razon: "Razón" };
/** Cada indicador completo como una pregunta más, con su cifra en las mismas columnas. casos: los que cumplen, si es un porcentaje de registros. */
const deIndicadores = (e, columnas) => completos(e).map((i) => {
  const l = columnas.map((c) => contar(e, c.de, i)), pct = esPct(i), [t] = l;
  return { id: `indicador:${i.id}`, nombre: nombreIndicador(i), pregunta: "Indicador", clase: pct ? "una" : "numero", unidad: pct ? "" : unidadDe(e, i) ?? "", base: l.map((x) => x.conDato), filas: [{ nombre: pct ? "Cifra" : i.mediana ? "Mediana" : CIFRA[i.tipo], casos: l.map((x) => (i.tipo === "porcentaje" && x.si !== undefined ? x.si : null)), valores: l.map((x) => (x.conDato ? x.cifra : null)) }], sinDato: t.pendientes, noCorresponde: columnas[0].de.length - t.total };
}).filter((q) => q.base[0]);

/**
 * @param par uno de paresDe(), para añadir sus columnas
 * @returns null si la medición no tiene registros. Si no: { medicion, fecha, registros, columnas: [{ cruce, nombre, n }], preguntas: [{ id, nombre, pregunta, clase, unidad, base: [n por columna],
 *   filas: [{ nombre, casos: [n o null], valores: [porcentaje o número, null sin base] }], sinDato, noCorresponde }], sinPreguntar: [nombre] }
 */
export function tabular(e, orden, m, par = null) {
  const todos = deMedicion(orden, m).filter((r) => !r.apartado); if (!todos.length) return null;
  const columnas = [{ cruce: "", nombre: "Total", de: todos }, ...crucesDe(e).flatMap((c) => { const de = new Map(categoriasDe(e, c.id).map((n) => [n, []])); for (const r of todos) de.get(categoria(e, r, c.id))?.push(r); return [...de].map(([nombre, l]) => ({ cruce: c.nombre, nombre, de: l })); }), ...(par ? categoriasDe(e, par.de[0].id).flatMap((x) => categoriasDe(e, par.de[1].id).map((y) => ({ cruce: par.nombre, nombre: `${x}, ${y}`, de: todos.filter((r) => categoria(e, r, par.de[0].id) === x && categoria(e, r, par.de[1].id) === y) }))) : [])].filter((c) => c.de.length);
  const peso = pesador(e), pesada = ponderada(e, m), id = identificacion(e), preguntas = [], sinPreguntar = [];
  for (const v of enFormulario(e)) {
    if (v === id || !(v.opciones || ["entero", "calculada"].includes(v.clase))) continue;
    const leido = new Map(todos.map((r) => [r, valorDe(e, r, v.id)])), con = columnas.map((c) => c.de.map((r) => leido.get(r)).filter((d) => d.estado === "dato").map((d) => d.x)), base = con.map((l) => l.length), pesan = pesada && columnas.map((c) => c.de.map((r) => [leido.get(r), peso(r)]).filter(([d, w]) => d.estado === "dato" && w !== null).map(([d, w]) => [d.x, w])), parte = (k, da) => { const l = pesan[k], t = l.reduce((s, x) => s + x[1], 0); return t ? (l.reduce((s, x) => s + (da(x[0]) ? x[1] : 0), 0) / t) * 100 : null; };
    if (!base[0]) { sinPreguntar.push(nombreVariable(v)); continue; }
    const da = (o) => (x) => (v.clase === "multiple" ? String(x).split(" ").includes(o.valor) : x === o.valor), cuenta = (o) => con.map((l) => l.filter(da(o)).length), estados = [...leido.values()];
    preguntas.push({ id: v.id, nombre: nombreVariable(v), pregunta: v.clase === "calculada" ? "Se calcula" : enunciado(e, v), clase: v.opciones ? (v.clase === "multiple" ? "varias" : "una") : "numero", unidad: v.opciones ? "" : v.unidad ?? "", base,
      filas: v.opciones ? v.opciones.map((o) => { const casos = cuenta(o); return { nombre: o.rotulo, casos, valores: casos.map((n, k) => (!base[k] ? null : pesada ? parte(k, da(o)) : (n / base[k]) * 100)) }; })
        : (v.fecha ? RESUMEN_FECHA : RESUMEN_NUMERO).map(([nombre, f, g]) => ({ nombre, casos: base.map(() => null), valores: con.map((l, k) => (!l.length ? null : pesada && g ? g(pesan[k]) : f(l))) })),
      sinDato: estados.filter((d) => d.estado === "falta").length, noCorresponde: estados.filter((d) => d.estado === "no").length });
  }
  return { medicion: nombreMedicion(m), fecha: periodoDe(e, m), registros: todos.length, ...(pesada && { pesada }), columnas: columnas.map((c) => ({ cruce: c.cruce, nombre: c.nombre, n: c.de.length })), indicadores: deIndicadores(e, columnas), preguntas, sinPreguntar };
}
