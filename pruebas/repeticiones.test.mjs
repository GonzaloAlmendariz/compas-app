// Preguntas por cada integrante: resúmenes, formulario, porcentaje de personas y lo que se guarda.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fichaDesdeHojas, hojasDeFicha } from "../src/datos/ficha-xlsx.js";
import { leerXlsform, traerPreguntas } from "../src/datos/leer-xlsform.js";
import { revisarEstudio } from "../src/datos/almacen.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { opcionesDesdeLista, renombrar, retirarVariable } from "../src/dominio/medicion/editar.js";
import { cifraEnTexto, conIndicador, cuenta, fijar, cambiosDesdeFijada, preguntasDe, usos, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { enIdioma, textosDe, retirarIdioma } from "../src/dominio/medicion/idiomas.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { conModelo } from "../src/dominio/medicion/modelos.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { cambiarInterior, conResumenes, rangoDeResumen, resumenEnTexto } from "../src/dominio/medicion/repeticiones.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { conTablas, crearTranscripcion, guardarRegistro } from "../src/dominio/medicion/transcripcion.js";
import { ESTUDIO_EJEMPLO, estudioInicial } from "../src/ejemplo/estudio.js";
import { abrirApp } from "./navegador.mjs";

const vacio = { ...estudioInicial("x"), nombre: "Prueba", uno: "hogar", varios: "hogares", indicadores: [] }, e = { ...vacio, ...conModelo(vacio, "integrantes").cambio };
const con = (edades) => conResumenes(e, { integrantes_hogar: edades.length, "rep:integrantes": edades.map(([edad, asiste]) => ({ edad, asiste })) });
const fila = (v, x) => x[0].filas.find((f) => f[1] === v);

test("repeticiones: el resumen cuenta a quienes cumplen todas las condiciones, y falta si falta una respuesta", () => {
  // Cuatro personas: 8 que asiste, 16 que no, 40 que asiste, 5 que asiste. De 6 a 16 años hay dos y asiste una
  const r = con([[8, "si"], [16, "no"], [40, "si"], [5, "si"]]); assert.deepEqual([r.ninos_edad, r.ninos_asisten], [2, 1]);
  const f = con([[8, undefined], [40, undefined]]); assert.deepEqual([f.ninos_edad, f.ninos_asisten], [1, undefined]); // a la persona de 40 no le hace falta la segunda respuesta
  assert.equal(con([[300, "si"]]).ninos_edad, undefined); // fuera de rango
  assert.equal(con([]).ninos_edad, 0); assert.equal(conResumenes(e, {}).ninos_edad, undefined);
  assert.equal(resumenEnTexto(e, e.variables.find((v) => v.id === "ninos_asisten")), 'Número de integrantes con Edad de 6 o más, Edad de 16 o menos y Asiste a la escuela "Sí"');
});
test("repeticiones: el formulario repite según el número, y el resumen se calcula después", () => {
  assert.deepEqual(validarEstandar(e), []);
  const x = xlsform(e, "1"), n = x[0].filas.map((f) => f[1]);
  assert.deepEqual(n.slice(n.indexOf("integrantes_hogar"), n.indexOf("ninos_asisten") + 1), ["integrantes_hogar", "integrantes", "edad", "asiste", "ninos_edad_uno", "ninos_asisten_uno", "", "ninos_edad", "ninos_asisten"]);
  assert.equal(fila("integrantes", x)[9], "${integrantes_hogar}"); assert.equal(fila("edad", x)[4], "yes");
  assert.equal(fila("ninos_asisten_uno", x)[8], "if((${edad} != '' and ${edad} >= 6) and (${edad} != '' and ${edad} <= 16) and ${asiste} = 'si', 1, 0)");
  assert.equal(fila("ninos_asisten", x)[8], "if(${integrantes_hogar} != '', sum(${ninos_asisten_uno}), '')");
});
test("repeticiones: una pregunta que ningún resumen usa no entra al formulario", () => {
  const y = { ...e, repeticiones: [{ ...e.repeticiones[0], preguntas: [...e.repeticiones[0].preguntas, { id: "oficio", clase: "opciones", nombre: "Oficio", pregunta: "", ayuda: "", opciones: [] }] }] };
  assert.deepEqual(validarEstandar(y), []); assert.equal(fila("oficio", xlsform(y, "1")), undefined);
  const z = { ...e, indicadores: [] }; assert.equal(fila("edad", xlsform(z, "1")), undefined);
});
test("repeticiones: el porcentaje de personas suma sobre todos los hogares", () => {
  // Tres hogares: 1 de 2, 3 de 3 y 0 de 0. Juntos, 4 de 5 niños: 80 %. El promedio de los hogares daría otra cosa
  const col = Object.fromEntries(preguntasDe(e).map((v) => [v.id, v.id])), cod = e.variables.find((v) => v.clase === "codigo").id;
  const filas = [["1", 2, 1], ["2", 3, 3], ["3", 0, 0]].map(([c, a, b]) => ({ [cod]: c, integrantes_hogar: 4, ninos_edad: a, ninos_asisten: b }));
  const y = conIndicador({ ...e, fuentes: [{ id: "f", nombre: "Hoja", archivo: "a.csv", cargada: "2026-12-31", medicion: "base", preguntas: {}, sinOpciones: {}, columnas: col, filas }] }), c = calcular(y, ordenar(y), "base");
  assert.deepEqual([c.conDato, c.totales, cifraEnTexto(y.indicador, c.cifra)], [3, [4, 5], "80.0\u00a0%"]);
  assert.match(cuenta(y), /^Porcentaje que representa Niños que asisten en el total de Niños de 6 a 16 años/);
});
test("repeticiones: usos, cambios de nombre y retiro alcanzan a los resúmenes", () => {
  assert.ok(usos(e).get("integrantes_hogar").length === 2);
  const n = renombrar(e, "integrantes_hogar", "personas"); assert.equal(n.repeticiones[0].veces, "personas"); assert.deepEqual(validarEstandar(n), []);
  const r = retirarVariable(e, "integrantes_hogar"); assert.deepEqual([r.repeticiones, r.variables.length, r.indicadores[0].num], [[], 1, null]);
  const o = cambiarInterior(e, "integrantes", (x) => opcionesDesdeLista(x, "asiste", ["Va a la escuela", "No"])); assert.deepEqual([o.repeticiones[0].preguntas[1].opciones[0].valor, o.variables.at(-1).resume.si[2].vals], ["va_a_la_escuela", ["va_a_la_escuela"]]);
  const q = cambiarInterior(e, "integrantes", (x) => retirarVariable(x, "asiste")); assert.equal(q.variables.at(-1).resume.si.length, 2);
  const f = fijar(e, "Ana", "2026-12-31"); assert.deepEqual(cambiosDesdeFijada(conIndicador(f)), []); assert.deepEqual(cambiosDesdeFijada(conIndicador({ ...f, repeticiones: o.repeticiones, variables: o.variables })), ["condiciones"]);
});
test("repeticiones: la hoja de Excel, el archivo del estudio y el XLSForm las devuelven iguales", () => {
  const f = fichaDesdeHojas(hojasDeFicha(e)), limpia = (v) => JSON.stringify(v, (k, x) => (k === "id" && /^[cl]/.test(x) ? undefined : x));
  assert.equal(limpia(f.repeticiones), limpia(e.repeticiones)); assert.equal(f.indicadores[0].pct, true); assert.equal(limpia(f.variables.at(-1).resume), limpia(e.variables.at(-1).resume));
  assert.ok(revisarEstudio(structuredClone(e))); assert.throws(() => revisarEstudio({ ...structuredClone(e), repeticiones: [] }), /grupo repetido/);
  const l = leerXlsform(xlsform(e, "1")), t = traerPreguntas(vacio, l, l.preguntas.map((p) => p.variable.id)).estudio; assert.deepEqual(l.omitidas, []);
  assert.deepEqual(t.repeticiones[0].preguntas.map((p) => [p.id, p.clase, p.maximo]), [["edad", "entero", 110], ["asiste", "opciones", undefined]]); assert.equal(limpia(t.variables.at(-1).resume), limpia(e.variables.at(-1).resume)); assert.equal(t.variables.at(-1).maximo, 25);
});
test("repeticiones: se traducen y salen en el cuestionario", () => {
  const ids = textosDe(e).map((t) => t.id); assert.deepEqual(ids.filter((x) => /^(integrantes\/|edad|asiste)/.test(x)), ["integrantes/uno", "edad/pregunta", "asiste/pregunta", "asiste/si", "asiste/no"]);
  let q = { ...e, idiomas: [{ codigo: "qu", nombre: "Quechua" }] }; q = textosDe(q).find((t) => t.id === "edad/pregunta").poner(q, "qu", "¿Hayka watayuq?"); assert.equal(enIdioma(q, "qu").repeticiones[0].preguntas[0].pregunta, "¿Hayka watayuq?"); assert.equal(retirarIdioma(q, "qu").repeticiones[0].preguntas[0].idiomas, undefined);
  const c = cuestionario(e).bloques.flatMap((b) => b.preguntas); assert.equal(c.length, 2); assert.deepEqual(c[1].repite[0].columnas.map((x) => x.texto), ["¿Qué edad tiene, en años cumplidos?", "¿Asiste a la escuela este año?"]);
});
test("repeticiones: en la app se crean desde un número y se resumen", async () => {
  const a = await abrirApp({ hash: "#estandar-formulario" }), est = () => JSON.parse(a.w.localStorage.getItem("compas.trabajo")).estudio;
  await a.pulsar(/^¿Cuántas personas/); await a.pulsar("Preguntar por cada uno"); assert.equal(est().repeticiones.length, 1);
  await a.pulsar(/^Pregunta que se repite/); await a.pulsar("Número", a.d.querySelector(".globo")); assert.equal(est().repeticiones[0].preguntas[0].clase, "entero");
  await a.pulsar("Resumen"); const v = est().variables.find((x) => x.resume); assert.equal(v.maximo, ESTUDIO_EJEMPLO.variables.find((x) => x.id === est().repeticiones[0].veces).maximo);
  await a.pulsar(/^Condición del resumen/); await a.pulsar("dato"); assert.equal(est().variables.find((x) => x.resume).resume.si.length, 1);
  await a.escribir("Código si no se sabe", "999"); assert.equal(est().repeticiones[0].preguntas[0].noSabe, 999);
  await a.pulsar(/^Pregunta que se repite/); await a.pulsar("Una opción", [...a.d.querySelectorAll(".globo")].at(-1)); await a.pulsar([...a.d.querySelectorAll(".repite__pregunta .ranura")].find((b) => b.textContent === "siempre")); await a.pulsar(/^Según/); assert.deepEqual(est().repeticiones[0].preguntas[1].si, { v: est().repeticiones[0].preguntas[0].id, op: ">=", n: null });
  await a.pulsar(/^Quitar las preguntas/); assert.deepEqual([est().repeticiones.length, est().variables.some((x) => x.resume)], [0, false]); a.w.close();
});
test("repeticiones: al transcribir, la tabla de integrantes calcula el resumen y se puede corregir", () => {
  const f = crearTranscripcion(e, { nombre: "Papel", medicion: "base", fecha: "2026-12-31" }), y = { ...e, fuentes: [f] }, cod = e.variables.find((v) => v.clase === "codigo").id, comun = { persona: "Ana", fecha: "2026-12-31" };
  const uno = { ...y, ...guardarRegistro(y, f, { ...comun, respuestas: { [cod]: "1", integrantes_hogar: "3" }, repetidas: { integrantes: [{ edad: 8, asiste: "si" }, { edad: 12, asiste: "no" }, { edad: 40, asiste: "no" }, { edad: 9, asiste: "si" }] } }) };
  const deFila = (z, k) => { const { valores: x } = ordenar(z).registros[k]; return [x.ninos_edad, x.ninos_asisten]; }; assert.deepEqual(deFila(uno, 0), [2, 1]); // la cuarta fila no cuenta: el hogar tiene tres personas
  assert.equal(uno.fuentes[0].filas[0]["rep:integrantes"].length, 3);
  // Sin la tabla vale el resumen escrito a mano
  const dos = guardarRegistro(uno, uno.fuentes[0], { ...comun, respuestas: { [cod]: "2", integrantes_hogar: "5", ninos_edad: "2", ninos_asisten: "2" } }); assert.deepEqual(deFila({ ...uno, ...dos }, 1), [2, 2]);
  // Si la definición cambia, el resumen se vuelve a calcular con las mismas respuestas: de 9 a 16 años hay una persona
  const otra = { ...uno, variables: uno.variables.map((v) => (v.id === "ninos_edad" ? { ...v, resume: { ...v.resume, si: v.resume.si.map((c, k) => (k ? c : { ...c, n: 9 })) } } : v)) }; assert.equal(deFila(otra, 0)[0], 1);
  assert.deepEqual(conTablas(e, { integrantes_hogar: "2" }, { integrantes: [{ edad: 8 }] }), { respuestas: { integrantes_hogar: "2", ninos_edad: "", ninos_asisten: "" }, calculadas: ["ninos_edad", "ninos_asisten"] });
});

test("repeticiones: una suma a la que todavía no se le elige la pregunta queda sin dato y no detiene la prueba de llenado", () => {
  const g = { id: "g", uno: "persona", varios: "personas", veces: "son", preguntas: [{ id: "edad", clase: "entero", nombre: "Edad", pregunta: "¿Edad?", minimo: 0, maximo: 99, tramos: [0] }] }, s = { id: "s", clase: "entero", nombre: "S", minimo: 0, maximo: 50, resume: { grupo: "g", que: "suma" } }, e = { variables: [{ id: "son", clase: "entero", nombre: "Son", minimo: 0, maximo: 9 }, s], repeticiones: [g] };
  assert.deepEqual(conResumenes(e, { son: 1, "rep:g": [{ edad: 5 }] }), { son: 1, "rep:g": [{ edad: 5 }] }); assert.deepEqual(rangoDeResumen(e, s, [{ edad: 5 }]), [0, 50]);
});
