import assert from "node:assert/strict";
import { test } from "node:test";
import { porRellenar } from "../src/datos/rellenar.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { alCargar, conTabla, leerPrevia, porMirar } from "../src/modulos/medicion/previa.js";
import { abrirApp } from "./navegador.mjs";

const E = { ...ESTUDIO_EJEMPLO, fuentes: [], valores: {}, repetidos: {}, mantenidos: {}, pedidos: [], fijada: null };
const T = [["Región", "Código", "Tratamiento del agua", "Recipiente"], ["Ribera", "H-001", "Hierve", "Con tapa"], ["", "H-002", "", "Sin tapa"], ["TOTAL", "2", "", ""], ["Cumbre", "H-003", "Clora", "Con tapa"], ["", "H-004", "Hierve", ""], ["Fuente: visita de campo", "", "", ""]];
const csv = (...filas) => new File([filas.map((f) => f.join(";")).join("\n")], "ribera cierre.csv"), de = (p) => alCargar(E, p, "2026-03-01").f.filas.map((f) => [f.h_codigo, f.h_region, f.h_tratamiento]);

test("la región escrita solo al inicio de cada grupo vale para las filas siguientes, y las respuestas en blanco siguen en blanco", async () => {
  const p = await leerPrevia(E, csv(...T)); assert.deepEqual(p.rellenas, ["Región"]); assert.match(porMirar(E, p), /primera fila de cada grupo/);
  assert.deepEqual(de(p), [["H-001", "Ribera", "Hierve"], ["H-002", "Ribera", ""], ["H-003", "Cumbre", "Clora"], ["H-004", "Cumbre", "Hierve"]]);
  assert.deepEqual(de(conTabla(E, { ...p, sinRellenar: true }, p.iHoja, p.fila)).map((f) => f[1]), ["Ribera", "", "Cumbre", ""]);
});
test("no se repite una respuesta, una región que falta de vez en cuando ni una que vuelve a aparecer", () => {
  const n = (...filas) => porRellenar(E, { filas: [T[0], ...filas] }, 0).length;
  assert.equal(n(["Ribera", "H-001", "Hierve", "Con tapa"], ["Ribera", "H-002", "", "Sin tapa"], ["", "H-003", "", "Sin tapa"], ["Cumbre", "H-004", "Clora", "x"]), 0);
  assert.equal(n(["Ribera", "H-001", "Hierve", "x"], ["Ribera", "H-002", "", "y"], ["Cumbre", "H-003", "Clora", "z"], ["Cumbre", "H-004", "", "w"]), 0);
  assert.equal(n(["", "H-001", "Hierve", "x"], ["Ribera", "H-002", "", "y"], ["Cumbre", "H-003", "Clora", "z"], ["", "H-004", "", "w"]), 0); assert.equal(n(), 0);
  const de = (extra) => porRellenar(E, { filas: [[...T[0], extra], ["Ribera", "H-001", "Hierve", "x", "a1"], ["", "H-002", "", "y", "a2"], ["Cumbre", "H-003", "Clora", "z", "a3"], ["", "H-004", "", "w", "a4"]] }, 0).length;
  assert.equal(de("Nota"), 1); assert.equal(de("_uuid"), 0); // en un envío de Kobo, un blanco es una pregunta sin responder
});
test("en Fuentes se ve la casilla y se puede quitar", async () => {
  const a = await abrirApp({ hash: "#fuentes" }), entrada = a.document?.querySelector('input[type="file"]') ?? a.w.document.querySelector('input[type="file"]');
  Object.defineProperty(entrada, "files", { value: [csv(...T)], configurable: true }); entrada.dispatchEvent(new entrada.ownerDocument.defaultView.Event("change", { bubbles: true })); await a.espera(300);
  assert.match(a.texto(), /Repetir "Región" en las filas en blanco de su grupo/); assert.deepEqual(a.errores, []);
});
