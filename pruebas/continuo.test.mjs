// Registros que siguen llegando: una sola medición, código automático y cifras por periodo. Las cuentas están hechas a mano.
import assert from "node:assert/strict";
import { test } from "node:test";
import { armarFuente, emparejar, faltaParaCargar } from "../src/datos/fuentes.js";
import { hojasDePlantilla } from "../src/datos/plantilla.js";
import { revisarEstudio } from "../src/datos/almacen.js";
import { actualizarFuente } from "../src/dominio/medicion/actualizar.js";
import { pasarMedicion } from "../src/dominio/medicion/editar.js";
import { calcular } from "../src/dominio/medicion/indicador.js";
import { escribirR } from "../src/datos/sintaxis.js";
import { cuestionario } from "../src/dominio/medicion/cuestionario.js";
import { faltaEnColumnas, proponerColumnas, variablesDesde } from "../src/dominio/medicion/desde-hoja.js";
import { fechaDelRegistro, medicionDe, medicionesPara, usos, validarEstandar } from "../src/dominio/medicion/estandar.js";
import { aSerie, deSerie } from "../src/dominio/medicion/fechas.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { estadoDeMeta, inicioDe, parteDeMeta, pasoPara, porPeriodo, tablero } from "../src/dominio/medicion/tablero.js";
import { crearTranscripcion, guardarRegistro, porResponder, quitarRegistro } from "../src/dominio/medicion/transcripcion.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { ESTUDIO_EJEMPLO } from "../src/ejemplo/estudio.js";
import { ESTUDIO_TALLERES } from "../src/ejemplo/talleres.js";

const E = () => structuredClone(ESTUDIO_TALLERES), vacio = () => ({ ...E(), fuentes: [] }), dia = (n, paso) => deSerie(inicioDe(paso, aSerie(n)));
const CAB = ["fecha", "distrito", "tema", "asistentes", "mujeres", "acta"], fila = (f, a = 10, m = 5) => [f, "Quilla", "Riego", a, m, "Sí"];
/** Carga una hoja como lo hace la pantalla. */
const cargar = (e, filas, cab = CAB, nombre = "Mi hoja") => { const hoja = { filas: [cab, ...filas] }, columnas = Object.fromEntries(Object.entries(emparejar(e, hoja)).map(([v, x]) => [v, x.columna])); assert.equal(faltaParaCargar(e, columnas, nombre), ""); return armarFuente(e, { hoja, columnas, nombre, archivo: "x.xlsx", medicion: "registro", pregunta: "igual", cargada: "2026-12-01" }); };

test("registro continuo: es la única medición que se ofrece, y en los demás estudios no aparece", () => {
  assert.deepEqual(medicionesPara(vacio()).map((m) => m.id), ["registro"]);
  assert.deepEqual(medicionesPara(ESTUDIO_EJEMPLO).map((m) => m.id), ["base", "seguimiento", "seguimiento2", "cierre"].filter((x) => x !== "seguimiento2" || ESTUDIO_EJEMPLO.pedidos.some((p) => p.medicion === "seguimiento")));
  assert.equal(medicionDe("Registro"), undefined); // una columna que dice "Registro" no nombra una medición
  assert.deepEqual(validarEstandar(E()), []); assert.equal(revisarEstudio(E()).continuo, true);
});
test("fecha del registro: la elegida, la primera que no es de nacimiento, o ninguna", () => {
  const f = (id, nombre) => ({ id, clase: "entero", fecha: true, nombre, pregunta: "", minimo: 1, maximo: 60000 }), e = { continuo: true, variables: [f("nac", "Fecha de nacimiento"), f("a", "Fecha de visita"), f("b", "Fecha de entrega")], indicadores: [] };
  assert.equal(fechaDelRegistro(e).id, "a"); assert.equal(fechaDelRegistro({ ...e, fecha: "b" }).id, "b"); assert.equal(fechaDelRegistro({ ...e, fecha: null }), null);
  assert.deepEqual(usos(e).get("a").map((x) => x.nombre), ["Fecha del registro"]); assert.deepEqual(usos({ ...e, continuo: false }).get("a"), []); // un estudio anterior no suma preguntas a su formulario
});
test("código automático: no se pregunta en Kobo, ni en papel, ni en la plantilla", () => {
  const e = vacio(), [survey, , ajustes] = xlsform(e, "1"); assert.ok(!survey.filas.some((f) => f[1] === "codigo")); assert.ok(!ajustes.filas[0].includes("instance_name"));
  assert.ok(!cuestionario(e).bloques.flatMap((b) => b.preguntas).some((q) => q.clase === "codigo")); assert.equal(cuestionario(e).bloques.flatMap((b) => b.preguntas).length, 6);
  const [, registros] = hojasDePlantilla(e, { id: "p", nombre: "Oficina", responsable: "", medicion: "registro" }); assert.equal(registros.filas[0].length, 6);
});
test("código automático: viene del envío de Kobo o se numera por fuente", () => {
  const e = vacio(), k = cargar(e, [[...fila("2026-07-01"), "ab-1"], [...fila("2026-07-02"), "ab-2"]], [...CAB, "_uuid"], "Kobo"); assert.deepEqual(k.filas.map((f) => f.codigo), ["ab-1", "ab-2"]);
  const h = cargar({ ...e, fuentes: [k] }, [fila("2026-07-01"), fila("2026-07-01")]); assert.deepEqual(h.filas.map((f) => f.codigo), ["MI-HOJA-1", "MI-HOJA-2"]);
  const r = revision({ ...e, fuentes: [k, h] }, ordenar({ ...e, fuentes: [k, h] })); assert.equal(r.repetidos.length, 0); // dos talleres el mismo día son dos registros
});
test("código automático: al actualizar, una fila que sigue igual conserva su código y su decisión", () => {
  const e0 = vacio(), f = cargar(e0, [fila("2026-07-01"), fila("2026-07-02", "muchas"), fila("2026-07-03")]), e = { ...e0, fuentes: [f], valores: { [`asistentes|${f.id}|#1`]: { valor: 30, autor: "A", fecha: "2026-12-01", motivo: "x" } } };
  const nueva = cargar(e0, [fila("2026-06-30", 8, 2), fila("2026-07-01"), fila("2026-07-02", "muchas")]), x = actualizarFuente(e, f, nueva); // una nueva al inicio y se retira la última
  assert.deepEqual(x.fuentes[0].filas.map((y) => y.codigo), ["MI-HOJA-4", "MI-HOJA-1", "MI-HOJA-2"]); assert.deepEqual([x.resumen.nuevas, x.resumen.iguales, x.resumen.retiradas], [1, 2, 1]);
  assert.equal(x.valores[`asistentes|${f.id}|#2`].valor, 30);
});
test("código automático: una transcripción lo pone sola y no repite el de un registro retirado", () => {
  let e = vacio(); const t = crearTranscripcion(e, { nombre: "Fichas", medicion: "registro", fecha: "2026-12-01" }); e = { ...e, fuentes: [t] };
  assert.ok(!porResponder(e, {}, t).some((v) => v.id === "codigo"));
  const poner = (a) => { e = { ...e, ...guardarRegistro(e, e.fuentes[0], { respuestas: { fecha: "2026-07-01", asistentes: a }, persona: "P", fecha: "2026-12-01" }) }; }; poner(5); poner(6); poner(7);
  e = { ...e, ...quitarRegistro(e, e.fuentes[0], 0) }; poner(8); assert.deepEqual(e.fuentes[0].filas.map((f) => f.codigo), ["FICHAS-2", "FICHAS-3", "FICHAS-4"]);
});
test("desde una hoja sin columna de código, cada registro recibe uno", () => {
  const cols = proponerColumnas({ filas: [["Distrito", "Asistentes"], ["Quilla", "10"], ["Quilla", "12"], ["Vista Baja", "10"], ["Quilla", "9"]] }).map((c) => (c.clase === "codigo" ? { ...c, usar: false } : c));
  assert.match(faltaEnColumnas(cols), /identifica/); assert.equal(faltaEnColumnas(cols, true), ""); assert.equal(variablesDesde(cols).variables[0].auto, true);
});

test("periodos: la semana empieza el lunes, y el paso sale de cuánto tiempo abarcan los datos", () => {
  assert.equal(dia("2026-07-01", "semana"), "2026-06-29"); assert.equal(dia("2026-06-29", "semana"), "2026-06-29"); assert.equal(dia("2026-07-05", "semana"), "2026-06-29"); // el 1 de julio de 2026 es miércoles
  assert.deepEqual(["mes", "trimestre", "anio"].map((p) => dia("2026-11-20", p)), ["2026-11-01", "2026-10-01", "2026-01-01"]);
  assert.deepEqual([30, 200, 1000, 3000].map((n) => pasoPara(0, n)), ["semana", "mes", "trimestre", "anio"]);
});
test("periodos: una suma se acumula, un mes sin registros aparece y lo que no tiene fecha se cuenta aparte", () => {
  const e0 = vacio(), e = { ...e0, fuentes: [cargar(e0, [fila("2026-07-01", 10), fila("2026-07-20", 5), fila("2026-09-02", 7), fila("", 4, 2)])] }, o = ordenar(e), de = (id) => porPeriodo(e, o.registros, e.indicadores.find((i) => i.id === id), "mes");
  const p = de("i_personas"); assert.equal(p.sinFecha, 1); assert.deepEqual(p.periodos.map((x) => [x.nombre, x.propia.cifra, x.acumulada.cifra]), [["jul 2026", 15, 15], ["ago 2026", null, 15], ["set 2026", 7, 22]]);
  assert.deepEqual(de("i_promedio").periodos.map((x) => [x.propia.cifra, x.acumulada]), [[7.5, null], [null, null], [7, null]]);
  assert.equal(tablero(e, o).tarjetas.find((t) => t.indicador.id === "i_personas").total.cifra, 26); // 10 + 5 + 7 + 4: sin fecha también cuenta en el total
});
test("periodos: una fecha con el año mal escrito no llena la pantalla de semanas vacías", () => {
  const e0 = vacio(), v = e0.variables.find((x) => x.id === "fecha"); v.minimo = aSerie("2000-01-01"); const e = { ...e0, fuentes: [cargar(e0, [fila("2001-07-01"), fila("2026-07-20")])] }, p = porPeriodo(e, ordenar(e).registros, e.indicadores[0], "semana"); assert.equal(p.paso, "anio"); assert.equal(p.periodos.length, 26);
});
test("tablero: por grupo, con filtro y en un estudio con línea base y cierre", () => {
  const e = E(), o = ordenar(e), de = (t, id) => t.tarjetas.find((x) => x.indicador.id === id), todo = tablero(e, o); assert.equal(todo.registros, 58); assert.equal(de(todo, "i_talleres").total.cifra, 58); assert.equal(de(todo, "i_talleres").forma, "periodos");
  const g = de(tablero(e, o, { ver: "distrito" }), "i_talleres"); assert.equal(g.forma, "grupos"); assert.equal(g.serie.reduce((s, x) => s + x.propia.cifra, 0), 58); assert.equal(g.serie.find((x) => x.nombre === "Quilla").propia.cifra, 12);
  const f = tablero(e, o, { filtro: { id: "distrito", nombre: "Quilla" } }); assert.equal(f.registros, 12); assert.equal(de(f, "i_talleres").total.cifra, 12);
  const a = tablero(ESTUDIO_EJEMPLO, ordenar(ESTUDIO_EJEMPLO)); assert.equal(a.medicion, "cierre"); assert.deepEqual(a.tarjetas[0].serie.map((x) => x.nombre), ["Línea base", "Cierre"]);
});
test("meta: qué parte se alcanzó y si lo que falta por revisar puede cambiarlo", () => {
  const i = { tipo: "suma", meta: 200 }, c = (cifra, minimo, maximo, pendientes) => ({ cifra, minimo, maximo, pendientes }); assert.equal(parteDeMeta(i, 50), 25); assert.equal(parteDeMeta({ tipo: "porcentaje", meta: 50 }, 25), null);
  assert.deepEqual([c(210, 210, 210, 0), c(150, 150, 180, 2), c(190, 190, 230, 2), c(null, null, null, 0)].map((x) => estadoDeMeta(i, x)), ["alcanzada", "falta", "depende", ""]);
  assert.equal(estadoDeMeta({ tipo: "suma", meta: null }, c(10, 10, 10, 0)), "");
});
test("pasar a registro continuo conserva lo decidido sobre los repetidos", () => {
  // Dos registros del mismo caso, con 20 y 35. Alguien eligió el segundo: la suma es 35 antes y después
  const f = { id: "a", nombre: "A", archivo: "a.csv", cargada: "2026-01-01", medicion: "base", preguntas: {}, sinOpciones: {}, columnas: { cod: "cod", n: "n" }, filas: [{ cod: "X1", n: 20 }, { cod: "X1", n: 35 }] };
  const e = { nombre: "E", revisor: "", uno: "caso", varios: "casos", semilla: "s", padron: [], valores: {}, pedidos: [], fijada: null, fuentes: [f], repetidos: { "base|X1": { registro: "a:1", autor: "Ana", fecha: "2026-01-02", motivo: "El último" } },
    variables: [{ id: "cod", uso: "identificacion", clase: "codigo", nombre: "Código", pregunta: "Código", prefijo: "", cifras: 0 }, { id: "n", clase: "entero", nombre: "N", pregunta: "¿Cuántos?", minimo: 0, maximo: 100, unidad: "", tramos: [0] }], indicadores: [{ id: "i_1", nombre: "Suma", origen: "Equipo técnico", meta: null, tipo: "suma", une: "todas", cond: [], base: [], num: "n", den: null }] };
  const y = { ...e, continuo: true, ...pasarMedicion(e, "base", "registro") };
  assert.equal(calcular(e, ordenar(e), "base").cifra, 35); assert.equal(calcular(y, ordenar(y), "registro").cifra, 35);
  assert.deepEqual({ ...y, continuo: undefined, ...pasarMedicion(y, "registro", "base") }.repetidos, e.repetidos);
});
test("en R, un conteo sin condiciones da un valor por cada fila y no uno solo", () => {
  const e = E(), r = escribirR(e, ordenar(e)); assert.match(r, /x <- 1 \* rep\(TRUE, nrow\(b\)\)/); assert.doesNotMatch(r, /with\(b, TRUE\)/);
});
