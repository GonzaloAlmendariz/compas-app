import assert from "node:assert/strict";
import { test } from "node:test";
import { calcular, comparar, cruzar } from "../src/dominio/medicion/indicador.js";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { mapa, ordenarMapa } from "../src/dominio/medicion/panorama.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

test("panorama: cada celda es la misma cifra que en Resultados y en Comparación", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO), o = ordenar(e);
  for (const id of ["grupo", "h_region", "h_integrantes"]) {
    const M = mapa(e, o, id, "cierre"), C = mapa(e, o, id, "cierre", "base");
    e.indicadores.forEach((i, k) => {
      const w = conIndicador(e, i.id), suyo = new Map(cruzar(w, o, "cierre", id).map((c) => [c.nombre, c.cifra])), par = new Map(comparar(w, o, "base", "cierre", id).grupos.map((g) => [g.nombre, g.cambio?.valor ?? null]));
      for (const f of M.filas) assert.equal(f.celdas[k]?.valor ?? null, suyo.get(f.nombre) ?? null); for (const f of C.filas) assert.equal(f.celdas[k]?.valor ?? null, par.get(f.nombre) ?? null);
      assert.equal(M.columnas[k].total.valor, calcular(w, o, "cierre").cifra);
    });
  }
});
test("panorama: el tono va de la cifra más baja a la más alta y deja fuera las categorías con pocos casos", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO), f = e.fuentes.at(-1); let vistas = 0; // el cierre tres veces, con otros códigos, para que las regiones tengan casos suficientes
  f.filas = [0, 1, 2].flatMap((k) => f.filas.map((x) => ({ ...x, h_codigo: x.h_codigo.replace("H-0", `H-${k}`) }))); const o = ordenar(e);
  for (const id of ["grupo", "h_region", "h_integrantes"]) for (const m of ["base", "cierre"]) { const M = mapa(e, o, id, m); M.columnas.forEach((_, k) => {
    const l = M.filas.filter((f) => f.nombre !== null).map((f) => f.celdas[k]).filter((x) => x && x.valor !== null), van = l.filter((x) => x.c.conDato >= 5); for (const x of l) if (x.c.conDato < 5) assert.deepEqual([x.pocos, x.tono], [true, null]);
    if (van.length < 3 || new Set(van.map((x) => x.valor)).size < 2) { assert.ok(van.every((x) => x.tono === null)); return; }
    vistas++; const v = van.map((x) => x.valor); assert.equal(van.find((x) => x.valor === Math.min(...v)).tono, 0); assert.equal(van.find((x) => x.valor === Math.max(...v)).tono, 1); }); }
  assert.ok(vistas > 0, "ningún cruce tiene tres categorías con casos suficientes");
});
test("panorama: al ordenar, lo que tiene pocos casos o no tiene dato va al final", () => {
  const c = (valor, pocos = false) => ({ valor, pocos }), F = [["A", c(10)], ["B", c(90, true)], ["C", null], ["D", c(50)], [null, c(99)]].map(([nombre, x]) => ({ nombre, celdas: [x] })), de = (s) => ordenarMapa(F, 0, s).map((f) => f.nombre);
  assert.deepEqual(de(-1), ["D", "A", "B", "C", null]); assert.deepEqual(de(1), ["A", "D", "B", "C", null]);
});
test("panorama: una celda abre su indicador con ese cruce", async () => {
  const a = await abrirApp({ hash: "#indicador-panorama" }); assert.match(a.texto("h2"), /Indicadores por región, cierre/);
  await a.pulsar("Tamaño del hogar"); await a.pulsar("Línea base", a.d.querySelector(".bloque")); a.d.querySelectorAll(".tabla--mapa tbody tr:first-child .mapa__celda")[3].click(); await a.espera(40);
  assert.equal(a.w.location.hash, "#indicador-base"); assert.match(a.texto(".cifra"), /litros/); assert.match(a.texto("main"), /Tamaño del hogar/); assert.deepEqual(a.errores, []); a.w.close();
});
