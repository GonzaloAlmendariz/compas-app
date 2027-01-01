// Al menos n condiciones, y una variable que cuenta cuántas se cumplen. Cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { cambiosDesdeFijada, conIndicador, cuenta, fijar, usos, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { retirarVariable } from "../src/dominio/medicion/editar.js";
import { suma, valorDe } from "../src/dominio/medicion/evaluar.js";
import { calcular, pasos } from "../src/dominio/medicion/indicador.js";
import { seccionesContraidas, vistaDelMapa } from "../src/dominio/medicion/relaciones.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";

const SN = [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }], P = ["compost", "cobertura", "rotacion", "cerco"];
// Cumplen: 001 los 4, 002 dos, 003 uno, 004 dos y falta uno, 005 uno y faltan dos, 006 ninguno
const FILAS = [["001", "si", "si", "si", "si"], ["002", "si", "si", "no", "no"], ["003", "no", "no", "si", "no"], ["004", "si", "no", "si", ""], ["005", "si", "", "", "no"], ["006", "no", "no", "no", "no"]];
export function practicas(ind = {}) {
  const variables = [{ id: "codigo", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "Código", ayuda: "", prefijo: "", cifras: 3 }, ...P.map((id) => ({ id, clase: "opciones", nombre: id, pregunta: `¿Usa ${id}?`, ayuda: "", opciones: SN })),
    { id: "cuantas", clase: "calculada", nombre: "Prácticas", pregunta: "", ayuda: "", unidad: "prácticas", op: "cuenta", cuentan: P.map((v, k) => ({ id: `k${k}`, v, vals: ["si"] })) }], ids = ["codigo", ...P];
  return conIndicador({ nombre: "Parcelas", revisor: "", uno: "parcela", varios: "parcelas", secciones: [], variables, fijada: null, padron: [], valores: {}, repetidos: {},
    indicadores: [{ id: "i_1", nombre: "Usan dos prácticas o más", origen: "Equipo técnico", meta: null, tipo: "porcentaje", une: "minimo", cuantas: 2, cond: P.map((v, k) => ({ id: `c${k}`, v, vals: ["si"] })), base: [], num: null, den: null, ...ind }],
    fuentes: [{ id: "f", nombre: "Lista", archivo: "l.csv", cargada: "2026-12-31", medicion: "base", preguntas: {}, sinOpciones: {}, columnas: Object.fromEntries(ids.map((x) => [x, x])), filas: FILAS.map((f) => Object.fromEntries(ids.map((x, k) => [x, f[k]]))) }] });
}
const de = (e) => { const c = calcular(e, ordenar(e), "base"); return [c.si, c.conDato, c.pendientes]; };

test("conteo: al menos 2 de 4. Un dato que falta solo deja sin resolver si puede cambiar la respuesta", () => {
  // 004 ya cumple dos y suma aunque falte una. 005 cumple una y le faltan dos: por revisar. 3 de 5
  const e = practicas(); assert.deepEqual(de(e), [3, 5, 1]);
  // Con 3 de 4: 001 sí. 004 y 005 podrían llegar a tres. 1 de 4
  assert.deepEqual(de(practicas({ cuantas: 3 })), [1, 4, 2]);
  // Con 1 equivale a "o", con 4 a "y"
  assert.deepEqual(de(practicas({ cuantas: 1 })), de(practicas({ une: "alguna" }))); assert.deepEqual(de(practicas({ cuantas: 4 })), de(practicas({ une: "todas" })));
  // Con dato 5: cumplen al menos una 4, al menos dos 3
  assert.deepEqual(pasos(e, ordenar(e), "base").map((p) => p.n), [6, 5, 4, 3]); assert.match(cuenta(e), /con al menos 2 de 4: compost "Sí"/);
});
test("conteo: promedio de prácticas, con mínimo y máximo por lo que falta", () => {
  // Con todo respondido: 4, 2, 1 y 0. Promedio 7 entre 4. 004 tiene 2 o 3 y 005 de 1 a 3: entre 10/6 y 13/6
  const e = practicas({ tipo: "promedio", num: "cuantas", cond: [] }), c = calcular(e, ordenar(e), "base"); assert.deepEqual([c.cifra, c.conDato, c.pendientes, c.minimo, c.maximo], [1.75, 4, 2, 10 / 6, 13 / 6]);
  assert.ok(usos(e).get("cerco").some((x) => x.nombre === 'Cálculo de "Prácticas"')); assert.deepEqual(validarEstandar(e), []);
  const x = practicas({ cond: [{ id: "a", v: "cuantas", op: ">=", n: 2 }], une: "todas" }); assert.deepEqual(de(x), [2, 4, 2]); // el conteo necesita todas las respuestas
});
test("conteo: XLSForm y ficha", () => {
  const e = practicas({ base: [{ id: "b", v: "cuantas", op: ">=", n: 1 }] }), [s] = xlsform(e, "1"), f = (n) => s.filas.find((x) => x[1] === n)[s.filas[0].indexOf("calculation")];
  assert.match(f("cuantas"), /^if\(\(\$\{compost\} = 'si' or .* and .*, \(if\(\$\{compost\} = 'si', 1, 0\) \+ .*\), ''\)$/); assert.match(f("i_1"), /\) >= 2, 1, if\(.*\) > 2, 0, ''\)\)$/);
  const v = fichaDesdeHojas(hojasDeFicha(e)), sin = (cs) => cs.map(({ id, ...c }) => c); assert.deepEqual([v.indicadores[0].une, v.indicadores[0].cuantas, sin(v.variables.at(-1).cuentan)], ["minimo", 2, sin(e.variables.at(-1).cuentan)]);
});
test("conteo: errores, retiro de una pregunta y constancia", () => {
  assert.match(validarEstandar(practicas({ cuantas: 5 })).at(-1).texto, /van de 1 a 4/);
  const e = practicas(), r = retirarVariable(e, "cerco"); assert.deepEqual([r.variables.at(-1).cuentan.length, r.indicadores[0].cond.length], [3, 3]);
  const f = fijar(e, "Ana", "2026-12-31"); assert.deepEqual(cambiosDesdeFijada({ ...f, indicador: undefined, indicadores: [{ ...f.indicadores[0], cuantas: 3 }] }), ["cuenta"]);
});
test("conteo: los cálculos de Kobo dan lo mismo que la app en las 81 combinaciones de respuestas", () => {
  const e = practicas({ base: [{ id: "b", v: "cuantas", op: ">=", n: 0 }] }), [s] = xlsform(e, "1"), fila = (n) => s.filas.find((x) => x[1] === n)[s.filas[0].indexOf("calculation")];
  const aJs = (t) => new Function("r", "SI", `return ${t.replace(/\$\{(\w+)\}/g, "r.$1").replace(/\bif\(/g, "SI(").replace(/\bnot\(/g, "!(").replace(/\band\b/g, "&&").replace(/\bor\b/g, "||").replace(/(?<![<>!=])=(?!=)/g, "==")}`), [kConteo, kInd] = [fila("cuantas"), fila("i_1")].map(aJs), SI = (c, a, b) => (c ? a : b);
  let n = 0;
  for (const a of ["si", "no", ""]) for (const b of ["si", "no", ""]) for (const c of ["si", "no", ""]) for (const d of ["si", "no", ""]) {
    const v = { compost: a, cobertura: b, rotacion: c, cerco: d }, r = { codigo: "001", valores: v }, p = suma(e, r, e.indicadores[0]), x = valorDe(e, r, "cuantas");
    assert.equal(kInd(v, SI), p === null ? "" : p ? 1 : 0, JSON.stringify(v)); assert.equal(kConteo(v, SI), x.estado === "dato" ? x.x : "", JSON.stringify(v)); n++;
  }
  assert.equal(n, 81);
});
test("mapa: la búsqueda muestra lo que coincide y lo que se une a ello", () => {
  const e = practicas({ cond: [{ id: "a", v: "compost", vals: ["si"] }], une: "todas" }), en = (r) => r && [[...r.variables].sort(), [...r.indicadores]];
  assert.equal(vistaDelMapa(e, "", { tipo: "i", id: "i_1" }, false), null); assert.equal(vistaDelMapa(e, "", null, true), null);
  assert.deepEqual(en(vistaDelMapa(e, "", { tipo: "i", id: "i_1" }, true)), [["compost"], ["i_1"]]);
  assert.deepEqual(en(vistaDelMapa(e, "CÉRCO", null, false)), [["cerco", "cuantas"], []]); // el conteo la usa
  assert.deepEqual([vistaDelMapa(e, "nada así", { tipo: "v", id: "cerco" }, false).encontrados, [...vistaDelMapa(e, "nada así", { tipo: "v", id: "cerco" }, false).variables]], [0, ["cerco"]]);
});

test("mapa: en uno grande se contrae la sección sin uso, salvo que la persona elija otra cosa", () => {
  const e = practicas({ cond: [{ id: "a", v: "compost", vals: ["si"] }], une: "todas" }), t = { ...e, secciones: ["s1", "s2", "s3"].map((id) => ({ id, nombre: id, si: null })), variables: [...e.variables.filter((v) => v.id !== "cuantas").map((v) => ({ ...v, seccion: { compost: "s1", cobertura: "s1", rotacion: "s2", cerco: "s2" }[v.id] ?? null }))] }, c = (...x) => [...seccionesContraidas(t, ...x)];
  assert.deepEqual([c({}, false, null), c({}, true, null), c({ s2: false, s1: true }, true, null)], [[], ["s2"], ["s1"]]); // s3 está vacía
  assert.deepEqual([c({}, true, { tipo: "v", id: "cerco" }), c({ s1: true }, false, { tipo: "v", id: "compost" })], [[], []]); // lo elegido queda a la vista
});
