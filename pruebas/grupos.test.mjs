// Parecido entre grupos y casos perdidos. Cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parecido, perdidos, quienesSiguen } from "../src/dominio/medicion/grupos.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";

const fuente = (id, medicion, filas) => ({ id, nombre: id, archivo: id, medicion, cargada: "2026-01-01", preguntas: {}, sinOpciones: {}, columnas: { c: "c", z: "z", n: "n", s: "s" }, filas: filas.map(([c, z, n, s]) => ({ c, z, n, s })) });
const e = {
  nombre: "E", uno: "hogar", varios: "hogares", semilla: "x", valores: {}, repetidos: {}, fijada: null, secciones: [],
  variables: [{ id: "c", clase: "codigo", nombre: "Código", pregunta: "Código", prefijo: "A", cifras: 1 }, { id: "z", clase: "opciones", cruce: true, nombre: "Zona", pregunta: "Zona", opciones: [{ valor: "u", rotulo: "Urbana" }, { valor: "r", rotulo: "Rural" }] },
    { id: "n", clase: "entero", cruce: true, nombre: "Personas", pregunta: "Personas", minimo: 1, maximo: 20, tramos: [1], unidad: "personas" }, { id: "s", clase: "opciones", nombre: "Sí o no", pregunta: "Sí o no", opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] }],
  indicadores: [{ id: "i", nombre: "Dicen sí", tipo: "porcentaje", une: "todas", cond: [{ id: "k", v: "s", vals: ["si"] }], base: [], num: null, den: null, meta: null }],
  padron: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ codigo: `A-${n}`, grupo: n < 5 ? "Con" : "Sin" })),
  fuentes: [fuente("uno", "base", [["A-1", "Urbana", 2, "Sí"], ["A-2", "Urbana", 4, "Sí"], ["A-3", "Rural", 6, "No"], ["A-4", "Rural", 8, ""], ["A-5", "Urbana", 3, "No"], ["A-6", "Rural", 5, "No"], ["A-7", "Rural", 7, "Sí"], ["A-8", "Rural", 9, "No"]]),
    fuente("dos", "cierre", [["A-1", "Urbana", 2, "Sí"], ["A-2", "Urbana", 4, "Sí"], ["A-3", "Rural", 6, "Sí"], ["A-5", "Urbana", 3, "Sí"], ["A-6", "Rural", 5, "No"]])],
};
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} y ${b}`);

test("parecido entre grupos en la primera medición", () => {
  const p = parecido(e, ordenar(e), "base"), fila = (nombre, categoria = "") => p.filas.find((f) => f.nombre === nombre && f.categoria === categoria);
  assert.deepEqual(p.grupos, [{ nombre: "Con", n: 4 }, { nombre: "Sin", n: 4 }]);
  const u = fila("Zona", "Urbana"); assert.deepEqual(u.celdas.map((c) => [c.cifra, c.n]), [[50, 4], [25, 4]]); assert.equal(u.diferencia, 25);
  cerca(u.estandarizada, 0.25 / Math.sqrt((0.25 + 0.1875) / 2)); // p(1 - p): 0.25 y 0.1875
  const n = fila("Personas"); assert.deepEqual(n.celdas.map((c) => c.cifra), [5, 6]); cerca(n.estandarizada, -1 / Math.sqrt(20 / 3)); // las dos varianzas son 20 / 3
  const i = fila("Dicen sí"); assert.deepEqual(i.celdas.map((c) => [Math.round(c.cifra), c.n]), [[67, 3], [25, 4]]); // A-4 no tiene dato y no entra
});
test("casos perdidos por grupo, y parecido solo entre los que siguen", () => {
  const o = ordenar(e), p = perdidos(e, o, "base", "cierre");
  assert.deepEqual(p.grupos.map((g) => [g.nombre, g.antes, g.siguen, g.codigos, g.tasa]), [["Con", 4, 3, ["A-4"], 25], ["Sin", 4, 2, ["A-7", "A-8"], 50]]); assert.equal(p.total.tasa, 37.5);
  const q = parecido(e, o, "base", quienesSiguen(o, "base", "cierre")); assert.deepEqual(q.grupos.map((g) => g.n), [3, 2]);
  assert.equal(q.filas.find((f) => f.nombre === "Dicen sí").celdas[1].cifra, 0); // A-5 y A-6 dijeron no
});
test("sin dos grupos no hay comparación, y sin variación no se estandariza", () => {
  assert.equal(parecido({ ...e, padron: [] }, ordenar({ ...e, padron: [] }), "base"), null);
  const f = { ...e, fuentes: [fuente("uno", "base", [["A-1", "Urbana", 2, "Sí"], ["A-5", "Rural", 3, "No"]])] }, p = parecido(f, ordenar(f), "base"); assert.equal(p.filas[0].diferencia, 100); assert.ok(p.filas.every((x) => x.estandarizada === null));
});

test("grupos al inicio: una opción sin casos en ningún grupo no aparece", () => {
  const x = structuredClone(e), v = x.variables.find((y) => y.opciones && y.cruce); v.opciones = [...v.opciones, { valor: "nadie", rotulo: "Nadie" }];
  const f = parecido(x, ordenar(x), "base").filas; assert.ok(f.some((y) => y.categoria === "Urbana")); assert.ok(!f.some((y) => y.categoria === "Nadie"));
});
