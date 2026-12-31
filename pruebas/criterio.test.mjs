// Reglas de la app que se comprueban solas: un conteo por concepto, lo escrito a salvo al recargar y valores que salen de los tokens.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { cuantasPreguntas } from "../src/dominio/medicion/control.js";
import { estadoRegistro, ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_ASISTENCIAS } from "../src/ejemplo/asistencias.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { ESTUDIO_SATISFACCION } from "../src/ejemplo/satisfaccion.js";
import { ESTUDIO_TALLERES } from "../src/ejemplo/talleres.js";
import { abrirApp } from "./navegador.mjs";

test("cuántas preguntas tiene un estudio: el código automático, las notas y el consentimiento no son preguntas", () => {
  const e = { ...ESTUDIO_SATISFACCION, control: [] }; assert.equal(cuantasPreguntas(e), 6); // fecha, sede, motivo, satisfacción, minutos y volvería
  assert.equal(cuantasPreguntas({ ...e, control: [{ id: "n", clase: "nota", al: "inicio" }, { id: "c", clase: "consentimiento", al: "inicio" }] }), 6);
  assert.equal(cuantasPreguntas({ ...e, control: [{ id: "f", clase: "foto", al: "final" }] }), 7);
});

test("Inicio, Preguntas y Entregas dicen el mismo número de preguntas", async () => {
  for (const [ejemplo, e] of [["satisfaccion", ESTUDIO_SATISFACCION], ["talleres", ESTUDIO_TALLERES], ["asistencias", ESTUDIO_ASISTENCIAS], ["agua", ESTUDIO_EJEMPLO]]) {
    const n = cuantasPreguntas(e), vistas = {};
    for (const [hash, donde] of [["#inicio", ".camino"], ["#estandar-formulario", ".planilla__barra"], ["#entregas", "main"]]) {
      const a = await abrirApp({ ejemplo, hash }); vistas[hash] = Number(/(\d+) preguntas/.exec(a.texto(donde))?.[1]); a.w.close();
    }
    assert.deepEqual(vistas, { "#inicio": n, "#estandar-formulario": n, "#entregas": n }, ejemplo);
  }
});

test("un registro con datos por revisar no figura en el estándar, aunque ningún indicador los use", () => {
  const { registros } = ordenar(ESTUDIO_SATISFACCION), estados = registros.map(estadoRegistro); // 47 visitantes: a uno le falta la satisfacción y a otro, los minutos
  assert.equal(estados.filter((x) => x === "revisar").length, 2); assert.equal(estados.filter((x) => x === "estandar").length, 45);
});

test("Registros: un filtro con una sola posibilidad no se muestra", async () => {
  const uno = await abrirApp({ ejemplo: "satisfaccion", hash: "#base" }), l = [...uno.d.querySelectorAll(".barra select")].map((x) => x.getAttribute("aria-label")); uno.w.close();
  assert.ok(!l.includes("Medición") && !l.includes("Fuente"), l.join());
  const dos = await abrirApp({ ejemplo: "agua", hash: "#base" }); assert.ok(dos.d.querySelector('.barra select[aria-label="Medición"]')); dos.w.close();
});

test("estilos: el color, el tamaño de letra y el radio salen de los tokens", () => {
  const malas = [], hojas = new URL("../src/estilos/", import.meta.url);
  for (const f of readdirSync(hojas).filter((x) => x !== "tokens.css")) {
    const css = readFileSync(new URL(f, hojas), "utf8").replace(/\/\*[^]*?\*\//g, "").replace(/url\([^)]*\)/g, "");
    for (const m of css.matchAll(/#[0-9a-f]{3,8}(?=[;\s})])|rgba?\([^)]*\)|font-size: ?\d[\d.]*px/gi)) malas.push(`${f}: ${m[0]}`);
  }
  assert.deepEqual(malas.filter((x) => !/font-size: 16px/.test(x)), []); // 16 px con el dedo: con menos, el iPhone amplía la página
});
