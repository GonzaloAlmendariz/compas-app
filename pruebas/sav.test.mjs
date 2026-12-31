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
import { baseDeFicha } from "../src/dominio/base-ficha.js";
import { procesar } from "../src/dominio/registros.js";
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
test("base para SPSS de una ficha: respuesta y puntos de cada criterio, sin nombres", async () => {
  const sn = [{ valor: "si", rotulo: "Sí", puntos: 100 }, { valor: "no", rotulo: "No", puntos: 0 }, { valor: "na", rotulo: "No aplica", noAplica: true }], c = (id, mas) => ({ id, columna: id, texto: `Criterio ${id}`, peso: 1, critico: false, clase: "opciones", opciones: sn, ...mas });
  const F = { nombre: "Prueba", version: 1, campos: { codigo: "codigo", nombre: "nombre", region: "region", tipo: "tipo", fecha: "fecha" }, catalogos: { region: [], tipo: [{ valor: "a", rotulo: "Agrícola" }] }, partes: [{ id: "g", nombre: "General", peso: 100 }], niveles: [{ id: "alto", nombre: "Alcanza", desde: 75 }, { id: "bajo", nombre: "No alcanza", desde: 0 }],
    secciones: [{ id: "s", parte: "g", nombre: "Uno", peso: 100, tipos: [], criterios: [c("x"), c("n", { clase: "numero", minimo: 0, maximo: 9, unidad: "visitas", tramos: [{ desde: 0, puntos: 0 }, { desde: 3, puntos: 100 }] }), c("v", { clase: "varias", opciones: [{ valor: "a", rotulo: "A", puntos: 50 }, { valor: "b", rotulo: "B", puntos: 50 }] })] }] };
  const f = (i, region, x, n, v) => ({ uuid: `u${i}`, valores: { codigo: `P-${i}`, nombre: `Persona ${i}`, region, tipo: "a", fecha: "2026-10-05", x, n, v } });
  const l = procesar(F, { registros: [f(1, "Norte", "si", "4", "a b"), f(2, "Sur", "na", "1", "b"), f(3, "Sur", "tal vez", "", "")] }, "2026-12-30").productores.sort((a, b) => (a.codigo < b.codigo ? -1 : 1)), B = baseDeFicha(l, F);
  assert.deepEqual(B.variables.map((v) => v.nombre), ["codigo", "region", "tipo", "puntaje", "resultado", "x", "x_puntos", "n", "n_puntos", "v_a", "v_b", "v_puntos"]);
  assert.deepEqual(B.filas.map((x) => x.filter((_, k) => k !== 4)), [["P-1", 1, 1, 100, 1, 100, 4, 100, 1, 1, 100], ["P-2", 2, 1, 25, 3, null, 1, 0, 0, 1, 50], ["P-3", 2, 1, null, null, null, null, null, null, null, null]]); // P-2: "No aplica" sale y quedan 0 y 50
  assert.doesNotMatch(JSON.stringify(B), /Persona/); const hojas = leerSav(escribirSav(B)); assert.equal(hojas[1].filas[2][5], "No aplica"); assert.equal(hojas[1].filas[1][4], "Alcanza");
  const a = await abrirApp({ hash: "#resultados" }); await a.pulsar("Descargar resultados"); await a.pulsar("Descargar base"); assert.match(a.descargas.at(-1).nombre, /^base-.*\.sav$/); assert.deepEqual(a.errores, []); a.w.close();
});
