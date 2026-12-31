import assert from "node:assert/strict";
import { test } from "node:test";
import { buscar } from "../src/dominio/buscar.js";
import { ACCIONES, DESTINOS } from "../src/navegacion.js";
import { abrirApp } from "./navegador.mjs";

const en = (texto, x = {}) => ({ id: texto, texto, ir: ["base"], ...x }), L = [en("Revisión", { alias: ["por revisar"] }), en("Resultados"), en("Región", { alias: ["h_region"] }), en("H-001", { exacta: true }), en("H-010", { exacta: true })], de = (t) => buscar(L, t).filas.map((x) => x.texto);

test("buscar: sin tildes, por el inicio de cada palabra y por otros nombres", () => {
  assert.deepEqual(de("revision"), ["Revisión"]); assert.deepEqual(de("re"), ["Revisión", "Resultados", "Región"]); assert.deepEqual(de("por rev"), ["Revisión"]); assert.deepEqual(de("h_region"), ["Región"]);
});
test("buscar: con una falta de escritura propone lo más parecido, pero nunca otro código", () => {
  assert.deepEqual(buscar(L, "resutlados"), { filas: [L[1]], cercanas: true }); assert.deepEqual(buscar(L, "H-002"), { filas: [], cercanas: false }); assert.deepEqual(de("h-01"), ["H-010"]);
});
test("buscar: cada acción lleva a una pantalla de su caso", () => {
  for (const a of ACCIONES) assert.equal(DESTINOS.find((d) => d.id === a.ir[0])?.caso, a.caso, a.nombre);
});
test("buscador: con Ctrl K llega a un registro, a una variable y a un indicador", async () => {
  const a = await abrirApp({ hash: "#inicio" }), tecla = async (key, en, x = {}) => { en.dispatchEvent(new a.w.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...x })); await a.espera(30); };
  const ir = async (t) => { await tecla("k", a.d.body, { ctrlKey: true }); await a.escribir("Buscar en Compás", t); await a.espera(30); await tecla("Enter", a.campo("Buscar en Compás")); };
  await ir("H-001"); assert.match(a.w.location.hash, /^#base-/); assert.match(a.texto(".panel__cabeza"), /H-001/); assert.equal(a.d.querySelector(".buscador"), null);
  await ir("minutos de hervor"); assert.equal(a.w.location.hash, "#estandar"); assert.match(a.texto(".detalle"), /Minutos de hervor|cuántos minutos/i);
  await ir("recipiente"); assert.match(a.d.querySelector(".detalle").innerHTML, /Recipiente/); // ya en Estándar, también cambia
  await ir("litros de agua por"); assert.equal(a.w.location.hash, "#indicador"); assert.match(a.texto(".cifra"), /litros/);
  await tecla("k", a.d.body, { ctrlKey: true }); await a.escribir("Buscar en Compás", "zzz"); await a.espera(30); assert.match(a.texto(".buscador"), /Nada coincide con "zzz"/); assert.deepEqual(a.errores, []); a.w.close();
});
