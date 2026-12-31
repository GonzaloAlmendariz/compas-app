// Una lista que depende de otra respuesta: los distritos de cada región.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { armarFuente } from "../src/datos/fuentes.js";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { mover, opcionesDesdeLista, renombrar, renombrarOpcion, retirarOpcion, retirarVariable } from "../src/dominio/medicion/editar.js";
import { conIndicador, enFormulario, validarEstandar, variableDe } from "../src/dominio/medicion/estandar.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { conLista, leerLista, listaEnTexto, opcionesPara, proponerLugares } from "../src/dominio/medicion/listas.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";

const estudio = () => { const e = estudioVacio("x"), op = (valor, rotulo, x) => ({ valor, rotulo, ...x }); return { ...e, nombre: "Lugares", variables: [e.variables[0],
  { id: "zona", clase: "opciones", nombre: "Zona", pregunta: "¿Zona?", ayuda: "", opciones: [op("alta", "Zona alta"), op("baja", "Zona baja")] },
  { id: "pueblo", clase: "opciones", cruce: true, nombre: "Pueblo", pregunta: "¿Pueblo?", ayuda: "", segun: "zona", opciones: [op("loma", "Loma", { de: "alta" }), op("risco", "Risco", { de: "alta" }), op("playa", "Playa", { de: "baja" }), op("otro", "Otro", { especifica: true })] },
  { id: "agua", clase: "opciones", nombre: "Agua", pregunta: "¿Agua?", ayuda: "", opciones: [op("si", "Sí"), op("no", "No")] }],
indicadores: [{ ...e.indicadores[0], id: "i_1", nombre: "Con agua en zona alta", cond: [{ id: "c", v: "agua", vals: ["si"] }], base: [{ id: "d", v: "zona", vals: ["alta"] }] }] }; };

test("listas: el formulario filtra con choice_filter y al leerlo vuelve igual", () => {
  const e = estudio(), h = xlsform(e, "1"), cab = h[0].filas[0], f = h[0].filas.find((x) => x[1] === "pueblo");
  assert.equal(f[cab.indexOf("choice_filter")], "depende_de = '' or depende_de = ${zona}"); assert.deepEqual(h[1].filas.filter((x) => x[0] === "pueblo_op").map((x) => x[3]), ["alta", "alta", "baja", ""]); assert.ok(h[0].filas.every((x) => x.length === cab.length));
  const x = leerXlsform(h), r = traerPreguntas({ ...estudioVacio("x"), variables: e.variables.slice(0, 1) }, x, ["pueblo"]).estudio; assert.deepEqual(r.variables.slice(1).map((v) => [v.id, v.segun, v.opciones]), e.variables.slice(1, 3).map((v) => [v.id, v.segun, v.opciones])); // trae también la zona
  assert.deepEqual(fichaDesdeHojas(hojasDeFicha(e)).variables[2].opciones, e.variables[2].opciones); assert.equal(fichaDesdeHojas(hojasDeFicha(e)).variables[2].segun, "zona");
  assert.ok(enFormulario({ ...e, indicadores: [{ ...e.indicadores[0], base: [] }] }).some((v) => v.id === "zona")); // hace falta para mostrar la lista
});
test("listas: un pueblo que no es de su zona se contradice y no cuenta hasta decidir", () => {
  const e = estudio(), filas = [["codigo", "zona", "pueblo", "agua"], ["001", "alta", "loma", "si"], ["002", "alta", "playa", "si"], ["003", "alta", "otro", "no"], ["004", "baja", "playa", "si"], ["005", "", "risco", "si"]];
  const con = { ...e, fuentes: [armarFuente(e, { hoja: { nombre: "d", filas }, columnas: { codigo: 0, zona: 1, pueblo: 2, agua: 3 }, nombre: "Lista", archivo: "l", medicion: "base", pregunta: "igual" })] }, o = ordenar(con);
  assert.deepEqual(revision(con, o).contradicciones.map((x) => [x.registro.codigo, x.regla.tipo]), [["002", "pertenece"]]);
  const c = calcular(conIndicador(con, "i_1"), o, "base"); assert.deepEqual([c.si, c.conDato], [1, 2]); // 001 sí y 003 no. No se sabe la zona de 002 ni la de 005
});
test("listas: con datos cargados propone a cuál corresponde cada opción, salvo empate", () => {
  const v = conLista(variableDe(estudio(), "pueblo"), "otra"), r = (z, p) => ({ valores: { otra: z, pueblo: p } }), l = proponerLugares(v, [r("a", "loma"), r("a", "loma"), r("b", "loma"), r("a", "risco"), r("b", "risco"), r("b", "otro"), r(null, "playa")]);
  assert.deepEqual(l.opciones.map((o) => o.de), ["a", undefined, undefined, undefined]);
});
test("listas: los cambios en la otra pregunta llegan a la lista", () => {
  const e = estudio(), de = (x) => variableDe(x, "pueblo").opciones.map((o) => o.de);
  assert.deepEqual(de(renombrarOpcion(e, "zona", "alta", "sierra")), ["sierra", "sierra", "baja", undefined]); assert.equal(variableDe(renombrar(e, "zona", "area"), "pueblo").segun, "area");
  assert.deepEqual(de(retirarOpcion(e, "zona", "alta")), [undefined, undefined, "baja", undefined]); assert.match(validarEstandar(retirarOpcion(e, "zona", "alta")).map((x) => x.texto).join(), /2 opciones no dicen a qué respuesta de "Zona"/);
  const r = variableDe(retirarVariable(e, "zona"), "pueblo"); assert.deepEqual([r.segun, r.opciones.some((o) => o.de)], [undefined, false]); assert.match(mover(e, "pueblo", -1).motivo, /depende de "Zona"/);
  assert.deepEqual(de(opcionesDesdeLista(e, "zona", ["Zona de altura", "Zona baja"])), ["zona_de_altura", "zona_de_altura", "baja", undefined]);
  assert.deepEqual(opcionesPara(e, variableDe(e, "pueblo"), { zona: "baja" }).map((o) => o.valor), ["playa", "otro"]); assert.deepEqual(opcionesPara(e, variableDe(e, "pueblo"), {}).map((o) => o.valor), ["otro"]);
  assert.equal(listaEnTexto(e, variableDe(e, "pueblo")).split("\n")[0], "Loma; Zona alta"); assert.deepEqual(leerLista("Loma\tzona ALTA\nCosta; Zona media\nOtro", variableDe(e, "zona")), [{ rotulo: "Loma", de: "alta", falla: "" }, { rotulo: "Costa", de: null, falla: "Zona media" }, { rotulo: "Otro", de: null, falla: "" }]);
});
