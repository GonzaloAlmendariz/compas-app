import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { JSDOM } from "jsdom";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { alCargar, conTabla, leerPrevia, porMirar } from "../src/modulos/medicion/previa.js";
import { abrirApp } from "./navegador.mjs";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;

const E = { ...ESTUDIO_EJEMPLO, fuentes: [], valores: {}, repetidos: {}, mantenidos: {}, pedidos: [], fijada: null }, C = ["Código", "Región", "Tratamiento del agua", "Recipiente"];
const F = [["H-001", "Ribera", "Hierve", "Con tapa"], ["H-002", "Ribera", "Clora", "Sin tapa"], ["H-003", "Cumbre", "Clora", "Con tapa"], ["H-004", "Cumbre", "Hierve", "Sin tapa"]];
/** Un libro con la fila n oculta en cada hoja, como la deja un filtro de Excel. */
const libro = (n, ...hojas) => { const z = unzipSync(escribirXlsx(hojas.map((filas, i) => ({ nombre: `Hoja${i + 1}`, filas })))); for (const k of Object.keys(z).filter((x) => x.startsWith("xl/worksheets/sheet"))) z[k] = strToU8(strFromU8(z[k]).replace(`<row r="${n}"`, `<row r="${n}" hidden="1"`)); return new File([zipSync(z)], "cierre.xlsx"); };
const de = (p) => alCargar(E, p, "2026-03-01").f.filas.map((f) => f.h_codigo).join(" ");

test("las filas ocultas se cargan con aviso y se pueden omitir", async () => {
  const p = await leerPrevia(E, libro(3, [C, ...F])); assert.equal(p.ocultas, 1); assert.equal(porMirar(E, p), "1 fila está oculta en el archivo"); assert.equal(de(p), "H-001 H-002 H-003 H-004");
  assert.equal(de(conTabla(E, { ...p, sinOcultas: true }, p.iHoja, p.fila)), "H-001 H-003 H-004");
  const s = await leerPrevia(E, libro(2, F)); assert.equal(de(conTabla(E, { ...s, sinOcultas: true }, s.iHoja, s.fila)), "H-001 H-003 H-004"); // sin encabezados, la fila añadida no corre la cuenta
  assert.equal((await leerPrevia(E, libro(1, [["Título"], C, ...F]))).ocultas, 0); // un título oculto no importa
  assert.equal((await leerPrevia(E, libro(3, [C, ...F.slice(0, 2)], [C, ...F.slice(2)]))).ocultas, 2);
});
test("en Fuentes se ve la casilla de las filas ocultas y al marcarla baja la cuenta", async () => {
  const a = await abrirApp({ hash: "#fuentes" }), d = a.w?.document ?? a.document, entrada = d.querySelector('input[type="file"]');
  Object.defineProperty(entrada, "files", { value: [libro(3, [C, ...F])], configurable: true }); entrada.dispatchEvent(new d.defaultView.Event("change", { bubbles: true })); await a.espera(300);
  assert.match(a.texto(), /4 registros\./); const c = [...d.querySelectorAll(".previa .casilla")].find((x) => /Omitir 1 fila oculta/.test(x.textContent)); c.querySelector("input").click(); await a.espera(50);
  assert.match(a.texto(), /3 registros\./); assert.deepEqual(a.errores, []);
});
