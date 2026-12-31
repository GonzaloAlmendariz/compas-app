// Página de resultados de la evaluación con ficha: cifras del consolidado, sin códigos ni nombres.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { escribirLecturaFicha } from "../src/datos/lectura-ficha-html.js";
import { consolidado } from "../src/dominio/consolidado.js";
import { procesar } from "../src/dominio/registros.js";
import { abrirApp } from "./navegador.mjs";

const op = (id, critico = false) => ({ id, columna: id, texto: `Criterio ${id}`, peso: 1, critico, clase: "opciones", opciones: [{ valor: "si", rotulo: "Sí", puntos: 100 }, { valor: "no", rotulo: "No", puntos: 0, ...(critico && { falla: true }) }] });
const FICHA = { nombre: "<b>Prueba</b>", version: 1, campos: { codigo: "codigo", nombre: "nombre", region: "region", tipo: "tipo", fecha: "fecha" }, catalogos: { region: [], tipo: [{ valor: "a", rotulo: "Agrícola" }] }, partes: [{ id: "g", nombre: "General", peso: 100 }],
  secciones: [{ id: "s", parte: "g", nombre: "Uno", peso: 100, tipos: [], criterios: [op("x"), op("y"), op("z", true), op("w")] }], niveles: [{ id: "alto", nombre: "Alcanza", desde: 75 }, { id: "bajo", nombre: "No alcanza", desde: 0 }] };
const HOY = "2026-12-30", fila = (i, region, x, y, z, w) => ({ uuid: `u${i}`, valores: { codigo: `P-${i}`, nombre: `Persona ${i}`, region, tipo: "a", fecha: "2026-10-05", x, y, z, w } });
// Puntajes 100, 75 y 50. P-4 incumple el crítico y su puntaje es 75. A P-5 le falta una respuesta
const lista = procesar(FICHA, { registros: [fila(1, "Norte", "si", "si", "si", "si"), fila(2, "Norte", "si", "si", "si", "no"), fila(3, "Sur", "no", "no", "si", "si"), fila(4, "Sur", "si", "si", "no", "si"), fila(5, "Sur", "si", "si", "si", "")] }, HOY).productores;
const texto = (x) => x.textContent.replace(/\s+/g, " "), abrir = (html) => new JSDOM(html, { runScripts: "dangerously" }).window.document;

test("página de la ficha: cifras y barras iguales a la cuenta a mano", () => {
  const d = abrir(escribirLecturaFicha(consolidado(FICHA, lista, { hoy: HOY }), HOY)), t = texto(d.querySelector(".cifras"));
  assert.match(t, /Alcanza40\.0 %2 de 5/); assert.match(t, /Mediana del puntaje75\.04 con puntaje/); assert.match(t, /Crítico incumplido20\.0 %1 de 5/); // 50, 75, 75 y 100
  const [norte, sur] = d.querySelectorAll(".cruce .apilada"); assert.deepEqual([...norte.querySelectorAll("i")].map((x) => x.style.width), ["100%"]); assert.equal(sur.querySelectorAll("i").length, 3); // un caso en cada uno de tres resultados
  for (const i of sur.querySelectorAll("i")) assert.equal(i.style.width, "33.333%");
  assert.match(texto(sur), /Sur.*3 evaluaciones/); assert.equal(d.querySelectorAll(".elegir").length, 0); // con un solo tipo no hay nada que elegir
});
test("página de la ficha: sin códigos ni nombres, sin conexión y con el texto escapado", () => {
  const m = consolidado(FICHA, lista, { hoy: HOY, textos: { conclusiones: "<img src=x onerror=alert(1)>" } }), html = escribirLecturaFicha(m, HOY), d = abrir(html);
  assert.equal(m.casos.length, 5); assert.doesNotMatch(html, /P-\d|Persona \d|https?:|undefined|NaN/); assert.match(html, /default-src 'none'/);
  assert.equal(d.querySelectorAll("img, b").length, 0); assert.equal(texto(d.querySelector("h1")), "<b>Prueba</b>"); assert.match(texto(d.body), /<img src=x onerror=alert\(1\)>/);
});
test("página de la ficha: vista previa y descarga en la pantalla de informes", async () => {
  const a = await abrirApp({ hash: "#informes" }); await a.pulsar("Página"); const html = a.d.querySelector("iframe.informes__pagina").getAttribute("srcdoc");
  assert.match(html, /19 de 48/); assert.match(html, /Cambio desde 2025/); assert.match(html, /Plan de mejora/); assert.doesNotMatch(html, /PR-\d|Queñua|Equipo \d/);
  await a.pulsar("Descargar página"); assert.match(a.descargas.at(-1).nombre, /^resultados-evaluacion-.*\.html$/); assert.deepEqual(a.errores, []);
});
