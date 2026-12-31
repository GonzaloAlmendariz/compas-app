// Informes con más de cuatro mediciones: qué va en la tabla de resumen y cómo se juntan los avisos repetidos.
import assert from "node:assert/strict";
import { test } from "node:test";
import { filasDeSeguimiento, notaDeOmitidas } from "../src/datos/docx.js";
import { laminasDe } from "../src/datos/pptx.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";

const con = (...ids) => { const e = { ...E, fuentes: [...E.fuentes, ...ids.flatMap((m) => E.fuentes.filter((f) => f.medicion === "base").map((f) => ({ ...f, id: `${f.id}_${m}`, medicion: m })))] }; return informe(e, ordenar(e), "2026-12-31"); };
test("seis mediciones: la tabla lleva la primera y las dos últimas, y dice dónde están las demás", () => {
  const M = con("seguimiento", "seguimiento2", "seguimiento3", "seguimiento4"); assert.deepEqual(filasDeSeguimiento(M)[0].slice(1, 4), ["Línea base", "Seguimiento 4", "Cierre"]);
  assert.equal(notaDeOmitidas(M), "La tabla lleva la primera medición y las dos últimas. Seguimiento, Seguimiento 2 y Seguimiento 3 están en la evolución de cada indicador."); assert.equal(M.mediciones.length, 6);
  assert.deepEqual(M.limitaciones.filter((t) => /padrón/.test(t)), ["No se recibieron todos los casos del padrón, que tiene 20 hogares: 17 en la línea base, 17 en el seguimiento, 17 en el seguimiento 2, 17 en el seguimiento 3, 17 en el seguimiento 4 y 19 en el cierre."]); assert.ok(laminasDe(M, "2026-12-31").length > 5);
});
test("cuatro mediciones: caben todas y no hay nota", () => {
  const M = con("seguimiento", "seguimiento2"); assert.equal(filasDeSeguimiento(M)[0].length, 7); assert.equal(notaDeOmitidas(M), "");
});
