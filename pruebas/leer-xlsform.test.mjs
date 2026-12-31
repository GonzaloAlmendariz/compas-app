// Lectura de un XLSForm existente. El formulario es inventado y usa las formas de escribir que admite Kobo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { leerCondicion, leerCondiciones, leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { validarEstandar, variableDe } from "../src/dominio/medicion/estandar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";
import { huertos } from "./huertos.mjs";

const HOJAS = [
  { nombre: "survey", filas: [["type", "name", "label::English (en)", "label::Español (es)", "relevant", "constraint", "calculation"],
    ["start", "start"], ["text", "cod_escuela", "Code", "Código de la escuela"], ["text", "director", "Head", "Nombre de quien dirige"],
    ["begin group", "Aulas-A", "Rooms", "Aulas"],
    ["integer", "aulas", "Rooms", "¿Cuántas aulas hay?", "", ".>=1 and .<41"], ["decimal", "area_total", "Area", "Área construida", "", ""], ["select_one sn", "agua", "Water", "¿Tiene agua?"],
    ["select_multiple fuente", "de_donde", "From", "¿De dónde?", "${agua}='1'", "not(selected(., 'nada') and count-selected(.) > 1)"], ["end group"],
    ["begin_group", "bano", "", "Baños", "selected(${de_donde}, 'red') or selected(${de_donde},'pozo')"], ["integer", "banos", "", "¿Cuántos baños?", "${aulas} > 3 and ${agua} = '1'", ". >= 0 and . <= 30"], ["end_group"],
    ["begin_repeat", "alumno", "", "Alumno"], ["integer", "edad", "", "Edad"], ["end_repeat"],
    ["calculate", "aulas_por_bano", "", "", "", "", "if(${banos} != '' and ${aulas} != '', ${aulas} div ${banos}, '')"], ["calculate", "raro", "", "", "", "", "sum(${aulas})"], ["select_one falta", "x", "", "Sin lista"]] },
  { nombre: "choices", filas: [["list_name", "name", "label::English (en)", "label::Español (es)"], ["sn", "1", "Yes", "Sí"], ["sn", "0", "No", "No"], ["fuente", "red", "", "Red"], ["fuente", "pozo", "", "Pozo"], ["fuente", "nada", "", "Ninguna"]] },
  { nombre: "settings", filas: [["form_title", "default_language"], ["Escuelas", "Español (es)"]] }];

test("leer XLSForm: preguntas, opciones, límites y secciones", () => {
  const x = leerXlsform(HOJAS), de = (id) => x.preguntas.find((p) => p.variable.id === id);
  assert.equal(x.nombre, "Escuelas"); assert.deepEqual(x.preguntas.map((p) => p.variable.id), ["aulas", "area_total", "agua", "de_donde", "banos", "aulas_por_bano"]);
  assert.deepEqual([de("aulas").variable.minimo, de("aulas").variable.maximo, de("aulas").variable.pregunta], [1, 40, "¿Cuántas aulas hay?"]); // menor que 41
  assert.ok(de("area_total").variable.decimales); assert.match(de("area_total").avisos[0], /No tenía límites/);
  assert.deepEqual(de("de_donde").variable.si, { v: "agua", vals: ["1"] }); assert.deepEqual(de("de_donde").variable.opciones[2], { valor: "nada", rotulo: "Ninguna", sola: true });
  assert.deepEqual(x.secciones.map((s) => [s.nombre, s.si]), [["Aulas", null], ["Baños", { v: "de_donde", vals: ["red", "pozo"] }]]);
  const b = de("banos").variable; assert.deepEqual([b.si, b.ademas], [{ v: "aulas", op: ">=", n: 4 }, [{ v: "agua", vals: ["1"] }]]); // dos preguntas: deben cumplirse las dos
  assert.deepEqual([de("aulas_por_bano").variable.a, de("aulas_por_bano").variable.op], ["aulas", "div"]); assert.equal(x.codigo.id, "cod_escuela");
  assert.deepEqual(x.omitidas.map((o) => o.motivo), ["Texto abierto", 'Está en un grupo que se repite, "Alumno"', "Cálculo que no es una operación entre dos preguntas numéricas", 'Falta su lista de opciones, "falta"']);
});
test("leer XLSForm: condiciones que se entienden y las que no", () => {
  const vs = [{ id: "a", clase: "opciones", opciones: [{ valor: "x" }, { valor: "y" }, { valor: "z" }] }, { id: "m", clase: "multiple", opciones: [{ valor: "p" }, { valor: "q" }] }, { id: "n", clase: "entero" }, { id: "d", clase: "entero", decimales: true }], c = (t) => leerCondicion(t, (id) => vs.find((v) => v.id === id));
  assert.deepEqual(c("${a} = 'z' or (${a}=\"x\")"), { v: "a", vals: ["x", "z"] }); assert.deepEqual(c("${a} != 'y'"), { v: "a", vals: ["x", "z"] }); assert.deepEqual(c("not(selected(${a}, 'x')) and ${a} != 'y'"), { v: "a", vals: ["z"] });
  assert.deepEqual(c("(selected(${m}, 'p') and selected(${m}, 'q'))"), { v: "m", vals: ["p", "q"], todas: true }); assert.deepEqual(c("${n} > 3"), { v: "n", op: ">=", n: 4 }); assert.deepEqual(c("(${n} != '' and ${n} >= 2)"), { v: "n", op: ">=", n: 2 });
  for (const t of ["${a}='x' or ${n} > 3", "${d} > 3", "${a}='x' and ${a}='y'", "not(selected(${m}, 'p'))", "${otra} = 'x'", "${n} > 3 and ${n} < 9", "${a} != 'x' or ${a} != 'y'", "count-selected(${m}) > 1", ""]) assert.equal(c(t), null, t);
});
test("leer XLSForm: varias condiciones a la vez, y secciones dentro de otras", () => {
  const vs = [{ id: "a", clase: "opciones", opciones: [{ valor: "x" }, { valor: "y" }, { valor: "z" }] }, { id: "n", clase: "entero" }], c = (t) => leerCondiciones(t, (id) => vs.find((v) => v.id === id));
  assert.deepEqual(c("${n} > 3 and ${n} < 9"), [{ v: "n", op: ">=", n: 4 }, { v: "n", op: "<=", n: 8 }]); assert.deepEqual(c("${a} != 'x' and ${n} >= 1 and ${a} != 'y'"), [{ v: "a", vals: ["z"] }, { v: "n", op: ">=", n: 1 }]);
  assert.equal(c("${n} > 3 and ${otra} = '1'"), null); assert.equal(c("${n} > 3 or ${a} = 'x'"), null); assert.equal(c("${n} > 3 and (${n} > 5 or ${a} = 'x')"), null);
  const survey = [["type", "name", "label", "relevant"], ["integer", "n", "N"], ["begin_group", "g", "Afuera", "${n} >= 1"], ["begin_group", "h", "Adentro", "${n} <= 5"], ["integer", "m", "M"], ["end_group"], ["end_group"]];
  assert.deepEqual(leerXlsform([{ nombre: "survey", filas: survey }]).secciones[1], { id: "h", nombre: "Adentro", si: { v: "n", op: ">=", n: 1 }, ademas: [{ v: "n", op: "<=", n: 5 }] });
});
test("leer XLSForm: el que genera Compás vuelve con las mismas preguntas", () => {
  for (const e of [huertos(), { ...structuredClone(ESTUDIO_EJEMPLO), secciones: [] , variables: ESTUDIO_EJEMPLO.variables.map(({ seccion, ...v }) => v) }]) {
    const x = leerXlsform(xlsform(e, "1")), r = traerPreguntas({ ...estudioVacio("x"), variables: [e.variables[0]] }, x, x.preguntas.map((p) => p.variable.id)).estudio, limpia = ({ id, clase, pregunta, opciones, minimo, maximo, si, ademas }) => ({ id, clase, pregunta, opciones, minimo, maximo, si: si ?? null, ademas });
    for (const v of r.variables.slice(1)) assert.deepEqual(limpia(v), limpia(variableDe(e, v.id))); assert.ok(x.preguntas.every((p) => !p.avisos.length));
  }
});
test("leer XLSForm: traer una pregunta trae las que necesita, y no toca las que ya están", () => {
  const x = leerXlsform(HOJAS), e = estudioVacio("x"), r = traerPreguntas(e, x, ["banos"], true);
  assert.deepEqual(r.estudio.variables.map((v) => v.id), ["cod_escuela", "respuesta", "aulas", "agua", "de_donde", "banos"]); assert.equal(r.nuevas, 4); assert.deepEqual(r.estudio.secciones.map((s) => s.nombre), ["Aulas", "Baños"]);
  const s = traerPreguntas(r.estudio, x, ["banos", "area_total"]); assert.equal(s.nuevas, 1); assert.equal(s.estudio.variables.filter((v) => v.id === "banos").length, 1);
  assert.ok(validarEstandar({ ...r.estudio, indicadores: [{ ...e.indicadores[0], nombre: "Con baño", cond: [{ id: "c", v: "banos", op: ">=", n: 1 }] }], uno: "escuela", varios: "escuelas" }).length === 0);
});
test("leer XLSForm: un archivo que no lo es lo dice", () => {
  assert.throws(() => leerXlsform([{ nombre: "Hoja1", filas: [["a"]] }]), /falta la hoja "survey"/); assert.throws(() => leerXlsform([{ nombre: "survey", filas: [["type", "name"], ["text", "nombre"]] }]), /no tiene preguntas/);
});
