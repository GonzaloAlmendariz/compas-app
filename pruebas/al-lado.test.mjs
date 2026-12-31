import assert from "node:assert/strict";
import { test } from "node:test";
import { AL_LADO, conTablasAlLado } from "../src/datos/al-lado.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { alCargar, conParte, leerPrevia } from "../src/modulos/medicion/previa.js";

const E = { ...ESTUDIO_EJEMPLO, fuentes: [], valores: {}, repetidos: {}, mantenidos: {}, pedidos: [], fijada: null };
const csv = (nombre, ...filas) => new File([filas.map((f) => f.join(";")).join("\n")], nombre), C = ["Código", "Región", "Recipiente"];
const F = [["H-001", "Ribera", "Con tapa"], ["H-002", "Ribera", "Sin tapa"], ["H-003", "Cumbre", "Con tapa"]], codigos = (p) => alCargar(E, p, "2026-03-01").f.filas.map((f) => f.h_codigo);

test("dos tablas iguales al costado se leen una debajo de otra y no se pierde ninguna fila", async () => {
  const p = await leerPrevia(E, csv("hogares cierre.csv", [...C, "", ...C], [...F[0], "", ...F[2]], [...F[1], "", "", "", ""]));
  assert.ok(p.hojas[p.iHoja].nombre.endsWith(AL_LADO)); assert.deepEqual(codigos(p), ["H-001", "H-002", "H-003"]);
});
test("el título de cada tabla separa las mediciones", async () => {
  const p = await leerPrevia(E, csv("hogares.csv", ["Línea base", "", "", "", "Cierre", "", ""], [...C, "", ...C], [...F[0], "", "H-001", "Ribera", "Sin tapa"], [...F[1], "", "H-002", "Ribera", "Con tapa"]));
  assert.equal(p.corte.valor, "Línea base"); assert.equal(p.medicion, "base"); assert.deepEqual(alCargar(E, p, "2026-03-01").f.filas.map((f) => f.h_recipiente), ["Con tapa", "Sin tapa"]);
  const q = conParte(E, p, { ...p.corte, valor: "Cierre" }); assert.equal(q.medicion, "cierre"); assert.deepEqual(alCargar(E, q, "2026-03-01").f.filas.map((f) => f.h_recipiente), ["Sin tapa", "Con tapa"]);
});
test("un encabezado repetido y una fila de aclaraciones no son registros", async () => {
  assert.deepEqual(codigos(await leerPrevia(E, csv("hogares cierre.csv", C, F[0], C, F[1], ["CÓDIGO", "REGIÓN", ""], F[2]))), ["H-001", "H-002", "H-003"]);
  const p = await leerPrevia(E, csv("hogares cierre.csv", C, ["(código)", "(nombre)", "(tipo)"], ...F)); assert.equal(p.hoja.totales, 1); assert.deepEqual(codigos(p), ["H-001", "H-002", "H-003"]);
});
test("una tabla sola, o dos distintas, quedan como están", () => {
  const n = (filas) => conTablasAlLado(E, [{ nombre: "h", filas }]).length;
  assert.equal(n([C, ...F]), 1); assert.equal(n([]), 1); assert.equal(n([[...C, "Código", "Litros al día"], [...F[0], "H-001", 20]]), 1); assert.equal(n([["Hombres", "Mujeres", "Hombres", "Mujeres"], [1, 2, 3, 4]]), 1);
});
