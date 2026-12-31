import assert from "node:assert/strict";
import { test } from "node:test";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { periodosEnTexto, MEDICIONES } from "../src/dominio/medicion/estandar.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { unirCopia } from "../src/dominio/medicion/unir.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

test("fecha de la medición: va al informe y al expediente, y se une sin perder la propia", () => {
  const e = { ...E, semilla: "s", periodos: { base: " Marzo de 2026. ", cierre: "", seguimiento: "Junio" } };
  assert.equal(periodosEnTexto(e, MEDICIONES), "Línea base: Marzo de 2026. Seguimiento: Junio."); assert.equal(periodosEnTexto({ periodos: { base: 3 } }, MEDICIONES), ""); assert.equal(periodosEnTexto({}, MEDICIONES), "");
  assert.equal(informe(e, ordenar(e)).fechas, "Línea base: Marzo de 2026."); // el seguimiento todavía no tiene fuentes
  assert.ok(expediente(e, ordenar(e)).some((h) => h.filas.some((f) => f[0] === "Fecha, línea base" && /Marzo de 2026/.test(f[1])))); assert.equal(informe(E, ordenar(E)).fechas, "");
  assert.deepEqual(unirCopia({ ...e, periodos: { base: "A", cierre: "" } }, { ...e, periodos: { base: "B", cierre: "C" } }).cambio.periodos, { base: "A", cierre: "C" });
});
test("pantalla: se escribe en Fuentes, se deshace de una vez y sale junto a la cifra", async () => {
  const a = await abrirApp({ hash: "#fuentes" }), campo = () => a.d.querySelector(".periodo input"); await a.escribir(campo(), "Marzo"); await a.escribir(campo(), "Marzo de 2026"); assert.equal(a.trabajo().estudio.periodos.base, "Marzo de 2026");
  await a.pulsar(/^Resultados/); assert.match(a.texto(".cifra"), /con dato, línea base \(Marzo de 2026\)/); await a.pulsar("Comparación"); assert.match(a.texto("[aria-label='Comparación entre mediciones']"), /Línea base: Marzo de 2026\./); assert.deepEqual(a.errores, []); a.w.close();
});
