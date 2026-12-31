// Evolución por periodo en los informes de un registro continuo. Las cuentas están hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirInforme, filasDeSeguimiento } from "../src/datos/docx.js";
import { escribirLectura } from "../src/datos/lectura-html.js";
import { graficoCruce, graficoPeriodos, seRotula } from "../src/datos/ooxml.js";
import { tablasDePanorama, tituloDePanorama } from "../src/datos/panorama.js";
import { laminasDe } from "../src/datos/pptx.js";
import { hojasDeSeguimiento } from "../src/datos/seguimiento-xlsx.js";
import { aSerie } from "../src/dominio/medicion/fechas.js";
import { alcanceEnTexto, evolucionDe, pasoElegido, pasosPosibles, tablaPorPeriodo } from "../src/dominio/medicion/informe-periodos.js";
import { cambiosDesdeInforme, informe, mismasCifras, partesDe, registrarInforme } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { ESTUDIO_TALLERES } from "../src/ejemplo/talleres.js";
import { traductor } from "../src/textos/traductor.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", E = (x = {}) => ({ ...structuredClone(ESTUDIO_TALLERES), ...x }), de = (e, sin) => informe(e, ordenar(e), HOY, sin), M = de(E());
const [talleres, asistencias, , acta] = M.indicadores;

test("periodos: un conteo lleva lo nuevo y lo que ya había, y termina en el total", () => {
  const { periodos: p } = talleres; assert.equal(p.paso, "mes"); assert.equal(p.apila, true);
  assert.deepEqual(p.serie.map((x) => [x.corto, x.antes, x.v.cifra, x.total]), [["jul", 0, 9, 9], ["ago", 9, 10, 19], ["set", 19, 11, 30], ["oct", 30, 12, 42], ["nov", 42, 9, 51], ["dic", 51, 7, 58]]);
  assert.equal(p.serie.at(-1).total, talleres.ultima.cifra); assert.equal(asistencias.periodos.serie.at(-1).total, 1096);
  assert.deepEqual(acta.periodos.serie.map((x) => x.total), Array(6).fill(null)); // un porcentaje no se acumula
});
test("periodos: el gráfico lleva las partes, el total y la meta en su hoja de datos", () => {
  const g = graficoPeriodos(talleres.periodos, 80, 9, talleres.escalaDePeriodos); assert.deepEqual(g.filas.slice(0, 3), [["Mes", "Antes", "En el mes", "Acumulado", "Meta"], ["jul", 0, 9, 9, 80], ["ago", 9, 10, 19, 80]]);
  assert.match(g.xml, /<c:grouping val="stacked"\/>/); assert.match(g.xml, /formatCode="#,##0"/); assert.equal((g.xml.match(/<c:axId val="1"\/><c:scaling>/g) ?? []).length, 1); // un solo eje para todo
  const h = graficoPeriodos(acta.periodos, 95, 9, acta.escalaDePeriodos); assert.deepEqual(h.filas[0], ["Mes", "Cifra", "Meta"]); assert.match(h.xml, /formatCode="0\.0"/); assert.doesNotMatch(h.xml, /stacked/);
});
test("periodos: con muchas columnas solo algunas llevan rótulo, y la última siempre", () => {
  const van = (n) => Array.from({ length: n }, (_, k) => k).filter((k) => seRotula(k, n)); assert.equal(van(12).length, 12); assert.deepEqual(van(13), [0, 2, 4, 6, 8, 10, 12]); assert.deepEqual(van(26), [0, 3, 6, 9, 12, 15, 18, 21, 25]);
});
const enSet = (r) => r.valores.fecha >= aSerie("2026-09-01") && r.valores.fecha < aSerie("2026-10-01");
test("periodos: un mes sin registros queda vacío, y una suma que baja no se apila", () => {
  const e = E(), l = ordenar(e).registros, [, suma, , porcentaje] = e.indicadores, sinSet = l.filter((r) => !enSet(r)); assert.equal(l.length - sinSet.length, 11);
  const p = evolucionDe({ ...e, indicador: porcentaje }, sinSet, porcentaje, M.alcance); assert.equal(p.serie[2].v.cifra, null); assert.equal(graficoPeriodos(p, 95, 9).filas[3][1], "");
  const q = evolucionDe({ ...e, indicador: suma }, l.map((r) => (enSet(r) ? { ...r, valores: { ...r.valores, asistentes: -1 } } : r)), suma, M.alcance); assert.equal(q.serie[2].v.cifra, -11); assert.equal(q.serie[2].total, 165 + 193 - 11); assert.equal(q.apila, false); assert.deepEqual(graficoPeriodos(q, null, 9).filas[3], ["set", 347]);
});
test("periodos: el año aparece una vez cuando los registros pasan de uno a otro", () => {
  const e = E(), i = e.indicadores[0], l = ordenar(e).registros.map((r) => ({ ...r, valores: { ...r.valores, fecha: r.valores.fecha + 92 } })), t = l.map((r) => r.valores.fecha);
  assert.deepEqual(evolucionDe({ ...e, indicador: i }, l, i, { desde: Math.min(...t), hasta: Math.max(...t) }).serie.map((x) => x.corto).filter((x) => / \d{4}$/.test(x)), ["oct 2026", "ene 2027"]);
});
test("periodos: la tabla reúne los indicadores, con lo nuevo de cada mes y el total", () => {
  const [P] = M.periodos, [t] = tablasDePanorama(P); assert.equal(tituloDePanorama(P), "Indicadores por mes"); assert.deepEqual(t.filas.map((f) => f[0]), ["Mes", "Jul\u00a02026", "Ago\u00a02026", "Set\u00a02026", "Oct\u00a02026", "Nov\u00a02026", "Dic\u00a02026", "Total"]);
  assert.deepEqual(t.filas.map((f) => f[1].split("\n")[0]), ["Talleres realizados", "9", "10", "11", "12", "9", "7", "58"]);
  assert.match(P.nota, /^Registros del 3 jul 2026 al 18 dic 2026\. El último mes puede estar incompleto\./); assert.doesNotMatch(P.nota, /sin fecha/);
  assert.match(tablaPorPeriodo([{ ...talleres, periodos: { ...talleres.periodos, sinFecha: 1 } }], M.alcance, "taller", "talleres").nota, /1 taller sin fecha entra solo en el total\.$/);
  assert.doesNotMatch(tablaPorPeriodo([talleres], { ...M.alcance, hasta: aSerie("2026-12-31") }, "taller", "talleres").nota, /incompleto/);
});
test("periodos: se ofrecen los que dejan más de una columna, y uno que ya no sirve vuelve a automático", () => {
  assert.deepEqual(pasosPosibles(M.alcance).map((p) => p.id), ["semana", "mes", "trimestre"]); assert.deepEqual(pasosPosibles(null), []); assert.equal(alcanceEnTexto(null), "");
  assert.equal(pasoElegido({ informe: { periodo: "anio" } }, M.alcance), ""); assert.equal(pasoElegido({ informe: { periodo: "trimestre" } }, M.alcance), "trimestre");
  const m = de(E({ informe: { periodo: "trimestre" } })); assert.deepEqual(m.indicadores[0].periodos.serie.map((x) => [x.corto, x.v.cifra, x.total]), [["jul a set", 30, 30], ["oct a dic", 28, 58]]);
});
test("periodos: cambiar el periodo o quitar la parte deja desactualizado el archivo", () => {
  const e = E(), con = { ...e, informe: registrarInforme(e, "word", HOY) }, otro = { ...con, informe: { ...con.informe, periodo: "trimestre" } }; assert.deepEqual(cambiosDesdeInforme(con, "word"), []); assert.deepEqual(cambiosDesdeInforme(otro, "word"), ["el periodo de la evolución"]); assert.equal(mismasCifras(con, otro), false);
  assert.ok(["word", "presentacion", "lectura"].every((a) => partesDe(M, a).some((p) => p.id === "periodos"))); const sin = de(e, ["periodos"]); assert.equal(sin.periodos.length, 0); assert.ok(sin.indicadores.every((m) => !m.periodos)); assert.equal(sin.indicadores[0].ultima.cifra, 58);
});
test("periodos: cambiar la fecha del registro deja desactualizado el archivo y quita la evolución", () => {
  const e = E(), orden = ordenar(e), antes = informe(e, orden, HOY), con = { ...e, informe: registrarInforme(e, "word", HOY) }, sin = { ...con, fecha: null }; assert.equal(antes.periodos.length, 1);
  assert.deepEqual(cambiosDesdeInforme(sin, "word"), ["la fecha del registro"]); assert.equal(informe(sin, orden, HOY).periodos.length, 0); assert.equal(informe(sin, orden, HOY).alcance, null);
});
test("periodos: con muchos indicadores y muchas semanas, la presentación conserva el gráfico de cada uno", () => {
  const e = E({ informe: { periodo: "semana" } }); for (let k = 0; k < 4; k++) e.indicadores.push({ ...structuredClone(e.indicadores[0]), id: `i_mas${k}`, nombre: `Otro ${k}` });
  const con = (m, t) => laminasDe(m, HOY).filter((l) => l.some((x) => x.clase === "texto" && x.parrafos.flat().some((y) => y[0].startsWith(t)))).length;
  assert.equal(con(de(e), "Evolución por semana"), 9); assert.equal(con(de(e), "Indicadores por semana"), 0); const mes = de({ ...e, informe: {} }); assert.equal(con(mes, "Evolución por mes"), 0); assert.ok(con(mes, "Indicadores por mes") > 0);
});
test("registro continuo: el total se llama total, la meta no se dibuja sobre los grupos y un conteo va sin decimales", () => {
  assert.equal(M.tipo, "Informe de resultados"); assert.deepEqual(filasDeSeguimiento(M).slice(0, 3).map((f) => f.slice(0, 3)), [["Indicador", "Total", "Meta"], ["Talleres realizados", "58\n58 talleres", "80 talleres o más\n73\u00a0% de la meta"], ["Asistencias a los talleres\npersonas", "1,096\n55 talleres", "1,500 personas o más\n73\u00a0% de la meta"]]);
  assert.deepEqual([talleres.oraciones[0], acta.oraciones[0], acta.estadoMeta], ["La cuenta es 58 talleres.", "La cifra es 89.5\u00a0%: 51 de 57 talleres con dato.", "Por alcanzar"]);
  const g = graficoCruce(talleres.cruces[0], ["Total"], talleres).g; assert.equal(g.meta, null); assert.ok(g.escala.maximo < 80); assert.equal(graficoCruce(acta.cruces[0], ["Total"], acta).g.meta, 95);
});
test("periodos: llegan al Word, a la presentación, a la página y al Excel", () => {
  const z = unzipSync(escribirInforme(M, HOY)), doc = strFromU8(z["word/document.xml"]); assert.equal(doc.split("Evolución por mes").length - 1, 5); assert.match(doc, /Indicadores por mes/); assert.doesNotMatch(doc, /58\.0|1096/);
  const textos = laminasDe(M, HOY).map((l) => l.filter((x) => x.clase === "texto").flatMap((x) => x.parrafos.flat().map((t) => t[0])).join("|")); assert.equal(textos.filter((t) => t.includes("Evolución por mes")).length, 5); assert.ok(textos.some((t) => t.includes("|1,096|personas|")));
  const h = escribirLectura(M, HOY); assert.equal(h.split('class="periodos"').length - 1, 5); assert.match(h, /aria-label="jul 2026: 9, acumulado 9;/);
  const hoja = hojasDeSeguimiento(M).find((x) => x.nombre === "periodos"); assert.equal(hoja.filas.length, 1 + 5 * 6); assert.deepEqual(hoja.filas[2].map((c) => c.v), ["Talleres realizados", "talleres", "ago 2026", 10, 19, 10, 80]);
});
test("línea base y cierre: el informe no lleva periodos ni cambia sus nombres", () => {
  const m = de(structuredClone(ESTUDIO_EJEMPLO)); assert.equal(m.periodos.length, 0); assert.match(m.tipo, /^Informe de línea base/); assert.ok(m.indicadores.every((x) => x.periodos === null && x.metaDeGrupos === x.meta)); assert.ok(!hojasDeSeguimiento(m).some((x) => x.nombre === "periodos"));
});
test("periodos en inglés", () => {
  const t = traductor(); assert.deepEqual(["jul", "Ene\u00a02027", "jul a set 2026", "semana del 6 jul 2026", "29 jun", "Evolución por mes", "El último trimestre puede estar incompleto."].map((x) => t(x)), ["Jul", "Jan 2027", "Jul to Sep 2026", "week of 6 Jul 2026", "29 Jun", "Trend by month", "The last period may be incomplete."]); assert.equal(t.pendientes.fijos.size, 0);
});
test("periodos, pantalla: el informe los muestra y el periodo se elige en Formato", async () => {
  const a = await abrirApp({ hash: "#entregas-informes", ejemplo: "talleres" }), titulos = () => [...a.d.querySelectorAll(".impreso h4")].map((x) => x.textContent).filter((x) => x.startsWith("Evolución")); assert.deepEqual(new Set(titulos()), new Set(["Evolución por mes"]));
  await a.escribir("Periodo", "trimestre"); assert.deepEqual(new Set(titulos()), new Set(["Evolución por trimestre"])); assert.deepEqual(a.errores, []); a.w.close();
});
