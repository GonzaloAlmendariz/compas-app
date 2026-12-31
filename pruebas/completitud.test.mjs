// Datos por pregunta: cinco casos contados a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirAvance, tablasDeAvance } from "../src/datos/avance-docx.js";
import { escribirInforme } from "../src/datos/docx.js";
import { informeDeAvance } from "../src/dominio/medicion/avance.js";
import { completitud, tablaDeCompletitud, tablaDeFaltantes } from "../src/dominio/medicion/completitud.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";

const BASE = { id: "base", nombre: "Línea base" }, CIERRE = { id: "cierre", nombre: "Cierre" };
function estudio() {
  const e = estudioVacio("prueba"), igual = (l) => Object.fromEntries(l.map((k) => [k, "igual"])); e.semilla = "s";
  e.variables = [e.variables[0], { id: "agua", nombre: "Agua", pregunta: "¿Trata el agua?", clase: "opciones", opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }] }, { id: "min", nombre: "Minutos", pregunta: "¿Cuántos minutos?", clase: "entero", minimo: 1, maximo: 60, si: { v: "agua", vals: ["si"] } }];
  Object.assign(e.indicadores[0], { nombre: "Tratan", cond: [{ id: "c", v: "agua", vals: ["si"] }] }); e.indicadores.push({ ...e.indicadores[0], id: "i_min", nombre: "Hervor", tipo: "promedio", cond: [], num: "min" });
  const f = (id, cols, filas) => ({ id, nombre: id, tipo: "carga", medicion: "base", cargada: "2026-05-04", preguntas: igual(cols), sinOpciones: {}, columnas: Object.fromEntries(cols.map((c) => [c, c])), filas });
  e.fuentes = [f("a", ["codigo", "agua", "min"], [{ codigo: "01", agua: "Sí", min: "5" }, { codigo: "02", agua: "Sí", min: "" }, { codigo: "03", agua: "No", min: "" }, { codigo: "04", agua: "tal vez", min: "" }]), f("b", ["codigo", "agua"], [{ codigo: "05", agua: "Sí" }])];
  return e;
}
test("datos por pregunta: solo cuentan los registros a los que correspondía y las fuentes que la traen", () => {
  const e = estudio(), o = ordenar(e), [agua, min] = completitud(e, o, "base"), sin = ({ traen, aplica, conDato, porRevisar, sinDato }) => [traen, aplica, conDato, porRevisar, sinDato];
  assert.deepEqual(sin(agua), [5, 5, 4, 1, 0]); // "tal vez" está por revisar
  assert.deepEqual(sin(min), [4, 3, 1, 2, 0]); // el 03 no debía responder, del 04 no se sabe y la fuente b no la trae
  const t = tablaDeCompletitud(e, o, [BASE, CIERRE]); assert.deepEqual(t.filas.slice(1), [["Agua\n¿Trata el agua?", "80.0\u00a0%\n4 de 5", "No se preguntó"], ["Minutos\n¿Cuántos minutos?", "33.3\u00a0%\n1 de 3 *", "No se preguntó"]]); assert.match(t.nota, /asterisco/);
  assert.deepEqual(tablaDeFaltantes(e, o, "base").slice(1), [["Minutos", 3, "1\n33.3\u00a0%", 2, 0], ["Agua", 5, "4\n80.0\u00a0%", 1, 0]]);
  assert.deepEqual(tablasDeAvance(informeDeAvance(e, o, "base", "2026-12-31")).faltantes.slice(1).map((f) => [f[0], f.at(-1)]), [["Minutos", 1], ["Agua", 1]]); // el blanco de Minutos y "tal vez"
});
test("datos por pregunta: lo que se decidió dejar sin dato ya no está por revisar", () => {
  const e = estudio(), l = ordenar(e).lecturas ?? [], clave = [...(l.values?.() ?? l)].find((x) => x.variable.id === "agua" && !x.decision).clave; e.valores = { ...e.valores, [clave]: { valor: null, autor: "R", fecha: "2026-05-05", motivo: "No se pudo consultar" } };
  const [agua] = completitud(e, ordenar(e), "base"); assert.deepEqual([agua.conDato, agua.porRevisar, agua.sinDato], [4, 0, 1]);
});
test("datos por pregunta: van en el Word y en el avance, y el equipo puede quitar el anexo", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO), o = ordenar(e), doc = (b) => strFromU8(unzipSync(b)["word/document.xml"]), M = informe(e, o, "2026-12-31"); assert.match(doc(escribirInforme(M, "2026-12-31")), /Anexo\. Datos por pregunta/);
  assert.match(doc(escribirAvance(informeDeAvance(e, o, "cierre", "2026-12-31"), "2026-12-31")), /Datos por completar/);
  assert.equal(informe(e, o, "2026-12-31", ["completitud"]).completitud, null);
});
