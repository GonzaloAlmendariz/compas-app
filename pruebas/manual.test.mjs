// Manual de aplicación: cómo se registra cada pregunta, a partir del estándar.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { JSDOM } from "jsdom";
import { escribirManual } from "../src/datos/manual-docx.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { comoSeRegistra, manualDeAplicacion } from "../src/dominio/medicion/manual.js";
import { fichaDesdeTabla, formularioDeFicha, hojasDeLaFicha, cuestionarioDeFicha } from "../src/datos/ficha-hojas.js";
import { fichaDesdeXlsform } from "../src/datos/xlsform.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { manualDeFicha } from "../src/dominio/manual-ficha.js";
import { FICHA_EJEMPLO as F } from "../src/ejemplo/ficha.js";
import { ESTUDIO_EJEMPLO as E, estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

globalThis.DOMParser ??= new JSDOM().window.DOMParser;

test("manual: las mismas preguntas y números del cuestionario, con su registro y su uso", () => {
  const P = manualDeAplicacion(E), q = P.secciones.flatMap((s) => s.preguntas), c = cuestionario(E).bloques.flatMap((b) => b.preguntas);
  assert.deepEqual(q.map((x) => [x.n, x.texto]), c.map((x) => [x.n, x.texto])); assert.ok(q.every((x) => x.registro && x.uso));
  assert.equal(q.find((x) => /antes de beberla/.test(x.texto)).registro, "Una sola respuesta: Hierve, Clora, Filtra, No trata."); assert.match(q.find((x) => /minutos/.test(x.texto)).cuando, /^Solo si la respuesta \d+ es "Hierve"/);
  assert.equal(q[0].uso, "Identificación"); assert.match(P.apartados[1].lista[1], /20 hogares en 2 grupos/); assert.equal(manualDeAplicacion(estudioVacio("x")), null);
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
test("manual de la ficha: cada criterio con su registro y su ayuda, sin puntos", () => {
  const P = manualDeFicha(F), q = P.secciones.flatMap((s) => s.preguntas); assert.equal(q.length, F.secciones.flatMap((s) => s.criterios).length); assert.equal(P.sinAyuda.length, q.filter((x) => !x.ayuda).length);
  assert.deepEqual([q[0].registro, q[0].ayuda, q[2].registro], ["Una sola respuesta: Sí, En parte, No.", "Pide ver el cuaderno y revisa las fechas del último mes.", "Número entero de 0 a 6, en reuniones."]); assert.equal(P.secciones[2].cuando, "Tipo de producción: Agrícola");
  assert.doesNotMatch(JSON.stringify(P), /crítico|puntos/i); const x = strFromU8(unzipSync(escribirManual(P, "2026-12-31"))["word/document.xml"]); assert.match(x, /Criterios/); assert.doesNotMatch(x, /undefined|>null|N\.º/);
});
test("ayuda de un criterio: va al formulario y a la ficha en Excel, y vuelve igual", () => {
  const f = structuredClone(F), c = f.secciones.flatMap((s) => s.criterios), de = (x) => x.secciones.flatMap((s) => s.criterios).map((k) => [k.texto, k.ayuda ?? "", k.unidad ?? ""]);
  const survey = formularioDeFicha(f, "2026-12-31")[0].filas; assert.equal(survey.find((x) => x[1] === "g_reuniones")[3], "Compara con la lista de asistencia. En reuniones"); assert.equal(survey.find((x) => x[1] === "a_semilla")[3], "");
  assert.deepEqual(de(fichaDesdeXlsform(escribirXlsx(formularioDeFicha(f, "2026-12-31")), f).ficha), de(f)); assert.deepEqual(de(fichaDesdeTabla(hojasDeLaFicha(f), f).ficha), de(f));
  assert.ok(cuestionarioDeFicha(f).bloques.flatMap((b) => b.preguntas).some((x) => x.ayuda === c[0].ayuda));
});
test("manual de la ficha en pantalla, también sin registros", async () => {
  const a = await abrirApp({ hash: "#informes", guardado: JSON.stringify({ formato: 1, ficha: F, registros: [], correcciones: [], decisiones: {} }) }); await a.pulsar("Manual"); assert.match(a.texto(".impreso"), /Manual de aplicación.*Criterios/); await a.escribir("Preparación de la visita", "Lleva la lista"); assert.match(a.texto(".impreso"), /Lleva la lista/);
  await a.pulsar("Ver Ficha"); assert.match(a.texto("h1"), /Ficha/); assert.deepEqual(a.errores, []);
});
