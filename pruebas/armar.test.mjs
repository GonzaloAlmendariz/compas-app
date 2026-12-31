// Armado del formulario: tipos, escalas, obligatorias, presentación y cuadros. Resultados escritos a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { leerXlsform } from "../src/datos/leer-xlsform.js";
import { ESCALAS, FRECUENTES, TIPOS_DE_PREGUNTA, anadirOpciones, cambiarTipo, conColumnas, conEscala, cuadroNuevo, insertar, motivoDeTipo, moverOpcion, obligatorias, opcionEspecial, preguntaDeTipo, quitarOpcion, tipoDePregunta, tipoSugerido, sinBlancos, seccionEn, filasNuevas, comoOpciones } from "../src/dominio/medicion/armar.js";
import { renombrar } from "../src/dominio/medicion/editar.js";
import { validarEstandar } from "../src/dominio/medicion/estandar.js";
import { formaDe, formasDe } from "../src/dominio/medicion/formas.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";

const vacio = () => ({ ...estudioVacio("armar"), nombre: "Taller", uno: "asistente", varios: "asistentes", indicadores: [], variables: estudioVacio("armar").variables.filter((v) => v.clase === "codigo") });
const con = (e, tipo, datos, lugar) => { const v = preguntaDeTipo(e, tipo, datos); return { ...e, ...insertar(e, v, lugar) }; }, ids = (e) => e.variables.filter((v) => v.clase !== "codigo").map((v) => v.id), de = (e, id) => e.variables.find((v) => v.id === id), textos = (e, id) => de(e, id).opciones.map((o) => o.rotulo), puntos = (e, id) => de(e, id).opciones.map((o) => o.puntos);
const hoja = (e, n = 0) => { const [c, ...f] = xlsform(e, "1")[n].filas; return f.map((x) => Object.fromEntries(c.map((k, j) => [k, x[j]]))); };

test("armar: una pregunta nueva entra donde se pide y se debe contestar", () => {
  let e = con(con(vacio(), "sino", { id: "a", pregunta: "¿A?" }), "entero", { id: "b", pregunta: "¿B?" });
  e = con(e, "fecha", { id: "c", pregunta: "¿C?" }, { tras: "a" }); e = con(e, "texto", { id: "d", clase: "entero", minimo: 0, maximo: 5, pregunta: "¿D?" }, { antes: "a" });
  assert.deepEqual(ids(e), ["d", "a", "c", "b"]); assert.ok(e.variables.slice(1).every((v) => v.obligatoria && v.conserva)); assert.deepEqual(hoja(e).filter((f) => f.required === "yes").map((f) => f.name).filter((x) => x.length === 1), ["d", "a", "c", "b"]);
});
test("armar: cada tipo se reconoce, y cada pregunta frecuente queda lista", () => {
  for (const { id } of TIPOS_DE_PREGUNTA.filter((t) => t.id !== "cuadro")) assert.equal(tipoDePregunta(preguntaDeTipo(vacio(), id)), id);
  let e = vacio(); for (const f of FRECUENTES.filter((x) => x.tipo !== "texto")) e = { ...e, ...insertar(e, preguntaDeTipo(e, f.tipo, f.datos, f.respuestas)) };
  assert.deepEqual(validarEstandar(e), []);
});
test("armar: la puntuación va como barra y las estrellas como calificación", () => {
  let e = con(con(vacio(), "puntuacion", { id: "p", pregunta: "¿P?" }), "estrellas", { id: "s", pregunta: "¿S?" }); const f = (id) => hoja(e).find((x) => x.name === id);
  assert.deepEqual([f("p").type, f("p").parameters, f("p").appearance], ["range", "start=0 end=10 step=1", ""]); assert.deepEqual([f("s").type, f("s").parameters, f("s").appearance], ["range", "start=1 end=5 step=1", "rating"]);
  assert.equal(formaDe({ ...de(e, "s"), maximo: 20 }), ""); assert.match(formasDe({ ...de(e, "p"), noSabe: 99 })[1].motivo, /no sabe/); // con 99 no cabe en una barra
});
test("armar: la presentación y lo obligatorio vuelven del XLSForm y de la ficha", () => {
  let e = con(vacio(), "escala", { id: "a", pregunta: "¿A?", forma: "fila" }); e = con(e, "opciones", { id: "b", pregunta: "¿B?", forma: "menu", obligatoria: undefined, opciones: [{ valor: "x", rotulo: "X" }, { valor: "y", rotulo: "Y" }] }); e = con(e, "multiple", { id: "c", pregunta: "¿C?", forma: "columnas", opciones: [{ valor: "x", rotulo: "X" }, { valor: "y", rotulo: "Y" }] }); e = con(e, "estrellas", { id: "d", pregunta: "¿D?" }); e = con(e, "puntuacion", { id: "e", pregunta: "¿E?" });
  assert.deepEqual(hoja(e).filter((f) => f.name.length === 1).map((f) => f.appearance), ["likert", "minimal", "columns", "rating", ""]);
  const saca = (l) => l.filter((v) => v.clase !== "codigo").map((v) => [v.id, v.forma ?? "", Boolean(v.obligatoria)]), espera = [["a", "fila", true], ["b", "menu", false], ["c", "columnas", true], ["d", "estrellas", true], ["e", "barra", true]];
  assert.deepEqual(saca(leerXlsform(xlsform(e, "1")).preguntas.map((x) => x.variable)), espera);
  const i = { ...e, indicadores: [{ id: "i_1", nombre: "Uno", origen: "Equipo técnico", meta: null, tipo: "porcentaje", une: "todas", cond: [{ id: "k", v: "b", vals: ["x"] }], base: [], num: null, den: null }] }; assert.deepEqual(saca(fichaDesdeHojas(hojasDeFicha(i)).variables), espera);
});
test("armar: cambiar el tipo conserva el texto, el lugar y las opciones", () => {
  let e = con(vacio(), "opciones", { id: "a", pregunta: "¿A?", opciones: ["Mal", "Bien", "No sabe"].map((r) => ({ valor: r.toLowerCase().replace(" ", "_"), rotulo: r })) }); e = con(e, "entero", { id: "b", pregunta: "¿B?" });
  const x = cambiarTipo(e, "a", "escala"); assert.deepEqual(puntos(x, "a"), [1, 2, undefined]); assert.equal(de(x, "a").opciones[2].sinDato, true); assert.equal(de(x, "a").pregunta, "¿A?");
  assert.deepEqual(textos(cambiarTipo(x, "a", "multiple"), "a"), ["Mal", "Bien", "No sabe"]); assert.deepEqual(puntos(cambiarTipo(x, "a", "opciones"), "a"), [undefined, undefined, undefined]);
  const n = cambiarTipo(e, "a", "entero"); assert.deepEqual([de(n, "a").clase, de(n, "a").opciones, de(n, "a").pregunta, ids(n)], ["entero", undefined, "¿A?", ["a", "b"]]);
  assert.equal(de(cambiarTipo(e, "b", "estrellas"), "b").maximo, 5); assert.equal(de(cambiarTipo(con(vacio(), "sino", { id: "a" }), "a", "escala"), "a").opciones.length, 5);
  const usada = { ...e, variables: e.variables.map((v) => (v.id === "b" ? { ...v, si: { v: "a", vals: ["mal"] } } : v)) }; assert.ok(motivoDeTipo(usada, "a", "entero")); assert.equal(motivoDeTipo(usada, "a", "multiple"), ""); assert.equal(cambiarTipo(usada, "a", "entero"), usada);
});
test("armar: opciones que se añaden, se mueven y se quitan, con sus puntos en orden", () => {
  let e = con(vacio(), "escala", { id: "a", pregunta: "¿A?" }); e = conEscala(e, "a", "calidad"); assert.deepEqual(textos(e, "a"), ESCALAS[2].respuestas);
  e = opcionEspecial(e, "a", "no sabe"); assert.equal(de(e, "a").opciones.at(-1).sinDato, true); e = anadirOpciones(e, "a", ["Excelente"]); assert.deepEqual(textos(e, "a").slice(-3), ["Muy bueno", "Excelente", "No sabe"]); assert.deepEqual(puntos(e, "a"), [1, 2, 3, 4, 5, 6, undefined]);
  e = moverOpcion(e, "a", "excelente", "muy_malo", "antes"); assert.deepEqual([textos(e, "a")[0], ...puntos(e, "a").slice(0, 3)], ["Excelente", 1, 2, 3]); e = quitarOpcion(e, "a", "excelente"); assert.deepEqual(puntos(e, "a"), [1, 2, 3, 4, 5, undefined]);
  const propios = { ...e, variables: e.variables.map((v) => (v.id === "a" ? { ...v, opciones: v.opciones.map((o, k) => (o.sinDato ? o : { ...o, puntos: k * 25 })) } : v)) }; assert.deepEqual(puntos(moverOpcion(propios, "a", "malo", "muy_malo", "antes"), "a"), [25, 0, 50, 75, 100, undefined]); // puestos por una persona: siguen a su opción
  assert.deepEqual(textos(conEscala(e, "a", "frecuencia"), "a"), [...ESCALAS[3].respuestas, "No sabe"]);
  const m = opcionEspecial(opcionEspecial(con(vacio(), "sino", { id: "a" }), "a", "no sabe"), "a", "otro"); assert.deepEqual(textos(m, "a"), ["Sí", "No", "Otro", "No sabe"]);
});
test("armar: en un cuadro las respuestas cambian en todas sus preguntas", () => {
  const e = con(vacio(), "sino", { id: "a", pregunta: "¿A?" }), c = cuadroNuevo(e, { antes: "a" }); let y = { ...e, ...c.cambio }; assert.deepEqual(ids(y).at(-1), "a"); assert.equal(ids(y).length, 4);
  y = { ...y, variables: y.variables.map((v, k) => (v.seccion ? { ...v, pregunta: `¿Fila ${k}?` } : v)), secciones: y.secciones.map((s) => ({ ...s, nombre: "Atención" })) };
  assert.equal(hoja(y).find((f) => f.type === "begin_group").appearance, "table-list"); y = quitarOpcion(y, c.primera, "muy_satisfecho"); y = anadirOpciones(y, c.primera, ["Feliz"]);
  for (const id of ids(y).slice(0, 3)) assert.deepEqual([textos(y, id).at(-1), ...puntos(y, id)], ["Feliz", 1, 2, 3, 4, 5]); assert.equal(hoja(y).find((f) => f.type === "begin_group").appearance, "table-list"); assert.deepEqual(validarEstandar(y), []);
});
test("armar: la columna sale de la pregunta y alcanza a lo que la usa", () => {
  let e = con(vacio(), "entero", { pregunta: "¿Cuántos minutos esperó en la cola?" }); const [a] = ids(e); e = con(e, "sino", { pregunta: "¿Y?", si: { v: a, op: ">=", n: 3 } });
  const r = conColumnas(e, renombrar); assert.deepEqual(ids(r.e)[0], "minutos_espero_cola"); assert.equal(r.e.variables[2].si.v, "minutos_espero_cola"); assert.equal(r.cambios.get(a), "minutos_espero_cola"); assert.deepEqual(obligatorias(r.e, false).variables.filter((v) => v.obligatoria), []);
});
test("armar: el texto de la pregunta sugiere su tipo", () => {
  const s = Object.fromEntries(["¿Cuántos hijos tiene?", "¿Qué día fue la visita?", "¿Qué tan satisfecho quedó?", "Del 0 al 10, ¿lo recomendaría?", "¿Cuáles de estos usa?", "¿Dónde vive?"].map((t) => [t, tipoSugerido(t)]));
  assert.deepEqual(Object.values(s), ["entero", "fecha", "escala", "puntuacion", "multiple", null]);
});

test("armar: al dejar una pregunta se van las opciones y las filas en blanco, si las escritas bastan", () => {
  const o = (l) => comoOpciones(l), base = { indicadores: [], secciones: [{ id: "s", nombre: "Trato", pantalla: true, tabla: true }], fuentes: [], fijada: null }, q = (id, pregunta, l, seccion = null) => ({ id, clase: "opciones", nombre: "", pregunta, ayuda: "", conserva: true, seccion, opciones: o(l) });
  const e = { ...base, variables: [q("a", "¿Sede?", ["Norte", "", "Sur", ""]), q("b", "¿Otra?", ["Uno", ""]), q("f1", "Local", ["Sí", "No"], "s"), q("f2", "Trato", ["Sí", "No"], "s"), q("f3", "", ["Sí", "No"], "s")] }, x = sinBlancos(e);
  assert.deepEqual(x.variables.map((v) => [v.id, v.opciones.map((y) => y.rotulo).join("|")]), [["a", "Norte|Sur"], ["b", "Uno|"], ["f1", "Sí|No"], ["f2", "Sí|No"]]);
  assert.equal(sinBlancos(e, (id) => id !== "a" && id !== "f3"), e); // la que se está escribiendo no se toca
  const s = seccionEn({ ...e, variables: e.variables.slice(0, 2) }, "a"); assert.deepEqual([s.n, s.cambio.variables.map((v) => v.seccion)], [1, [null, s.id]]);
  const f = filasNuevas(e, "f1", ["Horario", "Precio"]); assert.deepEqual(f.variables.slice(2).map((v) => v.pregunta), ["Local", "Horario", "Precio", "Trato", ""]); assert.deepEqual(f.variables[3].opciones, e.variables[2].opciones);
});
