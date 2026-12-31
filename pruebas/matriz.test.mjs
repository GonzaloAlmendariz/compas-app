// Matriz de indicadores: lo que escribe el equipo y lo que sale del estudio.
import assert from "node:assert/strict";
import { test } from "node:test";
import { tablasDelPlan } from "../src/datos/plan-docx.js";
import { hojasDeMatriz, matriz, momentos, porResultado, resultadosEscritos } from "../src/dominio/medicion/matriz.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { planDeMedicion } from "../src/dominio/medicion/plan.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

test("matriz: junta los indicadores de cada resultado y toma la línea base del cálculo", () => {
  const [a, b, c] = E.indicadores.map((i) => i.id), e = { ...E, informe: { matriz: { [a]: { resultado: "Agua segura", supuestos: "Hay cloro en los puestos" }, [c]: { resultado: "Agua segura ", frecuencia: "Anual" } } } }, o = ordenar(e), P = planDeMedicion(e, o), l = matriz(e, P, o);
  assert.deepEqual(l.slice(0, 3).map((x) => x.id), [a, c, b]); assert.equal(l[0].base, "70.0\u00a0%\n10 hogares con dato"); assert.equal(l[0].meta, "80\u00a0% o más"); assert.equal(l[0].frecuencia, "Línea base, seguimiento y cierre"); assert.equal(l[1].frecuencia, "Anual"); assert.match(l[0].responsable, /Rosa Inga/); assert.match(l[0].medio, /Levantamiento en Kobo/);
  assert.deepEqual(resultadosEscritos(e), ["Agua segura"]); assert.deepEqual(tablasDelPlan(P).indicadores.slice(1).map((f) => f[0]).slice(0, 3), ["Agua segura", "", "Sin indicar"]); assert.deepEqual(P.indicadores[0].ficha[0], ["Objetivo o resultado", "Agua segura"]);
  const h = hojasDeMatriz(P, l)[0].filas; assert.equal(h[0].at(-1).v, "Supuestos y riesgos"); assert.equal(h[3][0].v, "Sin indicar"); assert.equal(hojasDeMatriz(P, l.map((x) => ({ ...x, supuestos: "" })))[0].filas[0].at(-1).v, "Responsable");
});
test("matriz: sin datos no inventa la línea base", () => {
  const e = { ...E, fuentes: [], pedidos: [], informe: {} }, P = planDeMedicion(e), [x] = matriz(e, P); assert.deepEqual([x.base, x.medio, x.frecuencia, x.responsable], ["Sin dato", "Sin fuentes previstas", "Sin definir", "Sin responsable"]); assert.equal(momentos(e), "");
  assert.equal(tablasDelPlan(P).indicadores[0].length, 3); assert.deepEqual(porResultado([1, 2, 3], (n) => (n === 1 ? "" : "r")), [2, 3, 1]);
});
test("matriz en la app: se escribe, llega al plan y se descarga", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }); await a.pulsar("Plan"); const g = a.d.querySelector('[role="group"][aria-label="Hogares que tratan el agua que beben"]');
  await a.escribir("Objetivo o resultado", "Familias con agua segura", g); assert.match(a.texto(".impreso"), /Familias con agua segura/); await a.pulsar("Descargar matriz en Excel"); assert.match(a.descargas.at(-1).nombre, /^matriz-.*\.xlsx$/); assert.deepEqual(a.errores, []);
});
