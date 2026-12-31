import assert from "node:assert/strict";
import { test } from "node:test";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { calcular, loQueFalta } from "../src/dominio/medicion/indicador.js";
import { estadoRegistro, ordenar } from "../src/dominio/medicion/ordenar.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { seguidos } from "../src/dominio/medicion/seguidos.js";

const fuente = (id, medicion, filas) => ({ id, nombre: id, archivo: "", cargada: "2026-01-01", medicion, preguntas: { a: "igual", n: "igual" }, sinOpciones: {}, columnas: { cod: "cod", a: "a", n: "n" }, filas: filas.map(([cod, a, n]) => ({ cod, a, n })) });
const estudio = (base, cierre) => ({ nombre: "P", revisor: "", semilla: "p", uno: "caso", varios: "casos", fijada: null, valores: {}, repetidos: {}, padron: [["1", "A"], ["2", "A"], ["3", "B"], ["4", "B"], ["5", "B"], ["6", "B"]].map(([codigo, grupo]) => ({ codigo, grupo })),
  variables: [{ id: "cod", uso: "identificacion", clase: "codigo", nombre: "C", pregunta: "C", prefijo: "", cifras: 1 }, { id: "a", clase: "opciones", nombre: "A", pregunta: "A", opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] }, { id: "n", clase: "entero", nombre: "N", pregunta: "N", minimo: 0, maximo: 10, tramos: [0] }],
  indicadores: [{ id: "p", nombre: "P", origen: "", meta: null, tipo: "porcentaje", une: "todas", cond: [{ id: "c", v: "a", vals: ["si"] }], base: [], num: null, den: null }, { id: "m", nombre: "M", origen: "", meta: null, tipo: "promedio", une: "todas", cond: [], base: [], num: "n", den: null }], fuentes: [fuente("b", "base", base), fuente("c", "cierre", cierre)] });
const E = estudio([["1", "si", 2], ["2", "no", 4], ["3", "si", 5], ["4", "no", 1], ["5", "", 3], ["6", "si", 9]], [["1", "si", 5], ["2", "si", 4], ["3", "no", 4], ["4", "no", 3], ["5", "si", ""]]);

test("mismos casos: cada uno cae en una casilla y las casillas suman el total", () => {
  const s = seguidos(conIndicador(E, "p"), ordenar(E), "base", "cierre");
  assert.deepEqual(s.total.casos, { ambas: ["1"], pasa: ["2"], deja: ["3"], ninguna: ["4"], falta: ["5"], fuera: [] });
  assert.equal(s.total.total, 5); assert.deepEqual(s.grupos.map((g) => [g.nombre, g.total]), [["A", 2], ["B", 3]]);
  // mismos casos en base: 1 y 3 de los cuatro con dato. Todos: 1, 3 y 6 de cinco
  assert.equal(s.mismos.antes.cifra, 50); assert.equal(s.mismos.despues.cifra, 60); assert.equal(calcular(conIndicador(E, "p"), ordenar(E), "base").cifra, 60);
  assert.deepEqual(s.solo.antes.codigos, ["6"]); assert.equal(s.solo.antes.cifra, 100); assert.deepEqual(s.solo.despues.codigos, []);
});
test("mismos casos: en un promedio se ve quién aumenta y quién disminuye", () => {
  const s = seguidos(conIndicador(E, "m"), ordenar(E), "base", "cierre");
  assert.deepEqual(s.total.casos, { sube: ["1", "4"], igual: ["2"], baja: ["3"], falta: ["5"], fuera: [] });
});
test("mismos casos: sin ningún código en común no hay nada que seguir", () => { assert.equal(seguidos(conIndicador(E, "p"), ordenar(estudio([["1", "si", 1]], [["2", "si", 1]])), "base", "cierre"), null); });
test("mismos casos: en el ejemplo, las casillas suman los hogares de ambas mediciones", () => {
  const s = seguidos(conIndicador(ESTUDIO_EJEMPLO, "i_trata"), ordenar(ESTUDIO_EJEMPLO), "base", "cierre");
  assert.equal(Object.values(s.total.casos).reduce((n, x) => n + x.length, 0), s.mismos.n); assert.equal(s.mismos.n, 17);
});
test("sin dato: lo que alguien decidió que no existe sigue en el rango y deja de estar por revisar", () => {
  const firma = { autor: "Ana", fecha: "2026-01-02", motivo: "No respondió" }, k = "a|b|#4", con = { ...E, valores: { [k]: { valor: null, ...firma } } };
  const antes = calcular(conIndicador(E, "p"), ordenar(E), "base"), o = ordenar(con), c = calcular(conIndicador(con, "p"), o, "base");
  assert.equal(loQueFalta(antes), "1 por revisar"); assert.equal(loQueFalta(c), "1 sin dato"); assert.deepEqual([c.cifra, c.minimo, c.maximo], [antes.cifra, antes.minimo, antes.maximo]);
  assert.equal(estadoRegistro(o.registros[4]), "sinDato");
});
test("mismos casos: el expediente lleva las casillas por grupo y la cifra solo de esos casos", () => {
  const h = expediente(E, ordenar(E), { sinCodigos: true, hoy: "2026-01-02" }).find((x) => x.nombre === "mismos"); assert.deepEqual(h.filas[0], ["Indicador", "Casos en ambas mediciones", "A", "B", "Total"]);
  assert.deepEqual(h.filas.slice(1, 8), [["P", "Cumple en ambas", 1, 0, 1], ["P", "Pasa a cumplir", 1, 0, 1], ["P", "Deja de cumplir", 0, 1, 1], ["P", "No cumple en ninguna", 0, 1, 1], ["P", "Falta un dato", 0, 1, 1], ["P", "Cifra en línea base", "", "", 50], ["P", "Cifra en cierre", "", "", 60]]);
});
test("comparación: una razón en porcentaje lleva su base, no cuántos cumplen", async () => {
  const { abrirApp } = await import("./navegador.mjs"), i = { ...ESTUDIO_EJEMPLO.indicadores[0], id: "i_r", nombre: "Parte", tipo: "razon", pct: true, num: "h_integrantes", den: "h_integrantes", cond: [], base: [], meta: null };
  const a = await abrirApp({ hash: "#indicador-comparacion", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: { ...ESTUDIO_EJEMPLO, indicadores: [i], fijada: null } }) }), t = a.texto("main");
  assert.match(t, /100\.0/); assert.doesNotMatch(t, /undefined/);
});
