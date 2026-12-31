import assert from "node:assert/strict";
import { test } from "node:test";
import { leer } from "../src/dominio/medicion/ordenar.js";

const lista = (...l) => ({ id: "x", clase: "opciones", opciones: l.map((rotulo, i) => ({ valor: `o${i}`, rotulo })) });
const dice = (v, t) => { const r = leer(v, t); assert.equal(r.valor, undefined, `"${t}" no se aplica solo`); return v.opciones.find((o) => o.valor === r.propuesta?.valor)?.rotulo ?? null; };
const LUGARES = lista("San Juan", "San Juan Alto", "Santa Rosa", "Villa Nueva", "El Carmen", "Zona 1", "Zona 2"), AGUA = lista("Hierve", "Clora", "Filtra", "No trata"), NIVEL = lista("Bajo", "Medio", "Alto"), SINO = lista("Sí", "No"), ACUERDO = lista("Muy de acuerdo", "De acuerdo", "En desacuerdo", "Muy en desacuerdo");

test("abreviaturas, palabras en otro orden, género y una letra distinta se proponen", () => {
  for (const [v, t, r] of [[LUGARES, "Sta. Rosa", "Santa Rosa"], [LUGARES, "S. Juan", "San Juan"], [LUGARES, "Carmen, El", "El Carmen"], [LUGARES, "Distrito de Santa Rosa", "Santa Rosa"], [LUGARES, "San Juan (alto)", "San Juan Alto"], [LUGARES, "Santa Roza", "Santa Rosa"], [AGUA, "ierve", "Hierve"], [AGUA, "La hierve", "Hierve"], [AGUA, "no la trata", "No trata"], [NIVEL, "baja", "Bajo"], [NIVEL, "Nivel alto", "Alto"], [SINO, "true", "Sí"], [SINO, "Falso", "No"], [ACUERDO, "desacuerdo", "En desacuerdo"], [ACUERDO, "acuerdo", "De acuerdo"]]) assert.equal(dice(v, t), r, t);
});
test("no se propone lo que nombra dos opciones, lo niega, lo matiza o cambia un número", () => {
  for (const [v, t] of [[AGUA, "Hierve y clora"], [AGUA, "Hierve a veces"], [AGUA, "no clora"], [AGUA, "trata"], [NIVEL, "medio-alto"], [NIVEL, "bajo a medio"], [LUGARES, "Zona 3"], [LUGARES, "Zona"], [LUGARES, "San"], [lista("Zona A", "Otra"), "Zona C"], [lista("Nivel I", "Otro"), "Nivel V"], [SINO, "x"], [SINO, "No aplica"], [ACUERDO, "totalmente de acuerdo"]]) assert.equal(dice(v, t), null, t);
});
