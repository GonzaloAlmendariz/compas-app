// Un indicador a partir de una pregunta. Las cuentas están hechas a mano con la encuesta de la biblioteca y los talleres de ejemplo.
import test from "node:test";
import assert from "node:assert/strict";
import { ESTUDIO_SATISFACCION as S } from "../src/ejemplo/satisfaccion.js";
import { ESTUDIO_TALLERES as T } from "../src/ejemplo/talleres.js";
import { TODOS, calculables, conPuntaje, cuentasPara, indicadorCon, respuestasAltas } from "../src/dominio/medicion/crear-indicador.js";
import { conIndicador, faltaEn, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { abrirApp } from "./navegador.mjs";

const id = (e, n) => e.variables.find((v) => v.nombre === n).id;
const cifra = (e, x) => { const i = indicadorCon(e, x), w = conIndicador({ ...e, indicadores: [...e.indicadores, i] }, i.id); return { i, c: calcular(w, ordenar(w), "registro") }; };

test("qué se puede calcular depende de la pregunta", () => {
  assert.deepEqual(calculables(S).map((v) => v.nombre), ["Sede", "Motivo de la visita", "Satisfacción con la visita", "Minutos de espera", "Volvería"]); // ni el código ni la fecha
  assert.deepEqual(cuentasPara(S, id(S, "Sede")).map((c) => c.id), ["porcentaje", "conteo"]);
  assert.deepEqual(cuentasPara(S, id(S, "Minutos de espera")).map((c) => c.id), ["promedio", "suma", "mediana", "porcentaje"]); // no hay otro número con que relacionarlo
  assert.deepEqual(cuentasPara(T, id(T, "Mujeres")).map((c) => c.id).slice(-2), ["parte", "razon"]);
  assert.deepEqual(cuentasPara(S, TODOS).map((c) => c.id), ["registros"]); assert.deepEqual(cuentasPara(S, "no-existe"), []);
});
test("respuestas: porcentaje y número de quienes dieron alguna de las marcadas", () => {
  const v = S.variables.find((x) => x.nombre === "Satisfacción con la visita"), vals = v.opciones.filter((o) => /^(Satisfecho|Muy satisfecho)$/.test(o.rotulo)).map((o) => o.valor);
  const p = cifra(S, { v: v.id, cuenta: "porcentaje", vals }); assert.equal(p.c.si, 32); assert.equal(p.c.conDato, 46); assert.equal(p.c.cifra.toFixed(1), "69.6"); // 19 + 13 de 46
  assert.equal(p.i.nombre, 'Visitantes con "Satisfecho" o "Muy satisfecho" en satisfacción con la visita');
  const n = cifra(S, { v: v.id, cuenta: "conteo", vals }); assert.equal(n.c.cifra, 32); assert.equal(n.i.nombre, 'Número de visitantes con "Satisfecho" o "Muy satisfecho" en satisfacción con la visita');
  const sin = indicadorCon(S, { v: v.id, cuenta: "porcentaje" }); assert.equal(sin.nombre, ""); assert.ok(faltaEn(S, sin));
});
test("números: suma, parte de otro total y límite", () => {
  const a = id(T, "Asistentes"), m = id(T, "Mujeres"), hecho = (k) => { const w = conIndicador(T, T.indicadores[k].id); return calcular(w, ordenar(w), "registro").cifra; };
  assert.equal(cifra(T, { v: a, cuenta: "suma" }).c.cifra, 1096); assert.equal(cifra(T, { v: m, cuenta: "parte", den: a }).c.cifra, hecho(2)); assert.equal(cifra(T, { v: a, cuenta: "promedio" }).c.cifra, hecho(4));
  assert.ok(faltaEn(T, indicadorCon(T, { v: m, cuenta: "parte" }))); assert.ok(faltaEn(T, indicadorCon(T, { v: a, cuenta: "porcentaje" })));
  const l = cifra(T, { v: a, cuenta: "porcentaje", op: "<=", n: 60 }); assert.equal(l.c.cifra, 100); // el formulario no admite más de 60
});
test("contar registros, con nombre y meta propios", () => {
  const { i, c } = cifra(T, { v: TODOS, cuenta: "registros", nombre: "  Talleres del año ", meta: 80, sentido: "sube" }); assert.equal(c.cifra, 58); assert.equal(i.nombre, "Talleres del año"); assert.equal(i.meta, 80); assert.equal(i.tipo, "conteo");
  assert.equal(indicadorCon(T, { v: TODOS, cuenta: "registros" }).nombre, "Número de talleres");
});
test("el promedio de una escala sale de los puntos de sus respuestas", () => {
  const v = S.variables.find((x) => x.nombre === "Satisfacción con la visita"), x = { v: v.id, cuenta: "puntos" }; assert.deepEqual(cuentasPara(S, v.id).map((c) => c.id), ["porcentaje", "conteo", "puntos"]); assert.deepEqual(respuestasAltas(v), ["satisfecho", "muy_satisfecho"]);
  const { e, calculo } = conPuntaje(S, x), i = indicadorCon(e, { ...x, calculo }), w = conIndicador({ ...e, indicadores: [...e.indicadores, i] }, i.id), c = calcular(w, ordenar(w), "registro");
  assert.equal(c.conDato, 46); assert.ok(Math.abs(c.cifra - 175 / 46) < 1e-9); // 19 × 4 + 13 × 5 + 8 × 3 + 4 × 2 + 2 × 1 = 175 puntos de 46 visitantes
  assert.equal(i.nombre, "Promedio de satisfacción con la visita"); assert.equal(faltaEn(w, i), ""); assert.deepEqual(validarEstandar(w), []);
  const otra = conPuntaje(e, x); assert.equal(otra.calculo, calculo); assert.equal(otra.e, e); // un segundo indicador usa el mismo cálculo
  const sede = S.variables.find((y) => y.nombre === "Sede"), enSeccion = { ...e, secciones: [{ id: "s_sede", nombre: "Sede", si: { v: sede.id, vals: [sede.opciones[0].valor] } }], variables: e.variables.map((y) => (y.id === calculo ? { ...y, seccion: "s_sede" } : y)) };
  assert.notEqual(conPuntaje(enSeccion, x).calculo, calculo); // el que está en una sección con condición dejaría fuera las otras sedes
});
test("pantalla: la ventana dice qué falta, muestra la cifra y abre lo creado", async () => {
  const a = await abrirApp({ hash: "#estandar", ejemplo: "satisfaccion" }); await a.pulsar([...a.d.querySelectorAll(".mapa__nuevo button")].at(-1)); assert.match(a.texto("dialog"), /Falta elegir una pregunta/);
  await a.pulsar([...a.d.querySelectorAll(".crear__preguntas button")].find((b) => /^\d+\. Volver/.test(b.textContent))); assert.match(a.texto(".crear__cuenta"), /¿Volvería a la biblioteca\?/);
  await a.pulsar([...a.d.querySelectorAll(".crear__preguntas button")].find((b) => /^\d+\. Minutos/.test(b.textContent))); assert.match(a.texto(".crear__cifra"), /minutos.*46 visitantes/); await a.pulsar("Añadir indicador");
  assert.match(a.texto(".detalle"), /Cuenta por pasos|Promedio/); assert.equal(a.d.querySelectorAll(".nodo--indicador").length, 1); assert.deepEqual(a.errores, []); a.w.close();
});
