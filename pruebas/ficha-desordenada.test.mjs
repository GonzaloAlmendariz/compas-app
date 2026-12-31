// Una hoja que no viene de Kobo en la evaluación con ficha: títulos encima, otros encabezados y otra forma de escribir las respuestas.
import assert from "node:assert/strict";
import { test } from "node:test";
import { interpretar } from "../src/datos/kobo.js";
import { hojasDeResultados } from "../src/datos/resultados-xlsx.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { criteriosSinRespuesta, escriturasRepetidas } from "../src/dominio/escrituras.js";
import { consolidado } from "../src/dominio/consolidado.js";
import { procesar } from "../src/dominio/registros.js";
import { abrirApp } from "./navegador.mjs";

const op = (id, texto, opciones = [["si", "Sí", 100], ["no", "No", 0]]) => ({ id, columna: `g_${id}`, texto, peso: 1, critico: false, clase: "opciones", opciones: opciones.map(([valor, rotulo, puntos]) => ({ valor, rotulo, puntos })) });
const FICHA = { nombre: "Prueba", version: 1, campos: { codigo: "codigo_productor", nombre: "nombre_productor", region: "region", tipo: "tipo_produccion", fecha: "fecha_evaluacion", evaluador: "" }, catalogos: { region: [], tipo: [{ valor: "a", rotulo: "Agrícola" }] }, partes: [{ id: "g", nombre: "General", peso: 100 }],
  secciones: [{ id: "s", parte: "g", nombre: "Uno", peso: 100, tipos: [], criterios: [op("cuaderno", "¿Lleva al día el cuaderno de registro?"), op("croquis", "¿Tiene un croquis actualizado?"), op("riego", "¿Riega de noche?", [["siempre", "Siempre", 100], ["nunca", "Nunca", 0]]), op("poda", "¿Poda cada año?")] }], niveles: [{ id: "alto", nombre: "Alcanza", desde: 75 }, { id: "bajo", nombre: "No alcanza", desde: 0 }] };
const HOY = "2026-12-30", CAB = ["Cód.", "Nombres y apellidos", "Región", "Tipo", "Fecha de visita", "Cuaderno de registro", "Croquis", "Riego", "Poda cada año"];
const FILAS = [["Visitas del año"], [], CAB, ["P-1", "Ana", "Norte", "Agrícola", "2026-10-05", "Cumple", "Cumple", "Siempre", "Cumple"], ["P-2", "Luz", "Sur", "Agrícola", "2026-10-06", "Cumple", "No cumple", "Cumple", "Sí."], ["P-3", "Sol", "Sur", "Agrícola", "2026-10-07", "no cumple", "Sí", "Nunca", "Sí."], ["Total", 3]];
const leer = (o) => interpretar(FICHA, [{ nombre: "Hoja1", filas: FILAS }], o), columna = (r, c) => r.columnas.find((x) => x.columna === c);

test("hoja con otros encabezados: se propone lo que tiene una sola lectura y el resto lo elige una persona", () => {
  const r = leer(); assert.equal(r.registros.length, 3); assert.equal(r.totales, 1);
  assert.deepEqual(r.columnas.map((c) => [c.encabezado, c.por]), [["Cód.", "parecido"], ["Nombres y apellidos", "parecido"], ["Región", "nombre"], ["Tipo", "nombre"], ["Fecha de visita", "parecido"], ["Cuaderno de registro", "parecido"], ["Croquis", "parecido"], ["", null], ["Poda cada año", "parecido"]]); // "Riego" no es "Riega"
  assert.deepEqual(r.faltan, ["g_riego"]);
  const e = leer({ elegidas: { g_riego: "Riego", g_croquis: "" } }); assert.deepEqual(e.faltan, ["g_croquis"]); assert.equal(e.registros[0].valores.g_riego, "Siempre"); assert.equal(e.registros[0].valores.g_croquis, undefined);
  assert.equal(columna(leer({ guardadas: { g_riego: ["RIEGO"] } }), "g_riego").por, "guardada");
});
test("dos columnas parecidas al mismo dato no se eligen", () => {
  const filas = [["codigo_productor", "Nombre del padre", "Nombre de la madre", "g_cuaderno"], ["P-1", "a", "b", "si"]], r = interpretar(FICHA, [{ nombre: "x", filas }]);
  assert.equal(columna(r, "nombre_productor").encabezado, "");
});
test("sin ningún criterio reconocido, las columnas se eligen antes de cargar", async () => {
  const filas = [["Cód.", "Nombres y apellidos", "Mapa"], ["P-1", "Ana", "Sí"]], hojas = [{ nombre: "x", filas }];
  assert.throws(() => interpretar(FICHA, hojas), /Ninguna columna/);
  assert.throws(() => interpretar(FICHA, [{ nombre: "x", filas: [["otra", "cosa"], ["1", "2"]] }], { porElegir: true }), /Ninguna columna/);
  assert.equal(interpretar(FICHA, hojas, { porElegir: true }).sinCriterios, true);
  assert.throws(() => interpretar(FICHA, [{ nombre: "x", filas: filas.map((f) => f.slice(0, 2)) }], { porElegir: true }), /Ninguna columna/); // sin columnas libres no hay qué elegir
  const r = interpretar(FICHA, hojas, { elegidas: { g_croquis: "Mapa" } }); assert.equal(r.sinCriterios, false); assert.equal(r.registros[0].valores.g_croquis, "Sí");
});
test("escrituras: una decisión vale para todas las iguales, el registro no cambia y se puede retirar", () => {
  const { registros } = leer({ elegidas: { g_riego: "Riego" } }), copia = structuredClone(registros), antes = procesar(FICHA, { registros }, HOY), l = escriturasRepetidas(FICHA, antes.abiertos);
  assert.deepEqual(l.map((x) => [x.texto, x.n, x.criterios, x.propuesta]), [["Cumple", 5, 4, ""], ["No cumple", 2, 2, "No"], ["Sí.", 2, 1, "Sí"]]);
  assert.deepEqual(l[0].opciones, [{ rotulo: "Sí", criterios: 3 }, { rotulo: "No", criterios: 3 }, { rotulo: "Siempre", criterios: 1 }, { rotulo: "Nunca", criterios: 1 }]);
  const d = { "respuesta|cumple": { texto: "Cumple", rotulo: "Sí" }, "respuesta|no cumple": { texto: "No cumple", rotulo: "No" }, "respuesta|si.": { texto: "Sí.", rotulo: "Sí" } }, { productores: p, abiertos } = procesar(FICHA, { registros, decisiones: { escrituras: d } }, HOY), de = (n) => p.find((x) => x.nombre === n);
  assert.equal(de("Ana").evaluacion.puntaje, 100); assert.equal(de("Sol").evaluacion.puntaje, 50); // Sol: no, sí, nunca, sí
  assert.deepEqual([de("Luz").evaluacion.minimo, de("Luz").evaluacion.maximo], [50, 75]); assert.deepEqual(abiertos.map((x) => x.columna), ["g_riego"]); // "Cumple" en riego no tiene la opción "Sí"
  assert.deepEqual(registros, copia); assert.deepEqual(de("Sol").escritos, { g_cuaderno: "no cumple", g_poda: "Sí." });
  assert.ok(consolidado(FICHA, p, { hoy: HOY }).limitaciones.some((x) => x.startsWith("8 respuestas estaban escritas de otra forma"))); // 3 de Ana, 3 de Luz y 2 de Sol
  const calculo = hojasDeResultados(p, FICHA).find((h) => h.nombre === "Cálculo").filas; assert.deepEqual(calculo.find((f) => f[0] === "P-3" && /cuaderno/.test(f[4])).slice(5), ["No", 0, 25, 0, "", "no cumple"]);
  const corregido = procesar(FICHA, { registros, correcciones: [{ uuid: registros[0].uuid, columna: "g_cuaderno", valor: "no" }], decisiones: { escrituras: d } }, HOY).productores.find((x) => x.nombre === "Ana"); assert.equal(corregido.evaluacion.puntaje, 75); assert.equal(corregido.escritos.g_cuaderno, undefined);
});
test("escrituras: una que nombra dos opciones no se propone, y un criterio que nadie responde sale una sola vez", () => {
  const de = (tipo, x) => ({ uuid: tipo + x, valores: { codigo_productor: x, nombre_productor: x, region: "R", tipo_produccion: tipo, fecha_evaluacion: "2026-10-05", g_cuaderno: "si, casi siempre", g_poda: "si" } }), f = structuredClone(FICHA); f.catalogos.tipo.push({ valor: "p", rotulo: "Pecuaria" });
  assert.deepEqual(escriturasRepetidas(f, procesar(f, { registros: [de("Agricola y pecuaria", "A"), de("Agricola y pecuaria", "B")] }, HOY).abiertos).map((x) => x.propuesta), [""]);
  const r = procesar(f, { registros: [de("a", "A"), de("a", "B")] }, HOY); assert.deepEqual(escriturasRepetidas(f, r.abiertos).map((x) => x.propuesta), ["Sí"]);
  assert.deepEqual(criteriosSinRespuesta(r.productores, r.abiertos).map((x) => [x.columna, x.n]), [["g_croquis", 2], ["g_riego", 2]]);
});
test("en la app: se elige la columna, se recuerda, y una escritura se resuelve para todas a la vez", async () => {
  const a = await abrirApp({ hash: "#archivo" }), guardado = () => JSON.parse(a.w.localStorage.getItem("compas.trabajo"));
  const csv = (n) => Buffer.from(["Cód.;Nombre;Región;Tipo;Fecha;Cuaderno;Mapa", `Z-${n};Ana;Cumbre;Agrícola;2026-10-05;Cumple;Cumple`, `Z-${n + 1};Luz;Cumbre;Agrícola;2026-10-06;Cumple;No`].join("\n"));
  await a.archivo("Archivo exportado de Kobo", "otra.csv", Buffer.from("Cód.;Nombre;Mapa\nY-1;Ana;Cumple")); const cargar = () => [...a.d.querySelectorAll("button")].find((b) => b.textContent === "Cargar 1 registro");
  assert.equal(cargar().disabled, true); assert.match(a.texto(".previa"), /Falta elegir la columna de al menos un criterio/); await a.escribir("¿Tiene un croquis actualizado", "Mapa"); assert.equal(cargar().disabled, false); await a.pulsar("Cancelar");
  await a.archivo("Archivo exportado de Kobo", "visitas.csv", csv(1)); assert.match(a.texto(".columnas-archivo"), /Se propone por su nombre/);
  await a.escribir("¿Tiene un croquis actualizado", "Mapa"); assert.equal(a.campo("¿Tiene un croquis actualizado").value, "Mapa"); await a.pulsar("Cargar 2 registros");
  assert.deepEqual(guardado().columnas.codigo_productor, ["Cód."]); const e = Object.values(guardado().columnas); assert.ok(e.some((x) => x[0] === "Mapa"));
  await a.pulsar("Archivo"); await a.archivo("Archivo exportado de Kobo", "visitas-2.csv", csv(5)); assert.match(a.texto(".columnas-archivo"), /Igual que en una carga anterior/); await a.pulsar("Cancelar");
  await a.pulsar(/^Por revisar/); assert.match(a.texto(".escritura"), /"Cumple"3 respuestas en 2 criterios/); await a.escribir("Opción de la ficha", "Sí"); await a.pulsar("Usar en todas");
  assert.equal(a.d.querySelector(".escritura"), null); assert.equal(guardado().decisiones.escrituras["respuesta|cumple"].rotulo, "Sí"); assert.equal(guardado().registros[0].valores.g_cuaderno, "Cumple");
  await a.pulsar(/^Resueltos/); assert.match(a.texto(".historial"), /"Cumple".*Se lee como "Sí" en 3 respuestas/); await a.pulsar("Retirar", a.d.querySelector(".historial")); assert.ok(a.d.querySelector(".escritura")); assert.deepEqual(a.errores, []);
});
