import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { comparativo, escribirFichas, fichasSueltas, filasDeFicha } from "../src/datos/fichas-docx.js";
import { barrasDeFicha, crucesDeFichas, fichas } from "../src/dominio/medicion/fichas.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const fuente = (medicion, respuestas) => ({ id: medicion, nombre: `Lista ${medicion}`, tipo: "carga", medicion, cargada: "2026-05-04", preguntas: { respuesta: "igual" }, sinOpciones: {}, columnas: { codigo: "codigo", respuesta: "respuesta" }, filas: respuestas.map((x, i) => ({ codigo: `${i + 1}`.padStart(3, "0"), respuesta: x })) });
/** Zona A: de 001 a 005. Zona B: 006 y 007 */
function escuelas() {
  const e = estudioVacio("prueba"); Object.assign(e, { nombre: "Botiquines", uno: "escuela", varios: "escuelas" });
  Object.assign(e.indicadores[0], { nombre: "Escuelas con botiquín", meta: 60, cond: [{ id: "c1", v: "respuesta", vals: ["si"] }] }); e.variables[1].pregunta = "¿Tiene botiquín?";
  e.padron = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ codigo: `00${n}`, grupo: n < 6 ? "A" : "B" }));
  e.fuentes = [fuente("base", ["si", "no", "no", "no", "no", "no", "si"]), fuente("cierre", ["si", "si", "si", "no", "no", "no", "otra"])];
  return e;
}
const M = (e) => informe(e, ordenar(e), "2026-12-30");

test("fichas: cada categoría frente al total, con su cambio, su diferencia y la meta", () => {
  // Base: A 1 de 5, B 1 de 2. Cierre: A 3 de 5, B 0 de 1 con una respuesta por revisar. Total del cierre: 3 de 6
  const F = fichas(M(escuelas()), "grupo"), [a, b] = F.fichas, r = (x) => Math.round(x * 10) / 10;
  assert.deepEqual([F.tipo, F.mediciones, F.fichas.map((x) => x.nombre)], ["Resultados por grupo", ["Línea base", "Cierre"], ["A", "B"]]);
  assert.deepEqual([a.filas[0].cambio, a.filas[0].diferencia, a.filas[0].meta].map((x) => (typeof x === "number" ? r(x) : x)), [40, 10, "Alcanzada"]);
  assert.deepEqual([b.filas[0].cambio, b.filas[0].diferencia, b.filas[0].meta], [-50, -50, "No alcanzada"]); // con el dato que falta llegaría a 1 de 2, 50 %, y la meta es 60 %
  assert.deepEqual(a.limites, []);
  assert.deepEqual(b.limites, ["Todas las cifras salen de menos de 5 escuelas con dato. Un solo caso las cambia mucho.", "Cierre, Escuelas con botiquín: 1 escuela por revisar o sin dato. La cifra quedaría entre 0.0\u00a0% y 50.0\u00a0%."]);
  assert.deepEqual(barrasDeFicha(b), { filas: [["Escuelas con botiquín", 50, 0]], series: ["Total del estudio", "B"] });
  assert.deepEqual(filasDeFicha(F, b)[1], ["Escuelas con botiquín", "50.0\u00a0%\n1 de 2", "0.0\u00a0%\n0 de 1", "\u221250.0", "50.0\u00a0%\n3 de 6", "\u221250.0", "60\u00a0% o más\nNo alcanzada"]);
  const e = escuelas(); e.indicadores[0].meta = 40; assert.equal(fichas(M(e), "grupo").fichas[1].filas[0].meta, "Por confirmar"); // 50 % sí llegaría a 40 %
  assert.equal(fichas(M(escuelas()), "otro"), null);
});
test("fichas: una sola medición no lleva cambio, y las no comparables lo dicen", () => {
  const e = escuelas(); e.fuentes.pop(); const F = fichas(M(e), "grupo"); assert.deepEqual(filasDeFicha(F, F.fichas[0])[0], ["Indicador", "Línea base", "Total", "Diferencia con el total", "Meta"]);
  const d = escuelas(); d.fuentes[1].preguntas.respuesta = "distinta"; const G = fichas(M(d), "grupo"); assert.equal(filasDeFicha(G, G.fichas[0])[1][3], "No comparable");
});
test("fichas: la tabla que compara reparte los indicadores y los archivos sueltos no llevan otras categorías", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO), m = M(e), F = fichas(m, "h_region"); assert.deepEqual(crucesDeFichas(m).map((c) => c.nombre), ["Grupo", "Región", "Tamaño del hogar"]);
  assert.equal(comparativo(F).length, 1); const siete = { ...F, indicadores: [...F.indicadores, ...F.indicadores.slice(0, 3)], fichas: F.fichas.map((x) => ({ ...x, filas: [...x.filas, ...x.filas.slice(0, 3)] })) };
  assert.equal(comparativo(siete).length, 1); assert.deepEqual(comparativo(siete)[0].map((f) => f.length), Array(8).fill(8)); // 7 indicadores en filas, 6 regiones y el total
  const muchas = { ...siete, fichas: [...siete.fichas, siete.fichas[0]] }, partes = comparativo(muchas); assert.deepEqual(partes.map((t) => t[0].length - 1), [4, 3]); assert.equal(comparativo(siete)[0][5][2], partes[1][2][1]); // el quinto indicador en la segunda región
  const texto = (z) => strFromU8(unzipSync(z)["word/document.xml"]), todo = texto(escribirFichas(F, "2026-12-30")), sueltas = fichasSueltas(F, "2026-12-30");
  for (const x of F.fichas) { const abiertas = x.filas.flatMap((f) => f.valores).filter((v) => v?.pendientes).length; assert.equal(Boolean(x.rangos), abiertas > 2); if (x.rangos) { assert.equal(x.rangos.slice(1).flat().filter((c) => /por revisar o sin dato/.test(c)).length, abiertas); assert.ok(!x.limites.some((t) => /quedaría entre/.test(t))); } else assert.equal(x.limites.filter((t) => /por revisar o sin dato/.test(t)).length, abiertas); }
  for (const n of F.fichas) assert.ok(todo.includes(n.nombre));
  assert.equal(sueltas.length, 6); assert.equal(sueltas[0][0], "cumbre.docx"); assert.doesNotMatch(texto(sueltas[0][1]), /Ladera|Laguna|Meseta|Quebrada|Ribera|H-\d{3}/);
});
test("fichas en la app: se elige el cruce y se descarga", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }); await a.pulsar("Fichas"); assert.match(a.texto(".impreso"), /Resultados por región.*Cumbre.*Ribera/); assert.match(a.texto(".informes"), /Descargar 6 archivos/);
});
test("fichas con selección al azar: cada cifra lleva su intervalo", () => {
  const e = escuelas(), F = fichas(M({ ...e, informe: { muestra: { tipo: "azar" } } }), "grupo"), fila = filasDeFicha(F, F.fichas[0])[1];
  // Zona A en la línea base: 1 de 5. Wilson: centro (0.2 + 3.8415/10) / 1.7683 = 0.3303, margen 0.2941
  assert.equal(fila[1], "20.0\u00a0%\n1 de 5\n3.6 a 62.4"); assert.match(strFromU8(unzipSync(escribirFichas(F, "2026-12-30"))["word/document.xml"]), /La tercera línea de cada cifra es su intervalo/);
  const G = fichas(M(e), "grupo"); assert.equal(filasDeFicha(G, G.fichas[0])[1][1], "20.0\u00a0%\n1 de 5");
});
