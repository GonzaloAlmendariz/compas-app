// Un formulario traído de Kobo conserva sus preguntas aunque ningún indicador las use. Con un estudio inventado.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { conservar } from "../src/dominio/medicion/en-lote.js";
import { enFormulario, sinUsar, usoDe, validarEstandar, variableDe } from "../src/dominio/medicion/estandar.js";
import { enBase, enUso } from "../src/dominio/medicion/repeticiones.js";
import { contarSinUso } from "../src/dominio/medicion/sin-uso.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioInicial, estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const HOJAS = [{ nombre: "survey", filas: [["type", "name", "label", "relevant", "constraint", "repeat_count"],
  ["text", "codigo", "Código del hogar", "", "", ""], ["select_one sino", "huerto", "¿Tiene huerto?", "", "", ""], ["integer", "surcos", "¿Cuántos surcos tiene?", "${huerto} = 'si'", ". >= 0 and . <= 40", ""],
  ["select_one sino", "luz", "¿Tiene luz?", "", "", ""], ["integer", "personas", "¿Cuántas personas viven aquí?", "", ". >= 1 and . <= 9", ""],
  ["begin_repeat", "persona", "Persona", "", "", "${personas}"], ["integer", "edad", "¿Qué edad tiene?", "", ". >= 0 and . <= 110", ""], ["end_repeat", "", "", "", "", ""]] },
{ nombre: "choices", filas: [["list_name", "name", "label"], ["sino", "si", "Sí"], ["sino", "no", "No"]] }];
const leido = leerXlsform(HOJAS), ids = leido.preguntas.map((p) => p.variable.id), traer = (conserva) => { const r = traerPreguntas(estudioInicial("x"), leido, ids, true, true, [], conserva).estudio; return { ...r, indicadores: [{ ...estudioVacio("x").indicadores[0], nombre: "Con luz", cond: [{ id: "c1", v: "luz", vals: ["si"] }] }] }; };
const filas = (e) => xlsform(e, "1")[0].filas.map((f) => f[1]);

test("conservar: el formulario sale con todas las preguntas, y sin conservar solo con la que usa el indicador", () => {
  const e = traer(true), solo = traer(false); assert.deepEqual(validarEstandar(e), []);
  assert.deepEqual(enFormulario(solo).map((v) => v.id), ["codigo", "luz"]); assert.deepEqual(enFormulario(e).map((v) => v.id), ["codigo", "huerto", "surcos", "luz", "personas"]);
  for (const n of ["huerto", "surcos", "luz", "personas", "edad"]) assert.equal(filas(e).includes(n), true, n); assert.equal(filas(solo).includes("edad"), false);
  // Siguen marcadas: cuatro no las usa el indicador
  assert.deepEqual(sinUsar(e).map((v) => v.id), ["huerto", "surcos", "personas"]); assert.equal(usoDe(e, variableDe(e, "surcos")), "Sin indicador"); assert.equal(usoDe(e, variableDe(e, "luz")), "Con luz"); assert.equal(contarSinUso(e), "Van en el formulario y sus resultados se muestran por pregunta."); assert.equal(contarSinUso(solo), "No entran al formulario.");
  // Por integrante: se pregunta en Kobo, y al cargar una fuente no se pide porque ningún indicador la resume
  assert.deepEqual([enUso(e).map((r) => r.preguntas.length), enBase(e).length], [[1], 0]);
});
test("conservar: una por una se decide cuáles quedan, y la que abre otra pregunta sigue mientras esa esté", () => {
  const e = conservar(traer(true), ["huerto", "personas"], false); assert.equal(e.n, 2);
  assert.deepEqual(enFormulario(e.e).map((v) => v.id), ["codigo", "huerto", "surcos", "luz", "personas"]); // el huerto abre los surcos, y las personas cuentan las edades
  const f = conservar(e.e, ["surcos"], false).e; assert.deepEqual(enFormulario(f).map((v) => v.id), ["codigo", "luz", "personas"]); assert.equal(contarSinUso(f), "1 va en el formulario y 3 no.");
});
test("conservar: una pregunta por integrante que solo se conserva también se revisa antes de descargar", () => {
  const e = traer(true), con = (c) => ({ ...e, repeticiones: e.repeticiones.map((r) => ({ ...r, preguntas: r.preguntas.map((p) => ({ ...p, ...c })) })) }), textos = (x) => validarEstandar(x).map((y) => y.texto).join();
  assert.match(textos(con({ minimo: 20, maximo: 10 })), /necesita un mínimo menor que el máximo/); assert.equal(textos(con({ minimo: 20, maximo: 10, conserva: undefined })), "");
});
test("conservar: la ficha en Excel y el propio XLSForm lo devuelven", () => {
  const e = traer(true), x = fichaDesdeHojas(hojasDeFicha(e)); assert.deepEqual(filas({ ...e, ...x }), filas(e));
  const otra = leerXlsform(xlsform(e, "1")); assert.deepEqual(otra.preguntas.map((p) => p.variable.id), ["huerto", "surcos", "luz", "personas"]);
});
test("conservar: al traer un XLSForm viene marcado, y en el formulario se eligen cuáles quitar", async () => {
  const a = await abrirApp({ hash: "#estandar-formulario" }); await a.pulsar("Traer preguntas"); await a.archivo("XLSForm existente", "hogares.xlsx", escribirXlsx(HOJAS));
  assert.match(a.texto("main"), /sus resultados se muestran por pregunta/); await a.pulsar(/^Añadir \d+ preguntas/); assert.match(a.texto("main"), /preguntas sin indicador/);
  await a.pulsar("Elegir cuáles quitar"); const lote = () => a.d.querySelector(".lote"); assert.match(a.texto(".lote"), /Ninguna elegida/); assert.doesNotMatch(a.texto(".lote"), /¿En qué región/);
  const fila = (t) => [...lote().querySelectorAll(".lote__fila")].find((x) => x.textContent.includes(t)).querySelector("input"); await a.pulsar(fila("surcos")); await a.pulsar("Retirar", lote()); assert.doesNotMatch(a.texto(".lote"), /surcos/); assert.match(a.texto(".lote"), /¿Tiene luz\?/);
  await a.pulsar(fila("luz")); await a.pulsar("Excluir del formulario", lote()); await a.pulsar("Terminar"); assert.match(a.texto("main"), /Fuera del formulario/); assert.deepEqual(a.errores, []); a.w.close();
});
