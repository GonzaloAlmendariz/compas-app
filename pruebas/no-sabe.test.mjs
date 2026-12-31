// "No sabe" y "No responde" como sin dato: no suman, no restan y amplían entre qué valores queda la cifra.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { armarFuente } from "../src/datos/fuentes.js";
import { leerXlsform } from "../src/datos/leer-xlsform.js";
import { textosDe } from "../src/dominio/medicion/idiomas.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { leer, ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { validarEstandar } from "../src/dominio/medicion/estandar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const estudio = (cuenta) => { const e = estudioVacio("x"), i = e.indicadores[0]; return { ...e, nombre: "Vacunas", uno: "niño", varios: "niños", variables: [{ ...e.variables[0], pregunta: "Código" },
  { id: "vacuna", clase: "opciones", nombre: "Vacuna", pregunta: "¿Tiene la vacuna?", ayuda: "", opciones: [{ valor: "si", rotulo: "Sí" }, { valor: "no", rotulo: "No" }, { valor: "ns", rotulo: "No sabe", ...(cuenta && { sinDato: true }) }] },
  { id: "edad", clase: "entero", nombre: "Edad", pregunta: "¿Cuántos meses tiene?", ayuda: "Mira la tarjeta.", minimo: 0, maximo: 59, unidad: "meses", tramos: [0], ...(cuenta && { noSabe: 99 }) }],
indicadores: [{ ...i, id: "i_v", nombre: "Vacunados", cond: [{ id: "c", v: "vacuna", vals: ["si"] }] }, { ...i, id: "i_e", nombre: "Edad media", tipo: "promedio", cond: [], num: "edad" }] }; };
const con = (e, filas) => { const f = armarFuente(e, { hoja: { nombre: "h", filas: [["c", "v", "e"], ...filas] }, columnas: { [e.variables[0].id]: 0, vacuna: 1, edad: 2 }, nombre: "f", archivo: "f.csv", medicion: "base", pregunta: "igual" }); return { ...e, fuentes: [f] }; };
const FILAS = [["1", "Sí", 10], ["2", "Sí", 20], ["3", "No", 99], ["4", "no sabe", 30]];

test("no sabe: sale de la cuenta, se informa como sin dato y nadie tiene que revisarlo", () => {
  const e = con(estudio(true), FILAS), o = ordenar(e), c = calcular({ ...e, indicador: { ...e.indicadores[0], uno: "niño", varios: "niños" } }, o, "base");
  // Dos de tres con respuesta. Si quien no sabe la tuviera, 3 de 4; si no, 2 de 4
  assert.deepEqual([c.si, c.conDato, c.sinDato, c.cifra.toFixed(1), c.minimo, c.maximo], [2, 3, 1, "66.7", 50, 75]); assert.equal(revision(e, o).pendientes.length, 0);
  const m = calcular({ ...e, indicador: { ...e.indicadores[1], uno: "niño", varios: "niños" } }, o, "base"); assert.deepEqual([m.cifra, m.conDato, m.sinDato], [20, 3, 1]); // (10 + 20 + 30) ÷ 3
  // Sin marcarla, "No sabe" es una respuesta que no cumple, y el 99 queda por revisar
  const s = con(estudio(false), FILAS), os = ordenar(s), d = calcular({ ...s, indicador: { ...s.indicadores[0], uno: "niño", varios: "niños" } }, os, "base"); assert.deepEqual([d.si, d.conDato, d.cifra], [2, 4, 50]); assert.equal(revision(s, os).pendientes.length, 1);
});
test("no sabe: el formulario acepta el código, avisa cuál es y vuelve igual, también traducido", () => {
  const e = estudio(true), f = (h, n) => h[0].filas.find((x) => x[1] === n), h = xlsform(e, "1");
  assert.equal(f(h, "edad")[6], "((. >= 0 and . <= 59) or . = 99)"); assert.equal(f(h, "edad")[3], "Mira la tarjeta. Si no se sabe, escribe 99."); assert.match(f(h, "i_v")[8], /\$\{vacuna\} != 'ns'/);
  const claves = (x) => x.preguntas.map(({ variable: v }) => [v.id, v.ayuda, v.noSabe, v.opciones?.map((o) => Boolean(o.sinDato)), v.maximo]), leido = leerXlsform(h);
  assert.deepEqual(claves(leido), [["vacuna", "", undefined, [false, false, true], undefined], ["edad", "Mira la tarjeta.", 99, undefined, 59]]); assert.deepEqual(leido.indicadores.map((x) => x.indicador.id), ["i_v"]);
  const q = { ...e, variables: [...e.variables, { ...e.variables[2], id: "peso", nombre: "Peso", pregunta: "¿Cuánto pesa?", ayuda: "", cruce: true }], idiomas: [{ codigo: "qu", nombre: "Quechua" }] }, t = textosDe(q).reduce((y, x) => textosDe(y).find((z) => z.id === x.id).poner(y, "qu", `Q ${x.texto}`), q), hq = xlsform(t, "1"), v = leerXlsform(hq);
  assert.deepEqual(v.preguntas.map((x) => x.variable.idiomas.qu.ayuda?.texto), [undefined, "Q Mira la tarjeta.", undefined]); assert.equal(v.avisos.nosabe.idiomas.qu.texto.texto, "Q Si no se sabe, escribe [código].");
  assert.deepEqual(fichaDesdeHojas(hojasDeFicha(e)).variables.map((x) => [x.noSabe, x.opciones?.[2].sinDato]), [[undefined, undefined], [undefined, true], [99, undefined]]);
});
test("no sabe: no sirve de condición, el código va fuera de los límites, y una frase parecida no se confunde", () => {
  const e = estudio(true), textos = (x) => validarEstandar(x).map((y) => y.texto).join(" | "); assert.equal(textos(e), "");
  assert.match(textos({ ...e, indicadores: [{ ...e.indicadores[0], cond: [{ id: "c", v: "vacuna", vals: ["ns"] }] }] }), /"No sabe", de "Vacuna", cuenta como sin dato/);
  assert.match(textos({ ...e, variables: e.variables.map((v) => (v.noSabe ? { ...v, noSabe: 40 } : v)) }), /debe quedar fuera de 0 a 59/);
  assert.deepEqual([leer(e.variables[2], "99").valor, leer(e.variables[2], "98").falta, leer(e.variables[1], "NO SABE").valor], [null, "fueraDeRango", null]);
});
test("no sabe: la pantalla lo ofrece en la opción que lo dice", async () => {
  const a = await abrirApp({ hash: "#estandar-formulario" }); await a.pulsar(/Dónde guardan/);
  const n = a.d.querySelectorAll(".opciones-e li").length; assert.ok(!/Cuentan como sin dato/.test(a.texto("main")));
  await a.pulsar('Añadir "No sabe"'); assert.equal(a.d.querySelectorAll(".opciones-e li").length, n + 1); assert.match(a.texto("main"), /Cuentan como sin dato/);
  await a.pulsar([...a.d.querySelectorAll(".casillas input")].at(-1)); assert.match(a.texto("main"), /No suma ni resta/); assert.deepEqual(a.errores, []); a.w.close();
});

test("no responde: un segundo código sale también de la cuenta, y el formulario y la ficha vuelven con los dos", () => {
  const e0 = estudio(true), e = { ...e0, variables: e0.variables.map((v) => (v.id === "edad" ? { ...v, ayuda: "", noResponde: 98 } : v)) }, d = con(e, [["1", "Sí", 10], ["2", "Sí", 98], ["3", "No", 99], ["4", "Sí", 97]]), o = ordenar(d);
  const m = calcular({ ...d, indicador: { ...e.indicadores[1], uno: "niño", varios: "niños" } }, o, "base"); assert.deepEqual([m.cifra, m.conDato], [10, 1]); assert.equal(revision(d, o).pendientes.length, 1); // solo el 97 queda por revisar
  const q = { ...e, idiomas: [{ codigo: "qu", nombre: "Quechua" }] }, t = textosDe(q).reduce((y, x) => textosDe(y).find((z) => z.id === x.id).poner(y, "qu", `Q ${x.texto}`), q), h = xlsform(t, "1"), f = h[0].filas.find((x) => x[1] === "edad"); assert.ok(f.includes("((. >= 0 and . <= 59) or . = 99 or . = 98)")); assert.ok(f.includes("Si no se sabe, escribe 99. Si no responde, escribe 98."));
  const l = leerXlsform(h), v = l.preguntas.find((x) => x.variable.id === "edad"); assert.deepEqual([v.variable.noSabe, v.variable.noResponde, v.variable.ayuda, v.variable.idiomas.qu.ayuda, v.avisos], [99, 98, "", undefined, []]); assert.deepEqual(["nosabe", "noresponde"].map((k) => l.avisos[k].idiomas.qu.texto.texto), ["Q Si no se sabe, escribe [código].", "Q Si no responde, escribe [código]."]);
  assert.equal(fichaDesdeHojas(hojasDeFicha(e)).variables[2].noResponde, 98);
  const mal = (x) => validarEstandar({ ...e, variables: e.variables.map((y) => (y.id === "edad" ? { ...y, ...x } : y)) }).map((y) => y.texto).join(); assert.deepEqual([mal({}), mal({ noResponde: 99 }), mal({ noResponde: 5 })], ["", 'En "Edad", los códigos de "no sabe" y "no responde" son iguales', 'En "Edad", el código de "no responde" debe quedar fuera de 0 a 59']);
});
