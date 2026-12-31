// Base para SPSS: contenido hecho a mano, ida y vuelta por el lector propio y descarga desde la pantalla.
import assert from "node:assert/strict";
import { test } from "node:test";
import { leerSav } from "../src/datos/estadisticos.js";
import { escribirSav } from "../src/datos/sav.js";
import { baseEstadistica } from "../src/dominio/medicion/base-estadistica.js";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { completos } from "../src/dominio/medicion/evaluar.js";
import { calcular, medicionesConDatos } from "../src/dominio/medicion/indicador.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const E = { ...ESTUDIO_EJEMPLO, semilla: "s" }, hoja = (b, k) => leerSav(b)[k].filas;
test("sav: textos con tildes, vacíos, decimales, etiquetas y nombres largos vuelven iguales", () => {
  const largo = "ñ".repeat(200), base = { variables: [{ nombre: "codigo_del_establecimiento_x", etiqueta: "Código", tipo: "texto", medida: "nominal", decimales: 0, valores: [] }, { nombre: "opcion", etiqueta: "¿Qué opción?", tipo: "numero", medida: "nominal", decimales: 0, valores: [[1, "Sí, siempre"], [2, "Año pasado"]] }, { nombre: "litros", etiqueta: "", tipo: "numero", medida: "escala", decimales: 2, valores: [] }], filas: [["Á-1", 1, 2.25], [largo, null, -3], ["", 2, 0]] };
  const b = escribirSav(base, { titulo: "Prueba" }), [cab, ...filas] = hoja(b, 1); assert.deepEqual(cab, ["codigo_del_establecimiento_x", "opcion", "litros"]); assert.deepEqual(hoja(b, 0)[0], ["Código", "¿Qué opción?", "litros"]);
  assert.deepEqual(filas, [["Á-1", "Sí, siempre", 2.25], ["ñ".repeat(127), "", -3], ["", "Año pasado", 0]]); // 255 bytes son 127 letras de dos bytes, sin partir ninguna
});
test("base para SPSS: con el promedio de cada indicador sale la misma cifra", () => {
  const o = ordenar(E), B = baseEstadistica(E, o), k = (n) => B.variables.findIndex((v) => v.nombre === n), ms = medicionesConDatos(E); assert.equal(B.filas.length, o.registros.filter((r) => !r.apartado).length);
  for (const i of completos(E)) ms.forEach((m, j) => { const l = B.filas.filter((f) => f[k("medicion")] === j + 1).map((f) => f[k(i.id)]).filter((x) => x !== null), r = calcular(conIndicador(E, i.id), o, m.id); assert.equal(l.length, r.conDato); assert.ok(Math.abs((l.reduce((s, x) => s + x, 0) / l.length) * (i.tipo === "porcentaje" ? 100 : 1) - r.cifra) < 1e-9); });
  assert.ok(B.filas.every((f) => /^C-\d+$/.test(f[0]))); assert.match(baseEstadistica(E, o, { sinCodigos: false }).filas[0][0], /^H-/); assert.equal(hoja(escribirSav(B), 1).length, B.filas.length + 1);
});
test("base para SPSS: una pregunta de varias respuestas ocupa una variable por opción, y un nombre que SPSS no acepta cambia", () => {
  const e = estudioVacio("prueba"); e.semilla = "s"; e.variables = [e.variables[0], { id: "with", nombre: "Usos", pregunta: "¿Para qué lo usa?", clase: "multiple", opciones: [{ valor: "riego", rotulo: "Riego" }, { valor: "casa", rotulo: "Casa" }] }, { id: "2_uso", nombre: "Zona", pregunta: "Zona", clase: "opciones", cruce: true, opciones: [{ valor: "a", rotulo: "A" }] }];
  Object.assign(e.indicadores[0], { nombre: "Riegan", cond: [{ id: "c", v: "with", vals: ["riego"] }] }); e.fuentes = [{ id: "f", nombre: "Lista", tipo: "carga", medicion: "base", cargada: "2026-05-04", preguntas: { with: "igual" }, sinOpciones: {}, columnas: { codigo: "codigo", with: "u", "2_uso": "z" }, filas: [{ codigo: "01", with: "Riego; Casa", "2_uso": "A" }, { codigo: "02", with: "Casa", "2_uso": "" }, { codigo: "03", with: "", "2_uso": "A" }] }];
  const B = baseEstadistica(e, ordenar(e), { sinCodigos: false }), n = B.variables.map((v) => v.nombre); assert.deepEqual(n.slice(2, 5), ["with_riego", "with_casa", "v_2_uso"]);
  assert.deepEqual(B.filas.map((f) => f.slice(0, 6)), [["001", 1, 1, 1, 1, 1], ["002", 1, 0, 1, null, 0], ["003", 1, null, null, 1, null]]);
});
test("pantalla: la base para SPSS se descarga desde Entregas", async () => {
  const a = await abrirApp({ hash: "#entregas" }); await a.pulsar("Descargar base para SPSS"); assert.match(a.descargas.at(-1).nombre, /^base-.*\.sav$/); assert.deepEqual(a.errores, []); a.w.close();
});
