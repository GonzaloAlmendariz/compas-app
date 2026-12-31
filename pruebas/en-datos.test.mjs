// Lo que dicen los datos cargados de una variable, con cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { enDatos } from "../src/dominio/medicion/en-datos.js";

const e = { variables: [{ id: "id", clase: "codigo" }, { id: "agua", clase: "opciones", opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] }, { id: "trata", clase: "multiple", opciones: [{ valor: "a", rotulo: "Hierve" }, { valor: "b", rotulo: "Clora" }], si: { v: "agua", vals: ["si"] } }, { id: "min", clase: "entero", minimo: 0, maximo: 200 }], indicadores: [], fuentes: [] };
const f = { id: "f", medicion: "base", columnas: { agua: "A", trata: "T", min: "M" } }, sin = { id: "g", medicion: "base", columnas: { agua: "A" } };
const r = (k, valores, mas = {}) => ({ codigo: `H-${k}`, medicion: "base", fuente: f, valores, ...mas });
const de = (l, id) => enDatos(e, { registros: l }, "base", e.variables.find((v) => v.id === id));

test("respuestas: entre quienes tienen dato, sin los repetidos ni las fuentes que no la traen", () => {
  const l = [r(1, { agua: "si", trata: "a b" }), r(2, { agua: "si", trata: "a" }), r(3, { agua: "no" }), r(4, { agua: null }), r(5, { agua: "si" }), r(6, { agua: "si", trata: "b" }, { apartado: true }), r(7, { agua: "no" }, { fuente: sin }), r(8, { agua: "no" }, { medicion: "cierre" })];
  const a = de(l, "agua"); assert.deepEqual([a.con, a.falta, a.no], [5, 1, 0]); assert.deepEqual(a.filas.map((x) => [x.rotulo, x.n, x.pct]), [["Sí", 3, 60], ["No", 2, 40]]);
  // 1 y 2 responden. 3 no tiene agua: no le correspondía. 4 no dijo si tiene agua y 5 quedó en blanco. 7 viene de una fuente sin esa columna
  const t = de(l, "trata"); assert.deepEqual([t.con, t.falta, t.no], [2, 2, 1]); assert.deepEqual(t.filas.map((x) => [x.n, x.pct]), [[2, 100], [1, 50]]);
});
test("números: pocos valores van uno por uno, muchos van en tramos de igual ancho", () => {
  const n = (l) => de(l.map((min, k) => r(k, { min })), "min");
  const a = n([5, 5, 10, 20]); assert.deepEqual(a.numero, { minimo: 5, maximo: 20, mediana: 7.5, promedio: 10 }); assert.deepEqual(a.filas.map((x) => [x.rotulo, x.n, x.pct]), [[5, 2, 50], [10, 1, 25], [20, 1, 25]]);
  // De 1 a 61 en siete tramos o menos: de 10 en 10
  const b = n([1, 2, 3, 11, 12, 13, 25, 38, 41, 59, 60, 61]); assert.deepEqual(b.filas.map((x) => [x.rotulo.de, x.rotulo.a, x.n]), [[0, 9, 3], [10, 19, 3], [20, 29, 1], [30, 39, 1], [40, 49, 1], [50, 59, 1], [60, 69, 2]]);
  assert.equal(n([]).con, 0); assert.deepEqual(n([]).filas, []);
  for (let s = 1; s < 300; s++) { const l = Array.from({ length: 30 }, (_, k) => ((k * 7919 * s) % 1000) / (s % 3 ? 1 : 10)), x = n(l); assert.equal(x.filas.reduce((t, y) => t + y.n, 0), 30); if (x.filas[0].rotulo.menos !== undefined) assert.ok(x.filas.length <= 7); } // nadie queda fuera
});
