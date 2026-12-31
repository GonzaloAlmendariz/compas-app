import assert from "node:assert/strict";
import { test } from "node:test";
import { partirEncabezado } from "../src/datos/marcas.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";
import { alCargar, leerPrevia } from "../src/modulos/medicion/previa.js";

const E = { ...ESTUDIO_EJEMPLO, fuentes: [], valores: {}, repetidos: {}, mantenidos: {}, pedidos: [], fijada: null }, T = "h_tratamiento";
const M = { ...E, variables: E.variables.map((v) => (v.id === T ? { ...v, clase: "multiple", opciones: v.opciones.map((o) => (o.valor === "no_trata" ? { ...o, sola: true } : o)) } : v)) };
const hoja = (cab, ...filas) => new File([[...(Array.isArray(cab[0]) ? cab : [cab]), ...filas].map((f) => f.join(";")).join("\n")], "marcas.csv");
const juntar = async (e, f) => { const p = await leerPrevia(e, f), c = p.columnas[T]; return { p, de: p.hoja.marcas?.[T]?.de, l: c === undefined ? null : p.hoja.filas.slice(1).map((x) => x[c]) }; };

test("encabezados: la pregunta y la opción se separan", () => {
  assert.deepEqual(partirEncabezado("agua/trat/hierve"), ["agua/trat", "hierve"]); assert.deepEqual(partirEncabezado("Trat [Hierve]"), ["Trat", "Hierve"]);
  assert.deepEqual(partirEncabezado("¿Qué hace?: Clora"), ["¿Qué hace?", "Clora"]); assert.deepEqual(partirEncabezado("Trat - No trata"), ["Trat", "No trata"]); assert.deepEqual(partirEncabezado("Clora"), ["", "Clora"]);
});
test("exportación de Kobo con columnas separadas: una columna por opción pasa a una sola respuesta", async () => {
  const f = hoja(["agua/Código", "agua/h_tratamiento/hierve", "agua/h_tratamiento/clora", "agua/h_tratamiento/filtra", "agua/h_tratamiento/no_trata", "Recipiente"], ["H-001", 1, 1, 0, 0, "Con tapa"], ["H-002", 0, 0, 0, 1, "Con tapa"], ["H-003", 0, 0, 0, 0, "Sin tapa"], ["H-004", "", "", "", "", "Con tapa"], ["H-005", 0, 1, 0, 1, "Con tapa"]);
  const p = await leerPrevia(M, f);
  const e = { ...M, ...alCargar(M, p, "2026-03-01").cambio }, r = ordenar(e).registros.map((x) => x.valores[T]?.valor ?? x.valores[T]);
  assert.deepEqual(r.slice(0, 2), ["hierve clora", "no_trata"]); const porRevisar = [...ordenar(e).lecturas.values()].filter((x) => x.variable.id === T && !x.decision).map((x) => x.crudo); assert.ok(porRevisar.filter((x) => !x).length === 2 && porRevisar.some((x) => /clora.+no.trata/i.test(x))); // ninguna marca no se da por "No trata"
});
test("hoja a mano: marcas con X bajo un título común, y la opción escrita en su columna", async () => {
  const a = await juntar(E, hoja([["", "Forma de tratar", "", "", ""], ["Código", "Hierve", "Clora", "Filtra", "Recipiente"]], ["H-001", "X", "", "", "Con tapa"], ["H-002", "", "x", "", "Con tapa"], ["H-003", "-", "-", "-", "Sin tapa"], ["H-004", "x", "S/D", "", "Sin tapa"]));
  assert.deepEqual(a.l, ["Hierve", "Clora", "", "Hierve; S/D"]); assert.equal(a.p.hoja.filas[0].at(-1), "Forma de tratar");
  assert.deepEqual((await juntar(M, hoja(["Código", "Tratamiento del agua [Hierve]", "Tratamiento del agua [Clora]", "Recipiente"], ["H-001", "Hierve", "Clora", "Con tapa"], ["H-002", "", "Clora", "Con tapa"]))).l, ["Hierve; Clora", "Clora"]);
});
test("un texto con barra o coma no se parte al leerlo", async () => {
  const V = { ...M, variables: M.variables.map((v) => (v.id === T ? { ...v, opciones: [{ valor: "a", rotulo: "Hierve/clora" }, { valor: "b", rotulo: "Clora" }, { valor: "c", rotulo: "Filtra" }] } : v)) };
  assert.deepEqual((await juntar(V, hoja(["Código", "h_tratamiento/a", "h_tratamiento/b", "h_tratamiento/c", "Recipiente"], ["H-001", 1, 0, 1, "Con tapa"], ["H-002", 0, 1, 0, "Con tapa"]))).l, ["a c", "b"]);
});
test("no se juntan columnas que no son una pregunta repartida", async () => {
  const sin = async (...x) => (await juntar(M, hoja(...x))).de;
  assert.equal(await sin(["Código", "Tratamiento del agua", "Hierve", "Clora"], ["H-001", "Hierve", 1, 0], ["H-002", "Clora", 0, 1]), undefined); // la respuesta ya está completa
  assert.equal(await sin(["Código", "Hierve", "Clora", "Recipiente"], ["H-001", 12, 3, "Con tapa"], ["H-002", 4, 1, "Con tapa"]), undefined); // son cantidades
  assert.equal(await sin(["Código", "Hierve", "Recipiente"], ["H-001", 1, "Con tapa"], ["H-002", 0, "Con tapa"]), undefined); // una sola opción
  assert.equal(await sin(["Código", "Antes: Hierve", "Antes: Clora", "Ahora: Hierve", "Ahora: Clora"], ["H-001", 1, 0, 0, 1], ["H-002", 1, 0, 0, 1]), undefined); // dos grupos posibles
});
test("pantalla: la vista previa dice de qué columnas sale", async () => {
  const a = await abrirApp({ hash: "#fuentes" }), i = a.d.querySelector("input[type=file]"); Object.defineProperty(i, "files", { value: [Object.assign(new a.w.File([await hoja(["Código", "Hierve", "Clora", "Filtra", "Recipiente"], ["H-901", 1, 0, 0, "Con tapa"], ["H-902", 0, 1, 0, "Sin tapa"]).text()], "nueva.csv"), { arrayBuffer: () => hoja(["Código", "Hierve", "Clora", "Filtra", "Recipiente"], ["H-901", 1, 0, 0, "Con tapa"], ["H-902", 0, 1, 0, "Sin tapa"]).arrayBuffer() })], configurable: true });
  i.dispatchEvent(new a.w.Event("change", { bubbles: true })); await a.espera(150); assert.match(a.texto(".previa"), /Se junta de 3 columnas: Hierve, Clora, Filtra/); assert.deepEqual(a.errores, []); a.w.close();
});
