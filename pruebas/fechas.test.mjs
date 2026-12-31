// Preguntas de fecha y tiempo entre dos fechas. Cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { revisarEstudio } from "../src/datos/almacen.js";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { armarFuente } from "../src/datos/fuentes.js";
import { leerXlsform } from "../src/datos/leer-xlsform.js";
import { hojasDePlantilla } from "../src/datos/plantilla.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { conectar, posiblesSaltos, variableNueva } from "../src/dominio/medicion/editar.js";
import { enDatos } from "../src/dominio/medicion/en-datos.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { validarEstandar } from "../src/dominio/medicion/estandar.js";
import { limites, valorDe } from "../src/dominio/medicion/evaluar.js";
import { aSerie, deSerie, fechaEnTexto, leerFecha, ordenDeFechas, tiempo } from "../src/dominio/medicion/fechas.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { mostrar, ordenar, revision, valorDecidido } from "../src/dominio/medicion/ordenar.js";
import { mensajeDe, vigentes } from "../src/dominio/medicion/reglas.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const v0 = estudioVacio("x"), F = aSerie, fecha = (id, nombre, a, b) => ({ id, clase: "entero", fecha: true, nombre, pregunta: `¿${nombre}?`, ayuda: "", minimo: F(a), maximo: F(b) }), entre = (id, op, a, b, unidad) => ({ id, clase: "calculada", nombre: id, pregunta: "", ayuda: "", op, a, b, unidad });
const e = { ...v0, nombre: "Niños", uno: "niño", varios: "niños", variables: [{ ...v0.variables[0], id: "codigo", pregunta: "Código" }, fecha("nace", "Nacimiento", "2018-01-01", "2026-12-31"), fecha("visita", "Visita", "2026-01-01", "2026-12-31"), entre("meses", "meses", "nace", "visita", "meses"), entre("edad", "anos", "nace", "visita", "años"), entre("dias", "dias", "nace", "visita", "días")],
  indicadores: ["meses", "edad", "dias"].map((n, k) => ({ ...v0.indicadores[0], id: `i_${k + 1}`, nombre: `Promedio de ${n}`, tipo: "promedio", cond: [], base: [], num: n, den: null })) };
const cols = ["codigo", "nace", "visita"], FILAS = [["001", "15/03/2024", "2026-03-14"], ["002", "31 de enero de 2026", "28-02-2026"], ["003", "", "2026-06-30"], ["004", "2026-05-02", "2026-05-01"], ["005", "05/20/2025", "2026-05-20"]];
const con = { ...e, fuentes: [armarFuente(e, { hoja: { nombre: "h", filas: [cols, ...FILAS] }, columnas: Object.fromEntries(cols.map((c, k) => [c, k])), nombre: "f", archivo: "f.csv", medicion: "base", pregunta: "igual" })] };

test("fechas: como llegan, y el tiempo entre dos", () => {
  assert.equal(F("2024-01-01"), 45292); assert.deepEqual([deSerie(45292), fechaEnTexto(45292)], ["2024-01-01", "1 ene 2024"]);
  for (const t of ["2019-03-04", "2019-03-04T10:20:00.000-05:00", "4/3/2019", "04.03.2019", "4 de marzo de 2019", "4 mar 2019", "04-Mar-2019", "4 marzo del 2019", "04/03/2019 10:20"]) assert.deepEqual(leerFecha(t), { n: F("2019-03-04") }, t);
  assert.deepEqual([leerFecha("4/3/19"), leerFecha("4/3/85").propone], [{ propone: F("2019-03-04"), motivo: "El año viene con dos cifras" }, F("1985-03-04")]); assert.deepEqual(leerFecha("03/25/2019"), { propone: F("2019-03-25"), motivo: "El mes viene antes que el día" });
  for (const t of ["31/02/2019", "15000", "marzo 2019", "ayer", "2019-13-01", "4 foo 2019"]) assert.equal(leerFecha(t), null, t);
  const de = (op, a, b) => tiempo(op, F(a), F(b));
  assert.deepEqual([de("meses", "2026-01-31", "2026-02-28"), de("meses", "2024-03-15", "2026-03-14"), de("meses", "2024-03-15", "2026-03-15"), de("anos", "2024-02-29", "2025-02-28"), de("anos", "2024-02-29", "2025-03-01"), de("dias", "2024-02-28", "2024-03-01"), de("dias", "2026-01-02", "2026-01-01")], [0, 23, 24, 0, 1, 2, null]);
});
test("fechas: base, límites, revisión y contradicción", () => {
  assert.deepEqual(validarEstandar(e), []); const o = ordenar(con), x = (id) => o.registros.map((r) => valorDe(con, r, id).x ?? null);
  // 001: del 15 mar 2024 al 14 mar 2026. 002: del 31 ene al 28 feb. 003: sin nacimiento. 004: nace después de la visita. 005: el mes va primero, por revisar
  assert.deepEqual([x("meses"), x("edad"), x("dias")], [[23, 0, null, null, null], [1, 0, null, null, null], [729, 28, null, null, null]]);
  assert.deepEqual(limites(con, o.registros[2], "edad"), [0, 8]); // nació entre el 30 jun 2026, a más tardar, y el 1 ene 2018
  const r = revision(con, o); assert.deepEqual(r.contradicciones.map((y) => y.registro.codigo).length, 1); assert.deepEqual(r.pendientes.filter((y) => y.propuesta).map((y) => [y.crudo, mostrar(y.variable, y.propuesta.valor)]), [["05/20/2025", "20 may 2025"]]);
  assert.deepEqual(vigentes(e).map((y) => [y.a, y.op, y.b]), [["nace", "<=", "visita"]]); assert.equal(mensajeDe(e, vigentes(e)[0]), '"Nacimiento" no puede ser posterior a "Visita".');
  assert.deepEqual([valorDecidido(e.variables[1], "2020-05-06"), valorDecidido(e.variables[1], "2010-05-06")], [{ valor: F("2020-05-06") }, { error: "Debe ser una fecha del 1 ene 2018 al 31 dic 2026" }]);
  const k = calcular({ ...con, indicador: { ...e.indicadores[0], uno: "niño", varios: "niños" } }, o, "base"); assert.deepEqual([k.cifra, k.conDato], [11.5, 2]); // (23 + 0) ÷ 2
  const d = enDatos(con, o, "base", e.variables[1]); assert.deepEqual([d.filas.map((y) => [y.rotulo, y.n]), d.numero], [[["2024", 1], ["2026", 1]], null]); // la 004 se contradice y no cuenta
});
test("fechas: formulario, ficha, entrega, plantilla y cuestionario", () => {
  const h = xlsform(e, "1"), fila = (n) => h[0].filas.find((y) => y[1] === n), l = leerXlsform(h), de = (id) => l.preguntas.find((p) => p.variable.id === id);
  assert.equal(fila("nace")[0], "date"); assert.match(fila("nace")[6], /^\. >= date\('2018-01-01'\) and \. <= date\('2026-12-31'\)/); assert.match(fila("visita")[6], /\(\$\{nace\} = \x27\x27 or \$\{nace\} <= \.\)/); assert.match(fila("nace")[7], /Elige una fecha del 1 ene 2018 al 31 dic 2026/);
  for (const v of e.variables.slice(1)) assert.deepEqual(Object.fromEntries(["clase", "fecha", "minimo", "maximo", "op", "a", "b", "unidad"].map((c) => [c, de(v.id).variable[c]])), Object.fromEntries(["clase", "fecha", "minimo", "maximo", "op", "a", "b", "unidad"].map((c) => [c, v[c]])), v.id);
  assert.deepEqual([l.preguntas.flatMap((p) => p.avisos), l.reglas, l.control.length], [[], [], 0]);
  const f = fichaDesdeHojas(hojasDeFicha(e)); assert.deepEqual(f.variables.slice(1).map((v) => [v.fecha, v.minimo, v.maximo, v.op, v.a, v.b]), e.variables.slice(1).map((v) => [v.fecha, v.minimo, v.maximo, v.op, v.a, v.b]));
  const [cab, a, , c] = expediente(con, ordenar(con), { sinCodigos: false }).find((y) => y.nombre === "base").filas; assert.deepEqual(a[cab.indexOf("nace")], { v: F("2024-03-15"), estilo: "fecha" }); assert.match(a[cab.indexOf("meses")].f, /DATEDIF\(.*"m"\)/); assert.equal(c[cab.indexOf("meses")].v, ""); assert.ok(escribirXlsx(expediente(con, ordenar(con), { sinCodigos: false })).length);
  assert.ok(hojasDePlantilla(e, { id: "p", nombre: "P", responsable: "R", medicion: "base" })[1].validaciones.some((y) => y.tipo === "date" && y.uno === F("2018-01-01")));
  assert.equal(cuestionario(e).bloques.flatMap((b) => b.preguntas).find((q) => q.fecha).regla, "Del 1 ene 2018 al 31 dic 2026"); assert.ok(revisarEstudio(JSON.parse(JSON.stringify(e))));
});
test("fechas: semanas cumplidas en la base, en el formulario, en la ficha y en el Excel de la entrega", () => {
  assert.deepEqual([["2026-01-01", "2026-01-07"], ["2026-01-01", "2026-01-08"], ["2025-09-03", "2026-05-20"]].map(([a, b]) => tiempo("semanas", F(a), F(b))), [0, 1, 37]); // 259 días entre 7
  const s = { ...e, variables: e.variables.map((v) => (v.id === "dias" ? { ...v, op: "semanas", unidad: "semanas" } : v)) }; assert.deepEqual(validarEstandar(s), []);
  assert.equal(leerXlsform(xlsform(s, "1")).preguntas.find((p) => p.variable.id === "dias").variable.op, "semanas"); assert.equal(fichaDesdeHojas(hojasDeFicha(s)).variables.find((v) => v.id === "dias").op, "semanas");
});
test("fechas: dónde se pueden usar", () => {
  assert.match(conectar(e, e.indicadores[0], "nace").motivo, /es una fecha/); assert.deepEqual(posiblesSaltos(e, "dias").map((v) => v.id), ["codigo", "meses", "edad"].filter((x) => posiblesSaltos(e, "dias").some((v) => v.id === x)));
  const t = variableNueva(e, "tiempo"); assert.deepEqual([t.a, t.b, t.op, t.unidad], ["nace", "visita", "dias", "días"]);
  const cambia = (id, c) => ({ ...e, variables: e.variables.map((v) => (v.id === id ? { ...v, ...c } : v)) }); assert.match(validarEstandar(cambia("edad", { b: null }))[0].texto, /Falta una fecha/); assert.match(validarEstandar(cambia("edad", { b: "nace" }))[0].texto, /dos veces la misma fecha/); assert.match(validarEstandar(cambia("nace", { minimo: F("2027-01-01") }))[0].texto, /primera fecha anterior/);
});
test("fechas: las de un formulario de otros", () => {
  const l = (...c) => leerXlsform([{ nombre: "survey", filas: [["type", "name", "label", "constraint", "calculation"], ["today", "hoy"], ["date", "nac", "Nacimiento", ". <= today()"], ["date", "fin", "Fin", ". >= date('2020-01-01')"], ["date", "otra", "Otra"], ["integer", "a", "A"], ...c.map((t, k) => ["calculate", `k${k}`, "", "", t])] }]), k = (t) => { const v = l(t).preguntas.find((p) => p.variable.id === "k0"); return v && [v.variable.op, v.variable.a, v.variable.b, v.avisos.length]; };
  assert.deepEqual([k("${fin} - ${nac}"), k("int(${fin} - ${nac})"), k("if(${fin} != '' and ${nac} != '', ${fin} - ${nac}, '')")], Array(3).fill(["dias", "nac", "fin", 0]));
  assert.deepEqual([k("int((${fin} - ${nac}) div 365.25)"), k("(decimal-date-time(${fin}) - decimal-date-time(${nac})) div 30"), k("int((today() - ${nac}) div 365.25)"), k("int((${hoy} - date(${nac})) div 365)")], [["anos", "nac", "fin", 1], ["meses", "nac", "fin", 1], ["anos", "nac", "fecha_entrevista", 2], ["anos", "nac", "fecha_entrevista", 2]]);
  assert.deepEqual([k("int((${fin} - ${nac}) div 7)"), k("(${fin} - ${nac}) div 7"), k("(${fin} - ${nac}) div 12")], [["semanas", "nac", "fin", 0], ["semanas", "nac", "fin", 1], undefined]); const x = l("${fin} - ${nac}", "if(${k0} > 30, 1, 0)"); assert.deepEqual([x.control.map((c) => c.id), x.indicadores[0].indicador.cond[0].v], [["otra"], "k0"]);
});
test("fechas: en la app se unen dos y se elige la unidad", async () => {
  const a = await abrirApp({ hash: "#estandar" }), est = () => JSON.parse(a.w.localStorage.getItem("compas.trabajo")).estudio.variables, elegir = (t) => a.pulsar([...a.d.querySelectorAll(".menu button")].find((b) => b.textContent.startsWith(t)));
  for (const n of ["Nacimiento", "Visita"]) { await a.pulsar(/^Pregunta$/); await elegir("Fecha"); await a.escribir("Nombre de la variable", n); }
  assert.equal(est().at(-1).fecha, true); await a.escribir("Primera fecha", "2020-02-03"); assert.equal(est().at(-1).minimo, F("2020-02-03"));
  await a.pulsar(/^Pregunta$/); await elegir("Tiempo"); assert.deepEqual([est().at(-1).a, est().at(-1).b].map((id) => est().find((v) => v.id === id).nombre), ["Nacimiento", "Visita"]);
  await a.pulsar("días"); await elegir("años"); assert.deepEqual([est().at(-1).op, est().at(-1).unidad], ["anos", "años"]); assert.deepEqual(a.errores, []); a.w.close();
});
test("fechas: el orden de día y mes se decide por la columna entera", () => {
  assert.deepEqual([["3/4/2019", "25/4/2019"], ["3/4/2019", "3/25/2019"], ["3/25/2019", "25/3/2019"], ["3/4/2019"]].map(ordenDeFechas), ["", "mes", "mezcla", ""]);
  assert.deepEqual([leerFecha("3/4/2019", "mes").propone, leerFecha("3/4/2019", "mezcla").propone, leerFecha("4/4/2019", "mes").n, leerFecha("2019-04-03", "mes").n], ["2019-03-04", "2019-04-03", "2019-04-04", "2019-04-03"].map(F));
  const filas = [["001", "03/04/2024", "2026-05-01"], ["002", "03/25/2024", "2026-05-01"], ["003", "05/05/2024", "2026-05-01"]], x = { ...e, fuentes: [armarFuente(e, { hoja: { nombre: "h", filas: [cols, ...filas] }, columnas: { codigo: 0, nace: 1, visita: 2 }, nombre: "f", archivo: "f.csv", medicion: "base", pregunta: "igual" })] }, o = ordenar(x);
  assert.deepEqual(o.registros.map((r) => valorDe(x, r, "nace").x ?? null), [null, null, F("2024-05-05")]); assert.deepEqual(revision(x, o).pendientes.map((y) => mostrar(y.variable, y.propuesta.valor)), ["4 mar 2024", "25 mar 2024"]);
});
