import assert from "node:assert/strict";
import { test } from "node:test";
import { observaciones, rangoDe } from "../src/dominio/medicion/observaciones.js";
import { MODELOS, conModelo } from "../src/dominio/medicion/modelos.js";
import { ESTUDIO_EJEMPLO, estudioVacio } from "../src/ejemplo/estudio.js";

const con = (...vs) => { const b = estudioVacio(); return { ...b, indicadores: [], variables: [b.variables[0], ...vs.map((v, k) => ({ id: `v${k}`, nombre: "", ayuda: "", cruce: true, ...(v.opciones ? { clase: "opciones" } : { clase: "entero", minimo: 0, maximo: 50, unidad: "", tramos: [0] }), ...v, ...(v.opciones && { opciones: v.opciones.map((rotulo, n) => ({ valor: `o${n}`, rotulo })) }) }))] }; };
const dice = (...vs) => observaciones(con(...vs)).map((x) => x.texto);
test("observaciones: rangos que se pisan o dejan valores fuera", () => {
  assert.deepEqual(["De 1 a 5", "18-29 años", "Menos de S/ 1,000", "10 o más", "Más de 3 veces", "Entre 5 y 10", "Red pública", "2 a 1"].map((t) => { const r = rangoDe(t); return r && [r.de, r.a, r.sinDe, r.sinA].join(); }), ["1,5,false,false", "18,29,false,false", "-Infinity,1000,false,true", "10,Infinity,false,false", "3,Infinity,true,false", "5,10,false,false", null, null]);
  const edad = (...opciones) => dice({ pregunta: "¿Qué edad tiene?", opciones });
  assert.deepEqual(edad("0 a 5", "5 a 10", "11 o más"), ['Quien tiene 5 puede marcar "0 a 5" y "5 a 10"']); assert.deepEqual(edad("Menos de 18", "18 a 29", "35 a 59", "60 o más", "No responde"), ['Entre "18 a 29" y "35 a 59" quedan valores sin opción']);
  assert.deepEqual(edad("Menos de 18", "18 a 29", "30 a 59", "60 a más"), []); assert.deepEqual(edad("Menos de 10", "Más de 10", "20 o más"), ['Entre "Menos de 10" y "Más de 10" quedan valores sin opción', 'Las opciones "Más de 10" y "20 o más" comparten valores']); assert.deepEqual(edad("1", "2", "3", "4 o más"), []);
});
test("observaciones: preguntas dobles, repetidas, sin unidad, sin periodo y con límites muy abiertos", () => {
  assert.deepEqual(dice({ pregunta: "¿Tiene agua y/o desagüe?", opciones: ["Sí", "No"] }), ["Pregunta dos cosas y recibe una sola respuesta"]); assert.deepEqual(dice({ pregunta: "¿Riega?", opciones: ["Sí", "No"] }, { pregunta: "¿Riega?", nombre: "Otra", opciones: ["Sí", "No"] }), ['Dice lo mismo que "¿Riega?"']);
  assert.deepEqual(dice({ pregunta: "¿Cuánto gasta en agua?" }), ["No dice en qué unidad se responde"]); assert.deepEqual(dice({ pregunta: "¿Cuánto gasta en agua?", unidad: "soles" }), []);
  assert.deepEqual(dice({ pregunta: "¿Cuántas veces come?" }), ["No dice en qué periodo se cuentan las veces"]); assert.deepEqual(dice({ pregunta: "¿Cuántas veces come al día?" }, { pregunta: "¿Cuántas veces riega?", ayuda: "En la última semana" }), []);
  assert.equal(dice({ pregunta: "¿Cuántas gallinas tiene?", maximo: 9999 }).length, 1);
});
test("observaciones: el ejemplo y los modelos de la app no tienen ninguna", () => {
  assert.deepEqual(observaciones(ESTUDIO_EJEMPLO), []); for (const m of MODELOS) { const v = estudioVacio("x"), e = { ...v, variables: v.variables.slice(0, 1), indicadores: [] }; assert.deepEqual(observaciones({ ...e, ...conModelo(e, m.id).cambio }), [], m.id); }
});
