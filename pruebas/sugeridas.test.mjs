import assert from "node:assert/strict";
import { test } from "node:test";
import { conUniones, sinVariables, sugeridas, unionesDe } from "../src/dominio/medicion/sugeridas.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";

const pregunta = (id, texto, ...ops) => ({ id, clase: ops.length ? "opciones" : "entero", nombre: "", pregunta: texto, ayuda: "", ...(ops.length ? { opciones: ops.map((r) => ({ valor: r, rotulo: r })) } : { minimo: 0, maximo: 9 }) });
const e = { ...estudioVacio(), variables: [estudioVacio().variables[0], pregunta("trata", "¿Qué hace con el agua antes de beberla?", "La trata", "Nada"), pregunta("fuente", "¿De dónde viene el agua?", "Red", "Pozo"), pregunta("riego", "¿Tiene riego por goteo?", "Sí", "No"), pregunta("capacita", "¿Recibió capacitación este año?", "Sí", "No"), pregunta("litros", "¿Cuántos litros de agua usa al día?"), pregunta("diarrea", "¿Algún niño tuvo diarrea?", "Sí", "No"), pregunta("agua_dias", "¿Cuántos días hay agua?")] };
const de = (nombre, definicion) => sugeridas(e, { nombre, definicion }).join(" ");
test("variables sugeridas: comparten palabras con el indicador, aunque cambie la terminación", () => {
  assert.equal(de("Porcentaje de hogares que tratan el agua que beben"), "trata"); assert.equal(de("Hogares que riegan con goteo"), "riego"); assert.equal(de("Hogares capacitados"), "capacita"); assert.equal(de("% de hogares con diarrea en niños"), "diarrea"); assert.equal(de("Promedio de litros por persona"), "litros");
});
test("variables sugeridas: una palabra que está en casi todas no distingue, y sin parecido no hay sugerencia", () => {
  assert.equal(de("Hogares con agua"), ""); assert.equal(de("Hogares con vivienda digna"), ""); assert.equal(de(""), ""); assert.equal(de("Indicador 3", "Hogares con riego. Fuente: Encuesta de capacitación"), "riego");
});
test("varios indicadores a la vez: se propone una variable que cabe, y solo \"Sí\" viene marcada", () => {
  const con = { ...e, indicadores: [["a", "Hogares que tratan el agua", "porcentaje"], ["b", "Hogares con riego por goteo", "porcentaje"], ["c", "Promedio de litros por hogar", "promedio"], ["d", "Vivienda digna", "porcentaje"], ["f", "Promedio de riego", "promedio"], ["g", "", "porcentaje"]].map(([id, nombre, tipo]) => ({ id, nombre, tipo, cond: [], base: [], num: null, den: null, une: "todas", meta: null })) };
  const u = unionesDe(con); assert.deepEqual(u, [{ i: "a", v: "trata", vals: [] }, { i: "b", v: "riego", vals: ["Sí"] }, { i: "c", v: "litros", vals: null }, { i: "d", v: "", vals: null }, { i: "f", v: "", vals: null }]);
  const { indicadores: l } = conUniones(con, u.map((x) => (x.i === "a" ? { ...x, vals: ["La trata"] } : x)));
  assert.deepEqual(l.map((i) => i.cond.map((c) => `${c.v}=${c.vals}`).join() || i.num), ["trata=La trata", "riego=Sí", "litros", null, null, null]);
  assert.deepEqual(sinVariables({ ...con, indicadores: l }).map((i) => i.id), ["d", "f"]);
});
