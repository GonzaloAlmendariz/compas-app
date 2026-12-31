// Un estándar propuesto desde una hoja que ya existe.
import assert from "node:assert/strict";
import { test } from "node:test";
import { faltaEnColumnas, indicadoresDesde, opcionesDe, proponerColumnas, variablesDesde } from "../src/dominio/medicion/desde-hoja.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { impiden, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { abrirApp } from "./navegador.mjs";

const HOJA = { filas: [["N°", "Código", "Nombre del director", "Celular", "Región", "¿Tiene agua?", "Materiales", "Alumnos", "Estado", "Observaciones"],
  ...["Ana Inga", "Luis Rojas", "Elsa Flores", "Juan Ríos", "Rosa Quispe", "Raúl Soto", "Inés Luna", "Hugo Vera"].map((n, i) => [i + 1, `E-${i + 1}`, n, `98765432${i}`, i % 2 ? "Río Seco" : "VALLE ALTO", ["si", "Sí", "NO", "Sí"][i % 4], i % 2 ? "Venda; Gasa" : "Gasa", 20 + i * 11, i % 2 ? "Bueno" : "Malo", `El camino a la escuela número ${i} estaba cerrado`])] };
const de = (cols, c) => cols.find((x) => x.columna === c);

test("desde una hoja: reconoce el identificador, las clases y lo que no conviene cargar", () => {
  const c = proponerColumnas(HOJA); assert.deepEqual(c.filter((x) => x.usar).map((x) => [x.columna, x.clase]), [["Código", "codigo"], ["Región", "opciones"], ["¿Tiene agua?", "opciones"], ["Materiales", "multiple"], ["Alumnos", "entero"], ["Estado", "opciones"]]);
  assert.equal(de(c, "N°").aviso, "Número de fila"); assert.equal(de(c, "Celular").aviso, "Posible dato personal"); assert.equal(de(c, "Nombre del director").aviso, "Posible dato personal"); assert.equal(de(c, "Observaciones").aviso, "Texto libre");
  assert.deepEqual(de(c, "¿Tiene agua?").opciones, ["Sí", "NO"]); assert.deepEqual(de(c, "Materiales").opciones, ["Gasa", "Venda"]); assert.equal(faltaEnColumnas(c), "");
  assert.match(faltaEnColumnas(c.map((x) => ({ ...x, usar: x.usar && x.clase !== "codigo" }))), /identifica/);
});
test("desde una hoja: las variables cumplen las reglas del estándar", () => {
  const { variables, columnas } = variablesDesde(proponerColumnas(HOJA)), v = (id) => variables.find((x) => x.id === id);
  assert.equal(variables[0].uso, "identificacion"); assert.deepEqual([variables[0].prefijo, variables[0].cifras], ["E", 1]); assert.equal(v("alumnos").maximo, 100); assert.equal(columnas.v_estado, 8); // "estado" es una columna propia de la base
  const e = { uno: "escuela", varios: "escuelas", variables, fuentes: [], padron: [], secciones: [], fijada: null, indicadores: [{ id: "i", nombre: "Agua", origen: "", meta: null, tipo: "porcentaje", une: "todas", cond: [{ id: "c", v: "tiene_agua", vals: ["si"] }], base: [], num: null, den: null }] };
  assert.deepEqual(validarEstandar(e), []); assert.deepEqual(impiden(e), []);
});
test("desde una hoja: un número con decimales lo admite y su tope es holgado", () => {
  const { variables } = variablesDesde(proponerColumnas({ filas: [["Código", "Hectáreas"], ["A1", 1.5], ["A2", 0.25], ["A3", "12,4"], ["A4", 3]] })); assert.deepEqual([variables[1].decimales, variables[1].minimo, variables[1].maximo], [true, 0, 20]);
});
test("desde una hoja: junta solo las escrituras que difieren en mayúsculas, tildes o espacios", () => { assert.deepEqual(opcionesDe(["Hierve", "HIERVE", "Hierve", "hervida"]).map((x) => [x.rotulo, x.n]), [["Hierve", 3], ["Hervida", 1]]); });
test("desde una hoja: propone el porcentaje de Sí y el promedio de cada número, no el de un año", () => {
  const { variables } = variablesDesde(proponerColumnas({ filas: HOJA.filas.map((f, i) => [...f, i ? 1990 + i * 3 : "Año de creación"]) }));
  const l = indicadoresDesde(variables, "escuelas"); assert.deepEqual(l.map((i) => i.nombre), ['Escuelas con "Sí" en Tiene agua', "Promedio de Alumnos"]);
  assert.equal(new Set([...l, ...variables].map((x) => x.id)).size, l.length + variables.length); assert.deepEqual(l.map((i) => i.tipo), ["porcentaje", "promedio"]);
});
test("desde una hoja: del archivo a la primera cifra", async () => {
  const a = await abrirApp({ hash: "#entregas" }); await a.pulsar("Crear desde una hoja"); assert.match(a.texto("main"), /Estándar desde una hoja/);
  await a.archivo("Hoja para el estándar", "escuelas.csv", new TextEncoder().encode(HOJA.filas.map((f) => f.map((x) => `"${x}"`).join(",")).join("\n")));
  await a.escribir("Registro, en singular", "escuela"); await a.escribir("En plural", "escuelas"); const caja = [...a.w.document.querySelectorAll("fieldset label")].find((x) => /Promedio de Alumnos/.test(x.textContent)); await a.pulsar(caja.querySelector("input")); await a.pulsar("Crear 6 variables y cargar 8 registros"); const e = a.trabajo().estudio; assert.equal(e.fuentes[0].filas.length, 8); assert.equal(e.variables.length, 6); const o = ordenar(e); // 6 de 8 dicen que sí y (20 + 97) / 2 = 58.5
  assert.deepEqual(e.indicadores.map((i) => calcular({ ...e, indicador: i }, o, "base").cifra), [75, 58.5]); assert.ok(!JSON.stringify(e).includes("Quispe"));
  assert.match(a.texto("h1"), /Estándar/); a.w.close();
});
