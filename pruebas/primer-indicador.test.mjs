// La guía "Estudio nuevo": del borrador al estudio, con cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { revisarEstudio } from "../src/datos/almacen.js";
import { faltaEn, preguntasDe, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { borradorNuevo, cifraDePrueba, conPrimerIndicador, faltaEnBorrador, nombreDesdePregunta, nombrePropuesto, plural, unidadDicha } from "../src/dominio/medicion/primer-indicador.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioInicial } from "../src/ejemplo/estudio.js";

const HOY = "2026-12-31", base = () => { const e = estudioInicial("x"); return { ...e, continuo: true, variables: e.variables.map((v) => ({ ...v, auto: true, cifras: 0, pregunta: "" })) }; };
const con = (x) => conPrimerIndicador(base(), { ...borradorNuevo(), uno: "taller", ...x }, HOY), id = (e) => e.variables.at(-1).id;
const sano = (e) => { assert.deepEqual(validarEstandar(e), []); assert.equal(faltaEn(e, e.indicadores[0]), ""); revisarEstudio(structuredClone(e)); assert.ok(xlsform(e, "20261231").length); };

test("guía: el plural se propone y se detiene en la preposición", () => {
  assert.deepEqual(["taller", "visita de campo", "reunión", "juez", "hogar", ""].map(plural), ["talleres", "visitas de campo", "reuniones", "jueces", "hogares", ""]);
});
test("guía: dice lo primero que falta, en orden", () => {
  const b = borradorNuevo(); assert.match(faltaEnBorrador(b), /qué se registra/); assert.equal(faltaEnBorrador({ ...b, uno: "taller" }), ""); assert.match(faltaEnBorrador({ ...b, uno: "taller", varios: "" }), /plural/);
  const p = { ...b, uno: "taller", cuenta: "porcentaje" }; assert.match(faltaEnBorrador(p), /pregunta/); const q = { ...p, pregunta: "¿Hubo lista?" }; assert.equal(faltaEnBorrador(q), "");
  assert.match(faltaEnBorrador({ ...q, opciones: q.opciones.map((o) => ({ ...o, suma: false })) }), /cumple/); assert.match(faltaEnBorrador({ ...q, opciones: [...q.opciones, { rotulo: "si", suma: false }] }), /iguales/);
  assert.match(faltaEnBorrador({ ...q, cuenta: "suma", minimo: 10, maximo: 10 }), /mínimo/); assert.equal(conPrimerIndicador(base(), b, HOY), null);
});
test("guía: contar registros solo pide la fecha", () => {
  const e = con({}); sano(e); assert.deepEqual(preguntasDe(e).filter((v) => !v.auto).map((v) => v.id), ["fecha"]); assert.equal(e.indicadores[0].nombre, "Número de talleres");
  assert.equal(cifraDePrueba(e, [{ fecha: "2026-12-01" }, { fecha: "2026-12-02" }], HOY).cuenta.cifra, 2);
});
test("guía: porcentaje, 2 de 3 son 66.7 %", () => {
  const e = con({ cuenta: "porcentaje", pregunta: "¿Se entregó la lista firmada?", meta: 80 }); sano(e); assert.equal(e.variables.at(-1).nombre, "Entregó lista firmada");
  const { cuenta: c } = cifraDePrueba(e, ["si", "no", "si"].map((x) => ({ fecha: HOY, [id(e)]: x })), HOY); assert.equal(c.cifra.toFixed(1), "66.7"); assert.equal(e.indicadores[0].meta, 80);
});
test("guía: suma de 10 y 5 es 15, y su promedio es 7.5", () => {
  const x = { pregunta: "¿Cuántas personas asistieron?" }, cifra = (cuenta) => { const e = con({ ...x, cuenta }); sano(e); return cifraDePrueba(e, [10, 5].map((n) => ({ fecha: HOY, [id(e)]: n })), HOY).cuenta.cifra; };
  assert.equal(cifra("suma"), 15); assert.equal(cifra("promedio"), 7.5); assert.equal(nombrePropuesto({ ...borradorNuevo(), ...x, uno: "taller", cuenta: "promedio" }), "Promedio de personas por taller");
});
test("guía: una respuesta sin contestar no vale cero", () => {
  const e = con({ cuenta: "promedio", pregunta: "¿Cuántas personas asistieron?" }), { cuenta: c } = cifraDePrueba(e, [{ fecha: HOY, [id(e)]: 8 }, { fecha: HOY }], HOY); assert.equal(c.cifra, 8);
});
test("guía: el nombre de la variable sale de la pregunta", () => { assert.equal(nombreDesdePregunta("¿Cuántas personas asistieron al taller de hoy?"), "Personas asistieron taller"); assert.equal(nombreDesdePregunta("¿Qué?"), ""); });
test("guía: la unidad se propone solo si la pregunta la dice", () => { assert.deepEqual(["¿Cuántos kilos cosechó?", "¿Cuántas personas asistieron?", "¿Cuánto ganó el mes pasado?", ""].map(unidadDicha), ["kilos", "personas", "", ""]); });
