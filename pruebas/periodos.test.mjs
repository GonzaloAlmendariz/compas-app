import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirConsolidado, piezasDelCambio } from "../src/datos/consolidado-docx.js";
import { laminasDelConsolidado } from "../src/datos/consolidado-pptx.js";
import { hojasDeResultados } from "../src/datos/resultados-xlsx.js";
import { consolidado } from "../src/dominio/consolidado.js";
import { cambioDe, cambioEntre, enPeriodo, erroresDePeriodos, historialDe, periodoDe, periodoVisto, porAnio } from "../src/dominio/periodos.js";
import { procesar } from "../src/dominio/registros.js";
import { abrirApp } from "./navegador.mjs";

// Dos criterios de 50 puntos cada uno y uno crítico que solo alerta
const op = (id, peso, critico) => ({ id, columna: id, texto: `Criterio ${id}`, peso, critico: Boolean(critico), clase: "opciones", opciones: [{ valor: "si", rotulo: "Sí", puntos: 100 }, { valor: "no", rotulo: "No", puntos: 0, ...(critico && { falla: true }) }] });
const FICHA = { nombre: "Huertos", version: 1, campos: { codigo: "codigo", nombre: "nombre", region: "region", tipo: "tipo", fecha: "fecha" }, catalogos: { region: [], tipo: [{ valor: "a", rotulo: "Agrícola" }] }, partes: [{ id: "g", nombre: "Todo", peso: 100 }],
  secciones: [{ id: "s", parte: "g", nombre: "Uno", peso: 100, tipos: [], criterios: [op("x", 1), op("y", 1), op("z", 0, true)] }], niveles: [{ id: "alto", nombre: "Alcanza", desde: 75 }, { id: "bajo", nombre: "No alcanza", desde: 0 }] };
const HOY = "2026-12-30", PERIODOS = [{ id: "p1", nombre: "2025", desde: "2025-01-01" }, { id: "p2", nombre: "2026", desde: "2026-01-01" }];
let n = 0; const fila = (codigo, fecha, x, y, z = "si") => ({ uuid: `u${++n}`, enviado: `${fecha}T10:00`, valores: { codigo, nombre: `Persona ${codigo}`, region: codigo < "C" ? "Norte" : "Sur", tipo: "a", fecha, x, y, z } });
// A sube de 50 a 100, B baja de 100 a 50, C queda incompleta, D solo en 2025, E solo en 2026 y F sin fecha
const REGISTROS = [fila("A", "2025-05-01", "si", "no"), fila("A", "2026-05-01", "si", "si"), fila("B", "2025-05-02", "si", "si"), fila("B", "2026-05-02", "no", "si"), fila("C", "2025-05-03", "no", "no"), fila("C", "2026-05-03", "si", ""), fila("D", "2025-05-04", "si", "si"), fila("E", "2026-05-05", "si", "si"), fila("F", "", "si", "si")];
const con = (periodos, extra = {}) => procesar(FICHA, { registros: REGISTROS, periodos, ...extra }, HOY), de = (l, id) => l.filter((p) => p.periodo === id);

test("periodos: la fecha decide, y por año no se cuentan fechas futuras", () => {
  assert.deepEqual(["2024-12-31", "2025-01-01", "2025-12-31", "2026-01-01", "2030-01-01", ""].map((f) => periodoDe(PERIODOS, f)?.id ?? null), [null, "p1", "p1", "p2", "p2", null]);
  assert.deepEqual(porAnio(["2026-05-01", "2025-05-01", "2026-01-01", "", "2029-01-01"], HOY).map((p) => [p.nombre, p.desde]), [["2025", "2025-01-01"], ["2026", "2026-01-01"]]);
  assert.deepEqual(erroresDePeriodos([{ nombre: "", desde: "2025-01-01" }, { nombre: "a", desde: "" }, { nombre: "B", desde: "2026-01-01" }, { nombre: "b", desde: "2027-01-01" }]), { 0: "Falta el nombre", 1: "Falta la fecha de inicio", 2: "Hay otro periodo con ese nombre", 3: "Hay otro periodo con ese nombre" });
});
test("periodos: sin ellos dos años son un repetido, y con ellos son dos evaluaciones", () => {
  const sin = con([]), r = con(PERIODOS); assert.equal(sin.productores.length, 6); assert.equal(sin.problemas.filter((p) => p.tipo === "repetido").length, 3);
  assert.equal(r.productores.length, 9); assert.equal(r.problemas.filter((p) => p.tipo === "repetido").length, 0);
  assert.equal(periodoVisto("", PERIODOS, r.productores), "p2"); assert.equal(periodoVisto("", PERIODOS, de(r.productores, "p1")), "p1"); assert.equal(periodoVisto("todos", PERIODOS, r.productores), null); assert.equal(periodoVisto("", [], r.productores), null);
  assert.deepEqual(r.productores.filter((p) => enPeriodo(p, "sin")).map((p) => p.codigo), ["F"]);
});
test("periodos: dos envíos en el mismo periodo siguen siendo repetidos, y lo decidido antes se conserva", () => {
  const otra = fila("A", "2026-06-01", "no", "no"), registros = [...REGISTROS, otra], elegido = REGISTROS[1].uuid, p = (decisiones) => procesar(FICHA, { registros, periodos: PERIODOS, decisiones: { repetidos: decisiones } }, HOY);
  const a = (r) => r.productores.find((x) => x.codigo === "A" && x.periodo === "p2"); assert.equal(a(p({})).uuid, otra.uuid);
  const r = p({ "A|agricola": elegido }); assert.equal(a(r).uuid, elegido); assert.deepEqual(r.problemas.filter((x) => x.tipo === "repetido").map((x) => [x.resuelto, x.decidido, x.grupo]), [[true, "A|agricola", "A|agricola|p2"]]);
});
test("periodos: el cambio de una persona, con su rango si falta un dato", () => {
  const { productores: l } = con(PERIODOS), x = (c, p) => l.find((y) => y.codigo === c && y.periodo === p), a = cambioDe(x("A", "p1"), x("A", "p2")), c = cambioDe(x("C", "p1"), x("C", "p2"));
  assert.equal(x("A", "p2").anterior, x("A", "p1")); assert.equal(x("E", "p2").anterior, null); assert.deepEqual(historialDe(x("A", "p1"), l).map((y) => y.periodo), ["p1", "p2"]); assert.deepEqual(historialDe(x("F", null), l), []);
  assert.deepEqual([a.puntaje, a.criterios.map((k) => [k.criterio.id, k.antes.respuesta, k.despues.respuesta, k.puntos])], [50, [["y", "No", "Sí", 100]]]);
  // C pasa de 0 a algo entre 50 y 100
  assert.deepEqual([c.puntaje, c.minimo, c.maximo, c.criterios.map((k) => [k.criterio.id, k.puntos])], [null, 50, 100, [["x", 100], ["y", null]]]);
});
test("periodos: el cambio del conjunto usa solo a quienes están en los dos", () => {
  const { productores: l } = con(PERIODOS), antes = de(l, "p1"), hoy = de(l, "p2"), c = cambioEntre(FICHA, antes, hoy, ["2025", "2026"]);
  assert.deepEqual([c.n, c.soloAntes, c.soloDespues], [3, 1, 1]); assert.deepEqual(c.resultados.map((x) => [x.antes, x.despues]), [[1, 1], [2, 1], [0, 0], [0, 1]]);
  assert.deepEqual(c.puntaje, { base: 2, mediana: 0, suben: 1, bajan: 1 }); // C no tiene puntaje completo
  // x: A 100 a 100, B 100 a 0, C 0 a 100. y: A 0 a 100 y B 100 a 100, sin C
  assert.deepEqual(c.criterios, [{ texto: "Criterio y", base: 2, antes: 50, despues: 100, cambio: 50 }]);
  const X = piezasDelCambio(c); assert.equal(X.base, "3 evaluaciones de 2026 tienen otra de 2025 con el mismo código y tipo. 1 no la tiene. De 2025, 1 no se repitió en 2026."); assert.equal(X.puntaje, "De 2 evaluaciones con puntaje completo en ambos periodos, 1 sube, 1 baja y 0 no cambian. La mediana del cambio es 0.0 puntos.");
  assert.deepEqual(X.pasos, [["Resultado en 2025", "Alcanza", "No alcanza", "Criterio crítico incumplido", "Incompleto", "Total"], ["Alcanza", 0, 1, 0, 0, 1], ["No alcanza", 1, 0, 0, 1, 2]]);
  assert.equal(cambioEntre(FICHA, [], hoy, []), null);
  const m = consolidado(FICHA, hoy, { hoy: HOY, periodo: "2026", antes: { nombre: "2025", lista: antes }, sinPeriodo: 1 }), doc = strFromU8(unzipSync(escribirConsolidado(m, HOY))["word/document.xml"]);
  for (const t of ["Periodo: 2026", "Cambio desde 2025", "Paso de un resultado a otro", "Criterios que más cambian", "no demuestra qué lo causó", "1 evaluación no tiene periodo"]) assert.ok(doc.includes(t), t); assert.doesNotMatch(doc, /undefined|NaN|Persona/);
  assert.match(JSON.stringify(laminasDelConsolidado(m, HOY)), /Cambio desde 2025.*Criterios que más cambian/s);
  const solo = consolidado(FICHA, hoy, { hoy: HOY }); assert.equal(solo.cambio, null); assert.doesNotMatch(strFromU8(unzipSync(escribirConsolidado(solo, HOY))["word/document.xml"]), /Cambio desde|Periodo/);
});
test("periodos: la tabla de Excel lleva el periodo y el cambio, en su columna", () => {
  const { productores: l } = con(PERIODOS), [cab, ...f] = hojasDeResultados(l, FICHA, PERIODOS)[0].filas; assert.deepEqual(cab.slice(-3), ["Periodo", "Puntaje anterior", "Cambio del puntaje"]);
  assert.deepEqual(f.filter((x) => x[0] === "A").map((x) => x.slice(-3)).sort(), [["2025", null, null], ["2026", 50, 50]]); assert.ok(f.every((x) => x.length === cab.length)); assert.equal(hojasDeResultados(l, FICHA)[0].filas[0].includes("Periodo"), false);
});
test("periodos en la app: se ve el último, se elige otro, y el historial lleva de uno a otro", async () => {
  const a = await abrirApp({ hash: "#resultados" }), filas = () => a.d.querySelectorAll("tbody .fila").length; assert.equal(filas(), 48);
  await a.escribir("Periodo", "p2025"); assert.equal(filas(), 41); await a.escribir("Periodo", "todos"); assert.equal(filas(), 89); await a.pulsar("Quitar filtros").catch(() => {}); await a.escribir("Periodo", "p2026"); assert.equal(filas(), 48);
  await a.escribir(a.d.querySelector("#buscar-productor"), "PR-001"); await a.pulsar(a.d.querySelector("tbody .fila__nombre"));
  assert.match(a.texto(".historia"), /Historial.*2025.*2026.*respuestas distintas desde 2025/); await a.pulsar("Ver reporte"); assert.match(a.texto(".reporte"), /Cambio desde la evaluación anterior.*2025.*2026.*Antes.*Ahora/); await a.pulsar("Volver al cálculo");
  await a.pulsar(/^2025/); assert.match(a.texto(".panel"), /PR-001, Cumbre, Agrícola, 6 oct 2025/); assert.doesNotMatch(a.texto(".historia"), /desde 2025/); a.w.close();
});
test("periodos en la app: se definen por año, se comprueban y se retiran", async () => {
  const a = await abrirApp({ hash: "#archivo" }); assert.match(a.texto("#periodos"), /41 registros.*50 registros/);
  await a.pulsar("Añadir periodo"); assert.match(a.texto("#periodos"), /Falta el nombre/); await a.pulsar("Cancelar");
  await a.pulsar("Quitar el periodo 2025"); await a.pulsar("Quitar el periodo 2026"); await a.pulsar("Guardar periodos"); assert.deepEqual(a.trabajo().periodos, []);
  await a.pulsar("Un periodo por año"); await a.pulsar("Guardar periodos"); assert.deepEqual(a.trabajo().periodos.map((p) => p.nombre), ["2025", "2026"]); a.w.close();
});
