// Cómo cuenta "No sabe" en todo el estudio, con la cuenta hecha a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { armarFuente } from "../src/datos/fuentes.js";
import { conRespuesta } from "../src/dominio/medicion/en-lote.js";
import { conIndicador, diceNoSabe } from "../src/dominio/medicion/estandar.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { alLlegar, contarNoSabe } from "../src/dominio/medicion/no-sabe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const op = (marca) => [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }, { valor: "ns", rotulo: "No sabe", ...(marca && { sinDato: true }) }], v = (id, nombre, marca) => ({ id, clase: "opciones", nombre, pregunta: `¿${nombre}?`, ayuda: "", opciones: op(marca) });
const base = () => { const e = estudioVacio("x"), i = e.indicadores[0]; return { ...e, variables: [e.variables[0], v("agua", "Agua"), v("luz", "Luz"), v("gas", "Gas", true)], indicadores: [{ ...i, id: "i_a", nombre: "Con agua", cond: [{ id: "c", v: "agua", vals: ["si"] }] }, { ...i, id: "i_l", nombre: "Luz o no sabe", cond: [{ id: "c", v: "luz", vals: ["si", "ns"] }] }] }; };
const marcas = (e) => e.variables.slice(1).map((x) => x.opciones[2].sinDato ?? null);

test("no sabe por estudio: cambia la cifra, respeta la que una condición pide y la que ya contaba distinto", () => {
  const e = base(), r = contarNoSabe(e, "sinDato"); assert.deepEqual([r.cambian, r.pedidas, marcas(r.e), r.e.noSabe], [["Agua"], ["Luz"], [true, null, true], "sinDato"]);
  const vuelta = contarNoSabe(r.e, "respuesta"); assert.deepEqual([vuelta.cambian, marcas(vuelta.e)], [["Agua", "Gas"], [null, null, null]]);
  // El gas contaba distinto del estudio: elegir "respuesta" no lo toca, igualar sí
  assert.deepEqual([contarNoSabe(e, "respuesta").distintas, contarNoSabe(e, "respuesta", true).cambian], [["Gas"], ["Gas"]]);
  // Tres hogares: Sí, No, No sabe. 1 de 3, o 1 de 2 si no saber es un dato que falta
  const cifra = (x) => { const f = armarFuente(x, { hoja: { nombre: "h", filas: [["c", "a"], ["1", "Sí"], ["2", "No"], ["3", "No sabe"]] }, columnas: { codigo: 0, agua: 1 }, nombre: "f", archivo: "f.csv", medicion: "base", pregunta: "igual" }), y = { ...x, fuentes: [f] }; return calcular(conIndicador(y, "i_a"), ordenar(y), "base"); };
  assert.deepEqual([cifra(e), cifra(r.e)].map((c) => [c.si, c.conDato, c.sinDato]), [[1, 3, 0], [1, 2, 1]]);
});
test("no sabe por estudio: si una regla de coherencia la nombra, sigue como respuesta y la contradicción se ve", () => {
  const e = { ...base(), indicadores: [{ ...base().indicadores[0], cond: [{ id: "c", v: "gas", vals: ["si"] }] }], reglas: [{ id: "r1", tipo: "implica", si: { v: "agua", vals: ["ns"] }, debe: { v: "luz", vals: ["no"] }, mensaje: "" }] }, r = contarNoSabe(e, "sinDato");
  assert.deepEqual([r.pedidas, r.cambian, marcas(r.e)], [["Agua"], ["Luz"], [null, true, true]]); assert.deepEqual(contarNoSabe({ ...e, reglas: [{ id: "r1", tipo: "implica", si: null, debe: null }] }, "sinDato").cambian, ["Agua", "Luz"]);
});
test("no sabe por estudio: vale para lo que llega después, y no para lo que alguien decidió aparte", () => {
  const e = contarNoSabe(base(), "sinDato").e, llega = (x) => alLlegar(e, x), ultima = (x) => x.variables.at(-1).opciones.at(-1).sinDato;
  assert.equal(ultima(llega({ ...e, variables: [...e.variables, v("tv", "Tele")] })), true); assert.equal(ultima(alLlegar(base(), { ...base(), variables: [...base().variables, v("tv", "Tele")] })), undefined);
  // Quitar la marca en una pregunta queda; cambiar después su texto o su columna no la repone
  const suelta = { ...e, variables: e.variables.map((x) => (x.id === "agua" ? v("agua", "Agua") : x)) }, pasa = (x) => alLlegar(suelta, x).variables[1].opciones[2].sinDato; assert.equal(llega(suelta).variables[1].opciones[2].sinDato, undefined);
  assert.equal(pasa({ ...suelta, variables: suelta.variables.map((x) => (x.id === "agua" ? { ...x, id: "agua_2" } : x)) }), undefined);
  assert.equal(pasa({ ...suelta, variables: suelta.variables.map((x) => (x.id === "agua" ? { ...x, opciones: [...x.opciones.slice(0, 2), { valor: "no_responde", rotulo: "No responde" }] } : x)) }), undefined);
  // Escribirla en una opción nueva la marca, y si deja de decirlo la desmarca
  const con = (t, y) => alLlegar(y, { ...y, variables: y.variables.map((x) => (x.id === "agua" ? { ...x, opciones: [...x.opciones.slice(0, 2), { ...x.opciones[2], valor: t.toLowerCase().replace(" ", "_"), rotulo: t }] } : x)) }), otro = con("Otro", e);
  assert.deepEqual([otro.variables[1].opciones[2].sinDato, con("No sabe", otro).variables[1].opciones[2].sinDato], [undefined, true]);
  const lote = (si) => { const y = { ...e, variables: [e.variables[0], { ...v("tv", "Tele"), opciones: op().slice(0, 2) }] }; return ultima(alLlegar(y, conRespuesta(y, ["tv"], "No sabe", si).e)); }; assert.deepEqual([lote(true), lote(false)], [true, false]);
});
test("no sabe por estudio: la ficha en Excel lo lleva, con sus excepciones, y se reconoce también en inglés", () => {
  const e = contarNoSabe(base(), "sinDato").e, x = fichaDesdeHojas(hojasDeFicha(e)); assert.deepEqual([x.noSabe, marcas(alLlegar(base(), { ...base(), ...x }))], ["sinDato", [true, false, true]]); assert.equal(fichaDesdeHojas(hojasDeFicha(base())).noSabe, undefined);
  assert.deepEqual(["Don't know", "Don’t know", "Refused", "No answer", "DK", "Prefer not to say", "Donkey", "No"].map(diceNoSabe), [true, true, true, true, true, true, false, false]);
});
test("no sabe por estudio: el panel muestra qué cambia antes de aplicarlo", async () => {
  const f = (x) => armarFuente(x, { hoja: { nombre: "h", filas: [["c", "a"], ["1", "Sí"], ["2", "No"], ["3", "No sabe"]] }, columnas: { codigo: 0, agua: 1 }, nombre: "f", archivo: "f.csv", medicion: "base", pregunta: "igual" }), b = base();
  const e = { ...b, fuentes: [{ ...f(b), id: "f1" }] }, a = await abrirApp({ hash: "#estandar", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio: e }) }), radio = () => [...a.d.querySelectorAll(".no-sabe input")].at(-1);
  await a.pulsar(radio()); assert.match(a.texto(".no-sabe"), /Cambia en 1 pregunta: "Agua"/); assert.match(a.texto(".no-sabe"), /En "Luz" una condición o una regla la usa/); assert.match(a.texto(".no-sabe"), /de 33.3\s% a 50.0\s%/);
  await a.pulsar("Aplicar"); assert.equal(a.trabajo().estudio.noSabe, "sinDato"); assert.equal(a.trabajo().estudio.variables[1].opciones[2].sinDato, true); await a.pulsar("Deshacer"); assert.equal(a.trabajo().estudio.noSabe, undefined); assert.deepEqual(a.errores, []); a.w.close();
});
