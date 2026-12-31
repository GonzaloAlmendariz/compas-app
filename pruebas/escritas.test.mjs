// Respuestas abiertas: entran a la base solo si el estudio lo pide, se leen sin datos personales y no cambian ninguna cuenta.
import assert from "node:assert/strict";
import { test } from "node:test";
import { aplicar, diferencia } from "../src/dominio/medicion/cambios.js";
import { unirCopia } from "../src/dominio/medicion/unir.js";
import { armarFuente } from "../src/datos/fuentes.js";
import { ESTUDIO_SATISFACCION as S } from "../src/ejemplo/satisfaccion.js";
import { actualizarFuente } from "../src/dominio/medicion/actualizar.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { buscarEscritas, celdaEscrita, guardar, respuestasEscritas, seGuarda, sinEscritas } from "../src/dominio/medicion/escritas.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { hallazgos } from "../src/dominio/medicion/personales.js";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { abrirApp } from "./navegador.mjs";

const M = "registro", hoja = { filas: [["sede", "¿Qué se podría mejorar?", "nombre_encuestador"], ["Sede Central", "Más mesas", "Ana Prado"], ["Sede Norte", "", "Ana Prado"], ["", "Abrir los domingos", "Ana Prado"], ["", "", ""]] };
const cargar = (e, x = {}) => armarFuente(e, { hoja, columnas: { sede: 0 }, nombre: "Otra", archivo: "otra.xlsx", medicion: M, pregunta: "igual", cargada: "2026-12-31", ...x });

test("escritas: se guarda lo marcado, y nunca otra columna del archivo", () => {
  const f = cargar(S); assert.deepEqual(f.filas.map((x) => x[celdaEscrita("mejora")]), ["Más mesas", undefined, "Abrir los domingos"]); // quien solo escribió también cuenta como registro
  assert.deepEqual(f.escritas, { mejora: "¿Qué se podría mejorar?" }); assert.doesNotMatch(JSON.stringify(f), /Ana Prado/);
  const sin = { ...S, control: S.control.map(({ guarda, ...c }) => c) }, g = cargar(sin); assert.equal(g.escritas, undefined); assert.doesNotMatch(JSON.stringify(g), /mesas/);
});
test("escritas: una pregunta que pide un dato personal no se guarda sin confirmarlo", () => {
  const c = { id: "x", clase: "texto", pregunta: "¿Cuál es su número de teléfono?", guarda: true }; assert.equal(seGuarda(c), false); assert.equal(seGuarda({ ...c, ...guardar(c, true) }), true); assert.equal(seGuarda({ ...c, ...guardar(c, false) }), false);
  assert.equal(seGuarda({ ...c, pregunta: "¿Qué se podría mejorar?" }), true); assert.equal(seGuarda({ ...c, clase: "foto", guarda: "si" }), false);
});
test("escritas: la ficha en Excel conserva qué preguntas se guardan", () => {
  const e = { ...S, indicadores: [{ id: "vuelve", nombre: "Volvería", tipo: "porcentaje", origen: "Propio", meta: null, une: "todas", cond: [{ id: "c1", v: "volveria", vals: ["si"] }], base: [] }] }, x = fichaDesdeHojas(hojasDeFicha(e)); assert.equal(seGuarda(x.control[0]), true); // la hoja de indicadores no admite estar vacía
});
test("escritas: se leen sin nombres ni teléfonos, por grupo y buscando sin tildes", () => {
  const o = ordenar(S), [q] = respuestasEscritas(S, o, M); assert.deepEqual([q.registros, q.con, q.retirados, q.faltan], [47, 16, 2, []]); // 16 escritas a mano en el ejemplo, dos con un dato personal
  const todo = JSON.stringify(q.textos); assert.doesNotMatch(todo, /Quispe|999/); assert.match(todo, /\[dato retirado\]/);
  assert.equal(buscarEscritas(q.textos, "ESPERA").length, 4); assert.equal(buscarEscritas(q.textos, "nada de esto").length, 0);
  const centro = respuestasEscritas(S, o, M, { filtro: { id: "sede", nombre: "Sede Central" } })[0], norte = respuestasEscritas(S, o, M, { filtro: { id: "sede", nombre: "Sede Norte" } })[0]; assert.equal(centro.con + norte.con, 16); assert.ok(centro.con && norte.con);
});
test("escritas: el expediente las lleva sin datos personales y Entregas los señala antes", () => {
  const o = ordenar(S), h = expediente(S, o).find((x) => x.nombre === "respuestas_abiertas"); assert.equal(h.filas.length, 17); assert.doesNotMatch(JSON.stringify(h), /Quispe|999 888|ENCUESTA-/);
  assert.deepEqual(hallazgos(S, o).map((x) => x.clase).sort(), ["nombre", "telefono"]); assert.equal(expediente({ ...S, control: [] }, o).some((x) => x.nombre === "respuestas_abiertas"), false);
});
test("escritas: actualizar un archivo las renueva sin tocar códigos ni decisiones", () => {
  const f = cargar(S), e = { ...S, fuentes: [f], valores: { [`sede|${f.id}|=norte`]: { valor: "sede_norte" } } }, g = cargar(e, { hoja: { filas: hoja.filas.map((x, k) => (k === 1 ? [x[0], "Más mesas y sillas", x[2]] : x)) } }), r = actualizarFuente(e, f, g);
  assert.equal(r.fuentes[0].filas[0][celdaEscrita("mejora")], "Más mesas y sillas"); assert.deepEqual(r.fuentes[0].filas.map((x) => x.codigo), f.filas.map((x) => x.codigo)); assert.equal(r.resumen.nuevas, 0); assert.equal(r.resumen.retiradas, 0);
});
test("escritas: si otra fuente del mismo caso trae solo el texto, también se lee", () => {
  const e = { ...S, variables: S.variables.map(({ auto, ...v }) => v) }, dos = (nombre, filas, columnas) => armarFuente(e, { hoja: { filas }, columnas, nombre, archivo: `${nombre}.xlsx`, medicion: M, pregunta: "igual", cargada: "2026-12-31" });
  const x = { ...e, fuentes: [dos("a", [["codigo", "sede"], ["V1", "Sede Norte"], ["V2", "Sede Norte"]], { codigo: 0, sede: 1 }), dos("b", [["codigo", "mejora"], ["V1", "Más sillas"]], { codigo: 0 })] }, o = ordenar(x), [q] = respuestasEscritas(x, o, M);
  assert.deepEqual(q.textos.map((t) => [t.codigo, t.texto]), [["V1", "Más sillas"]]); assert.equal(q.registros, 1); assert.equal(expediente(x, o).find((h) => h.nombre === "respuestas_abiertas").filas.length, 2);
});
test("escritas: al retirar la pregunta no queda nada escrito que otra pueda heredar", () => {
  const r = sinEscritas(S, "mejora"); assert.doesNotMatch(JSON.stringify(r), /Quispe|mejora/); assert.equal(r.fuentes[0].filas.length, 47); assert.equal(r.fuentes[0].filas[1].sede, S.fuentes[0].filas[1].sede);
});
test("escritas: aceptar un cambio de otra copia que la retira o deja de guardarla también borra sus respuestas", () => {
  for (const control of [S.control.filter((c) => c.id !== "mejora"), S.control.map((c) => (c.id === "mejora" ? { ...c, guarda: undefined } : c))]) {
    const { cambio, choques } = aplicar(S, diferencia(S, { ...S, control })); assert.deepEqual(choques, []); assert.doesNotMatch(JSON.stringify(cambio.fuentes), /Quispe|mejora/);
  }
  assert.equal(aplicar(S, diferencia(S, { ...S, control: S.control.map((c) => (c.id === "mejora" ? { ...c, ayuda: "Opcional" } : c)) })).cambio.fuentes, undefined);
});
test("escritas: unir una copia anterior no devuelve las respuestas que ya se borraron", () => {
  const e = { ...S, semilla: "s", control: S.control.filter((c) => c.id !== "mejora"), ...sinEscritas(S, "mejora") }, r = unirCopia(e, { ...S, semilla: "s" });
  assert.deepEqual(r.diferencias, []); assert.doesNotMatch(JSON.stringify(r.cambio.fuentes ?? []), /Quispe/);
  const nueva = unirCopia({ ...e, fuentes: [] }, { ...S, semilla: "s" }); assert.equal(nueva.cambio.fuentes.length, 1); assert.doesNotMatch(JSON.stringify(nueva.cambio.fuentes), /Quispe/);
});
test("escritas: en la app se leen en Resultados y se deciden en la pregunta", async () => {
  const a = await abrirApp({ hash: "#indicador", ejemplo: "satisfaccion" }); assert.match(a.texto(".escritas"), /¿Qué se podría mejorar\?Respondieron 16 de 47 visitantes\. En 2 respuestas se retiró un dato personal/); assert.equal(a.d.querySelectorAll(".escrita__lista li").length, 6);
  await a.pulsar("Ver las 16 respuestas"); assert.equal(a.d.querySelectorAll(".escrita__lista li").length, 16); await a.escribir(a.d.querySelector(".escrita input"), "domingos"); assert.equal(a.d.querySelectorAll(".escrita__lista li").length, 2); await a.escribir(a.d.querySelector(".escrita input"), "tibio"); assert.match(a.texto(".escrita"), /Ninguna respuesta dice "tibio"/);
  a.w.location.hash = "#estandar-formulario"; await a.espera(60); await a.pulsar(/^¿Qué se podría mejorar/); const c = [...a.d.querySelectorAll(".detalle .casilla")].find((x) => /Leer las respuestas/.test(x.textContent)).querySelector("input"); assert.equal(c.checked, true); await a.pulsar(c);
  a.w.location.hash = "#indicador"; await a.espera(60); assert.equal(a.d.querySelector(".escritas"), null); assert.doesNotMatch(JSON.stringify(a.trabajo().estudio.fuentes), /Quispe/); assert.deepEqual(a.errores, []); a.w.close();
});
