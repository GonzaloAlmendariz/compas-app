// Indicadores modelo: cada uno queda completo, se puede descargar y no repite variables que ya están.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cuenta, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { MODELOS, conModelo } from "../src/dominio/medicion/modelos.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { ESTUDIO_EJEMPLO, estudioInicial } from "../src/ejemplo/estudio.js";

const vacio = () => ({ ...estudioInicial("x"), nombre: "Prueba", uno: "hogar", varios: "hogares", indicadores: [] });
test("modelos: cada uno queda sin errores y con su cuenta en palabras", () => {
  for (const m of MODELOS) { const r = conModelo(vacio(), m.id), e = { ...vacio(), ...r.cambio }; assert.deepEqual(validarEstandar(e), [], m.id); assert.ok(cuenta(e, e.indicadores[0]), m.id); assert.equal(e.variables.length, r.nuevas + 1); assert.ok(xlsform(e, "1")[0].filas.length > 1 + r.nuevas); }
});
test("modelos: el mismo dos veces usa las variables que ya están; con otra pregunta, crea una propia", () => {
  const uno = { ...vacio(), ...conModelo(vacio(), "condicion").cambio }, r = conModelo(uno, "condicion"); assert.deepEqual([r.nuevas, r.cambio.variables.length, r.cambio.indicadores.length], [0, 2, 2]);
  const otra = { ...uno, variables: uno.variables.map((v) => (v.id === "satisfaccion" ? { ...v, pregunta: "¿Le gustó?" } : v)) }, x = conModelo(otra, "condicion"); assert.deepEqual([x.nuevas, x.cambio.indicadores[1].cond[0].v], [1, "satisfaccion_2"]);
  const h = conModelo(ESTUDIO_EJEMPLO, "integrantes"); assert.deepEqual([h.nuevas, h.cambio.repeticiones[0].veces, h.cambio.variables.at(-1).maximo], [2, "h_integrantes", 20]); // el ejemplo ya pregunta cuántas personas viven en el hogar
  const ya = { ...vacio(), ...conModelo(vacio(), "indice").cambio }, mio = { ...ya, variables: ya.variables.filter((v) => v.id !== "indice_vivienda").map((v) => (v.id === "luz" ? { ...v, id: "h_luz" } : v)), indicadores: [] }, y = conModelo(mio, "indice"); assert.deepEqual([y.nuevas, y.cambio.variables.at(-1).pesos.h_luz], [1, 20]); // el peso sigue a la pregunta que ya estaba
  let e = vacio(); for (const m of MODELOS) e = { ...e, ...conModelo(e, m.id).cambio }; assert.deepEqual(validarEstandar(e), []); assert.equal(new Set(e.indicadores.map((i) => i.id)).size, MODELOS.length);
});
