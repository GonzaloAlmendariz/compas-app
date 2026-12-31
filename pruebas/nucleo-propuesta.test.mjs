// Cuentas hechas a mano sobre las fuentes inventadas de propuesta/nucleo.js
import test from "node:test";
import assert from "node:assert/strict";
import "../propuesta/nucleo.js";
const N = globalThis.CompasNucleo;
const fuente = (id) => N.FUENTES.find((f) => f.id === id);
function aceptar(e) {
  for (const id of e.fuentes) {
    for (const d of N.decisiones(e, fuente(id))) if (!d.valor && d.prop) e.eq[d.k] = d.prop;
    for (const r of N.repetidos(e, fuente(id))) if (!r.valor) e.rep[r.cod] = "kobo";
  }
  return e;
}
const r1 = (x) => Math.round(x * 10) / 10;

test("núcleo: sin decisiones, solo Kobo tiene dato y el rango es amplio", () => {
  // 17 hogares distintos. Con dato: H-001, 002, 004, 005 (suman) y 006. H-003 está en dos fuentes y espera decisión.
  const r = N.calcular(N.inicial());
  assert.deepEqual([r.si, r.conDato, r.pend, r.total], [4, 5, 12, 17]);
  assert.deepEqual([r1(r.cifra), r1(r.min), r1(r.max)], [80, 23.5, 94.1]); // 4/5, 4/17, 16/17
});
test("núcleo: con las propuestas aceptadas, 10 de 15 y dos por revisar", () => {
  const r = N.calcular(aceptar(N.inicial()));
  assert.deepEqual([r.si, r.conDato, r.pend], [10, 15, 2]);
  assert.deepEqual([r1(r.cifra), r1(r.min), r1(r.max)], [66.7, 58.8, 70.6]); // 10/15, 10/17, 12/17
});
test("núcleo: conservar la hoja en el repetido cambia H-003 a Hierve", () => {
  const e = aceptar(N.inicial()); e.rep["H-003"] = "zonal";
  const r = N.calcular(e);
  assert.deepEqual([r.si, r.conDato, r.total], [11, 15, 17]);
});
test("núcleo: una equivalencia resuelta sirve en la fuente siguiente", () => {
  const e = aceptar(N.inicial()); e.fuentes.push("lista");
  const d = N.decisiones(e, fuente("lista"));
  assert.equal(d.find((x) => x.crudo === "hervida").valor, "Hierve");
  assert.equal(d.find((x) => x.crudo === "clorada").valor, "");
  const r = N.calcular(e); // se suman H-018 y H-020; H-019 espera
  assert.deepEqual([r.si, r.conDato, r.pend], [12, 17, 3]);
});
test("núcleo: los cruces suman lo mismo que el total", () => {
  const e = aceptar(N.inicial()), t = N.calcular(e);
  for (const c of ["region", "tamano"]) {
    const s = N.cruzar(e, c).reduce((a, x) => [a[0] + x.c.si, a[1] + x.c.conDato, a[2] + x.c.pend], [0, 0, 0]);
    assert.deepEqual(s, [t.si, t.conDato, t.pend]);
  }
});
test("núcleo: una pregunta sin uso sale del formulario y de la base", () => {
  const e = N.inicial(); e.cruces = ["region"];
  assert.deepEqual(N.variables(e).map((v) => v.n), ["h_codigo", "h_tratamiento", "h_region"]);
  assert.ok(!N.entregas(e).base[0].includes("h_integrantes"));
  e.cuentan = []; assert.equal(N.calcular(e), null);
});
test("núcleo: efecto de cada decisión en la cifra", () => {
  const ef = N.efectos(aceptar(N.inicial())), de = (n) => ef.find((x) => x.nombre === n);
  // Código 1: dos hogares, si no trataran serían 8 de 15. Código 4: dos hogares, 12 de 15.
  assert.equal(r1(de("Código 1").min), 53.3); assert.equal(r1(de("Código 4").max), 80);
  assert.equal(r1(de("H-003, repetido").min), 73.3); // 11 de 15
  assert.equal(r1(de("hervida").min), 60); // H-007, 9 de 15
  assert.deepEqual(N.efectos(N.inicial()), []);
});
test("núcleo: comparación entre mediciones y grupos, con rango", () => {
  const e = N.inicial(); let c = N.comparar(e);
  // Con: 18/38 a 28/37. Sin: 18/38 a 21/38.
  assert.deepEqual([r1(c.con.v), r1(c.sin.v), r1(c.dif.v)], [28.3, 7.9, 20.4]);
  // Extremos sobre 40: con 28/40 - 20/40 y 31/40 - 18/40. Sin 21/40 - 20/40 y 23/40 - 18/40.
  assert.deepEqual([r1(c.dif.min), r1(c.dif.max)], [7.5, 30]);
  e.cierreIgual = false; c = N.comparar(e); // "Filtra" pasa a por revisar: 25/34 y 19/36
  assert.deepEqual([r1(c.cierre.con.cifra), r1(c.cierre.sin.cifra), c.cierre.con.pend], [73.5, 52.8, 6]);
});
test("núcleo: cambiar la definición conserva la cifra de la fijada", () => {
  const e = aceptar(N.inicial()); assert.equal(N.contraFijada(e), null);
  e.cuentan = ["Hierve", "Clora"]; assert.equal(r1(N.contraFijada(e).cifra), 66.7);
});
test("núcleo: avance de la muestra", () => {
  const e = N.inicial(); // 17 códigos distintos de 20
  assert.deepEqual(N.avance(e), { previstos: 20, recibidos: 17, faltan: ["H-018", "H-019", "H-020"] });
  e.fuentes.push("lista"); assert.equal(N.avance(e).recibidos, 20);
});
