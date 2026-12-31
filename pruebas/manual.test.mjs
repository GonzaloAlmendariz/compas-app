// Manual de aplicación: cómo se registra cada pregunta, a partir del estándar.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { JSDOM } from "jsdom";
import { escribirManual } from "../src/datos/manual-docx.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { comoSeRegistra, manualDeAplicacion } from "../src/dominio/medicion/manual.js";
import { ESTUDIO_EJEMPLO as E, estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

test("manual: las mismas preguntas y números del cuestionario, con su registro y su uso", () => {
  const P = manualDeAplicacion(E), q = P.secciones.flatMap((s) => s.preguntas), c = cuestionario(E).bloques.flatMap((b) => b.preguntas);
  assert.deepEqual(q.map((x) => [x.n, x.texto]), c.map((x) => [x.n, x.texto])); assert.ok(q.every((x) => x.registro && x.uso));
  assert.equal(q.find((x) => /antes de beberla/.test(x.texto)).registro, "Una sola respuesta: Hierve, Clora, Filtra, No trata."); assert.match(q.find((x) => /minutos/.test(x.texto)).cuando, /^Solo si la respuesta \d+ es "Hierve"/);
  assert.equal(q[0].uso, "Identificación"); assert.match(P.identificacion[1], /20 hogares en 2 grupos/); assert.equal(manualDeAplicacion(estudioVacio("x")), null);
});
test("manual: cómo se registra cada clase de respuesta", () => {
  const o = (...l) => l.map((rotulo) => ({ rotulo, sola: rotulo === "Ninguna" }));
  assert.equal(comoSeRegistra({ clase: "multiple", opciones: o("Radio", "Televisor", "Ninguna") }), 'Todas las que correspondan: Radio, Televisor, Ninguna. "Ninguna" no se combina con otras.');
  assert.equal(comoSeRegistra({ clase: "entero", regla: "De 1 a 20", unidad: "personas" }), "Número entero de 1 a 20, en personas."); assert.equal(comoSeRegistra({ clase: "entero", regla: "De 0 a 5", decimales: true }), "Número de 0 a 5.");
  assert.equal(comoSeRegistra({ clase: "codigo", prefijo: "H", cifras: 3 }, 20), "H, guion y 3 cifras. Se copia de la lista de casos previstos."); assert.equal(comoSeRegistra({ clase: "codigo", cifras: 0 }), "Texto.");
});
test("manual en Word y en la app", async () => {
  const x = strFromU8(unzipSync(escribirManual(manualDeAplicacion(E), "2026-12-31"))["word/document.xml"]); assert.equal(new JSDOM(x, { contentType: "text/xml" }).window.document.querySelector("parsererror"), null); assert.match(x, /Identificación del caso/); assert.doesNotMatch(x, /undefined|null/);
  const a = await abrirApp({ hash: "#entregas-informes" }); await a.pulsar("Manual"); assert.match(a.texto(".impreso"), /Manual de aplicación.*Indicaciones generales.*Comprobaciones antes de terminar/); await a.escribir("Presentación y consentimiento", "Buenos días"); assert.match(a.texto(".impreso"), /Buenos días/);
  await a.pulsar("Descargar manual"); assert.match(a.descargas.at(-1).nombre, /^manual-.*\.docx$/); assert.deepEqual(a.errores, []);
});
