// Un estudio con preguntas y sin ningún indicador: formulario, registros y resultados por pregunta. Las cuentas están hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { camino } from "../src/dominio/medicion/camino.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { conPreguntasSolas, enFormulario, impiden, validarEstandar, variableDe } from "../src/dominio/medicion/estandar.js";
import { calcular, rangoEnTexto } from "../src/dominio/medicion/indicador.js";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { porPregunta, preguntasSolas } from "../src/dominio/medicion/por-pregunta.js";
import { conUso } from "../src/dominio/medicion/sin-uso.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { ESTUDIO_SATISFACCION } from "../src/ejemplo/satisfaccion.js";
import { ESTUDIO_TALLERES } from "../src/ejemplo/talleres.js";
import { faltaParaCargar } from "../src/datos/fuentes.js";
import { abrirApp } from "./navegador.mjs";

const G = ["Mal", "Regular", "Bien"], op = (l, mas = () => ({})) => l.map((rotulo, k) => ({ valor: rotulo.toLowerCase(), rotulo, ...mas(k) }));
const V = [{ id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "¿Código?", ayuda: "", prefijo: "A", cifras: 1 },
  { id: "sede", clase: "opciones", cruce: true, nombre: "Sede", pregunta: "¿Qué sede?", ayuda: "", opciones: op(["Norte", "Sur"]) },
  { id: "trato", clase: "opciones", conserva: true, nombre: "Trato", pregunta: "¿Cómo fue el trato?", ayuda: "", opciones: op(G, (k) => ({ puntos: k + 1 })) },
  { id: "usos", clase: "multiple", conserva: true, nombre: "Usos", pregunta: "¿Qué usó?", ayuda: "", opciones: op(["Sala", "Libros"]) },
  { id: "espera", clase: "entero", conserva: true, nombre: "Espera", pregunta: "¿Cuánto esperó?", ayuda: "", minimo: 0, maximo: 60, unidad: "minutos", tramos: [0] }];
const FILAS = [["A1", "Norte", "Bien", "Sala; Libros", 10], ["A2", "Norte", "Regular", "Sala", 20], ["A3", "Sur", "Bien", "Libros", 0], ["A4", "Sur", "", "Sala", 90], ["A5", "Sur", "Mal", "", 30]];
const ids = V.map((v) => v.id), e = { nombre: "Atención", semilla: "s", revisor: "", continuo: true, uno: "visitante", varios: "visitantes", secciones: [], padron: [], pedidos: [], valores: {}, repetidos: {}, fijada: null, indicadores: [], variables: V,
  fuentes: [{ id: "f", nombre: "Encuesta", archivo: "e.xlsx", cargada: "2026-12-20", medicion: "registro", preguntas: Object.fromEntries(ids.map((v) => [v, "igual"])), sinOpciones: {}, columnas: Object.fromEntries(ids.map((v) => [v, v])), filas: FILAS.map((f) => Object.fromEntries(ids.map((v, k) => [v, f[k]]))) }] }, orden = ordenar(e);
const de = (r, id) => r.preguntas.find((q) => q.v.id === id), redondo = (l) => l.map((x) => (x === null ? null : Number(x.toFixed(1))));

test("sin indicadores: el formulario lleva todas las preguntas y nada impide calcular", () => {
  assert.deepEqual(validarEstandar(e), []); assert.deepEqual(impiden(e), []); assert.deepEqual(enFormulario(e).map((v) => v.id), ids);
  const [h] = xlsform(e, "1"); for (const v of ids) assert.ok(h.filas.some((f) => f.includes(v)), v);
  const vacio = { ...e, variables: V.slice(0, 1), fuentes: [] }; assert.deepEqual(validarEstandar(vacio).map((x) => [x.texto, x.calculo]), [["Falta una pregunta", true]]);
  // Un indicador a medio definir no esconde los resultados de las preguntas que van por sí solas
  assert.equal(conPreguntasSolas(e), true); const a = { id: "i_1", nombre: "", meta: null, tipo: "porcentaje", une: "todas", cond: [], base: [], num: null, den: null }; assert.ok(validarEstandar({ ...e, indicadores: [a] }).length); assert.deepEqual(impiden({ ...e, indicadores: [a] }), []);
});
test("sin indicadores: un archivo se carga si trae el código y alguna pregunta", () => {
  assert.equal(faltaParaCargar(e, { codigo: 0, trato: 1 }, "Otra"), ""); assert.equal(faltaParaCargar(e, { codigo: 0 }, "Otra"), "Falta la columna de alguna pregunta");
});
test("por pregunta: porcentajes sobre quienes tienen dato, promedio de un número y de una escala", () => {
  const r = porPregunta(e, orden, "registro"), t = de(r, "trato"); assert.equal(r.registros, 5);
  assert.deepEqual([t.base, t.sinDato], [[4], 1]); assert.deepEqual(t.filas.map((f) => [f.nombre, f.casos[0], f.valores[0]]), [["Mal", 1, 25], ["Regular", 1, 25], ["Bien", 2, 50]]);
  assert.deepEqual(t.puntos, { valores: [2.25], maximo: 3 }); // (3 + 2 + 3 + 1) ÷ 4
  assert.deepEqual(de(r, "usos").filas.map((f) => [f.casos[0], f.valores[0]]), [[3, 75], [2, 50]]); assert.equal(de(r, "usos").puntos, null); // sala 3 de 4, libros 2 de 4
  const n = de(r, "espera"); assert.deepEqual([n.base, n.sinDato, n.filas[0].valores[0], n.filas[1].valores[0]], [[4], 1, 15, 15]); assert.deepEqual(n.tramos.map((x) => x.n), [1, 1, 1, 1]); // 90 no cabe en 0 a 60 y queda por revisar: (10 + 20 + 0 + 30) ÷ 4
});
test("por pregunta: separadas por un cruce y filtradas", () => {
  const r = porPregunta(e, orden, "registro", { por: "sede" }), t = de(r, "trato"); assert.deepEqual(r.columnas, [{ nombre: "Total", n: 5 }, { nombre: "Norte", n: 2 }, { nombre: "Sur", n: 3 }]);
  assert.deepEqual(t.filas[2].valores, [50, 50, 50]); assert.deepEqual(t.puntos.valores, [2.25, 2.5, 2]); assert.deepEqual(redondo(de(r, "espera").filas[0].valores), [15, 15, 15]); // norte (10 + 20) ÷ 2, sur (0 + 30) ÷ 2
  const s = porPregunta(e, orden, "registro", { filtro: { id: "sede", nombre: "Sur" } }); assert.equal(s.registros, 3); assert.deepEqual(de(s, "trato").puntos.valores, [2]); assert.equal(porPregunta(e, orden, "base"), null);
});
test("el indicador se calcula al final, con una pregunta que ya tiene respuestas", () => {
  assert.deepEqual(preguntasSolas(e).map((v) => v.id), ["sede", "trato", "usos", "espera"]);
  const x = conIndicador({ ...e, ...conUso(e, [{ id: "trato", indicador: true, cruce: false, vals: ["bien"] }]) }), c = calcular(x, ordenar(x), "registro");
  assert.equal(x.indicadores.length, 1); assert.deepEqual([c.si, c.conDato, c.cifra], [2, 4, 50]); assert.deepEqual(preguntasSolas(x).map((v) => v.id), ["usos", "espera"]); assert.equal(variableDe(x, "trato").conserva, true); // si se retira el indicador, la pregunta sigue
});
test("camino: sin indicadores sigue hasta el tablero, y definirlos no detiene a nadie", () => {
  const p = camino(e, { orden, rev: revision(e, orden), errores: [] }).map((x) => `${x.id}:${x.estado}`); assert.deepEqual(p, ["formulario:hecho", "indicadores:espera", "registros:hecho", "revision:sigue", "tablero:hecho", "entregas:espera"]);
});
test("expediente sin indicadores: lleva la base y el libro de códigos", () => {
  const h = expediente(e, orden, { sinCodigos: true, semilla: "s" }).map((x) => x.nombre); assert.ok(h.includes("base")); assert.doesNotMatch(JSON.stringify(expediente(e, orden, { sinCodigos: true, semilla: "s" })), /undefined|NaN/);
});
test("rango de una suma: dice que la cifra es lo registrado y el rango es del total", () => {
  const T = conIndicador(ESTUDIO_TALLERES, ESTUDIO_TALLERES.indicadores[1].id), c = calcular(T, ordenar(T), "registro"); assert.equal(c.cifra, 1096);
  assert.equal(rangoEnTexto(T.indicador, c), "Es lo registrado hasta ahora. Con 3 por revisar, el total quedaría entre 1,099 y 1,276"); assert.equal(rangoEnTexto(T.indicador, { ...c, pendientes: 0 }), "");
});
test("pantallas: una encuesta de satisfacción sin indicadores se lee completa, y al final se calcula uno", async () => {
  const a = await abrirApp({ hash: "#tablero", ejemplo: "satisfaccion" }); assert.match(a.texto("main"), /¿Qué tan satisfecho quedó con su visita\?.*46 visitantes con dato.*3\.8 de 5 puntos/); assert.equal(ESTUDIO_SATISFACCION.indicadores.length, 0);
  await a.pulsar("Resultados"); assert.match(a.texto("main"), /¿Volvería a la biblioteca\?/); await a.pulsar("Entregas"); await a.pulsar("Informes"); assert.match(a.texto("main"), /Resultados por pregunta/);
  await a.pulsar("Tablero"); const t = [...a.d.querySelectorAll(".respuestas")].find((x) => /satisfecho quedó/.test(x.textContent)); await a.pulsar("Calcular un indicador", t);
  const casilla = (n) => [...a.d.querySelectorAll("dialog fieldset label")].find((x) => x.textContent.startsWith(n)).querySelector("input"); assert.ok(casilla("Satisfecho").checked && casilla("Muy satisfecho").checked && !casilla("Regular").checked); assert.match(a.texto(".crear__cifra"), /69\.6 %.*32 de 46 visitantes/); await a.pulsar("Añadir indicador");
  assert.match(a.texto(".tarjeta"), /69\.6 %.*32 de 46/); assert.match(a.texto(".tablero__preguntas"), /Preguntas sin indicador/); assert.doesNotMatch(a.texto(".tablero__preguntas"), /satisfecho quedó/); assert.deepEqual(a.errores, []); a.w.close(); // 19 + 13 = 32 de 46
});
