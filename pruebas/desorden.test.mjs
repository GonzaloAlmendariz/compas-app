// Hojas como las que llegan: bloques por región, dos niveles de encabezado, LibreOffice y nombres parecidos.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
import { strToU8, zipSync } from "fflate";
import { emparejar, medicionDelTexto, yaCargados } from "../src/datos/fuentes.js";
import { DE_BLOQUE, filaDeEncabezado, nombresDe, tablaDesde } from "../src/datos/hojas.js";
import { leerArchivo } from "../src/datos/kobo.js";
import { opcionesDe, proponerColumnas, sinMayusculas, variablesDesde } from "../src/dominio/medicion/desde-hoja.js";
import { diceSinDato, leer } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";

const FILAS = [["Programa de agua, consolidado"], [], ["N°", "Hogar", "", "Consumo"], ["", "Código", "Integrantes", "Litros", "Tratamiento"], ["REGIÓN RIBERA"], [1, "H-021", 3, 40, "Hierve"], [2, "H-022", 4, "60 lts", "Clora"], ["Subtotal", "", 7, 100], ["Región: Ladera"], [3, "H-023", 5, 50, "No"], [4, "H-024", "", "", ""], ["TOTAL", "", 12, 150], [], ["Fuente: elaboración propia del programa"]];
test("hojas: el título de cada bloque pasa a una columna", () => {
  const i = filaDeEncabezado(E, FILAS), t = tablaDesde({ nombre: "x", filas: FILAS }, i, { nombres: nombresDe(E) }); assert.equal(i, 3);
  assert.deepEqual(t.filas.map((f) => [f[1], f.at(-1)]), [["Código", "Región"], ["H-021", "RIBERA"], ["H-022", "RIBERA"], ["H-023", "Ladera"], ["H-024", "Ladera"]]); assert.equal(t.bloques, 2);
  const c = emparejar(E, t); assert.equal(c.h_region.columna, 5); assert.deepEqual([c.h_litros, c.h_tratamiento].map((x) => [x.columna, x.por]), [[3, "parecido"], [4, "parecido"]]);
});
test("hojas: una fila con solo el nombre del caso no es un título si esa columna guarda nombres", () => {
  const t = tablaDesde({ nombre: "x", filas: [["Escuela", "Alumnos", "Agua"], ["San Martín"], ["Los Pinos", 30, "Sí"], ["El Molino", 25, "No"]] }, 0); assert.equal(t.bloques, undefined); assert.equal(t.filas.length, 4);
});
test("hojas: con dos niveles, los encabezados repetidos llevan el de arriba", () => {
  const t = tablaDesde({ nombre: "x", filas: [["", "Alumnos", "", "Docentes", ""], ["Código", "Hombres", "Mujeres", "Hombres", "Mujeres"], ["E-1", 1, 2, 3, 4], ["E-2", 1, 2, 3, 4]] }, 1);
  assert.deepEqual(t.filas[0], ["Código", "Alumnos, Hombres", "Alumnos, Mujeres", "Docentes, Hombres", "Docentes, Mujeres"]);
});
test("hojas: lee un archivo de LibreOffice con celdas repetidas, combinadas, fechas y errores", () => {
  const c = (x, a = "") => `<t:table-cell ${a}>${x === "" ? "" : `<p>${x}</p>`}</t:table-cell>`;
  const xml = `<d xmlns:t="urn:t" xmlns:o="urn:o"><o:spreadsheet><t:table t:name="Hoja1"><t:table-row>${c("Región")}${c("Código")}${c("Fecha")}${c("Litros")}</t:table-row><t:table-row>${c("Ribera", 't:number-rows-spanned="2"')}${c("H-001")}${c("01/03/26", 'o:value-type="date" o:date-value="2026-03-01T00:00:00"')}${c("40,5", 'o:value-type="float" o:value="40.5"')}${c("", 't:number-columns-repeated="16380"')}</t:table-row><t:table-row><t:covered-table-cell/>${c("H-002")}${c("")}${c("#DIV/0!")}</t:table-row><t:table-row t:number-rows-repeated="1048570">${c("", 't:number-columns-repeated="16384"')}</t:table-row></t:table></o:spreadsheet></d>`;
  assert.deepEqual(leerArchivo("a.ods", zipSync({ "content.xml": strToU8(xml) })), [{ nombre: "Hoja1", filas: [["Región", "Código", "Fecha", "Litros"], ["Ribera", "H-001", "2026-03-01", 40.5], ["Ribera", "H-002"]] }]);
  assert.throws(() => leerArchivo("a.ods", new Uint8Array([1, 2, 3])), /LibreOffice/);
});
test("hojas: si los títulos dicen de qué tratan, la columna toma ese nombre", () => {
  const con = (a, b) => tablaDesde({ nombre: "x", filas: [["N°", "Código", "Agua"], [a], [1, "E-1", "Sí"], [2, "E-2", "S/D"], [b], [3, "E-3", "No"], [4, "E-4", "-"]] }, 0).filas.map((f) => f.at(-1));
  assert.deepEqual(con("DISTRITO: EL CARMEN", "Distrito : Los Olivos"), ["Distrito", "EL CARMEN", "EL CARMEN", "Los Olivos", "Los Olivos"]);
  assert.deepEqual(con("PROVINCIA NORTE", "PROVINCIA SUR"), ["Provincia", "NORTE", "NORTE", "SUR", "SUR"]);
  assert.deepEqual(con("SAN PEDRO", "SAN JUAN")[0], DE_BLOQUE); // "San" no dice de qué trata
});
test("lectura: lo que se anota cuando falta el dato se propone como sin dato, y no es una respuesta del estándar", () => {
  for (const x of ["S/D", "s.d.", "-", "Sin información", "N.D.", "s/i"]) assert.equal(diceSinDato(x), true, x);
  for (const x of ["Sí", "SI", "No", "N/A", "No aplica", "No responde", "0", "Sur"]) assert.equal(diceSinDato(x), false, x);
  const v = { clase: "opciones", opciones: [{ valor: "si", rotulo: "Sí" }] }; assert.equal(leer(v, "S/D").propuesta.valor, null); assert.equal(leer({ clase: "entero", minimo: 0, maximo: 9 }, "-").propuesta.valor, null);
  assert.deepEqual(leer({ clase: "opciones", opciones: [{ valor: "sd", rotulo: "S/D" }] }, "S/D"), { valor: "sd" }); // si el estándar la tiene como respuesta, vale
  const c = proponerColumnas({ filas: [["Código", "Agua"], ["E-1", "Sí"], ["E-2", "S/D"], ["E-3", "No"], ["E-4", "-"], ["E-5", "No"], ["E-6", "Sí"]] }); assert.deepEqual(c[1].opciones.toSorted(), ["No", "Sí"]);
});
test("fuentes: la medición sale del nombre del archivo, y los casos ya cargados se avisan", () => {
  assert.deepEqual(["escuelas_cierre.xlsx", "Línea de base 2026.csv", "base de hogares.xlsx", "línea base y cierre.xlsx", "Seguimiento-2.ods"].map((x) => medicionDelTexto(x)), ["cierre", "base", "", "", "seguimiento2"]);
  assert.equal(medicionDelTexto("hoja.xlsx", "", "ENCUESTA DE LÍNEA BASE"), "base");
  const f = E.fuentes.find((x) => x.medicion === "base"), hoja = { filas: [["Código", "Tratamiento"], ...f.filas.slice(0, 3).map((x) => [x.h_codigo, "No"]), ["H-999", "No"]] }, col = { h_codigo: 0, h_tratamiento: 1 };
  assert.deepEqual(yaCargados(E, hoja, col, "base"), { n: 3, total: 4 }); assert.equal(yaCargados(E, hoja, { h_codigo: 0 }, "base").n, 0); // sin preguntas en común, las fuentes se completan
});
test("propuesta de estándar: la respuesta conserva su tilde aunque la mayoría la omita", () => { assert.equal(opcionesDe(["Si", "Si", "SI", "Sí", "No"])[0].rotulo, "Sí"); });
test("propuesta de estándar: una lista toda en mayúsculas pasa a escritura corriente, y un lugar se propone como cruce", () => {
  assert.deepEqual(sinMayusculas(["SAN JUAN DE LA SIERRA", "ÑUÑO", "LOS OLIVOS"]), ["San Juan de la Sierra", "Ñuño", "Los Olivos"]); assert.deepEqual(sinMayusculas(["SÍ", "NO"]), ["SÍ", "NO"]); assert.deepEqual(sinMayusculas(["Los Olivos", "ONG"]), ["Los Olivos", "ONG"]);
  const v = variablesDesde(proponerColumnas({ filas: [["Código", "Distrito", "¿Tiene agua?"], ["E-1", "NORTE ALTO", "Sí"], ["E-2", "SUR", "No"], ["E-3", "SUR", "No"], ["E-4", "NORTE ALTO", "Sí"]] })).variables;
  assert.deepEqual(v.map((x) => [x.nombre, Boolean(x.cruce)]), [["Código", false], ["Distrito", true], ["Tiene agua", false]]); assert.equal(v[2].pregunta, "¿Tiene agua?");
});
test("columnas: \"Cód. hogar\" con códigos de otra forma se propone por el nombre, y \"N°\" no", () => {
  const de = (c) => emparejar(E, { filas: [[c, "x"], ["1001", "a"], ["1002", "b"]] }).h_codigo;
  assert.deepEqual(de("Cód. hogar"), { columna: 0, por: "parecido" }); assert.equal(de("N°"), undefined);
});
