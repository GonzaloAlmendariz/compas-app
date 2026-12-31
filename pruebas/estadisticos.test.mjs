// Los archivos de pruebas/archivos se escribieron con pandas y pyreadstat, no con Compás. esperado.json es lo que se les dio a escribir. Datos inventados.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { interpretar, leerArchivo } from "../src/datos/kobo.js";
import { criteriosDe } from "../src/dominio/ficha.js";
import { FICHA_EJEMPLO } from "../src/ejemplo/ficha.js";
import { abrirApp } from "./navegador.mjs";

const CARPETA = new URL("./archivos/", import.meta.url), bytes = (f) => new Uint8Array(readFileSync(new URL(f, CARPETA))), ESPERADO = JSON.parse(readFileSync(new URL("esperado.json", CARPETA))), archivos = readdirSync(CARPETA).filter((f) => !f.endsWith(".json"));
const DE_PANDAS = new Set(["stata-10.dta", "stata-14.dta", "stata-15.dta"]); // sin etiquetas de valores numéricos: trata y personas quedan como número

test("SPSS y Stata: cada valor vuelve igual, con su etiqueta, su fecha y sus tildes", () => {
  assert.equal(archivos.length, 7);
  for (const f of archivos) {
    const hojas = leerArchivo(f, bytes(f)), { filas } = hojas.at(-1); assert.equal(filas.length, ESPERADO.length + 1, f); assert.deepEqual(filas[0].slice(0, 7), ["codigo", "trata", "personas", "litros", "region_del_hogar_larga", "nota", "fecha"], f);
    for (const [i, r] of ESPERADO.entries()) for (const [j, x] of r.entries()) {
      if (j === 5 && /-1[02]\./.test(f)) { assert.ok(x.startsWith(filas[i + 1][j]), f); continue; } // Stata 12 y anteriores no guardaban textos largos
      if (DE_PANDAS.has(f) && (j === 1 || j === 2)) continue;
      assert.equal(filas[i + 1][j], x, `${f}, fila ${i + 1}, columna ${j}`);
    }
  }
  const [rotulos] = leerArchivo("encuesta.sav", bytes("encuesta.sav")); assert.deepEqual(rotulos.filas[0].slice(0, 4), ["Código del hogar", "¿Qué hacen con el agua antes de beberla?", "Personas en el hogar", "litros"]);
  assert.deepEqual(leerArchivo("x.dta", bytes("stata-14.dta")).at(-1).filas[3].slice(-3), ["No", 2, 2]); // categoría de texto y enteros cortos
});
test("SPSS y Stata: un archivo cortado o de otro formato lo dice", () => {
  for (const f of archivos) for (const parte of [0.3, 0.8]) assert.throws(() => leerArchivo(f, bytes(f).slice(0, Math.floor(bytes(f).length * parte))), /dañado|no tiene el formato|versión/, `${f} ${parte}`);
  assert.throws(() => leerArchivo("hoja.dta", new TextEncoder().encode("a,b\n1,2")), /no tiene el formato de Stata/); assert.throws(() => leerArchivo("hoja.sav", new Uint8Array(20)), /no tiene el formato de SPSS/);
});
test("pantalla: un .sav se empareja por las etiquetas de sus variables", async () => {
  const a = await abrirApp({ hash: "#fuentes" }); await a.archivo("Archivo de una fuente", "seguimiento.sav", bytes("encuesta.sav"));
  const previa = a.d.querySelector(".previa"); assert.ok(previa, a.texto("[role=alert]")); assert.match(a.campo("Hoja").selectedOptions[0].textContent, /^Etiquetas de las variables/);
  const c = a.campo("Columna de Tratamiento del agua"); assert.equal(c.selectedOptions[0].textContent.trim(), "¿Qué hacen con el agua antes de beberla?"); assert.match(a.campo("Columna de Código").selectedOptions[0].textContent, /Código del hogar/);
  await a.pulsar(/^Cargar en seguimiento/); const f = a.trabajo().estudio.fuentes.at(-1); assert.equal(f.filas.length, 8); assert.equal(f.filas[1].h_tratamiento, "Clora"); assert.deepEqual(a.errores, []); a.w.close();
});
test("evaluación con ficha: las dos hojas de un .sav son los mismos datos y no se avisa la que no se usa", () => {
  const k = criteriosDe(FICHA_EJEMPLO)[0].columna, F = JSON.parse(JSON.stringify({ ...FICHA_EJEMPLO, campos: { ...FICHA_EJEMPLO.campos, codigo: "codigo" } }).replaceAll(`"columna":"${k}"`, '"columna":"trata"'));
  const r = interpretar(F, leerArchivo("encuesta.sav", bytes("encuesta.sav"))); assert.equal(r.registros.length, 8); assert.deepEqual(r.otrasHojas, []);
});
