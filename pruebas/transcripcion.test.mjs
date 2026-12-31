// Transcripción de documentos. Sobre el estudio de ejemplo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { avisoDe, blancosDe, crearTranscripcion, guardarRegistro, porResponder, quitarRegistro } from "../src/dominio/medicion/transcripcion.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";

test("transcripción: guarda lo que dice el documento y firma lo que está en blanco", () => {
  let e = structuredClone(ESTUDIO_EJEMPLO); const f = crearTranscripcion(e, { nombre: "Fichas de Ribera", medicion: "seguimiento", fecha: "2026-12-31" }); e.fuentes.push(f);
  const de = () => e.fuentes.find((x) => x.id === f.id), base = { persona: "Ana Prueba", fecha: "2026-12-31" }, poner = (x) => { e = { ...e, ...guardarRegistro(e, de(), { ...base, ...x }) }; };
  const hay = (r) => porResponder(e, r).some((v) => v.id === "h_minutos"); assert.equal(hay({}), false); assert.equal(hay({ h_tratamiento: "Hierve" }), true); assert.equal(hay({ h_tratamiento: "Clora" }), false);
  poner({ respuestas: { h_codigo: "H-001", h_tratamiento: "Hierve", h_region: "Ribera", h_minutos: "4", h_recipiente: "Con tapa" }, enBlanco: ["h_integrantes", "h_litros"], documento: "Folio 1" });
  poner({ respuestas: { h_codigo: "H-002", h_tratamiento: "Con ceniza", h_region: "Ladera", h_minutos: "9" } });
  assert.deepEqual(de().transcripcion.map((x) => x.documento), ["Folio 1", ""]); assert.equal(de().filas[1].h_minutos, ""); // no corresponde si no hierve
  const pend = () => revision(e, ordenar(e)).pendientes.filter((l) => l.fuente.id === f.id).map((l) => `${l.registros[0].fila} ${l.variable.id} ${l.crudo}`).sort();
  assert.deepEqual(pend(), ["1 h_integrantes ", "1 h_litros ", "1 h_recipiente ", "1 h_tratamiento Con ceniza"]);
  assert.deepEqual(e.valores[`h_litros|${f.id}|#0`], { valor: null, autor: "Ana Prueba", fecha: "2026-12-31", motivo: "En blanco en el documento" }); assert.deepEqual(blancosDe(e, de(), 0), ["h_integrantes", "h_litros"]);
  // Al corregir la primera, lo que estaba en blanco y ahora tiene dato pierde su marca
  poner({ respuestas: { ...de().filas[0], h_litros: "60" }, enBlanco: ["h_integrantes"], fila: 0, documento: "Folio 1" }); assert.deepEqual(blancosDe(e, de(), 0), ["h_integrantes"]); assert.equal(ordenar(e).registros.find((r) => r.fuente.id === f.id).valores.h_litros, 60);
  // Al quitar la primera, la decisión sobre la segunda la sigue
  e.valores[`h_litros|${f.id}|#1`] = { valor: 45, autor: "Ana Prueba", fecha: "2026-12-31", motivo: "x" }; e = { ...e, ...quitarRegistro(e, de(), 0) };
  assert.equal(de().filas.length, 1); assert.equal(de().transcripcion.length, 1); assert.equal(e.valores[`h_litros|${f.id}|#0`].valor, 45); assert.equal(e.valores[`h_integrantes|${f.id}|#0`], undefined);
});
test("transcripción: avisa lo que irá a Revisión", () => {
  const v = (id) => ESTUDIO_EJEMPLO.variables.find((x) => x.id === id);
  assert.equal(avisoDe(v("h_integrantes"), ""), ""); assert.equal(avisoDe(v("h_integrantes"), "5"), ""); assert.match(avisoDe(v("h_integrantes"), "99"), /Fuera de rango/); assert.match(avisoDe(v("h_tratamiento"), "ceniza"), /No está en el estándar/);
});
test("transcripción: con una fuente prevista solo pregunta lo que le toca", () => {
  let e = structuredClone(ESTUDIO_EJEMPLO); const pedido = { id: "p", nombre: "Medidores", medicion: "seguimiento", parte: { variable: "h_region", valor: "ribera" }, indicadores: ["i_litros"] }, f = crearTranscripcion(e, { nombre: "Medidores", medicion: "seguimiento", fecha: "2026-12-31", pedido });
  assert.deepEqual(porResponder(e, {}, f).map((v) => v.id), ["h_codigo", "h_integrantes", "h_litros"]); e.fuentes.push(f);
  e = { ...e, ...guardarRegistro(e, f, { respuestas: { h_codigo: "H-001", h_integrantes: "4", h_litros: "40" }, persona: "Ana Prueba", fecha: "2026-12-31" }) };
  const r = ordenar(e).registros.at(-1); assert.deepEqual([r.valores.h_region, r.valores.h_litros], ["ribera", 40]); assert.equal(revision(e, ordenar(e)).pendientes.filter((l) => l.fuente.id === f.id).length, 0);
});
