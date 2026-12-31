// Comparar dos versiones del formulario, estimar su duración y guardar listas de respuestas.
import assert from "node:assert/strict";
import { test } from "node:test";
import { LISTAS, conLista, listaPropia } from "../src/dominio/medicion/banco-de-listas.js";
import { compararFormularios, conDescarga, enPalabras, formaDeHojas } from "../src/dominio/medicion/comparar-formulario.js";
import { duracionDe, duracionEnTexto, segundosDe } from "../src/dominio/medicion/duracion.js";
import { enFormulario } from "../src/dominio/medicion/estandar.js";
import { xlsform } from "../src/dominio/medicion/xlsform.js";
import { escribirXlsx } from "../src/datos/xlsx.js";
import { leerListas, guardarListas } from "../src/datos/listas-guardadas.js";
import { revisarEstudio } from "../src/datos/almacen.js";
import { CUESTIONARIO_LARGO as E } from "./cuestionario-largo.mjs";
import { abrirApp } from "./navegador.mjs";

const X = (e) => xlsform(e, "20260101"), con = (id, f) => ({ ...E, variables: E.variables.map((v) => (v.id === id ? f(v) : v)) }), de = (a, b) => compararFormularios(X(a), X(b)), que = (r) => r.cambian.map((x) => [x.a.id, x.cambios.map((c) => c.que)]);
test("versiones: el mismo formulario no tiene cambios, tampoco con otra fecha, comillas o espacios", () => {
  assert.equal(compararFormularios(X(E), xlsform(E, "20270101")).total, 0);
  const h = structuredClone(X(E)), k = h[0].filas[0].indexOf("relevant"), r = h[0].filas[0].indexOf("required"); for (const f of h[0].filas.slice(1)) { f[k] = f[k].replaceAll("'", '"').replaceAll(" = ", "="); f[r] = f[r] === "yes" ? "true" : f[r]; } h[0].filas[0] = h[0].filas[0].map((c) => (c === "label" ? "label::Español (es)" : c));
  assert.equal(compararFormularios(X(E), h).total, 0);
});
test("versiones: qué cambió en cada pregunta y qué deja de coincidir con lo recogido", () => {
  assert.deepEqual(que(de(E, con("sexo", (v) => ({ ...v, pregunta: "¿Cuál es el sexo?", obligatoria: true })))), [["sexo", ["Texto", "Obligatoria"]]]);
  let r = de(E, con("nivel", (v) => ({ ...v, opciones: [...v.opciones.slice(1), { valor: "posgrado", rotulo: "Posgrado" }] }))); assert.deepEqual(que(r), [["nivel", ["Respuestas retiradas", "Respuestas nuevas"]]]); assert.equal(r.datos, 1); assert.deepEqual(r.cambian[0].cambios.map((c) => c.antes ?? c.ahora), ["Secundaria", "Posgrado"]);
  r = de(E, con("nivel", (v) => ({ ...v, si: null }))); assert.deepEqual(que(r), [["nivel", ["Condición"]]]); assert.equal(r.datos, 0);
  const [c] = r.cambian[0].cambios; assert.deepEqual([c.antes, c.ahora, c.codigo], ['"¿Está estudiando actualmente?" es Sí', "", false]);
  // Con otro nombre de columna es la misma pregunta, y se dice
  const otra = { ...E, variables: E.variables.map((v) => (v.id === "sexo" ? { ...v, id: "sexo_jefe" } : v)) }; r = de(E, otra); assert.deepEqual([r.nuevas.length, r.retiradas.length], [0, 0]); assert.deepEqual(que(r), [["sexo_jefe", ["Columna"]]]); assert.equal(r.datos, 1);
  const h = structuredClone(X(E)); for (const x of h) x.filas = x.filas.map((f) => f.map((c) => (c === "asiste" ? "estudia" : c.replaceAll("${asiste}", "${estudia}")))); assert.deepEqual(que(compararFormularios(X(E), h)), [["estudia", ["Columna"]]], "las condiciones que la usan son las mismas");
  r = de(E, { ...E, variables: E.variables.filter((v) => v.id !== "contacto" && v.id !== "horario") }); assert.deepEqual(r.retiradas.filter((x) => x.clase === "pregunta").map((x) => x.id), ["contacto", "horario"]); assert.equal(r.datos, 2);
});
test("versiones: una sección con otro título es la misma, y mover una pregunta cuenta una vez", () => {
  let r = de(E, { ...E, secciones: E.secciones.map((s) => (s.id === "estudio" ? { ...s, nombre: "Estudios" } : s)) }); assert.deepEqual([r.nuevas.length, r.retiradas.length], [0, 0]); assert.deepEqual(r.cambian.map((x) => [x.a.clase, x.cambios.map((c) => [c.que, c.antes, c.ahora])]), [["seccion", [["Texto", "Educación", "Estudios"]]]]); assert.equal(r.datos, 0);
  const l = [...E.variables], k = l.findIndex((v) => v.id === "edad"); l.splice(k + 1, 0, ...l.splice(k, 1)); r = de(E, { ...E, variables: l }); assert.deepEqual([r.movidas, r.total], [1, 1]);
});
test("versiones: se guardan las últimas cinco descargas y la misma no se repite", () => {
  let e = { ...E }; e = { ...e, ...conDescarga(e, X(e), "2026-01-01T10:00:00Z") }; e = { ...e, ...conDescarga(e, xlsform(e, "20260102"), "2026-01-02T10:00:00Z") }; assert.deepEqual(e.descargas.map((x) => x.fecha), ["2026-01-02T10:00:00Z"]);
  for (let n = 1; n < 8; n++) e = { ...e, ...conDescarga(e, X(con("sexo", (v) => ({ ...v, pregunta: `¿Sexo ${n}?` }))), `2026-02-0${n}T10:00:00Z`) }; assert.equal(e.descargas.length, 5); assert.equal(e.descargas.at(-1).fecha, "2026-02-07T10:00:00Z");
  assert.equal(revisarEstudio(structuredClone(e)).descargas.length, 5); assert.throws(() => revisarEstudio({ ...structuredClone(e), descargas: [{ fecha: "x" }] }), /versión del formulario/); assert.throws(() => formaDeHojas([{ nombre: "Hoja1", filas: [["a"], ["1"]] }]), /no es un XLSForm/);
});
test("versiones: una respuesta que pasa a depender de otra se ve como cambio", () => {
  const b = E.variables.find((v) => v.id === "barrio"), [o, ...resto] = b.opciones, r = de(E, con("barrio", (v) => ({ ...v, opciones: [{ ...o, de: "sur" }, ...resto] }))); assert.equal(o.de, "norte");
  assert.deepEqual(r.cambian.map((x) => [x.a.id, x.cambios]), [["barrio", [{ que: `"${o.rotulo}" aparece con`, antes: "Norte", ahora: "Sur" }]]]); assert.equal(r.datos, 0);
});
test("duración: un dato de control cuenta solo cuando su condición o la de su sección se cumple", () => {
  const nota = (mas) => ({ ...E, control: [{ id: "aviso", clase: "nota", pregunta: Array(130).fill("palabra").join(" "), ayuda: "", al: "final", ...mas }] }), t = (e) => duracionDe(e, enFormulario(e)).tipico, base = t({ ...E, control: [] });
  assert.equal(Math.round(t(nota({})) - base), 60, "130 palabras son un minuto"); assert.equal(t(nota({ si: { v: "edad", op: ">", n: 100 } })), base);
  const cerrada = nota({ al: "tras", de: "nivel" }); cerrada.secciones = E.secciones.map((s) => (s.id === "estudio" ? { ...s, si: { v: "edad", op: ">", n: 100 } } : s)); assert.equal(t(cerrada), t({ ...cerrada, control: [] }));
});
test("versiones: una condición se dice con sus preguntas, y lo que no se sabe decir queda como está", () => {
  const f = [{ id: "a", texto: "¿Trabaja?", opciones: [{ valor: "si", rotulo: "Sí" }] }, { id: "edad", texto: "Edad" }];
  assert.equal(enPalabras("${a} = 'si' and (${edad} != '' and ${edad} >= 18)", f), '"¿Trabaja?" es Sí y "Edad" es mayor o igual que 18'); assert.equal(enPalabras("not(selected(${a}, 'si')) or ${edad} = ''", f), '"¿Trabaja?" no es Sí o "Edad" está sin responder');
  assert.equal(enPalabras("(${a} = 'si' or ${edad} < 5) and ${edad} > 2", f), '("¿Trabaja?" es Sí o "Edad" es menor que 5) y "Edad" es mayor que 2'); for (const x of ["count-selected(${a}) > 1", "${otra} = 'si'", "${a} = ${edad}", ""]) assert.equal(enPalabras(x, f), null);
});
test("duración: leer y contestar una pregunta, con la cuenta hecha a mano", () => {
  // "¿Cuál es su sexo?" son 4 palabras y "Mujer", "Hombre", 2: 6 / 130 × 60 = 2.77 s, más 5 s para contestar
  assert.equal(segundosDe(E, E.variables.find((v) => v.id === "sexo")).toFixed(2), "7.77"); assert.equal(segundosDe(E, E.variables.find((v) => v.id === "sexo"), true).toFixed(2), "6.85");
  const d = duracionDe(E, enFormulario(E)); assert.equal(d.partes.length, 6); assert.ok(d.desde <= d.tipico && d.tipico <= d.hasta); assert.deepEqual(d, duracionDe(E, enFormulario(E)), "siempre la misma");
  // Sin condiciones se contesta todo y no hay rango
  const sola = { ...E, secciones: [], reglas: [], control: [], variables: E.variables.slice(0, 3).map((v) => ({ ...v, seccion: undefined })) }, x = duracionDe(sola, enFormulario(sola)); assert.equal(x.desde, x.hasta); assert.equal(duracionEnTexto(x), "1 minuto"); assert.equal(duracionEnTexto({ desde: 200, hasta: 610 }), "3 a 10 minutos");
});
test("listas: las del banco no repiten respuestas, y las propias se guardan en el equipo", () => {
  for (const l of LISTAS) assert.equal(new Set(l.rotulos).size, l.rotulos.length, l.nombre); assert.equal(new Set(LISTAS.map((l) => l.id)).size, LISTAS.length); assert.equal(LISTAS.find((l) => l.id === "departamentos").rotulos.length, 25);
  assert.equal(listaPropia("Cultivos", ["Papa", " papa "]), null); assert.equal(listaPropia(" ", ["Papa", "Maíz"]), null); const m = new Map(), almacen = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  guardarListas(conLista(conLista([], listaPropia("Cultivos", ["Papa", "Maíz"])), listaPropia("cultivos", ["Papa", "Quinua"])), almacen); assert.deepEqual(leerListas(almacen), [{ nombre: "cultivos", rotulos: ["Papa", "Quinua"] }]); m.set("compas.listas", "{"); assert.deepEqual(leerListas(almacen), []);
});
const abierto = (estudio) => abrirApp({ hash: "#estandar-formulario", ejemplo: "", guardado: JSON.stringify({ formato: 1, ficha: { secciones: [] }, registros: [], correcciones: [], decisiones: {}, estudio }) });
test("pantalla: los cambios desde la última descarga, y frente a un archivo de Kobo", async () => {
  const antes = con("sexo", (v) => ({ ...v, pregunta: "¿Sexo?" })), a = await abierto({ ...E, ...conDescarga(E, X(antes), "2026-01-01T15:00:00Z") }); assert.match(a.texto(".detalle"), /Duración estimada\d/); await a.pulsar("1 cambio", a.d.querySelector(".detalle"));
  assert.match(a.texto(".compara"), /1 con cambios.*¿Cuál es su sexo\?.*Texto¿Sexo\?¿Cuál es su sexo\?/); assert.equal(a.d.querySelector(".compara .aviso"), null);
  await a.archivo("XLSForm para comparar", "en-kobo.xlsx", escribirXlsx(X({ ...E, variables: E.variables.filter((v) => v.id !== "contacto" && v.id !== "horario") }))); assert.match(a.texto(".compara"), /en-kobo\.xlsx/); assert.match(a.texto(".compara"), /3 nuevas/);
  await a.pulsar("¿Podemos visitarle otra vez?"); assert.ok(a.d.querySelector(".preg--abierta")); assert.deepEqual(a.errores, []); a.w.close();
});
test("pantalla: una lista del banco reemplaza las opciones y se guarda para otros estudios", async () => {
  const a = await abierto(E); await a.pulsar("¿Cuál es su sexo?"); await a.pulsar("Editar como lista"); const g = () => a.d.querySelector(".lista-opciones"), s = g().querySelector("select"); s.value = "b:meses"; s.dispatchEvent(new a.w.Event("change", { bubbles: true })); await a.espera(); assert.match(g().querySelector("textarea").value, /^Enero\n/);
  await a.pulsar("Guardar para otros estudios"); await a.escribir("Nombre de la lista", "Meses del año"); await a.pulsar("Guardar lista"); assert.match(a.texto(".lista-opciones"), /Guardada como "Meses del año"/); assert.equal(JSON.parse(a.w.localStorage.getItem("compas.listas"))[0].rotulos.length, 12);
  await a.pulsar("Usar 12 opciones"); assert.equal(a.d.querySelectorAll(".opciones-e li").length, 12); assert.deepEqual(a.errores, []); a.w.close();
});
