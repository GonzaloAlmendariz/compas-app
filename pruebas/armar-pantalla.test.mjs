// El constructor de formularios en la app: una encuesta desde cero, sin tocar los indicadores.
import assert from "node:assert/strict";
import { test } from "node:test";
import { abrirApp } from "./navegador.mjs";

const abrir = async () => { const a = await abrirApp({ hash: "#estudios-nuevo" }); await a.pulsar("Crear estudio", a.d.querySelector("dialog")); const e = () => a.trabajo().estudio, tecla = async (key, mas = {}) => { a.d.activeElement.dispatchEvent(new a.w.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...mas })); await a.espera(); }; return { a, e, tecla }; };
const pieza = (a, t) => a.pulsar([...a.d.querySelectorAll(".tipos .pieza")].find((b) => b.querySelector("span").firstChild.textContent === t));

test("armar: una encuesta se escribe con el teclado y queda lista para descargar", async () => {
  const { a, e, tecla } = await abrir(); assert.match(a.texto(".planilla"), /Escribe la primera pregunta/);
  await pieza(a, "Una opción"); assert.match(a.texto(".pie"), /Pregunta añadida/); assert.equal(a.d.querySelector(".emergente"), null); // el aviso no tapa lo nuevo
  assert.equal(a.d.activeElement.getAttribute("aria-label"), "Pregunta"); await a.escribir(a.d.activeElement, "¿En qué sede fue?");
  await tecla("Enter"); await a.escribir(a.d.activeElement, "Centro"); await tecla("Enter"); await a.escribir(a.d.activeElement, "Norte"); await tecla("Enter"); await a.escribir(a.d.activeElement, "Sur"); await tecla("Enter"); assert.equal(e().variables[2].opciones.length, 4);
  await tecla("Enter"); assert.equal(e().variables[2].opciones.length, 3); assert.match(a.d.activeElement.textContent, /Añadir pregunta/); // otro Enter en la vacía termina la lista
  await pieza(a, "Escala"); await a.escribir(a.d.activeElement, "¿Qué tan satisfecho quedó?"); await a.pulsar("Cerrar los ajustes");
  assert.deepEqual(e().variables.slice(2).map((v) => [v.id, v.obligatoria, v.opciones.length]), [["sede", true, 3], ["satisfecho_quedo", true, 5]]); // la opción en blanco se fue y las columnas tienen nombre
  assert.equal(a.boton("Publicar").disabled, false); await a.pulsar("XLSForm"); assert.equal(a.boton("Descargar XLSForm").disabled, false); assert.deepEqual(e().indicadores, []); assert.deepEqual(a.errores, []); a.w.close();
});
test("armar: el texto sugiere el tipo, y un cuadro cambia sus respuestas en todas las filas", async () => {
  const { a, e, tecla } = await abrir(); await pieza(a, "Una opción"); await a.escribir(a.d.activeElement, "¿Cuántos hijos tiene?"); await a.pulsar("Cambiar a Número"); assert.equal(e().variables[2].clase, "entero");
  await pieza(a, "Cuadro"); const filas = () => [...a.d.querySelectorAll(".cuadro__fila textarea")]; filas()[0].focus(); await a.espera(); await a.escribir(filas()[0], "El trato"); await tecla("Enter"); await a.escribir(a.d.activeElement, "El local"); assert.equal(filas()[1].value, "El local");
  await a.pulsar(/^Escala: /); await a.pulsar(/^Calidad/); await a.pulsar("Cerrar los ajustes"); const c = e().variables.filter((v) => v.seccion); assert.deepEqual(c.map((v) => [v.pregunta, v.opciones[0].rotulo]), [["El trato", "Muy malo"], ["El local", "Muy malo"]]);
  await a.pulsar("Deshacer"); assert.equal(e().variables.filter((v) => v.seccion)[0].opciones[0].rotulo, "Muy insatisfecho"); assert.deepEqual(a.errores, []); a.w.close();
});
test("armar: se añade en medio, y la prueba avisa de las obligatorias sin contestar", async () => {
  const { a, e } = await abrir(); await pieza(a, "Sí o no"); await a.escribir(a.d.activeElement, "¿Vino antes?"); await pieza(a, "Fecha"); await a.escribir(a.d.activeElement, "¿Qué día vino?"); await a.pulsar("Cerrar los ajustes");
  await a.pulsar(/^Añadir después de ¿Vino antes/); await a.pulsar([...a.d.querySelectorAll(".globo .pieza")].find((b) => /^Estrellas/.test(b.textContent))); await a.escribir(a.d.activeElement, "¿Cuántas estrellas?");
  assert.deepEqual(e().variables.slice(2).map((v) => v.pregunta), ["¿Vino antes?", "¿Cuántas estrellas?", "¿Qué día vino?"]);
  await a.pulsar("Probar"); await a.pulsar("Revisar obligatorias"); assert.match(a.texto(".llenado__fin"), /faltan 3 respuestas obligatorias/); await a.pulsar("Llenar al azar"); assert.match(a.texto(".llenado__fin"), /están contestadas/); assert.deepEqual(a.errores, []); a.w.close();
});
test("armar: una lista pegada en un cuadro vacío conserva todas sus filas", async () => {
  const { a, e } = await abrir(); await pieza(a, "Cuadro"); const f = a.d.querySelector(".cuadro__fila textarea"); f.focus(); await a.espera(); const p = new a.w.Event("paste", { bubbles: true, cancelable: true }); p.clipboardData = { getData: () => "1. El trato\n2. El local\n3. El horario" }; f.dispatchEvent(p); await a.espera(40); await a.pulsar("Cerrar los ajustes");
  assert.deepEqual(e().variables.filter((v) => v.seccion).map((v) => v.pregunta), ["El trato", "El local", "El horario"]); assert.deepEqual(a.errores, []); a.w.close();
});
test("armar: un cálculo puesto en la sección de un cuadro no es una de sus filas", async () => {
  const { a, tecla } = await abrir(); await pieza(a, "Cuadro"); const filas = () => [...a.d.querySelectorAll(".cuadro__fila textarea")]; filas()[0].focus(); await a.espera(); await a.escribir(filas()[0], "El trato"); await tecla("Enter"); await a.escribir(a.d.activeElement, "El local"); await a.pulsar("Cerrar los ajustes");
  const t = a.trabajo(), x = t.estudio, k = x.variables.findIndex((v) => v.seccion), s = x.variables[k].seccion; x.variables.splice(k, 0, { id: "doble", clase: "calculada", nombre: "Doble", pregunta: "", seccion: s, a: "veces", op: "por", b: 2, conserva: true }, { id: "veces", clase: "entero", nombre: "Veces", pregunta: "¿Cuántas veces vino?", minimo: 0, maximo: 9, conserva: true }); a.w.close();
  const b = await abrirApp({ hash: "#estandar-formulario", guardado: JSON.stringify(t), ejemplo: "" }); assert.equal(b.d.querySelectorAll(".cuadro__fila").length, 2); assert.match(b.texto(".cuadro"), /Doble/); assert.ok(b.trabajo().estudio.variables.some((v) => v.id === "doble")); assert.deepEqual(b.errores, []); b.w.close();
});
test("armar: la prueba cuenta los datos de control obligatorios, y aparte los que toma el teléfono", async () => {
  const { a, e } = await abrir(); await pieza(a, "Sí o no"); await a.escribir(a.d.activeElement, "¿Vino antes?"); await pieza(a, "Respuesta abierta"); await a.escribir(a.d.activeElement, "¿Qué cambiaría?"); await a.pulsar([...a.d.querySelectorAll(".preg--abierta .preg__pie input")][0]); assert.equal(e().control[0].obligatorio, true); await a.pulsar("Cerrar los ajustes");
  await a.pulsar("Probar"); await a.pulsar("Revisar obligatorias"); assert.match(a.texto(".llenado__fin"), /faltan 2 respuestas obligatorias.*¿Qué cambiaría\?/s); assert.equal(a.d.querySelectorAll(".telefono__falta").length, 2);
  await a.pulsar("Llenar al azar"); assert.match(a.texto(".llenado__fin"), /Las obligatorias están contestadas/); assert.deepEqual(a.errores, []); a.w.close();
});
test("armar: un control propuesto se añade desde la pregunta o se omite, y la prueba muestra su mensaje", async () => {
  const { a, e } = await abrir(), propone = () => [...a.d.querySelectorAll(".propone li")].map((l) => l.querySelector("b").textContent); await pieza(a, "Número"); await a.escribir(a.d.activeElement, "¿Cuántos días a la semana cocina?");
  assert.deepEqual(propone(), ["Admitir de 0 a 7"]); assert.equal(e().variables.at(-1).maximo, 100); // nada se aplica solo
  await a.pulsar("Añadir: Admitir de 0 a 7"); assert.deepEqual([e().variables.at(-1).minimo, e().variables.at(-1).maximo, propone()], [0, 7, []]);
  await pieza(a, "Número"); await a.escribir(a.d.activeElement, "¿Cuántas horas al día cocina?"); await a.pulsar("Omitir: Admitir de 0 a 24"); assert.deepEqual([e().variables.at(-1).maximo, propone()], [100, []]);
  await a.pulsar("Cerrar los ajustes"); await a.pulsar(/^Mostrar 1 omitido/); assert.deepEqual(propone(), ["Admitir de 0 a 24"]);
  await a.pulsar("Probar"); const campo = a.d.querySelector('.telefono input[aria-label="¿Cuántos días a la semana cocina?"]'); await a.escribir(campo, "9"); assert.match(a.texto(".telefono"), /Escribe un número entero de 0 a 7\./);
  await a.pulsar("Revisar obligatorias"); assert.match(a.texto(".telefono"), /Responde esta pregunta para seguir\./); assert.deepEqual(a.errores, []); a.w.close();
});
