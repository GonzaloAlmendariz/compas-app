import assert from "node:assert/strict";
import { test } from "node:test";
import { columnaDePesos } from "../src/datos/fuentes.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { abrirApp } from "./navegador.mjs";

const hoja = (h, v) => ({ filas: [["Código", h], ...v.map((x, i) => [`H-${i}`, x])] });
test("pesos de muestreo: se reconocen por el encabezado y por sus valores", () => {
  for (const h of ["Factor de expansión", "FACTOR_EXPANSION", "fexp", "Factor07", "Ponderador", "peso muestral", "Sampling weight", "factor"]) assert.equal(columnaDePesos(hoja(h, [120.5, "98,2", 301])), h, h);
  for (const h of ["Peso del niño (kg)", "Peso", "Factor de riesgo", "Personas", ""]) assert.equal(columnaDePesos(hoja(h, [12, 13, 14])), "", h);
  assert.equal(columnaDePesos(hoja("Ponderador", [1, 1, 1])), ""); assert.equal(columnaDePesos(hoja("Ponderador", ["alto", "bajo"])), ""); assert.equal(columnaDePesos({ filas: [] }), "");
});
test("pantalla: el aviso sale al cargar, queda en la fuente y pasa al informe", async () => {
  const a = await abrirApp({ hash: "#fuentes" }), csv = (t) => new TextEncoder().encode(t);
  await a.archivo("Archivo de una fuente", "encuesta cierre.csv", csv("Código;Región;Tratamiento del agua;Factor de expansión\nH-801;Ribera;Hierve;120,5\nH-802;Ribera;Clora;98\n"));
  assert.match(a.texto(".previa .aviso"), /"Factor de expansión" parece tener pesos de muestreo y Compás no los usa/); await a.pulsar(/^Cargar en cierre/);
  const e = a.trabajo().estudio, f = e.fuentes.at(-1); assert.equal(f.pesos, "Factor de expansión"); assert.ok(f.filas.every((x) => !Object.values(x).includes("120,5"))); assert.match(a.texto(`article[aria-label="${f.nombre}"]`), /Trae pesos de muestreo/);
  assert.match(JSON.stringify(informe(e, ordenar(e))), /trae pesos de muestreo en la columna/); assert.deepEqual(a.errores, []); a.w.close();
});
