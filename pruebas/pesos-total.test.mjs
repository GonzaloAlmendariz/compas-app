// Pesos en un total o en un promedio. Cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { revisarEstudio } from "../src/datos/almacen.js";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { armarFuente } from "../src/datos/fuentes.js";
import { leerXlsform } from "../src/datos/leer-xlsform.js";
import { renombrar, retirarVariable } from "../src/dominio/medicion/editar.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { cambiosDesdeFijada, fijar, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { limites, valorDe } from "../src/dominio/medicion/evaluar.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const v0 = estudioVacio("x"), num = (id, mas = {}) => ({ id, clase: "entero", nombre: id, pregunta: `¿${id}?`, ayuda: "", minimo: 0, maximo: 10, unidad: "", tramos: [0], ...mas }), total = (id, suman, pesos, mas = {}) => ({ id, clase: "calculada", nombre: id, pregunta: "", ayuda: "", op: "total", suman, pesos, unidad: "", ...mas });
const e = { ...v0, nombre: "Vivienda", variables: [{ ...v0.variables[0], id: "codigo", pregunta: "Código" }, { id: "red", clase: "opciones", nombre: "Red", pregunta: "¿Red?", ayuda: "", opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] }, num("piso"), num("techo"), num("agua", { si: { v: "red", vals: ["si"] } }),
  total("indice", ["piso", "techo", "agua"], { piso: 0.5, agua: 2 }), total("media", ["piso", "techo", "agua"], { piso: 3, agua: 2 }, { media: true })],
  indicadores: ["indice", "media"].map((n, k) => ({ ...v0.indicadores[0], id: `i_${k + 1}`, nombre: `Promedio de ${n}`, tipo: "promedio", cond: [], base: [], num: n, den: null })) };
const cols = ["codigo", "red", "piso", "techo", "agua"], FILAS = [["001", "Sí", 4, 6, 5], ["002", "No", 4, 6, ""], ["003", "Sí", 4, "", 5]];
const con = { ...e, fuentes: [armarFuente(e, { hoja: { nombre: "h", filas: [cols, ...FILAS] }, columnas: Object.fromEntries(cols.map((c, k) => [c, k])), nombre: "f", archivo: "f.csv", medicion: "base", pregunta: "igual" })] };
const de = (l, id) => l.find((v) => v.id === id);

test("pesos: suma, promedio y entre qué valores queda", () => {
  assert.deepEqual(validarEstandar(e), []); const o = ordenar(con), x = (id) => o.registros.map((r) => valorDe(con, r, id).x ?? null);
  assert.deepEqual(x("indice"), [2 + 6 + 10, 2 + 6, null]);
  assert.deepEqual(x("media"), [28 / 6, 18 / 4, null]); // (12 + 6 + 10) ÷ (3 + 1 + 2). En 002 el agua no correspondía: (12 + 6) ÷ (3 + 1)
  assert.deepEqual(limites(con, o.registros[2], "indice"), [12, 22]); assert.deepEqual(limites(con, o.registros[2], "media"), [22 / 6, 32 / 6]);
});
test("pesos: van al formulario, a la ficha y a la entrega, y vuelven iguales", () => {
  const h = xlsform(e, "1"), l = leerXlsform(h).preguntas.map((p) => p.variable), f = fichaDesdeHojas(hojasDeFicha(e)).variables;
  for (const [id, pesos] of [["indice", { piso: 0.5, agua: 2 }], ["media", { piso: 3, agua: 2 }]]) for (const y of [l, f]) assert.deepEqual([de(y, id).suman, de(y, id).pesos], [["piso", "techo", "agua"], pesos], id);
  const [cab, ...filas] = expediente(con, ordenar(con), { sinCodigos: false }).find((y) => y.nombre === "base").filas; assert.deepEqual(filas.map((y) => y[cab.indexOf("indice")].v), [18, 8, ""]);
});
test("pesos: retirar, renombrar, fijar y un peso que no sirve", () => {
  assert.deepEqual(de(retirarVariable(e, "agua").variables, "indice").pesos, { piso: 0.5 }); assert.deepEqual(de(renombrar(e, "piso", "suelo").variables, "indice").pesos, { suelo: 0.5, agua: 2 });
  const con1 = (w) => (x) => ({ ...x, variables: x.variables.map((v) => (v.id === "indice" ? { ...v, pesos: { ...v.pesos, piso: w } } : v)) }), f = fijar(e, "Ana", "2026-01-01"), otro = con1(0.7)(f);
  assert.deepEqual([cambiosDesdeFijada(f, f.indicadores[0]), cambiosDesdeFijada(otro, otro.indicadores[0]), cambiosDesdeFijada(otro, otro.indicadores[1])], [[], ["condiciones"], []]);
  for (const w of [0, null, -1]) assert.match(validarEstandar(con1(w)(e))[0].texto, /cada peso debe ser un número mayor que cero/);
  assert.deepEqual(de(revisarEstudio(JSON.parse(JSON.stringify(e))).variables, "indice").pesos, { piso: 0.5, agua: 2 });
});
test("pesos: los de un formulario de otros", () => {
  const l = (c) => { const r = leerXlsform([{ nombre: "survey", filas: [["type", "name", "label", "calculation"], ["integer", "a", "A", ""], ["integer", "b", "B", ""], ["calculate", "m", "", c]] }]).preguntas.find((p) => p.variable.id === "m")?.variable; return r && [r.suman, r.pesos, Boolean(r.media)]; };
  assert.deepEqual(l("0.4 * ${a} + 0.6 * ${b}"), [["a", "b"], { a: 0.4, b: 0.6 }, false]); assert.deepEqual(l("(${a}*2 + ${b}) div 3"), [["a", "b"], { a: 2 }, true]); assert.deepEqual(l("(${a}*2 + ${b}) div 4"), [undefined, undefined, false]); // no divide entre los pesos: es una suma, y su división aparte
});
test("pesos: en la app se escriben junto a cada parte y se van con ella", async () => {
  const a = await abrirApp({ hash: "#estandar" }), est = () => JSON.parse(a.w.localStorage.getItem("compas.trabajo")).estudio.variables.at(-1), elegir = (t) => a.pulsar([...a.d.querySelectorAll(".menu button")].find((b) => b.textContent.startsWith(t)));
  await a.pulsar(/^Variable$/); await a.pulsar(/^Total/); await a.pulsar("elegir número o pregunta"); await elegir("Litros al día"); await a.pulsar("Añadir"); await elegir("Tamaño del hogar");
  await a.escribir("Peso de Litros al día", "0,4"); assert.deepEqual(Object.values(est().pesos), [0.4]); assert.match(a.d.querySelector(".editor .frase").textContent, /0\.4 × .*Litros al día/);
  await a.escribir("Peso de Litros al día", ""); assert.match(a.d.body.textContent, /cada peso debe ser un número mayor que cero/); await a.escribir("Peso de Litros al día", "1"); assert.equal(est().pesos, undefined);
  await a.escribir("Peso de Litros al día", "3"); await a.pulsar([...a.d.querySelectorAll(".editor .frase button")].find((b) => b.textContent.includes("Litros al día"))); await elegir("Quitar"); assert.equal(est().pesos, undefined); assert.deepEqual(a.errores, []); a.w.close();
});
