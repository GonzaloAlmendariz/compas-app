// Notas de redondeo y preguntas repetidas en un informe con varios indicadores.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { cambioPorGrupo, escribirInforme, escribirResumen, rangosPorCompletar } from "../src/datos/docx.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { cambioPorRedondeo, detalleEnAnexo, limitesAparte, notaDeRedondeo, preguntasSinRepetir } from "../src/dominio/medicion/notas-de-informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";

const m = (a, b) => ({ dos: true, primera: { cifra: a }, ultima: { cifra: b }, cambio: b - a });
test("redondeo: se avisa solo si la resta de lo que se ve no da el cambio que se ve", () => {
  // 50.44 y 63.26 se ven 50.4 y 63.3, que restan 12.9. El cambio es 12.82 y se ve 12.8
  assert.equal(cambioPorRedondeo(m(50.44, 63.26)), true); assert.equal(cambioPorRedondeo(m(63.26, 50.44)), true); assert.equal(cambioPorRedondeo(m(30.7, 48.1)), false); assert.equal(cambioPorRedondeo({ dos: false }), false);
  assert.equal(cambioPorRedondeo({ ...m(50.44, 63.26), cambio: null }), false); assert.equal(notaDeRedondeo({ indicadores: [m(10, 20)] }), ""); assert.match(notaDeRedondeo({ indicadores: [m(10, 20), m(50.44, 63.26)] }), /una décima/);
});
test("preguntas repetidas: solo se quitan si tienen las mismas respuestas y la misma base", () => {
  const q = (pregunta, n) => ({ pregunta, distribucion: [{ n }] }), M = { indicadores: [{ id: "a", indicador: "Uno", preguntas: [q("¿Agua?", 5)] }, { id: "b", indicador: "Dos", preguntas: [q("¿Agua?", 5), q("¿Tapa?", 5)] }, { id: "c", indicador: "Tres", preguntas: [q("¿Agua?", 4)] }] };
  assert.deepEqual(preguntasSinRepetir(M, M.indicadores[0]), { nuevas: M.indicadores[0].preguntas, nota: "" }); assert.deepEqual(preguntasSinRepetir(M, M.indicadores[1]), { nuevas: [q("¿Tapa?", 5)], nota: 'Las respuestas a "¿Agua?" están en la parte de "Uno".' }); assert.equal(preguntasSinRepetir(M, M.indicadores[2]).nuevas.length, 1);
});
test("en el Word, una pregunta de dos indicadores tiene un solo gráfico y la primera tabla nombra su contenido", () => {
  const e = { ...structuredClone(E), informe: { textos: {}, numerar: true } }, M = informe(e, ordenar(e), "2026-12-31"); M.indicadores[1].preguntas[0] = M.indicadores[0].preguntas[0]; // en el ejemplo tienen bases distintas
  const t = strFromU8(unzipSync(escribirInforme(M, "2026-12-31"))["word/document.xml"]).replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "");
  const p = M.indicadores[0].preguntas[0].pregunta; assert.equal(t.split("\n").filter((x) => /^Gráfico \d+\./.test(x) && x.endsWith(`. ${p}`)).length, 2); // en el índice y sobre el gráfico
  assert.ok(t.replaceAll("&quot;", '"').includes(`Las respuestas a "${p}" están en la parte de "${M.indicadores[0].indicador}".`)); assert.match(t, /^Tabla 1\. Indicadores del estudio$/m);
});
test("cambio por grupo: el cambio de cada uno, la diferencia y su rango", () => {
  const pc = (x) => `${x.toFixed(1)} %`, g = (nombre, a, b) => ({ nombre, antes: { cifra: a }, despues: { cifra: b }, cambio: { valor: b - a } }), uno = { id: "a", indicador: "Uno", pct: true, unidad: "", pc, primera: { nombre: "Línea base" }, ultima: { nombre: "Cierre" }, grupos: { filas: [g("Con", 40, 60), g("Sin", 50, 55)], entre: { valor: 15, minimo: 10, maximo: 18 } } };
  const M = { varias: true, indicadores: [uno, { ...uno, id: "b", grupos: null }] }, { filas, nota } = cambioPorGrupo(M); assert.deepEqual(filas, [["Indicador", "Con", "Sin", "Diferencia"], ["Uno", "+20.0\n40.0 % a 60.0 %", "+5.0\n50.0 % a 55.0 %", "+15.0\nDe +10.0 a +18.0"]]); assert.match(nota, /no demuestra qué la causó/);
  assert.equal(cambioPorGrupo({ ...M, varias: false }), null); assert.equal(cambioPorGrupo({ varias: true, indicadores: [{ ...uno, grupos: { filas: [1, 2, 3, 4, 5].map((n) => g(`G${n}`, 1, 2)), entre: null } }] }), null);
});
test("detalle en anexos: con varios indicadores, sus tablas salen de la página de cada uno y nada se pierde", () => {
  const e = structuredClone(E), M = informe(e, ordenar(e), "2026-12-31"), t = strFromU8(unzipSync(escribirInforme(M, "2026-12-31"))["word/document.xml"]).replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "").replaceAll("&quot;", '"'), fin = t.indexOf("\nLimitaciones\n", t.indexOf("\nMetodología\n", t.indexOf("\nMetodología\n") + 1));
  assert.ok(fin > 0); assert.ok(!/\n(Efecto de cada fuente en la cifra|Comparación entre grupos)\n/.test(t.slice(0, fin))); for (const m of M.indicadores) { assert.ok(t.includes(`\nAnexo. ${m.indicador}\n`, fin)); assert.ok(t.includes(detalleEnAnexo(M, m))); assert.ok(limitesAparte(m).every((x) => t.includes(x))); }
  assert.equal(t.slice(fin).split("\nComparación entre grupos\n").length - 1, 4); assert.match(detalleEnAnexo(M, M.indicadores[0]), /^La comparación entre grupos, el efecto .* están en "Anexo\. Hogares que tratan el agua que beben"\.$/);
});
test("resumen de varios indicadores: los rangos van en una tabla y el cambio de cada grupo bajo los hallazgos", () => {
  const e = structuredClone(E), M = informe(e, ordenar(e), "2026-12-31"), f = rangosPorCompletar(M), t = strFromU8(unzipSync(escribirResumen(M, "2026-12-31"))["word/document.xml"]).replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "").replaceAll("&quot;", '"');
  assert.ok(f.length > 1); for (const x of f.slice(1).flat()) assert.ok(t.includes(x.split("\n")[0]), x); for (const x of M.sinRangos) assert.ok(t.includes(x), x); assert.ok(t.indexOf("\nHallazgos\n") < t.indexOf("\nCambio por grupo\n") && t.indexOf("\nCambio por grupo\n") < t.indexOf("\nConclusiones\n"));
  assert.equal(rangosPorCompletar({ ...M, varias: false }), null);
});
