import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirPlan } from "../src/datos/plan-docx.js";
import { planDeMedicion } from "../src/dominio/medicion/plan.js";
import { fijar } from "../src/dominio/medicion/estandar.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

function estudio() {
  const e = estudioVacio("prueba"); Object.assign(e, { nombre: "Botiquines", uno: "escuela", varios: "escuelas" });
  Object.assign(e.indicadores[0], { nombre: "Escuelas con botiquín", cond: [{ id: "c1", v: "respuesta", vals: ["si"] }] }); e.variables[1].pregunta = "¿Tiene botiquín?";
  e.indicadores.push({ ...structuredClone(e.indicadores[0]), id: "i_2", nombre: "Otro", cond: [] }); return e;
}
test("plan: sin datos, dice qué se mide y qué falta definir", () => {
  const P = planDeMedicion(estudio()); assert.deepEqual(P.indicadores.map((i) => [i.nombre, i.unidad, i.meta, i.preguntas]), [["Escuelas con botiquín", "Porcentaje de escuelas", "Sin meta", ["¿Tiene botiquín?"]]]);
  assert.equal(P.indicadores[0].ficha[0][1], 'Porcentaje de escuelas con Respuesta "Sí", entre el total de escuelas con dato.');
  assert.deepEqual(P.pendientes, ["La definición todavía no está fijada.", '"Otro" está incompleto y no aparece en el plan.', "1 indicador no tiene meta.", "No hay fuentes previstas.", "No hay un padrón, así que no se podrá medir el avance.", "No se declaró cómo se eligen los casos."]);
  const e = estudio(); e.indicadores[0].cond = []; assert.equal(planDeMedicion(e), null);
});
test("plan: fuentes previstas, padrón y definición fijada", () => {
  let e = estudio(); e.indicadores.pop(); e.indicadores[0].meta = 80; e.padron = [1, 2, 3].map((n) => ({ codigo: `00${n}`, grupo: n < 3 ? "A" : "B" }));
  e.pedidos = [{ id: "a", nombre: "Lista final", responsable: "", medicion: "cierre", limite: "", fuente: null }, { id: "b", nombre: "Hoja que envía Rosa Quispe", responsable: "Ana Soto", medicion: "base", limite: "2027-02-01", fuente: null }]; e = fijar(e, "Ana Soto", "2026-12-30");
  const P = planDeMedicion(e, ordenar(e)); assert.deepEqual(P.fuentes.map((f) => [f.nombre, f.medicion, f.responsable]), [["Hoja que envía [dato retirado]", "Línea base", "Ana Soto"], ["Lista final", "Cierre", "Sin responsable"]]);
  assert.deepEqual(P.padron, { n: 3, grupos: [{ nombre: "A", n: 2 }, { nombre: "B", n: 1 }] }); assert.deepEqual(P.pendientes, ["1 fuente prevista no tiene responsable.", "1 fuente prevista no tiene fecha límite.", "No se declaró cómo se eligen los casos."]);
  const doc = strFromU8(unzipSync(escribirPlan(P, "2026-12-30"))["word/document.xml"]); for (const t of ["Ficha de cada indicador", "El padrón tiene 3 escuelas.", "La definición se fijó el 30 dic 2026, antes de cargar datos.", "1 feb 2027", "Pendiente: objetivos y alcance"]) assert.ok(doc.includes(t), t);
});
test("plan en la app: se descarga aunque el estudio no tenga registros", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }); await a.pulsar("Plan"); assert.match(a.texto(".impreso"), /Plan de medición.*Hogares que hierven el agua 3 minutos o más.*Reglas de coherencia/); await a.pulsar("Descargar plan"); assert.match(a.descargas.at(-1).nombre, /^plan-.*\.docx$/);
  const t = JSON.parse(a.w.localStorage.getItem("compas.trabajo") ?? "null"); assert.deepEqual(a.errores, []); if (!t) return;
  const b = await abrirApp({ hash: "#entregas-informes", guardado: JSON.stringify({ ...t, estudio: { ...estudio(), indicadores: [estudio().indicadores[0]] } }) }); await b.pulsar("Plan"); assert.match(b.texto(".impreso"), /Escuelas con botiquín/); assert.deepEqual(b.errores, []);
});
