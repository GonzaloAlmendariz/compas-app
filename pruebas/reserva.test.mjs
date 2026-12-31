// Lo que sale del estudio no debe permitir saber qué caso es cada uno.
import assert from "node:assert/strict";
import { test } from "node:test";
import { esDelEstudio, expediente, sello } from "../src/dominio/medicion/entregas.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { hojasDePlantilla } from "../src/datos/plantilla.js";

test("expediente sin códigos: las filas de la base no siguen el orden del archivo original", () => {
  const o = ordenar(E), base = (x) => expediente(E, o, { semilla: "abc", ...x }).find((h) => h.nombre === "base").filas.slice(1), sin = base({ sinCodigos: true }), con = base({ sinCodigos: false });
  assert.equal(sin.length, o.registros.length); assert.deepEqual(con.map((f) => f[0]), o.registros.map((r) => r.codigo ?? ""));
  for (const m of new Set(sin.map((f) => f[1]))) { const l = sin.filter((f) => f[1] === m).map((f) => f[0]); assert.deepEqual(l, l.toSorted()); }
  // cada fórmula lee su propia fila
  sin.forEach((f, k) => f.filter((c) => c?.f).forEach((c) => { for (const [, n] of c.f.matchAll(/\$[A-Z]+(\d+)/g)) assert.equal(Number(n), k + 2); }));
});
test("plantilla: no lleva la semilla con que se asignan los números de caso", () => {
  const e = { ...E, semilla: "semilla-secreta" }; assert.doesNotMatch(JSON.stringify(hojasDePlantilla(e, { id: "p", nombre: "Red", medicion: "base", responsable: "" })), /secreta/); assert.doesNotMatch(sello(e), /secreta/); assert.notEqual(sello(e), sello(E));
  assert.equal(esDelEstudio(e, sello(e)), true); assert.equal(esDelEstudio(e, "semilla-secreta"), true); assert.equal(esDelEstudio(e, sello(E)), false);
});
