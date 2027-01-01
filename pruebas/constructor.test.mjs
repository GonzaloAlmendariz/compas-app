// Varios indicadores en un estudio, su edición y el formulario. Cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
import { revisarEstudio } from "../src/datos/almacen.js";
import { conectar, motivoMover, renombrar, renombrarOpcion, retirarOpcion, retirarVariable } from "../src/dominio/medicion/editar.js";
import { cifraEnTexto, conIndicador, cuenta, enFormulario, escalaDe, faltaEn, impiden, unidadDe, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { papel, valorDe } from "../src/dominio/medicion/evaluar.js";
import { calcular, comparar, cruzar, efectos, noAportan, pasos } from "../src/dominio/medicion/indicador.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const nuevo = () => structuredClone(ESTUDIO_EJEMPLO), r1 = (x) => (x === null ? null : Math.round(x * 10) / 10), i = (e, id) => e.indicadores.find((x) => x.id === id);
/** Seis hogares: fuente de agua, tratamiento (se pregunta si el agua no viene de la red), litros y personas. */
const FILAS = [["001", "pozo", "si", 60, 3], ["002", "pozo", "no", 40, 4], ["003", "red", "", 90, 3], ["004", "pozo", "", 50, 5], ["005", "", "si", 20, ""], ["006", "red", "si", "", 2]];
function seis(indicador) {
  const variables = [
    { id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "Código", ayuda: "", prefijo: "", cifras: 3 },
    { id: "agua", clase: "opciones", nombre: "Fuente", pregunta: "¿De dónde viene el agua?", ayuda: "", opciones: [{ valor: "red", rotulo: "Red" }, { valor: "pozo", rotulo: "Pozo" }] },
    { id: "trata", clase: "opciones", nombre: "Trata", pregunta: "¿Trata el agua?", ayuda: "", si: { v: "agua", vals: ["pozo"] }, opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] },
    { id: "litros", clase: "entero", nombre: "Litros", pregunta: "¿Litros?", ayuda: "", minimo: 10, maximo: 100, unidad: "litros" },
    { id: "personas", clase: "entero", nombre: "Personas", pregunta: "¿Personas?", ayuda: "", minimo: 1, maximo: 10 },
    { id: "por_persona", clase: "calculada", nombre: "Litros por persona", pregunta: "", ayuda: "", a: "litros", op: "div", b: "personas", unidad: "litros" },
  ];
  const ids = ["codigo", "agua", "trata", "litros", "personas"], base = { id: "i_1", nombre: "Prueba", origen: "Equipo técnico", meta: null, tipo: "porcentaje", une: "todas", cond: [], base: [], num: null, den: null };
  return { nombre: "Seis", revisor: "", uno: "hogar", varios: "hogares", indicadores: [{ ...base, ...indicador }], variables, fijada: null, padron: [], valores: {}, repetidos: {},
    fuentes: [{ id: "f", nombre: "Lista", archivo: "l.csv", cargada: "2026-12-31", medicion: "base", preguntas: {}, sinOpciones: {}, columnas: Object.fromEntries(ids.map((x) => [x, x])), filas: FILAS.map((f) => Object.fromEntries(ids.map((x, k) => [x, f[k]]))) }] };
}
const trata = { id: "a", v: "trata", vals: ["si"] }, pozo = { id: "b", v: "agua", vals: ["pozo"] }, cuentaDe = (e) => { const c = calcular(e, ordenar(e), "base"); return [c.si, c.conDato, c.pendientes, r1(c.cifra), r1(c.minimo), r1(c.maximo)]; };

test("constructor: una pregunta que no correspondía no suma, y la que falta queda por revisar", () => {
  // Trata: 001 sí; 002 no; 003 y 006 usan la red, no correspondía; 004 y 005 faltan. 1 de 4, entre 1/6 y 3/6
  const e = seis({ cond: [trata] }); assert.deepEqual(cuentaDe(e), [1, 4, 2, 25, 16.7, 50]);
  assert.deepEqual(ordenar(e).registros.map((r) => papel(e, r, e.indicadores[0])), ["suma", "no", "no", "revisar", "revisar", "no"]);
  assert.equal(valorDe(e, ordenar(e).registros[5], "trata").estado, "no"); // trae "sí", pero no se le debía preguntar
});
test("constructor: el límite de la base saca registros de la cuenta", () => {
  // Solo pozo: 001 sí, 002 no, 004 falta. 005 no se sabe si entra. 1 de 2. Mínimo: 1/4. Máximo: 3/4
  assert.deepEqual(cuentaDe(seis({ cond: [trata], base: [pozo] })), [1, 2, 2, 50, 25, 75]);
});
test("constructor: dos condiciones, con y y con o", () => {
  const litros = { id: "c", v: "litros", op: ">=", n: 50 };
  // Trata y 50 litros o más: 001 sí; 002, 003, 006 no por la primera; 005 no por la segunda; 004 falta tratar. 1 de 5
  assert.deepEqual(cuentaDe(seis({ cond: [trata, litros] })).slice(0, 4), [1, 5, 1, 20]);
  // Con "o": 001, 003 y 004 por los litros; 002 no; 005 falta tratar; 006 falta litros. 3 de 4
  const o = seis({ une: "alguna", cond: [trata, litros] }); assert.deepEqual(cuentaDe(o).slice(0, 4), [3, 4, 2, 75]);
  assert.match(cuenta(o), /Porcentaje de hogares con Trata "Sí" o Litros de 50 o más, entre el total de hogares con dato/);
});
test("constructor: promedio y razón de totales", () => {
  // Litros por persona: 20, 10, 30, 10 y dos sin dato. 70 / 4 = 17.5. Con 005 entre 20/10 y 20/1, y 006 entre 10/2 y 100/2: 77/6 y 140/6
  const p = seis({ tipo: "promedio", num: "por_persona" }); assert.deepEqual(cuentaDe(p).slice(1), [4, 2, 17.5, 12.8, 23.3]);
  assert.equal(unidadDe(p), "litros"); assert.equal(cifraEnTexto(p.indicadores[0], 17.5), "17.5");
  // Total de litros entre total de personas: 240 / 15
  const q = seis({ tipo: "razon", num: "litros", den: "personas" }); assert.equal(cuentaDe(q)[3], 16);
  assert.deepEqual([escalaDe(p, p.indicadores[0], [17.5]).maximo, escalaDe(p, p.indicadores[0], [23.3]).maximo], [20, 25]);
});
test("constructor: los indicadores del ejemplo se calculan por separado", () => {
  const e = nuevo(), o = ordenar(e), de = (id, m) => { const c = calcular(conIndicador(e, id), o, m); return [c.si, c.conDato, r1(c.cifra)]; };
  assert.deepEqual([de("i_trata", "base"), de("i_trata", "cierre")], [[7, 10, 70], [15, 18, 83.3]]);
  assert.deepEqual([de("i_segura", "base"), de("i_segura", "cierre")], [[4, 6, 66.7], [13, 19, 68.4]]);
  assert.deepEqual([de("i_hervor", "base"), de("i_hervor", "cierre")], [[1, 2, 50], [7, 8, 87.5]]);
  assert.deepEqual([de("i_litros", "base").slice(1), de("i_litros", "cierre").slice(1)], [[6, 12], [18, 12.6]]);
  const s = conIndicador(e, "i_segura"); assert.deepEqual(noAportan(s, o, "base").map((x) => x.fuente.id), ["zonal", "encuesta"]); assert.deepEqual(pasos(s, o, "cierre").map((x) => x.n), [19, 19, 15, 13]);
  assert.equal(cruzar(s, o, "cierre", "h_region").reduce((n, x) => n + x.total, 0), 19);
  assert.ok(efectos(s, o, "base").every((x) => x.fuente !== "Registro de una oficina zonal")); // esa fuente no entra en este indicador
  assert.equal(comparar(s, o, "base", "cierre").nivel, "comparable");
});
test("constructor: un indicador a medio definir no detiene a los demás", () => {
  const e = nuevo(); i(e, "i_segura").cond[1].vals = []; assert.match(faltaEn(e, i(e, "i_segura")), /Recipiente/);
  assert.equal(validarEstandar(e).length, 1); assert.deepEqual(impiden(e), []); e.indicadores = [i(e, "i_segura")]; assert.equal(impiden(e).length, 1);
});
test("constructor: retirar y renombrar alcanza a todo lo que lo usa", () => {
  const e = nuevo(), sin = retirarVariable(e, "h_litros"); assert.ok(!sin.variables.some((v) => v.id === "h_litros_persona")); assert.equal(i(sin, "i_litros").num, null);
  const r = renombrar(e, "h_tratamiento", "trata"); assert.equal(i(r, "i_hervor").base[0].v, "trata"); assert.equal(r.variables.find((v) => v.id === "h_minutos").si.v, "trata"); assert.deepEqual(validarEstandar({ ...r, fuentes: [] }), []);
  const q = retirarOpcion(e, "h_tratamiento", "clora"); assert.deepEqual(i(q, "i_trata").cond[0].vals, ["hierve", "filtra"]);
  assert.deepEqual(renombrarOpcion(e, "h_tratamiento", "hierve", "hervida").variables.find((v) => v.id === "h_minutos").si.vals, ["hervida"]);
  assert.match(motivoMover(e, "h_minutos", -1), /depende de/);
});
test("constructor: una variable sin uso queda fuera del formulario", () => {
  const e = nuevo(); e.indicadores = e.indicadores.filter((x) => x.id !== "i_segura"); assert.ok(!enFormulario(e).some((v) => v.id === "h_recipiente")); assert.ok(!JSON.stringify(xlsform(e, "1")).includes("h_recipiente"));
  assert.equal(revision(e, ordenar(e)).pendientes.some((l) => l.variable === "h_recipiente"), false);
});
test("constructor: solo una variable numérica se promedia", () => {
  const e = seis({ tipo: "promedio" }); assert.match(conectar(e, e.indicadores[0], "agua").motivo, /no es numérica/); assert.equal(conectar(e, e.indicadores[0], "litros").indicador.num, "litros"); assert.match(conectar(e, e.indicadores[0], "codigo").motivo, /no se calcula/);
});
test("constructor: un estudio de la primera versión se abre con la misma cifra", () => {
  const e = seis({ cond: [{ ...pozo }] }), { indicadores, uno, varios, ...resto } = e;
  const viejo = { ...resto, indicador: { nombre: "Agua de pozo", origen: "Financiador", meta: 50, uno, varios, variable: "agua", cuentan: ["pozo"] }, fijada: { fecha: "2026-01-02", autor: "Ana", conDatos: false, cuentan: ["pozo"], rotulos: ["Pozo"], pregunta: "¿De dónde?", opciones: e.variables[1].opciones },
    variables: e.variables.filter((v) => ["codigo", "agua", "personas"].includes(v.id)).map((v) => ({ ...v, uso: v.id === "codigo" ? "identificacion" : v.id === "agua" ? "indicador" : "cruce", ...(v.clase === "entero" && { tramos: [1] }) })), fuentes: e.fuentes.map(({ preguntas, ...f }) => ({ ...f, pregunta: "igual", sinOpciones: ["red"] })) };
  const x = revisarEstudio(viejo); assert.deepEqual(cuentaDe(x), [3, 5, 1, 60, 50, 66.7]); // 001, 002 y 004 de cinco con dato
  assert.deepEqual([x.uno, x.indicadores[0].meta, x.fuentes[0].preguntas.agua, x.fuentes[0].sinOpciones.agua, x.variables.find((v) => v.id === "personas").cruce], ["hogar", 50, "igual", ["red"], true]); assert.equal(x.fijada.indicadores[0].cond[0].vals[0], "pozo");
});

const estudio = (a) => a.trabajo().estudio, sin = (a) => assert.deepEqual(a.errores, []);
test("constructor: en la app, unir una variable, elegir su respuesta y deshacer", async () => {
  const a = await abrirApp({ hash: "#estandar" }); await a.pulsar(/^Nuevo indicador/); await a.pulsar("En blanco"); assert.equal(estudio(a).indicadores.length, 5); await a.pulsar("Cerrar el detalle");
  await a.pulsar("Unir Recipiente a un indicador"); await a.pulsar("Unir Recipiente a Indicador sin nombre"); const id = estudio(a).indicadores[4].id;
  assert.match(a.texto(".globo"), /Con tapa/); a.d.querySelectorAll(".globo input")[0].click(); await a.espera(); assert.deepEqual(estudio(a).indicadores[4].cond[0].vals, ["con_tapa"]); await a.pulsar("Listo");
  assert.match(a.texto(".nodo--indicador:last-child"), /Con tapa.*Cierre, 1\d de 19/);
  a.d.dispatchEvent(new a.w.KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true })); await a.espera(); assert.deepEqual(estudio(a).indicadores.find((x) => x.id === id).cond[0].vals, []);
  sin(a); a.w.close();
});
test("constructor: la prueba de llenado muestra qué haría el registro", async () => {
  const a = await abrirApp({ hash: "#estandar-formulario" }); await a.pulsar("Probar"); await a.pulsar("Todo"); const marcar = async (t) => { [...a.d.querySelectorAll(".telefono label")].find((l) => l.textContent === t).querySelector("input").click(); await a.espera(); };
  assert.ok(!/minutos/i.test(a.texto(".telefono"))); await marcar("Hierve"); assert.match(a.texto(".telefono"), /minutos/i); assert.match(a.texto(".papeles"), /que bebenSuma.*con tapaFalta un dato/);
  await marcar("No trata"); assert.match(a.texto(".papeles"), /que bebenEstá en la base y no suma.*con tapaEstá en la base y no suma.*o másFuera de la base/); sin(a); a.w.close();
});
test("constructor: Resultados cambia de indicador y lo recuerda", async () => {
  const a = await abrirApp({ hash: "#indicador-cierre" }); await a.pulsar(/^Litros de agua por persona/); assert.match(a.texto(".cifra"), /12\.6 litros18 hogares/); await a.pulsar("Comparación"); assert.match(a.texto(".tabla--elegir .es-actual"), /^Litros de agua por persona.*\+0\.6$/); await a.pulsar(/^Hogares que tratan el agua que beben/); assert.match(a.texto("[aria-label='Comparación entre mediciones']"), /70\.0 %7 de 10/); await a.pulsar(/^Litros de agua por persona/); await a.pulsar("Cierre");
  await a.pulsar("Registros"); await a.pulsar("Resultados"); assert.match(a.texto(".cifra"), /litros/); sin(a); a.w.close();
});
test("mapa: deshacer quita la variable que se estaba uniendo y la pantalla sigue", async () => {
  const a = await abrirApp({ hash: "#estandar" }), puertos = () => [...a.d.querySelectorAll("button.puerto")], antes = puertos().length;
  await a.pulsar(/^Nuevo indicador/); await a.pulsar(/^Una cantidad entre otra, en cada registro/); assert.ok(puertos().length > antes);
  const nueva = puertos().find((b) => /dormitorio/.test(b.getAttribute("aria-label"))); await a.pulsar(nueva); assert.ok(a.d.querySelector(".puerto--activo")); await a.pulsar("Deshacer");
  assert.ok(a.d.querySelector("h1")); assert.equal(puertos().length, antes); assert.ok(!a.d.querySelector(".puerto--activo")); assert.deepEqual(a.errores, []); a.w.close();
});
