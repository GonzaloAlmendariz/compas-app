// Informes de un estudio con preguntas y sin indicadores: Word, resumen, presentación, página e impreso. Las cuentas están hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirInforme, escribirResumen } from "../src/datos/docx.js";
import { archivoEnIngles, paginaEnIngles } from "../src/datos/en-ingles.js";
import { escribirLectura } from "../src/datos/lectura-html.js";
import { crucesDePreguntas, escribirPresentacion, laminasDe } from "../src/datos/pptx.js";
import { claveDePregunta, posiblesEnInforme, preguntasEnInforme } from "../src/dominio/medicion/informe-preguntas.js";
import { cambiosDesdeInforme, faltaTraducir, paraInforme, registrarInforme, textosDeInforme } from "../src/dominio/medicion/idiomas-informe.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { PESO } from "../src/dominio/medicion/pesos.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { ESTUDIO_SATISFACCION } from "../src/ejemplo/satisfaccion.js";
import { sinMarcas } from "../src/textos/traductor.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", op = (l, mas = () => ({})) => l.map((rotulo, k) => ({ valor: rotulo.toLowerCase().replace(/ /g, "_"), rotulo, ...mas(k) })), LETRAS = Array.from({ length: 14 }, (_, k) => `Barrio ${k + 1}`);
const V = [{ id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "¿Código?", ayuda: "", prefijo: "A", cifras: 1 },
  { id: "sede", clase: "opciones", conserva: true, cruce: true, nombre: "Sede", pregunta: "¿Qué sede?", ayuda: "", opciones: op(["Norte", "Sur"]) },
  { id: "trato", clase: "opciones", conserva: true, nombre: "Trato", pregunta: "¿Cómo fue el trato?", ayuda: "", opciones: op(["Mal", "Regular", "Bien"], (k) => ({ puntos: k + 1 })) },
  { id: "usos", clase: "multiple", conserva: true, nombre: "Usos", pregunta: "¿Qué usó?", ayuda: "", opciones: op(["Sala", "Libros"]) },
  { id: "espera", clase: "entero", conserva: true, nombre: "Espera", pregunta: "¿Cuánto esperó?", ayuda: "", minimo: 0, maximo: 60, unidad: "minutos", tramos: [0] },
  { id: "barrio", clase: "opciones", conserva: true, nombre: "Barrio", pregunta: "¿En qué barrio vive?", ayuda: "", opciones: op(LETRAS) },
  { id: "alta", clase: "entero", fecha: true, conserva: true, nombre: "Inscripción", pregunta: "¿Cuándo se inscribió?", ayuda: "", minimo: 45658, maximo: 46387 }];
const FILAS = [["A1", "Norte", "Bien", "Sala; Libros", 10, "Barrio 9", "2026-02-01"], ["A2", "Norte", "Regular", "Sala", 20, "Barrio 9", "2026-03-05"], ["A3", "Sur", "Bien", "Libros", 0, "Barrio 2", "2026-01-10"], ["A4", "Sur", "", "Sala", 90, "Barrio 2", ""], ["A5", "Sur", "Mal", "", 30, "Barrio 2", "2026-04-20"]];
const ids = V.map((v) => v.id), fuente = (medicion, filas, id = medicion) => ({ id, nombre: `Encuesta ${id}`, archivo: "e.xlsx", cargada: "2026-12-20", medicion, preguntas: Object.fromEntries(ids.map((v) => [v, "igual"])), sinOpciones: {}, columnas: Object.fromEntries(ids.map((v) => [v, v])), filas: filas.map((f) => Object.fromEntries(ids.map((v, k) => [v, f[k]]))) });
const e = { nombre: "Atención", semilla: "s", revisor: "", continuo: true, uno: "visitante", varios: "visitantes", secciones: [], padron: [], pedidos: [], valores: {}, repetidos: {}, fijada: null, indicadores: [], variables: V, fuentes: [fuente("registro", FILAS)] };
const dos = { ...e, continuo: false, fuentes: [fuente("base", FILAS.slice(0, 4)), fuente("cierre", FILAS)] };
const de = (x) => informe(x, ordenar(x), HOY), q = (M, id) => M.solas.find((x) => x.id === id), nb = (t) => String(t).replace(/\u00a0/g, " ");
const crudo = (b) => nb(Object.entries(unzipSync(b)).map(([n, y]) => (/\.xml$/.test(n) ? strFromU8(y).replace(/<[^>]+>/g, "|") : "")).join("\n")).replace(/\|+/g, "|").replace(/&quot;/g, "\"");

test("informe sin indicadores: cada pregunta con su cifra, su oración y su base", () => {
  const M = de(e); assert.deepEqual(M.indicadores, []); assert.deepEqual(M.solas.map((x) => x.id), ["sede", "trato", "usos", "espera", "barrio"]); // la fecha del registro ya da el alcance de los datos
  assert.equal(nb(q(M, "sede").oraciones[0]), 'La respuesta más frecuente es "Sur", con 60.0 %: 3 de 5 visitantes con dato.');
  assert.deepEqual(q(M, "trato").oraciones.map(nb), ["El promedio es 2.3 de 3 puntos.", 'La respuesta más frecuente es "Bien", con 50.0 %: 2 de 4 visitantes con dato.']); // (3 + 2 + 3 + 1) ÷ 4 = 2.25
  assert.deepEqual(q(M, "trato").notas, ["1 visitante sin dato o por revisar."]); assert.match(q(M, "usos").notas[0], /varias respuestas/);
  assert.deepEqual(q(M, "espera").oraciones, ["El promedio es 15.0 minutos y la mediana, 15.0, entre 4 visitantes con dato.", "Los valores van de 0 a 30."]); // 90 no cabe en 0 a 60
  assert.deepEqual(q(M, "barrio").respuestas.map((f) => [f.rotulo, f.valores[0].n]), [["Barrio 2", 3], ["Barrio 9", 2]]); assert.match(q(M, "barrio").notas[0], /No aparecen 12 opciones sin respuestas/); // 14 opciones
  assert.equal(q(de(dos), "alta").oraciones.at(-1), "En el cierre, las fechas van del 10 ene 2026 al 20 abr 2026.");
});
test("informe sin indicadores: por sede, con la base de cada una y el aviso de pocos casos", () => {
  const g = q(de(e), "trato").grupos[0]; assert.deepEqual(g.bases, [["Total", 4], ["Norte", 2], ["Sur", 2]]); assert.deepEqual(g.promedios.map((x) => x[1]), ["2.3", "2.5", "2.0"]); assert.deepEqual(g.dist[2].partes.map((x) => x.pct), [50, 0, 50]); assert.match(g.nota, /"Norte" y "Sur"/);
});
test("informe sin indicadores: dos respuestas empatadas se dicen juntas", () => {
  const M = de({ ...e, fuentes: [fuente("registro", FILAS.slice(0, 4))] }); assert.equal(nb(q(M, "sede").oraciones[0]), 'Las respuestas más frecuentes son "Norte" y "Sur", con 50.0 % cada una, entre 4 visitantes con dato.'); assert.equal(q(M, "sede").mediciones[0].cifra, null);
});
test("informe sin indicadores: dos mediciones van juntas y no se calcula un cambio", () => {
  const M = de(dos), s = q(M, "sede"); assert.deepEqual(s.respuestas.map((f) => f.valores.map((v) => v.pct)), [[50, 40], [50, 60]]); assert.deepEqual(s.series, ["Línea base", "Cierre"]); assert.match(M.generales.join(" "), /no se calcula el cambio/); assert.deepEqual(q(M, "espera").mediciones.map((m) => m.cifra.valor), ["10.0", "15.0"]); // (10 + 20 + 0) ÷ 3
});
test("informe con indicadores: una pregunta que ninguno usa entra en su propia parte y se puede quitar", () => {
  const x = { ...ESTUDIO_EJEMPLO, variables: [...ESTUDIO_EJEMPLO.variables, { ...V[2], id: "nueva" }] }, con = { ...x, fuentes: x.fuentes.map((f) => ({ ...f, preguntas: { ...f.preguntas, nueva: "igual" }, columnas: { ...f.columnas, nueva: "nueva" }, filas: f.filas.map((r) => ({ ...r, nueva: "Bien" })) })) }, M = de(con);
  assert.deepEqual(M.solas.map((s) => s.id), ["nueva"]); assert.match(crudo(escribirInforme(M, HOY)), /Preguntas sin indicador/); assert.deepEqual(de({ ...con, informe: { sinPreguntas: ["nueva"] } }).solas, []); assert.deepEqual(de(ESTUDIO_EJEMPLO).solas, []);
});
test("archivos sin indicadores: los cuatro llevan las cifras, y ninguno un dato sin resolver", () => {
  for (const x of [e, dos, ESTUDIO_SATISFACCION]) { const M = de(x); for (const t of [crudo(escribirInforme(M, HOY)), crudo(escribirResumen(M, HOY)), crudo(escribirPresentacion(M, HOY)), nb(escribirLectura(M, HOY))]) { assert.doesNotMatch(t, /undefined|NaN|\[object/); for (const s of M.solas) assert.ok(t.includes(s.pregunta), s.pregunta); } }
  const M = de(ESTUDIO_SATISFACCION); for (const t of [crudo(escribirInforme(M, HOY)), crudo(escribirResumen(M, HOY))]) assert.match(t, /3\.8 de 5 puntos/); assert.match(nb(escribirLectura(M, HOY)), /<strong>41\.3 %<\/strong><span class="apagado">19<\/span>/); assert.equal(crucesDePreguntas(M), 4); // cinco preguntas, menos la sede
});
test("página: un número con pesos no lleva barras y conserva el aviso de los datos que faltan", () => {
  const x = { ...e, ponderar: true, fuentes: e.fuentes.map((f) => ({ ...f, pesos: "fexp", filas: f.filas.map((r, i) => ({ ...r, [PESO]: 1 + i })) })) }, M = de(x), k = M.solas.findIndex((s) => s.id === "espera"); assert.deepEqual(M.solas[k].respuestas, []);
  const h = escribirLectura(M, HOY); assert.match(h.slice(h.indexOf(`id="p${k + 1}"`)).split("</article>")[0], /1 visitante sin dato o por revisar/);
});
test("presentación: el límite de 24 láminas por cruce cuenta cada parte de una tabla", () => {
  const opciones = op(Array.from({ length: 20 }, (_, k) => `Opción ${k + 1}`)), zonas = op(Array.from({ length: 12 }, (_, k) => `Zona ${k + 1}`)), preguntas = (n) => Array.from({ length: n }, (_, i) => ({ ...V[3], id: `q${i}`, clase: "opciones", nombre: `Q${i}`, pregunta: `¿Q${i}?`, opciones }));
  const con = (n) => { const vs = [{ ...V[0], cifras: 3 }, { ...V[1], id: "zona", nombre: "Zona", opciones: zonas }, ...preguntas(n)], l = vs.map((v) => v.id), filas = Array.from({ length: 240 }, (_, i) => Object.fromEntries(l.map((v, k) => [v, k === 0 ? `A${String(i + 1).padStart(3, "0")}` : k === 1 ? `Zona ${(i % 12) + 1}` : `Opción ${(Math.floor(i / 12) % 20) + 1}`]))); return de({ ...e, variables: vs, fuentes: [{ ...fuente("registro", []), preguntas: Object.fromEntries(l.map((v) => [v, "igual"])), columnas: Object.fromEntries(l.map((v) => [v, v])), filas }] }); };
  assert.equal(crucesDePreguntas(con(2)), 18); assert.equal(laminasDe(con(2), HOY).length - laminasDe({ ...con(2), solas: con(2).solas.map((q) => ({ ...q, grupos: [] })) }, HOY).length, 18); assert.equal(crucesDePreguntas(con(4)), 0); // 3 partes de columnas por 3 de filas: 9 por pregunta
});
test("preguntas incluidas: se guardan las que se quitan, y una nueva entra sola", () => {
  const x = { ...e, informe: { sinPreguntas: ["barrio"] } }; assert.deepEqual(preguntasEnInforme(x).map((v) => v.id), ["sede", "trato", "usos", "espera"]); assert.deepEqual(preguntasEnInforme({ ...x, variables: [...V, { ...V[2], id: "otra" }] }).at(-1).id, "otra"); assert.equal(posiblesEnInforme(x).length, 5);
  const y = { ...e, informe: registrarInforme(e, "word", HOY) }; assert.deepEqual(cambiosDesdeInforme(y, "word"), []); assert.deepEqual(cambiosDesdeInforme({ ...y, informe: { ...y.informe, sinPreguntas: ["usos"] } }, "word"), ["las preguntas incluidas"]);
});
test("comentario de una pregunta: cita su cifra, va en el informe y se puede traducir", () => {
  const x = { ...e, informe: { comentarios: { [claveDePregunta("trato")]: "El trato obtuvo {Trato: promedio} y {Trato: Bien} dijo bien." } } }; assert.match(crudo(escribirInforme(de(x), HOY)), /El trato obtuvo 2\.3 y 50\.0 % dijo bien/);
  const t = textosDeInforme(x).find((y) => y.id === "comentario:pregunta:trato"), y = t.poner(x, "en", "Service scored {Trato: promedio}."), { estudio, traducir } = paraInforme(y); assert.match(crudo(archivoEnIngles(escribirInforme(de(estudio), HOY), traducir)), /Service scored 2\.3\./); assert.equal(faltaTraducir(x, "en", "word").informe - faltaTraducir(y, "en", "word").informe, 1);
});
test("inglés: los resultados por pregunta calculan lo mismo y no dejan textos fijos en español", () => {
  const pesado = { ...dos, ponderar: true, fuentes: dos.fuentes.map((f) => ({ ...f, pesos: "fexp", filas: f.filas.map((r, i) => ({ ...r, [PESO]: 1 + i })) })) }, empate = { ...dos, fuentes: [fuente("base", FILAS.slice(0, 4)), fuente("seguimiento", FILAS), fuente("cierre", FILAS)] };
  const muestra = (tipo) => ({ ...e, informe: { muestra: { tipo } } });
  for (const [nombre, x] of [["satisfacción", ESTUDIO_SATISFACCION], ["continuo", e], ["dos", dos], ["pesos", pesado], ["tres", empate], ["empate", { ...e, fuentes: [fuente("registro", FILAS.slice(0, 4))] }], ["una pregunta", { ...e, informe: { sinPreguntas: ids.slice(2) } }], ["todos", muestra("todos")], ["otra", muestra("otra")], ["al azar", muestra("simple")]]) {
    const { estudio, traducir } = paraInforme(x), M = de(estudio); assert.deepEqual(JSON.parse(sinMarcas(JSON.stringify(M))), JSON.parse(JSON.stringify(de(x))), nombre);
    for (const f of [escribirInforme, escribirResumen, escribirPresentacion]) archivoEnIngles(f(M, HOY), traducir); assert.doesNotMatch(paginaEnIngles(escribirLectura(M, HOY), traducir), /[\uE000-\uF8FF]/); assert.deepEqual([...traducir.pendientes.fijos], [], nombre);
  }
});
test("pantallas: sin indicadores se eligen las preguntas, se comenta una y se descargan los cuatro archivos", async () => {
  const a = await abrirApp({ hash: "#entregas-informes", ejemplo: "satisfaccion" }), t = () => nb(a.texto(".impreso")); assert.match(t(), /Resultados por pregunta/); assert.match(t(), /3\.8 de 5 puntos/); assert.doesNotMatch(a.texto("main"), /Indicadores incluidos|Seguimiento/);
  const casilla = (n) => [...a.d.querySelectorAll(".casilla")].find((x) => x.textContent === n).querySelector("input"); const titulos = () => [...a.d.querySelectorAll(".de-pregunta h4")].map((x) => x.textContent); assert.equal(titulos().at(-1), "¿Volvería a la biblioteca?"); await a.pulsar(casilla("Volvería")); assert.equal(titulos().at(-1), "¿Cuántos minutos esperó para que lo atendieran?"); assert.deepEqual(a.trabajo().estudio.informe.sinPreguntas, ["volveria"]); await a.pulsar(casilla("Volvería"));
  await a.escribir("Minutos de espera", "La espera promedio fue {Minutos de espera: promedio} minutos.", [...a.d.querySelectorAll("details")].find((x) => x.querySelector("summary")?.textContent.startsWith("Comentarios por pregunta"))); await a.espera(300); assert.match(t(), /La espera promedio fue 10\.7 minutos\./);
  await a.pulsar("Descargar informe"); assert.match(a.descargas.at(-1).nombre, /^informe-.*\.docx$/); await a.pulsar("Inglés"); assert.match(t(), /Results by question/); await a.pulsar("Español");
  for (const [n, re] of [["Resumen", /Satisfecho/], ["Presentación", /Resultados por pregunta/]]) { await a.pulsar(n); assert.match(a.texto(".informes__previa"), re, n); }
  await a.pulsar("Página"); assert.match(a.d.querySelector(".informes__previa iframe").outerHTML, /¿Qué tan satisfecho/);
  assert.deepEqual(a.errores, []); a.w.close();
});
