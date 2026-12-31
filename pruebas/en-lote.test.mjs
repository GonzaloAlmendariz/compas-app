import assert from "node:assert/strict";
import { test } from "node:test";
import { comoCruce, conRespuesta, elegibles, llevarVarias, retirarVarias } from "../src/dominio/medicion/en-lote.js";
import { validarEstandar } from "../src/dominio/medicion/estandar.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";

const ops = (id, mas = {}) => ({ id, clase: "opciones", nombre: id, pregunta: `¿${id}?`, ayuda: "", opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }], ...mas }), num = (id, mas = {}) => ({ id, clase: "entero", nombre: id, pregunta: `¿${id}?`, ayuda: "", minimo: 0, maximo: 9, unidad: "", tramos: [0], ...mas });
const e = { ...estudioVacio(), secciones: [{ id: "s1", nombre: "Uno", si: null }, { id: "s2", nombre: "Dos", si: null }], variables: [estudioVacio().variables[0], ops("a", { seccion: "s1" }), ops("b", { seccion: "s1", si: { v: "a", vals: ["si"] } }), num("c", { seccion: "s2" }), { ...ops("d"), clase: "multiple" }, num("f"), { id: "suma", clase: "calculada", nombre: "suma", a: "c", b: "f", op: "+", minimo: 0, maximo: 18, unidad: "", tramos: [0] }], indicadores: [{ id: "i_1", nombre: "Con a", tipo: "porcentaje", une: "todas", cond: [{ id: "c1", v: "a", vals: ["si"] }], base: [], num: null, den: null, meta: null }] };
const orden = (x) => x.variables.map((v) => `${v.id}${v.seccion ? `:${v.seccion}` : ""}`).join(" ");
test("varias preguntas: pasan a otra sección en su orden y con sus dependencias", () => {
  assert.equal(elegibles(e).length, 6);
  const r = llevarVarias(e, ["b", "a"], "s2"); assert.equal(r.n, 2); assert.deepEqual(r.motivos, []);
  assert.deepEqual(r.e.variables.filter((v) => v.seccion === "s2").map((v) => v.id), ["c", "a", "b"]);
  assert.ok(r.e.variables.findIndex((v) => v.id === "a") < r.e.variables.findIndex((v) => v.id === "b")); assert.equal(llevarVarias(e, ["a", "b"], "s1").n, 0);
  assert.equal(llevarVarias(e, ["a", "b"], null).e.variables.filter((v) => v.seccion === "s1").length, 0, orden(e));
});
test("varias preguntas: se retiran con los cálculos que dependían de ellas y sin dejar condiciones sueltas", () => {
  const r = retirarVarias(e, ["a", "c"]); assert.equal(r.n, 2); assert.deepEqual(r.ademas, ["suma"]); assert.deepEqual(r.e.variables.map((v) => v.id).slice(1), ["b", "d", "f"]); assert.equal(r.e.variables[1].si, null); assert.equal(r.e.indicadores[0].cond.length, 0);
  assert.deepEqual(retirarVarias(e, ["c", "suma"]).ademas, []); assert.ok(Array.isArray(validarEstandar(r.e)));
});
test("varias preguntas: una respuesta entra solo donde hay opciones y falta, y el cruce solo con una respuesta", () => {
  const r = conRespuesta(e, ["a", "b", "c", "d"], " No sabe ", true); assert.equal(r.n, 3); assert.deepEqual(r.e.variables[1].opciones[2], { valor: "no_sabe", rotulo: "No sabe", sinDato: true }); assert.equal(r.e.variables[4].opciones[2].sola, true);
  assert.equal(conRespuesta(r.e, ["a", "d"], "no sabe").n, 0); assert.equal(conRespuesta(e, ["a"], "  ").n, 0); assert.equal(conRespuesta(e, ["a"], "No sabe").e.variables[1].opciones[2].sinDato, undefined);
  const c = comoCruce(e, ["a", "c", "d"], true); assert.equal(c.n, 1); assert.equal(c.e.variables[1].cruce, true); assert.equal(comoCruce(c.e, ["a"], false).e.variables[1].cruce, false);
});
