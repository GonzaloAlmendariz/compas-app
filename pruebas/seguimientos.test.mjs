import assert from "node:assert/strict";
import { test } from "node:test";
import { medicionDelTexto } from "../src/datos/fuentes.js";
import { corteDeMedicion } from "../src/datos/hojas.js";
import { MEDICIONES, enOracion, medicionDe, medicionesPara } from "../src/dominio/medicion/estandar.js";
import { calcular, comparar, medicionesConDatos } from "../src/dominio/medicion/indicador.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const cierre = E.fuentes.find((f) => f.medicion === "cierre"), otra = (n, filas) => ({ ...cierre, id: `s${n}`, nombre: `Visita ${n}`, medicion: n === 1 ? "seguimiento" : `seguimiento${n}`, filas });
const F = (c, t) => ({ ...cierre.filas[0], h_codigo: c, h_tratamiento: t });
const e = { ...E, ejemplo: false, semilla: "seg-1", valores: {}, fuentes: [...E.fuentes, otra(1, [F("H-001", "Hierve"), F("H-002", "No trata")]), otra(2, [F("H-001", "Hierve"), F("H-002", "Hierve"), F("H-003", "Clora"), F("H-004", "No trata")])] };

test("seguimientos: se ofrecen de uno en uno, después del anterior", () => {
  const de = (...a) => medicionesPara(...a).map((m) => m.id);
  assert.deepEqual(de({ fuentes: [] }), ["base", "seguimiento", "cierre"]); assert.deepEqual(de({ fuentes: [{ medicion: "seguimiento" }] }), ["base", "seguimiento", "seguimiento2", "cierre"]);
  assert.deepEqual(de({ fuentes: [], pedidos: [{ medicion: "seguimiento2" }] }), ["base", "seguimiento", "seguimiento2", "seguimiento3", "cierre"]); assert.deepEqual(de({}, "seguimiento4"), ["base", "seguimiento", "seguimiento4", "cierre"]);
});
test("seguimientos: se reconocen en el nombre del archivo y en una columna", () => {
  for (const [t, m] of [["hogares_seguimiento_2.xlsx", "seguimiento2"], ["Segundo seguimiento de hogares", "seguimiento2"], ["3er seguimiento", "seguimiento3"], ["seguimiento n° 4", "seguimiento4"], ["seguimiento 1", "seguimiento"], ["seguimiento 2026", "seguimiento"], ["seguimiento", "seguimiento"], ["línea base y seguimiento 2", ""]]) assert.equal(medicionDelTexto(t), m, t);
  for (const [t, m] of [["Seguimiento 1", "seguimiento"], ["SEGUIMIENTO 3", "seguimiento3"], ["Línea base", "base"], ["seguimiento2", "seguimiento2"], ["Seguimiento 9", undefined], ["", undefined]]) assert.equal(medicionDe(t), m, t);
  assert.deepEqual(corteDeMedicion([{ columna: "Ronda", valores: ["Cierre", "Seguimiento 2", "Seguimiento 1"] }], MEDICIONES), { columna: "Ronda", valor: "Seguimiento 1" });
  assert.deepEqual([enOracion("base"), enOracion("seguimiento2"), enOracion("cierre")], ["la línea base", "el seguimiento 2", "el cierre"]);
});
test("seguimientos: cada uno tiene su cifra y se compara con otro", () => {
  const o = ordenar(e); assert.deepEqual(medicionesConDatos(e).map((m) => m.id), ["base", "seguimiento", "seguimiento2", "cierre"]);
  assert.deepEqual(["seguimiento", "seguimiento2"].map((m) => { const c = calcular(e, o, m); return [c.si, c.conDato, c.cifra]; }), [[1, 2, 50], [3, 4, 75]]); // a mano: 1 de 2 y 3 de 4
  assert.equal(comparar(e, o, "seguimiento", "seguimiento2").total.cambio.valor, 25);
});
test("pantalla: resultados, comparación e informe con cuatro mediciones", async () => {
  const a = await abrirApp({ hash: "#indicador", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: e }) });
  await a.pulsar("Seguimiento 2"); assert.match(a.texto('[aria-label="Cifra del indicador"]'), /75\.0 %.*3 de 4/);
  await a.pulsar("Comparación"); await a.escribir("Primera medición", "seguimiento"); await a.escribir("Segunda medición", "seguimiento2"); assert.match(a.texto('[aria-label="Comparación entre mediciones"]'), /Seguimiento y seguimiento 2.*\+25\.0/);
  await a.pulsar("Entregas"); await a.pulsar("Informes"); assert.match(a.texto("main"), /Evolución.{0,60}Seguimiento 2/); assert.deepEqual(a.errores, []); a.w.close();
});
