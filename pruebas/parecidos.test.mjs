import assert from "node:assert/strict";
import { test } from "node:test";
import { calcular, comparar } from "../src/dominio/medicion/indicador.js";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { difierenEnUna } from "../src/dominio/medicion/opciones-parecidas.js";
import { codigosParecidos, unirCodigos } from "../src/dominio/medicion/parecidos.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { unirCopia } from "../src/dominio/medicion/unir.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const T = "h_tratamiento", fuente = (id, medicion, l) => ({ id, nombre: `Hoja ${id}`, archivo: `${id}.csv`, cargada: "2026-03-01", medicion, columnas: { h_codigo: "Escuela", [T]: "Agua" }, preguntas: {}, sinOpciones: {}, filas: l.map(([c, t]) => ({ h_codigo: c, [T]: t })) });
const E = { ...ESTUDIO_EJEMPLO, semilla: "s", ejemplo: false, revisor: "Ana", variables: ESTUDIO_EJEMPLO.variables.map((v) => (v.clase === "codigo" ? { ...v, prefijo: "", cifras: 0 } : v)), padron: [], pedidos: [], informadas: [], notas: [], reglas: [], valores: {}, repetidos: {}, mantenidos: {}, fijada: null,
  fuentes: [fuente("a", "base", [["San Martín de Porres", "Hierve"], ["LM-014", "Hierve"], ["LM-015", "No trata"], ["Los Ángeles", "Clora"], ["I.E. 1021", "Clora"]]), fuente("b", "cierre", [["SAN MARTIN DE PORRES", "Clora"], ["LM 14", "Clora"], ["LM-016", "Clora"], ["Los Angles", "No trata"], ["IE 1022", "Hierve"]])] };

test("una letra de diferencia", () => {
  for (const [a, b, x] of [["casa", "cosa", true], ["casa", "casas", true], ["casa", "csaa", true], ["casa", "casa", false], ["casa", "peso", false], ["ab", "abcd", false], ["", "a", true]]) assert.equal(difierenEnUna(a, b), x, `${a} ${b}`);
});
test("se reconocen los que se escriben de otra forma y no los que tienen otro número", () => {
  const l = codigosParecidos(E, ordenar(E)); assert.deepEqual(l.map((g) => [g.queda, ...g.otros]), [["SAN MARTÍN DE PORRES", "SAN MARTIN DE PORRES"], ["LM-014", "LM 14"], ["LOS ÁNGELES", "LOS ANGLES"]]); // LM-015 y LM-016, o 1021 y 1022, son otros
  assert.deepEqual(codigosParecidos({ ...E, distintos: [l[1].clave] }, ordenar(E)).length, 2);
  assert.deepEqual(codigosParecidos({ ...E, variables: ESTUDIO_EJEMPLO.variables }, ordenar(E)), []); // con un formato fijo no hace falta
  const mismo = { ...E, fuentes: [...E.fuentes, fuente("c", "cierre", [["Los Ángeles", "Clora"]])] }; assert.deepEqual(codigosParecidos(mismo, ordenar(mismo)).length, 2); // los dos están en el cierre: son dos casos
});
test("al unirlos, el caso está en las dos mediciones y la cifra no cambia; se puede deshacer", () => {
  const panel = (e) => { const w = conIndicador(e, e.indicadores[0].id), o = ordenar(e); return [new Set(o.registros.map((r) => r.codigo)).size, calcular(w, o, "cierre").cifra]; };
  assert.deepEqual(panel(E), [10, 80]); const u = { ...E, ...unirCodigos(E, codigosParecidos(E, ordenar(E)), { autor: "Ana", fecha: "2026-03-01" }) }; assert.deepEqual(panel(u), [7, 80]); // Clora, Clora, Clora, No trata, Hierve: 4 de 5
  assert.equal(codigosParecidos(u, ordenar(u)).length, 0); assert.equal(u.fuentes, E.fuentes); assert.match(Object.values(u.valores)[0].motivo, /es el mismo caso que/); assert.ok(comparar);
  assert.deepEqual(unirCopia({ ...E, distintos: ["x"] }, { ...E, distintos: ["y", "x"] }).cambio.distintos, ["x", "y"]);
});
test("pantalla: Revisión y la página de inicio los muestran", async () => {
  const guardado = JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: E }), i = await abrirApp({ hash: "#inicio", guardado }); assert.match(i.texto("main"), /3 casos parecen tener el código escrito de más de una forma/); i.w.close();
  const a = await abrirApp({ hash: "#decisiones", guardado }); assert.match(a.texto("[aria-label='Códigos parecidos']"), /LM-014 Hoja a, línea base/);
  await a.pulsar("Unir 2 que solo cambian en signos o tildes"); assert.equal(Object.keys(a.trabajo().estudio.valores).length, 2); await a.pulsar("Deshacer");
  await a.pulsar("Son distintos: LM-014"); assert.equal(a.trabajo().estudio.distintos.length, 1); await a.pulsar("Es el mismo caso: SAN MARTÍN DE PORRES"); await a.pulsar("Es el mismo caso: LOS ÁNGELES"); assert.equal(a.d.querySelector("[aria-label='Códigos parecidos']"), null); assert.match(a.texto(".historial"), /Resueltos 2/);
  await a.pulsar("Deshacer"); assert.match(a.texto("[aria-label='Códigos parecidos']"), /LOS ANGLES/); assert.deepEqual(a.errores, []); a.w.close();
});
