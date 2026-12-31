import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirAvance, tablasDeAvance } from "../src/datos/avance-docx.js";
import { informeDeAvance, medicionDelAvance, medicionesEnCurso } from "../src/dominio/medicion/avance.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-30";
/** Padrón de 5: A con 001 a 003 y B con 004 y 005. Llegan 001, 002, 004, 004 y 009. 002 dice "quizá" y las dos 004 difieren. */
function estudio() {
  const e = estudioVacio("prueba"); Object.assign(e, { uno: "escuela", varios: "escuelas", padron: [1, 2, 3, 4, 5].map((n) => ({ codigo: `00${n}`, grupo: n < 4 ? "A" : "B" })) });
  Object.assign(e.indicadores[0], { nombre: "Escuelas con botiquín", cond: [{ id: "c1", v: "respuesta", vals: ["si"] }] }); e.variables[1].pregunta = "¿Tiene botiquín?";
  e.fuentes = [{ id: "f1", nombre: "Lista norte", tipo: "carga", medicion: "base", cargada: "2026-12-10", preguntas: { respuesta: "igual" }, sinOpciones: {}, columnas: { codigo: "codigo", respuesta: "respuesta" }, filas: [["001", "si"], ["002", "quizá"], ["004", "si"], ["004", "no"], ["009", "no"]].map(([codigo, respuesta]) => ({ codigo, respuesta })) }];
  e.pedidos = [{ id: "p1", nombre: "Lista norte", responsable: "Rosa Inga", medicion: "base", limite: "2026-12-15", fuente: "f1" }, { id: "p2", nombre: "Lista sur", responsable: "Elsa Yupanqui", medicion: "base", limite: "2026-12-20", fuente: null }, { id: "p3", nombre: "Lista final", responsable: "Ana Soto", medicion: "cierre", limite: "", fuente: null }];
  return e;
}
test("avance: recibidos por grupo, fuentes vencidas y datos por revisar", () => {
  const e = estudio(), A = informeDeAvance(e, ordenar(e), "base", HOY);
  assert.deepEqual(A.casos, { previstos: 5, recibidos: 3, pct: 60 }); // 001, 002 y 004. La 009 no está en el padrón
  assert.deepEqual(A.partes, [{ nombre: "A", previstos: 3, recibidos: 2, faltan: ["003"] }, { nombre: "B", previstos: 2, recibidos: 1, faltan: ["005"] }]);
  assert.deepEqual(A.fuentes.map((f) => [f.nombre, f.responsable, f.estado, f.registros]), [["Lista norte", "Rosa Inga", "Recibida", 5], ["Lista sur", "Elsa Yupanqui", "Vencida", 0]]);
  assert.deepEqual(A.revisar, [{ variable: "Respuesta", respuestas: 1, registros: 1 }]);
  for (const x of [/^1 fuente pasó su fecha límite/, /^1 código recibido no está en el padrón/, /^1 código está repetido con respuestas distintas/, /no da cifras de los indicadores/]) assert.ok(A.notas.some((n) => x.test(n)), x);
});
test("avance: región que cubre cada fuente y fuentes sin responsable", () => {
  const e = estudio(); e.variables.push({ id: "zona", nombre: "Zona", pregunta: "¿Zona?", clase: "opciones", cruce: true, opciones: [{ valor: "n", rotulo: "Norte" }, { valor: "s", rotulo: "Sur" }] });
  e.fuentes[0].fijos = { zona: "n" }; e.pedidos[1] = { ...e.pedidos[1], responsable: "", nombre: "Segunda lista", parte: { variable: "zona", valor: "s" } }; e.pedidos.push({ id: "p4", nombre: "Tercera, Sur", responsable: "Ana Soto", medicion: "base", limite: "", parte: { variable: "zona", valor: "s" }, fuente: null });
  assert.deepEqual(informeDeAvance(e, ordenar(e), "base", HOY).fuentes.map((f) => [f.nombre, f.parte, f.responsable]), [["Lista norte", "Zona: Norte", "Rosa Inga"], ["Segunda lista", "Zona: Sur", "Sin responsable"], ["Tercera, Sur", "", "Ana Soto"]]);
});
test("avance: medición por defecto, elegida y sin padrón", () => {
  const e = estudio(); assert.deepEqual(medicionesEnCurso(e).map((m) => m.id), ["base", "cierre"]); assert.equal(medicionDelAvance(e), "base"); e.informe = { avance: { medicion: "cierre" } }; assert.equal(medicionDelAvance(e), "cierre");
  const c = informeDeAvance(e, ordenar(e), "cierre", HOY); assert.deepEqual([c.registros, c.recibidas, c.fuentes[0].estado], [0, 0, "Pendiente"]);
  e.padron = []; const s = informeDeAvance(e, ordenar(e), "base", HOY); assert.equal(s.casos, null); assert.equal(s.registros, 5); assert.ok(s.notas.some((n) => /no tiene un padrón/.test(n))); assert.equal(informeDeAvance(e, ordenar(e), "seguimiento", HOY), null);
});
test("avance en Word: los códigos por recibir se pueden dejar fuera", () => {
  const e = estudio(), doc = (x) => strFromU8(unzipSync(escribirAvance(informeDeAvance(x, ordenar(x), "base", HOY), HOY))["word/document.xml"]);
  assert.match(doc(e), /Códigos por recibir/); assert.match(doc(e), />003</); e.informe = { avance: { sinCodigos: true }, textos: { avance: "Falta la lista sur." } }; assert.ok(!/Códigos por recibir|>003</.test(doc(e))); assert.match(doc(e), /Falta la lista sur\./); assert.equal(tablasDeAvance(informeDeAvance(e, ordenar(e), "base", HOY)).codigos, null);
});
test("avance en la app: se elige la medición y se descarga", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }); await a.pulsar("Avance"); assert.match(a.texto(".impreso"), /Informe de avance\. Cierre/); await a.escribir("Medición", "seguimiento"); assert.match(a.texto(".impreso"), /0 de 20 hogares/); assert.match(a.texto(".impreso"), /Elsa Yupanqui/);
  await a.pulsar("Descargar informe"); assert.match(a.descargas.at(-1).nombre, /^avance-.*-seguimiento-.*\.docx$/); assert.deepEqual(a.errores, []);
});
