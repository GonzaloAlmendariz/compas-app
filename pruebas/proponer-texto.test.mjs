import assert from "node:assert/strict";
import { test } from "node:test";
import { conModelo, MODELOS } from "../src/dominio/medicion/modelos.js";
import { nombrePropuesto, preguntaPropuesta } from "../src/dominio/medicion/proponer-texto.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";

const sn = [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }], v = (id, nombre, mas) => ({ id, clase: "opciones", nombre, pregunta: "", opciones: sn, ...mas });
const e = { varios: "hogares", variables: [v("a", "Trata el agua"), v("b", "Tiene baño"), v("c", "Fuente de agua", { opciones: [{ valor: "r", rotulo: "Red pública" }, { valor: "p", rotulo: "Pozo" }] }), { id: "n", clase: "entero", nombre: "DAP del árbol", minimo: 0, maximo: 9 }, { id: "m", clase: "entero", nombre: "Área sembrada", minimo: 0, maximo: 9 }] };
const i = (x) => ({ tipo: "porcentaje", une: "todas", cond: [], base: [], num: null, den: null, nombre: "", ...x }), c = (id, x = { vals: ["si"] }) => ({ id, v: id, ...x });

test("nombre propuesto: sale de lo definido y no aparece si falta algo o saldría confuso", () => {
  const n = (x) => nombrePropuesto(e, i(x));
  assert.equal(n({ cond: [c("a")] }), "Hogares: trata el agua");
  assert.equal(n({ cond: [c("a"), c("b")], une: "alguna" }), "Hogares: trata el agua o tiene baño");
  assert.equal(n({ cond: [c("c", { vals: ["r", "p"] })] }), "Hogares con fuente de agua: Red pública o Pozo");
  assert.equal(n({ cond: [c("n", { op: ">=", n: 3 })] }), "Hogares con DAP del árbol: 3 o más");
  assert.equal(n({ tipo: "promedio", num: "n", mediana: true }), "Mediana de DAP del árbol");
  assert.equal(n({ tipo: "razon", num: "n", den: "m" }), "DAP del árbol por área sembrada");
  for (const x of [{ cond: [] }, { cond: [c("a", { vals: [] })] }, { cond: [c("a"), c("c", { vals: ["r"] })] }, { cond: [c("a"), c("b")], une: "minimo", cuantas: 1 }]) assert.equal(n(x), "");
  assert.equal(nombrePropuesto({ ...e, variables: [v("a", "¿Trata el agua?")] }, i({ cond: [c("a")] })), "");
  for (const m of MODELOS) { const x = estudioVacio("x"), k = conModelo(x, m.id), y = { ...x, ...k.cambio }; assert.equal(typeof nombrePropuesto(y, y.indicadores.at(-1)), "string"); }
});
test("pregunta propuesta: solo si el nombre ya dice la acción y se responde sí o no", () => {
  assert.equal(preguntaPropuesta(e.variables[0]), "¿Trata el agua?"); assert.equal(preguntaPropuesta(e.variables[2]), ""); assert.equal(preguntaPropuesta(v("x", "Trabajo")), ""); assert.equal(preguntaPropuesta(v("x", "Baño propio")), "");
});
