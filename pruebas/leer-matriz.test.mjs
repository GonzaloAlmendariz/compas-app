// Una matriz de indicadores ajena, leída como indicadores por definir. Las matrices son inventadas.
import assert from "node:assert/strict";
import { test } from "node:test";
import { hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { filasDeTexto, filasDeWord, leerMatriz } from "../src/datos/leer-matriz.js";
import { conMatriz } from "../src/dominio/medicion/editar.js";
import { faltaEn } from "../src/dominio/medicion/estandar.js";
import { estudioInicial } from "../src/ejemplo/estudio.js";

const breve = (x) => x.indicadores.map((i) => [i.nombre, i.tipo, i.meta, i.sentido ?? "sube"].join("|"));
test("matriz de indicadores: nombre, cuenta, meta y sentido", () => {
  const x = leerMatriz([[["MATRIZ DE INDICADORES", "", "", "", ""], ["Resultado", "N°", "Indicador", "Línea de base", "Meta 2027", "Medios de verificación"],
    ["R1. Agua segura", 1, "Porcentaje de hogares que tratan el agua que beben", 0.35, 0.8, "Encuesta"], ["", 2, "% de hogares con diarrea en niños", "12%", "Menos de 5 %", "Encuesta"], ["R2", 3, "Promedio de litros por persona al día", 9, "Al menos 20 litros", ""],
    ["", 4, "Número de hogares capacitados", 0, 500, "Listas"], ["", 5, "Ingreso por hectárea", "", "Incremento de 20 %", ""], ["", 6, "Hogares con huerto", "", "60 a 70%", ""], ["", "", "", "", "", ""]]]);
  assert.deepEqual(breve(x), ["Porcentaje de hogares que tratan el agua que beben|porcentaje|80|sube", "% de hogares con diarrea en niños|porcentaje|5|baja", "Promedio de litros por persona al día|promedio|20|sube", "Número de hogares capacitados|porcentaje||sube", "Ingreso por hectárea|razon||sube", "Hogares con huerto|porcentaje||sube"]);
  assert.equal(x.indicadores[0].definicion, "Línea base: 35 %. Fuente: Encuesta."); assert.equal(x.indicadores[4].definicion, "Meta: Incremento de 20 %.");
  assert.match(x.indicadores[3].avisos.join(), /Pide un número.*La meta es una cantidad/); assert.match(x.indicadores[4].avisos[0], /es un cambio/); assert.match(x.indicadores[5].avisos[0], /No dice qué cuenta/);
});
test("matriz de indicadores: metas por año, varios en una celda, repetidos y texto pegado", () => {
  const x = leerMatriz([[["Objetivo", "Indicadores", "Metas", "", ""], ["", "", "Año 1", "Año 2", "Final"], ["A", "Porcentaje de escuelas con agua", "20", "40", "90"], ["B", "Porcentaje de escuelas con agua", "", "", "50"]]]); assert.deepEqual(breve(x), ["Porcentaje de escuelas con agua|porcentaje|90|sube"]); assert.deepEqual([x.varias, x.omitidas.length], ["Final", 1]);
  const p = leerMatriz([filasDeTexto('Nivel\tIndicador\tMeta\nPropósito\t"1.1 Porcentaje de ""productores"" que riegan\n1.2 Promedio de cosechas al año"\t"70%\n2"\nFin\tTasa de asistencia\t95')]); assert.deepEqual(breve(p), ['Porcentaje de "productores" que riegan|porcentaje|70|sube', "Promedio de cosechas al año|promedio|2|sube", "Tasa de asistencia|porcentaje|95|sube"]);
  assert.equal(leerMatriz([[["Nombre", "Edad"], ["Ana", 3]]]), null);
  assert.deepEqual(breve(leerMatriz([[["Indicadores"], ["Porcentaje de hogares con luz"]]])), ["Porcentaje de hogares con luz|porcentaje||sube"]);
});
test("matriz de indicadores: entran al estudio por definir, dejan el lugar del vacío y pasan por la ficha en Excel", () => {
  const m = leerMatriz(filasDeWord([{ t: "Matriz" }, { tabla: [["Indicador", "Meta", "Fórmula"], ["Porcentaje de productores que riegan", "80%", "Productores que riegan / total"], ["Porcentaje de productores con deuda", "< 10%", ""]].map((f) => f.map((t) => [{ t }])) }])), x = { ...estudioInicial("s"), ...conMatriz(estudioInicial("s"), m.indicadores) };
  assert.deepEqual([x.uno, x.varios, x.indicadores.length], ["productor", "productores", 2]); assert.deepEqual(x.indicadores.map((i) => [i.meta, i.sentido, i.origen]), [[80, undefined, "Financiador"], [10, "baja", "Financiador"]]); assert.equal(new Set(x.indicadores.map((i) => i.id)).size, 2);
  assert.equal(x.indicadores[0].definicion, "Productores que riegan / total."); assert.match(faltaEn(x, x.indicadores[0]), /Falta una variable/);
  assert.equal(hojasDeFicha(x).find((h) => h.nombre === "indicadores").filas[1].at(-1), "Productores que riegan / total.");
  const otra = conMatriz({ ...x, uno: "hogar" }, m.indicadores); assert.deepEqual([otra.uno, otra.indicadores.length], [undefined, 4]); // un estudio ya empezado conserva el nombre de su registro
});
test("matriz de indicadores: metas escritas de muchas formas", () => {
  const de = (meta, nombre = "Porcentaje de hogares con agua") => { const [i] = leerMatriz([[["Indicador", "Meta"], [nombre, meta]]]).indicadores; return i.meta === null ? null : `${i.meta} ${i.sentido ?? "sube"}`; };
  for (const [t, r] of [["No menos de 75%", "75 sube"], ["No más del 10 %", "10 baja"], ["Reducir del 30% al 10%", "10 baja"], ["Incrementar de 20% a 50%", "50 sube"], ["80% (LB: 35%)", "80 sube"], ["2027: 80%", "80 sube"], ["75,5 %", "75.5 sube"], [1, "100 sube"], [0.055, "5.5 sube"], ["+15%", null], ["1,200", null], ["3 de cada 5", null], ["80-90%", null], ["0,8", null], ["por definir", null], [250, null]]) assert.equal(de(t), r, String(t));
  assert.equal(de("", "Al 2027, al menos el 80 % de los hogares trata el agua"), "80 sube"); assert.equal(de("", "500 hogares capacitados"), null); assert.equal(de(1200, "Promedio de ingreso mensual"), "1200 sube");
});
