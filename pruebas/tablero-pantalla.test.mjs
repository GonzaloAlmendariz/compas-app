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
  const a = await abrirApp({ hash: "#tablero", ejemplo: "talleres" }), otras = () => [...a.d.querySelectorAll(".principal__otras button")], grande = () => a.texto(".principal__cifra");
  assert.equal(otras().length, 5);
  assert.match(grande(), /58 talleres.*Por alcanzar.*72\.5 % de la meta: 80 talleres o más/); // 58 ÷ 80
  assert.match(a.d.querySelector(".principal__cifra .celda-t__plano").getAttribute("aria-label"), /58$/);
  await a.pulsar(otras()[4]); assert.match(grande(), /Asistentes por taller.*19\.9/); assert.doesNotMatch(grande(), /meta/i);
  a.w.close();
  assert.deepEqual(a.errores, []);
});
test("tablero: al filtrar una parte no se compara con la meta del total", async () => {
  const a = await abrirApp({ hash: "#tablero", ejemplo: "talleres" }), grande = () => a.texto(".principal__cifra"); await a.escribir("Mostrar", JSON.stringify(["distrito", "Quilla"]));
  assert.match(grande(), /12 talleres/); assert.match(grande(), /La meta es del total/); assert.doesNotMatch(grande(), /Por alcanzar/);
  await a.escribir("Mostrar", ""); await a.escribir("Ver por", "distrito"); const n = a.d.querySelector(".principal__cifra .celda-t__plano").getAttribute("aria-label").match(/: \d+/g).map((x) => Number(x.slice(2))); assert.equal(n.length, 4); assert.equal(n.reduce((x, y) => x + y, 0), 58); // cada taller está en un distrito
  assert.deepEqual(a.errores, []); a.w.close();
});
test("tablero: un periodo negativo baja desde el cero y no se ve como un mes vacío", async () => {
  const e = structuredClone(ESTUDIO_TALLERES), n = (id) => ({ id, clase: "calculada", nombre: "Saldo", pregunta: "", ayuda: "", a: "mujeres", op: "menos", b: "asistentes", unidad: "personas" });
  e.variables.push(n("saldo")); e.indicadores = [{ ...e.indicadores[4], num: "saldo" }];
  e.tableros = [{ id: "t", nombre: "Saldo", secciones: [{ id: "s", titulo: "", columnas: 1, cuadros: [{ id: "c", clase: "indicador", de: e.indicadores[0].id, cuenta: "", por: "#tiempo", forma: "columnas" }] }] }];
  const a = await abrirApp({ hash: "#tablero-t", ejemplo: "talleres", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: e }) }), svg = a.d.querySelector(".celda-t__plano svg"), l = [...svg.querySelectorAll("rect[rx]")], alto = Number(svg.getAttribute("viewBox").split(" ")[3]);
  assert.ok(l.length > 3); const cero = Number(l[0].getAttribute("y")); for (const x of l) { assert.equal(Number(x.getAttribute("y")), cero); assert.ok(Number(x.getAttribute("height")) > 5); assert.ok(cero + Number(x.getAttribute("height")) < alto); }
  a.w.close(); assert.deepEqual(a.errores, []);
});
