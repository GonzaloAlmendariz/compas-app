// La portada y la guía, desde la primera vez que se abre la app.
import assert from "node:assert/strict";
import { test } from "node:test";
import { abrirApp } from "./navegador.mjs";

const guia = async () => { const a = await abrirApp({ hash: "", ejemplo: null }); await a.pulsar("Crear estudio"); return a; };
test("comienzo: sin nada guardado abre la portada, y con un estudio abre Inicio", async () => {
  const a = await abrirApp({ hash: "", ejemplo: null }); assert.equal(a.texto("h1"), "Comenzar un estudio"); assert.equal(a.w.location.hash, "#estudios"); assert.equal(a.d.querySelector(".lateral"), null); assert.equal(a.d.querySelector(".volver"), null);
  await a.pulsar("Abrir el ejemplo Agua en seis regiones"); assert.equal(a.texto("h1"), "Inicio"); assert.match(a.texto(".cabecera"), /Agua en seis regiones.*Datos de ejemplo/);
  const guardado = a.w.localStorage.getItem("compas.trabajo"); assert.deepEqual(a.errores, []); a.w.close();
  const b = await abrirApp({ hash: "", ejemplo: null, guardado }); assert.equal(b.texto("h1"), "Inicio"); await b.pulsar(/^Cambiar de estudio/); assert.equal(b.texto("h1"), "Estudios"); await b.pulsar(/^Volver a Agua/); assert.equal(b.texto("h1"), "Inicio"); assert.deepEqual(b.errores, []); b.w.close();
});
test("comienzo: la guía da una cifra de prueba y crea el estudio sin esos registros", async () => {
  const a = await guia(); assert.equal(a.boton("Crear estudio").disabled, true); assert.match(a.texto(".motivo"), /Falta decir qué se registra/);
  await a.escribir("Registro, en singular", "taller"); assert.equal(a.campo("En plural").value, "talleres");
  a.d.querySelectorAll("[name=guia-cuenta]")[1].click(); await a.espera(); await a.escribir("Pregunta", "¿Se entregó la lista firmada?");
  for (const k of [0, 1, 0]) { a.d.querySelectorAll(".prueba input[type=radio]")[k].click(); await a.espera(); await a.pulsar("Registrar taller"); }
  assert.match(a.texto(".prueba__cifra"), /66\.7 % ?2 de 3 talleres/);
  await a.pulsar("Crear estudio"); const e = a.trabajo().estudio; assert.equal(e.fuentes.length, 0); assert.deepEqual([e.varios, e.continuo, e.ejemplo], ["talleres", true, false]); assert.equal(e.indicadores[0].cond[0].vals[0], "si");
  assert.equal(a.texto("h1"), "Inicio"); assert.match(a.texto("[aria-label='Pasos siguientes']"), /2 preguntas/); assert.doesNotMatch(a.texto("main"), /Todavía no hay fuentes/);
  await a.pulsar("Descargar formulario"); assert.match(a.descargas.at(-1).nombre, /^formulario-.*\.xlsx$/); assert.deepEqual(a.errores, []); a.w.close();
});
test("comienzo: un archivo que no se puede leer no crea un estudio", async () => {
  const a = await abrirApp({ hash: "", ejemplo: null }); await a.archivo("Hoja para el estándar", "vacio.csv", new TextEncoder().encode("")); assert.match(a.texto("[role=alert]"), /vacio\.csv/); assert.equal(a.w.localStorage.getItem("compas.trabajo"), null); a.w.close();
});
test("comienzo: la prueba rechaza lo mismo que el formulario, como un decimal en un número entero", async () => {
  const a = await guia(); await a.escribir("Registro, en singular", "taller"); a.d.querySelectorAll("[name=guia-cuenta]")[2].click(); await a.espera(); await a.escribir("Pregunta", "¿Cuántas personas asistieron?");
  const caja = a.d.querySelector(".prueba"), poner = (n) => a.escribir("¿Cuántas personas asistieron?", n, caja);
  await poner("1.5"); assert.equal(a.boton("Registrar taller").disabled, true); assert.match(a.texto(".prueba .motivo"), /no admite ese número/);
  await poner("12"); await a.pulsar("Registrar taller"); assert.match(a.texto(".prueba__cifra"), /12 personas/); assert.deepEqual(a.errores, []); a.w.close();
});
