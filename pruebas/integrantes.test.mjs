// Una hoja con una fila por integrante: se une a sus registros y calcula los resúmenes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { armarFuente, emparejar, faltaParaCargar } from "../src/datos/fuentes.js";
import { columnasDeTablas, faltaEnTabla, juntarPorCodigo, proponerTablas, repartirTabla, tablaPropia } from "../src/datos/integrantes.js";
import { actualizarFuente } from "../src/dominio/medicion/actualizar.js";
import { conIndicador, identificacion } from "../src/dominio/medicion/estandar.js";
import { conModelo } from "../src/dominio/medicion/modelos.js";
import { alcance, calcular, efectos } from "../src/dominio/medicion/indicador.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { enUso } from "../src/dominio/medicion/repeticiones.js";
import { estudioInicial } from "../src/ejemplo/estudio.js";

const vacio = { ...estudioInicial("x"), nombre: "Prueba", uno: "hogar", varios: "hogares", indicadores: [] }, e = { ...vacio, ...conModelo(vacio, "integrantes").cambio }, cod = identificacion(e).id, [r] = enUso(e);
const elegir = (hoja) => Object.fromEntries(Object.entries(emparejar(e, hoja)).map(([v, x]) => [v, x.columna]));
const valores = (y) => ordenar(y).registros.map((x) => [x.codigo, x.valores.integrantes_hogar, x.valores.ninos_edad, x.valores.ninos_asisten]);
const cargar = (hoja, tablas, columnas) => armarFuente(e, { hoja, columnas, tablas, nombre: "Hogares", archivo: "x.xlsx", medicion: "base", pregunta: "igual" });

test("integrantes: la segunda hoja de Kobo se une por su índice y calcula los resúmenes", () => {
  const hogares = { nombre: "Encuesta", filas: [[cod, "integrantes_hogar", "_index"], ["1", 3, 1], ["2", 2, 2], ["3", 2, 3]] };
  // Hogar 1: 8 que asiste, 12 que no, 40. Hogar 2: 7 que asiste y uno sin edad. Hogar 3: dijo dos personas y llegó una
  const gente = { nombre: "integrantes", filas: [["integrantes/edad", "integrantes/asiste", "_index", "_parent_table_name", "_parent_index"], [8, "Sí", 1, "Encuesta", 1], [12, "no", 2, "Encuesta", 1], [40, "no", 3, "Encuesta", 1], [7, "sí", 4, "Encuesta", 2], ["", "no", 5, "Encuesta", 2], [9, "si", 6, "Encuesta", 3], [9, "si", 7, "Encuesta", 8]] };
  const columnas = elegir(hogares), t = proponerTablas(e, [hogares, gente], 0, hogares, columnas[cod])[r.id];
  assert.deepEqual(t, { iHoja: 1, fila: 0, une: 4, columnas: { edad: 0, asiste: 1 } });
  const u = repartirTabla(e, r, { ...t, hija: gente }, hogares, columnas[cod]); assert.deepEqual([u.unidas, u.sueltas, u.dudas.length], [6, 1, 0]);
  const y = { ...e, fuentes: [cargar(hogares, [u], columnas)] }; assert.deepEqual(valores(y), [["001", 3, 2, 1], ["002", 2, null, 1], ["003", 2, null, null]]);
});
test("integrantes: fuera de Kobo se une por el código, y si nadie dice cuántos son se cuentan las filas", () => {
  const hogares = { nombre: "Hogares", filas: [[cod], ["1"], ["2"]] }, gente = { nombre: "Personas", filas: [["Hogar", "Edad", "Asiste a la escuela"], ["1", 8, "Sí"], ["1", 30, "No"], ["2", 10, "a veces"]] };
  const columnas = elegir(hogares), t = proponerTablas(e, [hogares, gente], 0, hogares, columnas[cod])[r.id]; assert.equal(t.une, 0);
  const u = repartirTabla(e, r, { ...t, hija: gente }, hogares, columnas[cod]); assert.deepEqual(u.dudas.map((d) => [d.pregunta.id, d.texto, d.n]), [["asiste", "a veces", 1]]);
  assert.deepEqual(columnasDeTablas(e, [u], columnas), { integrantes_hogar: 'Filas de "Personas"', ninos_edad: 'Calculado con "Personas", Niños de 6 a 16 años', ninos_asisten: 'Calculado con "Personas", Niños que asisten' });
  assert.deepEqual(valores({ ...e, fuentes: [cargar(hogares, [u], columnas)] }), [["001", 2, 1, 1], ["002", 1, 1, null]]);
  assert.match(faltaEnTabla(r, { columnas: {} }), /^Falta la columna que une/); assert.match(faltaEnTabla(r, { une: 0, columnas: { edad: 1 } }), /Asiste/);
  assert.match(faltaParaCargar(e, columnas, "x"), /^Falta la columna/);
});
test("integrantes: una sola hoja con una fila por integrante se junta por el código", () => {
  const hoja = { nombre: "Lista", filas: [[cod, "Región", "Edad", "Asiste a la escuela"], ["1", "Norte", 8, "Sí"], ["1", "norte", 30, "No"], ["2", "Sur", 10, "Sí"], ["2", "Norte", 11, "No"]] }, columna = elegir(hoja)[cod], t = tablaPropia(e, hoja, columna)[r.id];
  assert.deepEqual(t, { une: columna, columnas: { edad: 2, asiste: 3 } }); assert.deepEqual(tablaPropia(e, { ...hoja, filas: [hoja.filas[0], hoja.filas[1], hoja.filas[3]] }, columna), {}); // sin códigos repetidos cada fila es un registro
  const junta = juntarPorCodigo(e, hoja, columna); assert.deepEqual(junta.filas.slice(1).map((f) => f.slice(0, 2)), [["1", "Norte"], ["2", "Sur / Norte"]]); // lo que se contradice queda a la vista
  const u = repartirTabla(e, r, { ...t, hija: hoja }, junta, columna), f = cargar(junta, [u], { [cod]: columna }); assert.deepEqual(valores({ ...e, fuentes: [f] }), [["001", 2, 1, 1], ["002", 2, 2, 1]]);
  // Al actualizar, un integrante que cambia cuenta como cambio del registro
  const otra = { ...hoja, filas: hoja.filas.map((x, i) => (i === 1 ? ["1", "Norte", 8, "No"] : x)) }, j2 = juntarPorCodigo(e, otra, columna), nueva = cargar(j2, [repartirTabla(e, r, { ...t, hija: otra }, j2, columna)], { [cod]: columna });
  const y = { ...e, fuentes: [f] }, a = actualizarFuente(y, f, nueva); assert.deepEqual([a.resumen.cambiadas, a.resumen.iguales], [1, 1]); assert.deepEqual(valores({ ...y, fuentes: a.fuentes })[0], ["001", 2, 1, 0]);
});
test("integrantes: lo que contestó uno y no está en el estándar se decide una vez y recalcula el resumen", () => {
  const hoja = { nombre: "Lista", filas: [[cod, "Edad", "Asiste a la escuela"], ["1", 8, "Sí"], ["1", 9, "a veces"], ["2", 10, "a veces"], ["2", 300, "No"], ["3", 40, "a veces"], ["4", 7, "No"]] }, junta = juntarPorCodigo(e, hoja, 0);
  const f = cargar(junta, [repartirTabla(e, r, { une: 0, columnas: { edad: 1, asiste: 2 }, hija: hoja }, junta, 0)], { [cod]: 0 }), y = conIndicador({ ...e, fuentes: [f] }, e.indicadores.at(-1).id), o = ordenar(y), rev = revision(y, o);
  // En el hogar 3 no hace falta: esa persona tiene 40 años. El número se decide solo en su fila
  assert.deepEqual(rev.pendientes.map((l) => [l.variable.id, l.crudo, l.registros.map((x) => x.codigo)]).sort(), [["asiste", "a veces", ["001", "002"]], ["edad", "300", ["002"]]]);
  assert.deepEqual(o.registros.map((x) => x.porRevisar.length), [1, 1, 0, 0]); assert.equal(calcular(y, o, "base").cifra, 0); // hogar 4: asiste ninguno de 1
  assert.ok(alcance(y, o, rev.pendientes, []).get(`asiste|${f.id}|=a veces`).mueve > 0);
  const d = (valor) => ({ valor, autor: "Ana", fecha: "2026-12-31", motivo: "Prueba" }), z = { ...y, valores: { [`asiste|${f.id}|=a veces`]: d("no"), [rev.pendientes.find((l) => l.variable.id === "edad").clave]: d(30) } }, p = ordenar(z);
  assert.deepEqual(valores(z).map((x) => x.slice(2)), [[2, 1], [1, 0], [0, 0], [1, 0]]); assert.equal(revision(z, p).pendientes.length, 0); assert.equal(calcular(z, p, "base").cifra, 25); // 1 de 4 niños
  // Si "a veces" fuera sí, asistirían 3 de 4: la decisión mueve 50 puntos
  assert.deepEqual(efectos(z, p, "base").map((x) => [x.nombre, x.mueve])[0], ['"a veces"', 50]);
  const igual = actualizarFuente(z, f, { ...f }); assert.ok(igual.valores[`asiste|${f.id}|=a veces`]);
});
test("integrantes: el rango de un porcentaje de personas usa lo que se sabe y no pasa de 100 %", () => {
  const caso = (filas) => { const f = { ...cargar({ nombre: "x", filas: [[cod], ["1"]] }, [], { [cod]: 0 }), columnas: { [cod]: "c", integrantes_hogar: "n", ninos_edad: "a", ninos_asisten: "b" }, filas }, y = conIndicador({ ...e, fuentes: [f] }, e.indicadores.at(-1).id), c = calcular(y, ordenar(y), "base"); return [c.cifra, c.minimo, c.maximo].map((x) => x === null ? null : Math.round(x * 10) / 10); };
  const uno = { [cod]: "1", integrantes_hogar: 4, ninos_edad: 2, ninos_asisten: 1 };
  assert.deepEqual(caso([uno, { [cod]: "2", integrantes_hogar: 3, ninos_edad: 2, ninos_asisten: "" }]), [50, 25, 75]); // de 0 a 2 de sus 2 niños: 1/4 a 3/4
  assert.deepEqual(caso([uno, { [cod]: "2", integrantes_hogar: 3, ninos_edad: "", ninos_asisten: "" }]), [50, 20, 80]); // 1/(2+3) y (1+3)/(2+3)
  assert.deepEqual(caso([uno, { [cod]: "2", integrantes_hogar: 3, ninos_edad: "", ninos_asisten: 1 }]), [50, 40, 66.7]); // 2/(2+3) y 2/(2+1)
  // Con las respuestas de cada uno el rango se estrecha: 8 que asiste, 10 sin respuesta y 40
  assert.deepEqual(caso([uno, { [cod]: "2", integrantes_hogar: 3, ninos_edad: "", ninos_asisten: "", "rep:integrantes": [{ edad: 8, asiste: "si" }, { edad: 10, asiste: "" }, { edad: 40, asiste: "no" }] }]), [50, 50, 75]); // 2/4 y 3/4
  assert.deepEqual(caso([uno, { [cod]: "2", integrantes_hogar: 3, ninos_edad: "", ninos_asisten: "", "rep:integrantes": [{ edad: 8, asiste: "si" }, { edad: 40, asiste: "no" }] }]), [50, 50, 75]); // falta una persona: de 2/(2+2) a 3/(2+2)
});
test("integrantes: el expediente lleva una fila por integrante y la base cuenta en esa hoja", () => {
  const hoja = { nombre: "Lista", filas: [[cod, "Edad", "Asiste a la escuela"], ["1", 8, "Sí"], ["1", 30, "No"], ["2", 10, "a veces"]] }, junta = juntarPorCodigo(e, hoja, 0);
  const y = { ...e, fuentes: [cargar(junta, [repartirTabla(e, r, { une: 0, columnas: { edad: 1, asiste: 2 }, hija: hoja }, junta, 0)], { [cod]: 0 })] }, hojas = expediente(y, ordenar(y), { sinCodigos: false }), de = (n) => hojas.find((h) => h.nombre === n).filas;
  assert.deepEqual(de("por_integrantes"), [["caso", "medicion", "integrante", "edad", "asiste", "original_edad", "original_asiste"], ["001", "Línea base", 1, 8, "Sí", "8", "Sí"], ["001", "Línea base", 2, 30, "No corresponde", "30", "No"], ["002", "Línea base", 1, 10, "", "10", "a veces"]]);
  const [cab, a, b] = de("base"), j = cab.indexOf("ninos_asisten"); assert.equal(a[j].v, 1); assert.match(a[j].f, /^COUNTIFS\(por_integrantes!\$A\$2:\$A\$4,\$A2,.*">=6".*"=Sí"\)$/);
  assert.equal(b[j], ""); // por revisar: no hay cuenta que mostrar
});
