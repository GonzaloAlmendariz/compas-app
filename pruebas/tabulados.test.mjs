// Tabulados: cuenta hecha a mano, hojas del archivo y pantalla.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
import { hojasDeTabulados } from "../src/datos/tabulados-xlsx.js";
import { escribirXlsx, leerXlsx } from "../src/datos/xlsx.js";
import { calcular, cruzar, medicionesConDatos } from "../src/dominio/medicion/indicador.js";
import { cambiosDesdeInforme, informe, registrarInforme } from "../src/dominio/medicion/informe.js";
import { laminasDe } from "../src/datos/pptx.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { tabular } from "../src/dominio/medicion/tabulados.js";
import { ESTUDIO_EJEMPLO as E, estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const r1 = (x) => Math.round(x * 10) / 10;
/** Seis talleres: zona A con sí, sí y no; zona B con no y un dato por revisar; uno sin zona, que dice sí. Personas: 2, 4, 9, 1, 3 y vacío. */
function chico() {
  const e = estudioVacio("prueba"), si = [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }]; Object.assign(e, { uno: "taller", varios: "talleres" });
  e.variables = [e.variables[0], { ...e.variables[1], id: "respuesta", nombre: "Extintor", pregunta: "¿Tiene extintor?", clase: "opciones", opciones: si },
    { id: "zona", nombre: "Zona", pregunta: "Zona", clase: "opciones", cruce: true, opciones: [{ valor: "a", rotulo: "A" }, { valor: "b", rotulo: "B" }, { valor: "c", rotulo: "C" }] },
    { id: "riesgos", nombre: "Riesgos", pregunta: "¿Qué riesgos hay?", clase: "multiple", opciones: [{ valor: "fuego", rotulo: "Fuego" }, { valor: "ruido", rotulo: "Ruido" }] },
    { id: "gente", nombre: "Personas", pregunta: "¿Cuántas personas trabajan?", clase: "entero", minimo: 0, maximo: 50, unidad: "personas", tramos: [0] }];
  Object.assign(e.indicadores[0], { nombre: "Talleres seguros", cond: [{ id: "c1", v: "respuesta", vals: ["si"] }, { id: "c2", v: "riesgos", vals: ["fuego"] }, { id: "c3", v: "gente", op: ">=", n: 1 }] });
  const f = [["si", "a", "Fuego; Ruido", "2"], ["si", "a", "Fuego", "4"], ["no", "a", "Ruido", "9"], ["no", "b", "Ruido", "1"], ["quizá", "b", "Fuego", "3"], ["si", "", "Fuego", ""]];
  e.fuentes = [{ id: "f", nombre: "Lista", tipo: "carga", medicion: "base", cargada: "2026-05-04", preguntas: { respuesta: "igual" }, sinOpciones: {}, columnas: Object.fromEntries(["codigo", "respuesta", "zona", "riesgos", "gente"].map((x) => [x, x])), filas: f.map(([respuesta, zona, riesgos, gente], i) => ({ codigo: `0${i + 1}`, respuesta, zona, riesgos, gente })) }];
  return e;
}
test("tabulados: porcentajes, casos y base, en el total y por zona, hechos a mano", () => {
  const e = chico(), T = tabular(e, ordenar(e), "base"), de = (id) => T.preguntas.find((q) => q.id === id), fila = (id, n) => de(id).filas.find((f) => f.nombre === n);
  assert.deepEqual(T.columnas.map((c) => [c.cruce, c.nombre, c.n]), [["", "Total", 6], ["Zona", "A", 3], ["Zona", "B", 2]]); // nadie es de la zona C
  assert.deepEqual(de("respuesta").base, [5, 3, 1]); assert.deepEqual(fila("respuesta", "Sí").casos, [3, 2, 0]); assert.deepEqual(fila("respuesta", "Sí").valores.map(r1), [60, 66.7, 0]); assert.equal(de("respuesta").sinDato, 1);
  assert.deepEqual(fila("riesgos", "Fuego").casos, [4, 2, 1]); assert.deepEqual(fila("riesgos", "Ruido").casos, [3, 2, 1]); assert.deepEqual(fila("riesgos", "Ruido").valores.map(r1), [50, 66.7, 50]);
  assert.deepEqual(de("gente").base, [5, 3, 2]); assert.deepEqual(de("gente").filas.map((f) => [f.nombre, ...f.valores.map(r1)]), [["Promedio", 3.8, 5, 2], ["Mediana", 3, 4, 2], ["Mínimo", 1, 2, 1], ["Máximo", 9, 9, 3]]);
  assert.equal(tabular(e, ordenar(e), "cierre"), null); assert.ok(!T.preguntas.some((q) => q.nombre === "Código"));
});
test("tabulados: el archivo lleva porcentajes, casos, faltantes y notas, sin códigos de registro", async () => {
  const e = chico(), T = tabular(e, ordenar(e), "base"), hojas = hojasDeTabulados([T], { estudio: "Prueba", varios: "talleres" }); assert.deepEqual(hojas.map((h) => h.nombre), ["Línea base, porcentajes", "Línea base, casos", "sin dato", "notas"]);
  const v = (h) => h.filas.map((f) => f.map((c) => c.v)); assert.deepEqual(v(hojas[0])[0], ["Variable", "Pregunta", "Respuesta", "Total", "Zona: A", "Zona: B"]); assert.ok(v(hojas[0]).some((f) => f[2] === "Promedio, personas" && f[3] === 3.8)); assert.ok(!v(hojas[1]).some((f) => /Promedio/.test(f[2])));
  assert.deepEqual(v(hojas[2]).find((f) => f[0] === "Extintor"), ["Extintor", "Línea base", 6, 5, 1, 0]); assert.doesNotMatch(JSON.stringify(hojas), /"0[1-6]"/); assert.ok(await leerXlsx(escribirXlsx(hojas)));
});
test("tabulados: en el ejemplo la base de cada cruce no pasa del total y ninguna hoja pierde preguntas", () => {
  const o = ordenar(E), l = medicionesConDatos(E).map((m) => tabular(E, o, m.id)); assert.ok(l.length > 1); const hojas = hojasDeTabulados(l, { estudio: E.nombre, ejemplo: true, varios: E.varios });
  assert.ok(hojas.every((h) => h.nombre.length <= 31)); assert.equal(new Set(hojas.map((h) => h.nombre)).size, hojas.length);
  for (const T of l) for (const q of T.preguntas) { assert.equal(q.base[0] + q.sinDato + q.noCorresponde, T.registros); for (const c of new Set(T.columnas.map((x) => x.cruce))) assert.ok(T.columnas.reduce((s, x, k) => s + (x.cruce === c ? q.base[k] : 0), 0) <= q.base[0]); if (q.clase === "una") q.base.forEach((n, k) => assert.equal(q.filas.reduce((s, f) => s + f.casos[k], 0), n)); }
  assert.equal(calcular(E, o, "base").total, cruzar(E, o, "base", E.variables.find((v) => v.cruce).id).reduce((s, f) => s + f.total, 0));
});
test("tabulados: la pantalla cambia de medición y de cruce, y descarga el Excel", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }); await a.pulsar("Tabulados"); const previa = () => a.texto(".informes__previa"), sel = (r) => [...a.d.querySelectorAll("label, .campo")].find((x) => x.textContent.startsWith(r)).querySelector("select");
  assert.match(previa(), /Cierre, por/); assert.ok(a.d.querySelectorAll(".tabulado").length > 2); const antes = previa();
  await a.escribir("Medición a la vista", "Línea base"); assert.match(previa(), /Línea base, por/); await a.escribir("Cruce a la vista", "Solo el total"); assert.doesNotMatch(previa(), /Línea base, por/); assert.notEqual(previa(), antes);
  await a.pulsar("Descargar tabulados"); assert.match(a.descargas.at(-1).nombre, /^tabulados-.*\.xlsx$/); assert.deepEqual(a.errores, []); a.w.close();
});
test("fecha de cada medición: va en los tabulados y en la portada de la presentación, y deja el informe desactualizado", () => {
  const con = { ...E, periodos: { base: "Marzo de 2026" } }, o = ordenar(con), T = tabular(con, o, "base"), notas = hojasDeTabulados([T], { estudio: "x", varios: "y" }).at(-1); assert.ok(notas.filas.some((f) => f[0].v === "Fecha, línea base" && f[1].v === "Marzo de 2026"));
  assert.match(JSON.stringify(laminasDe(informe(con, o, "2026-12-31"), "2026-12-31")[0]), /Línea base: Marzo de 2026\./);
  const hecho = { ...E, informe: registrarInforme(E, "word", "2026-12-31") }; assert.deepEqual(cambiosDesdeInforme(hecho, "word"), []); assert.deepEqual(cambiosDesdeInforme({ ...hecho, periodos: con.periodos }, "word"), ["las fechas de las mediciones"]);
});
