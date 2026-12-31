import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { test } from "node:test";
import { conHojasPorModulo, POR_MODULO } from "../src/datos/por-modulo.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { alCargar, leerPrevia } from "../src/modulos/medicion/previa.js";

globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
const E = { ...ESTUDIO_EJEMPLO, fuentes: [], valores: {}, repetidos: {}, mantenidos: {}, pedidos: [], fijada: null };
const V = [["Código", "Región", "Recipiente"], ["H-001", "Ribera", "Con tapa"], ["H-002", "Ribera", "Sin tapa"], ["H-003", "Cumbre", "Con tapa"]], A = [["Código del hogar", "Región", "Tratamiento del agua"], ["H-003", "Cumbre", "Filtra"], ["h1", "ribera", "Hierve"]];
const unir = (...l) => conHojasPorModulo(E, l.map(([nombre, filas]) => ({ nombre, filas })));

test("una hoja por módulo se une por el código, aunque falten casos o el código venga escrito de otra forma", async () => {
  const [x] = unir(["Vivienda", V], ["Agua", A]); assert.equal(x.nombre, `Vivienda y Agua${POR_MODULO}`);
  assert.deepEqual(x.filas, [["Código", "Región", "Recipiente", "Tratamiento del agua"], ["H-001", "Ribera", "Con tapa", "Hierve"], ["H-002", "Ribera", "Sin tapa", ""], ["H-003", "Cumbre", "Con tapa", "Filtra"]]);
  const p = await leerPrevia(E, new File([escribirXlsx([{ nombre: "Vivienda", filas: V }, { nombre: "Agua", filas: A }])], "ribera cierre.xlsx")); assert.equal(p.iHoja, 0);
  assert.deepEqual(alCargar(E, p, "2026-03-01").f.filas.map((f) => f.h_tratamiento), ["Hierve", "", "Filtra"]);
});
test("dos hojas que se contradicen conservan los dos datos", () => {
  const [x] = unir(["Vivienda", V], ["Agua", [A[0], ["H-001", "Cumbre", "Clora"], ["H-002", "Ribera", "Hierve"]]]); assert.equal(x.filas[1][1], "Ribera; Cumbre"); assert.equal(x.filas[2][1], "Ribera");
});
test("no se unen dos mediciones, otros casos, un padrón más grande, una fila por integrante ni una hoja sin preguntas", () => {
  const n = (...l) => unir(...l).length - l.length, padron = [["Código", "Litros al día"], ...Array.from({ length: 30 }, (_, k) => [`H-${String(k + 1).padStart(3, "0")}`, 5])];
  assert.equal(n(["Línea base", V], ["Cierre", A]), 0); assert.equal(n(["Vivienda", V], ["Agua", [A[0], ["H-050", "Ribera", "Clora"]]]), 0); assert.equal(n(["Vivienda", V], ["Padrón", padron]), 0);
  assert.equal(n(["Vivienda", V], ["Personas", [["Código", "Tratamiento del agua"], ["H-001", "Clora"], ["H-001", "Hierve"]]]), 0); assert.equal(n(["Vivienda", V], ["Notas", [["Código", "Observación"], ["H-001", "x"]]]), 0); assert.equal(n(["Vivienda", V]), 0);
});
test("las dos hojas de un archivo de SPSS son la misma tabla y no se unen", async () => {
  const p = await leerPrevia(E, new File([readFileSync(new URL("./archivos/encuesta.sav", import.meta.url))], "encuesta.sav")); assert.ok(p.hojas.every((h) => !h.nombre.includes("unidas")), p.hojas.map((h) => h.nombre).join());
});
test("si otra hoja también trae datos y no se carga, se dice", async () => {
  const libro = (...l) => leerPrevia(E, new File([escribirXlsx(l.map(([nombre, filas]) => ({ nombre, filas })))], "ribera.xlsx"));
  const p = await libro(["Línea base", V], ["Cierre", A], ["Notas", [["Fecha", "Nota"], ["2 mar", "x"]]]); assert.equal(p.hojas[p.iHoja].nombre, "Línea base"); assert.deepEqual(p.aparte, ["Cierre"]);
  assert.deepEqual((await libro(["Vivienda", V], ["Agua", A])).aparte, []); assert.deepEqual((await libro(["Ribera", V], ["Cumbre", V])).aparte, []);
});
