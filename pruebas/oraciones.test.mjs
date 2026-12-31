// Oraciones con cifras para los textos del equipo, comprobadas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { conTextos, informe } from "../src/dominio/medicion/informe.js";
import { distancia, extremos, mayorCambio, oracionesDe, oracionesDeFicha } from "../src/dominio/medicion/oraciones.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";

const v = (si, n, falta = 0) => ({ si, conDato: n, pendientes: falta, cifra: n ? (si / n) * 100 : null, minimo: (si / (n + falta)) * 100, maximo: ((si + falta) / (n + falta)) * 100 });
const m = (x = {}) => ({ indicador: "I", pct: true, varios: "hogares", unidad: "", baja: false, cambio: 1, meta: 80, metaTexto: "80 % o más", estadoMeta: "Alcanzada", mediciones: [{}, {}], primera: { id: "base" }, ultima: { id: "cierre", cifra: 85 }, pc: (n) => `${n.toFixed(1)} %`, base: (y, n) => `${y.si} de ${y.conDato} ${n}`, cruces: [], ...x });
const c = (...filas) => ({ nombre: "Región", filas: filas.map(([nombre, ...todos]) => ({ nombre, todos })) });

test("más alta y más baja: base de cada una, empates y categorías con pocos casos", () => {
  assert.equal(extremos(m(), c(["A", v(1, 10), v(9, 10)], ["B", v(1, 10), v(5, 10)], ["C", v(1, 10), v(7, 10)], ["D", v(0, 2), v(0, 2)])), 'En el cierre, por región, la cifra más alta es la de "A" (90.0 %, 9 de 10 hogares) y la más baja, la de "B" (50.0 %, 5 de 10 hogares). No entra 1 categoría con menos de 5 hogares con dato.');
  assert.equal(extremos(m(), c(["A", null, v(9, 10)], ["B", null, v(18, 20)], ["C", null, v(5, 10)])), 'En el cierre, por región, la cifra más alta es la de "A" y "B" (90.0 %) y la más baja, la de "C" (50.0 %, 5 de 10 hogares).');
  assert.equal(extremos(m(), c(["A", null, v(5, 10)], ["B", null, v(10, 20)])), "En el cierre, por región, las 2 categorías comparadas tienen la misma cifra: 50.0 %."); assert.equal(extremos(m(), c(["A", null, v(5, 10)], ["B", null, v(1, 2)])), "");
});
test("más alta y más baja: dice si los datos que faltan pueden cambiar el orden", () => {
  // A: 8 de 10. B: 7 de 10 y 5 por revisar, entre 46.7 y 80. C: 2 de 10. B no pasa a A, pero con 6 por revisar llega a 81.25
  assert.doesNotMatch(extremos(m(), c(["A", null, v(8, 10)], ["B", null, v(7, 10, 5)], ["C", null, v(2, 10)])), /podría cambiar/); assert.match(extremos(m(), c(["A", null, v(8, 10)], ["B", null, v(7, 10, 6)], ["C", null, v(2, 10)])), /el orden podría cambiar/);
});
test("mayor cambio y distancia a la meta", () => {
  assert.equal(mayorCambio(m(), c(["A", v(2, 10), v(9, 10)], ["B", v(5, 10), v(4, 10)], ["C", v(5, 10), v(6, 10)])), 'Entre la línea base y el cierre, por región, el mayor aumento es el de "A" (70.0 puntos porcentuales, de 20.0 % a 90.0 %) y el mayor descenso es el de "B" (10.0 puntos porcentuales, de 50.0 % a 40.0 %).');
  assert.match(mayorCambio(m(), c(["A", v(5, 10), v(5, 10)], ["B", v(4, 10), v(4, 10)])), /las 2 categorías comparadas no cambian\./); assert.equal(mayorCambio(m({ cambio: null }), c(["A", v(2, 10), v(9, 10)], ["B", v(5, 10), v(4, 10)])), "");
  assert.equal(distancia(m()), "En el cierre, la cifra supera en 5.0 puntos porcentuales la meta de 80 % o más."); assert.equal(distancia(m({ ultima: { id: "seguimiento2", cifra: 70.04 } })), "En el seguimiento 2, la cifra está a 10.0 puntos porcentuales de la meta de 80 % o más.");
  assert.equal(distancia(m({ baja: true, meta: 90, metaTexto: "90 % o menos" })), "En el cierre, la cifra está 5.0 puntos porcentuales por debajo de la meta de 90 % o menos."); assert.equal(distancia(m({ meta: 85 })), "En el cierre, la cifra es igual a la meta."); assert.equal(distancia(m({ meta: null })), "");
});
test("una oración en un texto se arma con los datos de hoy", () => {
  const M = informe(E, ordenar(E)), o = oracionesDe(M.indicadores[0]).find((x) => /baja por grupo/.test(x.nombre)), t = conTextos(M, { ...E, informe: { textos: { conclusiones: `{${o.nombre}}` } } }).textos.conclusiones; assert.equal(t, o.valor); assert.match(t, /88\.9/);
});
test("oraciones de la evaluación con ficha: región, criterio con menor puntaje y crítico más incumplido", () => {
  const f = (nombre, n, total, abiertas = 0) => ({ nombre, total, partes: [{ rotulo: "Alcanza", n, pct: (100 * n) / total }, { id: "incompleto", n: abiertas }] });
  const o = oracionesDeFicha({ general: f("Total", 9, 20), nombres: { region: "Distrito", tipo: "Tipo" }, regiones: [f("A", 6, 10), f("B", 3, 10, 2)], tipos: [f("X", 9, 20)], bajos: [{ criterio: { texto: "P" }, promedio: 10, base: 2 }, { criterio: { texto: "Q" }, promedio: 40.04, base: 9 }, { criterio: { texto: "R" }, promedio: 60, base: 9 }], criticos: [{ texto: "S", n: 1, base: 20 }, { texto: "T", n: 1, base: 5 }] });
  assert.deepEqual(o.map((x) => x.valor.replaceAll("\u00a0", " ")), ['En el resultado "Alcanza", por distrito, la cifra más alta es la de "A" (60.0 %, 6 de 10 evaluaciones) y la más baja, la de "B" (30.0 %, 3 de 10 evaluaciones).', 'El criterio con menor puntaje es "Q" (promedio de 40.0 de 100, 9 evaluaciones).', 'Los criterios críticos más incumplidos son "S" (1 de 20 evaluaciones) y "T" (1 de 5 evaluaciones).']);
});
