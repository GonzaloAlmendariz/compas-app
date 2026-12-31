import assert from "node:assert/strict";
import test from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirCuestionario } from "../src/datos/cuestionario-docx.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { huertos } from "./huertos.mjs";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { duplicarIndicador, duplicarVariable, opcionesDesdeLista, renombrar, renombrarOpcion, retirarVariable } from "../src/dominio/medicion/editar.js";
import { conIndicador, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { claveCorreccion, estadoRegistro, ordenar, porResolver, revision } from "../src/dominio/medicion/ordenar.js";
import { coherente, reglaEnTexto, vigentes } from "../src/dominio/medicion/reglas.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { expediente } from "../src/dominio/medicion/entregas.js";

/** Cinco hogares: adultos y miembros. El tercero dice más adultos que miembros. */
const hogares = (x = {}) => {
  const n = (id, nombre) => ({ id, clase: "entero", nombre, pregunta: `¿Cuántos ${nombre.toLowerCase()}?`, ayuda: "", minimo: 1, maximo: 10, unidad: "" });
  const variables = [{ id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "Código", ayuda: "", prefijo: "", cifras: 1 }, n("miembros", "Miembros"), n("adultos", "Adultos"),
    { id: "leche", clase: "opciones", cruce: true, nombre: "Leche", pregunta: "¿Venden leche?", ayuda: "", opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] }];
  const filas = [["1", 4, 2, "Sí"], ["2", 6, 3, "No"], ["3", 3, 5, "Sí"], ["4", "", 9, "No"], ["5", 2, 2, "Sí"]], ids = variables.map((v) => v.id);
  return { nombre: "Hogares", revisor: "", uno: "hogar", varios: "hogares", indicadores: [{ id: "i_1", nombre: "Adultos por hogar", origen: "Equipo técnico", meta: null, tipo: "promedio", une: "todas", cond: [], base: [], num: "adultos", den: null }, { id: "i_2", nombre: "Miembros", origen: "Equipo técnico", meta: null, tipo: "promedio", une: "todas", cond: [], base: [], num: "miembros", den: null }],
    variables, fijada: null, padron: [], valores: {}, repetidos: {}, reglas: [{ id: "regla_1", tipo: "comparar", a: "adultos", op: "<=", b: "miembros", mensaje: "" }],
    fuentes: [{ id: "f", nombre: "Lista", archivo: "l.csv", cargada: "2026-12-31", medicion: "base", preguntas: {}, sinOpciones: {}, columnas: Object.fromEntries(ids.map((y) => [y, y])), filas: filas.map((f) => Object.fromEntries(ids.map((y, k) => [y, f[k]]))) }], ...x };
};
const cifra = (e, i = "i_1") => calcular(conIndicador(e, i), ordenar(e), "base");

test("dos respuestas que se contradicen quedan por revisar y no entran a la cuenta", () => {
  const e = hogares(), o = ordenar(e), rev = revision(e, o);
  assert.deepEqual(rev.contradicciones.map((x) => x.clave), ["regla_1|f:2|5|3"]);
  assert.equal(porResolver(rev), 2); // la contradicción y el miembro en blanco del hogar 4
  assert.equal(estadoRegistro(o.registros[2]), "revisar"); assert.equal(estadoRegistro(o.registros[0]), "estandar");
  // Adultos con dato: 2 + 3 + 9 + 2 = 16 entre 4. El hogar 3 va de 1 a 10: de 17 / 5 a 26 / 5
  const c = cifra(e); assert.deepEqual([c.conDato, c.pendientes, c.cifra, c.minimo, c.maximo], [4, 1, 4, 3.4, 5.2]);
  assert.equal(cifra(hogares({ reglas: [] })).cifra, 21 / 5);
});
test("al corregir una o mantener las dos, el registro vuelve a contar", () => {
  const e = hogares(), v = e.variables[2], firma = { autor: "Ana", fecha: "2026-12-31", motivo: "Se llamó" };
  const c = { ...e, valores: { [claveCorreccion(v, "f", 2)]: { valor: 2, ...firma } } }; assert.equal(revision(c, ordenar(c)).contradicciones.length, 0); assert.equal(cifra(c).cifra, 18 / 5);
  const m = { ...e, mantenidos: { "regla_1|f:2|5|3": firma } }, rev = revision(m, ordenar(m)); assert.deepEqual([rev.contradicciones.length, rev.mantenidas.length], [0, 1]); assert.equal(cifra(m).cifra, 21 / 5);
  // si después cambia uno de los dos valores, la confirmación ya no vale
  const n = { ...m, valores: { [claveCorreccion(v, "f", 2)]: { valor: 6, ...firma } } }; assert.equal(revision(n, ordenar(n)).contradicciones.length, 1);
});
test("si falta una de las dos respuestas, la regla no dice nada", () => { const e = hogares(), o = ordenar(e); assert.equal(coherente(e, o.registros[3], e.reglas[0]), null); });
test("una regla entre respuestas se lee como una implicación", () => {
  const e = hogares({ reglas: [{ id: "r", tipo: "implica", si: { v: "leche", vals: ["si"] }, debe: { v: "miembros", op: ">=", n: 3 }, mensaje: "" }] });
  assert.equal(reglaEnTexto(e, e.reglas[0]), 'Si "Leche" es "Sí", "Miembros" debe ser 3 o más');
  assert.deepEqual(revision(e, ordenar(e)).contradicciones.map((x) => x.registro.codigo), ["5"]); // vende leche y tiene 2 miembros
});
test("el formulario restringe la segunda de las dos preguntas", () => {
  const filas = (e) => Object.fromEntries(xlsform(e, "1")[0].filas.map((f) => [f[1], [f[6], f[7]]]));
  assert.deepEqual(filas(hogares()).adultos, [". >= 1 and . <= 10 and (${miembros} = '' or . <= ${miembros})", 'Escribe un número entero de 1 a 10. "Adultos" debe ser menor o igual que "Miembros".']);
  const e = hogares({ reglas: [{ id: "r", tipo: "implica", si: { v: "leche", vals: ["si"] }, debe: { v: "miembros", op: ">=", n: 3 }, mensaje: "Revisa" }] });
  assert.deepEqual(filas(e).leche, ["(${miembros} = '' or not(. = 'si') or (${miembros} != '' and ${miembros} >= 3))", "Revisa"]);
});
test("una regla sobre una pregunta sin uso no rige, e incompleta impide descargar pero no calcular", () => {
  const e = hogares(); assert.equal(vigentes({ ...e, indicadores: e.indicadores.slice(0, 1) }).length, 0);
  const x = validarEstandar(hogares({ reglas: [{ id: "r", tipo: "comparar", a: "adultos", op: "<=", b: null, mensaje: "" }] })); assert.deepEqual(x.map((y) => [y.texto, y.calculo]), [["Falta completar una regla de coherencia", false]]);
});
test("la regla sigue a sus variables: cambia de nombre con ellas y se va con ellas", () => {
  const e = hogares({ reglas: [...hogares().reglas, { id: "r2", tipo: "implica", si: { v: "leche", vals: ["si"] }, debe: { v: "miembros", op: ">=", n: 3 }, mensaje: "" }] });
  const x = renombrar(e, "miembros", "personas"); assert.deepEqual([x.reglas[0].b, x.reglas[1].debe.v], ["personas", "personas"]);
  assert.deepEqual(renombrarOpcion(e, "leche", "si", "vende").reglas[1].si.vals, ["vende"]); assert.deepEqual(retirarVariable(e, "adultos").reglas.map((r) => r.id), ["r2"]);
});
test("las reglas van y vuelven en la ficha de Excel y en el XLSForm", () => {
  const e = hogares({ reglas: [{ ...hogares().reglas[0], mensaje: "Hay más adultos que miembros" }, { id: "regla_2", tipo: "implica", si: { v: "leche", vals: ["si"] }, debe: { v: "miembros", op: ">=", n: 3 }, mensaje: "" }] });
  assert.deepEqual(fichaDesdeHojas(hojasDeFicha(e)).reglas, e.reglas.map((r) => r));
  const x = leerXlsform(xlsform(e, "1")); assert.deepEqual(x.reglas.map(({ a, op, b }) => [a, op, b]), [["adultos", "<=", "miembros"]]);
  const vacio = hogares({ variables: [e.variables[0]], indicadores: [], reglas: undefined, fuentes: [] }), r = traerPreguntas(vacio, x, ["adultos", "miembros"]).estudio.reglas; assert.deepEqual(r.map((y) => [y.id, y.a, y.b]), [["regla_1", "adultos", "miembros"]]);
  assert.equal(traerPreguntas(vacio, x, ["adultos"]).estudio.reglas, undefined);
});
test("el expediente deja constancia de la contradicción sin entregar el código", () => {
  const e = hogares(), hojas = expediente(e, ordenar(e), { semilla: "s" }), fila = hojas.find((h) => h.nombre === "decisiones").filas.find((f) => f[0] === "Coherencia");
  assert.match(fila[3], /^C-\d{3}: 5 y 3$/); assert.equal(fila[4], "Por revisar"); assert.ok(hojas.find((h) => h.nombre === "libro").filas.some((f) => f[1] === "Regla de coherencia"));
});

test("las opciones escritas como lista conservan lo que ya se usaba", () => {
  const e = hogares({ fuentes: [], indicadores: [{ ...hogares().indicadores[0], tipo: "porcentaje", num: null, cond: [{ id: "a", v: "leche", vals: ["si", "no"] }] }] });
  const ver = (x) => [x.variables[3].opciones.map((o) => `${o.valor}:${o.rotulo}`).join(" "), x.indicadores[0].cond[0].vals.join(" ")];
  assert.deepEqual(ver(opcionesDesdeLista(e, "leche", ["No", "Sí", "A veces", "", "sí"])), ["no:No si:Sí a_veces:A veces", "si no"]); // otro orden, una nueva y una repetida
  assert.deepEqual(ver(opcionesDesdeLista(e, "leche", ["Siempre", "No"])), ["siempre:Siempre no:No", "siempre no"]); // cambio de texto en el mismo lugar
  assert.deepEqual(ver(opcionesDesdeLista(e, "leche", ["No", "Tal vez"])), ["no:No tal_vez:Tal vez", "no"]); // otra lista: "Sí" se retira
  assert.deepEqual(ver(opcionesDesdeLista({ ...e, fuentes: hogares().fuentes }, "leche", ["Siempre", "No"])), ["si:Siempre no:No", "si no"]); // con datos, el nombre en Kobo no cambia
});
test("duplicar no comparte nada con la original", () => {
  const e = hogares(), v = duplicarVariable(e, "leche"); assert.deepEqual([v.copia.id, v.copia.nombre, v.copia.cruce, v.variables.length], ["leche_2", "Leche (copia)", undefined, 5]);
  assert.equal(duplicarVariable({ ...e, variables: v.variables }, "leche_2").copia.nombre, "Leche (copia 2)");
  const i = duplicarIndicador(e, "i_1"); assert.deepEqual([i.copia.nombre, i.indicadores[1] === i.copia, i.copia.id !== "i_1"], ["Adultos por hogar (copia)", true, true]);
});

test("el cuestionario impreso numera las preguntas y remite a ese número", () => {
  const h = huertos(); h.indicadores.push({ ...h.indicadores[0], id: "i_2", cond: [{ id: "y", v: "minutos", op: ">=", n: 20 }] }); h.variables[3].si = { v: "riego", vals: ["goteo"] };
  h.reglas = [{ id: "r", tipo: "comparar", a: "minutos", op: ">=", b: "parcelas", mensaje: "Revisa" }];
  const c = cuestionario(h); assert.deepEqual(c.bloques.map((b) => [b.seccion, b.cuando, b.preguntas.map((q) => `${q.n} ${q.cuando}`)]), [["", "", ["1 ", "2 "]], ["Riego", "Solo si la respuesta 2 es 2 o más", ["3 ", '4 Solo si la respuesta 3 es "Goteo"']]]);
  assert.deepEqual(c.comprobaciones, ['"Minutos" debe ser mayor o igual que "Parcelas" (preguntas 4 y 2).']);
  const x = strFromU8(unzipSync(escribirCuestionario(c, { hoy: "2026-12-31" }))["word/document.xml"]); for (const t of ["¿Cómo riegan?", "Marca todas las que correspondan.", "|__|__|", "De 1 a 60"]) assert.ok(x.includes(t), t);
});

test("reglas: en un porcentaje de un total, la parte no pasa del total sin que nadie cree la regla", () => {
  const con = (c) => hogares({ reglas: [], ...c }), i = { ...con().indicadores[0], tipo: "razon", pct: true, num: "adultos", den: "miembros", cond: [], base: [] }, e = con({ indicadores: [i] }), rev = revision(e, ordenar(e));
  assert.deepEqual(vigentes(e).map((r) => [r.a, r.op, r.b]), [["adultos", "<=", "miembros"]]); assert.equal(rev.contradicciones.length, 1); assert.equal(rev.contradicciones[0].registro.id, "f:2"); // 5 adultos de 3 miembros
  const f = xlsform(e, "1")[0].filas.find((x) => x[1] === "adultos"); assert.match(f[6], /\. <= \$\{miembros\}/); assert.match(f[7], /no puede ser mayor que/);
  // Si alguien ya la creó, de cualquiera de las dos formas, no se repite. Un promedio o una división sin porcentaje no la llevan
  for (const r of [{ a: "adultos", op: "<", b: "miembros" }, { a: "miembros", op: ">=", b: "adultos" }]) assert.equal(vigentes({ ...e, reglas: [{ id: "r", tipo: "comparar", mensaje: "", ...r }] }).length, 1);
  assert.equal(vigentes({ ...e, reglas: [{ id: "r", tipo: "comparar", mensaje: "", a: "adultos", op: ">=", b: "miembros" }] }).length, 2); assert.equal(vigentes(con({ indicadores: [{ ...i, pct: false }] })).length, 0);
});

test("propuesta: una respuesta que empieza con sí o no se propone, salvo que matice", async () => {
  const { proponerOpcion: p } = await import("../src/dominio/medicion/ordenar.js"), v = { clase: "opciones", opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }, { valor: "ns", rotulo: "No sabe" }] };
  for (const [t, x] of [["Si hay", "si"], ["No hay", "no"], ["sí, tiene", "si"], ["NO TIENE", "no"], ["S", "si"], ["n", "no"], ["Si.", "si"]]) assert.equal(p(v, t)?.valor, x, t);
  for (const t of ["a veces", "no siempre", "no todos", "Si, pero poca", "no responde", "sí y no", "si?", "Sin jabón", "nose", "no recuerda", "no aplica"]) assert.ok(!["si", "no"].includes(p(v, t)?.valor), t);
  assert.equal(p({ ...v, opciones: v.opciones.map((o) => ({ ...o, rotulo: `${o.rotulo} hay` })) }, "No tiene"), null);
});
