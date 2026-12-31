// Lectura de un XLSForm existente. El formulario es inventado y usa las formas de escribir que admite Kobo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { leerCondicion, leerCondiciones, leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { validarEstandar, variableDe } from "../src/dominio/medicion/estandar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";
import { MODELOS, conModelo } from "../src/dominio/medicion/modelos.js";
import { textosDe } from "../src/dominio/medicion/idiomas.js";
import { AVISO_BLANCOS, AVISO_TODAS } from "../src/datos/expresiones.js";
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
  assert.equal(x.nombre, "Escuelas"); assert.deepEqual(x.preguntas.map((p) => p.variable.id), ["aulas", "area_total", "agua", "de_donde", "banos", "numero_alumno", "aulas_por_bano"]);
  assert.deepEqual([de("aulas").variable.minimo, de("aulas").variable.maximo, de("aulas").variable.pregunta], [1, 40, "¿Cuántas aulas hay?"]); // menor que 41
  assert.ok(de("area_total").variable.decimales); assert.match(de("area_total").avisos[0], /No tenía límites/);
  assert.deepEqual(de("de_donde").variable.si, { v: "agua", vals: ["1"] }); assert.deepEqual(de("de_donde").variable.opciones[2], { valor: "nada", rotulo: "Ninguna", sola: true });
  assert.deepEqual(x.secciones.map((s) => [s.nombre, s.si]), [["Aulas", null], ["Baños", { v: "de_donde", vals: ["red", "pozo"] }]]);
  const b = de("banos").variable; assert.deepEqual([b.si, b.ademas], [{ v: "aulas", op: ">", n: 3 }, [{ v: "agua", vals: ["1"] }]]); // dos preguntas: deben cumplirse las dos
  assert.deepEqual([de("aulas_por_bano").variable.a, de("aulas_por_bano").variable.op], ["aulas", "div"]); assert.equal(x.codigo.id, "cod_escuela");
  assert.deepEqual(x.omitidas.map((o) => o.motivo), ['Falta su lista de opciones, "falta"', "Cálculo que no se puede leer como variable ni como indicador"]);
});
test("leer XLSForm: condiciones que se entienden y las que no", () => {
  const vs = [{ id: "a", clase: "opciones", opciones: [{ valor: "x" }, { valor: "y" }, { valor: "z" }] }, { id: "m", clase: "multiple", opciones: [{ valor: "p" }, { valor: "q" }] }, { id: "n", clase: "entero" }, { id: "d", clase: "entero", decimales: true }], c = (t) => leerCondicion(t, (id) => vs.find((v) => v.id === id));
  assert.deepEqual(c("${a} = 'z' or (${a}=\"x\")"), { v: "a", vals: ["x", "z"] }); assert.deepEqual(c("${a} != 'y'"), { v: "a", vals: ["x", "z"] }); assert.deepEqual(c("not(selected(${a}, 'x')) and ${a} != 'y'"), { v: "a", vals: ["z"] });
  assert.deepEqual(c("(selected(${m}, 'p') and selected(${m}, 'q'))"), { v: "m", vals: ["p", "q"], todas: true }); assert.deepEqual(c("${n} > 3"), { v: "n", op: ">", n: 3 }); assert.deepEqual(c("(${n} != '' and ${n} >= 2)"), { v: "n", op: ">=", n: 2 });
  for (const t of ["${a}='x' or ${n} > 3", "${a}='x' and ${a}='y'", "not(selected(${m}, 'p'))", "${otra} = 'x'", "${n} > 3 and ${n} < 9", "${a} != 'x' or ${a} != 'y'", "count-selected(${m}) > 1", ""]) assert.equal(c(t), null, t);
});
test("leer XLSForm: varias condiciones a la vez, y secciones dentro de otras", () => {
  const vs = [{ id: "a", clase: "opciones", opciones: [{ valor: "x" }, { valor: "y" }, { valor: "z" }] }, { id: "n", clase: "entero" }], c = (t) => leerCondiciones(t, (id) => vs.find((v) => v.id === id));
  assert.deepEqual(c("${n} > 3 and ${n} < 9"), [{ v: "n", op: ">", n: 3 }, { v: "n", op: "<", n: 9 }]); assert.deepEqual(c("${a} != 'x' and ${n} >= 1 and ${a} != 'y'"), [{ v: "a", vals: ["z"] }, { v: "n", op: ">=", n: 1 }]);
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

test("leer XLSForm: con los modelos, integrantes y dos idiomas vuelve igual celda por celda", () => {
  let e = { ...estudioVacio("Ida y vuelta"), uno: "hogar", varios: "hogares", indicadores: [], idiomas: [{ codigo: "qu", nombre: "Quechua" }] }; e.variables = e.variables.filter((v) => v.clase === "codigo").map((v) => ({ ...v, prefijo: "H", cifras: 3 }));
  for (const m of MODELOS) e = { ...e, ...conModelo(e, m.id).cambio };
  e.variables = e.variables.map((v) => (v.fecha ? { ...v, nombre: "" } : v)); // el nombre no viaja en el archivo, y el aviso del orden de dos fechas lo cita
  for (const { id, texto } of textosDe(e)) e = textosDe(e).find((t) => t.id === id).poner(e, "qu", `QU ${texto}`);
  const hojas = xlsform(e, "1"), x = leerXlsform(hojas), vacio = estudioVacio("Ida y vuelta"), r = traerPreguntas({ ...vacio, uno: "hogar", varios: "hogares" }, x, x.preguntas.map((p) => p.variable.id), true, true, x.indicadores.map((i) => i.indicador.id)).estudio;
  assert.deepEqual(x.omitidas, []); assert.deepEqual(r.indicadores.map((i) => i.nombre), e.indicadores.filter((i) => i.tipo === "porcentaje" || (i.tipo === "conteo" && i.cond.length)).map((i) => i.nombre)); // el vacío se retira. Un conteo con condición deja el mismo cálculo que un porcentaje, y así vuelve
  // Un promedio y una división no dejan cálculo en el formulario: se vuelven a poner para que sus preguntas tengan uso
  const otra = xlsform({ ...r, indicadores: [...r.indicadores, ...e.indicadores.filter((i) => i.tipo !== "porcentaje" && !(i.tipo === "conteo" && i.cond.length))] }, "1"), filas = (h) => h.map((y) => y.filas.map((f) => f.join("|")).sort()); assert.deepEqual(filas(otra), filas(hojas));
});
test("leer XLSForm: indicadores y conteos escritos de otras formas", () => {
  const con = (...c) => leerXlsform([{ nombre: "survey", filas: [["type", "name", "label", "calculation"], ["select_one sn", "agua", "Agua"], ["select_one sn", "luz", "Luz"], ["integer", "cuartos", "Cuartos"], ...c.map(([n, t]) => ["calculate", n, n.toUpperCase(), t])] }, { nombre: "choices", filas: [["list_name", "name", "label"], ["sn", "si", "Sí"], ["sn", "no", "No"]] }]);
  const uno = (t) => { const x = con(["k", t]).indicadores[0]; return x && [x.indicador.une, x.indicador.cuantas, x.indicador.cond.map(({ id, ...c }) => c), x.avisos]; }, A = { v: "agua", vals: ["si"] }, L = { v: "luz", vals: ["si"] }, C = { v: "cuartos", op: ">=", n: 3 };
  assert.deepEqual(uno("if(${agua} = 'si', 1, 0)"), ["todas", undefined, [A], [AVISO_BLANCOS]]); assert.deepEqual(uno("if(${agua}='si' and ${cuartos} > 2, '1', '0')"), ["todas", undefined, [A, { ...C, op: ">", n: 2 }], [AVISO_BLANCOS]]);
  assert.deepEqual(uno("if(${agua}='si' or ${luz}='si', 1, 0)"), ["alguna", undefined, [A, L], [AVISO_BLANCOS]]); assert.deepEqual(uno("if((if(${agua}='si',1,0) + if(${luz}='si',1,0)) > 1, 1, 0)"), ["minimo", 2, [A, L], [AVISO_BLANCOS]]);
  assert.deepEqual(uno("if(${agua} = '', '', if(${agua} = 'si', 1, 0))"), ["todas", undefined, [A], []]); assert.deepEqual(uno("if(${agua} != '' and ${luz} != '', if(${agua} = 'si' and ${luz} = 'si', 1, 0), '')"), ["todas", undefined, [A, L], [AVISO_TODAS]]); // agua "no" y luz en blanco: el archivo lo deja vacío y aquí ya se sabe que no cumple
  // Una condición de afuera que cambia la cifra se avisa, y un resultado vacío no es un cero
  assert.equal(uno("if(${agua}='si',1,'')"), undefined); const av = (t) => con(["k", t]).preguntas.find((p) => p.variable.id === "k").avisos, SOLO = 'El archivo lo calcula solo en algunos casos, según "Agua". Aquí se calcula siempre que haya datos', SIN = 'El archivo deja sin dato a quien no respondió "Agua". Aquí no se pide esa respuesta';
  assert.deepEqual(uno("if(${agua}='', '', if(${luz}='si',1,0))")[3], [AVISO_BLANCOS, SIN]);
  assert.deepEqual([av("if(${agua}='si', if(${agua}='si',1,0)+if(${luz}='si',1,0), '')"), av("if(${agua}!='' and ${luz}!='', if(${agua}='si',1,0)+if(${luz}='si',1,0), '')")], [[AVISO_BLANCOS, SOLO], []]);
  assert.deepEqual([av("if(${agua}='si', ${cuartos} div 2, '')"), av("if(${agua}!='', ${cuartos} div 2, '')"), av("if(${cuartos}!='', ${cuartos} div 2, '')")], [[SOLO], [SIN], []]);
  // Un caso aparte que no es la negación de lo que cuenta cambiaría la cifra: no entra
  for (const t of ["if(${cuartos} < 2, 0, if(${agua} = 'si', 1, ''))", "if(${agua} = 'si', 100, 0)", "if(${agua} = 'si', 1, 1)", "if(${agua} = 'si', 0, 1)", "if(int(${cuartos} div 2) > 3, 1, 0)", "round(${cuartos}, 1)"]) assert.deepEqual([uno(t), con(["k", t]).omitidas.length], [undefined, 1], t);
  const x = con(["servicios", "if(${agua}='si',1,0) + if(${luz}='si',1,0)"], ["dos", "if(${servicios} >= 2, 1, 0)"]); assert.equal(x.preguntas.at(-1).variable.op, "cuenta"); assert.deepEqual(x.indicadores[0].indicador.cond.map(({ id, ...c }) => c), [{ v: "servicios", op: ">=", n: 2 }]);
  assert.deepEqual(traerPreguntas(estudioVacio("x"), x, [], false, false, ["dos"]).estudio.variables.map((v) => v.id), ["codigo", "respuesta", "agua", "luz", "servicios"].filter((id) => id !== "respuesta" || estudioVacio("x").variables.some((v) => v.id === id))); // trae lo que necesita
});

test("leer XLSForm: la condición con que se abre un cálculo", () => {
  const l = leerXlsform([{ nombre: "survey", filas: [["type", "name", "label", "relevant", "calculation"], ["select_one sn", "agua", "Agua"], ["integer", "a", "A", "${agua}='si'"], ["integer", "b", "B", "${agua}='si'"], ["integer", "z", "Z"], ["calculate", "igual", "", "${agua}='si'", "${a} div ${b}"], ["calculate", "dentro", "", "", "if(${agua}='si', ${a} div ${b}, '')"], ["calculate", "otro", "", "${agua}='no'", "${z} * 2"], ["calculate", "k", "K", "${agua}='no'", "if(${z} > 2, 1, 0)"], ["calculate", "j", "J", "${agua}='si'", "if(${a} > 2, 1, 0)"]] }, { nombre: "choices", filas: [["list_name", "name", "label"], ["sn", "si", "Sí"], ["sn", "no", "No"]] }]);
  assert.deepEqual(["igual", "dentro", "otro"].map((id) => l.preguntas.find((p) => p.variable.id === id).avisos.length), [0, 0, 1]); // sus preguntas ya se hacen solo con esa respuesta
  assert.deepEqual(l.indicadores.map((i) => i.indicador.base.map(({ id, ...c }) => c)), [[{ v: "agua", vals: ["no"] }], []]);
});
