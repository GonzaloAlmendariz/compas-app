// El estándar de un estudio se usa en otro: mismas preguntas, respuestas, cálculos e indicadores, sin sus datos.
import assert from "node:assert/strict";
import { test } from "node:test";
import { choques, deEstudio, distinta } from "../src/datos/de-estudio.js";
import { traerPreguntas } from "../src/datos/leer-xlsform.js";
import { validarEstandar } from "../src/dominio/medicion/estandar.js";
import { conModelo, MODELOS } from "../src/dominio/medicion/modelos.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";

const nuevo = () => { const v = estudioVacio("s"); return { ...v, nombre: ESTUDIO_EJEMPLO.nombre, uno: "hogar", varios: "hogares", variables: v.variables.filter((x) => x.clase === "codigo"), indicadores: [], secciones: [] }; };
const traerTodo = (a, de, codigo = true) => { const l = deEstudio(de); return traerPreguntas(a, l, l.preguntas.map((p) => p.variable.id), codigo, true, l.indicadores.map((x) => x.indicador.id)).estudio; };

test("otro estudio: con todo su estándar, el formulario es el mismo celda por celda", () => {
  const con = MODELOS.reduce((e, m) => ({ ...e, ...conModelo(e, m.id).cambio }), ESTUDIO_EJEMPLO), copia = structuredClone(con), e = traerTodo(nuevo(), con);
  assert.deepEqual(validarEstandar(e), []); assert.deepEqual(xlsform(e, "1").map((h) => h.filas), xlsform(con, "1").map((h) => h.filas));
  assert.deepEqual([e.fuentes, e.padron, e.valores, e.fijada, [...new Set(e.indicadores.map((i) => i.meta))]], [[], [], {}, null, [null]]); assert.deepEqual(con, copia);
});
test("otro estudio: lo que ya está no cambia, y lo que dice otra cosa se avisa y no arrastra nada", () => {
  const a = { ...nuevo(), variables: [...nuevo().variables, { ...ESTUDIO_EJEMPLO.variables.find((v) => v.id === "h_litros"), unidad: "baldes" }, ESTUDIO_EJEMPLO.variables.find((v) => v.id === "h_recipiente")].map((v) => ({ ...v, seccion: null, si: null })) };
  const l = deEstudio(ESTUDIO_EJEMPLO), { iguales, no } = choques(a, l); assert.deepEqual([[...iguales], [...no]], [[["h_litros", "otra unidad"]], ["h_litros", "h_litros_persona"]]);
  const e = traerTodo(a, ESTUDIO_EJEMPLO, false), ids = e.variables.map((v) => v.id); assert.ok(!ids.includes("h_litros_persona") && ids.includes("h_tratamiento")); assert.equal(e.variables.find((v) => v.id === "h_litros").unidad, "baldes");
  assert.equal(e.indicadores.length, ESTUDIO_EJEMPLO.indicadores.length - 1); // el promedio de litros por persona no se puede traer
  assert.deepEqual(validarEstandar(e), []);
});
test("otro estudio: qué se considera distinto", () => {
  const n = { clase: "entero", unidad: "kg" }, o = { clase: "opciones", opciones: [{ valor: "si" }, { valor: "no" }] }, c = { clase: "calculada", op: "mas", a: "x", b: "y" };
  assert.deepEqual([distinta(n, { ...n, unidad: "KG", maximo: 9 }), distinta(n, o), distinta(o, { ...o, opciones: o.opciones.toReversed() }), distinta(o, { ...o, opciones: [{ valor: "si" }] }), distinta(c, { ...c, b: "z" }), distinta(o, { ...o, clase: "multiple" })], [null, "otro tipo de respuesta", null, "otras respuestas", "otro cálculo", "otro tipo de respuesta"]);
});
