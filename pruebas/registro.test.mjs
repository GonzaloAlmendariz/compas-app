import assert from "node:assert/strict";
import { test } from "node:test";
import { registroEn } from "../src/dominio/medicion/registro.js";

test("el registro sale del título o de la pregunta del código", () => {
  const de = (...t) => { const r = registroEn(...t); return r && `${r.uno}/${r.varios}`; };
  assert.equal(de("Ficha de seguimiento a productores"), "productor/productores"); assert.equal(de("ENCUESTA A NIÑAS Y NIÑOS"), "niña/niñas"); assert.equal(de("Registro de instituciones educativas"), "institución educativa/instituciones educativas");
  assert.equal(de("Línea base", "Código del hogar"), "hogar/hogares"); assert.equal(de("Visita a establecimientos de salud"), "establecimiento de salud/establecimientos de salud"); assert.equal(de("Encuesta de satisfacción", undefined), null); assert.equal(de("Organizaciones de jóvenes"), "organización/organizaciones"); assert.equal(de("Jóvenes"), "joven/jóvenes");
});
