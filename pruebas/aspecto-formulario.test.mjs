// Cómo se muestra el formulario en el teléfono: secciones en una pantalla y listas largas en un menú.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { leerXlsform } from "../src/datos/leer-xlsform.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";

const columna = (h, n) => { const j = h.filas[0].indexOf(n); return h.filas.slice(1).filter((f) => f[j]).map((f) => [f[1], f[j]]); };
test("formulario: una sección en una pantalla y una lista de once con buscador, y al leerlo vuelve igual", () => {
  const base = ESTUDIO_EJEMPLO, [survey, , ajustes] = xlsform(base, "1"); assert.ok(!survey.filas[0].includes("appearance")); assert.deepEqual(ajustes.filas[0], ["form_title", "form_id", "version"]);
  const once = Array.from({ length: 11 }, (_, k) => ({ valor: `r${k}`, rotulo: `Región ${k}` }));
  const e = { ...base, secciones: base.secciones.map((s, k) => (k ? s : { ...s, pantalla: true })), variables: base.variables.map((v) => (v.id === "h_region" ? { ...v, opciones: once } : v)) }, h = xlsform(e, "1");
  assert.deepEqual(columna(h[0], "appearance").map((x) => x[1]), ["field-list", "minimal autocomplete"]); assert.deepEqual(columna(h[0], "appearance")[1][0], "h_region");
  assert.deepEqual(h[2].filas.map((f) => f[3]), ["style", "pages"]);
  assert.deepEqual(leerXlsform(h).secciones.map((s) => Boolean(s.pantalla)), [true, false]); assert.deepEqual(fichaDesdeHojas(hojasDeFicha(e)).secciones.map((s) => Boolean(s.pantalla)), [true, false]);
  assert.ok(h[0].filas.every((f) => f.length === h[0].filas[0].length));
});
test("formulario: una sección con algo que se repite no va en una sola pantalla", () => {
  const b = ESTUDIO_EJEMPLO, n = b.variables.find((v) => v.id === "h_integrantes"), e = { ...b, secciones: b.secciones.map((s) => ({ ...s, pantalla: true })), repeticiones: [{ id: "persona", uno: "persona", varios: "personas", veces: n.id, preguntas: [{ id: "p_edad", clase: "entero", nombre: "Edad", pregunta: "¿Edad?", ayuda: "", minimo: 0, maximo: 110, unidad: "", tramos: [0] }] }],
    variables: [...b.variables, { id: "menores", clase: "entero", nombre: "Menores", pregunta: "", ayuda: "", minimo: 0, tramos: [0], unidad: "", cruce: true, resume: { grupo: "persona", que: "cumplen", si: [{ id: "c", v: "p_edad", op: "<=", n: 5 }] } }] };
  const con = columna(xlsform(e, "1")[0], "appearance"), dentro = b.secciones.find((s) => s.id === n.seccion); assert.equal(con.length, b.secciones.length - 1); assert.ok(!con.some(([id]) => id.includes(dentro.nombre.toLowerCase().split(" ")[0])));
});
