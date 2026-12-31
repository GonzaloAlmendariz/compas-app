// Portada de los informes: versión, entregable, quién lo elaboró y para quién.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirInforme, escribirResumen } from "../src/datos/docx.js";
import { escribirPresentacion } from "../src/datos/pptx.js";
import { cambiosDesdeInforme, conTextos, informe, registrarInforme } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { conPortada, creditos } from "../src/dominio/medicion/portada.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", con = (portada, revisor = "Ana Soto") => ({ ...structuredClone(ESTUDIO_EJEMPLO), revisor, informe: { textos: {}, ...(portada && { portada }) } }), plano = (b, parte) => strFromU8(unzipSync(b)[parte]).replace(/<\/(?:w|a):p>/g, "\n").replace(/<[^>]+>/g, "");
test("portada: sin datos queda como antes, y con datos cada uno lleva su rótulo", () => {
  assert.deepEqual(creditos(con()), ["Ana Soto"]); assert.deepEqual(creditos(con(null, "")), []);
  assert.deepEqual(creditos(con({ entregable: " Producto  3 ", encargo: "Programa Agua" })), ["Producto 3", "Elaborado por Ana Soto", "Preparado para Programa Agua"]); assert.deepEqual(creditos(con({ elaborado: "Equipo Ribera" })), ["Elaborado por Equipo Ribera"]);
  assert.equal(conPortada(con({ version: "final" }), "Informe de cierre").tipo, "Informe de cierre. Versión final"); assert.equal(conPortada(con({ version: "otra" }), "Informe").tipo, "Informe");
});
test("portada: una versión preliminar se indica al pie de cada página y cada lámina, y la final no", () => {
  const de = (portada) => { const e = con(portada); return informe(e, ordenar(e), HOY); }, M = de({ version: "preliminar", entregable: "Producto 3" }), F = de({ version: "final" });
  const w = escribirInforme(M, HOY); assert.match(plano(w, "word/document.xml"), /Informe de línea base y cierre\. Versión preliminar\n[\s\S]*Producto 3\nElaborado por Ana Soto\n/); assert.match(plano(w, "word/footer1.xml"), /Versión preliminar/); assert.match(plano(escribirResumen(M, HOY), "word/document.xml"), /Resumen de línea base y cierre\. Versión preliminar\. 31 dic 2026/);
  assert.match(plano(escribirPresentacion(M, HOY), "ppt/slides/slide2.xml"), /Versión preliminar/); assert.doesNotMatch(plano(escribirInforme(F, HOY), "word/footer1.xml"), /Versión/);
  assert.equal(conTextos(M, con({ version: "final" })).tipo, "Informe de línea base y cierre. Versión final"); // al cambiarla no se acumulan
});
test("portada: cambiarla deja el informe descargado por actualizar", () => {
  const e = con(); e.informe = registrarInforme(e, "word", HOY); assert.deepEqual(cambiosDesdeInforme(e, "word"), []); e.informe = { ...e.informe, portada: { version: "final" } }; assert.deepEqual(cambiosDesdeInforme(e, "word"), ["los textos del equipo"]);
});
test("pantalla: la portada se escribe y se ve en la vista previa", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }); await a.escribir("Preparado para", "Programa Agua"); await a.espera(400); assert.match(a.texto(".impreso"), /Preparado para Programa Agua/); assert.deepEqual(a.errores, []); a.w.close();
});
test("pantalla: los informes de la ficha tienen su propia portada", async () => {
  const a = await abrirApp({ hash: "#informes" }); await a.escribir("Entregable", "Producto 2"); const v = [...a.d.querySelectorAll("label")].find((x) => x.textContent.startsWith("Versión")), s = v.querySelector("select") ?? a.d.getElementById(v.htmlFor); s.value = "preliminar"; s.dispatchEvent(new a.w.Event("change", { bubbles: true })); await a.espera(400);
  assert.match(a.texto(".impreso"), /Informe consolidado de evaluación\. Versión preliminar[\s\S]*Producto 2/); await a.pulsar("Descargar informe"); assert.match(plano(new Uint8Array(await a.descargas.at(-1).arrayBuffer()), "word/footer1.xml"), /Versión preliminar/); assert.deepEqual(a.errores, []); a.w.close();
});
