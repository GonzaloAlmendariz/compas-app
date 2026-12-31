// Archivos difíciles: celdas combinadas, notas al pie, hojas ocultas, una hoja por distrito y varias mediciones en un archivo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { emparejar } from "../src/datos/fuentes.js";
import { DE_HOJA, conHojasUnidas, corteDeMedicion, filaDeEncabezado, hojaDelEstandar, hojasConDatos, tablaDesde } from "../src/datos/hojas.js";
import { escribirXlsx, leerXlsx } from "../src/datos/xlsx.js";
import { MEDICIONES } from "../src/dominio/medicion/estandar.js";
import { ESTUDIO_EJEMPLO as e } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const CAB = ["Código", "Tratamiento del agua", "Tamaño del hogar"];
test("xlsx: una celda combinada hacia abajo vale para sus filas, y una hoja oculta se reconoce", () => {
  const zip = unzipSync(escribirXlsx([{ nombre: "Datos", filas: [["Región", ...CAB], ["Ribera", "H-001", "Hierve", 4], ["", "H-002", "Clora", 3], ["Ladera", "H-003", "Clora", 3]] }, { nombre: "listas", filas: [["a"], ["b"], ["c"], ["d"], ["e"]], oculta: true }]));
  const h = "xl/worksheets/sheet1.xml"; zip[h] = strToU8(strFromU8(zip[h]).replace("</sheetData>", '</sheetData><mergeCells count="1"><mergeCell ref="A2:A3"/></mergeCells>'));
  const l = leerXlsx(zipSync(zip)); assert.deepEqual(l[0].filas.map((f) => f[0]), ["Región", "Ribera", "Ribera", "Ladera"]); assert.deepEqual(hojasConDatos(l).map((x) => x.nombre), ["Datos"]);
});
test("hojas: una nota al pie no es un registro y un código sin respuestas sí", () => {
  const t = tablaDesde({ nombre: "x", filas: [CAB, ["H-001", "Hierve", 4], ["H-002", "", ""], ["Nota: datos de la visita de marzo", "", ""]] }, 0);
  assert.equal(t.totales, 1); assert.deepEqual(t.filas.slice(1).map((f) => f[0]), ["H-001", "H-002"]);
});
test("hojas: una por región se unen aunque cambie el orden de sus columnas, y el nombre de la hoja sirve de región", () => {
  const l = conHojasUnidas(e, [{ nombre: "Resumen", filas: [["Región", "Hogares"], ["Ribera", 2], ["Ladera", 1], ["Total", 3]] }, { nombre: "Ribera", filas: [CAB, ["H-001", "Hierve", 4], ["H-002", "Clora", 3]] }, { nombre: "Ladera", filas: [["Título"], ["Tamaño del hogar", "Código", "Tratamiento del agua"], [5, "H-003", "Filtra"]] }]);
  assert.equal(l[0].nombre, "Ribera y Ladera, unidas"); assert.deepEqual(l[0].filas.at(-1), ["H-003", "Filtra", 5, "Ladera"]);
  assert.equal(hojaDelEstandar(e, l), 0); const p = emparejar(e, tablaDesde(l[0], 0)); assert.equal(l[0].filas[0][p.h_region.columna], DE_HOJA);
});
test("hojas: una columna que nombra las mediciones propone cargar primero la más antigua", () => {
  const h = { nombre: "x", filas: [["Código", "Momento", "Tratamiento del agua"], ["H-001", "cierre", "Hierve"], ["H-001", "Línea base", "Clora"], ["H-002", "Cierre", "Hierve"], ["H-002", "LÍNEA BASE", "Clora"]] }, t = tablaDesde(h, 0);
  const c = corteDeMedicion(t.partes, MEDICIONES); assert.deepEqual(c, { columna: "Momento", valor: "Línea base" });
  assert.deepEqual(tablaDesde(h, 0, { corte: c }).filas.slice(1).map((f) => f[2]), ["Clora", "Clora"]); assert.equal(filaDeEncabezado(e, h.filas), 0);
});
test("fuentes: un archivo con dos mediciones se carga en dos partes", async () => {
  const a = await abrirApp({ hash: "#fuentes" }), n = () => a.trabajo().estudio.fuentes, antes = 4;
  await a.archivo("Archivo de una fuente", "todo.csv", new TextEncoder().encode("Código;Medición;Tratamiento del agua\nH-018;Línea base;Hierve\nH-018;Cierre;Clora\nH-020;Línea base;Clora\nH-020;Cierre;Clora\n"));
  await a.pulsar("Cargar en línea base"); await a.pulsar("Cargar en cierre");
  const l = n().slice(antes); assert.deepEqual(l.map((f) => [f.nombre, f.medicion, f.filas.length]), [["Todo, línea base", "base", 2], ["Todo, cierre", "cierre", 2]]);
  assert.equal(a.d.querySelector('[aria-label="Vista previa de la fuente"]'), null); a.w.close();
});
