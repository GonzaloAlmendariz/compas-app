// Letra de los informes: pasa a los textos, a los gráficos y a las láminas, y nunca al contenido.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { familiaDe, letraDe } from "../src/datos/aspecto.js";
import { escribirInforme } from "../src/datos/docx.js";
import { escribirPresentacion } from "../src/datos/pptx.js";
import { cambiosDesdeInforme, informe, registrarInforme } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", con = (letra) => ({ ...structuredClone(ESTUDIO_EJEMPLO), informe: { textos: { resumen: 'El manual pide ="Arial" en los textos' }, aspecto: { letra } } }), partes = (b) => Object.entries(unzipSync(b)).filter(([k]) => k.endsWith(".xml")).map(([k, v]) => [k, strFromU8(v)]);
test("letra: solo las de la lista, y Arial si no se elige", () => { assert.equal(letraDe({}), "Arial"); assert.equal(letraDe({ letra: '"><x' }), "Arial"); assert.equal(letraDe({ letra: "Georgia" }), "Georgia"); assert.match(familiaDe({ letra: "Times New Roman" }), /^"Times New Roman", serif$/); });
test("letra: el Word y la presentación la llevan en todas sus partes", () => {
  for (const escribir of [escribirInforme, escribirPresentacion]) {
    const de = (l) => { const e = con(l); return partes(escribir(informe(e, ordenar(e), HOY), HOY)); }, a = de(undefined), g = de("Georgia"), usa = (l, x) => l.filter(([, t]) => new RegExp(`(typeface|w:\\w+)="${x}"`).test(t)).map(([k]) => k);
    assert.deepEqual(usa(g, "Georgia"), usa(a, "Arial")); assert.deepEqual(usa(g, "Arial"), []); assert.ok(usa(g, "Georgia").some((k) => /chart/.test(k)));
  }
  const e = con("Georgia"); assert.match(partes(escribirInforme(informe(e, ordenar(e), HOY), HOY)).find(([k]) => k === "word/document.xml")[1], /pide =(&quot;|")Arial(&quot;|") en los textos/); // lo que escribió el equipo no cambia
});
test("letra: cambiarla deja el informe por actualizar", () => { const e = con(); e.informe = registrarInforme(e, "word", HOY); assert.deepEqual(cambiosDesdeInforme(e, "word"), []); e.informe = { ...e.informe, aspecto: { letra: "Calibri" } }; assert.deepEqual(cambiosDesdeInforme(e, "word"), ["la identidad de la institución"]); });
test("pantalla: la vista previa usa la letra elegida", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }), s = [...a.d.querySelectorAll("select")].find((x) => [...x.options].some((o) => o.textContent === "Cambria")); s.value = "Cambria"; s.dispatchEvent(new a.w.Event("change", { bubbles: true })); await a.espera(300);
  assert.match(a.d.querySelector(".impreso").getAttribute("style"), /--i-letra: "Cambria"/); assert.deepEqual(a.errores, []); a.w.close();
});
