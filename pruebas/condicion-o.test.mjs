// Una pregunta o una sección que se abre si se cumple al menos una de sus condiciones. Cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { armarFuente } from "../src/datos/fuentes.js";
import { leerXlsform } from "../src/datos/leer-xlsform.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { retirarVariable } from "../src/dominio/medicion/editar.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { bastaUna, conSaltos, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { corresponde } from "../src/dominio/medicion/evaluar.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const v0 = estudioVacio("x"), SN = [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }], op = (id, nombre, mas = {}) => ({ id, clase: "opciones", nombre, pregunta: `¿${nombre}?`, ayuda: "", opciones: SN, ...mas });
const e = { ...v0, nombre: "Riego", uno: "hogar", varios: "hogares", variables: [{ ...v0.variables[0], id: "codigo", pregunta: "Código" }, op("canal", "Riega por canal"), { id: "ha", clase: "entero", nombre: "Hectáreas", pregunta: "¿Cuántas hectáreas tiene?", ayuda: "", minimo: 0, maximo: 50, unidad: "", tramos: [0] },
  op("paga", "Paga cuota", conSaltos({}, [{ v: "canal", vals: ["si"] }, { v: "ha", op: ">=", n: 5 }], true))], indicadores: [{ ...v0.indicadores[0], id: "i_1", nombre: "Hogares que pagan cuota", tipo: "porcentaje", une: "todas", cond: [{ id: "c1", v: "paga", vals: ["si"] }], base: [], num: null, den: null }] };
// 001: abre por canal, paga. 002: abre por hectáreas, no paga. 003: no abre por ninguna. 004: canal sí y sin hectáreas: ya abre. 005: canal no y sin hectáreas: no se sabe
const cols = ["codigo", "canal", "ha", "paga"], FILAS = [["001", "Sí", 2, "Sí"], ["002", "No", 8, "No"], ["003", "No", 2, ""], ["004", "Sí", "", "Sí"], ["005", "No", "", ""]];
const con = { ...e, fuentes: [armarFuente(e, { hoja: { nombre: "h", filas: [cols, ...FILAS] }, columnas: Object.fromEntries(cols.map((c, k) => [c, k])), nombre: "f", archivo: "f.csv", medicion: "base", pregunta: "igual" })] };

test("condiciones con \"o\": basta una, y lo que falta solo importa si puede cambiarlo", () => {
  assert.deepEqual(validarEstandar(e), []); const o = ordenar(con);
  assert.deepEqual(o.registros.map((r) => corresponde(con, r, e.variables[3])), [true, true, false, true, null]);
  const k = calcular({ ...con, indicador: { ...e.indicadores[0], uno: "hogar", varios: "hogares" } }, o, "base"); assert.deepEqual([k.si, k.conDato], [2, 4]); // 003 no cumple porque no le correspondía, 005 queda sin dato
  assert.equal(corresponde({ ...con, variables: con.variables.map((v) => (v.id === "paga" ? conSaltos(v, [v.si, ...v.ademas], false) : v)) }, o.registros[0], conSaltos(e.variables[3], [e.variables[3].si, ...e.variables[3].ademas], false)), false); // con "y", 001 no abría
});
test("condiciones con \"o\": van al formulario, a la ficha, al cuestionario y a la entrega, y vuelven iguales", () => {
  const h = xlsform(e, "1"), f = h[0].filas.find((x) => x[1] === "paga"); assert.equal(f[5], "${canal} = 'si' or (${ha} != '' and ${ha} >= 5)");
  const x = leerXlsform(h), v = x.preguntas.find((p) => p.variable.id === "paga"); assert.deepEqual([v.variable.si, v.variable.ademas, v.variable.abren, v.avisos], [e.variables[3].si, e.variables[3].ademas, "alguna", []]);
  const t = fichaDesdeHojas(hojasDeFicha(e)).variables[3]; assert.deepEqual([t.ademas, t.abren], [e.variables[3].ademas, "alguna"]);
  assert.match(JSON.stringify(cuestionario(e)), /Solo si la respuesta \d+ es .{1,4}Sí.{1,4} o la respuesta \d+ es 5 o más/);
  const [cab, ...filas] = expediente(con, ordenar(con), { sinCodigos: false }).find((y) => y.nombre === "base").filas; assert.deepEqual(filas.map((y) => y[cab.indexOf("i_1")].v), ["Suma", "No suma", "No suma", "Suma", "Falta un dato"]);
});
test("condiciones con \"o\": dos tramos de un mismo número, y una sección dentro de otra", () => {
  const survey = (...f) => [{ nombre: "survey", filas: [["type", "name", "label", "relevant"], ["integer", "edad", "Edad", ""], ["integer", "peso", "Peso", "${edad} < 5 or ${edad} > 60"], ...f] }, { nombre: "choices", filas: [["list_name", "name", "label"]] }];
  const v = leerXlsform(survey()).preguntas.find((p) => p.variable.id === "peso").variable; assert.deepEqual([v.si, v.ademas, bastaUna(v)], [{ v: "edad", op: "<", n: 5 }, [{ v: "edad", op: ">", n: 60 }], true]);
  const x = leerXlsform(survey(["begin_group", "g", "Grupo", "${edad} < 5 or ${edad} > 60"], ["begin_group", "h", "Dentro", "${peso} > 3"], ["integer", "talla", "Talla", ""], ["end_group", "", "", ""], ["end_group", "", "", ""]));
  const h = x.secciones.find((s) => s.id === "h"), [de] = x.preguntas.filter((p) => p.variable.op === "cuenta"); assert.equal(bastaUna(h), false); assert.equal(de.variable.cuentan.length, 2);
  assert.deepEqual([h.si, h.ademas], [{ v: de.variable.id, op: ">=", n: 1 }, [{ v: "peso", op: ">", n: 3 }]]); // "y" con "o": la parte que basta con una pasa a un conteo
});
test("condiciones con \"o\": al quitar una queda la otra, sin unión", () => {
  const v = retirarVariable({ ...e, indicadores: [] }, "canal").variables.find((y) => y.id === "paga"); assert.deepEqual([v.si, v.ademas, v.abren], [{ v: "ha", op: ">=", n: 5 }, undefined, undefined]);
});
test("condiciones con \"o\": en la app se cambia la unión y se deshace", async () => {
  const a = await abrirApp({ hash: "#estandar", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: e }) }), est = () => JSON.parse(a.w.localStorage.getItem("compas.trabajo")).estudio.variables.find((v) => v.id === "paga");
  await a.pulsar(/^\d+\. Paga cuota/); await a.pulsar(/^Condición de la pregunta, unión/); await a.pulsar(/^ySe cumplen todas/); assert.equal(est().abren, undefined); assert.equal(est().ademas.length, 1);
  await a.pulsar(/^Condición de la pregunta, unión/); await a.pulsar(/^oSe cumple al menos una/); assert.equal(est().abren, "alguna"); assert.deepEqual(a.errores, []); a.w.close();
});
