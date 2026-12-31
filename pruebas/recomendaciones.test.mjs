// Recomendaciones en tabla: orden, cifra vigente de sus indicadores, documentos y pantalla.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirInforme, escribirResumen } from "../src/datos/docx.js";
import { escribirLectura } from "../src/datos/lectura-html.js";
import { laminasDe } from "../src/datos/pptx.js";
import { cambiosDesdeInforme, faltanTextos, informe, personalesEnTextos, registrarInforme } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { nuevaRecomendacion, recomendacionesDe, tablaDeRecomendaciones } from "../src/dominio/medicion/recomendaciones.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", con = (l) => ({ ...E, informe: { ...E.informe, textos: { ...E.informe?.textos, recomendaciones: "" }, recomendaciones: l } }), de = (e) => informe(e, ordenar(e), HOY), word = (z) => strFromU8(unzipSync(z)["word/document.xml"]);
const lista = [{ id: "a", texto: "Repetir la visita", prioridad: "", dirigida: "", plazo: "" }, { id: "b", texto: "Entregar recipientes", prioridad: "Media", dirigida: "Comités de agua", plazo: "Marzo de 2027", indicadores: ["i_litros", "no-existe"] }, { id: "c", texto: " " }, { id: "d", texto: "Medir otra vez", prioridad: "Alta", indicadores: ["i_trata"] }];
test("recomendaciones: van por prioridad, sin las vacías, con la cifra de la última medición", () => {
  assert.deepEqual(recomendacionesDe(con(lista)).map((x) => x.id), ["d", "b", "a"]); const M = de(con(lista)), trata = M.indicadores.find((x) => x.id === "i_trata"), t = tablaDeRecomendaciones(M.recomendaciones);
  assert.deepEqual(t.filas[0], ["Recomendación", "Dirigida a", "Prioridad", "Plazo", "Sustento"]); assert.equal(t.filas[1][4], `${trata.indicador}: ${trata.pc(trata.ultima.cifra)}, cierre`); assert.match(t.filas[2][4], /: 12\.6, cierre$/); assert.equal(t.filas[3][4], ""); assert.equal(t.anchos.reduce((a, b) => a + b), 100);
  assert.deepEqual(tablaDeRecomendaciones(de(con([lista[0]])).recomendaciones), { filas: [["Recomendación"], ["Repetir la visita"]], anchos: [100] }); assert.equal(tablaDeRecomendaciones(de(E).recomendaciones), null);
  assert.deepEqual(recomendacionesDe({ informe: { recomendaciones: "x" } }), []); assert.equal(new Set(nuevaRecomendacion(nuevaRecomendacion([])).map((x) => x.id)).size, 2);
});
test("recomendaciones: van en los cinco archivos, y con la tabla el texto ya no figura como pendiente", () => {
  const e = con(lista), M = de(e); for (const t of [word(escribirInforme(M, HOY)), word(escribirResumen(M, HOY)), escribirLectura(M, HOY), JSON.stringify(laminasDe(M, HOY))]) { assert.match(t, /Dirigida a/); assert.match(t, /Entregar recipientes/); assert.doesNotMatch(t, /Pendiente: recomendaciones/); }
  assert.match(word(escribirInforme(de(con([])), HOY)), /Pendiente: recomendaciones/); assert.ok(faltanTextos(con([]), "word").some((x) => x.id === "recomendaciones")); assert.ok(!faltanTextos(e, "word").some((x) => x.id === "recomendaciones"));
  const hecho = { ...e, informe: registrarInforme(e, "word", HOY) }; assert.deepEqual(cambiosDesdeInforme(hecho, "word"), []); hecho.informe = { ...hecho.informe, recomendaciones: lista.slice(1) }; assert.deepEqual(cambiosDesdeInforme(hecho, "word"), ["los textos del equipo"]);
  assert.deepEqual(personalesEnTextos(con([{ ...lista[1], dirigida: "ana@correo.pe" }]), ordenar(E))["recomendacion:b"], ["ana@correo.pe"]);
});
test("recomendaciones: en la pantalla se añade una, se liga a un indicador y sale en la vista previa", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }), espera = () => new Promise((r) => setTimeout(r, 300)); await a.pulsar("Añadir recomendación"); await a.escribir("Dirigida a", "Comités de prueba"); await a.escribir("Prioridad", "Alta");
  const grupo = a.d.querySelector('[role="group"][aria-label="Recomendación 1"]'), campo = grupo.querySelector("textarea"); Object.getOwnPropertyDescriptor(a.w.HTMLTextAreaElement.prototype, "value").set.call(campo, "Repartir recipientes con tapa"); campo.dispatchEvent(new a.w.Event("input", { bubbles: true })); await espera();
  assert.match(a.texto("main"), /1 sin indicador/); grupo.querySelector('input[type="checkbox"]').click(); await espera(); assert.doesNotMatch(a.texto("main"), /1 sin indicador/); assert.match(a.texto(".impreso"), /Repartir recipientes con tapa.*Comités de prueba.*Alta.*cierre/s);
  await a.pulsar("Quitar recomendación"); await espera(); assert.doesNotMatch(a.texto(".impreso"), /Repartir recipientes/); await a.pulsar("Deshacer"); await espera(); assert.match(a.texto(".impreso"), /Repartir recipientes/); assert.deepEqual(a.errores, []); a.w.close();
});
