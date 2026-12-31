// Tabulados: cuenta hecha a mano, hojas del archivo y pantalla.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { unzipSync } from "fflate";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
import { hojasDeTabulados } from "../src/datos/tabulados-xlsx.js";
import { escribirXlsx, leerXlsx } from "../src/datos/xlsx.js";
import { calcular, cruzar, medicionesConDatos } from "../src/dominio/medicion/indicador.js";
import { cambiosDesdeInforme, informe, registrarInforme } from "../src/dominio/medicion/informe.js";
import { laminasDe } from "../src/datos/pptx.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { paresDe, tabular } from "../src/dominio/medicion/tabulados.js";
import { ESTUDIO_EJEMPLO as E, estudioVacio } from "../src/ejemplo/estudio.js";
import { tabularFicha } from "../src/dominio/tabulados-ficha.js";
import { procesar } from "../src/dominio/registros.js";
import { abrirApp } from "./navegador.mjs";

const r1 = (x) => Math.round(x * 10) / 10;
/** Seis talleres: zona A con sí, sí y no; zona B con no y un dato por revisar; uno sin zona, que dice sí. Personas: 2, 4, 9, 1, 3 y vacío. */
function chico() {
  const e = estudioVacio("prueba"), si = [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }]; Object.assign(e, { uno: "taller", varios: "talleres" });
  e.variables = [e.variables[0], { ...e.variables[1], id: "respuesta", nombre: "Extintor", pregunta: "¿Tiene extintor?", clase: "opciones", opciones: si },
    { id: "zona", nombre: "Zona", pregunta: "Zona", clase: "opciones", cruce: true, opciones: [{ valor: "a", rotulo: "A" }, { valor: "b", rotulo: "B" }, { valor: "c", rotulo: "C" }] },
    { id: "riesgos", nombre: "Riesgos", pregunta: "¿Qué riesgos hay?", clase: "multiple", opciones: [{ valor: "fuego", rotulo: "Fuego" }, { valor: "ruido", rotulo: "Ruido" }] },
    { id: "gente", nombre: "Personas", pregunta: "¿Cuántas personas trabajan?", clase: "entero", minimo: 0, maximo: 50, unidad: "personas", tramos: [0] }];
  Object.assign(e.indicadores[0], { nombre: "Talleres seguros", cond: [{ id: "c1", v: "respuesta", vals: ["si"] }, { id: "c2", v: "riesgos", vals: ["fuego"] }, { id: "c3", v: "gente", op: ">=", n: 1 }] });
  const f = [["si", "a", "Fuego; Ruido", "2"], ["si", "a", "Fuego", "4"], ["no", "a", "Ruido", "9"], ["no", "b", "Ruido", "1"], ["quizá", "b", "Fuego", "3"], ["si", "", "Fuego", ""]];
  e.fuentes = [{ id: "f", nombre: "Lista", tipo: "carga", medicion: "base", cargada: "2026-05-04", preguntas: { respuesta: "igual" }, sinOpciones: {}, columnas: Object.fromEntries(["codigo", "respuesta", "zona", "riesgos", "gente"].map((x) => [x, x])), filas: f.map(([respuesta, zona, riesgos, gente], i) => ({ codigo: `0${i + 1}`, respuesta, zona, riesgos, gente })) }];
  return e;
}
test("tabulados: porcentajes, casos y base, en el total y por zona, hechos a mano", () => {
  const e = chico(), T = tabular(e, ordenar(e), "base"), de = (id) => T.preguntas.find((q) => q.id === id), fila = (id, n) => de(id).filas.find((f) => f.nombre === n);
  assert.deepEqual(T.columnas.map((c) => [c.cruce, c.nombre, c.n]), [["", "Total", 6], ["Zona", "A", 3], ["Zona", "B", 2]]); // nadie es de la zona C
  assert.deepEqual(de("respuesta").base, [5, 3, 1]); assert.deepEqual(fila("respuesta", "Sí").casos, [3, 2, 0]); assert.deepEqual(fila("respuesta", "Sí").valores.map(r1), [60, 66.7, 0]); assert.equal(de("respuesta").sinDato, 1);
  assert.deepEqual(fila("riesgos", "Fuego").casos, [4, 2, 1]); assert.deepEqual(fila("riesgos", "Ruido").casos, [3, 2, 1]); assert.deepEqual(fila("riesgos", "Ruido").valores.map(r1), [50, 66.7, 50]);
  assert.deepEqual(de("gente").base, [5, 3, 2]); assert.deepEqual(de("gente").filas.map((f) => [f.nombre, ...f.valores.map(r1)]), [["Promedio", 3.8, 5, 2], ["Mediana", 3, 4, 2], ["Mínimo", 1, 2, 1], ["Máximo", 9, 9, 3]]);
  assert.equal(tabular(e, ordenar(e), "cierre"), null); assert.ok(!T.preguntas.some((q) => q.nombre === "Código"));
});
test("tabulados: los indicadores y un cruce doble, hechos a mano", () => {
  const e = chico(); e.variables[1] = { ...e.variables[1], cruce: true }; const o = ordenar(e), [par, ...mas] = paresDe(e); assert.equal(mas.length, 0); assert.equal(par.nombre, "Extintor y zona");
  const T = tabular(e, o, "base", par), I = T.indicadores[0], col = (n) => T.columnas.findIndex((c) => c.nombre === n), si = T.preguntas.find((q) => q.id === "riesgos").filas[0];
  // Seguros: sí, con fuego y al menos una persona. Cumplen 1 y 2; no cumplen 3 y 4; el 5 está por revisar y el 6 no dice cuántas personas son
  assert.deepEqual([I.nombre, I.base[0], I.filas[0].casos[0], I.filas[0].valores[0], I.sinDato, I.noCorresponde], ["Talleres seguros", 4, 2, 50, 2, 0]);
  assert.deepEqual(T.columnas.filter((c) => c.cruce === par.nombre).map((c) => [c.nombre, c.n]), [["Sí, A", 2], ["No, A", 1], ["No, B", 1]]); // el 5 no tiene respuesta y el 6 no tiene zona
  assert.deepEqual([I.filas[0].valores[col("Sí, A")], I.filas[0].valores[col("No, B")], si.casos[col("Sí, A")], si.casos[col("No, A")]], [100, 0, 2, 0]);
  const h = hojasDeTabulados([T], { estudio: "x", varios: "talleres" }).map((x) => x.filas.map((f) => f.map((c) => c.v))); assert.deepEqual(h[0][1].slice(0, 4), ["Talleres seguros", "Indicador", "Cifra", 50]); assert.equal(h[1][1][3], 2); assert.ok(h[0][0].includes("Extintor y zona: Sí, A"));
});
test("tabulados: en el ejemplo, cada indicador da la misma cifra que en Resultados", () => {
  const o = ordenar(E); for (const m of medicionesConDatos(E)) for (const q of tabular(E, o, m.id).indicadores) { const c = calcular(conIndicador(E, q.id.slice(10)), o, m.id); assert.equal(q.filas[0].valores[0], c.cifra); assert.equal(q.base[0], c.conDato); }
});
test("tabulados: el archivo lleva porcentajes, casos, faltantes y notas, sin códigos de registro", async () => {
  const e = chico(), T = tabular(e, ordenar(e), "base"), hojas = hojasDeTabulados([T], { estudio: "Prueba", varios: "talleres" }); assert.deepEqual(hojas.map((h) => h.nombre), ["Línea base, porcentajes", "Línea base, casos", "sin dato", "notas"]);
  const v = (h) => h.filas.map((f) => f.map((c) => c.v)); assert.deepEqual(v(hojas[0])[0], ["Variable", "Pregunta", "Respuesta", "Total", "Zona: A", "Zona: B"]); assert.ok(v(hojas[0]).some((f) => f[2] === "Promedio, personas" && f[3] === 3.8)); assert.ok(!v(hojas[1]).some((f) => /Promedio/.test(f[2])));
  assert.deepEqual(v(hojas[2]).find((f) => f[0] === "Extintor"), ["Extintor", "Línea base", 6, 5, 1, 0]); assert.doesNotMatch(JSON.stringify(hojas), /"0[1-6]"/); assert.ok(await leerXlsx(escribirXlsx(hojas)));
});
test("tabulados: en el ejemplo la base de cada cruce no pasa del total y ninguna hoja pierde preguntas", () => {
  const o = ordenar(E), l = medicionesConDatos(E).map((m) => tabular(E, o, m.id)); assert.ok(l.length > 1); const hojas = hojasDeTabulados(l, { estudio: E.nombre, ejemplo: true, varios: E.varios });
  assert.ok(hojas.every((h) => h.nombre.length <= 31)); assert.equal(new Set(hojas.map((h) => h.nombre)).size, hojas.length);
  for (const T of l) for (const q of T.preguntas) { assert.equal(q.base[0] + q.sinDato + q.noCorresponde, T.registros); for (const c of new Set(T.columnas.map((x) => x.cruce))) assert.ok(T.columnas.reduce((s, x, k) => s + (x.cruce === c ? q.base[k] : 0), 0) <= q.base[0]); if (q.clase === "una") q.base.forEach((n, k) => assert.equal(q.filas.reduce((s, f) => s + f.casos[k], 0), n)); }
  assert.equal(calcular(E, o, "base").total, cruzar(E, o, "base", E.variables.find((v) => v.cruce).id).reduce((s, f) => s + f.total, 0));
});
test("tabulados: la pantalla cambia de medición y de cruce, y descarga el Excel", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }); await a.pulsar("Tabulados"); const previa = () => a.texto(".informes__previa"), sel = (r) => [...a.d.querySelectorAll("label, .campo")].find((x) => x.textContent.startsWith(r)).querySelector("select");
  assert.match(previa(), /Cierre, por/); assert.ok(a.d.querySelectorAll(".tabulado").length > 2); const antes = previa();
  await a.escribir("Medición a la vista", "Línea base"); assert.match(previa(), /Línea base, por/); await a.escribir("Cruce a la vista", "Solo el total"); assert.doesNotMatch(previa(), /Línea base, por/); assert.notEqual(previa(), antes);
  await a.pulsar("Descargar tabulados"); assert.match(a.descargas.at(-1).nombre, /^tabulados-.*\.xlsx$/); assert.deepEqual(a.errores, []); a.w.close();
});
test("fecha de cada medición: va en los tabulados y en la portada de la presentación, y deja el informe desactualizado", () => {
  const con = { ...E, periodos: { base: "Marzo de 2026" } }, o = ordenar(con), T = tabular(con, o, "base"), notas = hojasDeTabulados([T], { estudio: "x", varios: "y" }).at(-1); assert.ok(notas.filas.some((f) => f[0].v === "Fecha, línea base" && f[1].v === "Marzo de 2026"));
  assert.match(JSON.stringify(laminasDe(informe(con, o, "2026-12-31"), "2026-12-31")[0]), /Línea base: Marzo de 2026\./);
  const hecho = { ...E, informe: registrarInforme(E, "word", "2026-12-31") }; assert.deepEqual(cambiosDesdeInforme(hecho, "word"), []); assert.deepEqual(cambiosDesdeInforme({ ...hecho, periodos: con.periodos }, "word"), ["las fechas de las mediciones"]);
});
test("tabulados de una ficha: sin \"No aplica\" en la base, por región y tipo", async () => {
  const sn = [{ valor: "si", rotulo: "Sí", puntos: 100 }, { valor: "no", rotulo: "No", puntos: 0 }, { valor: "na", rotulo: "No aplica", noAplica: true }], c = (id, mas) => ({ id, columna: id, texto: `Criterio ${id}`, peso: 1, critico: false, clase: "opciones", opciones: sn, ...mas });
  const F = { nombre: "Prueba", version: 1, campos: { codigo: "codigo", nombre: "nombre", region: "region", tipo: "tipo", fecha: "fecha" }, catalogos: { region: [], tipo: [{ valor: "a", rotulo: "Agrícola" }, { valor: "b", rotulo: "Pecuaria" }] }, partes: [{ id: "g", nombre: "General", peso: 100 }], niveles: [{ id: "alto", nombre: "Alcanza", desde: 75 }, { id: "bajo", nombre: "No alcanza", desde: 0 }],
    secciones: [{ id: "s", parte: "g", nombre: "Uno", peso: 50, tipos: [], criterios: [c("x"), c("v", { clase: "varias", opciones: [{ valor: "p", rotulo: "P", puntos: 50 }, { valor: "q", rotulo: "Q", puntos: 50 }] })] }, { id: "t", parte: "g", nombre: "Dos", peso: 50, tipos: ["a"], criterios: [c("n", { clase: "numero", minimo: 0, maximo: 9, unidad: "visitas", tramos: [{ desde: 0, puntos: 0 }, { desde: 3, puntos: 100 }] })] }] };
  const f = (i, region, tipo, x, v, n) => ({ uuid: `u${i}`, valores: { codigo: `P-${i}`, nombre: `Persona ${i}`, region, tipo, fecha: "2026-10-05", x, v, n } });
  const l = procesar(F, { registros: [f(1, "Norte", "a", "si", "p q", "4"), f(2, "Sur", "a", "na", "p", "2"), f(3, "Sur", "b", "no", "q", ""), f(4, "Sur", "b", "tal vez", "p", "")] }, "2026-12-30").productores, T = tabularFicha(l, F), q = (id) => T.preguntas.find((y) => y.id === id);
  assert.deepEqual(T.columnas.map((y) => [y.nombre, y.n]), [["Total", 4], ["Norte", 1], ["Sur", 3], ["Agrícola", 2], ["Pecuaria", 2]]);
  assert.deepEqual([q("x").base, q("x").filas.map((y) => y.casos), q("x").sinDato, q("x").noCorresponde], [[2, 1, 1, 1, 1], [[1, 1, 0, 1, 0], [1, 0, 1, 0, 1]], 1, 1]); assert.equal(q("x").filas[0].valores[0], 50);
  assert.deepEqual(q("v").filas.map((y) => y.casos[0]), [3, 2]); assert.deepEqual([q("n").base[0], q("n").noCorresponde, q("n").filas[0].valores[0]], [2, 2, 3]); assert.equal(q("puntaje").sinDato, 1); assert.equal(tabularFicha([], F), null);
  assert.doesNotMatch(JSON.stringify(hojasDeTabulados([T], { deFicha: true, estudio: "x", varios: "evaluaciones" })), /Persona|P-\d/);
  const a = await abrirApp({ hash: "#informes" }); await a.pulsar("Tabulados"); assert.match(a.texto(".informes__previa"), /Puntaje, de 0 a 100/); await a.pulsar("Descargar tabulados"); assert.match(a.descargas.at(-1).nombre, /^tabulados-evaluacion-/); assert.deepEqual(a.errores, []); a.w.close();
});
test("hojas para imprimir: la primera fila se repite en cada página, y solo en las horizontales", () => {
  const f = [[{ v: "a" }], [{ v: "1" }]], libro = (hojas) => new TextDecoder().decode(unzipSync(escribirXlsx(hojas))["xl/workbook.xml"]);
  const t = libro([{ nombre: "survey", filas: f }, { nombre: "D'Onofrio & hijos", horizontal: true, filas: f }]);
  assert.equal(t.match(/<definedName /g).length, 1); assert.ok(t.includes(`localSheetId="1">'D''Onofrio &amp; hijos'!$1:$1</definedName>`)); assert.doesNotMatch(libro([{ nombre: "survey", filas: f }]), /definedNames/);
});
test("tabulados: de una pregunta de fecha van la primera y la última, no un número de días", () => {
  // 46000 es el 9 dic 2025 y 46005 el 14 dic 2025, contados desde el 30 dic 1899
  const n = E.variables.find((v) => v.clase === "entero"), e = { ...E, variables: E.variables.map((v) => (v === n ? { ...v, minimo: 46000, maximo: 46010 } : v)), fuentes: E.fuentes.map((f) => ({ ...f, filas: f.filas.map((x, k) => ({ ...x, [n.id]: 46000 + k })) })) };
  const T = tabular({ ...e, variables: e.variables.map((v) => (v.id === n.id ? { ...v, fecha: true } : v)) }, ordenar(e), "base"), q = T.preguntas.find((x) => x.id === n.id); assert.deepEqual(q.filas.map((f) => [f.nombre, f.valores[0]]), [["Primera fecha", "9 dic 2025"], ["Última fecha", "14 dic 2025"]]);
  assert.match(JSON.stringify(hojasDeTabulados([T], { estudio: "x", varios: "hogares" })), /"v":"9 dic 2025","estilo":"texto"/);
});
