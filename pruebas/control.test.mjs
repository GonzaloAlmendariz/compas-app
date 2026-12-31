// Datos de control: consentimiento, fecha, ubicación y notas. Van al formulario y no a la base.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { armarFuente, emparejar } from "../src/datos/fuentes.js";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { controlNuevo, controlesDe, moverControl, sinConsentimiento } from "../src/dominio/medicion/control.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { validarEstandar } from "../src/dominio/medicion/estandar.js";
import { enIdioma, textosDe } from "../src/dominio/medicion/idiomas.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { huertos } from "./huertos.mjs";

const con = (...clases) => clases.reduce((e, c) => ({ ...e, control: [...controlesDe(e), controlNuevo(e, c)] }), huertos());
test("control: con consentimiento, el resto del formulario va en un grupo que se abre con Sí", () => {
  const e = con("consentimiento", "fecha", "ubicacion"), [s, c] = xlsform(e, "1");
  assert.deepEqual(s.filas.slice(3).map((f) => `${f[0]} ${f[1]}`.trim()), ["select_one consentimiento_op consentimiento", "begin_group con_consentimiento", "date fecha", "text codigo", "integer parcelas", "begin_group s_riego", "select_multiple riego_op riego", "end_group", "geopoint ubicacion", "calculate i_1", "end_group"]);
  assert.equal(s.filas[4][5], "${consentimiento} = 'si'"); assert.deepEqual(c.filas.slice(1, 3), [["consentimiento_op", "si", "Sí"], ["consentimiento_op", "no", "No"]]);
  assert.deepEqual(validarEstandar({ ...e, control: [controlNuevo(e, "nota")] }).map((x) => x.texto), ['Falta el texto de "Nota", en datos de control']);
});
test("control: quien no acepta no se carga, y sus columnas no se confunden con otras", () => {
  const e = con("consentimiento", "fecha"), hoja = { nombre: "h", filas: [["fecha", "con_consentimiento/consentimiento", "codigo", "parcelas", "riego"], ["2026-12-01", "si", "001", "3", "goteo"], ["2026-12-01", "No", "002", "", ""], ["2026-12-02", "", "003", "2", "zanja"]] };
  assert.deepEqual([...sinConsentimiento(e, hoja.filas)], [1]); const p = emparejar(e, hoja); assert.deepEqual([p.codigo.columna, p.parcelas.columna, p.riego.columna], [2, 3, 4]);
  const f = armarFuente(e, { hoja, columnas: Object.fromEntries(Object.entries(p).map(([k, x]) => [k, x.columna])), nombre: "Campo", archivo: "c.xlsx", medicion: "base", pregunta: "igual", cargada: "2026-12-31" });
  assert.deepEqual([f.filas.map((x) => x.codigo), f.sinConsentimiento, Object.keys(f.columnas).sort()], [["001", "003"], 1, ["codigo", "parcelas", "riego"]]);
  assert.equal(armarFuente(huertos(), { hoja, columnas: { codigo: 2 }, nombre: "x", archivo: "", medicion: "base", pregunta: "igual", cargada: "" }).filas.length, 3);
});
test("control: orden, idiomas, ficha y cuestionario", () => {
  const e = { ...con("consentimiento", "fecha", "foto", "texto"), idiomas: [{ codigo: "qu", nombre: "Quechua" }] }, ids = (l) => l.map((c) => `${c.id}:${c.al}`).join(" ");
  assert.equal(ids(moverControl(e, "texto", 1)), "consentimiento:inicio fecha:inicio texto:final foto:final"); assert.equal(moverControl(con("consentimiento"), "consentimiento", 1), null);
  const t = textosDe(e).find((x) => x.id === "fecha/pregunta"), qu = enIdioma(t.poner(e, "qu", "QU fecha"), "qu"); assert.equal(qu.control[1].pregunta, "QU fecha");
  const f = fichaDesdeHojas(hojasDeFicha(con("consentimiento", "fecha"))); assert.deepEqual(f.control, con("consentimiento", "fecha").control);
  const c = cuestionario(con("consentimiento", "foto", "ubicacion")); assert.deepEqual([c.inicio.map((x) => x.clase), c.final.map((x) => x.clase)], [["consentimiento"], ["ubicacion"]]);
});
test("control: un XLSForm existente conserva sus preguntas de texto, fecha y ubicación", () => {
  const hojas = [{ nombre: "survey", filas: [["type", "name", "label", "required", "relevant"], ["date", "visita", "Fecha de visita", "yes", ""], ["integer", "personas", "¿Cuántas personas?", "", ""], ["text", "obs", "Observaciones", "", "${personas} > 5"], ["audio", "voz", "Grabación", "", ""]] }, { nombre: "choices", filas: [["list_name", "name", "label"]] }];
  const l = leerXlsform(hojas); assert.deepEqual([l.control.map((c) => [c.id, c.clase, c.al, c.obligatorio, c.avisos.length]), l.omitidas.map((o) => o.nombre)], [[["visita", "fecha", "inicio", true, 0], ["obs", "texto", "final", false, 1]], ["Grabación"]]);
  const r = traerPreguntas(huertos(), l, ["personas"], false, true).estudio; assert.deepEqual(r.control[0], { id: "visita", pregunta: "Fecha de visita", ayuda: "", clase: "fecha", al: "inicio", obligatorio: true }); assert.equal(traerPreguntas(huertos(), l, ["personas"]).estudio.control, undefined);
});
