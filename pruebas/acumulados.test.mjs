// Conteo y suma: las cifras que se acumulan con cada registro. Las cuentas están hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cifraEnTexto, conIndicador, cuenta, llega, metaEnTexto } from "../src/dominio/medicion/estandar.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { calcular, casosEnTexto } from "../src/dominio/medicion/indicador.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";

const opciones = (...l) => l.map((x) => ({ valor: x.toLowerCase(), rotulo: x }));
const VARIABLES = [
  { id: "tema", clase: "opciones", nombre: "Tema", pregunta: "¿Qué tema se trató?", ayuda: "", opciones: opciones("Riego", "Poda") },
  { id: "acta", clase: "opciones", nombre: "Acta", pregunta: "¿Hay acta?", ayuda: "", opciones: opciones("Si", "No") },
  { id: "asisten", clase: "entero", nombre: "Asistentes", pregunta: "¿Cuántas personas asistieron?", ayuda: "", minimo: 1, maximo: 40, unidad: "personas", tramos: [1] },
];
const base = { origen: "Equipo técnico", une: "todas", cond: [], base: [], num: null, den: null };
const CONTEO = { ...base, id: "i_1", nombre: "Talleres con acta", tipo: "conteo", meta: 3, cond: [{ id: "c1", v: "acta", vals: ["si"] }] };
const SUMA = { ...base, id: "i_1", nombre: "Personas que asistieron", tipo: "suma", meta: 1500, num: "asisten" };
/** Un estudio con una fuente. filas: [tema, acta, asistentes]. */
const con = (indicador, filas, variables = VARIABLES) => {
  const b = estudioVacio(), id = b.variables[0].id, van = [id, "tema", "acta", "asisten"];
  return { ...b, uno: "taller", varios: "talleres", variables: [b.variables[0], ...variables], indicadores: [indicador], fuentes: [{ id: "f", nombre: "Hoja", archivo: "x.csv", medicion: "cierre", cargada: "2026-01-01", sinOpciones: {}, columnas: Object.fromEntries(van.map((v) => [v, v])), preguntas: Object.fromEntries(van.map((v) => [v, "igual"])), filas: filas.map((f, n) => ({ [id]: String(n + 1).padStart(3, "0"), tema: f[0], acta: f[1], asisten: f[2] })) }] };
};
const ver = (e) => { const w = conIndicador(e, "i_1"), o = ordenar(w), c = calcular(w, o, "cierre"); return { w, o, c, tres: [c.cifra, c.minimo, c.maximo] }; };
const enCalculo = ({ w, o }) => expediente(w, o).find((h) => h.nombre === "calculo").filas.find((f) => /^Cifra/.test(f[0])).at(-1);

test("conteo: cuenta los que cumplen, y lo que falta solo puede sumar", () => {
  const x = ver(con(CONTEO, [["Riego", "Si", 10], ["Riego", "Si", 12], ["Poda", "No", 8], ["Poda", "", 9]])); // 2 con acta, 1 sin acta y 1 en blanco
  assert.deepEqual(x.tres, [2, 2, 3]); assert.equal(casosEnTexto(x.w, x.w.indicador, x.c), "2 de 3");
  assert.equal(llega(x.w.indicador, 2), false); assert.equal(llega(x.w.indicador, 3), true); assert.equal(metaEnTexto(x.w, x.w.indicador), "3 talleres o más");
  assert.equal(enCalculo(x).v, 2);
});
test("conteo: sin condiciones son todos los registros, y con un límite, los de esa base", () => {
  const filas = [["Riego", "Si", 10], ["Poda", "No", 12], ["", "No", 8]];
  assert.deepEqual(ver(con({ ...CONTEO, cond: [] }, filas)).tres, [3, 3, 3]);
  assert.deepEqual(ver(con({ ...CONTEO, cond: [], base: [{ id: "b1", v: "tema", vals: ["riego"] }] }, filas)).tres, [1, 1, 2]); // el tercero no dice su tema
});
test("suma: es el total, y a un dato que falta le corresponde entre su mínimo y su máximo", () => {
  const x = ver(con(SUMA, [["Riego", "Si", 10], ["Riego", "Si", 25], ["Poda", "No", ""]])); // 10 + 25, y el tercero entre 1 y 40
  assert.deepEqual(x.tres, [35, 36, 75]); assert.equal(x.c.conDato, 2); assert.equal(enCalculo(x).v, 35);
});
test("suma: quien quizá no entra a la base puede no aportar nada", () => {
  const x = ver(con({ ...SUMA, base: [{ id: "b1", v: "tema", vals: ["riego"] }] }, [["Riego", "Si", 10], ["", "Si", 20], ["Poda", "Si", 30]])); // el segundo aporta 0 o 20, el tercero no entra
  assert.deepEqual(x.tres, [10, 10, 30]);
});
test("suma: una pregunta que no correspondía no aporta ni deja un pendiente", () => {
  const salto = VARIABLES.map((v) => (v.id === "asisten" ? { ...v, si: { v: "acta", vals: ["si"] } } : v)), x = ver(con(SUMA, [["Riego", "Si", 10], ["Riego", "No", ""]], salto));
  assert.deepEqual(x.tres, [10, 10, 10]); assert.equal(x.c.pendientes, 0);
});
test("conteo y suma: la cifra se escribe entera, con sus miles, y dice su cuenta", () => {
  assert.deepEqual([cifraEnTexto(SUMA, 12450), cifraEnTexto(SUMA, 12450.5), cifraEnTexto(CONTEO, null)], ["12,450", "12,450.5", "Sin dato"]);
  const e = con(SUMA, []); assert.equal(metaEnTexto(conIndicador(e, "i_1"), SUMA), "1,500 personas o más"); assert.match(cuenta(conIndicador(e, "i_1")), /Asistentes/);
});
