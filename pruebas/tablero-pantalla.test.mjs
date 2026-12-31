import assert from "node:assert/strict";
import { test } from "node:test";
import { camino } from "../src/dominio/medicion/camino.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { ESTUDIO_TALLERES } from "../src/ejemplo/talleres.js";
import { abrirApp } from "./navegador.mjs";

const T = ESTUDIO_TALLERES, pasos = (e, x) => camino(e, x).map((p) => `${p.id}:${p.estado}`);
test("camino: un solo paso sigue, y Entregas nunca se da por hecho", () => {
  const orden = ordenar(T), rev = revision(T, orden);
  assert.deepEqual(pasos(T, { orden, rev, errores: [] }), ["formulario:hecho", "indicadores:hecho", "registros:hecho", "revision:sigue", "tablero:hecho", "entregas:espera"]);
  assert.match(camino(T, { orden, rev, errores: [] })[3].detalle, /^7 datos por revisar$/);
  assert.deepEqual(pasos({ ...estudioVacio("x"), fuentes: [] }, { orden: null, rev: null, errores: ["falta"] }), ["formulario:sigue", "indicadores:espera", "registros:espera", "revision:espera", "tablero:espera", "entregas:espera"]);
  const sin = { ...T, fuentes: [] }, o = ordenar(sin); assert.equal(pasos(sin, { orden: o, rev: revision(sin, o), errores: [] })[2], "registros:sigue");
  const libre = { ...sin, indicadores: [], variables: T.variables.map((v) => ({ ...v, conserva: true })) }; assert.deepEqual(pasos(libre, { orden: null, rev: null, errores: [] }).slice(0, 3), ["formulario:hecho", "indicadores:espera", "registros:sigue"]); // sin indicadores se puede recoger
});
test("tablero: cifra, meta, periodos y grupos salen de los mismos registros", async () => {
  const a = await abrirApp({ hash: "#tablero", ejemplo: "talleres" }), t = (n) => a.d.querySelectorAll(".tarjeta")[n].textContent.replace(/\s+/g, " ");
  assert.equal(a.d.querySelectorAll(".tarjeta").length, 5);
  assert.match(t(0), /58 talleres.*Por alcanzar.*72\.5 % de la meta: 80 talleres o más/); // 58 ÷ 80
  assert.match(a.d.querySelector(".columnas__plano").getAttribute("aria-label"), /acumulado 58 talleres$/);
  assert.match(t(4), /Sin meta/);
  a.w.close();
  assert.deepEqual(a.errores, []);
});
test("tablero: al filtrar una parte no se compara con la meta del total", async () => {
  const a = await abrirApp({ hash: "#tablero", ejemplo: "talleres" }); await a.escribir("Mostrar", JSON.stringify(["distrito", "Quilla"]));
  assert.match(a.texto(".tarjeta"), /12 talleres/); assert.match(a.texto(".tarjeta"), /La meta es del total/); assert.doesNotMatch(a.texto(".tarjeta"), /Por alcanzar/);
  await a.escribir("Mostrar", ""); await a.escribir("Ver por", "distrito"); const n = [...a.d.querySelector(".barras").querySelectorAll("b")].map((x) => parseInt(x.textContent, 10)); assert.equal(n.reduce((x, y) => x + y, 0), 58); // cada taller está en un distrito
  assert.deepEqual(a.errores, []); a.w.close();
});
test("tablero: un periodo negativo baja desde el cero y no se ve como un mes vacío", async () => {
  const e = structuredClone(ESTUDIO_TALLERES), n = (id) => ({ id, clase: "calculada", nombre: "Saldo", pregunta: "", ayuda: "", a: "mujeres", op: "menos", b: "asistentes", unidad: "personas" });
  e.variables.push(n("saldo")); e.indicadores = [{ ...e.indicadores[4], num: "saldo" }];
  const a = await abrirApp({ hash: "#tablero", ejemplo: "talleres", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: e }) }), l = [...a.d.querySelectorAll(".tramo__alto")];
  assert.ok(l.length > 3); for (const x of l) { assert.ok(x.classList.contains("es-negativo")); assert.ok(parseFloat(x.style.height) > 5); assert.ok(parseFloat(x.style.bottom) + parseFloat(x.style.height) < 100.01); }
  assert.equal(a.d.querySelectorAll(".columnas__cero").length, 1); a.w.close(); assert.deepEqual(a.errores, []);
});
