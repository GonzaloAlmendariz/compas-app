// El constructor de formularios en la app: una encuesta desde cero, sin tocar los indicadores.
import assert from "node:assert/strict";
import { test } from "node:test";
import { abrirApp } from "./navegador.mjs";

const abrir = async () => { const a = await abrirApp({ hash: "#inicio" }); await a.pulsar("Crear estudio"); const e = () => a.trabajo().estudio, tecla = async (key, mas = {}) => { a.d.activeElement.dispatchEvent(new a.w.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...mas })); await a.espera(); }; return { a, e, tecla }; };
const pieza = (a, t) => a.pulsar([...a.d.querySelectorAll(".tipos .pieza")].find((b) => b.querySelector("span").firstChild.textContent === t));

test("armar: una encuesta se escribe con el teclado y queda lista para descargar", async () => {
  const { a, e, tecla } = await abrir(); assert.match(a.texto(".planilla"), /Sin preguntas todavía/);
  await pieza(a, "Una opción"); assert.equal(a.d.activeElement.getAttribute("aria-label"), "Pregunta"); await a.escribir(a.d.activeElement, "¿En qué sede fue?");
  await tecla("Enter"); await a.escribir(a.d.activeElement, "Centro"); await tecla("Enter"); await a.escribir(a.d.activeElement, "Norte"); await tecla("Enter"); await a.escribir(a.d.activeElement, "Sur"); await tecla("Enter"); assert.equal(e().variables[1].opciones.length, 4);
  await pieza(a, "Escala"); await a.escribir(a.d.activeElement, "¿Qué tan satisfecho quedó?"); await a.pulsar("Cerrar los ajustes");
  assert.deepEqual(e().variables.slice(1).map((v) => [v.id, v.obligatoria, v.opciones.length]), [["sede", true, 3], ["satisfecho_quedo", true, 5]]); // la opción en blanco se fue y las columnas tienen nombre
  assert.equal(a.boton("Descargar XLSForm").disabled, false); assert.deepEqual(e().indicadores, []); assert.deepEqual(a.errores, []); a.w.close();
});
test("armar: el texto sugiere el tipo, y un cuadro cambia sus respuestas en todas las filas", async () => {
  const { a, e, tecla } = await abrir(); await pieza(a, "Una opción"); await a.escribir(a.d.activeElement, "¿Cuántos hijos tiene?"); await a.pulsar("Cambiar a Número"); assert.equal(e().variables[1].clase, "entero");
  await pieza(a, "Cuadro"); const filas = () => [...a.d.querySelectorAll(".cuadro__fila textarea")]; filas()[0].focus(); await a.espera(); await a.escribir(filas()[0], "El trato"); await tecla("Enter"); await a.escribir(a.d.activeElement, "El local"); assert.equal(filas()[1].value, "El local");
  await a.pulsar(/^Escala: /); await a.pulsar(/^Calidad/); await a.pulsar("Cerrar los ajustes"); const c = e().variables.filter((v) => v.seccion); assert.deepEqual(c.map((v) => [v.pregunta, v.opciones[0].rotulo]), [["El trato", "Muy malo"], ["El local", "Muy malo"]]);
  await a.pulsar("Deshacer"); assert.equal(e().variables.filter((v) => v.seccion)[0].opciones[0].rotulo, "Muy insatisfecho"); assert.deepEqual(a.errores, []); a.w.close();
});
test("armar: se añade en medio, y la prueba avisa de las obligatorias sin contestar", async () => {
  const { a, e } = await abrir(); await pieza(a, "Sí o no"); await a.escribir(a.d.activeElement, "¿Vino antes?"); await pieza(a, "Fecha"); await a.escribir(a.d.activeElement, "¿Qué día vino?"); await a.pulsar("Cerrar los ajustes");
  await a.pulsar(/^Añadir después de ¿Vino antes/); await a.pulsar([...a.d.querySelectorAll(".globo .pieza")].find((b) => /^Estrellas/.test(b.textContent))); await a.escribir(a.d.activeElement, "¿Cuántas estrellas?");
  assert.deepEqual(e().variables.slice(1).map((v) => v.pregunta), ["¿Vino antes?", "¿Cuántas estrellas?", "¿Qué día vino?"]);
  await a.pulsar("Probar"); await a.pulsar("Revisar obligatorias"); assert.match(a.texto(".llenado__fin"), /faltan 3 respuestas obligatorias/); await a.pulsar("Llenar al azar"); assert.match(a.texto(".llenado__fin"), /están contestadas/); assert.deepEqual(a.errores, []); a.w.close();
});
