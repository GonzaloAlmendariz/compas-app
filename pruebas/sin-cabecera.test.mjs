import assert from "node:assert/strict";
import { test } from "node:test";
import { leerCsv } from "../src/datos/csv.js";
import { conCabecera } from "../src/datos/hojas.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { alCargar, leerPrevia, porMirar } from "../src/modulos/medicion/previa.js";
import { abrirApp } from "./navegador.mjs";

const E = { ...ESTUDIO_EJEMPLO, fuentes: [], valores: {}, repetidos: {}, mantenidos: {}, pedidos: [], fijada: null };
const F = [["H-001", "Ribera", "Hierve", "Con tapa"], ["H-002", "Ribera", "", "Sin tapa"], ["H-003", "Cumbre", "Clora", "Con tapa"], ["H-004", "Cumbre", "Hierve", "Sin tapa"]], C = ["Código", "Región", "Tratamiento del agua", "Recipiente"];
const csv = (...filas) => new File([filas.map((f) => f.join(";")).join("\n")], "cierre.csv"), de = (p) => alCargar(E, p, "2026-03-01").f.filas.map((f) => [f.h_codigo, f.h_region]);

test("una hoja sin encabezados conserva su primer registro", async () => {
  for (const t of [F, [["Registro de hogares"], ...F]]) { const p = await leerPrevia(E, csv(...t)); assert.deepEqual(de(p), F.map((f) => f.slice(0, 2))); assert.equal(porMirar(E, p), "La hoja no trae encabezados"); }
});
test("un encabezado con nombres propios, con años o con códigos de pregunta sigue siendo encabezado", () => {
  const queda = (...filas) => assert.equal(conCabecera(E, { nombre: "x", filas }).sinCabecera, undefined);
  queda(C, ...F); queda(["Comunidad", "2023", "2024", "2025"], ["El Carmen", "1200", "1300", "1400"], ["Los Olivos", "1100", "1000", "1500"], ["Alto", "1", "2", "3"]);
  queda(["P1", "P2", "P3"], ["1", "2", "3"], ["2", "2", "1"], ["3", "1", "1"]); queda(["Nombre", "Zona"], ["Ana", "Norte"], ["Luz", "Sur"], ["Eva", "Norte"]);
});
test("el conteo junto al título de un bloque no es parte de la región", async () => {
  for (const n of ["(2)", "(2 hogares)", "(n = 2)"]) { const p = await leerPrevia(E, csv(C, [`RIBERA ${n}`, "", "", ""], F[0], F[1], [`CUMBRE ${n}`, "", "", ""], F[2], F[3])); assert.deepEqual(de(p).map(([a, b]) => [a, b.toLowerCase()]), F.map((f) => [f[0], f[1].toLowerCase()])); }
});
test("la vista previa avisa que faltan los encabezados", async () => {
  const a = await abrirApp({ hash: "#fuentes" }), entrada = a.w?.document.querySelector('input[type="file"]') ?? a.document.querySelector('input[type="file"]');
  Object.defineProperty(entrada, "files", { value: [csv(...F)], configurable: true }); entrada.dispatchEvent(new entrada.ownerDocument.defaultView.Event("change", { bubbles: true })); await a.espera(300);
  assert.match(a.texto(), /La hoja no trae encabezados\. Las columnas se propusieron por sus valores/); assert.deepEqual(a.errores, []);
});
test("un segundo encabezado, las firmas y la leyenda no son registros, y un registro incompleto sí", async () => {
  const V = ["", "", "", ""], n = async (...filas) => { const p = await leerPrevia(E, csv(C, ...filas)); return [de(p).length, p.hoja.totales]; };
  assert.deepEqual(await n(["Code", "Region", "Water treatment", "Container"], ...F), [4, 1]); assert.deepEqual(await n(...F, V, ["Elaborado por:", "Ana", "", ""], ["Fecha:", "12/03/2026", "", ""]), [4, 2]);
  const G = [...F, ...F.map((f, i) => [`H-01${i}`, ...f.slice(1)])]; assert.deepEqual(await n(["", "", "antes de beber", "donde guarda"], ...G), [8, 1]); assert.deepEqual(await n(["", "Ladera", "Filtra", ""], ...F), [5, 0]); assert.deepEqual(await n(["", "Ribera", "Hierve", ""], ...F), [5, 0]);
  assert.deepEqual(await n(...F, V, ["Leyenda", "", "", ""], ["1", "Hierve", "", ""]), [4, 2]);
  assert.deepEqual(await n(...F, V, ["", "Ribera", "Hierve", "Con tapa"]), [5, 0]); assert.deepEqual(await n(...F, V, ["HX-05", "Ribera", "", ""]), [5, 0]); assert.deepEqual(await n(...F, ["por asignar", "Ribera", "", ""]), [5, 0]);
});
test("un título encima de la tabla no decide el separador del CSV", () => {
  const l = (t) => leerCsv(new TextEncoder().encode(t))[0].filas;
  for (const s of [",", ";", "\t"]) assert.deepEqual(l(`Registro de hogares, 2026\n\nCódigo${s}Región\nH-001${s}Ribera\nH-002${s}Cumbre\n\n`).slice(2), [["Código", "Región"], ["H-001", "Ribera"], ["H-002", "Cumbre"]]);
  assert.deepEqual(l("Código;Litros\nH-001;12,5\nH-002;13,1"), [["Código", "Litros"], ["H-001", "12,5"], ["H-002", "13,1"]]); assert.deepEqual(l("Código\nH-001"), [["Código"], ["H-001"]]);
});
