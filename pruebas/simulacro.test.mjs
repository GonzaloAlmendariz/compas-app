// Registros simulados: qué no puede ocurrir con la definición, antes de tener datos.
import assert from "node:assert/strict";
import { test } from "node:test";
import { papel } from "../src/dominio/medicion/evaluar.js";
import { admite, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { coherente } from "../src/dominio/medicion/reglas.js";
import { conResumenes } from "../src/dominio/medicion/repeticiones.js";
import { examinar, registroSimulado } from "../src/dominio/medicion/simulacro.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const op = (id, nombre, ...rotulos) => ({ id, clase: "opciones", nombre, pregunta: `¿${nombre}?`, ayuda: "", opciones: rotulos.map((r) => ({ valor: r.toLowerCase(), rotulo: r })) }), num = (id, nombre, minimo, maximo) => ({ id, clase: "entero", nombre, pregunta: `¿${nombre}?`, ayuda: "", minimo, maximo, unidad: "", tramos: [minimo] });
const c = (v, x, op = ">=") => (Array.isArray(x) ? { id: `c_${v}`, v, vals: x } : { id: `c_${v}`, v, op, n: x }), ind = (id, cond, base = [], y = {}) => ({ id, nombre: id.toUpperCase(), tipo: "porcentaje", une: "todas", cond, base, num: null, den: null, origen: "", meta: null, ...y });
const v0 = estudioVacio("x"), con = (variables, indicadores, y = {}) => ({ ...v0, nombre: "Agua", uno: "hogar", varios: "hogares", variables: [{ ...v0.variables[0], id: "codigo", nombre: "Código", pregunta: "Código" }, ...variables], indicadores, ...y });
const agua = [op("trata", "Trata", "Hierve", "Clora", "No"), { ...num("minutos", "Minutos", 1, 60), si: { v: "trata", vals: ["hierve"] } }, num("litros", "Litros", 0, 300)], textos = (e) => { assert.deepEqual(validarEstandar(e), []); return examinar(e).map((x) => x.texto); };

test("simulados: una definición que puede dar cualquier resultado no avisa nada", () => {
  assert.deepEqual(examinar(ESTUDIO_EJEMPLO), []); assert.deepEqual(textos(con(agua, [ind("i_a", [c("trata", ["hierve"]), c("minutos", 3)]), ind("i_b", [c("litros", 300)])])), []); // 300 es uno de 301 valores, y sale
});
test("simulados: condiciones que no coinciden, base vacía, algo que siempre se cumple y una pregunta a la que nadie llega", () => {
  // Los minutos solo se preguntan a quien hierve: con "Clora" no hay minutos
  assert.deepEqual(textos(con(agua, [ind("i_a", [c("trata", ["clora"]), c("minutos", 3)])])), ['Ningún registro cumple "I_A". No coinciden Trata es "Clora" y Minutos de 3 o más']);
  assert.deepEqual(textos(con(agua, [ind("i_a", [c("litros", 20)], [c("trata", ["no"]), c("minutos", 3)])])), ['Ningún registro entra en la base de "I_A". No coinciden Trata es "No" y Minutos de 3 o más']);
  assert.deepEqual(textos(con(agua, [ind("i_a", [c("minutos", 3)], [c("trata", ["clora"])])])), ['Ningún registro cumple "I_A". No coinciden Minutos de 3 o más y Trata es "Clora"']);
  assert.deepEqual(textos(con(agua, [ind("i_a", [c("litros", 0)])])), ['Todos los registros de la base cumplen "I_A"']);
  const nadie = [...agua.slice(0, 2), { ...num("litros", "Litros", 0, 300), si: { v: "trata", vals: ["no"] }, ademas: [{ v: "minutos", op: ">=", n: 5 }] }];
  assert.deepEqual(textos(con(nadie, [ind("i_a", [], [], { tipo: "promedio", num: "litros" })])), ['Nadie llega a la pregunta "Litros"', 'Ningún registro aporta a "I_A"']);
});
test("simulados: las reglas de coherencia cuentan, y si no dejan guardar nada se dice", () => {
  const vs = [num("ninos", "Niños", 0, 10), num("personas", "Personas", 1, 20)], regla = (a, op, b) => [{ id: "regla_1", tipo: "comparar", a, op, b, mensaje: "" }];
  // Niños ≤ personas: nadie tiene 5 niños o más y 3 personas o menos
  const e = con(vs, [ind("i_a", [c("ninos", 5), c("personas", 3, "<=")])], { reglas: regla("ninos", "<=", "personas") }); assert.deepEqual(textos(e), ['Ningún registro cumple "I_A". No coinciden Niños de 5 o más y Personas de 3 o menos']); assert.deepEqual(textos({ ...e, reglas: [] }), []);
  const x = con([num("ninos", "Niños", 0, 3), num("personas", "Personas", 5, 20)], [ind("i_a", [c("ninos", 1)], [c("personas", 6)])], { reglas: regla("ninos", ">", "personas") }); assert.deepEqual(examinar(x), [{ regla: "regla_1", texto: "Las reglas de coherencia no dejan guardar ningún registro simulado" }]);
});
test("simulados: un registro hace lo que se pide y respeta el formulario", () => {
  const e = con(agua, [ind("i_a", [c("minutos", 58)])], { reglas: [{ id: "regla_1", tipo: "comparar", a: "minutos", op: "<=", b: "litros", mensaje: "" }] });
  for (let s = 1; s < 40; s++) for (const hace of ["suma", "no"]) {
    const r = registroSimulado(e, s, e.indicadores[0], hace), d = { codigo: "x", valores: r }; assert.equal(papel(e, d, e.indicadores[0]), hace); assert.equal(r.minutos === undefined, r.trata !== "hierve"); assert.notEqual(coherente(e, d, e.reglas[0]), false); for (const v of [agua[1], agua[2]]) if (r[v.id] !== undefined) assert.ok(admite(v, r[v.id]));
  }
  assert.deepEqual(registroSimulado(e, 5), registroSimulado(e, 5)); assert.equal(registroSimulado(con(agua, [ind("i_a", [c("trata", ["clora"]), c("minutos", 3)])]), 1, ind("i_a", [c("trata", ["clora"]), c("minutos", 3)]), "suma"), null);
});
test("simulados: lo que se pregunta por cada integrante también se llena, y la edad se ve como fecha de nacimiento", () => {
  const e = con([{ id: "visita", clase: "entero", fecha: true, nombre: "Visita", pregunta: "¿Visita?", ayuda: "", minimo: 45658, maximo: 46022 }, num("personas", "Personas", 1, 8), { id: "menores", clase: "entero", nombre: "Menores", pregunta: "", ayuda: "", minimo: 0, maximo: 8, unidad: "", tramos: [0], resume: { grupo: "g", que: "cumplen", si: [{ id: "k", v: "edad", op: "<", n: 5 }] } }], [ind("i_a", [c("menores", 2)])],
    { repeticiones: [{ id: "g", uno: "integrante", varios: "integrantes", veces: "personas", preguntas: [{ id: "edad", clase: "entero", nombre: "Edad", pregunta: "¿Nacimiento?", ayuda: "", minimo: 0, maximo: 110, unidad: "años", nace: { op: "anos", hasta: "visita" } }] }] });
  assert.deepEqual(textos(e), []); const r = registroSimulado(e, 2, e.indicadores[0], "suma"); assert.ok(r.menores >= 2 && r["rep:g"].length === r.personas); assert.match(r["rep:g"][0].edad, /^\d{4}-\d\d-\d\d$/);
  for (let s = 1; s < 60; s++) { const x = registroSimulado(e, s); assert.equal(conResumenes(e, x).menores, x.menores); } // la fecha da la misma edad
});
test("pantalla: la prueba de llenado se llena al azar y muestra un caso que suma", async () => {
  const a = await abrirApp({ hash: "#estandar-formulario" }), papeles = () => a.texto(".papeles"); await a.pulsar("Probar");
  assert.match(papeles(), /Falta un dato/); await a.pulsar("Llenar al azar"); assert.doesNotMatch(papeles(), /Falta un dato/);
  await a.pulsar("Vaciar respuestas"); await a.pulsar(/^Ver caso que suma en Hogares que hierven/); assert.match(papeles(), /3 minutos o másSuma/); assert.deepEqual(a.errores, []);
});
test("pantalla: al cambiar la base a algo imposible, el indicador lo dice", async () => {
  const a = await abrirApp({ hash: "#estandar" }); await a.pulsar([...a.d.querySelectorAll("button")].find((b) => /^Hogares que hierven el agua 3/.test(b.textContent)));
  await a.pulsar(/^Respuesta de Tratamiento|^Tratamiento del agua: Hierve/, a.d.querySelector(".editor")); const g = a.d.querySelector(".globo"); a.campo("Clora", g).click(); await a.espera(); a.campo("Hierve", a.d.querySelector(".globo")).click(); await a.espera(900);
  assert.match(a.texto(".editor .aviso--medio"), /En registros simulados: ?Ningún registro (cumple|entra)/); assert.deepEqual(a.errores, []);
});
