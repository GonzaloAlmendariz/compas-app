import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirConsolidado, piezasDelPlan } from "../src/datos/consolidado-docx.js";
import { hojasDeResultados } from "../src/datos/resultados-xlsx.js";
import { consolidado } from "../src/dominio/consolidado.js";
import { asignarPlanes, conMejoras, faltaEnMejora, mejorables, resumenDePlanes } from "../src/dominio/mejoras.js";
import { procesar } from "../src/dominio/registros.js";
import { abrirApp } from "./navegador.mjs";

// x pesa 1 y y pesa 3: 25 y 75 puntos del total. n es un número de 0 a 10 que no pesa. z es crítico y tampoco pesa
const op = (id, peso, critico) => ({ id, columna: id, texto: `Criterio ${id}`, peso, critico: Boolean(critico), clase: "opciones", opciones: [{ valor: "no", rotulo: "No", puntos: 0, ...(critico && { falla: true }) }, { valor: "parte", rotulo: "En parte", puntos: 50 }, { valor: "si", rotulo: "Sí", puntos: 100 }, { valor: "na", rotulo: "No aplica", noAplica: true }] });
const FICHA = { nombre: "Huertos", version: 1, campos: { codigo: "codigo", nombre: "nombre", region: "region", tipo: "tipo", fecha: "fecha" }, catalogos: { region: [], tipo: [{ valor: "a", rotulo: "Agrícola" }] }, partes: [{ id: "g", nombre: "Todo", peso: 100 }],
  secciones: [{ id: "s", parte: "g", nombre: "Uno", peso: 100, tipos: [], criterios: [op("x", 1), op("y", 3), op("z", 0, true)] }], niveles: [{ id: "alto", nombre: "Alcanza", desde: 75 }, { id: "bajo", nombre: "No alcanza", desde: 0 }] };
const HOY = "2026-12-30", PERIODOS = [{ id: "p1", nombre: "2025", desde: "2025-01-01" }, { id: "p2", nombre: "2026", desde: "2026-01-01" }];
const fila = (codigo, fecha, x, y, z = "si") => ({ uuid: `${codigo}${fecha}`, enviado: fecha, valores: { codigo, nombre: `Persona ${codigo}`, region: "Norte", tipo: "a", fecha, x, y, z } });
const de = (mejoras, registros, periodos = PERIODOS) => { const r = procesar(FICHA, { registros, periodos }, HOY).productores; asignarPlanes(r, mejoras.map(([persona, fecha, criterio, plazo = ""], i) => ({ id: `m${i}`, persona: `${persona}|agricola`, fecha, criterio, accion: "Hacer algo", responsable: "Equipo", plazo })), periodos, HOY); return r; };

test("mejoras: qué se puede mejorar y cuánto suma, con lo crítico primero", () => {
  const [p] = de([], [fila("A", "2026-05-01", "parte", "no", "no")]); assert.equal(p.evaluacion.puntaje, 12.5); // 25 por 50 entre 100
  assert.deepEqual(mejorables(p).map((m) => [m.criterio.id, m.suma, m.critico]), [["z", 0, true], ["y", 75, false], ["x", 12.5, false]]);
  assert.deepEqual([["y"], ["y", "z"], ["x", "y", "z"], []].map((ids) => { const r = conMejoras(FICHA, p, ids); return [r.evaluacion.puntaje, r.resultado]; }), [[87.5, "critico"], [87.5, "alto"], [100, "alto"], [12.5, "critico"]]);
  assert.deepEqual(mejorables(de([], [fila("A", "2026-05-01", "si", "na")])[0]), []); assert.deepEqual(mejorables(de([], [fila("A", "2026-05-01", "", "???")])[0]), []); // lo que falta se revisa, no se mejora
});
test("mejoras: un número propone el tramo que más puntos da", () => {
  const f = structuredClone(FICHA); f.secciones[0].criterios[0] = { id: "x", columna: "x", texto: "Metros", peso: 1, critico: false, clase: "numero", minimo: 0, maximo: 10, unidad: "m", tramos: [{ desde: 0, puntos: 0 }, { desde: 2, puntos: 80 }, { desde: 5, puntos: 40 }] };
  const [p] = procesar(f, { registros: [fila("A", "2026-05-01", "7", "si")] }, HOY).productores; assert.equal(p.evaluacion.puntaje, 85); assert.deepEqual(mejorables(p).map((m) => [m.criterio.id, m.suma]), [["x", 10]]); assert.equal(conMejoras(f, p, ["x"]).evaluacion.puntaje, 95);
});
test("mejoras: el estado sale de la evaluación siguiente, y sin ella, del plazo", () => {
  const l = de([["A", "2025-05-01", "x"], ["A", "2025-05-01", "y"], ["B", "2025-05-02", "x"], ["B", "2025-05-02", "y"], ["B", "2025-05-02", "z"], ["C", "2026-05-03", "x", "2026-12-01"], ["C", "2026-05-03", "y", "2027-01-31"], ["C", "2026-05-03", "z"], ["C", "2026-05-03", "otro"]],
    [fila("A", "2025-05-01", "no", "no"), fila("A", "2026-05-01", "si", "parte"), fila("B", "2025-05-02", "no", "parte", "no"), fila("B", "2026-05-02", "", "no", "parte"), fila("C", "2026-05-03", "no", "no", "no")]);
  const plan = (c, p) => l.find((x) => x.codigo === c && x.periodo === p).plan.map((m) => [m.criterio, m.estado]); assert.deepEqual(plan("A", "p1"), [["x", "cumplida"], ["y", "avance"]]); assert.deepEqual(plan("A", "p2"), []);
  assert.deepEqual(plan("B", "p1"), [["x", "sinDato"], ["y", "igual"], ["z", "avance"]]); assert.deepEqual(plan("C", "p2"), [["x", "vencida"], ["y", "plazo"], ["z", "sinPlazo"]]);
  // Al retirar los periodos no se pierde ninguna: quedan en la única evaluación de la persona
  assert.deepEqual(de([["A", "2025-05-01", "y"]], [fila("A", "2025-05-01", "no", "no"), fila("A", "2026-05-01", "si", "parte")], [])[0].plan.map((m) => [m.criterio, m.respuesta]), [["y", "En parte"]]);
  assert.deepEqual([{}, { criterio: "x" }, { criterio: "x", accion: " " }, { criterio: "x", accion: "a" }].map(faltaEnMejora), ["Falta elegir el criterio", "Falta la acción", "Falta la acción", ""]);
});
test("mejoras: en el informe van cantidades sin nombres, y en Excel cada una con su estado", () => {
  const l = de([["A", "2025-05-01", "x"], ["A", "2025-05-01", "y"], ["A", "2026-05-01", "y", "2027-01-31"], ["B", "2026-05-02", "y"]], [fila("A", "2025-05-01", "no", "no"), fila("A", "2026-05-01", "si", "parte"), fila("B", "2026-05-02", "no", "no")]), hoy = l.filter((p) => p.periodo === "p2");
  assert.deepEqual(resumenDePlanes(hoy).criterios, [{ texto: "Criterio y", n: 2, cumplidas: 0 }]); assert.equal(resumenDePlanes([]), null);
  const m = consolidado(FICHA, hoy, { hoy: HOY, periodo: "2026", antes: { nombre: "2025", lista: l.filter((p) => p.periodo === "p1") } }), X = piezasDelPlan(m);
  assert.deepEqual(X.textos, ["2 mejoras acordadas con 2 personas: en plazo, 1; sin plazo, 1.", "De 2 mejoras acordadas en 2025 con quienes se evaluaron de nuevo: cumplida, 1; con avance, 1. El estado sale de la respuesta a cada criterio en 2026."]); assert.deepEqual(X.tabla, [["Criterio", "Mejoras"], ["Criterio y", 2]]);
  const doc = strFromU8(unzipSync(escribirConsolidado(m, HOY))["word/document.xml"]); assert.match(doc, /Plan de mejora/); assert.doesNotMatch(doc, /Hacer algo|Persona A|undefined/);
  const h = hojasDeResultados(l, FICHA, PERIODOS).at(-1); assert.equal(h.nombre, "Plan de mejora"); assert.equal(h.filas.length, 5); assert.deepEqual(h.filas.filter((f) => f[0] === "A").map((f) => [f[3], f[8], f[9], f[10]]), [["Criterio x", "Cumplida", 25, "2025"], ["Criterio y", "Con avance", 75, "2025"], ["Criterio y", "En plazo", 37.5, "2026"]]);
  assert.equal(hojasDeResultados(de([], [fila("A", "2026-05-01", "si", "si")]), FICHA).length, 3);
});
test("mejoras en la app: se añade, se edita, se quita y sale en el reporte", async () => {
  const a = await abrirApp({ hash: "#resultados" }); await a.escribir(a.d.querySelector("#buscar-productor"), "PR-002"); await a.pulsar(a.d.querySelector("tbody .fila__nombre"));
  assert.match(a.texto(".panel"), /Mejoras acordadas en 2025.*Cumplida.*Sin avance.*Plan de mejora.*Puntaje si se cumplen: 85\.0/); const n = a.trabajo()?.mejoras?.length ?? 11;
  await a.pulsar("Añadir mejora"); assert.match(a.texto(".mejora"), /Falta elegir el criterio/); await a.escribir("Criterio", "g_acuerdo"); await a.escribir("Acción", "Firmar el acuerdo"); await a.escribir("Responsable", "Equipo técnico"); await a.pulsar("Guardar mejora");
  assert.equal(a.trabajo().mejoras.length, n + 1); assert.match(a.texto(".panel"), /Firmar el acuerdo.*Sin plazo.*Puntaje si se cumplen: 89\.0/);
  await a.pulsar("Editar la mejora: Firmar el acuerdo"); await a.escribir("Plazo", "2099-01-31"); await a.pulsar("Guardar mejora"); assert.equal(a.trabajo().mejoras.length, n + 1); assert.match(a.texto(".panel"), /31 ene 2099/);
  await a.pulsar("Ver reporte"); assert.match(a.texto(".reporte"), /Mejoras acordadas en la evaluación anterior.*Plan de mejora.*Firmar el acuerdo/); await a.pulsar("Volver al cálculo");
  await a.pulsar("Quitar la mejora: Firmar el acuerdo"); assert.equal(a.trabajo().mejoras.length, n); await a.pulsar("Deshacer"); assert.equal(a.trabajo().mejoras.length, n + 1); a.w.close();
});
