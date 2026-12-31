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
const marcar = async (a, ...textos) => { const l = [...a.d.querySelectorAll(".prueba .telefono .casilla")]; for (const t of textos) l.find((x) => x.textContent === t).querySelector("input").click(); await a.espera(); };
test("comienzo: una encuesta se crea solo con preguntas, y la prueba reparte sus respuestas", async () => {
  const a = await guia(); assert.equal(a.boton("Crear estudio").disabled, true); assert.match(a.texto(".motivo"), /Falta el texto de la pregunta 1/);
  await a.escribir("Pregunta 1", "¿Volvería a participar?"); await a.escribir("Tipo de respuesta de la pregunta 1", "sino"); await a.pulsar("Agregar pregunta"); await a.escribir("Pregunta 2", "¿Qué mejoraría?"); await a.escribir("Tipo de respuesta de la pregunta 2", "texto");
  for (const t of ["Sí", "No", "Sí"]) { await marcar(a, t); await a.pulsar("Registrar registro"); } assert.match(a.texto(".prueba__resultados"), /Volvería a participar\? ?Sí ?2 ?No ?1/);
  await a.pulsar("Crear estudio"); const e = a.trabajo().estudio; assert.deepEqual([e.indicadores, e.fuentes, e.continuo, e.ejemplo], [[], [], true, false]); assert.equal(e.control[0].pregunta, "¿Qué mejoraría?");
  assert.equal(a.texto("h1"), "Inicio"); assert.match(a.texto("[aria-label='Pasos siguientes']"), /2 preguntas.*Ninguno todavía/); assert.doesNotMatch(a.texto("main"), /Falta un indicador/);
  await a.pulsar("¿Qué es Kobo?"); assert.match(a.texto("dialog"), /servicio en línea para llenar formularios/); await a.pulsar("Cerrar"); await a.pulsar("Descargar formulario"); assert.match(a.descargas.at(-1).nombre, /^formulario-.*\.xlsx$/); assert.deepEqual(a.errores, []); a.w.close();
});
test("comienzo: la satisfacción se define al final, con las escalas ya escritas. 5 y 4 dan 4.5", async () => {
  const a = await guia(); await a.escribir("Se llena una vez por cada", "persona"); assert.equal(a.campo("En plural").value, "personas");
  await a.escribir("Pregunta 1", "¿Cómo califica la atención?"); await a.escribir("Tipo de respuesta de la pregunta 1", "escala"); await a.pulsar("Agregar indicador");
  for (const t of ["Muy bueno", "Bueno"]) { await marcar(a, t); await a.pulsar("Registrar persona"); } assert.match(a.texto(".prueba__cifra"), /Atención: promedio ?4\.5 puntos ?2 personas, en una escala de 1 a 5/);
  await a.escribir("Cálculo", "porcentaje"); assert.match(a.texto(".prueba__cifra"), /100\.0 % ?2 de 2 personas/); // el cambio de cálculo no vacía la prueba
  await a.pulsar("Crear estudio"); assert.deepEqual(a.trabajo().estudio.indicadores[0].cond[0].vals.length, 2); assert.deepEqual(a.errores, []); a.w.close();
});
test("comienzo: un archivo que no se puede leer no crea un estudio", async () => {
  const a = await abrirApp({ hash: "", ejemplo: null }); await a.archivo("Hoja para el estándar", "vacio.csv", new TextEncoder().encode("")); assert.match(a.texto("[role=alert]"), /vacio\.csv/); assert.equal(a.w.localStorage.getItem("compas.trabajo"), null); a.w.close();
});
test("comienzo: la prueba rechaza lo mismo que el formulario, como un decimal en un número entero", async () => {
  const a = await guia(), P = "¿Cuántas personas asistieron?"; await a.escribir("Se llena una vez por cada", "taller"); await a.escribir("Pregunta 1", P); await a.escribir("Tipo de respuesta de la pregunta 1", "numero");
  const poner = (n) => a.escribir(P, n, a.d.querySelector(".prueba")); await poner("1.5"); assert.equal(a.boton("Registrar taller").disabled, true); assert.match(a.texto(".prueba .motivo"), /no admite ese número/);
  await poner("12"); await a.pulsar("Registrar taller"); assert.match(a.texto(".prueba__cifra"), /Promedio ?12 personas/); assert.deepEqual(a.errores, []); a.w.close();
});
test("comienzo: sin indicadores se cargan respuestas y se ve cómo se reparten. 2 de 3 son 66.7 %", async () => {
  const a = await guia(); await a.escribir("Pregunta 1", "¿Volvería?"); await a.escribir("Tipo de respuesta de la pregunta 1", "sino"); await a.pulsar("Crear estudio"); await a.pulsar("Cargar registros");
  await a.archivo("Archivo de una fuente", "r.csv", new TextEncoder().encode("Fecha;¿Volvería?;_id\n2026-12-01;Sí;11\n2026-12-02;Sí;12\n2026-12-03;No;13\n")); await a.pulsar("Cargar"); assert.equal(a.trabajo().estudio.fuentes[0].filas.length, 3);
  for (const h of ["#tablero", "#indicador"]) { a.w.location.hash = h; await a.espera(60); assert.match(a.texto(".respuestas-lista"), /¿Volvería\?Base: 3 respuestas\. ?Sí ?2 ?66\.7.%No ?1 ?33\.3.%/); }
  a.w.location.hash = "#inicio"; await a.espera(60); assert.match(a.texto("main"), /Ninguno todavía\. Con las respuestas cargadas/); assert.deepEqual(a.errores, []); a.w.close();
});
