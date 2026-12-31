// Preguntas de evaluación: orden, cifras que las responden, textos pendientes y archivos.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirInforme } from "../src/datos/docx.js";
import { escribirLectura } from "../src/datos/lectura-html.js";
import { escribirPlan } from "../src/datos/plan-docx.js";
import { laminasDe } from "../src/datos/pptx.js";
import { cambiosDesdeCopia, registrarCopia } from "../src/dominio/medicion/entregas.js";
import { conPregunta, nuevaPregunta, preguntasDeEvaluacion } from "../src/dominio/medicion/evaluacion.js";
import { cambiosDesdeInforme, faltanTextos, informe, partesDe, personalesEnTextos, registrarInforme } from "../src/dominio/medicion/informe.js";
import { hojasDeMatriz } from "../src/dominio/medicion/matriz.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { planDeMedicion } from "../src/dominio/medicion/plan.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", [uno, dos] = E.indicadores.map((i) => i.id), nombre = E.indicadores[0].nombre;
const con = (evaluacion, mas = {}) => ({ ...E, informe: { ...E.informe, evaluacion, ...mas } });
const lista = [
  { id: "a", texto: "¿Qué cambió?", criterio: "Impacto", indicadores: [uno, "retirado"], respuesta: `Llegó a {${nombre}: cierre}.` },
  { id: "b", texto: "¿Fue útil?", criterio: "", indicadores: [], respuesta: "" }, { id: "c", texto: " ", criterio: "", indicadores: [], respuesta: "" },
  { id: "d", texto: "¿Se alcanzó la meta?", criterio: "Eficacia", indicadores: [uno, dos], respuesta: "Sí." },
];
const word = (z) => strFromU8(unzipSync(z)["word/document.xml"]).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("preguntas de evaluación: van por criterio, sin las vacías ni los indicadores retirados", () => {
  const l = preguntasDeEvaluacion(con(lista)); assert.deepEqual(l.map((q) => [q.numero, q.id, q.indicadores.length]), [[1, "d", 2], [2, "a", 1], [3, "b", 0]]);
  assert.deepEqual(preguntasDeEvaluacion({ ...E, informe: { evaluacion: "x" } }), []); assert.deepEqual(preguntasDeEvaluacion(E), preguntasDeEvaluacion(con(undefined)));
  const n = nuevaPregunta(nuevaPregunta()); assert.equal(new Set(n.map((q) => q.id)).size, 2); assert.equal(conPregunta(n, n[1].id, { texto: "Hola" })[1].texto, "Hola"); assert.equal(n[1].texto, "");
});
test("preguntas de evaluación en el informe: cifras del cálculo, respuesta con cifras al día y aviso sin causa", () => {
  const e = con(lista), M = informe(e, ordenar(e), HOY), q = M.evaluacion.find((x) => x.id === "a"), cifra = M.indicadores[0].pc(M.indicadores[0].ultima.cifra);
  assert.equal(q.respuesta, `Llegó a ${cifra}.`); assert.match(q.nota, /no estiman el efecto causal/); assert.match(M.evaluacion[2].nota, /otra información/);
  const t = word(escribirInforme(M, HOY)); for (const x of ["1. ¿Se alcanzó la meta?", "Criterio: impacto", `Llegó a ${cifra}.`, "[Pendiente: respuesta]"]) assert.ok(t.replaceAll("\u00a0", " ").includes(x.replaceAll("\u00a0", " ")), x);
  const h = escribirLectura(M, HOY); assert.ok(h.includes("¿Se alcanzó la meta?")); assert.ok(!h.includes("¿Fue útil?")); // sin respuesta no va en la página
  const titulos = laminasDe(M, HOY).flatMap((l) => l.piezas ?? l).filter((x) => x.titulo).map((x) => x.parrafos[0][0][0]); assert.ok(titulos.includes("2. ¿Qué cambió?")); assert.ok(!titulos.some((x) => x.includes("útil")));
});
test("preguntas de evaluación: cuentan como texto pendiente, desactualizan el informe y se pueden quitar", () => {
  const e = con(lista), pide = (x, a) => faltanTextos(x, a).some((t) => t.id === "evaluacion"); assert.ok(pide(e, "word")); assert.ok(!pide(e, "seguimiento")); assert.ok(!pide(con([lista[0], lista[3]]), "word"));
  const hecho = { ...e, informe: registrarInforme(e, "word", HOY) }; assert.deepEqual(cambiosDesdeInforme(hecho, "word"), []);
  const otro = { ...hecho, informe: { ...hecho.informe, evaluacion: conPregunta(lista, "b", { respuesta: "Sí" }) } }; assert.deepEqual(cambiosDesdeInforme(otro, "word"), ["los textos del equipo"]);
  assert.deepEqual(cambiosDesdeCopia({ ...otro, copia: registrarCopia(hecho, HOY) }), ["los textos del informe"]);
  const M = informe(e, ordenar(e), HOY); for (const a of ["word", "presentacion", "lectura"]) assert.ok(partesDe(M, a).some((p) => p.id === "evaluacion"), a);
  const sin = informe(e, ordenar(e), HOY, ["evaluacion"]); assert.equal(sin.evaluacion, null); assert.ok(!word(escribirInforme(sin, HOY)).includes("Preguntas de evaluación")); assert.ok(!pide(con(lista, { fuera: ["evaluacion"] }), "word"));
});
test("preguntas de evaluación: un teléfono en la respuesta se avisa", () => {
  const e = con([{ ...lista[1], respuesta: "Llamar al 987654321" }]); assert.deepEqual(Object.keys(personalesEnTextos(e, ordenar(e))), ["evaluacion:b"]);
});
test("matriz de evaluación en el plan y en Excel", () => {
  const P = planDeMedicion(con(lista), null); assert.deepEqual(P.evaluacion[0], ["Criterio", "Pregunta de evaluación", "Indicadores", "Preguntas del formulario"]);
  assert.equal(P.evaluacion[2][2], nombre); assert.equal(P.evaluacion[3][0], "Sin criterio"); assert.ok(P.pendientes.includes("1 pregunta de evaluación no tiene indicadores."));
  assert.ok(word(escribirPlan(P, HOY)).includes("¿Se alcanzó la meta?")); assert.ok(hojasDeMatriz(P, []).some((h) => h.nombre === "evaluacion")); assert.equal(planDeMedicion(E, null).evaluacion, null);
});
test("pantalla: añadir una pregunta, escribirla, quitarla y deshacer", async () => {
  // La vista previa se actualiza poco después de escribir
  const al = (t) => new Promise((r) => setTimeout(r, t)), a = await abrirApp({ hash: "#entregas-informes" }), d = a.w.document, hay = (t) => [...d.querySelectorAll("button")].some((b) => b.textContent.trim() === t);
  await a.pulsar("Añadir pregunta"); assert.match(a.texto(".matriz summary"), /^Pregunta sin escribir/);
  await a.escribir("Pregunta", "¿Se alcanzó la meta?"); await al(300); assert.match(a.texto(".matriz summary"), /^¿Se alcanzó la meta\?/); assert.match(a.texto(".impreso"), /1\. ¿Se alcanzó la meta\?/);
  await a.pulsar("Quitar pregunta"); await al(300); assert.ok(!hay("Quitar pregunta")); assert.doesNotMatch(a.texto(".impreso"), /Preguntas de evaluación/);
  await a.pulsar("Deshacer"); await al(300); assert.ok(hay("Quitar pregunta")); assert.match(a.texto(".impreso"), /¿Se alcanzó la meta\?/);
});
