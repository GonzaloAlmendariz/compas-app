// Numeración opcional de tablas y gráficos: títulos en orden, índices y la misma cuenta en la vista previa.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { escribirInforme, numerar } from "../src/datos/docx.js";
import { cambiosDesdeInforme, informe, registrarInforme } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const HOY = "2026-12-31", N = { ...E, informe: { ...E.informe, numerar: true } }, word = (e) => strFromU8(unzipSync(escribirInforme(informe(e, ordenar(e), HOY), HOY))["word/document.xml"]), veces = (t, x) => t.split(x).length - 1;
test("numeración: cada tabla con encabezado y cada gráfico llevan su título, y sin la opción nada cambia", () => {
  const t = word(N), base = word(E), titulos = veces(t, '<w:pStyle w:val="Descripcin"/>'); assert.doesNotMatch(base, /Descripcin|SEQ/);
  assert.equal(titulos, veces(base, "<w:tblHeader/>") + veces(base, "<c:chart ")); assert.equal(veces(t, "SEQ Tabla"), veces(base, "<w:tblHeader/>"));
  assert.equal(t.replace(/<w:p><w:pPr><w:pStyle w:val="Descripcin"\/>.*?<\/w:p>/g, "").length < t.length, true); assert.match(t, /TOC \\h \\z \\c "Tabla"/); assert.match(t, /TOC \\h \\z \\c "Gráfico"/);
  const anclas = [...t.matchAll(/w:anchor="(_TocN\d+)"/g)].map((x) => x[1]); assert.equal(anclas.length, titulos); assert.ok(anclas.every((x) => t.includes(`w:name="${x}"`)));
});
test("numeración: el título toma los encabezados, y el nombre del indicador solo en su página", () => {
  const h = (n, x) => `<w:p><w:pPr><w:pStyle w:val="Ttulo${n}"/></w:pPr><w:r><w:t>${x}</w:t></w:r></w:p>`, tabla = "<w:tbl><w:tblPr></w:tblPr><w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr></w:tr></w:tbl>";
  const { listas } = numerar(h(1, "Fuentes") + tabla + h(1, "A &amp; B") + h(2, "Grupo") + tabla + tabla + h(1, "Metodología") + h(2, "Fuentes de datos") + tabla, ["A & B"]);
  assert.deepEqual(listas.Tabla.map((x) => x[1]), ["Fuentes", "A &amp; B. Grupo", "A &amp; B. Grupo (2)", "Fuentes de datos"]);
});
test("numeración: se elige en la pantalla, la vista previa cuenta lo mismo y el informe hecho pasa a desactualizado", async () => {
  const a = await abrirApp({ hash: "#entregas-informes" }), espera = () => new Promise((r) => setTimeout(r, 300)); await espera(); assert.equal(a.d.querySelector(".impreso--numerado"), null);
  [...a.d.querySelectorAll("label")].find((x) => x.textContent.includes("Numerar tablas y gráficos")).querySelector("input").click(); await espera();
  const v = a.d.querySelector(".impreso--numerado"), t = word(N); assert.equal([...v.querySelectorAll(".impreso__tabla")].filter((x) => x.querySelector("thead")).length, veces(t, "SEQ Tabla")); assert.equal(v.querySelectorAll("figure").length, veces(t, "SEQ Gráfico"));
  const ns = [...v.querySelectorAll(".impreso__tabla[data-n]")].map((x) => x.dataset.n); assert.equal(ns.length, veces(t, "SEQ Tabla")); assert.deepEqual(ns, ns.map((_, i) => `Tabla ${i + 1}`)); assert.equal([...v.querySelectorAll("figure[data-n]")].at(-1).dataset.n, `Gráfico ${veces(t, "SEQ Gráfico")}`); a.w.close();
  const hecho = { ...E, informe: registrarInforme(E, "word", HOY) }; assert.deepEqual(cambiosDesdeInforme({ ...hecho, informe: { ...hecho.informe, numerar: true } }, "word"), ["las partes incluidas"]);
});
