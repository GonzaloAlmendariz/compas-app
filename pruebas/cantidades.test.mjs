import assert from "node:assert/strict";
import { test } from "node:test";
import { numeroEnPalabras, proponerCantidad } from "../src/dominio/medicion/cantidades.js";
import { leer } from "../src/dominio/medicion/ordenar.js";

const V = { id: "x", clase: "entero", minimo: 0, maximo: 5000 };
test("números en palabras", () => {
  for (const [t, n] of [["tres", 3], ["veintidós", 22], ["veintiún", 21], ["treinta y cinco", 35], ["ciento veinte", 120], ["quinientas", 500], ["mil", 1000], ["dos mil quinientos cuatro", 2504], ["novecientos noventa y nueve", 999], ["veintinueve", 29], ["dieciséis", 16], ["tres cuatro", null], ["cinco veinte", null], ["mil mil", null], ["casa", null], ["", null]]) assert.equal(numeroEnPalabras(t), n, t);
});
test("una cantidad escrita de otra forma se propone y no se aplica sola", () => {
  for (const [t, n] of [["120 litros", 120], ["120 l/día", 120], ["120?", 120], ["aprox. 120", 120], ["~120", 120], ["unos 120 litros", 120], ["Más o menos ochenta", 80], ["12O", 120], ["1,200", 1200], ["1.200", 1200], ["2 mil", 2000], ["3 docenas", 36], ["ninguno", 0], ["cuatro", 4], ["120 (estimado)", 120], ["4 personas", 4]]) {
    const r = leer(V, t); assert.equal(r.valor, undefined, t); assert.equal(r.propuesta?.valor, n, t); assert.ok(r.propuesta.motivo);
  }
});
test("no se propone lo que puede ser otra cantidad ni lo que sale del rango", () => {
  for (const t of ["120-130", "80 a 100", ">100", "2x60", "2 y medio", "3 o más", "1/2", "120,5", "7000 litros", "2 millones", "5 menos", "sí"]) assert.equal(proponerCantidad(V, t), null, t);
  assert.equal(proponerCantidad({ ...V, decimales: true }, "1.500"), null); assert.equal(proponerCantidad({ ...V, decimales: true }, "2,5 kg").valor, 2.5);
  assert.deepEqual(leer(V, "120"), { valor: 120 }); assert.deepEqual(leer(V, "7000"), { falta: "fueraDeRango" }); assert.deepEqual(leer(V, "7000 litros"), { falta: "fueraDeRango" });
});
test("una cantidad en otra unidad se convierte o no se propone", () => {
  const M = { ...V, nombre: "Minutos de hervor", unidad: "minutos" }, L = { ...V, nombre: "Litros al día", unidad: "litros" }, K = { ...V, nombre: "Distancia", unidad: "km" };
  assert.deepEqual(proponerCantidad(M, "2 horas"), { valor: 120, motivo: 'Está en otra unidad: "horas"', duda: true }); assert.equal(proponerCantidad(M, "15 min").valor, 15); assert.equal(proponerCantidad(M, "15 minutos").duda, undefined);
  assert.equal(proponerCantidad(M, "30 segundos"), null); assert.equal(proponerCantidad(L, "3 días"), null); assert.equal(proponerCantidad(L, "120 lts").valor, 120); assert.equal(proponerCantidad(K, "2000 metros").valor, 2); assert.equal(proponerCantidad(K, "500 m"), null);
  assert.equal(proponerCantidad({ ...V, nombre: "Tamaño del hogar" }, "4 personas").valor, 4);
});
