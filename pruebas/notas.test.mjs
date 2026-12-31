// Notas junto a un indicador.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cambiosDesdeEntrega, expediente, registrarEntrega } from "../src/dominio/medicion/entregas.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { faltaEnNota, guardarNota, notasDe, quitarNota } from "../src/dominio/medicion/notas.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { hallazgos } from "../src/dominio/medicion/personales.js";
import { unirCopia } from "../src/dominio/medicion/unir.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";

const nota = { indicador: "i_trata", medicion: "cierre", relacion: "contradice", texto: "Varios hogares hierven solo cuando hay visita. Lo dijo la señora Marta Quispe", fuente: "Grupo focal con 8 personas", autor: "Ana Prueba", fecha: "2026-12-31" };
test("notas: lleva fuente, no cambia la cifra y sale en el expediente sin datos personales", () => {
  let e = { ...structuredClone(ESTUDIO_EJEMPLO), semilla: "s" }; assert.equal(faltaEnNota({ ...nota, fuente: " " }), "Falta la fuente de la nota");
  const antes = calcular(e, ordenar(e), "cierre"); e.entrega = registrarEntrega(e, "2026-12-31"); assert.deepEqual(cambiosDesdeEntrega(e), []);
  e = { ...e, ...guardarNota(e, nota) }; const o = ordenar(e); assert.deepEqual(calcular(e, o, "cierre"), antes); assert.deepEqual(cambiosDesdeEntrega(e), ["las notas"]);
  assert.ok(hallazgos(e, o).some((x) => x.texto === "Marta Quispe" && x.lugares.includes("Nota de un indicador")));
  const h = expediente(e, o, { semilla: "s" }).find((x) => x.nombre === "notas"); assert.equal(h.filas.length, 2); assert.equal(h.filas[1][2], "Contradice la cifra"); assert.ok(!/Marta|Quispe/.test(h.filas[1][3])); assert.match(h.filas[1][3], /hierven solo cuando/);
  e = { ...e, ...guardarNota(e, { ...e.notas[0], relacion: "explica" }) }; assert.equal(e.notas.length, 1); assert.equal(notasDe(e, "i_trata", "cierre")[0].relacion, "explica"); assert.equal(notasDe(e, "i_trata", "base").length, 0);
  assert.equal(quitarNota(e, e.notas[0].id).notas.length, 0);
});
test("notas: al unir copias entran las que faltan y no se duplican", () => {
  const e = { ...structuredClone(ESTUDIO_EJEMPLO), semilla: "s" }, a = { ...e, ...guardarNota(e, nota) }, b = { ...e, ...guardarNota(e, { ...nota, texto: "Otra" }) };
  const u = unirCopia(a, b); assert.equal(u.resumen.notas, 1); assert.deepEqual(u.cambio.notas.map((n) => n.id), ["nota", "nota_2"]); assert.equal(unirCopia(a, a).resumen.notas, 0);
});
