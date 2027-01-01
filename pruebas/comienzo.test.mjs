// La portada y la guía, desde la primera vez que se abre la app.
import assert from "node:assert/strict";
import { test } from "node:test";
import { abrirApp } from "./navegador.mjs";

const guia = async () => { const a = await abrirApp({ hash: "", ejemplo: null }); await a.pulsar("Crear estudio"); return a; }, crear = (a) => a.pulsar("Crear estudio", a.d.querySelector("dialog"));
test("comienzo: sin nada guardado abre la portada, y con un estudio abre Inicio", async () => {
  const a = await abrirApp({ hash: "", ejemplo: null }); assert.equal(a.texto("h1"), "Comenzar un estudio"); assert.equal(a.w.location.hash, "#estudios"); assert.equal(a.d.querySelector(".lateral"), null); assert.equal(a.d.querySelector(".volver"), null);
  await a.pulsar("Abrir el ejemplo Agua en seis regiones"); assert.equal(a.texto("h1"), "Inicio"); assert.match(a.texto(".cabecera"), /Agua en seis regiones.*Datos de ejemplo/);
  const guardado = a.w.localStorage.getItem("compas.trabajo"); assert.deepEqual(a.errores, []); a.w.close();
  const b = await abrirApp({ hash: "", ejemplo: null, guardado }); assert.equal(b.texto("h1"), "Inicio"); await b.pulsar(/^Cambiar de estudio/); assert.equal(b.texto("h1"), "Estudios"); await b.pulsar(/^Volver a Agua/); assert.equal(b.texto("h1"), "Inicio"); assert.deepEqual(b.errores, []); b.w.close();
});
// El estudio nuevo pide sus datos y abre Preguntas, donde se escribe todo lo demás
const anadir = async (a, tipo, texto) => { [...a.d.querySelectorAll(".tipos .pieza")].find((x) => x.textContent === tipo).click(); await a.espera(); const t = a.d.querySelector(".preg--abierta .preg__escribir"); await a.escribir("Pregunta", texto, t.closest(".preg")); };
const marcar = async (a, ...textos) => { const l = [...a.d.querySelectorAll(".telefono .casilla")]; for (const t of textos) l.find((x) => x.textContent === t).querySelector("input").click(); await a.espera(); };
const registrar = async (a, uno) => { await a.pulsar(`Registrar ${uno}`); };
test("comienzo: el estudio nuevo abre Preguntas con su fecha puesta, y la prueba reparte las respuestas", async () => {
  const a = await guia(); await a.escribir("Se llena una vez por cada", "persona"); assert.equal(a.campo("En plural").value, "personas"); await crear(a); assert.equal(a.texto("h1"), "Preguntas"); assert.equal(a.w.location.hash, "#estandar-formulario"); assert.match(a.texto(".planilla"), /Fecha.*Escribe la primera pregunta/);
  await anadir(a, "Sí o no", "¿Volvería a participar?"); await a.pulsar("Probar"); for (const t of ["Sí", "No", "Sí"]) { await marcar(a, t); await registrar(a, "persona"); }
  assert.match(a.texto(".probados"), /3 personas de prueba.*Volvería a participar\? ?Sí ?2 ?No ?1/); assert.equal(a.trabajo().estudio.fuentes.length, 0);
  await a.pulsar("Registrar persona"); assert.match(a.texto(".llenado__fin"), /falta una respuesta obligatoria/); assert.match(a.texto(".probados"), /3 personas/); // la fecha la pone el formulario y no se pide
  a.w.location.hash = "#inicio"; await a.espera(60); const e = a.trabajo().estudio; assert.deepEqual([e.indicadores, e.fuentes, e.continuo, e.ejemplo, e.fecha], [[], [], true, false, "fecha"]);
  assert.match(a.texto("[aria-label='Pasos siguientes']"), /1 pregunta.*Ninguno todavía/); await a.pulsar("¿Qué es Kobo?"); assert.match(a.texto("dialog"), /servicio en línea para llenar formularios/); await a.pulsar("Cerrar"); await a.pulsar("Publicar"); assert.equal(a.w.location.hash, "#publicacion"); await a.pulsar("Descargar formulario"); assert.match(a.descargas.at(-1).nombre, /^formulario-.*\.xlsx$/); assert.deepEqual(a.errores, []); a.w.close();
});
test("comienzo: un archivo que no se puede leer no crea un estudio", async () => {
  const a = await abrirApp({ hash: "", ejemplo: null }); await a.archivo("Hoja para el estándar", "vacio.csv", new TextEncoder().encode("")); assert.match(a.texto("[role=alert]"), /vacio\.csv/); assert.equal(a.w.localStorage.getItem("compas.trabajo"), null); a.w.close();
});
test("comienzo: sin indicadores se cargan respuestas y se ve cómo se reparten. 2 de 3 son 66.7 %", async () => {
  const a = await guia(); await crear(a); await anadir(a, "Sí o no", "¿Volvería?"); a.w.location.hash = "#inicio"; await a.espera(60); await a.pulsar("Cargar registros");
  await a.archivo("Archivo de una fuente", "r.csv", new TextEncoder().encode("Fecha;¿Volvería?;_id\n2026-12-01;Sí;11\n2026-12-02;Sí;12\n2026-12-03;No;13\n")); await a.pulsar("Cargar"); assert.equal(a.trabajo().estudio.fuentes[0].filas.length, 3);
  a.w.location.hash = "#indicador"; await a.espera(60); assert.match(a.texto(".lista-respuestas"), /¿Volvería\? ?3 registros con dato ?Sí ?66\.7.% \(2\) ?No ?33\.3.% \(1\)/);
  a.w.location.hash = "#tablero"; await a.espera(60); assert.match(a.texto(".celdas-t"), /¿Volvería\? ?3 con dato/); assert.match(a.texto(".celdas-t"), /Sí66\.7.% \(2\)(No)+33\.3.% \(1\)/);
  a.w.location.hash = "#inicio"; await a.espera(60); assert.match(a.texto("main"), /Ninguno todavía\. Con las respuestas cargadas/); assert.deepEqual(a.errores, []); a.w.close();
});
test("comienzo: un registro de prueba que Kobo no admitiría no se registra, y se dice cuál respuesta falla", async () => {
  const a = await guia(); await crear(a); await anadir(a, "Número", "¿Cuántos kilos cosechó?"); await anadir(a, "Número", "¿Cuántos kilos vendió?");
  await a.pulsar("Probar"); await a.escribir("¿Cuántos kilos cosechó?", "430", a.d.querySelector(".telefono")); await a.escribir("¿Cuántos kilos vendió?", "20", a.d.querySelector(".telefono")); await registrar(a, "registro");
  assert.match(a.texto(".llenado__fin"), /una respuesta no se admite.*kilos cosechó/); assert.doesNotMatch(a.texto(".llenado__fin"), /están contestadas/); assert.equal(a.d.querySelector(".probados") === null, true); assert.deepEqual(a.errores, []); a.w.close();
});
