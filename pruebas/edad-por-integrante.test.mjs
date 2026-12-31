// La edad de cada integrante contada desde su fecha de nacimiento, con cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { leerXlsform } from "../src/datos/leer-xlsform.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { renombrar, retirarVariable } from "../src/dominio/medicion/editar.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { enFormulario, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { aSerie } from "../src/dominio/medicion/fechas.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { ordenar, respuestasDeAdentro } from "../src/dominio/medicion/ordenar.js";
import { conResumenes } from "../src/dominio/medicion/repeticiones.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { evaluar } from "./xpath.mjs";

const v0 = estudioVacio("edad"), n = (id, pregunta, maximo, mas) => ({ id, clase: "entero", nombre: pregunta, pregunta, ayuda: "", minimo: 0, maximo, unidad: "", tramos: [0], ...mas });
const visita = { ...n("visita", "Fecha de la visita", aSerie("2026-12-31")), fecha: true, minimo: aSerie("2026-01-01") };
const E = { ...v0, uno: "hogar", varios: "hogares", variables: [{ ...v0.variables[0], id: "codigo", pregunta: "Código", prefijo: "", cifras: 0 }, visita, n("son", "¿Cuántos niños hay?", 10), n("de_6_a_59", "Niños de 6 a 59 meses", 10, { pregunta: "", resume: { grupo: "ninos", que: "cumplen", si: [{ id: "a", v: "edad", op: ">=", n: 6 }, { id: "b", v: "edad", op: "<=", n: 59 }] } })],
  repeticiones: [{ id: "ninos", uno: "niño", varios: "niños", veces: "son", preguntas: [{ id: "edad", clase: "entero", nombre: "Edad", pregunta: "¿Cuál es su fecha de nacimiento?", ayuda: "", minimo: 0, maximo: 120, unidad: "meses", nace: { op: "meses", hasta: "visita" } }] }],
  indicadores: [{ id: "i_1", nombre: "Niños por hogar", tipo: "promedio", num: "de_6_a_59", den: null, cond: [], base: [], une: "todas", origen: "", meta: null }] };
const fuente = (filas) => ({ ...E, fuentes: [{ id: "f", nombre: "Hoja", archivo: "h.xlsx", cargada: "2026-05-02", medicion: "base", columnas: { codigo: "codigo", visita: "visita", son: "son", de_6_a_59: "x" }, filas }] });

test("edad por integrante: meses cumplidos hasta la fecha de la visita, en el formulario, la prueba y la base", () => {
  assert.deepEqual(validarEstandar(E), []); assert.ok(enFormulario(E).includes(visita));
  // El 10 de mayo de 2026: nació el 10 nov 2025, 6 meses. El 11 nov 2025, 5. El 11 may 2021, 59. El 10 may 2021, 60
  const nacen = ["2025-11-10", "2025-11-11", "2021-05-11", "2021-05-10"], meses = [6, 5, 59, 60], filas = xlsform(E, "1")[0].filas, de = (id) => filas.find((f) => f[1] === id);
  assert.deepEqual([de("edad_fecha")[0], de("edad_fecha")[2], de("edad")[0]], ["date", "¿Cuál es su fecha de nacimiento?", "calculate"]);
  assert.deepEqual(nacen.map((x) => evaluar(de("edad")[8], (k) => ({ visita: "2026-05-10", edad_fecha: x })[k])), meses);
  const limite = (x) => evaluar(de("edad_fecha")[6], () => "2026-05-10", x); assert.deepEqual(["2026-05-10", "2026-05-11", "2016-05-10", "2016-04-10"].map(limite), [true, false, true, false]);
  assert.equal(conResumenes(E, { visita: aSerie("2026-05-10"), son: 4, "rep:ninos": nacen.map((edad) => ({ edad })) }).de_6_a_59, 2);
  const e = fuente([{ codigo: "A", visita: "2026-05-10", son: 4, "rep:ninos": nacen.map((edad) => ({ edad })) }, { codigo: "B", visita: "2026-05-10", son: 1, "rep:ninos": [{ edad: 30 }] }]), o = ordenar(e);
  assert.deepEqual(o.registros.map((r) => r.valores.de_6_a_59), [2, 1]); assert.equal(calcular(e, o, "base").cifra, 1.5);
  assert.deepEqual(respuestasDeAdentro(e, o.registros[0])[0].filas.map((f) => f[0].texto), meses.map(String));
});
test("edad por integrante: una fecha dudosa, posterior o sin la otra fecha se revisa", () => {
  const una = (edad, visita = "2026-05-10", otra = "2024-01-31") => { const o = ordenar(fuente([{ codigo: "A", visita, son: 2, "rep:ninos": [{ edad }, { edad: otra }] }])); return [...o.lecturas.values()].filter((l) => l.variable.id === "edad").map((l) => [l.crudo, l.falta, l.propuesta?.valor ?? null]); };
  assert.deepEqual(una("10/05/24"), [["10/05/24", "noReconocido", 24]]);
  assert.deepEqual(una("2026-06-01"), [["2026-06-01", "fueraDeRango", null]]);
  assert.deepEqual(una("03/04/2024", "2026-05-10", "03/25/2024").map((x) => x[2]), [26, 25]); // la columna escribe el mes primero: 4 y 25 de marzo de 2024
  assert.deepEqual(una("2024-05-10", "").map((x) => x[1]), ["noReconocido", "noReconocido"]);
});
test("edad por integrante: cambia con la fecha que usa, y el cuestionario pide día, mes y año", () => {
  assert.equal(renombrar(E, "visita", "dia").repeticiones[0].preguntas[0].nace.hasta, "dia");
  assert.match(validarEstandar(retirarVariable(E, "visita")).map((x) => x.texto).join(), /Falta la fecha hasta la que se cuenta "Edad"/);
  assert.deepEqual(fichaDesdeHojas(hojasDeFicha(E)).repeticiones, E.repeticiones);
  assert.equal(cuestionario(E).bloques[0].preguntas.find((p) => p.repite.length).repite[0].columnas[0].fecha, true);
});
test("edad por integrante: un expediente sin códigos no lleva las fechas de nacimiento", () => {
  const e = fuente([{ codigo: "A", visita: "2026-05-10", son: 1, "rep:ninos": [{ edad: "2024-02-29" }] }]), t = (sinCodigos) => JSON.stringify(expediente(e, ordenar(e), { sinCodigos }));
  assert.ok(t(false).includes("2024-02-29")); assert.ok(!t(true).includes("2024-02-29"));
});
test("edad por integrante: se lee de un formulario que la contaba hasta el día de la entrevista", () => {
  const filas = (calculo, mas = []) => [["type", "name", "label", "repeat_count", "calculation", "relevant"], ...mas, ["integer", "son", "¿Cuántos son?"], ["begin repeat", "persona", "Persona", "${son}"], ["date", "nac", "Fecha de nacimiento"], ["calculate", "edad", "Edad", "", calculo], ["integer", "horas", "Horas de trabajo", "", "", "${edad} >= 14"], ["end repeat"]];
  const leer = (...x) => leerXlsform([{ nombre: "survey", filas: filas(...x) }]), a = leer("int((today() - ${nac}) div 365.25)"), p = a.repeticiones[0].preguntas;
  assert.deepEqual([p[0].id, p[0].pregunta, p[0].nombre, p[0].nace, p[0].maximo], ["edad", "Fecha de nacimiento", "Edad", { op: "anos", hasta: "fecha_entrevista" }, 110]); assert.deepEqual(p[1].si, { v: "edad", op: ">=", n: 14 });
  assert.equal(a.preguntas[0].variable.id, "fecha_entrevista"); assert.deepEqual(a.omitidas, []);
  assert.equal(leer("int((${dia} - ${nac}) div 365.25)", [["date", "dia", "Fecha de la visita"]]).repeticiones[0].preguntas[0].nace.hasta, "dia");
  assert.match(leer("1").omitidas.map((x) => x.motivo).join(), /una fecha entra si un cálculo cuenta la edad|opciones y números/);
});
