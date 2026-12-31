// Informe consolidado de la evaluación con ficha: cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { consolidado, rangoDelPrimerNivel } from "../src/dominio/consolidado.js";
import { procesar } from "../src/dominio/registros.js";
import { escribirPresentacionConsolidada, laminasDelConsolidado } from "../src/datos/consolidado-pptx.js";
import { escribirConsolidado } from "../src/datos/consolidado-docx.js";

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
