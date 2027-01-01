// Una encuesta sencilla, de principio a fin: fecha que se registra sola y preguntas según la respuesta. Resultados escritos a mano.
import { traductor } from "../src/textos/traductor.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
import { codigoAuto } from "../src/datos/fuentes.js";
import { leerXlsform } from "../src/datos/leer-xlsform.js";
import { cambiarTipo, gruposDeRespuesta, insertar, obligatorias, preguntaDeTipo, preguntaSegun } from "../src/dominio/medicion/armar.js";
import { estudioNuevo } from "../src/dominio/medicion/comienzo.js";
import { cuantasPreguntas, erroresDeControl } from "../src/dominio/medicion/control.js";
import { numerosDe } from "../src/dominio/medicion/en-orden.js";
import { validarEstandar, variableDe } from "../src/dominio/medicion/estandar.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { porPregunta } from "../src/dominio/medicion/por-pregunta.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";

const vacio = () => { const e = estudioVacio(); return { ...e, continuo: true, variables: e.variables.map((v) => (v.clase === "codigo" ? { ...v, auto: true, prefijo: "", cifras: 0 } : v)) }; };
const nuevo = () => estudioNuevo(vacio(), { estudio: "Obra", uno: "asistente", varios: null }, "2027-01-01");
const con = (e, tipo, datos, respuestas) => { const v = preguntaDeTipo(e, tipo, datos, respuestas); return { ...e, ...insertar(e, v) }; };
const filas = (e) => { const [cab, ...l] = xlsform(e, "1")[0].filas; return l.map((f) => Object.fromEntries(cab.map((c, j) => [c, f[j]]))); };

test("sencilla: la fecha la pone el formulario, no se cuenta ni se numera, y va en Kobo con su nombre", () => {
  const e = con(nuevo(), "escala", { id: "gusto", pregunta: "¿Qué tan satisfecho quedó?" }), l = filas(e);
  assert.equal(cuantasPreguntas(e), 1); assert.deepEqual([...numerosDe(e)], [["gusto", 1]]);
  assert.deepEqual(l.map((f) => [f.type, f.name]), [["start", "start"], ["end", "end"], ["today", "fecha"], ["select_one gusto_op", "gusto"]]);
  assert.equal(variableDe({ ...e, ...obligatorias(e, true) }, "fecha").obligatoria, undefined); assert.deepEqual(validarEstandar(e).filter((x) => x.variable === "fecha"), []);
  // Al preguntarla, vuelve a ser la primera pregunta
  const y = { ...e, variables: e.variables.map((v) => (v.id === "fecha" ? { ...v, auto: undefined, obligatoria: true } : v)) };
  assert.equal(cuantasPreguntas(y), 2); assert.deepEqual(filas(y).slice(2).map((f) => [f.type, f.name]), [["date", "fecha"], ["select_one gusto_op", "gusto"]]);
  assert.equal(variableDe(cambiarTipo({ ...e, fecha: null }, "fecha", "entero"), "fecha").auto, undefined); // un número no se pone solo
});
test("sencilla: un formulario que solo registra la fecha del día la trae como fecha del registro, y con otra fecha no", () => {
  const e = con(nuevo(), "sino", { id: "volveria", pregunta: "¿Volvería?" }), x = leerXlsform(xlsform(e, "1"));
  assert.deepEqual(x.preguntas.map((p) => [p.variable.id, Boolean(p.variable.auto)]), [["fecha", true], ["volveria", false]]);
  const y = leerXlsform([{ nombre: "survey", filas: [["type", "name", "label"], ["today", "hoy", ""], ["date", "visita", "Fecha de la visita"], ["integer", "n", "N"]] }]);
  assert.deepEqual(y.preguntas.map((p) => p.variable.id), ["n"]);
});
test("sencilla: las respuestas bajas y altas de una escala abren otra pregunta", () => {
  let e = con(nuevo(), "escala", { id: "gusto", pregunta: "¿Qué tan satisfecho quedó?" }); e = con(e, "sino", { id: "volveria", pregunta: "¿Volvería?" });
  const g = gruposDeRespuesta(variableDe(e, "gusto")); assert.deepEqual(g.map((x) => [x.id, x.nombre, x.condicion.vals]), [["bajas", "Muy insatisfecho o Insatisfecho", ["muy_insatisfecho", "insatisfecho"]], ["altas", "Satisfecho o Muy satisfecho", ["satisfecho", "muy_satisfecho"]]]);
  e = { ...e, ...preguntaSegun(e, "gusto", g[0]).cambio }; const r = preguntaSegun(e, "gusto", g[1], "multiple"); e = { ...e, ...r.cambio, variables: r.cambio.variables.map((v) => (v.id === r.lugar.id ? { ...v, id: "mejor", opciones: [{ valor: "a", rotulo: "Actuación" }, { valor: "b", rotulo: "Música" }] } : v)) };
  e = { ...e, ...preguntaSegun(e, "gusto", g[1], "opciones").cambio }; assert.deepEqual(e.variables.slice(2).map((v) => v.id), ["gusto", "mejor", "variable", "volveria"]); // después de la que ya abría
  const l = filas({ ...e, variables: e.variables.filter((v) => v.id !== "variable") }); assert.deepEqual(erroresDeControl(e), []);
  assert.deepEqual(l.slice(3).map((f) => [f.name, f.label, f.relevant]), [["gusto", "¿Qué tan satisfecho quedó?", ""], ["texto", "¿Por qué no le gustó?", "${gusto} = 'muy_insatisfecho' or ${gusto} = 'insatisfecho'"], ["mejor", "¿Qué fue lo que más le gustó?", "${gusto} = 'satisfecho' or ${gusto} = 'muy_satisfecho'"], ["volveria", "¿Volvería?", ""]]);
});
test("sencilla: los cortes de una puntuación, de las estrellas y de un sí o no", () => {
  const de = (tipo, x, r) => { const e = nuevo(); return gruposDeRespuesta({ ...preguntaDeTipo(e, tipo, x, r) }).map((g) => [g.nombre, g.condicion.op ?? g.condicion.vals.join(), g.condicion.n ?? g.pregunta]); };
  assert.deepEqual(de("puntuacion"), [["De 0 a 6", "<=", 6], ["De 9 a 10", ">=", 9]]); assert.deepEqual(de("estrellas"), [["De 1 a 2", "<=", 2], ["De 4 a 5", ">=", 4]]);
  assert.deepEqual(de("sino"), [["Sí", "si", ""], ["No", "no", "¿Por qué no?"]]); assert.deepEqual(de("entero"), []); assert.deepEqual(de("opciones"), []); // sin texto en sus opciones, todavía no
  assert.deepEqual(de("escala", {}, ["Nunca", "A veces", "Siempre"]).map((x) => x[0]), ["Nunca", "Siempre"]);
});
// Cinco asistentes: dos la primera semana, ninguno la segunda y tres la tercera
const conRespuestas = (paso = "") => {
  let e = con(nuevo(), "escala", { id: "gusto", pregunta: "¿Qué tan satisfecho quedó?" }); e = con(e, "sino", { id: "volveria", pregunta: "¿Volvería?" }); e = con(e, "puntuacion", { id: "nota", pregunta: "Del 0 al 10" }); e = con(e, "multiple", { id: "varias", pregunta: "¿Qué le gustó?" }, ["Música", "Luces"]);
  const ids = ["fecha", "gusto", "volveria", "nota", "varias"], f = [["2026-11-03", "satisfecho", "si", "8", "musica"], ["2026-11-08", "insatisfecho", "no", "4", "luces"], ["2026-11-16", "muy_satisfecho", "si", "10", "musica"], ["2026-11-20", "satisfecho", "si", "9", "luces"], ["2026-11-22", "", "no", "", ""]];
  e = { ...e, fuentes: [{ id: "k", nombre: "Kobo", archivo: "k.xlsx", cargada: "2026-11-23", medicion: "registro", preguntas: Object.fromEntries(ids.map((id) => [id, "igual"])), sinOpciones: {}, columnas: Object.fromEntries(ids.map((id) => [id, id])), filas: f.map((x, k) => ({ codigo: codigoAuto("k", k + 1), ...Object.fromEntries(ids.map((id, j) => [id, x[j]])) })) }] };
  return { e, r: porPregunta(e, ordenar(e), "registro", { paso }) };
};
test("sencilla: cada pregunta con su cifra por semana, y una semana sin respuestas queda en blanco", () => {
  const { r } = conRespuestas(), de = (id) => r.preguntas.find((q) => q.v.id === id).evolucion;
  assert.deepEqual(r.llegada.periodos.map((p) => [p.corto, p.n]), [["2 nov", 2], ["9 nov", 0], ["16 nov", 3]]); // las semanas empiezan el lunes
  assert.deepEqual(de("gusto").periodos.map((p) => [p.n, p.valor]), [[2, 3], [0, null], [2, 4.5]]); // (4 + 2) / 2 y (5 + 4) / 2: quien no contestó no entra
  assert.deepEqual([de("gusto").minimo, de("gusto").maximo, de("gusto").medida], [1, 5, "puntos"]);
  assert.deepEqual(de("volveria").periodos.map((p) => p.valor && Math.round(p.valor * 10) / 10), [50, null, 66.7]); assert.equal(de("volveria").respuesta, "Sí");
  assert.deepEqual(de("nota").periodos.map((p) => p.valor), [6, null, 9.5]); assert.deepEqual([de("nota").minimo, de("nota").maximo], [0, 10]); assert.equal(de("varias"), null);
});
test("sencilla: por mes hay un solo periodo y no se dibuja evolución. Sin pedirla, tampoco se calcula", () => {
  const { e, r } = conRespuestas("mes"); assert.equal(r.llegada, null); assert.ok(r.preguntas.every((q) => q.evolucion === null));
  assert.equal(porPregunta(e, ordenar(e), "registro").preguntas[0].evolucion, null);
});

test("los informes llevan la cifra de cada semana, con su base, y sin los periodos no la llevan", async () => {
  const [{ informe }, { ordenar }, { ESTUDIO_TEATRO }, { evolucionDelInforme }, { laminasDe, escribirPresentacion }, { escribirInforme }, { escribirLectura }] = await Promise.all(["../src/dominio/medicion/informe.js", "../src/dominio/medicion/ordenar.js", "../src/ejemplo/teatro.js", "../src/datos/preguntas-informe.js", "../src/datos/pptx.js", "../src/datos/docx.js", "../src/datos/lectura-html.js"].map((x) => import(x)));
  const o = ordenar(ESTUDIO_TEATRO), M = informe(ESTUDIO_TEATRO, o, "2026-12-21"), q = M.solas.find((x) => x.id === "satisfaccion"), x = evolucionDelInforme(q);
  // La primera semana, a mano: la suma de los puntos entre quienes respondieron
  const puntos = ["Muy insatisfecho", "Insatisfecho", "Ni satisfecho ni insatisfecho", "Satisfecho", "Muy satisfecho"], l = ESTUDIO_TEATRO.fuentes[0].filas.filter((f) => f.fecha < "2026-11-02").map((f) => puntos.indexOf(f.satisfaccion) + 1);
  assert.equal(l.length, 11); assert.equal(q.evolucion.periodos.length, 8); assert.ok(Math.abs(q.evolucion.periodos[0].valor - l.reduce((a, b) => a + b) / 11) < 1e-9);
  assert.equal(x.titulo, "Promedio por semana"); assert.equal(x.nota, "Base por semana: 11, 14, 18, 21, 20, 24, 22, 27."); assert.equal(traductor()(x.nota), "Base by week: 11, 14, 18, 21, 20, 24, 22, 27."); assert.deepEqual(x.g.filas[0], ["Semana", "Cifra"]);
  assert.ok(laminasDe(M, "2026-12-21").some((p) => JSON.stringify(p).includes("Promedio por semana")));
  assert.ok(escribirPresentacion(M, "2026-12-21").length && escribirInforme(M, "2026-12-21").length); assert.match(escribirLectura(M, "2026-12-21"), /Promedio por semana[\s\S]*<polyline/);
  assert.ok(informe(ESTUDIO_TEATRO, o, "2026-12-21", ["periodos"]).solas.every((y) => y.evolucion === null));
});
