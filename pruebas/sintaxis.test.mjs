// Sintaxis para SPSS y R: las condiciones se comparan con las escritas a mano, y donde hay PSPP o R instalados se ejecutan de verdad.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { unzipSync } from "fflate";
import { escribirSav } from "../src/datos/sav.js";
import { escribirR, escribirSps } from "../src/datos/sintaxis.js";
import { baseEstadistica } from "../src/dominio/medicion/base-estadistica.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { calculoEn } from "../src/dominio/medicion/sintaxis.js";
import { ESTUDIO_EJEMPLO, ESTUDIO_EJEMPLO as E, estudioVacio } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

/** Cuatro casos con una cuenta que se puede seguir a mano, y un indicador de cada tipo */
function estudio() {
  const e = estudioVacio("prueba"), si = (v, vals, id = v) => ({ id, v, vals }); e.semilla = "s";
  e.variables = [e.variables[0], { id: "uso", nombre: "Usos", pregunta: "Usos", clase: "multiple", opciones: [{ valor: "riego", rotulo: "Riego" }, { valor: "casa", rotulo: "Casa" }] }, { id: "agua", nombre: "Agua", pregunta: "Agua", clase: "opciones", opciones: [{ valor: "no", rotulo: "No" }, { valor: "si", rotulo: "Sí" }] },
    { id: "litros", nombre: "Litros", pregunta: "Litros", clase: "entero", si: si("agua", ["si"]) }, { id: "if", nombre: "Personas", pregunta: "Personas", clase: "entero" }, { id: "por_persona", nombre: "Litros por persona", clase: "calculada", op: "div", a: "litros", b: "if" }];
  const I = (id, x) => ({ ...e.indicadores[0], id, nombre: id, cond: [], base: [], num: null, den: null, une: "todas", ...x });
  e.indicadores = [I("riegan", { tipo: "porcentaje", cond: [si("uso", ["riego", "casa"])] }), I("dos", { tipo: "porcentaje", une: "minimo", cuantas: 2, cond: [si("uso", ["riego"], "c1"), si("uso", ["casa"], "c2"), si("agua", ["si"], "c3")] }), I("media", { tipo: "promedio", num: "por_persona" }), I("cociente", { tipo: "razon", num: "litros", den: "if" })];
  const cols = { codigo: "c", uso: "u", agua: "a", litros: "l", if: "g" };
  e.fuentes = [{ id: "f", nombre: "Lista", tipo: "carga", medicion: "base", cargada: "2026-05-04", preguntas: Object.fromEntries(Object.keys(cols).map((k) => [k, "igual"])), sinOpciones: {}, columnas: cols, filas: [
    { codigo: "01", uso: "Riego; Casa", agua: "Sí", litros: "20", if: "2" }, { codigo: "02", uso: "Casa", agua: "No", litros: "", if: "5" }, { codigo: "03", uso: "", agua: "Sí", litros: "40", if: "8" }, { codigo: "04", uso: "Riego", agua: "Sí", litros: "", if: "3" }] }];
  return e;
}
test("sintaxis: cada condición sale con sus saltos, sus códigos y sus columnas", () => {
  const e = estudio(), o = ordenar(e), [r, d, m, c] = calculoEn(e, o, "spss").indicadores, R = calculoEn(e, o, "r").indicadores;
  assert.equal(r.suma, "(uso_riego = 1) OR (uso_casa = 1)"); assert.deepEqual(d.cond, ["uso_riego = 1", "uso_casa = 1", "ANY(agua, 2)"]);
  assert.equal(m.base, "ANY(agua, 2)"); assert.equal(m.num, "(litros / v_if)"); assert.deepEqual([c.num, c.den], ["litros", "v_if"]); /* "if" es una palabra de R */ assert.equal(R[2].num, "(cociente(litros, v_if))"); assert.equal(R[2].base, "es(agua, c(2))");
  // A mano: 3 de 3 con dato usan el agua; dos o más usos en el 01 y en el 04, y el 03 no se sabe; (10 + 5) / 2; (20 + 40) / (2 + 8)
  assert.deepEqual([r, d, m, c].map((x) => Number(x.mediciones[0].cifra.toFixed(4))), [100, 66.6667, 7.5, 6]);
});
test("sintaxis: una mediana se pide como mediana y las demás como promedio", () => {
  const e = estudio(); e.indicadores[2].mediana = true; const o = ordenar(e), s = escribirSps(e, o), r = escribirR(e, o);
  assert.equal(s.match(/MEDIAN\(calculo3\)/g).length, 1); assert.equal(s.match(/MEAN\(/g).length, 2); assert.match(r, /NULL, 1, median, c\("1"/); assert.equal(r.match(/, median, c\(/g).length, 1);
});
test("sintaxis de SPSS: líneas de menos de 256 caracteres y ninguna vacía dentro de una orden", () => {
  const e = structuredClone(ESTUDIO_EJEMPLO); e.semilla = "s"; e.indicadores[0].nombre = `Hogares d'agua ${"muy largo ".repeat(30)}`; const t = escribirSps(e, ordenar(e)); assert.ok(t.startsWith("\ufeff"));
  assert.ok(t.split("\n").every((l) => l.length < 256)); assert.ok(t.split("\n\n").filter((p) => p.trim()).every((p) => p.trimEnd().endsWith("."))); assert.match(t, /TITLE 'Hogares d''agua [^']*'\./);
});
test("sintaxis de SPSS: lo que calcula no reemplaza una pregunta con el mismo nombre", () => {
  const e = estudio(), t = (id) => { e.variables[4].id = id; e.variables[5].b = id; e.indicadores[3].den = id; return escribirSps(e, ordenar(e)); }; assert.match(t("if"), /COMPUTE calculo1 = /); assert.match(t("calculo1"), /COMPUTE calculo_1 = /);
});
test("sintaxis de SPSS: una línea partida no empieza con un signo de cuenta", () => {
  let largas = 0; for (let n = 12; n < 25; n++) for (const tope of [10, 100, 1000]) { const id = `g${"x".repeat(n)}`, e = JSON.parse(JSON.stringify(estudio()).replaceAll('"if"', `"${id}"`)); e.indicadores[0].base = [1, 2, 3].map((k) => ({ id: `b${k}`, v: id, op: "<=", n: k === 3 ? tope : 10 })); largas += /\n {4}/.test(escribirSps(e, ordenar(e))); assert.doesNotMatch(escribirSps(e, ordenar(e)), /\n +[*+/-] /); }
  assert.ok(largas > 10);
});
test("sintaxis: sin cifra en ninguna medición, el indicador no entra", () => { const e = estudio(); e.fuentes = []; assert.equal(calculoEn(e, ordenar(e), "r").indicadores.length, 0); });
const hay = (p) => spawnSync(p, ["--version"]).status === 0;
for (const [programa, archivo, escribir] of [["pspp", "indicadores.sps", escribirSps], ["Rscript", "indicadores.R", escribirR]]) test(`${programa}: al ejecutarla, la diferencia con Compás es cero`, { skip: !hay(programa) && `${programa} no está instalado` }, () => {
  for (const [e, filas] of [[estudio(), 4], [{ ...ESTUDIO_EJEMPLO, semilla: "s" }, 8]]) {
    const o = ordenar(e), en = mkdtempSync(join(tmpdir(), "sintaxis-")); writeFileSync(join(en, "base.sav"), escribirSav(baseEstadistica(e, o))); writeFileSync(join(en, archivo), escribir(e, o));
    const t = execFileSync(programa, [archivo], { cwd: en, encoding: "utf8", env: { ...process.env, COLUMNS: "200" }, stdio: ["ignore", "pipe", "ignore"] }); rmSync(en, { recursive: true });
    const l = t.split("\n").filter((x) => (programa === "pspp" ? /^\|\s+\d/ : /\s0$/).test(x)); assert.equal(l.length >= filas, true, t); if (programa === "pspp") assert.ok(l.every((x) => /\|\s+\.0000\|$/.test(x)), t); assert.doesNotMatch(t, /error|warning/i);
  }
});
test("pantalla: la sintaxis se descarga con su base", async () => {
  const a = await abrirApp({ hash: "#entregas" }); await a.pulsar("Descargar sintaxis"); const b = a.descargas.at(-1); assert.match(b.nombre, /^sintaxis-.*\.zip$/); assert.deepEqual(a.errores, []);
  assert.deepEqual(Object.keys(unzipSync(new Uint8Array(await b.arrayBuffer()))), ["base.sav", "indicadores.sps", "indicadores.R"]); a.w.close();
});
test("sintaxis: un indicador que usa una cuenta desconocida se deja fuera y los archivos lo dicen", () => {
  const n = E.variables.find((v) => v.clase === "entero").id, e = { ...E, variables: [...E.variables, { id: "escala", clase: "calculada", nombre: "Escala", pregunta: "", op: "total", suman: [n], a: n, b: n, unidad: "" }], indicadores: [E.indicadores[0], { ...E.indicadores[0], id: "i_escala", nombre: "Escala alta", cond: [{ id: "c1", v: "escala", op: ">=", n: 1 }], base: [] }] }, o = ordenar(e);
  for (const t of [escribirSps(e, o), escribirR(e, o)]) { assert.match(t.replace(/\n[# ]*/g, " "), /No se calculan aquí, porque cuentan sin repetir o usan escalas, totales o fechas: Escala alta\./); assert.equal(t.match(/Indicador: /g).length, 1); }
  assert.doesNotMatch(escribirR(E, ordenar(E)), /No se calculan/);
});
