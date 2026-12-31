// Una variable que suma varios números. Cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { revisarEstudio } from "../src/datos/almacen.js";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { armarFuente } from "../src/datos/fuentes.js";
import { leerXlsform } from "../src/datos/leer-xlsform.js";
import { renombrar, retirarVariable } from "../src/dominio/medicion/editar.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { circular, operandos, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { limites, valorDe } from "../src/dominio/medicion/evaluar.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const num = (id, nombre, mas = {}) => ({ id, clase: "entero", nombre, pregunta: `¿Cuánto gastó en ${nombre}?`, ayuda: "", minimo: 0, maximo: 500, unidad: "soles", tramos: [0], ...mas }), v0 = estudioVacio("x");
const e = { ...v0, nombre: "Gastos", uno: "hogar", varios: "hogares", variables: [{ ...v0.variables[0], id: "codigo", pregunta: "Código" }, { id: "riega", clase: "opciones", nombre: "Riego", pregunta: "¿Riega?", ayuda: "", opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] }, num("semilla", "semilla"), num("abono", "abono"), num("agua", "agua", { si: { v: "riega", vals: ["si"] } }),
  { id: "gasto", clase: "calculada", nombre: "Gasto total", pregunta: "", ayuda: "", op: "total", suman: ["semilla", "abono", "agua"], unidad: "soles" }], indicadores: [{ ...v0.indicadores[0], id: "i_1", nombre: "Gasto por hogar", tipo: "promedio", cond: [], base: [], num: "gasto", den: null }] };
// 001: 10 + 20 + 30. 002 no riega: 10 + 20. 003: falta el abono, así que el total va de 40 a 540
const FILAS = [["001", "Sí", 10, 20, 30], ["002", "No", 10, 20, ""], ["003", "Sí", 10, "", 30]], cols = ["codigo", "riega", "semilla", "abono", "agua"];
const con = { ...e, fuentes: [armarFuente(e, { hoja: { nombre: "h", filas: [cols, ...FILAS] }, columnas: Object.fromEntries(cols.map((c, k) => [c, k])), nombre: "f", archivo: "f.csv", medicion: "base", pregunta: "igual" })] };

test("total: suma varios números, el que no correspondía vale cero y con uno que falta no hay total", () => {
  assert.deepEqual(validarEstandar(e), []); const o = ordenar(con), [a, b, c] = o.registros;
  assert.deepEqual([a, b, c].map((r) => valorDe(con, r, "gasto")), [{ estado: "dato", x: 60 }, { estado: "dato", x: 30 }, { estado: "falta" }]); assert.deepEqual(limites(con, c, "gasto"), [40, 540]);
  const k = calcular({ ...con, indicador: { ...e.indicadores[0], uno: "hogar", varios: "hogares" } }, o, "base"); assert.deepEqual([k.cifra, k.conDato, k.minimo.toFixed(1), k.maximo], [45, 2, "43.3", 210]); // (60 + 30 + 40) ÷ 3 y (60 + 30 + 540) ÷ 3
  assert.match(validarEstandar({ ...e, variables: e.variables.map((v) => (v.id === "gasto" ? { ...v, suman: ["semilla"] } : v)) })[0].texto, /necesita dos números o más/);
});
test("total: va al formulario, a la ficha y a la entrega, y vuelve igual", () => {
  const h = xlsform(e, "1"), f = h[0].filas.find((x) => x[1] === "gasto")[8]; assert.match(f, /\$\{semilla\} \+ \$\{abono\} \+ if\(.*, 0, \$\{agua\}\), ''\)$/);
  const x = leerXlsform(h), v = x.preguntas.find((p) => p.variable.id === "gasto"); assert.deepEqual([v.variable.op, v.variable.suman, v.avisos], ["total", ["semilla", "abono", "agua"], []]);
  assert.deepEqual(fichaDesdeHojas(hojasDeFicha(e)).variables.at(-1).suman, ["semilla", "abono", "agua"]);
  const [cab, ...filas] = expediente(con, ordenar(con), { sinCodigos: false }).find((y) => y.nombre === "base").filas, j = cab.indexOf("gasto"); assert.deepEqual(filas.map((y) => y[j].v), [60, 30, ""]); assert.match(filas[0][j].f, /SUM\(\$/);
});
test("cálculo sobre otro cálculo: gasto por persona = total ÷ personas", () => {
  const p = { ...con, variables: [...con.variables, num("son", "personas", { minimo: 1, maximo: 10 }), { id: "por_persona", clase: "calculada", nombre: "Gasto por persona", pregunta: "", ayuda: "", a: "gasto", op: "div", b: "son", unidad: "soles" }], indicadores: [{ ...con.indicadores[0], num: "por_persona" }], fuentes: [armarFuente(con, { hoja: { nombre: "h", filas: [[...cols, "son"], ...FILAS.map((f, k) => [...f, [4, 3, 5][k]])] }, columnas: Object.fromEntries([...cols, "son"].map((c, k) => [c, k])), nombre: "f", archivo: "f.csv", medicion: "base", pregunta: "igual" })] };
  assert.deepEqual(validarEstandar(p), []); const o = ordenar(p), [a, b, c] = o.registros;
  assert.deepEqual([a, b, c].map((r) => valorDe(p, r, "por_persona")), [{ estado: "dato", x: 15 }, { estado: "dato", x: 10 }, { estado: "falta" }]); assert.deepEqual(limites(p, c, "por_persona"), [8, 108]); // de 40 a 540, entre 5
  const x = leerXlsform(xlsform(p, "1")).preguntas.find((y) => y.variable.id === "por_persona"); assert.deepEqual([x.variable.a, x.variable.op, x.variable.b, x.avisos], ["gasto", "div", "son", []]);
  assert.deepEqual(operandos(p, "gasto").map((v) => v.id), ["semilla", "abono", "agua", "son"]); // no puede sumar lo que sale de él
  const mal = { ...p, variables: p.variables.map((v) => (v.id === "gasto" ? { ...v, suman: ["semilla", "por_persona"] } : v)) }; assert.equal(circular(p), undefined); assert.equal(circular(mal).id, "gasto");
  assert.throws(() => fichaDesdeHojas(hojasDeFicha(mal)), /se calcula a partir de sí misma/); assert.throws(() => revisarEstudio(mal), /se calcula a partir de sí misma/);
});
test("total: retirar un número lo saca de la suma y cambiar su nombre la conserva", () => {
  assert.deepEqual(retirarVariable(e, "abono").variables.at(-1).suman, ["semilla", "agua"]); assert.deepEqual(renombrar(e, "abono", "guano").variables.at(-1).suman, ["semilla", "guano", "agua"]);
});
test("total: en la app se arma eligiendo números", async () => {
  const a = await abrirApp({ hash: "#estandar" }), est = () => JSON.parse(a.w.localStorage.getItem("compas.trabajo")).estudio.variables.at(-1);
  await a.pulsar("Nueva variable: Variable").catch(() => a.pulsar(/^Pregunta$/)); await a.pulsar(/^Total/); const elegir = (t) => a.pulsar([...a.d.querySelectorAll(".menu button")].find((b) => b.textContent.startsWith(t))); await a.pulsar("elegir número o pregunta"); await elegir("Litros al día"); assert.equal(est().unidad, "litros"); await a.pulsar("Añadir"); await elegir("Tamaño del hogar"); assert.equal(est().unidad, "");
  assert.deepEqual([est().op, est().suman.length], ["total", 2]); assert.deepEqual(a.errores, []); a.w.close();
});

test("cálculo con un número fijo: base, límites, formulario, lectura, ficha y Excel", () => {
  const semana = { id: "semanal", clase: "calculada", nombre: "Gasto semanal", pregunta: "", ayuda: "", a: "agua", op: "div", b: 4, unidad: "soles" }, f = { ...con, variables: [...con.variables, semana], indicadores: [{ ...e.indicadores[0], num: "semanal" }] };
  assert.deepEqual(validarEstandar(f), []); const o = ordenar(f), [a, b] = o.registros; assert.deepEqual([valorDe(f, a, "semanal"), valorDe(f, b, "semanal")], [{ estado: "dato", x: 7.5 }, { estado: "no" }]); // 30 ÷ 4, y quien no riega no corresponde
  assert.deepEqual(limites(f, { ...a, valores: { ...a.valores, agua: null } }, "semanal"), [0, 125]); // de 0 a 500, entre 4
  const hojas = xlsform(f, "1"), fila = hojas[0].filas.find((x) => x[1] === "semanal"); assert.ok(fila.includes("if(${agua} != '', ${agua} div 4, '')"));
  const v = leerXlsform(hojas).preguntas.find((p) => p.variable.id === "semanal").variable; assert.deepEqual([v.a, v.op, v.b], ["agua", "div", 4]);
  const al = leerXlsform([{ nombre: "survey", filas: [["type", "name", "label", "calculation"], ["integer", "semilla", "Semilla", ""], ["calculate", "anual", "Al año", "12 * ${semilla}"], ["calculate", "mal", "", "${semilla} div 0"]] }]); assert.deepEqual(al.preguntas.slice(1).map((p) => [p.variable.a, p.variable.op, p.variable.b]), [["semilla", "por", 12]]);
  const ficha = fichaDesdeHojas(hojasDeFicha(f), v0).variables.find((x) => x.id === "semanal"); assert.deepEqual([ficha.a, ficha.op, ficha.b], ["agua", "div", 4]);
  const [cab, ...filas] = expediente(f, o, { sinCodigos: false }).find((y) => y.nombre === "base").filas, j = cab.indexOf("semanal"); assert.deepEqual(filas.map((y) => y[j].v), [7.5, "No corresponde", 7.5]); assert.match(filas[0][j].f, /\/4\)\)$/);
  const con0 = (b) => validarEstandar({ ...f, variables: f.variables.map((x) => (x.id === "semanal" ? { ...x, b } : x)) })[0].texto; assert.match(con0(0), /entre cero/); assert.match(con0(null), /Falta un número/); assert.equal(circular({ ...f }) ?? null, circular(e) ?? null); assert.ok(revisarEstudio(f)); assert.equal(renombrar(f, "agua", "riego_agua").variables.at(-1).b, 4);
});
