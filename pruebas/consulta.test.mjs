// Consulta a una fuente: sale con lo pendiente y vuelve como decisiones. Sobre el estudio de ejemplo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
import { esConsulta, hojasDeConsulta, leerConsulta, porConsultar } from "../src/datos/consulta.js";
import { escribirXlsx, leerXlsx } from "../src/datos/xlsx.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";

test("consulta: va por Excel, se puede ordenar y vuelve como respuestas", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO), o = ordenar(e), rev = revision(e, o), zonal = e.fuentes[1];
  assert.equal(porConsultar(e, rev, zonal).length, 7); // cinco textos, "5 pers." y "Lad."
  const hojas = leerXlsx(escribirXlsx(hojasDeConsulta(e, rev, zonal, "Rosa Inga"))); assert.equal(esConsulta(hojas), true);
  const h = hojas.find((x) => x.nombre === "Consultas"), fila = (t) => h.filas.find((f) => f[3] === t); assert.equal(fila("hervida")[1], "H-003, H-007"); assert.equal(leerConsulta(e, o, hojas).blancas, 7);
  fila("hervida")[4] = "Hierve"; fila("ninguno")[4] = "no se sabe"; fila("5 pers.")[4] = 5; fila("5 pers.")[5] = "Lo confirmó la familia"; fila("Lad.")[4] = "Valle"; h.filas = [h.filas[0], ...h.filas.slice(1).reverse()];
  const r = leerConsulta(e, o, hojas); assert.equal(r.fuente.id, "zonal"); assert.equal(r.persona, "Rosa Inga"); assert.equal(r.blancas, 3); assert.deepEqual(r.fallas.map((x) => x.texto), ["Valle"]);
  assert.deepEqual(new Map(r.respuestas.map((x) => [x.lectura.crudo, x.valor])), new Map([["ninguno", null], ["hervida", "hierve"], ["5 pers.", 5]])); assert.equal(r.respuestas.find((x) => x.valor === 5).comentario, "Lo confirmó la familia");
  // Lo que ya se decidió aquí no se toca
  e.valores["h_tratamiento|zonal|=hervida"] = { valor: "clora", autor: "Ana Prueba", fecha: "2026-12-31", motivo: "x" }; const s = leerConsulta(e, ordenar(e), hojas); assert.equal(s.pasadas, 1); assert.equal(s.respuestas.length, 2);
  assert.equal(leerConsulta({ ...e, semilla: "z" }, o, hojas).deOtro, true); assert.equal(leerConsulta(e, o, [{ nombre: "Datos", filas: [["a"]] }]), null);
});
