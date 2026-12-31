// Valores de referencia de otra fuente: resta hecha a mano, documentos y pantalla.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirInforme, escribirResumen } from "../src/datos/docx.js";
import { escribirLectura } from "../src/datos/lectura-html.js";
import { laminasDe } from "../src/datos/pptx.js";
import { cambiosDesdeInforme, informe, partesDe, personalesEnTextos, registrarInforme } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { nuevaReferencia, referenciasDe } from "../src/dominio/medicion/referencias.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", con = (referencias, mas = {}) => ({ ...E, informe: { ...E.informe, referencias, ...mas } }), de = (e, sin) => informe(e, ordenar(e), HOY, sin);
const lista = [{ id: "a", indicador: "i_litros", medicion: "", valor: "15", fuente: "" }, { id: "b", indicador: "i_trata", medicion: "base", valor: "62,5", fuente: "Encuesta regional, 2025" }, { id: "c", indicador: "i_trata", medicion: "", valor: "mucho", fuente: "x" }, { id: "d", indicador: "otro", valor: "3", fuente: "x" }];
test("referencias: la diferencia es la cifra del estudio menos la otra, en el orden de los indicadores", () => {
  const l = de(con(lista)).referencias; assert.deepEqual(l.map((x) => [x.medicion, x.cifra, x.valor, x.diferencia, x.fuente]), [["Línea base", "70.0\u00a0%", "62.5\u00a0%", "+7.5", "Encuesta regional, 2025"], ["Cierre", "12.6", "15.0", "\u22122.4", "Fuente sin indicar"]]);
  assert.deepEqual(referenciasDe({ ...E, informe: { referencias: "x" } }), []); assert.equal(de(E).referencias.length, 0); assert.equal(de(con(lista), ["referencias"]).referencias, null); assert.equal(new Set(nuevaReferencia(nuevaReferencia([], "i"), "i").map((x) => x.id)).size, 2);
});
test("referencias: van en el informe, el resumen, la presentación y la página, con su advertencia", () => {
  const M = de(con(lista)), word = (z) => strFromU8(unzipSync(z)["word/document.xml"]); for (const t of [word(escribirInforme(M, HOY)), word(escribirResumen(M, HOY)), escribirLectura(M, HOY), JSON.stringify(laminasDe(M, HOY))]) { assert.match(t, /Valores de referencia/); assert.match(t, /Encuesta regional, 2025/); assert.match(t, /cuenta lo mismo/); }
  assert.doesNotMatch(word(escribirInforme(de(E), HOY)), /Valores de referencia/); assert.ok(partesDe(M, "word").some((p) => p.id === "referencias"));
  const e = con(lista), hecho = { ...e, informe: registrarInforme(e, "word", HOY) }; assert.deepEqual(cambiosDesdeInforme(hecho, "word"), []); hecho.informe = { ...hecho.informe, referencias: lista.slice(1) }; assert.deepEqual(cambiosDesdeInforme(hecho, "word"), ["los textos del equipo"]);
  assert.deepEqual(personalesEnTextos(con([{ ...lista[1], fuente: "Pedir a ana@correo.pe" }]), ordenar(E))["referencia:b"], ["ana@correo.pe"]);
});
test("referencias: en la pantalla se añade un valor, sale en la vista previa y se puede quitar y devolver", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }), espera = () => new Promise((r) => setTimeout(r, 300)); await a.pulsar("Añadir valor"); await a.escribir("Valor de referencia", "sesenta"); assert.match(a.texto("main"), /Escribe solo el número/);
  await a.escribir("Valor de referencia", "60"); await a.escribir("Fuente y año", "Censo de prueba, 2024"); await espera(); assert.match(a.texto(".impreso"), /Censo de prueba, 2024/);
  await a.pulsar("Quitar valor"); await espera(); assert.doesNotMatch(a.texto(".impreso"), /Censo de prueba/); await a.pulsar("Deshacer"); await espera(); assert.match(a.texto(".impreso"), /Censo de prueba/); assert.deepEqual(a.errores, []); a.w.close();
});
test("ficha técnica: registros contados, fecha, padrón y selección del estudio", () => {
  const e = { ...E, periodos: { cierre: "Noviembre de 2026" }, informe: { ...E.informe, muestra: { tipo: "azar" } } }, M = de(e); assert.deepEqual(M.tecnica, [["Unidad de análisis", "Hogar"], ["Línea base", "17 registros"], ["Cierre", "19 registros\nNoviembre de 2026"], ["Padrón", "20 hogares"], ["Selección", "Al azar, caso por caso"], ["Instrumento", "Formulario de 7 preguntas"], ["Fuentes", "4 fuentes"], ["Desagregación", "Grupo, Región y Tamaño del hogar"]]);
  assert.match(strFromU8(unzipSync(escribirInforme(M, HOY))["word/document.xml"]), /Ficha técnica/); assert.ok(!de({ ...E, padron: [] }).tecnica.some(([k]) => k === "Padrón"));
});
