// Escalas: preguntas de opciones que entran en un total o en un promedio por los puntos de cada respuesta. Cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { armarFuente } from "../src/datos/fuentes.js";
import { leerXlsform } from "../src/datos/leer-xlsform.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { cambiosDesdeFijada, fijar, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { limites, valorDe } from "../src/dominio/medicion/evaluar.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { limitesPuntos, proponerPuntos, puntosDe } from "../src/dominio/medicion/puntos.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const v0 = estudioVacio("x"), GRADO = ["Nada", "Poco", "Mucho"], ops = (l) => l.map((rotulo) => ({ valor: rotulo.toLowerCase().replace("í", "i"), rotulo })), op = (id, nombre, l, mas = {}) => proponerPuntos({ id, clase: "opciones", nombre, pregunta: `¿${nombre}?`, ayuda: "", opciones: ops(l), ...mas });
const e = { ...v0, nombre: "Agua", uno: "hogar", varios: "hogares", variables: [{ ...v0.variables[0], id: "codigo", pregunta: "Código" }, op("red", "Tiene red", ["Sí", "No"]), op("segura", "Es segura", GRADO), op("puntual", "Es puntual", GRADO, { si: { v: "red", vals: ["si"] } }), op("come", "Qué comieron", ["Papa", "Fruta", "Carne"], { clase: "multiple" }),
  { id: "confianza", clase: "calculada", nombre: "Confianza", pregunta: "", ayuda: "", op: "total", media: true, suman: ["segura", "puntual"], unidad: "puntos" }, { id: "indice", clase: "calculada", nombre: "Índice", pregunta: "", ayuda: "", op: "total", suman: ["red", "segura", "puntual", "come"], unidad: "puntos" }, { id: "dieta", clase: "calculada", nombre: "Diversidad", pregunta: "", ayuda: "", op: "total", suman: ["come"], unidad: "" }],
  indicadores: ["confianza", "indice", "dieta"].map((num, k) => ({ ...v0.indicadores[0], id: `i_${k + 1}`, nombre: `Promedio de ${num}`, tipo: "promedio", cond: [], base: [], num, den: null })) };
// 001: segura 3, puntual 2. 002: sin red, puntual no corresponde. 003: falta puntual. 004: falta si tiene red
const cols = ["codigo", "red", "segura", "puntual", "come"], FILAS = [["001", "Sí", "Mucho", "Poco", "Papa; Carne"], ["002", "No", "Poco", "", "Fruta"], ["003", "Sí", "Mucho", "", "Papa"], ["004", "", "Mucho", "", "Papa; Fruta; Carne"]];
const con = { ...e, fuentes: [armarFuente(e, { hoja: { nombre: "h", filas: [cols, ...FILAS] }, columnas: Object.fromEntries(cols.map((c, k) => [c, k])), nombre: "f", archivo: "f.csv", medicion: "base", pregunta: "igual" })] };
const x = (o, id) => o.registros.map((r) => valorDe(con, r, id).x ?? null);

test("escala: puntos que se proponen, y los de una respuesta", () => {
  const p = (v) => v.opciones.map((o) => o.puntos); assert.deepEqual([p(e.variables[1]), p(e.variables[2]), p(e.variables[4])], [[1, 0], [1, 2, 3], [1, 1, 1]]);
  assert.deepEqual(p(proponerPuntos({ clase: "opciones", opciones: [{ valor: "5", rotulo: "Siempre" }, { valor: "1", rotulo: "Nunca" }, { valor: "99", rotulo: "No sabe", sinDato: true }] })), [5, 1, undefined]); // si el código es un número, ese
  assert.deepEqual([puntosDe(e.variables[4], "papa carne"), limitesPuntos(e.variables[4]), limitesPuntos(e.variables[2])], [2, [1, 3], [1, 3]]);
});
test("escala: suma, promedio y entre qué valores queda lo que falta", () => {
  assert.deepEqual(validarEstandar(e), []); const o = ordenar(con);
  assert.deepEqual(x(o, "confianza"), [2.5, 2, null, null]); // (3 + 2) ÷ 2. En 002 solo correspondía una: 2 ÷ 1
  assert.deepEqual(x(o, "indice"), [1 + 3 + 2 + 2, 0 + 2 + 0 + 1, null, null]); assert.deepEqual(x(o, "dieta"), [2, 1, 1, 3]);
  const l = (k, id) => limites(con, o.registros[k], id); assert.deepEqual([l(2, "confianza"), l(3, "confianza")], [[2, 3], [2, 3]]); // 003: (3 + 1) ÷ 2 y (3 + 3) ÷ 2. 004: puede no corresponder, y 3 ÷ 1 = 3
  assert.deepEqual([l(2, "indice"), l(3, "indice")], [[1 + 3 + 1 + 1, 1 + 3 + 3 + 1], [0 + 3 + 0 + 3, 1 + 3 + 3 + 3]]);
  const sin = { ...e, variables: e.variables.map((v) => (v.id === "segura" ? { ...v, opciones: v.opciones.map(({ puntos, ...y }, k) => (k ? { ...y, puntos } : y)) } : v)) }; assert.match(validarEstandar(sin)[0].texto, /una respuesta no tiene puntos/);
});
test("escala: va al formulario, a la ficha y a la entrega, y vuelve igual", () => {
  const h = xlsform(e, "1"), l = leerXlsform(h), de = (id) => l.preguntas.find((p) => p.variable.id === id).variable; assert.deepEqual([de("confianza").media, de("confianza").suman, de("indice").suman, de("indice").media], [true, ["segura", "puntual"], ["red", "segura", "puntual", "come"], undefined]);
  for (const v of e.variables.filter((y) => y.opciones && y.id !== "x")) assert.deepEqual(de(v.id).opciones.map((o) => o.puntos), v.opciones.map((o) => o.puntos), v.id);
  const f = fichaDesdeHojas(hojasDeFicha(e)); assert.deepEqual(f.variables.map((v) => [v.media, v.suman, v.opciones?.map((o) => o.puntos)]), e.variables.map((v) => [v.media, v.suman, v.opciones?.map((o) => o.puntos)]));
  const [cab, ...filas] = expediente(con, ordenar(con), { sinCodigos: false }).find((y) => y.nombre === "base").filas; assert.deepEqual(filas.map((y) => y[cab.indexOf("confianza")].v), [2.5, 2, "", ""]);
  assert.match(JSON.stringify(expediente(con, ordenar(con), { sinCodigos: false }).map((y) => y.filas)), /Nada \(1\), Poco \(2\), Mucho \(3\)\. Entre paréntesis, los puntos/);
});
test("escala: cambiar los puntos cambia la definición fijada", () => {
  const f = fijar(e, "Ana", "2026-01-01"), g = { ...f, variables: f.variables.map((v) => (v.id === "segura" ? { ...v, opciones: v.opciones.map((o) => ({ ...o, puntos: 9 })) } : v)) }; assert.deepEqual([cambiosDesdeFijada(f, f.indicadores[0]), cambiosDesdeFijada(g, g.indicadores[0])], [[], ["opciones"]]);
});
test("escala: un formulario de otros que promedia códigos, y otro que da puntos distintos a la misma pregunta", () => {
  const hojas = (...f) => [{ nombre: "survey", filas: [["type", "name", "label", "calculation"], ["select_one g", "a", "A", ""], ["select_one g", "b", "B", ""], ...f] }, { nombre: "choices", filas: [["list_name", "name", "label"], ["g", "1", "Nada"], ["g", "2", "Mucho"]] }];
  const l = leerXlsform(hojas(["calculate", "m", "", "(${a} + ${b}) div 2"])), m = l.preguntas.at(-1).variable; assert.deepEqual([m.op, m.media, m.suman, l.preguntas[0].variable.opciones.map((o) => o.puntos)], ["total", true, ["a", "b"], [1, 2]]);
  const r = leerXlsform(hojas(["calculate", "m", "", "${a} + ${b}"], ["calculate", "n", "", "if(${a} = '1', 5, 0) + if(${b} = '1', 5, 0)"], ["calculate", "k", "", "(${a} + ${b}) div 7"])); assert.deepEqual(r.omitidas.map((y) => y.nombre), ["n", "k"]); // "n" da otros puntos y "k" no divide entre sus dos preguntas
});
test("escala: en la app se arma con dos preguntas, se cambia un puntaje y se pide el promedio", async () => {
  const a = await abrirApp({ hash: "#estandar" }), est = () => JSON.parse(a.w.localStorage.getItem("compas.trabajo")).estudio.variables, elegir = (t) => a.pulsar([...a.d.querySelectorAll(".menu button")].find((b) => b.textContent.startsWith(t)));
  await a.pulsar(/^Variable$/); await a.pulsar(/^Total/); await a.pulsar("elegir número o pregunta"); await elegir("Recipiente"); await a.pulsar("Añadir"); await elegir("Tratamiento del agua");
  assert.deepEqual([est().at(-1).suman.length, est().at(-1).unidad], [2, "puntos"]); assert.deepEqual(est().find((v) => v.nombre === "Recipiente").opciones.map((o) => o.puntos), [1, 2]);
  await a.escribir("Puntos de Sin tapa en Recipiente", "0"); assert.equal(est().find((v) => v.nombre === "Recipiente").opciones.find((o) => o.rotulo === "Sin tapa").puntos, 0);
  await a.pulsar("Suma"); await elegir("Promedio"); assert.equal(est().at(-1).media, true); assert.deepEqual(a.errores, []); a.w.close();
});
