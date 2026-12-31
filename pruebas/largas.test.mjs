import assert from "node:assert/strict";
import { test } from "node:test";
import { conHojasLargas, desdeLarga, formaLarga, LARGA } from "../src/datos/largas.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { alCargar, leerPrevia } from "../src/modulos/medicion/previa.js";

const E = { ...ESTUDIO_EJEMPLO, fuentes: [], valores: {}, repetidos: {}, mantenidos: {}, pedidos: [], fijada: null };
const csv = (...filas) => new File([filas.map((f) => f.join(";")).join("\n")], "ribera cierre.csv");
const CAB = ["Código", "Hora", "Pregunta", "Respuesta"];
const L = [CAB, ["H-001", "8:01", "Región", "Ribera"], ["H-001", "8:02", "Tratamiento del agua", "Hierve"], ["H-001", "8:03", "Recipiente", "Con tapa"], ["H-002", "9:01", "Región", "Cumbre"], ["H-002", "9:05", "Recipiente", "Sin tapa"]];
const girar = (filas) => { const f = formaLarga(E, filas); return f && desdeLarga(filas, f); };

test("una fila por respuesta se lee como una fila por registro, sin la hora de cada una", async () => {
  assert.deepEqual(girar(L), [["Código", "Región", "Tratamiento del agua", "Recipiente"], ["H-001", "Ribera", "Hierve", "Con tapa"], ["H-002", "Cumbre", "", "Sin tapa"]]);
  const p = await leerPrevia(E, csv(["Reporte de campo"], ...L)); assert.ok(p.hojas[p.iHoja].nombre.endsWith(LARGA)); assert.equal(p.hojas.length, 2);
  assert.equal(alCargar(E, p, "2026-03-01").f.filas.length, 2); assert.equal(p.medicion, "cierre");
});
test("el código escrito una vez por grupo, dos respuestas distintas y una columna con la medición", () => {
  assert.deepEqual(girar(L.map((f, k) => (k === 2 || k === 3 ? ["", ...f.slice(1)] : f))), girar(L));
  assert.equal(girar([...L, ["H-002", "9:09", "Recipiente", "Con tapa"], ["H-002", "9:10", "Recipiente", "Sin tapa"]])[2][3], "Sin tapa; Con tapa");
  const dos = girar([["Código", "Medición", "Pregunta", "Valor"], ...["Línea base", "Cierre"].flatMap((m) => [["H-001", m, "Región", "Ribera"], ["H-001", m, "Recipiente", m === "Cierre" ? "Con tapa" : "Sin tapa"]])]);
  assert.deepEqual(dos, [["Código", "Medición", "Región", "Recipiente"], ["H-001", "Línea base", "Ribera", "Sin tapa"], ["H-001", "Cierre", "Ribera", "Con tapa"]]);
});
test("una hoja normal, girada o corta no se toma por una fila por respuesta", () => {
  const n = (filas) => conHojasLargas(E, [{ nombre: "h", filas }]).length;
  assert.equal(n(girar(L)), 1); assert.equal(n([["Código", "H-001", "H-002"], ["Región", "Ribera", "Cumbre"], ["Recipiente", "Con tapa", "Sin tapa"]]), 1); assert.equal(n([]), 1); assert.equal(n([["Región", "Recipiente"], ["Región", "Recipiente"]]), 1);
});
