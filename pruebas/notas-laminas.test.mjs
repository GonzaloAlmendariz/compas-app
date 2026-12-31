// Notas para quien presenta: cuenta y límites de la cifra, sin cambiar lo que se ve en la lámina.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { archivoDe, escribirPresentacion, laminasDe } from "../src/datos/pptx.js";
import { informe } from "../src/dominio/medicion/informe.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";

const HOY = "2026-12-31", M = informe(E, ordenar(E), HOY);
test("notas de las láminas: cada una con la cuenta y los límites de su indicador", () => {
  const L = laminasDe(M, HOY), z = unzipSync(escribirPresentacion(M, HOY)), texto = (n) => strFromU8(z[n]), con = L.map((l, i) => [l, i + 1]).filter(([l]) => l.notas); assert.ok(con.length > M.indicadores.length); assert.equal(L[0].notas, undefined);
  for (const m of M.indicadores) { const suyas = con.filter(([l]) => l.notas[0] === `${m.indicador}: ${m.cuenta}` && l.notas[1] === m.oraciones[0]); assert.ok(suyas.length, m.indicador); for (const x of m.limites) assert.ok(suyas.at(-1)[0].notas.includes(x)); }
  assert.equal(Object.keys(z).filter((n) => /notesSlides\/notesSlide\d+\.xml$/.test(n)).length, con.length); for (const [, n] of con) { assert.match(texto(`ppt/slides/_rels/slide${n}.xml.rels`), new RegExp(`notesSlide${n}\\.xml`)); assert.match(texto(`ppt/notesSlides/_rels/notesSlide${n}.xml.rels`), new RegExp(`slides/slide${n}\\.xml`)); }
  assert.match(texto("ppt/presentation.xml"), /<\/p:sldMasterIdLst><p:notesMasterIdLst>.*<\/p:notesMasterIdLst><p:sldIdLst>/);
});
test("notas de las láminas: sin notas no se añade ninguna parte", () => {
  const z = unzipSync(archivoDe(laminasDe(M, HOY).slice(0, 1), M)); assert.ok(!Object.keys(z).some((n) => /notes|theme2/.test(n))); assert.doesNotMatch(strFromU8(z["ppt/presentation.xml"]), /notesMaster/);
});
test("notas de las láminas de la evaluación con ficha: la regla del resultado, sin códigos de personas", async () => {
  const { abrirApp } = await import("./navegador.mjs"), a = await abrirApp({ hash: "#informes" }); await a.pulsar("Presentación"); await a.pulsar("Descargar presentación"); const f = a.descargas.at(-1), z = unzipSync(new Uint8Array(await new Promise((ok) => { const r = new a.w.FileReader(); r.onload = () => ok(r.result); r.readAsArrayBuffer(f); })));
  const notas = Object.keys(z).filter((n) => /notesSlides\/notesSlide\d+\.xml$/.test(n)).map((n) => strFromU8(z[n])); assert.ok(notas.length >= 4); assert.match(notas.join(""), /Un criterio crítico incumplido define el resultado/); a.w.close();
});
