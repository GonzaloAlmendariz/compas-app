// Concordancia entre personas que evalúan los mismos casos con la ficha.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { alfa, concordancia, concordanciaEnTexto, hojasDeConcordancia } from "../src/dominio/concordancia.js";
import { abrirApp } from "./navegador.mjs";

const F = { nombre: "F", campos: { codigo: "c", nombre: "n", region: "r", tipo: "t", fecha: "f", evaluador: "e" }, catalogos: { region: [], tipo: [{ valor: "a", rotulo: "A" }, { valor: "b", rotulo: "B" }] }, partes: [{ id: "p", nombre: "P", peso: 100 }], niveles: [{ id: "alto", nombre: "Alto", desde: 50 }, { id: "bajo", nombre: "Bajo", desde: 0 }],
  secciones: [{ id: "s", parte: "p", nombre: "S", peso: 100, tipos: [], criterios: [
    { id: "q", columna: "q", texto: "Q", peso: 1, critico: false, clase: "opciones", opciones: [{ valor: "si", rotulo: "Sí", puntos: 100 }, { valor: "no", rotulo: "No", puntos: 0 }, { valor: "na", rotulo: "No aplica", noAplica: true }] },
    { id: "m", columna: "m", texto: "M", peso: 1, critico: false, clase: "numero", minimo: 0, maximo: 10, unidad: "m", tramos: [{ desde: 0, puntos: 0 }, { desde: 5, puntos: 100 }] }] }] };
let i = 0; const r = (c, e, q, m, t = "a") => ({ uuid: `u${++i}`, valores: { c, e, q, m, t } });

test("alfa: el ejemplo de dos personas y diez casos, a mano", () => {
  // Difieren en 4 de 10. Observado 8/20 = 0.4. Hay 14 ceros y 6 unos: esperado 2·14·6/(20·19) = 0.4421. 1 - 0.4/0.4421 = 0.095
  const a = [0, 1, 0, 0, 0, 0, 0, 0, 1, 0], b = [1, 1, 1, 0, 0, 1, 0, 0, 0, 0]; assert.equal(alfa(a.map((x, k) => [x, b[k]])), 0.1);
  assert.equal(alfa([[1, 1], [2, 2]]), 1); assert.equal(alfa([[1, 1], [1, 1]]), null); assert.equal(alfa([[1], [2]]), null); assert.equal(alfa([]), null);
});
test("concordancia: pares por criterio, números por tramo y casos en que difieren", () => {
  const c = concordancia(F, [r("1", "Ana", "si", 6), r("1", "Eva", "si", 9), r("2", "Ana", "si", 6), r("2", "Eva", "no", 6), r("3", "Ana", "no", 1), r("3", "Eva", "no", "")]), [q, m] = c.criterios;
  assert.deepEqual([c.casos, c.registros, c.solos], [3, 6, 0]); assert.deepEqual([q.criterio.id, q.pares, q.coinciden, q.porcentaje], ["q", 3, 2, 66.7]); assert.deepEqual([m.pares, m.coinciden, m.alfa], [2, 2, null]); // 6 y 9 dan los mismos puntos; el vacío no se compara
  assert.deepEqual(q.casos, [{ codigo: "2", respuestas: [{ quien: "Ana", respuesta: "Sí" }, { quien: "Eva", respuesta: "No" }] }]);
  assert.deepEqual(c.puntaje, { pares: 2, media: 25, mayor: 50 }); assert.deepEqual(c.resultado, { pares: 2, coinciden: 2 }); // caso 2: 100 y 50, los dos "Alto"
  assert.equal(concordanciaEnTexto(c), "La ficha se probó con 3 casos evaluados por dos o más personas. Coincidieron en 4 de 5 comparaciones de respuestas (80.0 %) y en 2 de 2 resultados. El criterio con menos coincidencia fue \"Q\" (66.7 %)."); assert.equal(hojasDeConcordancia(c)[1].filas.length, 3);
});
test("concordancia: la misma persona dos veces, un solo registro, tres personas, sin nombre y no aplica", () => {
  const c = concordancia(F, [r("1", "Ana", "si", 6), r("1", "ana", "no", 6), r("2", "Ana", "si", 6), r("3", "Ana", "si", 6), r("3", "Eva", "na", 6), r("3", "Luz", "si", 1), r("", "Ana", "si", 6), r("4", "Ana", "si", 6), r("4", "Eva", "si", 6, "b")]);
  assert.deepEqual([c.casos, c.solos, c.mismaPersona], [1, 3, 1]); assert.deepEqual(c.criterios.map((x) => [x.pares, x.coinciden]), [[3, 1], [3, 1]]); assert.equal(c.sinPersona, false);
  const s = concordancia(F, [r("1", "", "si", 6), r("1", "", "no", 6)]); assert.deepEqual([s.casos, s.sinPersona, s.criterios[0].casos[0].respuestas[1].quien], [1, true, "Registro 2"]); assert.equal(concordanciaEnTexto(concordancia(F, [])), "");
});
test("concordancia en pantalla: se carga aparte, no cambia los resultados, llega al informe y se retira", async () => {
  const a = await abrirApp({ hash: "#ficha" }), subir = (n, b) => a.archivo("Archivo de la prueba", n, b);
  await subir("prueba.xlsx", new Uint8Array(readFileSync("ejemplo/prueba-ejemplo.xlsx"))); assert.match(a.texto("main"), /Casos comparados\s*12/); assert.equal(a.trabajo().registros.length, 91); assert.equal(a.trabajo().prueba.registros.length, 24);
  await a.pulsar("Informes"); assert.match(a.texto(".impreso"), /La ficha se probó con 12 casos evaluados por dos o más personas/);
  await a.pulsar("Ficha"); await a.pulsar("Retirar la prueba"); assert.ok(!a.trabajo().prueba); assert.doesNotMatch(a.texto("main"), /Casos comparados/);
  await subir("mal.csv", new TextEncoder().encode("codigo_productor;tipo_produccion;evaluador;g_cuaderno\nP-1;agricola;Eva;si\n")); assert.match(a.texto('main [role="alert"]'), /ningún código aparece con dos personas/); assert.deepEqual(a.errores, []);
});
