// Pregunta abierta en su lugar y con su condición, desde la pantalla hasta la prueba de llenado y el archivo guardado.
import test from "node:test";
import assert from "node:assert/strict";
import { abrirApp } from "./navegador.mjs";

test("pantalla: una pregunta abierta se añade, se ubica, se condiciona y se ve en la prueba de llenado", async () => {
  const a = await abrirApp({ hash: "#estandar-formulario" }), control = () => a.trabajo().estudio?.control ?? a.trabajo().control, abierta = () => a.d.querySelector(".preg--control"), panel = () => a.d.querySelector(".detalle");
  await a.pulsar("Respuesta abierta"); await a.escribir("Pregunta", "¿Por qué no la trata?", abierta());
  await a.pulsar(/^Lugar/, panel()); await a.pulsar(/^Después de Tratamiento del agua/);
  await a.pulsar("Probar"); assert.match(a.texto(".telefono"), /¿Por qué no la trata\?/); await a.pulsar("Armar"); // sin condición se pide siempre
  await a.pulsar(/^Condición de/, panel()); await a.pulsar(/^Según Tratamiento del agua/); assert.match(a.texto(".preg--control .preg__falla"), /Falta la respuesta/);
  await a.pulsar(/^Respuesta de Tratamiento/, panel()); a.campo("No trata", a.d.querySelector(".globo")).click(); await a.espera(); await a.pulsar("Listo");
  assert.match(a.texto(".preg--control .preg__condicion"), /Solo si Tratamiento del agua es No trata/); assert.equal(a.d.querySelector(".preg--control .preg__falla"), null);
  await a.pulsar("Probar"); assert.doesNotMatch(a.texto(".telefono"), /¿Por qué no la trata\?/);
  const radio = [...a.d.querySelectorAll(".telefono label")].find((x) => x.textContent.trim() === "No trata"); radio.querySelector("input").click(); await a.espera(); assert.match(a.texto(".telefono"), /No trata¿Por qué no la trata\?/); await a.pulsar("Armar");
  await a.pulsar(/^Lugar/, panel()); await a.pulsar(/^Después de Región/); assert.match(a.texto(".preg--control .preg__falla"), /va después/);
  await a.espera(400); const [c] = JSON.parse(JSON.stringify(control())); assert.deepEqual([c.al, c.de, c.si.vals.length], ["tras", "h_region", 1]); assert.deepEqual(a.errores, []);
});
