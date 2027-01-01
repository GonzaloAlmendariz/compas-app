// Una misma plantilla que muchas personas devuelven mal llenada: se confirma una vez, se corrige una vez y se actualiza de una vez.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { actualizarFuente } from "../src/dominio/medicion/actualizar.js";
import { cifrasDe, porFuente, queCambiaron, soloDe } from "../src/dominio/medicion/calidad.js";
import { aSerie, fechaSinAnio } from "../src/dominio/medicion/fechas.js";
import { juntarIguales, leer, ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_TALLERES } from "../src/ejemplo/talleres.js";
import { alCargar, conLoCorregido, dudasDelLote, leerLote, mismasDudas, motivosDelLote, sinSuColumna } from "../src/modulos/medicion/previa.js";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;

const E = { ...ESTUDIO_TALLERES, ejemplo: undefined, fuentes: [], valores: {}, pedidos: [] };
const CAB = ["Fecha del taller", "Distrito", "Tema", "N° de asistentes", "Mujeres", "Lista de asistencia"];
const csv = (n, ...filas) => new File([[CAB, ...filas].map((f) => f.join(";")).join("\n")], `talleres ${n}.csv`);
// Ana: 3 talleres, 1 con error. Beto: 2, los dos con error, y uno con dos. Carla: 2 sin errores
const ANA = [["05/08/2026", "Los Moles", "Riego", "20", "10", "Sí"], ["06/08/2026", "Quilla", "Riego", "20", "10", "Sí"], ["07/08/2026", "Quilla", "Siembra", "20", "10", "Sí"]];
const BETO = [["5 de agosto", "Los Moles", "Riego", "20", "10", "Sí"], ["06/08/2026", "los moles", "Riego", "20", "10", "No"]];
const CARLA = [["08/08/2026", "Quilla", "Riego", "20", "10", "Sí"], ["09/08/2026", "Quilla", "Siembra", "20", "10", "Sí"]];
const tres = () => leerLote(E, [csv("ana", ...ANA), csv("beto", ...BETO), csv("carla", ...CARLA)]);
const cargar = (e, lote) => lote.reduce((y, x) => ({ ...y, ...alCargar(y, x.previa, "2027-01-01").cambio }), e);

test("tres archivos con las mismas columnas piden una sola confirmación", async () => {
  const l = await tres(); assert.ok(motivosDelLote(E, l).every((m) => /Asistentes/.test(m)));
  const [g, ...mas] = mismasDudas(E, l); assert.equal(mas.length, 0); assert.deepEqual(g.cuales, [0, 1, 2]); assert.deepEqual(g.dudosas.map((d) => [d.v.id, d.columna, d.valores]), [["asistentes", "N° de asistentes", ["20"]]]);
  const si = l.map((x) => ({ ...x, previa: { ...x.previa, vistas: true } })); assert.deepEqual(motivosDelLote(E, si), ["", "", ""]); assert.equal(mismasDudas(E, si).length, 0);
  assert.deepEqual(dudasDelLote(E, l), [1, 2, 0]); // antes de cargar ya se sabe quién trae más. "Los Moles" y "los moles" son una sola duda
});
test("cargar uno a mano basta para los demás, también en otro momento, y lo que se corrigió en él les llega", async () => {
  const l = await tres(), y = cargar(E, l.slice(0, 1)); assert.deepEqual(motivosDelLote(y, l.slice(1)), ["", ""]);
  const otra = { ...l[0].previa, columnas: { ...l[0].previa.columnas, mujeres: undefined } }, r = conLoCorregido(l.slice(1), otra); assert.ok(r.every((x) => x.previa.columnas.mujeres === undefined));
});
test("el mismo error en varias fuentes es una sola decisión, y se puede separar", async () => {
  const e = cargar(E, await tres()), p = revision(e, ordenar(e)).pendientes, n = (x) => x.map((l) => [l.crudo, l.registros.length, l.fuentes.length]);
  assert.deepEqual(n(juntarIguales(p)), [["Los Moles", 3, 2], ["5 de agosto", 1, 1]]);
  const g = juntarIguales(p)[0]; assert.deepEqual(g.fuentes.map((x) => [x.fuente.nombre, x.registros]), [["Talleres beto", 2], ["Talleres ana", 1]]);
  const porFuentes = juntarIguales(p, new Set([g.grupo])); assert.deepEqual(n(porFuentes), [["Los Moles", 1, 1], ["5 de agosto", 1, 1], ["Los Moles", 2, 1]]);
  // una cifra puede significar otra cosa en cada cuestionario, y una pregunta distinta no comparte respuestas
  const con = (fuente, crudo) => ({ clave: `${fuente.id}|${crudo}`, variable: E.variables[3], fuente, crudo, registros: [{ fuente }] }), a = { id: "a", medicion: "registro" }, b = { id: "b", medicion: "registro" };
  assert.equal(juntarIguales([con(a, "99"), con(b, "99")]).length, 2); assert.equal(juntarIguales([con(a, "abono"), con(b, "abono")]).length, 1); assert.equal(juntarIguales([con(a, "abono"), con({ ...b, preguntas: { tema: "distinta" } }, "abono")]).length, 2); assert.equal(juntarIguales([con(a, "abono"), con({ ...b, medicion: "cierre" }, "abono")]).length, 2);
});
test("quién trae más por revisar: por parte de sus registros, y solo lo suyo al filtrar", async () => {
  const e = cargar(E, await tres()), rev = revision(e, ordenar(e)), l = porFuente(e, rev);
  assert.deepEqual(l.map((x) => [x.fuente.nombre, x.conDudas, x.registros, x.datos, x.sobre.variable.id, x.sobre.registros]), [["Talleres beto", 2, 2, 2, "distrito", 2], ["Talleres ana", 1, 3, 1, "distrito", 1]]);
  assert.equal(soloDe(rev, l[1].fuente.id).pendientes.length, 1);
});
test("una fecha sin año se propone solo si un único año cabe en la pregunta", () => {
  const v = E.variables.find((x) => x.fecha); assert.equal(leer(v, "5 de agosto").propuesta.valor, aSerie("2026-08-05")); assert.match(leer(v, "5 ago").propuesta.motivo, /2026/);
  assert.equal(fechaSinAnio("5 de agosto", aSerie("2025-01-01"), aSerie("2026-12-31")), null); assert.equal(fechaSinAnio("5 de agosto", aSerie("2025-09-01"), aSerie("2026-08-31")).propone, aSerie("2026-08-05")); assert.equal(fechaSinAnio("31 de febrero", v.minimo, v.maximo), null); assert.equal(fechaSinAnio("5 de agosto"), null);
});
test("los mismos archivos otra vez actualizan sus fuentes, y se mira el que pierde registros", async () => {
  const e = cargar(E, await tres()), nueva = ["10/08/2026", "Quilla", "Riego", "30", "20", "Sí"], l = await leerLote(e, [csv("ana", ...ANA, nueva), csv("beto", BETO[0]), csv("carla", ...CARLA)]);
  assert.deepEqual(l.map((x) => x.previa.reemplaza), e.fuentes.map((f) => f.id)); const m = motivosDelLote(e, l); assert.equal(m[0], ""); assert.match(m[1], /1 registro ya no está/); assert.equal(m[2], "");
  const { cambio, resumen } = alCargar(e, l[0].previa, "2027-02-01"); assert.equal(resumen.nuevas, 1); assert.equal(resumen.iguales, 3); assert.equal(cambio.fuentes.length, 3);
  // 7 talleres de 20 asistentes y 10 mujeres son 50 %. Con uno de 30 y 20 son 90 de 170
  const y = { ...e, ...cambio }, d = queCambiaron(cifrasDe(e, ordenar(e)), cifrasDe(y, ordenar(y))), de = (id) => d.find((x) => x.ahora.id === id); assert.deepEqual([de("i_talleres").antes.cifra, de("i_talleres").ahora.cifra], [7, 8]); assert.equal(de("i_mujeres").antes.cifra, 50); assert.ok(Math.abs(de("i_mujeres").ahora.cifra - 9000 / 170) < 1e-9);
  // dos archivos con el mismo nombre en un lote no son una actualización
  assert.ok((await leerLote(E, [csv("ana", ...ANA), csv("ana", ...CARLA)])).every((x) => !x.previa.reemplaza));
});
test("una fila corregida sin código sigue siendo la misma y conserva sus otras decisiones", async () => {
  const e = cargar(E, await leerLote(E, [csv("ana", ["05/08/2026", "Quilla", "Riego", "200", "varias", "Sí"], ANA[1])])), f = e.fuentes[0], firma = { autor: "Ana", fecha: "2027-01-01", motivo: "x" }, con = { ...e, valores: { [`mujeres|${f.id}|#0`]: { valor: 10, ...firma } } };
  const filas = f.filas.map((x, i) => (i ? x : { ...x, asistentes: "20" })), r = actualizarFuente(con, f, { ...f, filas }).resumen; assert.deepEqual([r.nuevas, r.cambiadas, r.iguales, r.retiradas, r.conservadas, r.perdidas], [0, 1, 1, 0, 1, 0]);
  const otra = f.filas.map((x, i) => (i ? x : { ...x, fecha: "01/09/2026", tema: "Cosecha", asistentes: "9", distrito: "Vista Baja" })), s = actualizarFuente(con, f, { ...f, filas: otra }).resumen; assert.deepEqual([s.nuevas, s.retiradas, s.perdidas], [1, 1, 1]); // con casi todo distinto es otro taller
});
test("un encabezado corto se propone para la pregunta que resume, y lo que queda sin columna se dice antes de cargar", async () => {
  const numero = (id, pregunta) => ({ id, nombre: pregunta, pregunta, clase: "entero", conserva: true });
  const e = { ...E, indicadores: [], indicador: null, variables: [...E.variables.filter((v) => v.clase === "codigo"), numero("p1", "¿Cuántos años tiene quien cuida el huerto?"), numero("cosecha", "¿Cuántos kilos cosechó este mes?"), numero("venta", "¿Cuántos kilos vendió este mes?")] };
  const huerto = (n, cab, ...filas) => new File([[cab, ...filas].map((f) => f.join(";")).join("\n")], `huertos ${n}.csv`), F = [["30", "40", "20"], ["31", "42", "21"]];
  const [a, b] = await leerLote(e, [huerto("a", ["Edad", "Kilos cosechados", "Kilos vendidos"], ...F), huerto("b", ["Edad", "Kilos", "Saldo"], ...F)]);
  assert.deepEqual([a.previa.columnas.p1, a.previa.columnas.cosecha, a.previa.columnas.venta], [0, 1, 2]); assert.ok(["p1", "cosecha", "venta"].every((v) => a.previa.por[v].por === "parecido")); // se propone, no se aplica sola
  assert.equal(sinSuColumna(e, a.previa), null); const s = sinSuColumna(e, b.previa); assert.deepEqual([s.preguntas.map((v) => v.id), s.columnas], [["cosecha", "venta"], ["Kilos", "Saldo"]]); // "Kilos" vale para dos preguntas: no se elige ninguna
  const visto = { ...b, previa: { ...b.previa, por: {} } }; assert.equal(motivosDelLote(e, [visto])[0], "Sin columna para 2 preguntas, y 2 columnas sin usar"); assert.equal(motivosDelLote(e, [{ ...b, previa: { ...b.previa, vistas: true } }])[0], "");
});
