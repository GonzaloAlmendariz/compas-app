// Dos fuentes que traen preguntas distintas de los mismos casos.
import assert from "node:assert/strict";
import { test } from "node:test";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { calcular, efectos, equivalencia, noAportan } from "../src/dominio/medicion/indicador.js";
import { aporteDe } from "../src/dominio/medicion/informe.js";
import { estadoRegistro, ordenar, revision, unionesDe } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";

const fuente = (id, cols, filas, mas = {}) => ({ id, nombre: id, medicion: "seguimiento", cargada: "2026-12-31", columnas: Object.fromEntries(cols.map((c) => [c, c])), preguntas: {}, sinOpciones: {}, filas: filas.map((f) => Object.fromEntries(cols.map((c, k) => [c, f[k] ?? ""]))), ...mas });
function estudio(a, b) { const e = structuredClone(ESTUDIO_EJEMPLO); Object.assign(e, { fuentes: [a, b], valores: {}, repetidos: {}, mantenidos: {} }); return e; }
const A = () => fuente("oficina", ["h_codigo", "h_region", "h_tratamiento", "h_integrantes"], [["H-001", "Ribera", "Hierve", 4], ["H-002", "Ladera", "Clora", 5], ["H-003", "Ladera", "No trata", 2]]);
const B = () => fuente("medidor", ["h_codigo", "h_litros", "h_recipiente"], [["H-002", 60, "Con tapa"], ["H-001", 40, "Con tapa"]]);
const litros = (e) => conIndicador(e, "i_litros");

test("complemento: el registro toma de la otra fuente lo que la suya no trae", () => {
  const e = estudio(A(), B()), o = ordenar(e), [uno, dos, tres] = o.registros;
  assert.deepEqual([uno.valores.h_litros, dos.valores.h_litros, tres.valores.h_litros], [40, 60, null]); assert.equal(uno.aportes.h_litros.fila, 1);
  assert.deepEqual(o.registros.map(estadoRegistro), ["estandar", "estandar", "estandar", "unido", "unido"]); assert.equal(revision(e, o).repetidos.length, 0);
  // Litros por persona al día: el promedio de 40 / 4 y 60 / 5 es 11. H-003 no está en la segunda fuente y no entra
  const w = litros(e), c = calcular(w, o, "seguimiento"); assert.deepEqual([c.conDato, c.total, c.cifra.toFixed(1)], [2, 2, "11.0"]);
  assert.deepEqual(noAportan(w, o, "seguimiento").map((x) => [x.fuente.id, x.registros, x.de]), [["oficina", 1, 3]]);
  assert.deepEqual(aporteDe(o, e.fuentes[1]), { registros: 2, conDato: 2, porRevisar: 0, sinDato: 0, repetidos: 0 });
  assert.deepEqual([...new Set(equivalencia(w, "seguimiento", "cierre").razones.map((r) => r.texto.match(/"(.+?)"/)[1]))], ["oficina", "medidor"]);
});
test("complemento: el orden de carga no cambia la cifra", () => {
  const x = [estudio(A(), B()), estudio(B(), A())].map((e) => calcular(litros(e), ordenar(e), "seguimiento")); assert.equal(x[0].cifra, x[1].cifra); assert.equal(x[0].conDato, x[1].conDato);
});
test("complemento: un dato por revisar en la otra fuente deja la cifra por revisar, y su decisión se mide", () => {
  const b = B(); b.filas[1].h_litros = "mucho"; const e = estudio(A(), b); let o = ordenar(e), w = litros(e), c = calcular(w, o, "seguimiento");
  assert.deepEqual([c.conDato, c.pendientes, c.sinDato], [1, 1, 0]); assert.equal(estadoRegistro(o.registros[0]), "revisar");
  e.valores["h_litros|medidor|#1"] = { valor: 40, autor: "Ana Prueba", fecha: "2026-12-31", motivo: "x" }; o = ordenar(e); w = litros(e);
  assert.equal(calcular(w, o, "seguimiento").conDato, 2);
  // Con 5 y 300 litros, los extremos de la variable: el promedio de 5 / 4 y 12, y el de 300 / 4 y 12
  const f = efectos(w, o, "seguimiento").find((y) => y.fuente === "medidor"); assert.deepEqual([f.minimo.toFixed(2), f.maximo.toFixed(2)], ["6.63", "43.50"]);
});
test("complemento: una respuesta distinta en ambas sigue siendo un repetido, y lo elegido conserva el complemento", () => {
  const b = fuente("medidor", ["h_codigo", "h_litros", "h_region"], [["H-001", 40, "Ladera"]]), e = estudio(A(), b); let o = ordenar(e);
  assert.deepEqual(o.registros[0].distinto, ["h_region"]); assert.equal(revision(e, o).repetidos.length, 1); assert.equal(calcular(litros(e), o, "seguimiento").conDato, 1); // la región no afecta los litros
  e.repetidos["seguimiento|H-001"] = { registro: "medidor:0", autor: "Ana Prueba", fecha: "2026-12-31", motivo: "x" }; o = ordenar(e);
  const r = o.registros.find((x) => x.id === "medidor:0"); assert.deepEqual([r.valores.h_region, r.valores.h_integrantes, r.apartado], ["ladera", 4, false]); assert.equal(o.registros[0].valores.h_litros, null);
});
test("complemento: la pregunta que decide puede estar en la otra fuente", () => {
  const a = fuente("oficina", ["h_codigo", "h_tratamiento"], [["H-001", "Hierve"], ["H-002", "Clora"]]), b = fuente("medidor", ["h_codigo", "h_minutos"], [["H-001", ""], ["H-002", ""]]), e = estudio(a, b);
  // H-001 hierve y falta cuántos minutos. En H-002 no correspondía
  assert.deepEqual(revision(e, ordenar(e)).pendientes.map((l) => l.registros[0].codigo), ["H-001"]);
});
test("complemento: Fuentes dice con cuál se completa cada una", () => {
  const e = estudio(A(), B()), o = ordenar(e); assert.deepEqual(e.fuentes.map((f) => unionesDe(o, f)), [[{ nombre: "medidor", n: 2 }], [{ nombre: "oficina", n: 2 }]]);
});
