// Varios archivos a la vez: se cargan juntos los que no dejan dudas y los demás dicen por qué.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { hojasDePlantilla } from "../src/datos/plantilla.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { alCargar, leerLote, motivosDelLote } from "../src/modulos/medicion/previa.js";
import { JSDOM } from "jsdom";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;

const csv = (nombre, l) => new File([l.map((f) => f.join(";")).join("\n")], nombre), cab = E.variables.filter((v) => v.clase !== "calculada").map((v) => v.nombre), fila = (c) => E.variables.filter((v) => v.clase !== "calculada").map((v) => (v.clase === "codigo" ? c : v.clase === "entero" ? v.maximo > 3 ? 3 : v.minimo : v.opciones[0].rotulo));
test("lote: carga juntos los que no dejan dudas, en orden, y explica los demás", async () => {
  const l = await leerLote(E, [csv("norte cierre.csv", [cab, fila("H-801"), fila("H-802")]), csv("sur cierre.csv", [cab, fila("H-803")]), csv("norte cierre.csv", [cab, fila("H-804")]), csv("malo.csv", [["a", "b"], ["1", "2"]]), new File(["x"], "viejo.xls")]);
  const m = motivosDelLote(E, l); assert.deepEqual(m.slice(0, 3), ["", "", "Ya hay una fuente con ese nombre"]); assert.match(m[3], /^Falta/); assert.match(m[4], /\.xls/);
  let y = E; for (const x of l.filter((_, k) => !m[k])) y = { ...y, ...alCargar(y, x.previa, "2026-12-31").cambio };
  assert.equal(y.fuentes.length, E.fuentes.length + 2); assert.ok(y.fuentes.slice(-2).every((f) => f.medicion === "cierre")); assert.equal(ordenar(y).registros.filter((r) => /^H-80/.test(r.codigo ?? "")).length, 3);
});
test("lote: dos plantillas devueltas llegan cada una a su fuente prevista", async () => {
  const pedidos = ["Norte", "Sur"].map((n) => ({ id: n, nombre: n, medicion: "cierre", responsable: "" })), e = { ...E, pedidos };
  const de = (p, c) => { const h = hojasDePlantilla(e, p), r = h.find((x) => x.nombre === "Registros"); const vars = r.filas[0].length; r.filas = [r.filas[0], fila(c).slice(0, vars)]; return new File([escribirXlsx(h)], `${p.nombre}.xlsx`); };
  const l = await leerLote(e, [de(pedidos[1], "H-901"), de(pedidos[0], "H-902")]); assert.deepEqual(l.map((x) => x.error), [undefined, undefined]);
  assert.deepEqual(l.map((x) => [x.previa.pedido, x.previa.medicion]), [["Sur", "cierre"], ["Norte", "cierre"]]);
});
