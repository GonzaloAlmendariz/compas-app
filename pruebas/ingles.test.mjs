// Informes en inglés: las mismas cifras que en español, sin textos fijos por traducir y con los del formulario y del equipo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { strFromU8, unzipSync } from "fflate";
import { JSDOM } from "jsdom";
import { escribirInforme, escribirResumen } from "../src/datos/docx.js";
import { ESTUDIO_ASISTENCIAS } from "../src/ejemplo/asistencias.js";
import { archivoEnIngles, hojasEnIngles, paginaEnIngles, vistaEnIngles } from "../src/datos/en-ingles.js";
import { armarFuente } from "../src/datos/fuentes.js";
import { escribirLectura } from "../src/datos/lectura-html.js";
import { escribirPresentacion } from "../src/datos/pptx.js";
import { hojasDeSeguimiento } from "../src/datos/seguimiento-xlsx.js";
import { deSerie } from "../src/dominio/medicion/fechas.js";
import { textosDe } from "../src/dominio/medicion/idiomas.js";
import { cambiosDesdeInforme, faltaTraducir, paraInforme, registrarInforme, textosDeInforme } from "../src/dominio/medicion/idiomas-informe.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { MODELOS, conModelo } from "../src/dominio/medicion/modelos.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { PESO } from "../src/dominio/medicion/pesos.js";
import { azarDe, registroSimulado } from "../src/dominio/medicion/simulacro.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";
import { ABRE, CIERRA, LISTO, sinMarcas, traductor } from "../src/textos/traductor.js";
import { abrirApp } from "./navegador.mjs";

const bytesDe = (a, b) => new Promise((r) => { const l = new a.w.FileReader(); l.onload = () => r(l.result); l.readAsArrayBuffer(b); });
const HOY = "2026-12-30", de = (e) => informe(e, ordenar(e), HOY), T1 = "Hogares que tratan el agua que beben";
/** El ejemplo con todo lo que puede llevar un informe. */
const completo = () => ({ ...structuredClone(ESTUDIO_EJEMPLO), periodos: { base: "Marzo de 2025", cierre: "Octubre de 2026" }, notas: [{ id: "n1", indicador: "i_trata", medicion: "cierre", texto: "Falta leña en invierno.", fuente: "Grupo focal" }], informe: {
  numerar: true, muestra: { tipo: "grupos", efecto: 1.3, poblacion: 5200 }, portada: { version: "preliminar", entregable: "Producto 3", encargo: "Programa inventado" },
  textos: { resumen: `En el cierre fue {${T1}: cierre} de los hogares y la meta es {${T1}: meta}.`, conclusiones: "Subió." }, comentarios: { i_trata: `{${T1}: más alta y más baja por región}` },
  evaluacion: [{ id: "q", texto: "¿Qué cambió?", criterio: "Impacto", indicadores: ["i_trata"], respuesta: "Más hogares tratan el agua." }], referencias: [{ id: "r", indicador: "i_trata", medicion: "", valor: "68.5", fuente: "Encuesta de prueba" }],
  recomendaciones: [{ id: "a", texto: "Entregar recipientes.", dirigida: "Coordinación", prioridad: "Alta", plazo: "Marzo de 2027", indicadores: ["i_trata"] }] } });
/** Un estudio con cada indicador modelo del constructor y 30 registros inventados por medición. */
function deModelos(ids, semilla) {
  let e = { ...estudioVacio("x"), nombre: "Prueba", uno: "escuela", varios: "escuelas" }; e = { ...e, variables: [e.variables[0]], indicadores: [] }; for (const id of ids) e = { ...e, ...conModelo(e, id).cambio };
  const az = azarDe(semilla), codigo = e.variables[0].id, cols = e.variables.slice(1).filter((v) => v.clase !== "calculada"), cab = [codigo, ...cols.map((v) => v.id)];
  const fuente = (medicion, k) => armarFuente(e, { hoja: { nombre: "h", filas: [cab, ...Array.from({ length: 30 }, (_, i) => { const r = registroSimulado(e, semilla * 1000 + k * 100 + i), x = r.valores ?? r; return [String(i + 1).padStart(3, "0"), ...cols.map((v) => (az() < 0.07 ? "" : v.fecha && typeof x[v.id] === "number" ? deSerie(x[v.id]) : x[v.id] ?? ""))]; })] }, columnas: Object.fromEntries(cab.map((c, j) => [c, j])), nombre: `Lista ${medicion}`, archivo: "f.csv", medicion, pregunta: "igual" });
  return { ...e, fuentes: [fuente("base", 0), fuente("cierre", 1)] };
}
const archivos = (M, T) => ({ informe: archivoEnIngles(escribirInforme(M, HOY), T), resumen: archivoEnIngles(escribirResumen(M, HOY), T), presentacion: archivoEnIngles(escribirPresentacion(M, HOY), T), pagina: paginaEnIngles(escribirLectura(M, HOY), T), seguimiento: hojasEnIngles(hojasDeSeguimiento(M), T) });
const crudo = (x) => (typeof x === "string" ? x : x instanceof Uint8Array ? Object.entries(unzipSync(x)).map(([n, y]) => (n.endsWith(".xlsx") ? crudo(y) : n.endsWith(".xml") ? strFromU8(y) : "")).join("\n") : JSON.stringify(x));

test("inglés: con los textos señalados, el informe calcula lo mismo, y no queda ningún texto fijo en español", () => {
  for (const [nombre, e] of [["ejemplo", ESTUDIO_EJEMPLO], ["bases relacionadas", ESTUDIO_ASISTENCIAS], ["completo", completo()], ...MODELOS.map((m, i) => [m.id, deModelos([m.id], i + 5)]), ["todos", deModelos(MODELOS.map((m) => m.id), 77)]]) {
    const { estudio, traducir } = paraInforme(e), M = de(estudio); assert.ok(isDeepStrictEqual(JSON.parse(sinMarcas(JSON.stringify(M))), JSON.parse(JSON.stringify(de(e)))), nombre);
    const x = archivos(M, traducir); assert.deepEqual([...traducir.pendientes.fijos], [], nombre); for (const [k, y] of Object.entries(x)) assert.doesNotMatch(crudo(y), /[\uE000-\uF8FF]/, `${nombre}, ${k}`);
  }
});

/** El mismo estudio con pesos de muestreo. pesos: { [medición]: (fila, orden de la fuente) => peso, "" si falta, o undefined si esa fuente no los trae } */
const pesado = (e, pesos, mas) => ({ ...e, ponderar: true, ...mas, fuentes: e.fuentes.map((f, k) => (pesos[f.medicion]?.(0, k) === undefined ? f : { ...f, pesos: "fexp", filas: f.filas.map((x, i) => ({ ...x, [PESO]: pesos[f.medicion](i, k) })) })) });
test("inglés: los textos de los pesos de muestreo también tienen su par", () => {
  const w = (i) => 1 + (i % 4) / 2, todos = deModelos(MODELOS.map((m) => m.id), 77), casos = [["todas", { base: w, cierre: w }], ["una sola medición", { cierre: w }], ["una fila sin peso", { base: (i) => (i === 0 ? "" : w(i)), cierre: (i) => (i === 1 ? "" : w(i)) }], ["varias sin peso", { cierre: (i) => (i < 3 ? "" : w(i)) }], ["una fuente sin pesos", { base: (i, k) => (k ? w(i) : undefined), cierre: w }], ["escalas distintas", { base: (i, k) => w(i) * (k ? 1 : 100), cierre: w }], ["sin guardar", { base: () => "", cierre: w }], ["sin usar", { base: w, cierre: w }, { ponderar: undefined }]];
  for (const e of [completo(), todos]) for (const [nombre, pesos, mas] of casos) { const { estudio, traducir } = paraInforme(pesado(e, pesos, mas)); archivos(de(estudio), traducir); assert.deepEqual([...traducir.pendientes.fijos], [], nombre); }
});

const TR = { [T1]: "Households treating their water", "¿Qué hacen con el agua antes de beberla?": "What do you do with the water?", Hierve: "Boil", "Tratamiento del agua": "Water treatment", "Agua en seis regiones": "Water in six regions", "Marzo de 2027": "March 2027", "Entregar recipientes.": "Provide containers.",
  [completo().informe.textos.resumen]: `At endline it was {${T1}: cierre} of households and the target is {${T1}: meta}.` };
const traducido = (e = completo()) => [...textosDe(e), ...textosDeInforme(e)].reduce((y, t) => (TR[t.texto] ? t.poner(y, "en", TR[t.texto]) : y), e);
test("inglés: las preguntas salen del formulario, las cifras citadas se escriben en inglés y lo que falta queda en español", () => {
  const e = traducido(), { estudio, traducir } = paraInforme(e), x = archivos(de(estudio), traducir), word = crudo(x.informe).replace(/<[^>]+>/g, "\u0001").replace(/\u0001+/g, "|");
  for (const t of ["Water in six regions", "What do you do with the water?", "At endline it was 83.3% of households and the target is 80% or more.", "Percentage of households with Water treatment \"Boil\", \"Clora\" or \"Filtra\", out of all households with data.", "Provide containers.", "March 2027", "Baseline", "Endline", "7 of 10"]) assert.ok(word.replace(/&quot;/g, "\"").includes(t), t); // 15 de 18 hogares: 83.3
  assert.ok(word.includes("Subió.")); // sin traducir
  assert.match(x.pagina, /<html lang="en"/); assert.match(x.pagina, /Households treating their water/); assert.match(crudo(x.seguimiento), /Baseline/); assert.match(crudo(x.informe), /en-US/); assert.doesNotMatch(crudo(x.informe), /es-PE/);
  const M = JSON.stringify(e); paraInforme(e); assert.equal(JSON.stringify(e), M); // el estudio no cambia
});
test("inglés: cuenta lo que falta y lo que hay que revisar, y una palabra corriente ya viene traducida", () => {
  const e = completo(), antes = faltaTraducir(e, "en", "word"), t = faltaTraducir(traducido(), "en", "word"); assert.deepEqual([antes.revisar, antes.formulario - t.formulario, antes.informe - t.informe], [0, 2, 6]); // pregunta y opción; estudio, indicador, variable, resumen, recomendación y plazo
  assert.equal(traductor()(`${ABRE}hogares${CIERRA}`), "households");
  const x = traducido(), otra = { ...x, indicadores: x.indicadores.map((i) => (i.id === "i_trata" ? { ...i, nombre: "Hogares que tratan su agua" } : i)) }; assert.equal(faltaTraducir(otra, "en", "seguimiento").revisar, 1);
});
test("inglés: la constancia de un archivo avisa si cambian el idioma o las traducciones", () => {
  const en = { ...traducido(), informe: { ...traducido().informe, idioma: "en" } }, e = { ...en, informe: registrarInforme(en, "word", HOY) }; assert.deepEqual(cambiosDesdeInforme(e, "word"), []);
  const t = textosDeInforme(e).find((x) => x.id === "texto:conclusiones"); assert.deepEqual(cambiosDesdeInforme(t.poner(e, "en", "It rose."), "word"), ["las traducciones"]);
  assert.deepEqual(cambiosDesdeInforme({ ...e, informe: { ...e.informe, idioma: "" } }, "word"), ["el idioma"]);
  const es = { ...traducido(), informe: registrarInforme(traducido(), "word", HOY) }; assert.deepEqual(cambiosDesdeInforme(t.poner(es, "en", "It rose."), "word"), []); // en español no le toca
});
test("inglés: números, mayúsculas, oraciones unidas y textos del equipo", () => {
  const T = traductor(new Map([["región", "Area"], ["sí", "Yes, always"]]));
  for (const [es, en] of [["7 de 10", "7 of 10"], ["83.3 %", "83.3%"], ["De 1 a 3, 3 y 6; De 4 a 5, 4 y 8", "1 to 3, 3 and 6; 4 to 5, 4 and 8"], ["Tabla 2. Valores de referencia", "Table 2. Reference values"], ["31 dic 2026. Datos inventados", "31 Dec 2026. Invented data"], [`${ABRE}Región${CIERRA}: ${ABRE}Sí${CIERRA}`, "Area: Yes, always"], [`${ABRE}Cumbre${CIERRA}`, "Cumbre"], [`${LISTO}It is${CIERRA} 80 % o más.`, "It is 80% or more."], ["Fue [Cifra pendiente: Uno: cierre]", "Fue [Figure pending: Uno: cierre]"], ["", ""], [" ", " "]]) assert.equal(T(es), en);
  assert.deepEqual([[...T.pendientes.propios], [...T.pendientes.fijos]], [["Cumbre"], ["Fue [Figure pending: Uno: cierre]"]]); T("Un texto nuevo del informe"); assert.equal(T.pendientes.fijos.size, 2);
});
test("inglés: la vista previa se vuelve a traducir si cambia una traducción y conserva lo que no cambió", () => {
  const d = new JSDOM(`<div><p title="Cierre">${ABRE}Uno${CIERRA}</p><b>Línea base</b></div>`).window.document, r = d.querySelector("div"), h = new WeakMap();
  vistaEnIngles(r, traductor(new Map([["uno", "One"]])), h); assert.equal(r.innerHTML, '<p title="Endline">One</p><b>Baseline</b>');
  vistaEnIngles(r, traductor(new Map([["uno", "First"]])), h); assert.equal(r.innerHTML, '<p title="Endline">First</p><b>Baseline</b>');
  r.querySelector("b").firstChild.nodeValue = "Cierre"; vistaEnIngles(r, traductor(), h); assert.equal(r.querySelector("b").textContent, "Endline");
});
test("inglés, pantalla: se elige el idioma, se escribe una traducción, se ve al momento y se descarga", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }); assert.match(a.texto(".impreso"), /Resumen ejecutivo/); await a.pulsar("Inglés"); assert.match(a.texto(".impreso"), /Executive summary/); assert.match(a.texto(".impreso__indice"), /Limitations/); assert.match(a.texto(".informes"), /Sin traducir: \d+ textos del formulario y \d+ textos del informe\. En el archivo salen en español/);
  await a.escribir("Nombre del estudio", "Water in six regions"); await a.espera(60); assert.match(a.texto(".impreso__portada"), /Water in six regions/); assert.equal(a.trabajo().estudio.informe.idiomas.en.nombre.de, "Agua en seis regiones");
  await a.escribir("Nombre del estudio", "Safe water"); await a.espera(60); assert.match(a.texto(".impreso__portada"), /Safe water/);
  await a.pulsar("Descargar informe"); assert.match(a.descargas.at(-1).nombre, /^informe-.*-en\.docx$/); await a.pulsar("Descargar los 5 en un .zip"); assert.match(a.texto(".vigencia"), /Vigente/);
  await a.pulsar("Seguimiento"); assert.match(a.texto(".informes__previa"), /Baseline/); await a.pulsar("Español"); assert.match(a.texto(".informes__previa"), /Línea base/); assert.match(a.texto(".vigencia"), /Desactualizado.*cambió el idioma/);
  await a.pulsar("Inglés"); await a.pulsar("Traducir preguntas y respuestas en Formulario"); assert.match(a.texto("main"), /Añadir idioma/); assert.deepEqual(a.errores, []);
});
test("inglés: un texto del equipo conserva los decimales, las direcciones y todos sus signos", () => {
  for (const t of ["La cifra fue 83.3%.", "Visite example.org.", "¿Subió? Sí... casi 12.5 puntos.\nVer v1.2", ".5 es la mitad!", "a.b?c d."]) { const e = { ...structuredClone(ESTUDIO_EJEMPLO), informe: { idioma: "en", textos: { conclusiones: t } } }; assert.equal(sinMarcas(paraInforme(e).estudio.informe.textos.conclusiones), t); }
});
test("inglés, pantalla: al traducir una nota cualitativa, la vista previa y la descarga la llevan", async () => {
  const trabajo = { formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: { ...completo(), notas: [{ ...completo().notas[0], relacion: "explica" }], informe: { idioma: "en" } } }, a = await abrirApp({ hash: "#entregas-informes", guardado: JSON.stringify(trabajo) }); assert.match(a.texto(".impreso"), /Falta leña/);
  await a.escribir("Nota cualitativa", "Firewood is scarce."); await a.espera(300); assert.match(a.texto(".impreso"), /Firewood is scarce/); assert.doesNotMatch(a.texto(".impreso"), /Falta leña/);
  await a.pulsar("Descargar informe"); assert.match(strFromU8(unzipSync(new Uint8Array(await bytesDe(a, a.descargas.at(-1))))["word/document.xml"]), /Firewood is scarce/); a.w.close();
});
