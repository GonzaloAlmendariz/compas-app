// Varias evaluaciones con ficha en el mismo navegador.
import assert from "node:assert/strict";
import { test } from "node:test";
import { conservarEvaluacion, listarEvaluaciones, quitarEvaluacion, traerEvaluacion } from "../src/datos/evaluaciones.js";
import { FICHA_EJEMPLO as F } from "../src/ejemplo/ficha.js";
import { abrirApp } from "./navegador.mjs";

const almacen = (tope = Infinity) => { const m = new Map(); return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { if (v.length > tope) throw new Error("lleno"); m.set(k, v); }, removeItem: (k) => m.delete(k) }; };
const registro = (i) => ({ uuid: `u${i}`, enviado: "2026-01-01", valores: { codigo: `X-${i}` } }), T = { estudio: { nombre: "Ajeno" }, ficha: F, borrador: null, registros: Array.from({ length: 300 }, (_, i) => registro(i)), correcciones: [], decisiones: { repetidos: {}, homonimos: {} }, archivo: { nombre: "a.xlsx" } };

test("se conserva con su ficha y sus registros, sin el estudio, y vuelve igual", () => {
  const a = almacen(); assert.equal(conservarEvaluacion(T, "x1", "2026-12-30T10:00", a), true); assert.equal(conservarEvaluacion({ ...T, registros: [] }, "x2", "2026-12-31T10:00", a), true); a.setItem("compas.evaluacion.rota", "{");
  assert.deepEqual(listarEvaluaciones(a), [{ id: "x2", fecha: "2026-12-31T10:00", nombre: F.nombre, archivo: "a.xlsx", registros: 0 }, { id: "x1", fecha: "2026-12-30T10:00", nombre: F.nombre, archivo: "a.xlsx", registros: 300 }]);
  const t = traerEvaluacion("x1", a); assert.deepEqual(t.registros, T.registros); assert.equal(t.evaluacion, "x1"); assert.ok(!("estudio" in t)); assert.deepEqual(t.mejoras, []);
  quitarEvaluacion("x1", a); assert.throws(() => traerEvaluacion("x1", a)); assert.equal(conservarEvaluacion(T, "x3", "2026-12-31", almacen(10)), false);
});
test("pantalla: crear otra conserva la abierta, y al volver nada se mezcla", async () => {
  const a = await abrirApp({ hash: "#archivo", guardado: JSON.stringify({ formato: 1, ...T, estudio: undefined, registros: [registro(1), registro(2)], correcciones: [{ uuid: "u1", columna: "region", antes: "", valor: "Cumbre", motivo: "m", fecha: "2026-01-02" }] }) }), S = '[aria-label="Evaluaciones"]';
  await a.pulsar("Crear con la misma ficha"); assert.equal(a.trabajo().registros.length, 0); assert.deepEqual(a.trabajo().correcciones, []); assert.match(a.texto(S), /a\.xlsx2 registros/); const nueva = a.trabajo().evaluacion;
  await a.pulsar(`Abrir ${F.nombre}`); assert.equal(a.trabajo().registros.length, 2); assert.equal(a.trabajo().correcciones.length, 1); assert.notEqual(a.trabajo().evaluacion, nueva); assert.match(a.texto(S), /0 registros/);
  await a.pulsar(`Borrar ${F.nombre}`); await a.pulsar("Borrar evaluación"); assert.equal(a.trabajo().registros.length, 2); assert.equal(a.d.querySelectorAll(`${S} li`).length, 0);
  await a.pulsar("Abrir el ejemplo"); assert.equal(a.trabajo().registros.length, 91); assert.match(a.texto(S), /a\.xlsx2 registros/); assert.deepEqual(a.errores, []); a.w.close();
});
