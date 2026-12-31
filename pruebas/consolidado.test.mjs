// Informe consolidado de la evaluación con ficha: cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { consolidado, personalesEnFicha, rangoDelPrimerNivel } from "../src/dominio/consolidado.js";
import { procesar } from "../src/dominio/registros.js";
import { escribirPresentacionConsolidada, laminasDelConsolidado } from "../src/datos/consolidado-pptx.js";
import { escribirConsolidado } from "../src/datos/consolidado-docx.js";
import { porNombre } from "../src/dominio/util.js";
import { abrirApp } from "./navegador.mjs";

const op = (id, extra = {}) => ({ id, columna: id, texto: `Criterio ${id}`, peso: 1, critico: false, clase: "opciones", opciones: [{ valor: "si", rotulo: "Sí", puntos: 100 }, { valor: "no", rotulo: "No", puntos: 0, ...(extra.critico && { falla: true }) }], ...extra });
const FICHA = { nombre: "Prueba", version: 2, campos: { codigo: "codigo", nombre: "nombre", region: "region", tipo: "tipo", fecha: "fecha" }, catalogos: { region: [], tipo: [{ valor: "a", rotulo: "Agrícola" }] }, partes: [{ id: "g", nombre: "General", peso: 100 }],
  secciones: [{ id: "s", parte: "g", nombre: "Uno", peso: 100, tipos: [], criterios: [op("x"), op("y"), op("z", { critico: true }), op("w")] }], niveles: [{ id: "alto", nombre: "Alcanza", desde: 75 }, { id: "bajo", nombre: "No alcanza", desde: 0 }] };
const HOY = "2026-12-30", fila = (i, region, x, y, z, w, fecha = "2026-10-05") => ({ uuid: `u${i}`, valores: { codigo: `P-${i}`, nombre: `Persona ${i}`, region, tipo: "a", fecha, x, y, z, w } });
// Puntajes: 100, 75 y 50. P-4 incumple el crítico. P-5 queda entre 75 y 100: es primer nivel en ambos extremos. P-6, entre 50 y 100
const REGISTROS = [fila(1, "Norte", "si", "si", "si", "si"), fila(2, "Norte", "si", "si", "si", "no"), fila(3, "Sur", "no", "no", "si", "si"), fila(4, "Sur", "si", "si", "no", "si"), fila(5, "Sur", "si", "si", "si", ""), fila(6, "Sur", "si", "si", "", "", "2031-01-01")];
const lista = procesar(FICHA, { registros: REGISTROS }, HOY).productores;

test("consolidado: resultados, mediana, rango y críticos", () => {
  const m = consolidado(FICHA, lista, { hoy: HOY });
  assert.deepEqual(m.general.partes.map((x) => [x.id, x.n]), [["alto", 2], ["bajo", 1], ["critico", 1], ["incompleto", 2]]);
  assert.deepEqual([m.general.total, m.general.conPuntaje, m.general.mediana], [6, 4, 75]); // 50, 75, 75 y 100
  assert.deepEqual(rangoDelPrimerNivel(lista, FICHA), { minimo: 3, maximo: 4 });
  assert.deepEqual(m.regiones.map((r) => [r.nombre, r.total, r.mediana]), [["Norte", 2, 87.5], ["Sur", 4, 62.5]]);
  assert.deepEqual(m.criticos, [{ texto: "Criterio z", n: 1, base: 5 }]);
  assert.deepEqual([m.desde, m.hasta], ["2026-10-05", "2026-10-05"]); assert.ok(m.limitaciones.some((x) => /fecha posterior/.test(x)));
  assert.match(m.oraciones[0], /^Hay 6 evaluaciones\. 2 de 6 \(33\.3\s%\) tienen el resultado "Alcanza"\.$/);
  assert.equal(consolidado(FICHA, []), null);
});

test("consolidado en PowerPoint: resultados de conjunto, sin nombres ni códigos", () => {
  const m = consolidado(FICHA, lista, { hoy: HOY, filtros: "Búsqueda por nombre o código" }), zip = unzipSync(escribirPresentacionConsolidada(m, HOY)), todo = Object.entries(zip).filter(([k]) => /slides\/slide\d/.test(k)).map(([, v]) => strFromU8(v)).join("");
  assert.ok(!/Persona|P-\d/.test(todo)); for (const t of ["33.3", "2 de 6", "Resultados por región", "Criterios críticos incumplidos", "Criterio z", "Norte, 2; Sur, 4"]) assert.ok(todo.includes(t), t);
  assert.ok(!todo.includes("Resultados por tipo")); // hay un solo tipo
  const l = laminasDelConsolidado(m, HOY); assert.equal(Object.keys(zip).filter((k) => /slides\/slide\d/.test(k)).length, l.length); for (const f of l.flat()) assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.w <= 1280 && f.y + f.h <= 720, JSON.stringify([f.clase, f.x, f.y, f.w, f.h]));
});
test("consolidado en Word: sin nombres de personas, con gráficos y todas las evaluaciones", () => {
  const zip = unzipSync(escribirConsolidado(consolidado(FICHA, lista, { hoy: HOY, filtros: "Región: Sur" }), HOY)), doc = strFromU8(zip["word/document.xml"]);
  assert.ok(!doc.includes("Persona")); for (let i = 1; i < 7; i++) assert.ok(doc.includes(`P-${i}<`), i);
  assert.ok(doc.includes("50.0 a 100.0")); assert.ok(doc.includes("solo una parte de las evaluaciones: Región: Sur."));
  assert.equal(Object.keys(zip).filter((k) => /charts\/chart\d/.test(k)).length, 2); // un solo tipo: región y criterios
});

const PUNTO = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
test("consolidado: textos del equipo, color y logo", () => {
  const m = consolidado(FICHA, lista, { hoy: HOY, textos: { conclusiones: "Primera idea.\nSegunda idea." }, aspecto: { color: "#0a6b4f", logo: { datos: PUNTO, ancho: 1, alto: 1 } } });
  const word = unzipSync(escribirConsolidado(m, HOY)), doc = strFromU8(word["word/document.xml"]), pptx = unzipSync(escribirPresentacionConsolidada(m, HOY)), laminas = Object.entries(pptx).filter(([k]) => /slides\/slide\d/.test(k)).map(([, v]) => strFromU8(v)).join("");
  assert.match(doc, />Primera idea\.<.*>Segunda idea\.</); assert.ok(!doc.includes("[Pendiente: conclusiones]")); assert.ok(doc.includes("[Pendiente: recomendaciones]")); assert.ok(laminas.includes("Segunda idea.")); assert.ok(!laminas.includes("Recomendaciones"));
  assert.ok(word["word/media/logo.png"] && pptx["ppt/media/logo.png"]); for (const x of [doc, laminas]) { assert.ok(!x.includes("4347B0")); assert.ok(x.includes("0A6B4F")); }
});
test("consolidado: avisa si un texto nombra a una persona evaluada", () => {
  assert.deepEqual(personalesEnFicha({ resumen: "Se visitó a persona 3 y a P-4. Llamar al 987654321.", conclusiones: "Persona 33 no existe. Tampoco P-44." }, lista), { resumen: ["Persona 3", "P-4", "987654321"] });
});
test("consolidado en la app: vista previa con filtros, textos que se guardan y descargas", async () => {
  const a = await abrirApp(), leer = () => JSON.parse(a.w.localStorage.getItem("compas.trabajo")).informeFicha;
  await a.escribir("Región", "Ladera"); await a.pulsar("Descargar resultados"); await a.pulsar("Abrir Informes"); assert.match(a.texto(".columna"), /Incluye 8 evaluaciones de 48\. Región: Ladera\./); assert.match(a.texto(".impreso"), /Región: Ladera.*0 de 8/); await a.pulsar("Quitar filtros"); assert.match(a.texto(".impreso"), /19 de 48/);
  await a.escribir("Conclusiones", "Texto del equipo"); assert.equal(leer().textos.conclusiones, "Texto del equipo"); await a.espera(150); assert.match(a.texto(".impreso"), /Texto del equipo/); assert.ok(!/Pendiente: conclusiones/.test(a.texto(".impreso")));
  await a.pulsar("Descargar informe"); assert.match(a.descargas.at(-1).nombre, /^informe-consolidado-.*\.docx$/); await a.pulsar("Presentación"); assert.equal(a.d.querySelectorAll(".lamina").length, 11); await a.pulsar("Descargar presentación"); assert.match(a.descargas.at(-1).nombre, /^presentacion-consolidada-.*\.pptx$/); assert.deepEqual(a.errores, []);
});

test("consolidado: el mismo resultado aunque los registros lleguen en otro orden", async () => {
  const { readFileSync } = await import("node:fs"), { FICHA_EJEMPLO: F } = await import("../src/ejemplo/ficha.js"), leer = (f) => JSON.parse(readFileSync(new URL(`../src/ejemplo/${f}`, import.meta.url)));
  const periodos = [{ id: "a", nombre: "2025", desde: "2025-01-01" }, { id: "b", nombre: "2026", desde: "2026-01-01" }];
  // A doce registros se les borra el código, para que haya varios sin código en una misma región
  const base = [...leer("registros-2025.json"), ...leer("registros.json")].map((r, i) => (i % 7 ? r : { ...r, valores: { ...r.valores, [F.campos.codigo]: "" } }));
  const de = (registros) => { const { productores: p } = procesar(F, { registros, periodos }, HOY); return consolidado(F, p.filter((x) => x.periodo === "b"), { hoy: HOY, periodo: "2026", antes: { nombre: "2025", lista: p.filter((x) => x.periodo === "a") } }); };
  const m = de(base), sin = m.casos.filter((x) => x.codigo === "Sin código"); assert.ok(sin.length > 5);
  for (const otro of [[...base].reverse(), [...base].sort((a, b) => a.uuid.localeCompare(b.uuid)), [...base.slice(40), ...base.slice(0, 40)]]) assert.deepEqual(de(otro), m);
  const clave = (x) => `${x.region}|${x.tipo}|${x.fecha}`; assert.deepEqual(sin.map(clave), sin.map(clave).sort((a, b) => a.localeCompare(b, "es"))); // sin código: región, tipo y fecha
});
test("puntaje por sección: solo las evaluaciones que la tienen completa", () => {
  const [s] = FICHA.secciones, F = { ...FICHA, secciones: [{ ...s, peso: 60, criterios: s.criterios.slice(0, 2) }, { ...s, id: "t", nombre: "Dos", peso: 40, criterios: s.criterios.slice(2) }] }, m = consolidado(F, procesar(F, { registros: REGISTROS }, HOY).productores, { hoy: HOY });
  // Uno (x, y): 100, 100, 0, 100, 100 y 100, promedio 83.3. Dos (z, w): 100, 50, 100 y 50, promedio 75. A P-5 y P-6 les falta un dato de la segunda
  assert.deepEqual(m.secciones.map((x) => [x.nombre, x.base, x.abiertas, x.promedio.toFixed(1)]), [["Uno", 6, 0, "83.3"], ["Dos", 4, 2, "75.0"]]);
  const t = strFromU8(unzipSync(escribirConsolidado(m, HOY))["word/document.xml"]); assert.match(t, /Puntaje por sección/); assert.match(t, /Base: Uno, 6; Dos, 4\./); assert.ok(JSON.stringify(laminasDelConsolidado(m, HOY)).includes("Puntaje por sección"));
  assert.ok(!strFromU8(unzipSync(escribirConsolidado(consolidado(FICHA, lista, { hoy: HOY }), HOY))["word/document.xml"]).includes("Puntaje por sección")); // con una sola sección sería la misma cifra
});
test("consolidado: las categorías con número van en su orden, no en el alfabético", () => {
  assert.deepEqual(["Zona 10", "Zona 2", "Ángel", "zona 1", "Ñaña", "Nazca"].sort(porNombre), ["Ángel", "Nazca", "Ñaña", "zona 1", "Zona 2", "Zona 10"]);
  const p = procesar(FICHA, { registros: ["Zona 10", "Zona 9", "Zona 1"].map((z, i) => fila(i, z, "si", "si", "si", "si")) }, HOY).productores;
  assert.deepEqual(consolidado(FICHA, p, { hoy: HOY }).regiones.map((x) => x.nombre), ["Zona 1", "Zona 9", "Zona 10"]);
});
