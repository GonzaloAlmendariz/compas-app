// Recorre un estudio de línea base en la app construida. Requiere: npm run construir
import assert from "node:assert/strict";
import { test } from "node:test";
import { unzipSync, strFromU8 } from "fflate";
import { abrirApp } from "./navegador.mjs";

const csv = (t) => new TextEncoder().encode(t), sin = (a) => assert.deepEqual(a.errores, []);
const estudio = (a) => a.trabajo().estudio;

test("estudio: cada pantalla abre con un título y la cifra de Resultados", async () => {
  for (const h of ["#indicador", "#inicio", "#estandar", "#estandar-formulario", "#estandar-padron", "#fuentes", "#decisiones", "#base", "#indicador-cierre", "#entregas"]) {
    const a = await abrirApp({ hash: h }); sin(a); assert.equal(a.d.querySelectorAll("h1").length, 1, h);
    if (h === "#indicador") assert.match(a.texto(".cifra"), /70\.0\s%\s*7 de 10 hogares.*entre 41\.2\s% y 82\.4\s%/);
    for (const c of a.d.querySelectorAll("button, input:not([hidden]), select, textarea")) assert.ok(c.textContent.trim() || c.getAttribute("aria-label") || c.labels?.length, `${h}: ${c.outerHTML.slice(0, 120)}`);
    a.w.close();
  }
});
test("estudio: aceptar propuestas con autor, elegir un repetido, deshacer y retirar", async () => {
  const a = await abrirApp({ hash: "#decisiones" });
  await a.pulsar("Revisar 5 propuestas"); assert.match(a.texto(".propuestas"), /hervida.*Tratamiento del agua.*Hierve/); await a.pulsar("Aceptar 5 propuestas"); assert.equal(a.d.querySelector(".emergente"), null); // sin nombre no se guarda, y el foco va al campo que falta
  assert.equal(a.d.activeElement, a.campo("Persona que revisa")); assert.match(a.texto(".campo--error"), /Escribe quién revisa/);
  await a.escribir("Persona que revisa", "Ana Prueba"); await a.pulsar("Aceptar 5 propuestas");
  assert.deepEqual([estudio(a).valores["h_tratamiento|zonal|=hervida"].valor, estudio(a).valores["h_tratamiento|zonal|=hervida"].autor], ["hierve", "Ana Prueba"]);
  a.d.querySelector(".repetido input[type=radio]").click(); await a.espera(); assert.equal(a.boton("Usar este registro").disabled, true);
  await a.escribir("Motivo de la elección", "Se visitó el hogar"); await a.pulsar("Usar este registro");
  assert.equal(estudio(a).repetidos["base|H-003"].registro, "kobo:2");
  await a.pulsar("Deshacer"); assert.deepEqual(estudio(a).repetidos, {}); // y todavía se puede volver un paso más
  a.d.dispatchEvent(new a.w.KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true })); await a.espera(); assert.equal(estudio(a).valores["h_tratamiento|zonal|=hervida"], undefined);
  await a.pulsar(/Retirar la decisión sobre 1 en/); assert.equal(estudio(a).valores["h_tratamiento|encuesta|=1"], undefined);
  sin(a); a.w.close();
});
test("estudio: cambiar la cuenta muestra la cifra con la definición fijada", async () => {
  const a = await abrirApp({ hash: "#estandar" });
  await a.pulsar(/Tratamiento del agua: Hierve, Clora o Filtra/); a.d.querySelectorAll(".globo input[type=checkbox]")[2].click(); await a.espera(); await a.pulsar("Listo");
  assert.match(a.texto(".detalle"), /Después de fijarla cambió:.*beben: cuenta\. Antes: .*"Filtra"/); await a.pulsar("Resultados");
  assert.match(a.texto(".cifra"), /60\.0/); assert.match(a.texto("main"), /Con la definición fijada, la cifra sería 70\.0/);
  sin(a); a.w.close();
});
test("estudio: de cero, con ficha propia, dos archivos distintos y expediente", async () => {
  const a = await abrirApp({ hash: "#estudios-nuevo" });
  await a.pulsar("Crear estudio", a.d.querySelector("dialog")); assert.match(a.texto("h1"), /Preguntas/); await a.pulsar("Indicadores"); await a.pulsar(/^Nuevo indicador/); await a.pulsar("En blanco"); await a.pulsar("Cerrar el detalle");
  await a.escribir("Registro, en singular", "escuela"); await a.escribir("En plural", "escuelas");
  await a.pulsar("Indicador sin nombre"); await a.escribir("Indicador", "Escuelas con botiquín"); await a.pulsar(/sin definir/, a.d.querySelector(".detalle")); await a.escribir("Variable nueva", "Respuesta", a.d.querySelector(".globo")); await a.pulsar("Crear y unir"); // queda abierta la respuesta que suma
  a.d.querySelector(".globo input[type=checkbox]").click(); await a.espera(); await a.pulsar("Listo");
  a.d.querySelector(".nodo--variable:nth-child(3) .nodo__cuerpo").click(); await a.espera(); await a.escribir("Pregunta", "¿La escuela tiene botiquín?"); await a.pulsar("Cerrar el detalle");
  assert.equal(a.texto(".errores"), "");
  await a.escribir("Persona responsable", "Ana"); await a.pulsar("Fijar definición"); assert.equal(estudio(a).fijada.conDatos, false);
  await a.pulsar("Fuentes");
  await a.archivo("Archivo de una fuente", "kobo.csv", csv("codigo;respuesta;fecha\n001;si;2026-03-01\n002;no;2026-03-02\n003;si;2026-03-03\n")); await a.pulsar("Cargar");
  await a.archivo("Archivo de una fuente", "ugel.csv", csv("IE,Director,Botiquín\n4,Rosa Inventada,SÍ\n5,Luis Inventado,tal vez\n"));
  assert.equal(a.boton("Cargar").disabled, false); await a.escribir("Columna de Código", "0"); await a.pulsar("Cargar"); // un estudio nuevo pone el código solo, y aquí se toma el de la hoja
  assert.ok(!JSON.stringify(estudio(a)).includes("Inventad")); // solo entran las columnas emparejadas
  await a.pulsar("Resultados"); assert.match(a.texto(".cifra"), /75\.0\s%\s*3 de 4 escuelas.*Con 1 por revisar, la cifra quedaría entre 60\.0\s% y 80\.0/);
  await a.pulsar("Entregas"); await a.pulsar("Descargar expediente"); assert.match(a.texto(".vigencia"), /^Vigente/);
  const z = unzipSync(new Uint8Array(await new Promise((ok) => { const l = new a.w.FileReader(); l.onload = () => ok(l.result); l.readAsArrayBuffer(a.descargas.at(-1)); })));
  assert.match(strFromU8(z["xl/worksheets/sheet2.xml"]), /<f>COUNTIFS\(base!/);
  sin(a); a.w.close();
});
test("estudio: un nombre de variable repetido se rechaza y no se guarda", async () => {
  const a = await abrirApp({ hash: "#estudios-nuevo" }); await a.pulsar("Crear estudio", a.d.querySelector("dialog")); assert.match(a.texto("h1"), /Preguntas/); await a.pulsar("Indicadores"); await a.pulsar(/^Nuevo indicador/); await a.pulsar("En blanco"); 
  await a.pulsar(/Primera condición/, a.d.querySelector(".mapa")); await a.escribir("Variable nueva", "Respuesta", a.d.querySelector(".globo")); await a.pulsar("Crear y unir"); await a.pulsar("Listo");
  a.d.querySelector(".nodo--variable:nth-child(3) .nodo__cuerpo").click(); await a.espera(); const r = a.d.querySelector(".detalle"), salir = async () => { a.campo("Columna en la base", r).dispatchEvent(new a.w.FocusEvent("focusout", { bubbles: true })); await a.espera(); };
  await a.escribir("Columna en la base", "codigo", r); await salir(); assert.match(r.textContent, /Ya hay una variable con ese nombre/); assert.equal(estudio(a).variables[2].id, "respuesta");
  await a.escribir("Columna en la base", "codigo_agua", r); await salir(); assert.equal(estudio(a).variables[2].id, "codigo_agua"); assert.equal(estudio(a).indicadores[0].cond[0].v, "codigo_agua");
  sin(a); a.w.close();
});
test("estudio: el trabajo guardado con el nombre anterior se abre y conserva su ficha", async () => {
  const a = await abrirApp(); await a.pulsar(/Ficha/); const t = JSON.stringify({ formato: 1, ...a.trabajo(), estudio: undefined }); a.w.close();
  const b = await abrirApp({ guardado: t }); sin(b); assert.equal(b.d.querySelectorAll("tbody .fila").length, 48); b.w.close();
});
test("estudio: un archivo ajeno no reemplaza el estudio", async () => {
  const a = await abrirApp({ hash: "#estudios" }); await a.archivo("Archivo de un estudio", "x.json", csv('{"a":1}')); assert.match(a.texto("[role=alert]"), /no es un estudio de Compás/); a.w.close();
});
test("estudio: lo escrito a medias y los filtros siguen al volver a la pantalla", async () => {
  const a = await abrirApp({ hash: "#estandar-padron" }); await a.escribir("Código y grupo", "H-050"); await a.pulsar("Registros"); await a.escribir("Buscar en la base", "H-001");
  await a.pulsar("Indicadores"); await a.pulsar("Padrón"); assert.equal(a.campo("Código y grupo").value, "H-050"); await a.pulsar("Registros"); assert.equal(a.campo("Buscar en la base").value, "H-001");
  sin(a); a.w.close();
});
test("estudio: al resolver un dato el foco pasa al siguiente, y retirar una fuente dice cuántas decisiones se van", async () => {
  const a = await abrirApp({ hash: "#decisiones" }); await a.escribir("Persona que revisa", "Ana"); const b = a.boton('Aceptar "hervida"'); b.focus(); b.click(); await a.espera(40);
  assert.equal(a.d.activeElement.getAttribute("aria-label"), 'Aceptar "cloro"');
  await a.pulsar("Fuentes"); await a.pulsar("Retirar Encuesta de otra oficina"); assert.match(a.texto(".emergente"), /con 3 decisiones/); sin(a); a.w.close();
});
test("estudio: otra pestaña actualiza el trabajo abierto", async () => {
  const a = await abrirApp({ hash: "#estandar" }); await a.escribir("Nombre", "Uno"); const t = JSON.parse(a.w.localStorage.getItem("compas.trabajo")); t.estudio.nombre = "Desde otra pestaña";
  a.w.dispatchEvent(new a.w.StorageEvent("storage", { key: "compas.trabajo", newValue: JSON.stringify(t) })); await a.espera(); assert.equal(a.campo("Nombre").value, "Desde otra pestaña"); assert.match(a.texto(".emergente"), /otra pestaña/); sin(a); a.w.close();
});
