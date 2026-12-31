// Uso de varias variables a la vez, con un estudio inventado.
import assert from "node:assert/strict";
import { test } from "node:test";
import { leerCuestionario, lineasDeTexto } from "../src/datos/leer-cuestionario.js";
import { traerPreguntas } from "../src/datos/leer-xlsform.js";
import { enFormulario, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { cantidadDe, conUso, faltaEnUso, propuestaDe, sinUso } from "../src/dominio/medicion/sin-uso.js";
import { estudioInicial } from "../src/ejemplo/estudio.js";

const e = (() => { const b = { ...estudioInicial(), uno: "hogar", varios: "hogares" }, x = leerCuestionario(lineasDeTexto("1. Región: Cumbre / Ladera\n2. ¿Tiene luz? Sí / No (pase a la 4)\n3. ¿Cuántos días tuvo luz la última semana?\n4. ¿De dónde viene el agua?\na) Red\nb) Pozo\nc) Río\n5. ¿Tiene huerto? Sí / No")); return traerPreguntas({ ...b, variables: b.variables }, x, x.preguntas.map((p) => p.variable.id), false, false, []).estudio; })();

test("variables sin uso: propone el cruce y deja los indicadores a elección", () => {
  const l = sinUso(e).map(propuestaDe); assert.equal(l.length, 5); assert.deepEqual(l.filter((x) => x.cruce).map((x) => x.id), ["region"]); assert.ok(l.every((x) => !x.indicador)); assert.deepEqual(l.find((x) => x.id === "huerto").vals, ["si"]);
  assert.equal(e.variables.find((v) => v.id.startsWith("dias")).maximo, 7);
});

test("variables sin uso: crea un indicador por variable, retira el que está en blanco y abre el formulario", () => {
  const usan = sinUso(e).map(propuestaDe).map((x) => ({ ...x, indicador: !x.cruce && x.id !== "luz" && x.id !== "huerto" })), agua = usan.find((x) => x.vals && x.indicador); assert.match(faltaEnUso(e, usan), /Falta elegir qué respuestas cuentan/);
  agua.vals = ["red", "pozo"]; assert.equal(faltaEnUso(e, usan), ""); const r = { ...e, ...conUso(e, usan) };
  assert.deepEqual(r.indicadores.map((i) => [i.tipo, i.nombre]), [["promedio", "Promedio de días que tuvo luz la última semana"], ["porcentaje", 'Hogares que responden "Red" o "Pozo" a "¿De dónde viene el agua?"']]); assert.deepEqual(validarEstandar(r), []);
  assert.equal(enFormulario(r).length, 5); assert.deepEqual(sinUso(r).map((v) => v.id), ["huerto"]); // la luz entra porque abre la pregunta de los días
  assert.deepEqual(["Edad", "¿Cuánto gasta?", "¿Cuántas veces al día cocina?"].map(cantidadDe), ["edad", '"¿Cuánto gasta?"', "veces al día cocina"]);
  assert.equal(faltaEnUso(e, sinUso(e).map(propuestaDe).map((x) => ({ ...x, cruce: false }))), "Falta marcar una variable");
});
