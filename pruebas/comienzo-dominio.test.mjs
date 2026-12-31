// La guía "Estudio nuevo": de las preguntas al estudio, con cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { revisarEstudio } from "../src/datos/almacen.js";
import { agregarIndicador, agregarPregunta, borradorNuevo, cambiarIndicador, cambiarPregunta, cambiarTipo, estudioDesde, faltaEnBorrador, indicadorDe, juntoCon, nombreDesdePregunta, nombrePropuesto, plural, quitarOpcion, quitarPregunta, resultadosDePrueba, unidadDicha } from "../src/dominio/medicion/comienzo.js";
import { faltaEn, preguntasDe, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioInicial } from "../src/ejemplo/estudio.js";

const HOY = "2026-12-31", base = () => { const e = estudioInicial("x"); return { ...e, continuo: true, variables: e.variables.map((v) => ({ ...v, auto: true, cifras: 0, pregunta: "" })) }; };
/** con(["texto", "tipo", cambios]...) arma un borrador como lo haría la pantalla. */
const con = (...l) => { let b = { ...borradorNuevo(), uno: "persona", preguntas: [] }; for (const [texto, tipo, c] of l) { const r = agregarPregunta(b); b = cambiarPregunta(cambiarTipo(r.b, r.id, tipo), r.id, { texto, ...c }); } return b; };
const crear = (b) => { assert.equal(faltaEnBorrador(b), ""); const e = estudioDesde(base(), b, HOY); assert.deepEqual(validarEstandar(e), []); for (const i of e.indicadores) assert.equal(faltaEn(e, i), ""); revisarEstudio(structuredClone(e)); assert.ok(xlsform(e, "20261231").length); return e; };
const V = (e, t) => e.variables.find((v) => v.pregunta === t), valor = (e, t, r) => V(e, t).opciones.find((o) => o.rotulo === r).valor;
const ATENCION = "¿Cómo califica la atención?", LOCAL = "¿Cómo califica el local?", VOLVERIA = "¿Volvería?", EDAD = "¿Cuántos años tiene?", MEJORA = "¿Qué mejoraría?";

test("guía: las preguntas bastan. Sin indicadores hay formulario y reparto de respuestas", () => {
  const e = crear(con([VOLVERIA, "sino"], ["¿Cómo se enteró?", "varias", { opciones: ["Radio", "Un amigo", ""] }], [EDAD, "numero"], [MEJORA, "texto"]));
  assert.deepEqual(e.indicadores, []); assert.deepEqual(preguntasDe(e).filter((v) => !v.auto).map((v) => v.id), ["fecha", "volveria", "entero", "anos_tiene"].map((x) => (x === "entero" ? V(e, "¿Cómo se enteró?").id : x)));
  assert.deepEqual(e.control.map((c) => [c.pregunta, c.al, c.de]), [[MEJORA, "tras", V(e, EDAD).id]]); assert.equal(V(e, EDAD).unidad, "años");
  const { indicadores, preguntas: [v, , n] } = resultadosDePrueba(e, [["si", 20], ["si", 30], ["no", 40]].map(([x, a]) => ({ fecha: HOY, volveria: x, [V(e, EDAD).id]: a, [V(e, "¿Cómo se enteró?").id]: "radio" })), HOY);
  assert.deepEqual(indicadores, []); assert.deepEqual(v.filas.map((f) => [f.nombre, f.casos[0]]), [["Sí", 2], ["No", 1]]); assert.equal(n.filas[0].valores[0], 30); // (20 + 30 + 40) / 3
});
test("guía: satisfacción como promedio de dos escalas. (5 + 3) / 2 = 4 y (4 + 2) / 2 = 3 dan 3.5", () => {
  const b = agregarIndicador(con([ATENCION, "escala"], [LOCAL, "escala"], [VOLVERIA, "sino"])); assert.deepEqual([b.indicadores[0].tipo, b.indicadores[0].con], ["promedio", [2]]); assert.equal(nombrePropuesto(b, b.indicadores[0]), "Atención y 1 más: promedio");
  const e = crear(b), r = (a, l) => ({ fecha: HOY, [V(e, ATENCION).id]: valor(e, ATENCION, a), [V(e, LOCAL).id]: valor(e, LOCAL, l), volveria: "si" });
  const x = resultadosDePrueba(e, [r("Muy bueno", "Regular"), r("Bueno", "Malo")], HOY); assert.equal(x.indicadores[0].cuenta.cifra, 3.5); assert.deepEqual(x.preguntas.map((q) => q.id), ["volveria"]); // la que ningún indicador usa se ve aparte
});
test("guía: una sola escala también tiene promedio. 5 y 2 dan 3.5", () => {
  const e = crear(agregarIndicador(con([ATENCION, "escala"]))), x = resultadosDePrueba(e, ["Muy bueno", "Malo"].map((t) => ({ fecha: HOY, [V(e, ATENCION).id]: valor(e, ATENCION, t) })), HOY); assert.equal(x.indicadores[0].cuenta.cifra, 3.5);
});
test("guía: porcentaje. En una escala se proponen las dos últimas respuestas, 1 de 2 es 50 %", () => {
  let b = con([ATENCION, "escala"]); b = { ...b, indicadores: [{ id: 1, ...indicadorDe(b, "porcentaje", 1), meta: 80 }] }; assert.deepEqual(b.indicadores[0].valen, [3, 4]); assert.equal(nombrePropuesto(b, b.indicadores[0]), 'Atención: porcentaje de personas con "Bueno" o "Muy bueno"');
  const e = crear(b), x = resultadosDePrueba(e, ["Bueno", "Regular"].map((t) => ({ fecha: HOY, [V(e, ATENCION).id]: valor(e, ATENCION, t) })), HOY); assert.equal(x.indicadores[0].cuenta.cifra, 50); assert.equal(e.indicadores[0].meta, 80);
});
test("guía: suma de 10 y 5 es 15, su promedio 7.5, y son 2 registros", () => {
  let b = con(["¿Cuántas personas asistieron?", "numero"]); b = { ...b, indicadores: ["suma", "promedio", "conteo"].map((t, k) => ({ id: k + 1, ...indicadorDe(b, t) })) };
  const e = crear(b), id = V(e, "¿Cuántas personas asistieron?").id; assert.deepEqual(resultadosDePrueba(e, [10, 5].map((n) => ({ fecha: HOY, [id]: n })), HOY).indicadores.map((i) => i.cuenta.cifra), [15, 7.5, 2]); assert.equal(e.variables.some((v) => v.conserva), false);
});
test("guía: contar registros no necesita preguntas", () => { const e = crear(agregarIndicador({ ...con(), uno: "taller" })); assert.equal(e.indicadores[0].nombre, "Número de talleres"); assert.equal(resultadosDePrueba(e, [{ fecha: HOY }], HOY).indicadores[0].cuenta.cifra, 1); });
test("guía: dos escalas con distinta cantidad de respuestas no se promedian juntas", () => { const b = con([ATENCION, "escala"], [LOCAL, "escala", { opciones: ["Malo", "Bueno"] }]); assert.deepEqual(juntoCon(b, indicadorDe(b, "promedio", 1)), []); });
test("guía: una escala nueva repite las respuestas de la anterior, y lo escrito se conserva al cambiar de tipo", () => {
  let b = con([ATENCION, "escala", { opciones: ["Nada", "Algo", "Mucho"] }], [LOCAL, "una"]); assert.deepEqual(cambiarTipo(b, 2, "escala").preguntas[1].opciones, ["Nada", "Algo", "Mucho"]);
  b = cambiarPregunta(b, 2, { opciones: ["Uno", "Dos"] }); assert.deepEqual(cambiarTipo(b, 2, "varias").preguntas[1].opciones, ["Uno", "Dos"]); assert.deepEqual(cambiarTipo(b, 2, "sino").preguntas[1].opciones, ["Sí", "No"]);
});
test("guía: quitar una pregunta o una respuesta corrige el indicador que la usaba", () => {
  let b = agregarIndicador(con([ATENCION, "escala"], [LOCAL, "escala"])); assert.deepEqual(quitarPregunta(b, 2).indicadores[0].con, []); assert.deepEqual(quitarPregunta(b, 1).indicadores, []);
  b = con([ATENCION, "escala"]); b = { ...b, indicadores: [{ id: 1, ...indicadorDe(b, "porcentaje", 1) }] }; assert.deepEqual(quitarOpcion(b, 1, 0).indicadores[0].valen, [2, 3]); assert.deepEqual(quitarOpcion(b, 1, 4).indicadores[0].valen, [3]);
});
test("guía: dice lo primero que falta", () => {
  const b = borradorNuevo(), una = (c) => ({ ...b, preguntas: [{ ...b.preguntas[0], ...c }] }); assert.match(faltaEnBorrador(b), /texto de la pregunta 1/); assert.match(faltaEnBorrador({ ...b, preguntas: [] }), /Falta una pregunta/);
  assert.match(faltaEnBorrador(una({ texto: "x" })), /Faltan respuestas/); assert.match(faltaEnBorrador(una({ texto: "x", opciones: ["Sí", "si"] })), /iguales/); assert.match(faltaEnBorrador(una({ texto: "x", tipo: "numero", minimo: 9, maximo: 9 })), /mínimo/);
  const p = agregarIndicador(una({ texto: "¿Color?", opciones: ["Rojo", "Azul"] })); assert.match(faltaEnBorrador(p), /qué respuesta cuenta en "Color"/); assert.equal(faltaEnBorrador(cambiarIndicador(p, 1, { valen: [1] })), ""); assert.equal(estudioDesde(base(), p, HOY), null);
});
test("guía: plural, nombre y unidad que se proponen", () => {
  assert.deepEqual(["taller", "visita de campo", "reunión", "juez", "hogar", ""].map(plural), ["talleres", "visitas de campo", "reuniones", "jueces", "hogares", ""]);
  assert.equal(nombreDesdePregunta("¿Cuántas personas asistieron al taller de hoy?"), "Personas asistieron al taller"); assert.equal(nombreDesdePregunta("¿Qué?"), ""); assert.deepEqual(["¿Cuántos kilos cosechó?", "¿Cuánto ganó el mes pasado?", ""].map(unidadDicha), ["kilos", "", ""]);
});
