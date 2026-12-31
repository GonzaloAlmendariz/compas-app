import assert from "node:assert/strict";
import { test } from "node:test";
import { sugeridas } from "../src/dominio/medicion/sugeridas.js";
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
