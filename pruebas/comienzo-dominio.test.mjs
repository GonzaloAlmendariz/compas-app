// Con qué empieza un estudio y qué da su prueba, con cuentas hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { estudioInicial } from "../src/ejemplo/estudio.js";
import { insertar, preguntaDeTipo } from "../src/dominio/medicion/armar.js";
import { estudioNuevo, plural, resultadosDePrueba } from "../src/dominio/medicion/comienzo.js";
import { condicionNueva, indicadorNuevo } from "../src/dominio/medicion/editar.js";
import { validarEstandar } from "../src/dominio/medicion/estandar.js";

const HOY = "2026-12-31", nuevo = (b = {}) => ({ ...estudioNuevo(estudioInicial("s"), { estudio: "", uno: "", varios: null, ...b }, HOY), continuo: true }), con = (e, id, tipo, datos) => ({ ...e, ...insertar(e, { ...preguntaDeTipo(e, tipo, datos), id }) });
test("comienzo: el estudio lleva su nombre, lo que ocupa un registro y la fecha. Sin decirlo, un registro", () => {
  const e = nuevo({ estudio: " Taller ", uno: "participante" }); assert.deepEqual([e.nombre, e.uno, e.varios, e.fecha, e.indicadores, e.variables.map((v) => v.id)], ["Taller", "participante", "participantes", "fecha", [], ["codigo", "fecha"]]); assert.deepEqual([nuevo().uno, nuevo().varios], ["registro", "registros"]); assert.equal(nuevo({ uno: "hogar", varios: "familias" }).varios, "familias"); assert.deepEqual(validarEstandar(con(e, "p", "sino", { pregunta: "¿Volvería?" })), []);
});
test("comienzo: plural que se propone", () => { for (const [x, y] of [["persona", "personas"], ["visita de campo", "visitas de campo"], ["reunión", "reuniones"], ["taller", "talleres"], ["vez", "veces"], ["", ""]]) assert.equal(plural(x), y); });
test("comienzo: la prueba usa el mismo cálculo. 2 de 3 es 66.7 % y 20, 30 y 40 promedian 30", () => {
  let e = con(con(nuevo(), "vuelve", "sino", { pregunta: "¿Volvería?" }), "edad", "entero", { pregunta: "Edad" }); e = { ...e, indicadores: [{ ...indicadorNuevo(e), id: "i", nombre: "Vuelven", tipo: "porcentaje", cond: [{ ...condicionNueva(e.variables.find((v) => v.id === "vuelve")), vals: ["si"] }] }] };
  const r = resultadosDePrueba(e, [["si", 20], ["si", 30], ["no", 40]].map(([vuelve, edad]) => ({ fecha: HOY, vuelve, edad })), HOY); assert.equal(r.indicadores[0].cuenta.cifra.toFixed(1), "66.7"); assert.equal(r.preguntas.find((q) => q.id === "edad").filas[0].valores[0], 30); assert.ok(!r.preguntas.some((q) => q.id === "fecha"));
});
