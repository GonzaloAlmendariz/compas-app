import assert from "node:assert/strict";
import { test } from "node:test";
import { asuntos, cifrasPorMedicion } from "../src/dominio/medicion/atencion.js";
import { ordenar as llevarAlEstandar, revision } from "../src/dominio/medicion/ordenar.js";
import { registrarEntrega } from "../src/dominio/medicion/entregas.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const ver = (e, x = {}) => { const orden = llevarAlEstandar(e); return asuntos(e, { orden, rev: revision(e, orden), errores: [], hoy: "2026-06-10", ...x }); }, uno = (l, id) => l.find((x) => x.id === id);
const base = () => structuredClone(ESTUDIO_EJEMPLO);

test("atención: fuentes vencidas primero, con su responsable, y las que vencen en siete días", () => {
  const p = (id, limite, x = {}) => ({ id, nombre: `Lista ${id}`, responsable: "Ana Prueba", medicion: "cierre", limite, parte: null, indicadores: null, fuente: null, ...x });
  const e = { ...base(), pedidos: [p("a", "2026-06-09"), p("b", "2026-06-10"), p("c", "2026-06-17"), p("d", "2026-06-18"), p("e", "")] }, l = ver(e);
  assert.equal(l[0].id, "vencidas"); assert.match(l[0].texto, /^Una fuente prevista venció$/); assert.match(l[0].detalle, /^Lista a \(Ana Prueba\)\.$/);
  assert.match(uno(l, "pronto").texto, /^2 fuentes/); assert.match(uno(l, "pronto").detalle, /Lista b \(Ana Prueba\), hoy.*Lista c \(Ana Prueba\), en 7 días/);
});
test("atención: los datos por revisar dicen entre qué valores quedaría la cifra", () => {
  const x = uno(ver(base()), "revision"); assert.match(x.texto, /^\d+ datos por revisar$/); assert.match(x.detalle, /quedaría entre .+ y .+\.$/); assert.deepEqual(x.ir, ["decisiones"]);
});
test("atención: una pregunta distinta impide comparar y una sin confirmar se pide confirmar", () => {
  const e = base(), con = (v) => ({ ...e, fuentes: e.fuentes.map((f) => ({ ...f, preguntas: Object.fromEntries(Object.keys(f.columnas).map((k) => [k, v])) })) });
  assert.ok(uno(ver(con("distinta")), "no-comparable")); assert.ok(uno(ver(con("sin_confirmar")), "equivalencia"));
  const bien = ver(con("equivalente")); assert.equal(uno(bien, "no-comparable"), undefined); assert.equal(uno(bien, "equivalencia"), undefined);
});
test("atención: el expediente y la copia desactualizados se avisan solo cuando algo cambió", () => {
  const e = { ...base(), ejemplo: false }; assert.match(uno(ver(e), "copia").texto, /no tiene copia/); assert.equal(uno(ver(e), "entrega"), undefined);
  const con = { ...e, ...{ entrega: registrarEntrega(e, "2026-06-01") } }; assert.equal(uno(ver(con), "entrega"), undefined);
  assert.match(uno(ver({ ...con, fuentes: con.fuentes.slice(1) }), "entrega").detalle, /^Después de descargarlo, cambi/);
});
test("atención: con el estándar incompleto solo pide completarlo y no calcula", () => {
  const l = asuntos({ ...base(), fuentes: [] }, { orden: null, rev: null, errores: [{ texto: "Falta el nombre del indicador" }, { texto: "Otro" }], hoy: "2026-06-10" });
  assert.deepEqual([l[0].id, l[0].nivel, l[0].detalle], ["estandar", "alto", "Falta el nombre del indicador. Hay 1 asunto más."]); assert.deepEqual(cifrasPorMedicion(base(), null).mediciones, []);
});
test("atención: la tabla dice por confirmar si los datos que faltan pueden cambiar la meta", () => {
  const e = base(), p = cifrasPorMedicion(e, llevarAlEstandar(e)); assert.deepEqual(p.mediciones.map((m) => m.id), ["base", "cierre"]);
  for (const f of p.filas) { const c = f.valores.at(-1), { meta } = f.indicador; if (meta === null) { assert.equal(f.meta, ""); continue; } assert.equal(f.meta, c.minimo >= meta ? "Alcanzada" : c.maximo < meta ? "No alcanzada" : "Por confirmar"); }
});
test("inicio: abre primero, lleva a cada asunto y tiene el estudio", async () => {
  const a = await abrirApp({ hash: "" }); assert.equal(a.texto("h1"), "Inicio"); assert.match(a.texto("[aria-label='Por atender']"), /datos? por revisar/);
  await a.pulsar(/^Revisar:/); assert.equal(a.w.location.hash, "#decisiones"); await a.pulsar("Inicio"); await a.pulsar("Litros de agua por persona al día"); assert.equal(a.w.location.hash, "#indicador-cierre"); assert.match(a.texto(".cifra"), /litros/);
  await a.pulsar("Inicio"); await a.pulsar(/^Cambiar de estudio/); await a.pulsar("Crear estudio"); await a.pulsar("Crear estudio", a.d.querySelector("dialog")); assert.equal(a.w.location.hash, "#estandar-formulario"); await a.pulsar("Inicio"); assert.match(a.texto("[aria-label='Pasos siguientes']"), /Sin preguntas todavía/); assert.deepEqual(a.errores, []); a.w.close();
});
