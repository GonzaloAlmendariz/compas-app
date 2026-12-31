// "Otro, ¿cuál?": del formulario a la cifra.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { armarFuente, emparejar } from "../src/datos/fuentes.js";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { campoDe, laQuePide } from "../src/dominio/medicion/especificar.js";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { leer, ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { guardarRegistro, crearTranscripcion } from "../src/dominio/medicion/transcripcion.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";

const ops = (...l) => l.map(([valor, rotulo, x]) => ({ valor, rotulo, ...x }));
const estudio = () => { const e = estudioVacio("x"); return { ...e, nombre: "Agua", variables: [e.variables[0],
  { id: "agua", clase: "opciones", nombre: "Fuente", pregunta: "¿De dónde viene el agua?", ayuda: "", opciones: ops(["red", "Red pública"], ["pozo", "Pozo protegido"], ["otro", "Otro", { especifica: true }]) },
  { id: "usos", clase: "multiple", nombre: "Usos", pregunta: "¿Para qué la usa?", ayuda: "", opciones: ops(["beber", "Beber"], ["riego", "Riego"], ["otro", "Otro uso", { especifica: true }]) }],
indicadores: [{ ...e.indicadores[0], id: "i_1", nombre: "Hogares con red", cond: [{ id: "c", v: "agua", vals: ["red"] }] }, { ...e.indicadores[0], id: "i_2", nombre: "Riegan", cond: [{ id: "d", v: "usos", vals: ["riego"] }] }] }; };

test("especificar: el formulario abre un texto con esa opción, y al leerlo vuelve igual", () => {
  const e = estudio(), h = xlsform(e, "1"), f = (n) => h[0].filas.find((x) => x[1] === n);
  assert.deepEqual([f("agua_otro")[0], f("agua_otro")[2], f("agua_otro")[5]], ["text", "Otro: ¿cuál?", "${agua} = 'otro'"]); assert.equal(f("usos_otro")[5], "selected(${usos}, 'otro')");
  const x = leerXlsform(h), r = traerPreguntas(estudioVacio("x"), x, ["agua", "usos"]).estudio; assert.deepEqual(r.variables.slice(-2).map((v) => v.opciones), e.variables.slice(1).map((v) => v.opciones)); assert.equal(x.control.length, 0);
  const s = [["type", "name", "label", "relevant"], ["select_one f", "origen", "Origen"], ["text", "origen_esp", "Especifique", "${origen}='96'"]], c = [["list_name", "name", "label"], ["f", "1", "Red"], ["f", "96", "Otra fuente"]], y = leerXlsform([{ nombre: "survey", filas: s }, { nombre: "choices", filas: c }]).preguntas[0].variable;
  assert.deepEqual(laQuePide(y), { valor: "96", rotulo: "Otra fuente", especifica: true, campo: "origen_esp" }); assert.equal(campoDe({ variables: [y], indicadores: [] }, y), "origen_esp");
  assert.deepEqual(fichaDesdeHojas(hojasDeFicha(e)).variables[1].opciones, e.variables[1].opciones);
});
test("especificar: lo escrito va a Revisión con una propuesta y una decisión vale para toda la fuente", () => {
  const [, f, u] = estudio().variables, p = (v, t) => leer(v, t).propuesta?.valor;
  assert.equal(p(f, "Otro: red pública"), "red"); assert.equal(p(f, "otro: pozo"), "pozo"); assert.equal(p(f, "Otro: camión cisterna"), "otro"); assert.equal(leer(f, "Otro").valor, "otro");
  assert.equal(p(u, "beber otro: riego"), "beber riego"); assert.equal(p(u, "Beber; Otro uso: lavar"), "beber otro"); assert.equal(leer(u, "beber otro").valor, "beber otro");
  const filas = [["codigo", "agua", "agua_otro", "usos", "usos_otro"], ["001", "red", "", "beber", ""], ["002", "otro", "Red pública", "beber otro", "lavar"], ["003", "otro", "Red publica", "riego", ""], ["004", "pozo", "no aplica", "beber", ""], ["005", "otro", "", "otro", "riego"]];
  const e = estudio(), hoja = { nombre: "d", filas }, columnas = Object.fromEntries(Object.entries(emparejar(e, hoja)).map(([v, x]) => [v, x.columna])); assert.deepEqual(columnas, { codigo: 0, agua: 1, usos: 3 });
  const con = { ...e, fuentes: [armarFuente(e, { hoja, columnas, nombre: "Kobo", archivo: "k.xlsx", medicion: "base", pregunta: "igual" })] }, cifra = (x, i) => { const c = calcular(conIndicador(x, i), ordenar(x), "base"); return [c.si, c.conDato, c.pendientes]; };
  assert.deepEqual(con.fuentes[0].filas.map((x) => x.agua), ["red", "otro: Red pública", "otro: Red publica", "pozo", "otro"]); // lo que no viene de "Otro" no se junta
  const rev = revision(con, ordenar(con)).pendientes; assert.deepEqual(rev.map((l) => [l.crudo, l.registros.length]), [["otro: Red pública", 2], ["beber otro: lavar", 1], ["otro: riego", 1]]); assert.deepEqual(cifra(con, "i_1"), [1, 3, 2]);
  const listo = { ...con, valores: Object.fromEntries(rev.map((l) => [l.clave, { valor: l.propuesta.valor, autor: "Ana", fecha: "2026-12-31", motivo: "" }])) }; assert.deepEqual(cifra(listo, "i_1"), [3, 5, 0]); assert.deepEqual(cifra(listo, "i_2"), [2, 5, 0]);
  // Con los textos del formulario en vez de los nombres, y dos preguntas con el mismo rótulo
  const textos = { nombre: "d", filas: [["codigo", "¿De dónde viene el agua?", "Otro: ¿cuál?"], ["001", "Otro", "cisterna"]] }, t = armarFuente(e, { hoja: textos, columnas: { codigo: 0, agua: 1 }, nombre: "T", archivo: "", medicion: "base", pregunta: "igual" }); assert.equal(t.filas[0].agua, "Otro: cisterna");
});
test("especificar: al transcribir queda junto a la respuesta", () => {
  const e = estudio(), f = crearTranscripcion(e, { nombre: "Fichas", medicion: "base", fecha: "2026-12-31" }), r = guardarRegistro({ ...e, fuentes: [f] }, f, { respuestas: { codigo: "001", agua: "Otro: vecino", usos: "beber" }, persona: "Ana", fecha: "2026-12-31" });
  assert.equal(r.fuentes[0].filas[0].agua, "Otro: vecino");
});
