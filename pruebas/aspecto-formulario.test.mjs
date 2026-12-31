// Cómo se muestra el formulario en el teléfono: secciones en una pantalla y listas largas en un menú.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { leerXlsform } from "../src/datos/leer-xlsform.js";
import { conModelo } from "../src/dominio/medicion/modelos.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { enTabla, xlsform } from "../src/dominio/medicion/xlsform.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";

const columna = (h, n) => { const j = h.filas[0].indexOf(n); return h.filas.slice(1).filter((f) => f[j]).map((f) => [f[1], f[j]]); };
test("formulario: una sección en una pantalla y una lista de once con buscador, y al leerlo vuelve igual", () => {
  const base = ESTUDIO_EJEMPLO, [survey, , ajustes] = xlsform(base, "1"); assert.ok(!survey.filas[0].includes("appearance")); assert.deepEqual(ajustes.filas[0], ["form_title", "form_id", "version", "instance_name"]);
  const once = Array.from({ length: 11 }, (_, k) => ({ valor: `r${k}`, rotulo: `Región ${k}` }));
  const e = { ...base, secciones: base.secciones.map((s, k) => (k ? s : { ...s, pantalla: true })), variables: base.variables.map((v) => (v.id === "h_region" ? { ...v, opciones: once } : v)) }, h = xlsform(e, "1");
  assert.deepEqual(columna(h[0], "appearance").map((x) => x[1]), ["field-list", "minimal autocomplete"]); assert.deepEqual(columna(h[0], "appearance")[1][0], "h_region");
  assert.deepEqual(h[2].filas.map((f) => f.slice(3)), [["instance_name", "style"], ["${h_codigo}", "pages"]]);
  assert.deepEqual(leerXlsform(h).secciones.map((s) => Boolean(s.pantalla)), [true, false]); assert.deepEqual(fichaDesdeHojas(hojasDeFicha(e)).secciones.map((s) => Boolean(s.pantalla)), [true, false]);
  assert.ok(h[0].filas.every((f) => f.length === h[0].filas[0].length));
});
test("formulario: una sección con algo que se repite no va en una sola pantalla", () => {
  const b = ESTUDIO_EJEMPLO, n = b.variables.find((v) => v.id === "h_integrantes"), e = { ...b, secciones: b.secciones.map((s) => ({ ...s, pantalla: true })), repeticiones: [{ id: "persona", uno: "persona", varios: "personas", veces: n.id, preguntas: [{ id: "p_edad", clase: "entero", nombre: "Edad", pregunta: "¿Edad?", ayuda: "", minimo: 0, maximo: 110, unidad: "", tramos: [0] }] }],
    variables: [...b.variables, { id: "menores", clase: "entero", nombre: "Menores", pregunta: "", ayuda: "", minimo: 0, tramos: [0], unidad: "", cruce: true, resume: { grupo: "persona", que: "cumplen", si: [{ id: "c", v: "p_edad", op: "<=", n: 5 }] } }] };
  const con = columna(xlsform(e, "1")[0], "appearance"), dentro = b.secciones.find((s) => s.id === n.seccion); assert.equal(con.length, b.secciones.length - 1); assert.ok(!con.some(([id]) => id.includes(dentro.nombre.toLowerCase().split(" ")[0])));
});
test("formulario: una sección en tabla comparte la lista de respuestas, y vuelve igual", () => {
  const v0 = estudioVacio("x"), v = { ...v0, variables: v0.variables.slice(0, 1), indicadores: [] }, e = { ...v, nombre: "Escala", ...conModelo(v, "escala").cambio }, s = e.secciones[0], h = xlsform(e, "1");
  assert.deepEqual(columna(h[0], "appearance").map((x) => x[1]), ["table-list"]); assert.deepEqual([...new Set(h[0].filas.filter((f) => /^select/.test(f[0])).map((f) => f[0]))], ["select_one informan_op"]); assert.equal(h[1].filas.length, 1 + 4);
  const x = leerXlsform(h); assert.deepEqual([x.secciones[0].tabla, x.preguntas.filter((p) => p.variable.clase === "opciones").every((p) => p.variable.opciones.map((o) => o.puntos).join() === "1,2,3,4")], [true, true]); assert.deepEqual(fichaDesdeHojas(hojasDeFicha(e)).secciones[0], s);
  assert.equal(cuestionario(e).bloques.find((b) => b.seccion).tabla, true);
  const otra = { ...e, variables: e.variables.map((y) => (y.id === "cuentas" ? { ...y, opciones: y.opciones.slice(1) } : y)) }; assert.deepEqual([enTabla(e, s), enTabla(otra, s), columna(xlsform(otra, "1")[0], "appearance")[0][1]], [true, false, "field-list"]); // con otras respuestas, una debajo de otra
});
