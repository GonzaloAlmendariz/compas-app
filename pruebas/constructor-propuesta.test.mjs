// Cuentas hechas a mano sobre los veinte hogares de propuesta/constructor/ejemplo.js
import assert from "node:assert/strict";
import test from "node:test";
import { EJEMPLO as E } from "../propuesta/constructor/ejemplo.js";
import { calcular, conectar, cumple, entra, errores, motivoMover, pasos, porCategoria, retirarOpcion, retirarVariable, suma, usos, valor, xlsform } from "../propuesta/constructor/modelo.js";

const ind = (id, e = E) => e.indicadores.find((i) => i.id === id), cerca = (a, b) => assert.ok(Math.abs(a - b) < 0.005, `${a} no es ${b}`);

test("porcentaje con una variable: 14 de 19, y un hogar sin dato", () => {
  const r = calcular(E, ind("i_trata"));
  assert.deepEqual([r.si, r.conDato, r.sinDato], [14, 19, 1]);
  cerca(r.cifra, 73.684); cerca(r.minimo, 70); cerca(r.maximo, 75);
});
test("dos condiciones: si una ya no se cumple, el dato que falta en la otra no importa", () => {
  // H-010 no tiene tratamiento, pero guarda sin tapa: no suma. H-015 no trata: no suma. Solo H-018 queda sin resolver.
  const r = calcular(E, ind("i_segura"));
  assert.deepEqual([r.si, r.conDato, r.sinDato], [11, 19, 1]);
  cerca(r.cifra, 57.895); cerca(r.minimo, 55); cerca(r.maximo, 60);
});
test("con otra base: 5 de los 7 que hierven con dato; H-010 podría entrar o no", () => {
  const r = calcular(E, ind("i_hervor"));
  assert.deepEqual([r.si, r.conDato, r.sinDato], [5, 7, 2]);
  cerca(r.cifra, 71.429); cerca(r.minimo, 55.556); cerca(r.maximo, 77.778);
});
test("promedio de una variable calculada: 232 entre 19, y el dato que falta va de 5 a 300 litros entre 3 personas", () => {
  const r = calcular(E, ind("i_litros"));
  assert.equal(r.conDato, 19);
  cerca(r.cifra, 232 / 19); cerca(r.minimo, (232 + 5 / 3) / 20); cerca(r.maximo, (232 + 100) / 20);
});
test("razón de totales: 955 litros entre 80 personas", () => {
  const r = calcular(E, { ...ind("i_litros"), tipo: "razon", num: "h_litros", den: "h_integrantes" });
  assert.deepEqual(r.totales, [955, 80]);
  cerca(r.cifra, 11.9375); cerca(r.minimo, 960 / 83); cerca(r.maximo, 1255 / 83);
});
test("rango de una razón con total negativo: -6 entre 1 a 60 minutos", () => {
  const e = { ...E, variables: E.variables.map((v) => (v.id === "h_litros_persona" ? { ...v, a: "h_integrantes", op: "menos", b: "h_litros" } : v)) };
  const i = { ...ind("i_litros"), tipo: "razon", num: "h_litros_persona", den: "h_minutos" };
  const r = calcular(e, i, [{ h_integrantes: 4, h_litros: 10, h_tratamiento: "hierve", h_minutos: "" }]);
  cerca(r.minimo, -6); cerca(r.maximo, -0.1);
});
test("sin mínimo o máximo no hay rango ni descarga", () => {
  const e = { ...E, variables: E.variables.map((v) => (v.id === "h_litros" ? { ...v, minimo: null } : v)) };
  assert.equal(calcular(e, ind("i_litros")).minimo, null);
  assert.ok(errores(e).some((x) => /"Litros al día" necesita un mínimo/.test(x)));
});
test("una pregunta que no correspondía no es un dato que falta", () => {
  const [, clora, , , , , , , , sinDato] = E.registros;
  assert.equal(valor(E, clora, "h_minutos").estado, "no");
  assert.equal(valor(E, sinDato, "h_minutos").estado, "falta");
  assert.equal(cumple(E, clora, ind("i_hervor").cond[0]), false);
});
test("pasos y categorías", () => {
  assert.deepEqual(pasos(E, ind("i_segura")).map((p) => p.n), [20, 19, 13, 11]);
  assert.deepEqual(pasos(E, ind("i_hervor")).map((p) => p.n), [20, 8, 7, 5]);
  const ladera = porCategoria(E, ind("i_trata"), "h_region").find((x) => x.nombre === "Ladera"); // H-002, H-008 y H-020 sí, H-015 no
  assert.deepEqual([ladera.si, ladera.conDato], [3, 4]);
});
test("solo entra al formulario lo que sirve para algo", () => {
  const nombres = (e) => xlsform(e, "Prueba", "1")[0].filas.map((f) => f[1]);
  assert.equal(usos(E).get("h_fuente").length, 0);
  assert.ok(!nombres(E).includes("h_fuente"));
  assert.ok(nombres(E).includes("h_integrantes")); // la usa un cálculo que usa un indicador
  const sin = { ...E, indicadores: E.indicadores.filter((i) => i.id !== "i_litros") };
  assert.ok(!nombres(sin).includes("h_litros") && !nombres(sin).includes("h_integrantes"));
});
test("conectar: agrega la condición sin suponer la respuesta y rechaza un promedio de texto", () => {
  const a = conectar(E, ind("i_trata"), "h_fuente");
  assert.equal(calcular(E, a.indicador).motivo, 'Falta la respuesta de "Fuente del agua"');
  assert.match(conectar(E, ind("i_litros"), "h_fuente").motivo, /no es numérica/);
  assert.match(conectar(E, ind("i_trata"), "h_codigo").motivo, /identifica/);
});
test("retirar una variable u opción limpia lo que dependía de ella", () => {
  const a = retirarVariable(E, "h_litros");
  assert.ok(!a.variables.some((v) => v.id === "h_litros_persona"));
  assert.equal(ind("i_litros", a).num, null);
  assert.equal(a.variables.find((v) => v.id === "h_minutos").si.v, "h_tratamiento");
  const b = retirarOpcion(E, "h_tratamiento", "hierve");
  assert.deepEqual(ind("i_trata", b).cond[0].vals, ["clora", "filtra"]);
  assert.equal(errores(b).some((x) => /abre "Minutos de hervor"/.test(x)), true);
});
test("una condición de pregunta sin respuesta elegida todavía no rige", () => {
  const e = { ...E, variables: E.variables.map((v) => (v.id === "h_litros" ? { ...v, si: { v: "h_tratamiento", vals: [] } } : v)) };
  assert.equal(calcular(e, ind("i_litros")).conDato, 19);
  assert.equal(comparar(e), 60);
});
test("una pregunta no pasa delante de la que decide si se hace", () => {
  assert.match(motivoMover(E, "h_minutos", -1), /Depende de "Tratamiento"/);
  assert.equal(motivoMover(E, "h_recipiente", -1), "");
});

// El formulario y Compás calculan lo mismo. Se traduce cada fórmula de Kobo a JavaScript y se compara registro por registro.
const evaluar = (formula, r) => {
  const js = formula.replace(/\$\{(\w+)\}/g, "V('$1')").replace(/!=/g, "<>").replace(/(?<![<>])=/g, "===").replace(/<>/g, "!==").replace(/\band\b/g, "&&").replace(/\bor\b/g, "||").replace(/\bnot\(/g, "!(").replace(/\bdiv\b/g, "/").replace(/\bif\(/g, "SI(");
  return new Function("V", "SI", `return ${js}`)((id) => r[id] ?? "", (c, a, b) => (c ? a : b));
};
const comparar = (e) => {
  const survey = xlsform(e, "Prueba", "1")[0].filas.slice(1);
  let vistos = 0;
  for (const registro of e.registros) {
    const r = { ...registro };
    for (const f of survey) if (f[0] === "calculate") r[f[1]] = evaluar(f[8], r); else if (f[5] && !evaluar(f[5], r)) r[f[1]] = "";
    for (const i of e.indicadores) {
      const a = (x) => (x === null ? "" : Number(x));
      if (i.tipo === "porcentaje") { assert.equal(r[i.id], a(suma(e, r, i)), `${i.id} en ${r.h_codigo}`); vistos++; }
      if (i.base.length) assert.equal(r[`${i.id}_base`], a(entra(e, r, i)), `${i.id}_base en ${r.h_codigo}`);
    }
  }
  return vistos;
};
test("el XLSForm calcula cada registro igual que Compás", () => {
  assert.equal(comparar(E), 60);
  // Con "alguna", mínimos y una calculada dentro de una condición
  const i = { ...ind("i_segura"), id: "i_otro", une: "alguna", cond: [{ id: "a", v: "h_minutos", op: "<=", n: 3 }, { id: "b", v: "h_litros_persona", op: ">=", n: 14 }, { id: "c", v: "h_recipiente", vals: ["sin_tapa"] }], base: [{ id: "d", v: "h_fuente", vals: ["rio", "pozo"] }] };
  assert.equal(comparar({ ...E, indicadores: [i, { ...i, id: "i_todas", une: "todas" }] }), 40);
});
