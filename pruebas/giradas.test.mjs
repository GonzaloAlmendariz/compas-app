import assert from "node:assert/strict";
import { test } from "node:test";
import { conHojasGiradas, GIRADA } from "../src/datos/hojas.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { alCargar, leerPrevia } from "../src/modulos/medicion/previa.js";

const E = { ...ESTUDIO_EJEMPLO, fuentes: [], valores: {}, repetidos: {}, mantenidos: {}, pedidos: [], fijada: null };
const csv = (...filas) => new File([filas.map((f) => f.join(";")).join("\n")], "ribera cierre.csv");
const girar = (l) => l[0].map((_, j) => l.map((f) => f[j]));
const TABLA = [["Código", "Región", "Tratamiento del agua", "Recipiente"], ["H-001", "Ribera", "Hierve", "Con tapa"], ["H-002", "Ribera", "", "Sin tapa"], ["H-003", "Cumbre", "Clora", ""]];
const filas = async (f) => { const p = await leerPrevia(E, f); return { p, f: alCargar(E, p, "2026-03-01").f }; };

test("una hoja con los registros en columnas se lee igual que la misma hoja con los registros en filas", async () => {
  const recta = await filas(csv(...TABLA)), girada = await filas(csv(...girar(TABLA))); assert.equal(recta.f.filas.length, 3);
  assert.deepEqual(girada.f.filas, recta.f.filas); assert.deepEqual(girada.f.columnas, recta.f.columnas); assert.ok(girada.p.hojas[girada.p.iHoja].nombre.endsWith(GIRADA)); assert.equal(girada.p.hojas.length, 2);
});
test("con un título, numeración a la izquierda y los códigos sin rótulo", async () => {
  const t = girar(TABLA), x = await filas(csv(["Reporte de hogares", "", "", "", ""], ["", "", ...t[0].slice(1)], ...t.slice(1).map((f, k) => [k + 1, ...f])));
  assert.deepEqual(x.f.filas, (await filas(csv(...TABLA))).f.filas); assert.equal(x.f.medicion, "cierre");
});
test("una hoja normal no se gira, aunque un dato se llame como una variable", () => {
  const h = (f) => conHojasGiradas(E, [{ nombre: "h", filas: f }]).length;
  assert.equal(h(TABLA), 1); assert.equal(h([["Código", "Recipiente"], ["Región", "Con tapa"], ["Litros", "x"]]), 1); assert.equal(h([["a", "b"], ["1", "2"]]), 1); assert.equal(h([]), 1);
});
