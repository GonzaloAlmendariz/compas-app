import assert from "node:assert/strict";
import { test } from "node:test";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { avisoDeLimite, avisoObligatoria, noSeAdmite } from "../src/dominio/medicion/avisos.js";
import { observaciones } from "../src/dominio/medicion/observaciones.js";
import { leerVarias } from "../src/dominio/medicion/ordenar.js";
import { aceptar, aceptarVarias, fueraDe, propuestas } from "../src/dominio/medicion/propuestas.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { aSerie } from "../src/dominio/medicion/fechas.js";
import { estudioVacio } from "../src/ejemplo/estudio.js";

const FIN = aSerie("2099-12-31"), con = (...vs) => { const b = estudioVacio(); return { ...b, indicadores: [], secciones: [], variables: [b.variables[0], ...vs.map(({ opciones, ...v }, k) => ({ id: `v${k}`, nombre: "", ayuda: "", conserva: true, obligatoria: true, ...(opciones ? { clase: "multiple", opciones: opciones.map((rotulo, n) => ({ valor: `o${n}`, rotulo })) } : v.fecha ? { clase: "entero", minimo: aSerie("2020-01-01"), maximo: FIN } : { clase: "entero", minimo: 0, maximo: 100, unidad: "", tramos: [0] }), ...v }))] }; };
const dice = (...vs) => propuestas(con(...vs)).map((p) => p.texto), fila = (e, id) => { const [s] = xlsform(e, "1"), f = s.filas.find((x) => x[1] === id); return Object.fromEntries(s.filas[0].map((c, j) => [c, f[j]])); };

test("propuestas: los límites salen de lo que la pregunta cuenta", () => {
  for (const [pregunta, texto] of [["¿Cuántos años cumplidos tiene?", "de 0 a 110"], ["¿Cuántos días a la semana consume verduras?", "de 0 a 7"], ["En la última semana, ¿cuántos días trabajó por semana?", "de 0 a 7"], ["¿Cuántas horas al día hay agua?", "de 0 a 24"], ["¿Cuántos meses al año produce?", "de 0 a 12"], ["¿Cuántas personas viven en el hogar?", "de 1 a 30"], ["¿Cuántos hijos tiene?", "de 0 a 20"]]) assert.deepEqual(dice({ pregunta }), [`Admitir ${texto}`], pregunta);
  assert.deepEqual(dice({ pregunta: "¿Qué porcentaje vende?" }, { pregunta: "¿Cuántas gallinas tiene?" }, { pregunta: "¿Cuántos años tiene su techo?", unidad: "láminas" }), []);
  assert.deepEqual(dice({ pregunta: "¿En qué año se instaló?" }), [`Admitir de 1920 a ${new Date().getFullYear()}`]);
  // Un límite puesto a mano se respeta, salvo que admita algo imposible
  assert.deepEqual(dice({ pregunta: "¿Qué edad tiene?", minimo: 18, maximo: 65 }, { pregunta: "¿Cuántos días a la semana riega?", maximo: 5 }), []); assert.deepEqual(dice({ pregunta: "¿Cuántos días a la semana riega?", minimo: 1, maximo: 10 }), ["Admitir de 0 a 7"]);
});
test("propuestas: aceptar cambia los límites, los tramos y lo que el formulario admite", () => {
  const e = con({ pregunta: "¿Cuántas horas al día hay agua?", tramos: [0, 12, 50], cruce: true }), y = aceptarVarias(e, propuestas(e)); assert.deepEqual([y.variables[1].maximo, y.variables[1].tramos], [24, [0, 12]]); assert.deepEqual(propuestas(y), []);
  assert.deepEqual([fila(y, "v0").constraint, fila(y, "v0").constraint_message], [". >= 0 and . <= 24", "Escribe un número entero de 0 a 24."]);
  // De tres registros, 30 y 48 no caben en un día
  assert.equal(fueraDe(propuestas(e)[0], [30, 24, 48, null].map((v0) => ({ valores: { v0 } }))), 2);
});
test("propuestas: una edad que se pregunta por cada integrante también se acota", () => {
  const e = { ...con({ pregunta: "¿Cuántas personas viven en el hogar?", minimo: 1, maximo: 12 }), repeticiones: [{ id: "g", veces: "v0", uno: "integrante", varios: "integrantes", preguntas: [{ id: "edad", clase: "entero", nombre: "", pregunta: "¿Qué edad tiene?", ayuda: "", minimo: 0, maximo: 100, unidad: "años", conserva: true }] }] }, [p] = propuestas(e);
  assert.equal(p.texto, "Admitir de 0 a 110"); assert.equal(aceptar(e, p).repeticiones[0].preguntas[0].maximo, 110);
});
test("propuestas: una fecha ya ocurrida no pasa de hoy, y una prevista sí", () => {
  assert.deepEqual(dice({ pregunta: "¿Cuándo vence su permiso?", fecha: true }, { pregunta: "Fecha de la próxima visita", fecha: true }), []);
  const e = con({ pregunta: "Fecha de la visita", fecha: true }), y = aceptarVarias(e, propuestas(e)), v = y.variables[1], f = fila(y, "v0"); assert.equal(f.constraint, ". >= date('2020-01-01') and . <= date('2099-12-31') and . <= today()"); assert.equal(f.constraint_message, "Elige una fecha del 1 ene 2020 al 31 dic 2099 que no sea posterior a hoy.");
  const hoy = new Date(2027, 0, 1, 20).getTime(); assert.deepEqual(["2027-01-01", "2027-01-02", "2019-12-31"].map((d) => noSeAdmite(v, aSerie(d), hoy)), [false, true, true]);
});
test("propuestas: \"Ninguno\" va solo y el máximo sale del texto", () => {
  const e = con({ pregunta: "¿Qué fuentes usa? Elija hasta dos.", opciones: ["Radio", "Diario", "Vecinos", "Ninguna de las anteriores"] }), l = propuestas(e); assert.deepEqual(l.map((p) => p.tipo), ["sola", "tope"]);
  const y = aceptarVarias(e, l), v = y.variables[1], f = fila(y, "v0"); assert.equal(f.constraint, "not(selected(., 'o3') and count-selected(.) > 1) and count-selected(.) <= 2"); assert.equal(f.constraint_message, '"Ninguna de las anteriores" no se combina con otras respuestas. Elige hasta 2 respuestas.');
  assert.deepEqual([noSeAdmite(v, "o0 o1"), noSeAdmite(v, "o0 o1 o2"), leerVarias(v, "Radio; Diario").valor, leerVarias(v, "Radio; Diario; Vecinos").falta], [false, true, "o0 o1", "noReconocido"]);
  assert.deepEqual(dice({ pregunta: "¿Qué cultiva en las dos parcelas?", opciones: ["Papa", "Maíz", "Quinua"] }, { pregunta: "¿Cuáles compra?", opciones: ["Pan", "Leche"] }), []);
});
test("propuestas: reglas entre una parte y su total, un inicio y su final, un mínimo y su máximo", () => {
  const e = con({ pregunta: "¿Cuántas personas asistieron al taller?" }, { pregunta: "¿Cuántas mujeres asistieron al taller?" }, { pregunta: "Fecha de inicio del taller", fecha: true, hastaHoy: true }, { pregunta: "Fecha de cierre del taller", fecha: true, hastaHoy: true }, { pregunta: "Precio mínimo" }, { pregunta: "Precio máximo" }), l = propuestas(e);
  assert.deepEqual(l.map((p) => [p.regla.a, p.regla.op, p.regla.b]), [["v1", "<=", "v0"], ["v2", "<=", "v3"], ["v4", "<=", "v5"]]);
  const y = aceptarVarias(e, l); assert.deepEqual([y.reglas.length, new Set(y.reglas.map((r) => r.id)).size, propuestas(y)], [3, 3, []]); assert.match(fila(y, "v1").constraint, /\. <= \$\{v0\}/);
  assert.deepEqual(dice({ pregunta: "¿Cuántas personas asistieron al taller?" }, { pregunta: "¿Cuántas mujeres dirigen empresas?" }), []); assert.equal(dice({ pregunta: "¿Cuántas personas trabajan aquí?" }, { pregunta: "¿Cuántas de ellas tienen contrato?" }).length, 1);
});
test("propuestas: se pide respuesta a lo que usa un indicador, y no se propone lo que traería un error", () => {
  const e = { ...con({ pregunta: "¿Cuántas gallinas tiene?", obligatoria: undefined }, { pregunta: "¿Cuántos patos tiene?", obligatoria: undefined }), indicadores: [{ id: "i", nombre: "Gallinas", tipo: "promedio", num: "v0", cond: [], base: [], origen: "Propia", meta: null }] }, [p] = propuestas(e); assert.deepEqual([p.tipo, p.obligatorias], ["obligatoria", ["v0"]]); assert.deepEqual(aceptar(e, p).variables.map((v) => Boolean(v.obligatoria)).slice(1), [true, false]);
  // 99 es el código de "no sabe": con una edad de 0 a 110 se confundiría con un dato
  assert.deepEqual(dice({ pregunta: "¿Qué edad tiene?", maximo: 9999, noSabe: 99999 }), ["Admitir de 0 a 110"]); assert.deepEqual(propuestas(con({ pregunta: "¿Cuántas horas a la semana trabaja?", maximo: 100, noSabe: 120 })), []);
});
test("mensajes: el de una obligatoria dice qué escribir si no se sabe, y uno propio reemplaza al de la app", () => {
  const e = con({ pregunta: "¿Cuántas gallinas tiene?", noSabe: 999, mensaje: "Cuenta solo las que están en el corral, hasta 100." }, { pregunta: "¿Cría patos?", obligatoria: undefined }), v = e.variables[1]; assert.equal(avisoObligatoria(e, v), "Responde esta pregunta para seguir. Si no se sabe, escribe 999.");
  assert.deepEqual([fila(e, "v0").constraint_message, fila(e, "v0").required_message, fila(e, "v1").required_message], [v.mensaje, avisoObligatoria(e, v), ""]); assert.equal(avisoDeLimite(e, e.variables[2]), "Escribe un número entero de 0 a 100.");
});
test("mensajes: máximo, fecha hasta hoy y mensaje propio vuelven igual desde el XLSForm y desde la ficha, en dos idiomas", () => {
  const b = con({ pregunta: "¿Qué fuentes usa?", tope: 2, opciones: ["Radio", "Diario", "Ninguna"] }, { pregunta: "¿Cuántas gallinas tiene?", mensaje: "Hasta 100 gallinas.", idiomas: { qu: { mensaje: { texto: "QU gallinas", de: "Hasta 100 gallinas." } } } }, { pregunta: "¿Cuándo nació?", fecha: true, hastaHoy: true }, { pregunta: "¿Cuándo empezó?", fecha: true, hastaHoy: true }), e = { ...b, idiomas: [{ codigo: "qu", nombre: "Quechua" }], avisos: { tope: { idiomas: { qu: { texto: { texto: "QU hasta [número].", de: "Elige hasta [número] respuestas." } } } } }, variables: [...b.variables.map((v) => (v.id === "v0" ? { ...v, opciones: v.opciones.map((o) => (o.rotulo === "Ninguna" ? { ...o, sola: true } : o)) } : v)), { id: "t", clase: "calculada", op: "anos", a: "v2", b: "v3", nombre: "Edad al empezar", pregunta: "", ayuda: "", unidad: "años", conserva: true }] };
  const hojas = xlsform(e, "1"), l = leerXlsform(hojas), vacio = { ...estudioVacio(), indicadores: [], variables: estudioVacio().variables.slice(0, 1) }, y = traerPreguntas(vacio, l, l.preguntas.map((p) => p.variable.id)).estudio, de = (x, id) => x.variables.find((v) => v.id === id);
  assert.deepEqual([de(y, "v0").tope, de(y, "v0").mensaje, de(y, "v1").mensaje, de(y, "v1").idiomas.qu.mensaje.texto, de(y, "v2").hastaHoy, de(y, "v2").maximo, de(y, "v2").mensaje], [2, undefined, "Hasta 100 gallinas.", "QU gallinas", true, FIN, undefined]); assert.equal(y.avisos.tope.idiomas.qu.texto.texto, "QU hasta [número].");
  const f = fichaDesdeHojas(hojasDeFicha({ ...e, indicadores: [{ id: "i", nombre: "Gallinas", tipo: "promedio", num: "v1", cond: [], base: [], origen: "Propia", meta: null }] })); assert.deepEqual([de(f, "v0").tope, de(f, "v1").mensaje, de(f, "v2").hastaHoy], [2, "Hasta 100 gallinas.", true]);
});
test("observaciones: si ya se propone un límite, no se repite el aviso de límites muy abiertos", () => {
  assert.deepEqual(observaciones(con({ pregunta: "¿Qué edad tiene?", maximo: 9999 })), []); assert.equal(observaciones(con({ pregunta: "¿Cuántas gallinas tiene?", maximo: 9999 })).length, 1);
});
