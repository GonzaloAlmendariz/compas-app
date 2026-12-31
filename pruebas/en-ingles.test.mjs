// Formularios que llegan con su versión en inglés, o solo en inglés. Con un estudio inventado.
import assert from "node:assert/strict";
import { test } from "node:test";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { avance, enIdioma, retirarIdioma } from "../src/dominio/medicion/idiomas.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioInicial } from "../src/ejemplo/estudio.js";

const hojas = (cols, textos, ajustes) => [{ nombre: "survey", filas: [["type", "name", ...cols], ["text", "codigo", ...textos.codigo], ["select_one sn", "agua", ...textos.agua], ["integer", "personas", ...textos.personas]] }, { nombre: "choices", filas: [["list_name", "name", ...cols], ["sn", "yes", ...textos.si], ["sn", "no", ...textos.no]] }, ...(ajustes ? [{ nombre: "settings", filas: [["form_title", "default_language"], ["Water", ajustes]] }] : [])];
const EN = { codigo: ["Household code"], agua: ["Do you treat the water?"], personas: ["How many people live here?"], si: ["Yes"], no: ["No"] }, ES = { codigo: ["Código"], agua: ["¿Trata el agua?"], personas: ["¿Cuántas personas viven aquí?"], si: ["Sí"], no: ["No"] };
const dos = Object.fromEntries(Object.keys(EN).map((k) => [k, [EN[k][0], ES[k][0]]])), agua = (l) => l.preguntas.find((p) => p.variable.id === "agua").variable;
const traer = (l) => { const e = traerPreguntas(estudioInicial("x"), l, l.preguntas.map((p) => p.variable.id), true, false, [], true).estudio; return { ...e, variables: e.variables.map((v) => ({ ...v })) }; };

test("inglés: junto al español entra como traducción, con código o sin él y en cualquier orden", () => {
  for (const cols of [["label::English (en)", "label::Español (es)"], ["label::English", "label::Español"], ["label::Inglés (en)", "label::Spanish (es)"], ["label:English", "label:Spanish"]]) for (const d of ["", cols[0].replace(/^label::?/, "")]) {
    const l = leerXlsform(hojas(cols, dos, d)), v = agua(l); assert.deepEqual([v.pregunta, v.idiomas.en.pregunta, v.opciones.map((o) => [o.rotulo, o.idiomas.en.rotulo.texto]), l.original, l.idiomas.map((x) => x.codigo)], ["¿Trata el agua?", { texto: "Do you treat the water?", de: "¿Trata el agua?" }, [["Sí", "Yes"], ["No", "No"]], null, ["en"]], cols.join());
  }
});
test("inglés: si es lo único que trae, queda como versión en inglés y el español se escribe encima", () => {
  for (const [cols, d] of [[["label::English (en)"], ""], [["label::English"], ""], [["label"], "English (en)"], [["label"], "English"]]) {
    const l = leerXlsform(hojas(cols, EN, d)); assert.deepEqual([l.original, l.idiomas, agua(l).idiomas.en.pregunta], [{ codigo: "en", nombre: "Inglés" }, [{ codigo: "en", nombre: "Inglés" }], { texto: "Do you treat the water?", de: null }], `${cols} ${d}`);
    const e = traer(l), es = { ...e, variables: e.variables.map((v) => (v.id === "agua" ? { ...v, pregunta: "¿Trata el agua?" } : v)) };
    assert.equal(enIdioma(es, "en").variables.find((v) => v.id === "agua").pregunta, "Do you treat the water?"); assert.equal(avance(es, "en").revisar, 0);
    const h = xlsform(es, "1")[0].filas, col = (n) => h[0].indexOf(n), f = h.find((x) => x[1] === "agua"); assert.deepEqual([f[col("label::Español (es)")], f[col("label::Inglés (en)")]], ["¿Trata el agua?", "Do you treat the water?"]);
  }
  assert.equal(leerXlsform(hojas(["label"], ES, "")).original, null); assert.equal(leerXlsform(hojas(["label"], ES, "Español (es)")).original, null);
});
test("inglés: con otro idioma y sin español, el principal del archivo es el original", () => {
  const FR = { codigo: ["Code"], agua: ["Traitez-vous l'eau ?"], personas: ["Combien de personnes ?"], si: ["Oui"], no: ["Non"] }, t = Object.fromEntries(Object.keys(EN).map((k) => [k, [EN[k][0], FR[k][0]]]));
  const l = leerXlsform(hojas(["label::English (en)", "label::Français (fr)"], t, "Français (fr)")); assert.deepEqual([l.original.codigo, agua(l).pregunta, agua(l).idiomas.en.pregunta.texto, agua(l).idiomas.fr.pregunta.de], ["fr", FR.agua[0], EN.agua[0], null]);
});
test("inglés: retirarlo quita sus textos en todo el estudio, también los de los informes, y no los demás", () => {
  const t = (x) => ({ texto: x, de: "a" }), e = { ...estudioInicial("x"), idiomas: [{ codigo: "en", nombre: "Inglés" }, { codigo: "qu", nombre: "Quechua" }], informe: { resumen: "Hola", idiomas: { en: { nombre: t("Study") } } }, indicadores: [{ id: "i", nombre: "Agua", cond: [], base: [], idiomas: { en: { nombre: t("Water") }, qu: { nombre: t("Yaku") } } }] }, r = retirarIdioma(e, "en");
  assert.deepEqual([r.idiomas.map((x) => x.codigo), r.informe, r.indicadores[0].idiomas], [["qu"], { resumen: "Hola" }, { qu: { nombre: t("Yaku") } }]); assert.equal(r.variables, e.variables);
});
