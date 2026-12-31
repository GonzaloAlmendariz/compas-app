// Un formulario de otro equipo y los datos que ya se recogieron con él: de los dos archivos a la cifra, sin elegir nada a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { consentimientoEn, sinConsentir } from "../src/datos/consentimiento.js";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";
import { alCargar, leerPrevia } from "../src/modulos/medicion/previa.js";
globalThis.DOMParser ??= new JSDOM("").window.DOMParser;

const survey = [["type", "name", "label", "relevant", "constraint", "calculation"],
  ["select_one sn", "consent", "¿Acepta participar en la encuesta?"], ["begin_group", "todo", "Encuesta", "${consent} = '1'"],
  ["text", "codigo", "Código del hogar", "", "regex(., '^[A-Z]{2}[0-9]{3}$')"], ["select_one fuente", "fuente", "Fuente principal de agua"],
  ["integer", "minutos", "Minutos hasta la fuente", "not(${fuente} = 'red')", ". >= 0 and . <= 600"], ["select_multiple trata", "trata", "¿Qué hace con el agua?"], ["end_group"],
  ["calculate", "trata_bien", "", "", "", "if(selected(${trata}, 'hierve') or selected(${trata}, 'clora'), 1, 0)"]];
const choices = [["list_name", "name", "label"], ["sn", "1", "Sí"], ["sn", "0", "No"], ["fuente", "red", "Red pública"], ["fuente", "pozo", "Pozo"], ["trata", "hierve", "Hierve"], ["trata", "clora", "Clora"], ["trata", "nada", "Nada"]];
const leido = leerXlsform([{ nombre: "survey", filas: survey }, { nombre: "choices", filas: choices }]), nuevo = { ...estudioVacio(), indicadores: [], variables: estudioVacio().variables.filter((v) => v.clase === "codigo") };
const e = traerPreguntas(nuevo, leido, leido.preguntas.map((p) => p.variable.id), true, true, ["trata_bien"]).estudio;

test("formulario ajeno: el consentimiento es un dato de control y el código admite su propio formato", () => {
  assert.deepEqual(leido.control.map(({ id, clase, opciones }) => [id, clase, opciones]), [["consent", "consentimiento", [{ rotulo: "Sí", valor: "si", enArchivo: "1" }, { rotulo: "No", valor: "no", enArchivo: "0" }]]]);
  assert.deepEqual(leido.preguntas.map((p) => p.variable.id), ["p_fuente", "minutos", "trata"]); assert.equal(leido.secciones[0].si, null); assert.deepEqual(leido.preguntas[1].variable.si, { v: "p_fuente", vals: ["pozo"] });
  const c = e.variables.find((v) => v.clase === "codigo"); assert.deepEqual([c.id, c.prefijo, c.cifras], ["codigo", "", 0]); assert.equal(e.indicadores[0].nombre, "Trata bien");
  assert.ok(xlsform(e, "1")[0].filas.some((f) => f[0] === "begin_group" && f[5] === "${consent} = 'si'"));
});
for (const [forma, cab] of [["con sus grupos", (n) => (n === "consent" || n.startsWith("_") ? n : `todo/${n}`)], ["sin grupos", (n) => n]]) test(`datos ya recogidos, ${forma}: cada columna en su variable y quien no aceptó queda fuera`, async () => {
  const columnas = ["consent", "codigo", "fuente", "minutos", "trata", "trata/hierve", "trata/clora", "trata/nada", "_id"].map(cab), filas = [["1", "AB001", "red", "", "hierve clora", 1, 1, 0, 1], ["1", "AB002", "pozo", 20, "nada", 0, 0, 1, 2], ["1", "AB003", "pozo", 45, "clora", 0, 1, 0, 3], ["0", "AB004", "", "", "", "", "", "", 4]];
  const bytes = escribirXlsx([{ nombre: "Hogares", filas: [columnas, ...filas] }]), previa = await leerPrevia(e, { name: "datos.xlsx", arrayBuffer: async () => Uint8Array.from(bytes).buffer }), con = { ...e, ...alCargar(e, { ...previa, medicion: "base" }, "2026-05-02").cambio }, o = ordenar(con);
  assert.deepEqual(Object.keys(con.fuentes[0].columnas).sort(), ["codigo", "minutos", "p_fuente", "trata"]); assert.equal(con.fuentes[0].sinConsentimiento, 1); assert.deepEqual(o.registros.map((r) => r.codigo), ["AB001", "AB002", "AB003"]);
  const c = calcular(conIndicador(con, "trata_bien"), o, "base"); assert.deepEqual([c.si, c.conDato, c.pendientes], [2, 3, 0]); // AB001 y AB003, de los tres que aceptaron
});
test("consentimiento: no se confunde con otra pregunta de sí o no", () => {
  const listas = { sn: [{ original: "1", rotulo: "Sí" }, { original: "0", rotulo: "No" }] }, en = (name, label, relevant = `\${${name}} = '1'`) => consentimientoEn([{ type: "select_one sn", name, label }, { type: "integer", name: "x", relevant }], listas, (f) => f.label ?? "")?.fila.name;
  assert.equal(en("consent", "¿Acepta participar?"), "consent"); assert.equal(en("acepta", "¿Desea participar en el estudio?"), "acepta"); assert.equal(en("asamblea", "¿Participó en la última asamblea?"), undefined); assert.equal(en("credito", "¿Aceptaría un crédito?"), undefined); assert.equal(en("consent", "¿Acepta participar?", ""), undefined);
  assert.equal(sinConsentir("${c} = '1'", "c", "1", "0"), ""); assert.equal(sinConsentir("${a} > 3 and ${c} != '0'", "c", "1", "0"), "${a} > 3"); assert.equal(sinConsentir("selected(${c}, '1') and (${a} = 1 or ${b} = 1) and ${d} = 2", "c", "1", "0"), "(${a} = 1 or ${b} = 1) and ${d} = 2"); assert.equal(sinConsentir("${c2} = '1'", "c", "1", "0"), "${c2} = '1'");
});
