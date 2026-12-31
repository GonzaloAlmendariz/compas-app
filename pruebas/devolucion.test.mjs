// Devolución a cada responsable: cuentas hechas a mano, sin datos de los demás, y pantalla.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { devolucionesSueltas, escribirDevolucion } from "../src/datos/fichas-docx.js";
import { devolucion, entregasDe } from "../src/dominio/medicion/devolucion.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E, estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", fuente = (id, medicion, filas) => ({ id, nombre: `Lista ${id}`, tipo: "carga", medicion, cargada: "2026-05-04", preguntas: { respuesta: "igual" }, sinOpciones: {}, columnas: { codigo: "codigo", respuesta: "respuesta" }, filas: Object.entries(filas).map(([codigo, respuesta]) => ({ codigo: `0${codigo}`, respuesta })) });
/** Base: "uno" da 1 sí de 3 y "dos" 2 sí de 2 y un caso por revisar. El 03 está en las dos con respuestas distintas. Cierre: solo "tres", de la misma persona que "uno" */
function escuelas() {
  const e = estudioVacio("prueba"); Object.assign(e, { nombre: "Botiquines", uno: "escuela", varios: "escuelas" }); Object.assign(e.indicadores[0], { nombre: "Escuelas con botiquín", cond: [{ id: "c1", v: "respuesta", vals: ["si"] }] }); e.variables[1].pregunta = "¿Tiene botiquín?";
  e.fuentes = [fuente("tres", "cierre", { 21: "si", 22: "si" }), fuente("uno", "base", { 21: "si", 22: "no", 23: "no" }), fuente("dos", "base", { 23: "si", 24: "SÍ", 25: "tal vez" })];
  const p = (f, responsable, medicion) => ({ id: `p_${f}`, nombre: `Lista ${f}`, responsable, medicion, limite: "", fuente: f }); e.pedidos = [p("uno", "Ana Soto", "base"), p("dos", "Luis Paz", "base"), p("tres", "ana soto", "cierre")]; return e;
}
const de = (e) => { const o = ordenar(e); return devolucion(e, o, informe(e, o, HOY)); };
test("devolución: cada responsable con sus fuentes, y sus cifras frente al total de la misma medición", () => {
  const F = de(escuelas()), [ana, luis] = F.fichas, tabla = (x, t) => x.tablas.find((y) => y.titulo.startsWith(t))?.filas.slice(1); assert.deepEqual([F.tipo, F.fichas.map((x) => x.nombre)], ["Devolución de datos por responsable", ["Ana Soto", "Luis Paz"]]);
  assert.deepEqual(tabla(ana, "Información").map((f) => f.slice(0, 3)), [["Lista uno", "Línea base", "3"], ["Lista tres", "Cierre", "2"]]);
  // Con las dos fuentes, el 023 queda por revisar: el total es 2 sí (021 y 024) de 3 con dato. Con "uno" sola no hay nada que resolver: 1 de 3
  assert.deepEqual(tabla(ana, "Cifras"), [["Escuelas con botiquín", "Línea base", "33.3\u00a0% *\n1 de 3", "66.7\u00a0%\n2 de 3", "\u221233.3"], ["Escuelas con botiquín", "Cierre", "100.0\u00a0% *\n2 de 2", "100.0\u00a0%\n2 de 2", "0.0"]]);
  assert.deepEqual(tabla(luis, "Cifras"), [["Escuelas con botiquín", "Línea base", "100.0\u00a0% *\n2 de 2", "66.7\u00a0%\n2 de 3", "+33.3"]]); assert.deepEqual(luis.limites, ["Línea base, Escuelas con botiquín: 1 escuela por revisar o sin dato. La cifra quedaría entre 66.7\u00a0% y 100.0\u00a0%."]);
  assert.equal(tabla(ana, "Respuestas"), undefined); assert.equal(tabla(luis, "Respuestas"), undefined); // "SÍ" es la misma respuesta
});
test("devolución: lo que se registró con otro valor, y una entrega sin responsable va con el nombre de su fuente", () => {
  const F = de(E), x = F.fichas.find((y) => y.nombre === "Tomás Aliaga"); assert.deepEqual(x.tablas.at(-1).filas.slice(1), [["Tratamiento del agua", "1", "Hierve", "2"], ["Tratamiento del agua", "4", "No trata", "2"], ["Tratamiento del agua", "2", "Clora", "1"]]);
  assert.deepEqual(F.fichas.map((y) => y.nombre), ["Levantamiento en Kobo", "Rosa Inga", "Tomás Aliaga", "Levantamiento de cierre"]); assert.equal(de({ ...E, pedidos: [] }).cruce, "Fuente"); assert.equal(de({ ...E, fuentes: E.fuentes.slice(0, 1) }), null); assert.equal(entregasDe({ ...E, pedidos: undefined }).length, 4);
});
test("devolución: el archivo de cada responsable no nombra a los demás ni lleva códigos", () => {
  const F = de(E), texto = (z) => strFromU8(unzipSync(z)["word/document.xml"]), todo = texto(escribirDevolucion(F, HOY)), sueltas = devolucionesSueltas(F, HOY); for (const x of F.fichas) assert.ok(todo.includes(x.nombre));
  assert.deepEqual(sueltas.map(([n]) => n).slice(1, 3), ["rosa_inga.docx", "tomas_aliaga.docx"].map((n) => sueltas.find(([y]) => y.replace(/[-_]/g, "") === n.replace("_", ""))[0]));
  assert.doesNotMatch(texto(sueltas[1][1]), /Tomás|Kobo|Encuesta de otra|H-\d{3}/); assert.match(texto(sueltas[1][1]), /Rosa Inga/);
});
test("devolución en la app: se elige en Fichas y se ve la hoja de cada responsable", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }); await a.pulsar("Fichas"); await a.escribir("Una ficha por", "devolucion"); await new Promise((r) => setTimeout(r, 200)); assert.match(a.texto(".impreso"), /Información recibida.*Rosa Inga.*Preguntas con datos por completar/s); assert.match(a.texto(".informes"), /Descargar 4 archivos/); assert.deepEqual(a.errores, []); a.w.close();
});
