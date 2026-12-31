import assert from "node:assert/strict";
import { test } from "node:test";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { buscador, clasesEn, conservar, hallazgos } from "../src/dominio/medicion/personales.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";

const nuevo = () => structuredClone(ESTUDIO_EJEMPLO), firma = { autor: "Ana Prueba", fecha: "2026-12-31" };
const busca = (e = nuevo()) => { const b = buscador(e, ordenar(e)); return (t) => b(t).map((x) => `${x.clase}:${x.texto}`); };

test("personales: reconoce cada clase por su forma", () => {
  const b = busca();
  assert.deepEqual(b("Escribir a rosa.q@correo.test o al 987 654 321"), ["correo:rosa.q@correo.test", "telefono:987 654 321"]);
  assert.deepEqual(b("Llamar al 987654321. DNI 40123456."), ["telefono:987654321", "documento:40123456"]);
  assert.deepEqual(b("DNI 40123456, en -12.04637, -77.04279"), ["documento:40123456", "ubicacion:-12.04637, -77.04279"]);
  assert.deepEqual(b("Lo confirmó Rosa Quispe del Valle por teléfono"), ["nombre:Rosa Quispe del Valle"]);
  assert.deepEqual(b("Dato del señor Mamani"), ["nombre:Mamani"]);
  assert.deepEqual(b("Igual que h-3 y H 007, no H-900"), ["codigo:h-3", "codigo:H 007"]); // H-900 no es un caso del estudio
});
test("personales: no confunde palabras del estudio, fechas ni cifras comunes", () => {
  const b = busca();
  for (const t of ["No trata", "Equipo Técnico", "Con Intervención", "20260316", "5 pers.", "12.5", "Código 4 en el cuestionario", "2026-03-16", "Hierve"]) assert.deepEqual(b(t), [], t);
});
test("personales: el expediente retira lo encontrado, no toca el estudio y conserva lo que se pida", () => {
  const e = nuevo(), antes = JSON.stringify(e.fuentes);
  e.fuentes[1].filas[4].h_tratamiento = "preguntar a Rosa Quispe 987654321";
  e.valores["h_tratamiento|zonal|=ninguno"] = { valor: "no_trata", ...firma, motivo: "Lo dijo H-009 a jefe@oficina.test" };
  const texto = (x, o) => JSON.stringify(expediente(x, ordenar(x), { semilla: "s", ...o }));
  assert.deepEqual(hallazgos(e, ordenar(e)).map((x) => [x.clase, x.texto]), [["nombre", "Rosa Quispe"], ["telefono", "987654321"], ["codigo", "H-009"], ["correo", "jefe@oficina.test"]]);
  const t = texto(e);
  for (const x of ["Rosa Quispe", "987654321", "H-009", "jefe@oficina.test"]) assert.ok(!t.includes(x), x);
  assert.match(t, /preguntar a \[dato retirado\] \[dato retirado\]/); assert.match(t, /Lo dijo C-\d{3} a \[dato retirado\]/);
  assert.match(texto(e, { sinCodigos: false }), /Lo dijo H-009 a \[dato retirado\]/);
  const c = { ...e, ...conservar(e, "Rosa Quispe", true) };
  assert.match(texto(c), /Rosa Quispe \[dato retirado\]/); assert.deepEqual(conservar(c, "rosa quispe", false).conservados, []);
  assert.notEqual(JSON.stringify(e.fuentes), antes); assert.equal(e.fuentes[1].filas[4].h_tratamiento, "preguntar a Rosa Quispe 987654321");
});
test("personales: avisa de una columna con datos personales antes de cargarla", () => {
  const v = nuevo().variables[3];
  assert.deepEqual(clasesEn(v, ["40123456", "41234567"]), ["documento"]); assert.deepEqual(clasesEn(v, ["4", "5 pers."]), []);
});
