import assert from "node:assert/strict";
import { test } from "node:test";
import { conIndicador, cuenta, tipoDe, conTipo } from "../src/dominio/medicion/estandar.js";
import { expediente } from "../src/dominio/medicion/entregas.js";
import { alcance, calcular, deMedicion, efectoFuentes, efectos } from "../src/dominio/medicion/indicador.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";

const numero = { id: "ingreso", clase: "entero", nombre: "Ingreso", pregunta: "¿Cuánto gana?", ayuda: "", minimo: 0, maximo: 100, unidad: "soles", tramos: [0] };
const i = { id: "i_1", nombre: "Ingreso mediano", origen: "Equipo técnico", tipo: "promedio", mediana: true, meta: null, une: "todas", cond: [], base: [], num: "ingreso", den: null };
/** Un estudio con una fuente de cierre por cada lista de valores. */
const con = (...listas) => { const b = estudioVacio(), id = b.variables[0].id; return { ...b, variables: [{ ...b.variables[0], prefijo: "H" }, numero], indicadores: [i], fuentes: listas.map((l, k) => ({ id: `f${k}`, nombre: `Hoja ${k + 1}`, archivo: "x.csv", medicion: "cierre", columnas: { [id]: "codigo", ingreso: "ingreso" }, preguntas: { [id]: "igual", ingreso: "igual" }, sinOpciones: {}, cargada: "2026-01-01", filas: l.map((v, n) => ({ [id]: `H-${k}${String(n).padStart(2, "0")}`, ingreso: v })) })) }; };
const ver = (e) => { const w = conIndicador(e, "i_1"), o = ordenar(w); return [w, o, calcular(w, o, "cierre")]; };
test("mediana: valor del medio, y con los datos que faltan en su mínimo y en su máximo", () => {
  assert.equal(ver(con([10, 90, 30]))[2].cifra, 30); assert.equal(ver(con([10, 90, 30, 40]))[2].cifra, 35);
  const [w, , c] = ver(con([10, 90, 30, "mucho"])); assert.deepEqual([c.cifra, c.minimo, c.maximo, c.conDato, c.pendientes], [30, 20, 60, 3, 1]); // 0 10 30 90 da 20; 10 30 90 100 da 60
  assert.match(cuenta(w), /^Mediana de/); assert.equal(tipoDe(i), "mediana"); assert.deepEqual(conTipo(i, "porcentaje").mediana, undefined); assert.equal(ver(con([]))[2].cifra, null);
});
test("mediana: el efecto de cada fuente es el de volver a calcular sin ella", () => {
  const [w, o] = ver(con([10, 20, 30], [80, 90])), l = efectoFuentes(w, o, "cierre"), de = (n) => l.find((x) => x.fuente.nombre === n); // todas: 10 20 30 80 90
  assert.deepEqual([de("Hoja 2").sin.cifra, de("Hoja 2").propia.cifra, de("Hoja 1").sin.cifra], [20, 85, 85]); assert.equal(de("Hoja 2").mueve, 10);
});
test("mediana: el efecto de una decisión coincide con decidir otra cosa, en listas al azar", () => {
  let s = 7; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let k = 0; k < 60; k++) {
    const e = con(Array.from({ length: 3 + Math.floor(r() * 8) }, () => Math.floor(r() * 12) * 8), ["cien", ...Array.from({ length: Math.floor(r() * 4) }, () => Math.floor(r() * 100))]), clave = revision(e, ordenar(e)).pendientes[0].clave, decide = (valor) => ({ ...e, valores: { ...e.valores, [clave]: { valor, autor: "A", fecha: "2026-01-02", motivo: "x" } } });
    const [w, o, c] = ver(decide(50)), [x] = efectos(w, o, "cierre"), cifras = [0, 100].map((v) => ver(decide(v))[2].cifra); assert.deepEqual([x.minimo, x.maximo], [Math.min(...cifras), Math.max(...cifras)]); assert.ok(c.cifra >= x.minimo && c.cifra <= x.maximo);
    const [w2, o2, c2] = ver(e); assert.deepEqual([c2.minimo, c2.maximo], cifras.toSorted((a, b) => a - b)); assert.ok(alcance(w2, o2, revision(w2, o2).pendientes, []));
    const otra = { ...w, fuentes: [w.fuentes[0]] }, sin = efectoFuentes(w, o, "cierre").find((y) => y.fuente.id === "f1").sin, solo = calcular(otra, ordenar(otra), "cierre"); assert.deepEqual([sin.cifra, sin.minimo, sin.maximo], [solo.cifra, solo.minimo, solo.maximo]);
  }
});
test("mediana: el libro la calcula con una fórmula y la ficha en Excel la conserva", () => {
  const e = { ...ESTUDIO_EJEMPLO, indicadores: [{ ...i, num: ESTUDIO_EJEMPLO.variables.find((v) => v.clase === "calculada").id }] }, w = conIndicador(e, "i_1"), o = ordenar(w), hoja = expediente(w, o).find((h) => h.nombre === "calculo"), fila = hoja.filas.find((f) => /^Cifra, mediana/.test(f[0]));
  assert.ok(fila.slice(1).some((x) => x.matriz && /MEDIAN\(IF\(/.test(x.f))); assert.equal(fila.at(-1).v, calcular(w, o, "cierre").cifra); assert.ok(deMedicion(o, "cierre").length);
  const v = fichaDesdeHojas(hojasDeFicha(e)).indicadores[0]; assert.equal(v.mediana, true); assert.equal(v.tipo, "promedio");
});
