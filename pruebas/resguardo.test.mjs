import assert from "node:assert/strict";
import { test } from "node:test";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const con = (c) => JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: { ...ESTUDIO_EJEMPLO, semilla: "q", nombre: "Pozos", ejemplo: false, ...c } });
test("si una pantalla falla, las demás siguen y se puede guardar una copia", async () => {
  const a = await abrirApp({ hash: "#indicador", guardado: con({ notas: {} }) }); assert.equal(a.texto("h1"), "No se pudo mostrar esta pantalla");
  await a.pulsar("Guardar una copia"); assert.match(a.descargas.at(-1).nombre, /^estudio-pozos-.+\.json$/);
  await a.pulsar("Ir a Inicio"); await a.espera(50); assert.equal(a.texto("h1"), "Inicio"); a.w.close();
});
test("si falla toda la app, el estudio se conserva y se puede abrir otro", async () => {
  const a = await abrirApp({ hash: "#fuentes", guardado: con({ padron: [null] }) }); assert.equal(a.texto("h1"), "No se pudo mostrar esta pantalla"); assert.equal(a.d.querySelector("nav"), null);
  await a.pulsar("Abrir el estudio de ejemplo"); await a.espera(50); assert.equal(a.texto("h1"), "Inicio"); await a.pulsar(/^Cambiar de estudio/); assert.match(a.texto("main"), /Pozos/); a.w.close();
});
